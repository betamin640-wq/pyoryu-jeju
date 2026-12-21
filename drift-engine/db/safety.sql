-- 신고 · 차단 (서버 판)
-- 적용 전 확인: 이 파일은 아직 어떤 데이터베이스에도 적용하지 않았어요. Supabase SQL Editor에서
-- 맨 앞에 `begin;` 맨 끝에 `rollback;`을 붙여 오류가 없는지 먼저 보고, 괜찮으면 `commit;`으로 적용하세요.
-- 선행 파일: schema.sql → app.sql → plane.sql (pick_up을 이 파일이 새 버전으로 바꿔요. 그 뒤 gifts.sql이 있어도 pick_up은 건드리지 않아요)
--
-- 앱이 쓰는 것:
--   rpc('report_letter', { p_letter, p_reason, p_block })  주운 편지 신고. p_block이 true면 쓴 사람의 편지를 앞으로 받지 않음
--   rpc('blocked_letters')                                 내가 안 보기로 한 편지 id 목록 (차단한 사람의 편지 + 내가 신고한 편지)
-- 관리자(운영자)는 Supabase 대시보드 SQL Editor에서 report_queue 를 보고 moderate_letter 로 처리해요. 앱(브라우저)은 이 둘을 부를 수 없어요.
--
-- 규칙
--   · 쓴 사람은 누구인지 알 수 없어요. 차단은 "이 편지의 쓴 사람"을 서버가 찾아 기록하고, 앱에는 쓴 사람 id를 돌려주지 않아요.
--   · 서로 다른 3명이 신고하면 편지가 자동으로 review(검토 중)가 돼서 지도(sea_items)에서 사라지고 주울 수 없어요.
--   · 내 편지는 신고·차단할 수 없어요. 편지를 읽을 수 있는 사람(주운 사람)만 신고할 수 있어요.

