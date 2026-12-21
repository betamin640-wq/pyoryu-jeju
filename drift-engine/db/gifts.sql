-- 선물 보관함 (서버 판): 줍기 선물 · 답장에 선물 붙이기 · 모음 완성 상
-- 적용 전 확인: 이 파일은 아직 어떤 데이터베이스에도 적용하지 않았어요. 한 번도 실행해 보지 않은 초안이라,
-- Supabase SQL Editor에서 맨 앞에 `begin;` 맨 끝에 `rollback;`을 붙여 먼저 시험한 뒤 `commit;`으로 적용하세요.
-- 선행 파일: schema.sql → app.sql → plane.sql (decide_pickup을 이 파일이 새 버전으로 바꿔요)
--
-- 규칙은 클라이언트(index.html)의 상수와 같아요. 바꾸려면 두 곳을 같이 바꿔야 해요:
--   선물 8종(흔함 3 · 드묾 3 · 아주 드묾 2), 당첨 30%, 꽝 3번 연속이면 다음은 확정, 처음 2통은 반드시, 하루 최대 8개,
--   등급 비율 흔함 45 · 드묾 35 · 아주 드묾 20, 아직 없는 선물 우선 95%
--   답장에 붙이기: 흔한·드문 선물만, 답장 1통에 1개, 하루 2개 보내기, 하루 3개 받기, 교환권은 직접 주운 선물 5종 이상
-- 클라이언트가 바꿔야 할 호출(이 파일 적용 뒤에):
--   1) pick_up 뒤에 rpc('gift_on_pick', { p_letter })  → { gift, won[], badge: { gift, full } }
--   2) decide_pickup에 p_gift 인자 추가 (답장일 때만, 없으면 null)
--   3) 화면을 열 때 rpc('gift_mine') 로 보관함·진행 상황 동기화 (브라우저 저장값은 더는 믿지 않음)
-- 실제 기프티콘 발급은 이 파일에 없어요. 'all' 상을 받았다는 기록(gift_state.sets)만 남기고,
-- 월 한도 · 연락처 동의 · 계정당 1개 같은 발급 절차는 따로 만들어야 해요.

-- 1. 선물 목록 (누구나 읽기)
create table if not exists gift_catalog (
  id    text primary key,
  tier  text not null check (tier in ('c', 'r', 'e')),   -- c 흔한 · r 드문 · e 아주 드문
  name  text not null
);
insert into gift_catalog (id, tier, name) values
  ('candy', 'c', '귤 사탕'), ('choco', 'c', '감귤 초콜릿'), ('hallabong', 'c', '한라봉'),
  ('camellia', 'r', '동백 뱃지'), ('umbrella', 'r', '우산 뱃지'), ('sunset', 'r', '노을 뱃지'),
  ('conch', 'e', '해녀 소라 뱃지'), ('goldbottle', 'e', '금빛 병 뱃지')
on conflict (id) do nothing;

-- 2. 사람별 보관함: qty 전체 개수, received_qty 그중 다른 여행자에게 받은 개수
create table if not exists gift_inventory (
  owner_id      uuid not null references profiles(id) on delete cascade,
  gift_id       text not null references gift_catalog(id),
  qty           int  not null default 0 check (qty >= 0),
  received_qty  int  not null default 0 check (received_qty >= 0 and received_qty <= qty),
  primary key (owner_id, gift_id)
);

-- 3. 사람별 진행 상황 (하루 단위 숫자는 한국 시간 기준)
create table if not exists gift_state (
  owner_id  uuid primary key references profiles(id) on delete cascade,
  picks     int  not null default 0,   -- 선물 추첨에 쓴 줍기 횟수
  miss      int  not null default 0,   -- 연속 꽝
  day       date,
  today     int  not null default 0,   -- 오늘 나온 줍기 선물
  send_day  date,
  send_n    int  not null default 0,   -- 오늘 답장에 붙여 보낸 개수
  recv_day  date,
  recv_n    int  not null default 0,   -- 오늘 병 속에서 받아 모음에 넣은 개수
  sets      jsonb not null default '{}'::jsonb   -- 완성한 상 { set1: 시각, all: 시각 }
);

-- 4. 한 편지에서는 한 번만 추첨·수령 (놓았다 다시 줍기로 모으는 것을 막음)
create table if not exists gift_seen (
  owner_id   uuid not null references profiles(id) on delete cascade,
  letter_id  uuid not null references letters(id) on delete cascade,
  primary key (owner_id, letter_id)
);

