-- =====================================================================
-- 종이비행기 추가 (app.sql 다음에 한 번 실행. 여러 번 실행해도 괜찮습니다)
--  - 오름 12곳을 places에 kind = 'orum'으로 넣음 (id는 data.js orums와 같음)
--  - letters.kind / drift_states.form 에 'plane'
--  - drift_states.state 에 'orum'(오름에 내려앉음) / 'shore'(바닷가에 떨어짐) / 'flying'(나는 중)
--  - drift_events.type 에 'fly' / 'alight' / 'wet'
--  - drift_states.plane: 엔진 내부 값 (젖은 시간, 비행 남은 시간, 출발·목적지)
--  - launch_letter / pick_up / decide_pickup / engine_apply / sea_items 를 종이비행기에 맞게 다시 만듦
-- =====================================================================

-- 1. 이름 없이 만든 check 제약을 찾아 지우는 도우미 (정의에 들어 있는 글자로 찾음)
do $$
declare r record;
begin
  for r in
    select conrelid::regclass as tbl, conname
    from pg_constraint
    where contype = 'c'
      and (
        (conrelid = 'places'::regclass       and pg_get_constraintdef(oid) like '%''island''%') or
        (conrelid = 'letters'::regclass      and pg_get_constraintdef(oid) like '%''boat''%') or
        (conrelid = 'drift_states'::regclass and (pg_get_constraintdef(oid) like '%''boat''%' or pg_get_constraintdef(oid) like '%''offshore''%')) or
        (conrelid = 'drift_events'::regclass and pg_get_constraintdef(oid) like '%''to_sea''%')
      )
  loop
    execute format('alter table %s drop constraint %I', r.tbl, r.conname);
  end loop;
end $$;

alter table places add constraint places_kind_check check (kind in ('coast', 'island', 'orum'));
alter table letters add constraint letters_kind_check check (kind in ('bottle', 'boat', 'plane'));
alter table letters add constraint letters_launch_check check (
  (kind in ('bottle', 'plane') and launch_place_id is not null) or (kind = 'boat' and launch_river_id is not null));
alter table drift_states add constraint drift_states_form_check check (form in ('bottle', 'boat', 'plane'));
alter table drift_states add constraint drift_states_state_check check (state in (
  'coast', 'offshore', 'island', 'river', 'orum', 'shore', 'flying', 'picked', 'kept'));
alter table drift_events add constraint drift_events_type_check check (type in (
  'launch', 'move', 'offshore', 'land', 'to_sea', 'fly', 'alight', 'wet',
  'picked', 'kept', 'replied', 'released'));

alter table drift_states add column if not exists plane jsonb;

-- 2. 오름 (좌표는 대략값, 바람은 중산간 날씨)
insert into places (id, name, kind, lat, lon, zone_id) values
  ('geumak',       '금오름',       'orum', 33.3539, 126.3054, 'midland'),
  ('saebyeol',     '새별오름',     'orum', 33.3660, 126.3571, 'midland'),
  ('nokkome',      '노꼬메오름',   'orum', 33.4040, 126.4060, 'midland'),
  ('eoseungsaeng', '어승생악',     'orum', 33.3920, 126.4945, 'midland'),
  ('mulchat',      '물찻오름',     'orum', 33.4170, 126.6270, 'midland'),
  ('geomun',       '거문오름',     'orum', 33.4530, 126.7170, 'midland'),
  ('muryeongari',  '물영아리오름', 'orum', 33.3700, 126.6930, 'midland'),
  ('abu',          '아부오름',     'orum', 33.4440, 126.7680, 'midland'),
  ('baegyagi',     '백약이오름',   'orum', 33.4330, 126.7810, 'midland'),
  ('darangshi',    '다랑쉬오름',   'orum', 33.4777, 126.8212, 'midland'),
  ('yongnuni',     '용눈이오름',   'orum', 33.4590, 126.8320, 'midland'),
  ('ttarabi',      '따라비오름',   'orum', 33.3875, 126.7730, 'midland')
on conflict (id) do update set name = excluded.name, kind = excluded.kind, lat = excluded.lat, lon = excluded.lon, zone_id = excluded.zone_id;

