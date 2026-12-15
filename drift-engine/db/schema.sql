-- =====================================================================
-- 표류 DB 구조 (Supabase / PostgreSQL)
--
-- 실행 순서: schema.sql → seed.sql  (Supabase 대시보드 > SQL Editor에 붙여 넣고 Run)
-- 로그인: Supabase "익명 로그인(Anonymous sign-in)"을 켜서 회원가입 없이 쓰는 것을 전제로 합니다.
--
-- 원칙
--  1. 떠다니는 편지의 "내용"은 쓴 사람과 주운 사람만 볼 수 있다. 지도에는 위치만 보인다.
--  2. 사용자의 실제 GPS 좌표는 저장하지 않는다. 띄운 장소·주운 장소(정해진 장소 id)만 남긴다.
--  3. 편지 위치를 바꾸는 일(표류)은 서버(1시간마다 도는 엔진)만 한다. 앱은 아래 함수(RPC)만 부른다.
-- =====================================================================


-- ---------------------------------------------------------------------
-- 1. 지도 기본 데이터 (seed.sql로 채움, 누구나 읽기)
-- ---------------------------------------------------------------------

-- 날씨 지역 (기상청 격자 nx, ny 포함)
create table weather_zones (
  id    text primary key,              -- 'jeju', 'seongsan' ...
  name  text not null,
  lat   double precision not null,
  lon   double precision not null,
  nx    int not null,
  ny    int not null
);

-- 해안 장소와 부속섬
create table places (
  id          text primary key,        -- 'hyeopjae', 'udo' ...
  name        text not null,
  kind        text not null check (kind in ('coast', 'island')),
  ring_order  int unique,              -- 해안만: 섬을 시계 방향으로 도는 순서 (0부터)
  lat         double precision not null,
  lon         double precision not null,
  zone_id     text not null references weather_zones(id),
  popular     boolean not null default false,
  verified    boolean not null default false,   -- 좌표를 실제 지도로 확인했는지
  check ((kind = 'coast') = (ring_order is not null))
);

-- 하천과 하천 위 지점 (상류 seq=0 → 하구)
create table rivers (
  id              text primary key,    -- 'cheonmicheon' ...
  name            text not null,
  zone_id         text not null references weather_zones(id),  -- 비를 재는 지역
  mouth_place_id  text not null references places(id),          -- 하구에서 유리병으로 바뀌는 해안 장소
  mvp             boolean not null default false,
  verified        boolean not null default false
);

create table river_points (
  river_id  text not null references rivers(id) on delete cascade,
  seq       int  not null,
  name      text not null,
  lat       double precision not null,
  lon       double precision not null,
  primary key (river_id, seq)
);


-- ---------------------------------------------------------------------
-- 2. 날씨 (서버가 1시간마다 기상청에서 받아 저장, 누구나 읽기)
-- ---------------------------------------------------------------------

create table weather_obs (
  zone_id      text not null references weather_zones(id),
  observed_at  timestamptz not null,   -- 기상청 기준 시각(정각)
  vec          real not null,          -- 풍향(도, 불어오는 방향)
  wsd          real not null,          -- 풍속(m/s)
  rn1          real not null default 0,-- 1시간 강수량(mm)
  source       text not null default 'kma',   -- 'kma' 또는 시험용 'mock'
  primary key (zone_id, observed_at)
);

create table weather_alerts (
  id            bigint generated always as identity primary key,
  zone_id       text references weather_zones(id),  -- null이면 제주 전체
  alert_type    text not null,         -- '강풍', '호우', '풍랑', '태풍' ...
  level         text not null,         -- '주의보', '경보'
  starts_at     timestamptz not null,
  ends_at       timestamptz,           -- null이면 아직 발효 중
  raw           jsonb                  -- 기상청 원본 응답
);
create index weather_alerts_active on weather_alerts (ends_at);