-- 5. 답장에 붙은 선물: 먼저 줍는 한 사람만 받음 (복사되지 않음)
create table if not exists letter_gifts (
  letter_id   uuid primary key references letters(id) on delete cascade,
  gift_id     text not null references gift_catalog(id),
  from_user   uuid not null references profiles(id) on delete cascade,
  claimed_by  uuid references profiles(id) on delete set null,
  claimed_at  timestamptz,
  created_at  timestamptz not null default now()
);

alter table gift_catalog   enable row level security;
alter table gift_inventory enable row level security;
alter table gift_state     enable row level security;
alter table gift_seen      enable row level security;
alter table letter_gifts   enable row level security;
create policy read_all   on gift_catalog   for select using (true);
create policy own_select on gift_inventory for select using (owner_id = auth.uid());
create policy own_select on gift_state     for select using (owner_id = auth.uid());
-- gift_seen, letter_gifts: 정책 없음 = 서버 함수만 읽고 씀. 쓰기 정책은 어디에도 없어서 브라우저가 직접 고칠 수 없음

-- 6. (내부) 상 확인: 새로 완성한 상 id를 jsonb 배열로. 부르는 쪽이 gift_state 행을 잠근 상태여야 함
create or replace function gift_award_sets(p_owner uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_sets jsonb; v_won jsonb := '[]'::jsonb; v_direct int; v_all boolean; v_common boolean;
begin
  select sets into v_sets from gift_state where owner_id = p_owner;
  select not exists (select 1 from gift_catalog c where c.tier = 'c'
           and not exists (select 1 from gift_inventory i where i.owner_id = p_owner and i.gift_id = c.id and i.qty > 0))
    into v_common;
  select not exists (select 1 from gift_catalog c where
           not exists (select 1 from gift_inventory i where i.owner_id = p_owner and i.gift_id = c.id and i.qty > 0))
    into v_all;
  select count(*) into v_direct from gift_inventory where owner_id = p_owner and qty - received_qty > 0;
  if v_common and not (v_sets ? 'set1') then
    v_sets := v_sets || jsonb_build_object('set1', now()); v_won := v_won || '"set1"'::jsonb;
  end if;
  if v_all and v_direct >= 5 and not (v_sets ? 'all') then
    v_sets := v_sets || jsonb_build_object('all', now()); v_won := v_won || '"all"'::jsonb;
  end if;
  update gift_state set sets = v_sets where owner_id = p_owner;
  return v_won;
end;
$$;

-- 7. (내부) 선물 하나 뽑기: 아직 없는 선물을 우선(95%)하고, 그 안에서 등급 비율을 남은 등급끼리 다시 나눔
create or replace function gift_draw(p_owner uuid)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_missing text[]; v_tiers text[]; v_tier text; v_r numeric; v_w numeric; v_id text;
begin
  select coalesce(array_agg(c.id), '{}') into v_missing from gift_catalog c
   where not exists (select 1 from gift_inventory i where i.owner_id = p_owner and i.gift_id = c.id and i.qty > 0);
  if cardinality(v_missing) > 0 and random() < 0.8 then   -- 아직 없는 선물 우선 80% (같은 선물이 겹쳐야 답장에 붙일 여분이 생김)
    select array_agg(distinct tier order by tier) into v_tiers from gift_catalog where id = any(v_missing);
    select sum(case t when 'c' then 45 when 'r' then 35 else 20 end) into v_r from unnest(v_tiers) t;
    v_r := random() * v_r;
    foreach v_tier in array v_tiers loop   -- 끝까지 못 찾으면 v_tier는 마지막 등급으로 남음
      v_w := case v_tier when 'c' then 45 when 'r' then 35 else 20 end;
      if v_r < v_w then exit; end if;
      v_r := v_r - v_w;
    end loop;
    select id into v_id from gift_catalog where id = any(v_missing) and tier = v_tier order by random() limit 1;
  else
    v_r := random() * 100;
    v_tier := case when v_r < 20 then 'e' when v_r < 55 then 'r' else 'c' end;
    select id into v_id from gift_catalog where tier = v_tier order by random() limit 1;
  end if;
  return v_id;
end;
$$;

-- 8. 편지를 주운 뒤 부름: 줍기 선물 추첨 + 병 속에 붙은 선물 받기
create or replace function gift_on_pick(p_letter uuid)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  s gift_state%rowtype;
  v_gift text; v_res jsonb := '{}'::jsonb; v_lg letter_gifts%rowtype; v_won jsonb := '[]'::jsonb; v_w2 jsonb;
begin
  if v_uid is null then raise exception '로그인이 필요합니다'; end if;
  if not exists (select 1 from pickups where letter_id = p_letter and picker_id = v_uid) then
    raise exception '주운 편지가 아닙니다';
  end if;
  if exists (select 1 from letters where id = p_letter and author_id = v_uid) then return v_res; end if;   -- 내 편지에서는 안 나옴

  insert into gift_state (owner_id) values (v_uid) on conflict do nothing;
  select * into s from gift_state where owner_id = v_uid for update;   -- 같은 사람의 동시 요청을 줄 세움
  insert into gift_seen (owner_id, letter_id) values (v_uid, p_letter) on conflict do nothing;
  if not found then return v_res; end if;   -- 이미 추첨한 편지

  if s.day is distinct from v_today then s.day := v_today; s.today := 0; end if;
  if s.recv_day is distinct from v_today then s.recv_day := v_today; s.recv_n := 0; end if;

  -- 선물 카드는 한 통에 하나만: 병 속에 다른 여행자의 선물이 있으면 그것이 먼저예요(먼저 줍는 한 사람만, 하루 3개까지).
  -- 이 경우 줍기 선물은 추첨하지 않고 줍기 횟수·연속 꽝에도 세지 않아요. 오늘 3개를 이미 받았으면 선물은 그대로 남아 다음 사람이 받고, 줍기 선물을 추첨해요
  select * into v_lg from letter_gifts where letter_id = p_letter and claimed_by is null and from_user <> v_uid for update;
  if found and s.recv_n < 3 then
    update letter_gifts set claimed_by = v_uid, claimed_at = now() where letter_id = p_letter;
    insert into gift_inventory (owner_id, gift_id, qty, received_qty) values (v_uid, v_lg.gift_id, 1, 1)
      on conflict (owner_id, gift_id) do update set qty = gift_inventory.qty + 1, received_qty = gift_inventory.received_qty + 1;
    s.recv_n := s.recv_n + 1;
    v_res := jsonb_build_object('badge', jsonb_build_object('gift', v_lg.gift_id, 'full', false));
  else
    s.picks := s.picks + 1;
    if s.today < 8 then
      if s.picks <= 2 or s.miss >= 3 or random() < 0.3 then
        s.miss := 0; s.today := s.today + 1;
        v_gift := gift_draw(v_uid);
        insert into gift_inventory (owner_id, gift_id, qty) values (v_uid, v_gift, 1)
          on conflict (owner_id, gift_id) do update set qty = gift_inventory.qty + 1;
        v_res := jsonb_build_object('gift', v_gift);
      else
        s.miss := s.miss + 1;
      end if;
    end if;
  end if;

  update gift_state set picks = s.picks, miss = s.miss, day = s.day, today = s.today,
         recv_day = s.recv_day, recv_n = s.recv_n where owner_id = v_uid;
  v_won := gift_award_sets(v_uid);
  return v_res || jsonb_build_object('won', v_won);
end;
$$;

-- 9. (내부) 답장에 선물 붙이기: 내 보관함에서 빼서 답장 편지에 붙임
create or replace function gift_send(p_owner uuid, p_gift text, p_reply uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  s gift_state%rowtype; v_tier text; i gift_inventory%rowtype;
begin
  select tier into v_tier from gift_catalog where id = p_gift;
  if v_tier is null then raise exception '알 수 없는 선물입니다'; end if;
  if v_tier = 'e' then raise exception '아주 드문 선물은 보낼 수 없어요'; end if;
  insert into gift_state (owner_id) values (p_owner) on conflict do nothing;
  select * into s from gift_state where owner_id = p_owner for update;
  if s.send_day is distinct from v_today then s.send_day := v_today; s.send_n := 0; end if;
  if s.send_n >= 2 then raise exception '오늘 보낼 수 있는 선물을 다 보냈어요 (하루 2개)'; end if;
  select * into i from gift_inventory where owner_id = p_owner and gift_id = p_gift for update;
  if not found or i.qty < 2 then raise exception '여분이 있는 선물만 보낼 수 있어요 (같은 선물 2개 이상)'; end if;
  -- 여분만 보내니 모음은 줄지 않음. 직접 주운 것부터 줄여서, 받은 선물로 교환권 조건을 채우는 길을 막음
  update gift_inventory set qty = qty - 1, received_qty = least(received_qty, qty - 1)
   where owner_id = p_owner and gift_id = p_gift;
  update gift_state set send_day = s.send_day, send_n = s.send_n + 1 where owner_id = p_owner;
  insert into letter_gifts (letter_id, gift_id, from_user) values (p_reply, p_gift, p_owner);
end;
$$;

-- 10. 주운 뒤 고르기: plane.sql 버전 + 답장에 선물 붙이기(p_gift). 인자가 하나 늘어서 옛 함수를 지우고 새로 만듦
drop function if exists decide_pickup(uuid, text, text);
create or replace function decide_pickup(p_letter uuid, p_action text, p_reply_body text default null, p_gift text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_pick pickups%rowtype;
  v_place places%rowtype;
  v_form text;
  v_reply uuid;
begin
  if p_gift is not null and p_action <> 'replied' then raise exception '선물은 답장에만 붙일 수 있어요'; end if;
  select * into v_pick from pickups
    where letter_id = p_letter and picker_id = v_uid and action is null for update;
  if not found then raise exception '고를 수 있는 편지가 없습니다'; end if;
  select * into v_place from places where id = v_pick.place_id;
  select form into v_form from drift_states where letter_id = p_letter;

  if p_action = 'kept' then
    update drift_states set state = 'kept', updated_at = now() where letter_id = p_letter;

  elsif p_action = 'released' then
    update drift_states
       set state = case when v_place.kind = 'island' then 'island'
                        when v_place.kind = 'orum' then 'orum'
                        when v_form = 'plane' then 'shore'
                        else 'coast' end,
           island_left = case when v_place.kind = 'island' then 24 else 0 end,
           plane = case when v_form = 'plane' then '{}'::jsonb else plane end,
           holder_id = null, picked_at = null, progress = 0, updated_at = now()
     where letter_id = p_letter;

  elsif p_action = 'replied' then
    if p_reply_body is null or length(trim(p_reply_body)) = 0 then
      raise exception '답장 내용을 써 주세요';
    end if;
    update drift_states set state = 'kept', updated_at = now() where letter_id = p_letter;
    if v_place.kind = 'orum' then
      v_reply := launch_letter('plane', p_reply_body, v_place.lat, v_place.lon, null, p_letter, null);
    else
      -- 섬에서 주웠으면 답장은 가장 가까운 본섬 해안에서 떠남
      if v_place.kind = 'island' then
        select * into v_place from places where kind = 'coast'
          order by distance_km(v_place.lat, v_place.lon, lat, lon) limit 1;
      end if;
      v_reply := launch_letter('bottle', p_reply_body, v_place.lat, v_place.lon, null, p_letter, null);
    end if;
    if p_gift is not null then perform gift_send(v_uid, p_gift, v_reply); end if;   -- 실패하면 답장도 함께 취소됨

  else
    raise exception '알 수 없는 선택: %', p_action;
  end if;

  update pickups set action = p_action, decided_at = now(), reply_letter_id = v_reply
   where id = v_pick.id;
  insert into drift_events (letter_id, type, place_id, zone_id)
    values (p_letter, p_action, v_pick.place_id, (select zone_id from places where id = v_pick.place_id));
  return v_reply;
end;
$$;

-- 11. 내 보관함 한 번에 읽기 (화면을 열 때)
create or replace function gift_mine()
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'own',  coalesce((select jsonb_object_agg(gift_id, qty) from gift_inventory where owner_id = auth.uid() and qty > 0), '{}'::jsonb),
    'rcv',  coalesce((select jsonb_object_agg(gift_id, received_qty) from gift_inventory where owner_id = auth.uid() and received_qty > 0), '{}'::jsonb),
    'sets', coalesce((select sets from gift_state where owner_id = auth.uid()), '{}'::jsonb),
    'sent_today', coalesce((select case when send_day = (now() at time zone 'Asia/Seoul')::date then send_n else 0 end from gift_state where owner_id = auth.uid()), 0),
    'recv_today', coalesce((select case when recv_day = (now() at time zone 'Asia/Seoul')::date then recv_n else 0 end from gift_state where owner_id = auth.uid()), 0));
$$;

-- 12. 권한: 내부 함수는 아무도 직접 못 부름 (브라우저는 gift_on_pick · gift_mine · decide_pickup만)
revoke execute on function gift_award_sets(uuid)            from public, anon, authenticated;
revoke execute on function gift_draw(uuid)                  from public, anon, authenticated;
revoke execute on function gift_send(uuid, text, uuid)      from public, anon, authenticated;
revoke execute on function gift_on_pick(uuid)               from public, anon;
revoke execute on function gift_mine()                      from public, anon;
revoke execute on function decide_pickup(uuid, text, text, text) from public, anon;
grant  execute on function gift_on_pick(uuid)               to authenticated;
grant  execute on function gift_mine()                      to authenticated;
grant  execute on function decide_pickup(uuid, text, text, text) to authenticated;