-- 1. 차단 목록 (누가 누구의 편지를 안 받기로 했나). 쓰기·읽기 정책 없음 = 서버 함수만
create table if not exists user_blocks (
  blocker_id  uuid not null references profiles(id) on delete cascade,
  blocked_id  uuid not null references profiles(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
alter table user_blocks enable row level security;

-- 2. 신고하기
create or replace function report_letter(p_letter uuid, p_reason text, p_block boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_author uuid;
  v_n int;
  v_reason text := left(trim(coalesce(p_reason, '')), 200);
begin
  if v_uid is null then raise exception '로그인이 필요합니다'; end if;
  if v_reason = '' then raise exception '신고 이유를 골라 주세요'; end if;
  select author_id into v_author from letters where id = p_letter;
  if v_author is null then raise exception '찾을 수 없는 편지입니다'; end if;
  if v_author = v_uid then raise exception '내가 쓴 편지는 신고할 수 없어요'; end if;
  if not can_read_letter(p_letter) then raise exception '내가 주운 편지만 신고할 수 있어요'; end if;

  insert into letter_reports (letter_id, reporter_id, reason) values (p_letter, v_uid, v_reason)
    on conflict (letter_id, reporter_id) do update set reason = excluded.reason;
  select count(*) into v_n from letter_reports where letter_id = p_letter;
  if v_n >= 3 then
    update letters set moderation = 'review' where id = p_letter and moderation = 'ok';
  end if;

  if p_block then
    insert into user_blocks (blocker_id, blocked_id) values (v_uid, v_author) on conflict do nothing;
  end if;
  return jsonb_build_object('reports', v_n, 'blocked', coalesce(p_block, false));
end;
$$;

-- 3. 내가 안 보기로 한 편지 id (차단한 사람이 쓴 편지 + 내가 신고한 편지)
create or replace function blocked_letters()
returns setof uuid language sql stable security definer set search_path = public as $$
  select l.id from letters l join user_blocks b on b.blocked_id = l.author_id and b.blocker_id = auth.uid()
  union
  select r.letter_id from letter_reports r where r.reporter_id = auth.uid();
$$;

-- 4. 줍기: plane.sql 버전 + 검토 중·숨김 편지와 차단한 사람의 편지는 주울 수 없음
create or replace function pick_up(p_letter uuid, p_lat double precision, p_lon double precision)
returns table (letter_id uuid, body text, photo_path text, kind text, created_at timestamptz)
language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_state drift_states%rowtype;
  v_place places%rowtype;
begin
  if v_uid is null then raise exception '로그인이 필요합니다'; end if;
  insert into profiles (id) values (v_uid) on conflict (id) do nothing;

  select * into v_state from drift_states where drift_states.letter_id = p_letter for update;
  if not found or v_state.state not in ('coast', 'island', 'orum', 'shore') then
    raise exception '지금 주울 수 없는 편지입니다';
  end if;
  if exists (select 1 from letters where id = p_letter and author_id = v_uid) then
    raise exception '내가 띄운 편지는 주울 수 없습니다';
  end if;
  if exists (select 1 from letters where id = p_letter and moderation <> 'ok') then
    raise exception '지금 주울 수 없는 편지입니다';
  end if;
  if exists (select 1 from letters l join user_blocks b on b.blocked_id = l.author_id
              where l.id = p_letter and b.blocker_id = v_uid)
     or exists (select 1 from letter_reports r where r.letter_id = p_letter and r.reporter_id = v_uid) then
    raise exception '안 받기로 한 편지입니다';
  end if;
  select * into v_place from places where id = v_state.place_id;
  if distance_km(p_lat, p_lon, v_place.lat, v_place.lon) > (case when v_place.kind = 'orum' then 1.0 else 0.3 end) then
    raise exception '편지가 있는 곳 가까이 가야 주울 수 있습니다';
  end if;

  update drift_states
     set state = 'picked', holder_id = v_uid, picked_at = now(), progress = 0, updated_at = now()
   where drift_states.letter_id = p_letter;
  insert into pickups (letter_id, picker_id, place_id) values (p_letter, v_uid, v_place.id);
  insert into drift_events (letter_id, type, place_id, zone_id)
    values (p_letter, 'picked', v_place.id, v_place.zone_id);

  return query select l.id, l.body, l.photo_path, l.kind, l.created_at from letters l where l.id = p_letter;
end;
$$;

-- 5. 운영자용: 신고가 들어온 편지 목록 (신고 많은 순). 편지 내용과 신고 이유를 한 번에 봐요
create or replace view report_queue as
  select l.id as letter_id, l.moderation, l.kind, l.body, l.photo_path, l.created_at as written_at,
         count(r.id) as reports, max(r.created_at) as last_report,
         array_agg(r.reason order by r.created_at) as reasons
  from letters l join letter_reports r on r.letter_id = l.id
  group by l.id
  order by count(r.id) desc, max(r.created_at) desc;

-- 6. 운영자용: 처리. p_status = 'ok'(문제없음, 다시 보임) / 'review'(검토 중, 숨김) / 'hidden'(삭제 수준, 영구 숨김)
create or replace function moderate_letter(p_letter uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if p_status not in ('ok', 'review', 'hidden') then raise exception 'ok / review / hidden 중 하나여야 해요'; end if;
  update letters set moderation = p_status where id = p_letter;
  if not found then raise exception '찾을 수 없는 편지입니다'; end if;
end;
$$;

-- 7. 권한: 브라우저는 report_letter · blocked_letters · pick_up만 부를 수 있고, 운영자용은 아무도(앱) 못 부름
revoke execute on function report_letter(uuid, text, boolean) from public, anon;
revoke execute on function blocked_letters()                  from public, anon;
revoke execute on function pick_up(uuid, double precision, double precision) from public, anon;
revoke execute on function moderate_letter(uuid, text)        from public, anon, authenticated;
revoke all on report_queue from public, anon, authenticated;
grant execute on function report_letter(uuid, text, boolean) to authenticated;
grant execute on function blocked_letters()                  to authenticated;
grant execute on function pick_up(uuid, double precision, double precision) to authenticated;