-- ---------------------------------------------------------------------
-- 3. 사용자와 편지
-- ---------------------------------------------------------------------

create table profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  nickname    text check (char_length(nickname) <= 20),   -- 표해록에 쓰는 이름, 없어도 됨
  created_at  timestamptz not null default now()
);

create table letters (
  id               uuid primary key default gen_random_uuid(),
  author_id        uuid not null references profiles(id) on delete cascade,
  kind             text not null check (kind in ('bottle', 'boat')),  -- 처음 띄운 모양
  body             text not null check (char_length(body) between 1 and 1000),
  photo_path       text,                -- Supabase Storage 경로 (사진은 선택)
  launch_place_id  text references places(id),   -- 유리병: 띄운 해안 장소
  launch_river_id  text references rivers(id),   -- 종이배: 띄운 하천
  reply_to         uuid references letters(id) on delete set null,  -- 답장이면 원래 편지
  moderation       text not null default 'ok' check (moderation in ('ok', 'review', 'hidden')),
  created_at       timestamptz not null default now(),
  check ((kind = 'bottle' and launch_place_id is not null)
      or (kind = 'boat'   and launch_river_id is not null))
);
create index letters_author on letters (author_id, created_at desc);

-- 편지의 지금 상태 = 엔진(engine.js)의 item과 1:1. 엔진만 바꿈.
create table drift_states (
  letter_id        uuid primary key references letters(id) on delete cascade,
  form             text not null check (form in ('bottle', 'boat')),  -- 지금 모양 (종이배 → 하구에서 bottle)
  state            text not null check (state in ('coast', 'offshore', 'island', 'river', 'picked', 'kept')),
  place_id         text references places(id),   -- coast / island / picked / kept 일 때 위치
  river_id         text references rivers(id),   -- river 일 때
  river_idx        int,
  -- 아래는 엔진 내부 값 (그대로 저장했다가 다음 시간에 다시 넣음)
  progress         real not null default 0,
  offshore_hours   int  not null default 0,
  offshore_left    int  not null default 0,
  offshore_target  jsonb,
  island_left      int  not null default 0,
  idle_hours       int  not null default 0,
  holder_id        uuid references profiles(id), -- picked / kept 일 때 가진 사람
  picked_at        timestamptz,
  updated_at       timestamptz not null default now()
);
create index drift_states_where on drift_states (state, place_id);

-- 표류 기록 = 내 표류 화면의 경로, 표해록의 재료. 구간마다 그때 날씨를 함께 남김.
create table drift_events (
  id          bigint generated always as identity primary key,
  letter_id   uuid not null references letters(id) on delete cascade,
  at          timestamptz not null default now(),
  type        text not null check (type in (
                'launch', 'move', 'offshore', 'land', 'to_sea',      -- 엔진
                'picked', 'kept', 'replied', 'released')),          -- 사람
  place_id    text references places(id),
  river_id    text references rivers(id),
  river_idx   int,
  zone_id     text references weather_zones(id),
  vec         real,
  wsd         real,
  rn1         real
);
create index drift_events_letter on drift_events (letter_id, at);
create index drift_events_place  on drift_events (place_id, at);   -- 쏠림 보정(장소별 방문 수)용

-- 주운 기록. 주운 뒤 고른 행동(간직하기 / 답장 띄우기 / 다시 바다로)을 남김.
create table pickups (
  id               bigint generated always as identity primary key,
  letter_id        uuid not null references letters(id) on delete cascade,
  picker_id        uuid not null references profiles(id) on delete cascade,
  place_id         text not null references places(id),
  picked_at        timestamptz not null default now(),
  action           text check (action in ('kept', 'replied', 'released')),  -- null = 아직 고르는 중
  decided_at       timestamptz,
  reply_letter_id  uuid references letters(id) on delete set null
);
create unique index pickups_one_open on pickups (letter_id) where action is null;
create index pickups_picker on pickups (picker_id, picked_at desc);