-- 3. 지도에 보이는 편지 (내용 없이 위치만). 나는 중인 종이비행기는 위치 대신 plane 값으로 앱이 계산
create or replace view sea_items as
  select s.letter_id, s.form, s.state, s.place_id, s.river_id, s.river_idx,
         coalesce(p.lat, rp.lat) as lat,
         coalesce(p.lon, rp.lon) as lon,
         s.updated_at, s.plane
  from drift_states s
  join letters l on l.id = s.letter_id
  left join places p on p.id = s.place_id
  left join river_points rp on rp.river_id = s.river_id and rp.seq = s.river_idx
  where s.state in ('coast', 'island', 'river', 'offshore', 'orum', 'shore', 'flying')
    and l.moderation = 'ok';

-- 4. 편지 띄우기: 'plane'이면 가장 가까운 오름(5km 안)에서 날림. 첫 비행은 다음 정시 엔진이 바람을 보고 정함
create or replace function launch_letter(p_kind text, p_body text, p_lat double precision,
                                         p_lon double precision, p_photo_path text default null,
                                         p_reply_to uuid default null, p_nick text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_place places%rowtype;
  v_point river_points%rowtype;
  v_zone text;
  v_id uuid;
  v_nick text := nullif(trim(coalesce(p_nick, '')), '');
  v_max_km constant double precision := 1.0;   -- 해안·하천에서 이만큼 안에 있어야 띄울 수 있음
  v_orum_km constant double precision := 5.0;  -- 오름에서 이만큼 안이면 종이비행기를 날릴 수 있음
begin
  if v_uid is null then raise exception '로그인이 필요합니다'; end if;
  insert into profiles (id) values (v_uid) on conflict (id) do nothing;

  if (select count(*) from letters where author_id = v_uid and created_at > now() - interval '1 day') >= 5 then
    raise exception '하루에 띄울 수 있는 편지는 5통입니다';
  end if;
  if p_body is null or length(trim(p_body)) = 0 then raise exception '편지 내용을 써 주세요'; end if;

  if p_kind = 'bottle' then
    select * into v_place from places
      where kind = 'coast'
      order by distance_km(p_lat, p_lon, lat, lon) limit 1;
    if distance_km(p_lat, p_lon, v_place.lat, v_place.lon) > v_max_km then
      raise exception '해안 장소 가까이(1km 안)에서만 유리병을 띄울 수 있습니다';
    end if;
    insert into letters (author_id, kind, body, nick, photo_path, launch_place_id, reply_to)
      values (v_uid, 'bottle', trim(p_body), v_nick, p_photo_path, v_place.id, p_reply_to)
      returning id into v_id;
    insert into drift_states (letter_id, form, state, place_id)
      values (v_id, 'bottle', 'coast', v_place.id);
    insert into drift_events (letter_id, type, place_id, zone_id)
      values (v_id, 'launch', v_place.id, v_place.zone_id);

  elsif p_kind = 'boat' then
    select rp.* into v_point from river_points rp
      where rp.seq < (select max(x.seq) from river_points x where x.river_id = rp.river_id)
      order by distance_km(p_lat, p_lon, rp.lat, rp.lon) limit 1;
    if distance_km(p_lat, p_lon, v_point.lat, v_point.lon) > v_max_km then
      raise exception '하천 가까이(1km 안)에서만 병을 띄울 수 있습니다';
    end if;
    select zone_id into v_zone from rivers where id = v_point.river_id;
    insert into letters (author_id, kind, body, nick, photo_path, launch_river_id, reply_to)
      values (v_uid, 'boat', trim(p_body), v_nick, p_photo_path, v_point.river_id, p_reply_to)
      returning id into v_id;
    insert into drift_states (letter_id, form, state, river_id, river_idx)
      values (v_id, 'boat', 'river', v_point.river_id, v_point.seq);
    insert into drift_events (letter_id, type, river_id, river_idx, zone_id)
      values (v_id, 'launch', v_point.river_id, v_point.seq, v_zone);

  elsif p_kind = 'plane' then
    select * into v_place from places
      where kind = 'orum'
      order by distance_km(p_lat, p_lon, lat, lon) limit 1;
    if not found or distance_km(p_lat, p_lon, v_place.lat, v_place.lon) > v_orum_km then
      raise exception '오름 가까이(5km 안)에서만 종이비행기를 날릴 수 있습니다';
    end if;
    insert into letters (author_id, kind, body, nick, photo_path, launch_place_id, reply_to)
      values (v_uid, 'plane', trim(p_body), v_nick, p_photo_path, v_place.id, p_reply_to)
      returning id into v_id;
    insert into drift_states (letter_id, form, state, place_id, plane)
      values (v_id, 'plane', 'orum', v_place.id, '{}'::jsonb);
    insert into drift_events (letter_id, type, place_id, zone_id)
      values (v_id, 'launch', v_place.id, v_place.zone_id);

  else
    raise exception '알 수 없는 종류: %', p_kind;
  end if;

  return v_id;
end;
$$;

-- 5. 줍기: 해안·섬의 병은 300m 안, 오름에 내려앉은 종이비행기는 1km 안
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

-- 6. 주운 뒤 고르기: 종이비행기를 놓아주면 그 자리(오름 / 바닷가)로, 오름에서 답장하면 새 종이비행기
create or replace function decide_pickup(p_letter uuid, p_action text, p_reply_body text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_pick pickups%rowtype;
  v_place places%rowtype;
  v_form text;
  v_reply uuid;
begin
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

-- 7. 엔진 결과 저장: plane 값과 새 상태도 저장
create or replace function engine_apply(p_hour timestamptz, p_params jsonb, p_states jsonb, p_events jsonb)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  s jsonb;
  v_done uuid[] := '{}';
  v_skipped int := 0;
  v_events int;
  v_moved int;
begin
  insert into engine_runs (hour_at, params) values (p_hour, p_params);

  for s in select * from jsonb_array_elements(p_states) loop
    update drift_states set
      form            = s->>'form',
      state           = s->>'state',
      place_id        = s->>'place_id',
      river_id        = s->>'river_id',
      river_idx       = (s->>'river_idx')::int,
      progress        = (s->>'progress')::real,
      offshore_hours  = (s->>'offshore_hours')::int,
      offshore_left   = (s->>'offshore_left')::int,
      offshore_target = case when jsonb_typeof(s->'offshore_target') = 'object' then s->'offshore_target' end,
      island_left     = (s->>'island_left')::int,
      idle_hours      = (s->>'idle_hours')::int,
      plane           = case when jsonb_typeof(s->'plane') = 'object' then s->'plane' end,
      updated_at      = now()
    where letter_id = (s->>'letter_id')::uuid
      and updated_at = (s->>'expected_updated_at')::timestamptz
      and state in ('coast', 'offshore', 'island', 'river', 'orum', 'shore', 'flying');
    if found then
      v_done := v_done || (s->>'letter_id')::uuid;
    else
      v_skipped := v_skipped + 1;
    end if;
  end loop;

  insert into drift_events (letter_id, at, type, place_id, river_id, river_idx, zone_id, vec, wsd, rn1)
    select (e->>'letter_id')::uuid, p_hour, e->>'type', e->>'place_id', e->>'river_id',
           (e->>'river_idx')::int, e->>'zone_id', (e->>'vec')::real, (e->>'wsd')::real, (e->>'rn1')::real
    from jsonb_array_elements(p_events) with ordinality as x(e, ord)
    where (e->>'letter_id')::uuid = any (v_done)
    order by ord;
  get diagnostics v_events = row_count;

  select count(distinct (e->>'letter_id')) into v_moved
    from jsonb_array_elements(p_events) e
    where (e->>'letter_id')::uuid = any (v_done);

  update engine_runs set moved = v_moved where hour_at = p_hour;
  return jsonb_build_object('updated', coalesce(array_length(v_done, 1), 0), 'skipped', v_skipped,
                            'events', v_events, 'moved', v_moved);
end;
$$;

-- 권한 (다시 만든 함수도 처음과 같게)
revoke execute on function launch_letter(text, text, double precision, double precision, text, uuid, text) from public, anon;
grant execute on function launch_letter(text, text, double precision, double precision, text, uuid, text) to authenticated;
revoke execute on function engine_apply(timestamptz, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function engine_apply(timestamptz, jsonb, jsonb, jsonb) to service_role;