-- AI 표해록 (편지 한 통의 여정을 이야기로 정리)
create table logbooks (
  id          bigint generated always as identity primary key,
  letter_id   uuid not null references letters(id) on delete cascade,
  owner_id    uuid not null references profiles(id) on delete cascade,
  content     text not null,
  model       text,                      -- 만든 AI 모델 이름
  created_at  timestamptz not null default now(),
  unique (letter_id, owner_id)
);

-- 신고 (3건 이상이면 moderation = 'review' 로 바꾸는 것은 서버에서)
create table letter_reports (
  id           bigint generated always as identity primary key,
  letter_id    uuid not null references letters(id) on delete cascade,
  reporter_id  uuid not null references profiles(id) on delete cascade,
  reason       text not null check (char_length(reason) <= 200),
  created_at   timestamptz not null default now(),
  unique (letter_id, reporter_id)
);

-- 엔진 실행 기록 (같은 시간을 두 번 돌리지 않게, 문제 생겼을 때 추적용)
create table engine_runs (
  hour_at     timestamptz primary key,    -- 처리한 날씨 시각
  params      jsonb not null,             -- 그때 쓴 엔진 숫자
  moved       int not null default 0,
  ran_at      timestamptz not null default now()
);


-- ---------------------------------------------------------------------
-- 4. 지도에 보이는 병 (내용 없이 위치만)
-- ---------------------------------------------------------------------

create view sea_items as
  select s.letter_id, s.form, s.state, s.place_id, s.river_id, s.river_idx,
         coalesce(p.lat, rp.lat) as lat,
         coalesce(p.lon, rp.lon) as lon,
         s.updated_at
  from drift_states s
  join letters l on l.id = s.letter_id
  left join places p on p.id = s.place_id
  left join river_points rp on rp.river_id = s.river_id and rp.seq = s.river_idx
  where s.state in ('coast', 'island', 'river', 'offshore')
    and l.moderation = 'ok';
-- 이 view는 만든 사람 권한으로 돌아서 RLS를 거치지 않습니다. 대신 내용(body)과 작성자를 아예 빼 두었습니다.


-- ---------------------------------------------------------------------
-- 5. 도우미 함수
-- ---------------------------------------------------------------------

-- 두 지점 사이 거리(km)
create or replace function distance_km(lat1 double precision, lon1 double precision,
                                       lat2 double precision, lon2 double precision)
returns double precision language sql immutable as $$
  select 6371 * 2 * asin(sqrt(
    power(sin(radians(lat2 - lat1) / 2), 2) +
    cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lon2 - lon1) / 2), 2)));
$$;

-- 이 사용자가 이 편지 내용을 볼 수 있나 (쓴 사람 또는 주운 사람)
-- RLS 정책끼리 서로 부르다 무한 반복되는 것을 막으려고 security definer로 만듦
create or replace function can_read_letter(p_letter uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from letters  where id = p_letter and author_id = auth.uid())
      or exists (select 1 from pickups  where letter_id = p_letter and picker_id = auth.uid());
$$;


-- ---------------------------------------------------------------------
-- 6. 앱이 부르는 함수 (RPC)
--    supabase.rpc('launch_letter', {...}) 처럼 부릅니다.
-- ---------------------------------------------------------------------

-- 편지 띄우기: 지금 GPS에서 가까운 해안 장소(유리병) 또는 하천 지점(종이배)을 찾아 띄움.
-- GPS 좌표는 장소를 찾는 데만 쓰고 저장하지 않음.
create or replace function launch_letter(p_kind text, p_body text, p_lat double precision,
                                         p_lon double precision, p_photo_path text default null,
                                         p_reply_to uuid default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_place places%rowtype;
  v_point river_points%rowtype;
  v_zone text;
  v_id uuid;
  v_max_km constant double precision := 1.0;   -- 장소에서 이만큼 안에 있어야 띄울 수 있음
begin
  if v_uid is null then raise exception '로그인이 필요합니다'; end if;
  insert into profiles (id) values (v_uid) on conflict (id) do nothing;

  if (select count(*) from letters where author_id = v_uid and created_at > now() - interval '1 day') >= 5 then
    raise exception '하루에 띄울 수 있는 편지는 5통입니다';
  end if;

  if p_kind = 'bottle' then
    select * into v_place from places
      where kind = 'coast'
      order by distance_km(p_lat, p_lon, lat, lon) limit 1;
    if distance_km(p_lat, p_lon, v_place.lat, v_place.lon) > v_max_km then
      raise exception '해안 장소 가까이에서만 유리병을 띄울 수 있습니다';
    end if;
    insert into letters (author_id, kind, body, photo_path, launch_place_id, reply_to)
      values (v_uid, 'bottle', p_body, p_photo_path, v_place.id, p_reply_to)
      returning id into v_id;
    insert into drift_states (letter_id, form, state, place_id)
      values (v_id, 'bottle', 'coast', v_place.id);
    insert into drift_events (letter_id, type, place_id, zone_id)
      values (v_id, 'launch', v_place.id, v_place.zone_id);

  elsif p_kind = 'boat' then
    -- 하구 지점(각 하천의 마지막 점)에서는 띄우지 않음: 거기는 이미 바다
    select rp.* into v_point from river_points rp
      where rp.seq < (select max(x.seq) from river_points x where x.river_id = rp.river_id)
      order by distance_km(p_lat, p_lon, rp.lat, rp.lon) limit 1;
    if distance_km(p_lat, p_lon, v_point.lat, v_point.lon) > v_max_km then
      raise exception '하천 가까이에서만 종이배를 띄울 수 있습니다';
    end if;
    select zone_id into v_zone from rivers where id = v_point.river_id;
    insert into letters (author_id, kind, body, photo_path, launch_river_id, reply_to)
      values (v_uid, 'boat', p_body, p_photo_path, v_point.river_id, p_reply_to)
      returning id into v_id;
    insert into drift_states (letter_id, form, state, river_id, river_idx)
      values (v_id, 'boat', 'river', v_point.river_id, v_point.seq);
    insert into drift_events (letter_id, type, river_id, river_idx, zone_id)
      values (v_id, 'launch', v_point.river_id, v_point.seq, v_zone);

  else
    raise exception '알 수 없는 종류: %', p_kind;
  end if;

  return v_id;
end;
$$;

-- 병 줍기: 그 장소 300m 안에 있어야 하고, 내가 쓴 병은 못 주움. 주우면 내용을 돌려줌.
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
  if not found or v_state.state not in ('coast', 'island') then
    raise exception '지금 주울 수 없는 병입니다';
  end if;
  if exists (select 1 from letters where id = p_letter and author_id = v_uid) then
    raise exception '내가 띄운 병은 주울 수 없습니다';
  end if;
  select * into v_place from places where id = v_state.place_id;
  if distance_km(p_lat, p_lon, v_place.lat, v_place.lon) > 0.3 then
    raise exception '병이 있는 곳 가까이 가야 주울 수 있습니다';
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

-- 주운 뒤 고르기: 'kept'(간직하기) / 'released'(다시 바다로) / 'replied'(답장 띄우기)
-- 답장: 원래 편지는 주운 사람이 간직하고, 답장은 주운 장소에서 새 유리병으로 띄움.
create or replace function decide_pickup(p_letter uuid, p_action text, p_reply_body text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  v_uid uuid := auth.uid();
  v_pick pickups%rowtype;
  v_place places%rowtype;
  v_reply uuid;
begin
  select * into v_pick from pickups
    where letter_id = p_letter and picker_id = v_uid and action is null for update;
  if not found then raise exception '고를 수 있는 병이 없습니다'; end if;
  select * into v_place from places where id = v_pick.place_id;

  if p_action = 'kept' then
    update drift_states set state = 'kept', updated_at = now() where letter_id = p_letter;

  elsif p_action = 'released' then
    update drift_states
       set state = 'coast', holder_id = null, picked_at = null, progress = 0, updated_at = now()
     where letter_id = p_letter;

  elsif p_action = 'replied' then
    if p_reply_body is null or length(trim(p_reply_body)) = 0 then
      raise exception '답장 내용을 써 주세요';
    end if;
    update drift_states set state = 'kept', updated_at = now() where letter_id = p_letter;
    v_reply := launch_letter('bottle', p_reply_body, v_place.lat, v_place.lon, null, p_letter);

  else
    raise exception '알 수 없는 선택: %', p_action;
  end if;

  update pickups set action = p_action, decided_at = now(), reply_letter_id = v_reply
   where id = v_pick.id;
  insert into drift_events (letter_id, type, place_id, zone_id)
    values (p_letter, p_action, v_place.id, v_place.zone_id);
  return v_reply;
end;
$$;


-- ---------------------------------------------------------------------
-- 7. 보안 규칙 (RLS)
--    표가 켜져 있으면, 정책에 맞는 행만 앱에서 읽을 수 있습니다.
--    쓰기는 위 함수와 서버(service role)만 합니다.
-- ---------------------------------------------------------------------

alter table weather_zones  enable row level security;
alter table places         enable row level security;
alter table rivers         enable row level security;
alter table river_points   enable row level security;
alter table weather_obs    enable row level security;
alter table weather_alerts enable row level security;
alter table profiles       enable row level security;
alter table letters        enable row level security;
alter table drift_states   enable row level security;
alter table drift_events   enable row level security;
alter table pickups        enable row level security;
alter table logbooks       enable row level security;
alter table letter_reports enable row level security;
alter table engine_runs    enable row level security;   -- 정책 없음 = 서버만

-- 지도·날씨: 누구나 읽기
create policy read_all on weather_zones  for select using (true);
create policy read_all on places         for select using (true);
create policy read_all on rivers         for select using (true);
create policy read_all on river_points   for select using (true);
create policy read_all on weather_obs    for select using (true);
create policy read_all on weather_alerts for select using (true);

-- 내 프로필
create policy own_select on profiles for select using (id = auth.uid());
create policy own_insert on profiles for insert with check (id = auth.uid());
create policy own_update on profiles for update using (id = auth.uid()) with check (id = auth.uid());

-- 편지·상태·기록: 쓴 사람 또는 주운 사람만
create policy readers on letters      for select using (can_read_letter(id));
create policy readers on drift_states for select using (can_read_letter(letter_id));
create policy readers on drift_events for select using (can_read_letter(letter_id));

-- 주운 기록: 주운 사람, 그리고 편지를 쓴 사람(누가 주웠는지는 uuid라 알 수 없음)
create policy readers on pickups for select using (
  picker_id = auth.uid()
  or exists (select 1 from letters l where l.id = pickups.letter_id and l.author_id = auth.uid()));

-- 표해록: 내 것만
create policy own_select on logbooks for select using (owner_id = auth.uid());

-- 신고: 내가 볼 수 있는 편지만 신고
create policy own_insert on letter_reports for insert
  with check (reporter_id = auth.uid() and can_read_letter(letter_id));

-- 지도용 view와 RPC 권한
grant select on sea_items to anon, authenticated;
revoke execute on function launch_letter(text, text, double precision, double precision, text, uuid) from public, anon;
revoke execute on function pick_up(uuid, double precision, double precision) from public, anon;
revoke execute on function decide_pickup(uuid, text, text) from public, anon;
grant execute on function launch_letter(text, text, double precision, double precision, text, uuid) to authenticated;
grant execute on function pick_up(uuid, double precision, double precision) to authenticated;
grant execute on function decide_pickup(uuid, text, text) to authenticated;
