-- =====================================================================
-- 앱 연결용 추가 (server.sql 다음에 한 번 실행)
--  - 편지마다 이름(선택)을 남길 수 있게 letters.nick 추가
--  - launch_letter가 이름을 받도록 다시 만듦
-- =====================================================================

alter table letters add column if not exists nick text check (char_length(nick) <= 20);

drop function if exists launch_letter(text, text, double precision, double precision, text, uuid);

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
  v_max_km constant double precision := 1.0;   -- 장소에서 이만큼 안에 있어야 띄울 수 있음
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

  else
    raise exception '알 수 없는 종류: %', p_kind;
  end if;

  return v_id;
end;
$$;

-- 주운 뒤 고르기 (고침: 섬에서 주운 병을 "다시 바다로" 하면 섬 상태로 돌아가게)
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
       set state = case when v_place.kind = 'island' then 'island' else 'coast' end,
           island_left = case when v_place.kind = 'island' then 24 else 0 end,
           holder_id = null, picked_at = null, progress = 0, updated_at = now()
     where letter_id = p_letter;

  elsif p_action = 'replied' then
    if p_reply_body is null or length(trim(p_reply_body)) = 0 then
      raise exception '답장 내용을 써 주세요';
    end if;
    update drift_states set state = 'kept', updated_at = now() where letter_id = p_letter;
    -- 섬에서 주웠으면 답장은 가장 가까운 본섬 해안에서 떠남
    if v_place.kind = 'island' then
      select * into v_place from places where kind = 'coast'
        order by distance_km(v_place.lat, v_place.lon, lat, lon) limit 1;
    end if;
    v_reply := launch_letter('bottle', p_reply_body, v_place.lat, v_place.lon, null, p_letter, null);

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

revoke execute on function launch_letter(text, text, double precision, double precision, text, uuid, text) from public, anon;
grant execute on function launch_letter(text, text, double precision, double precision, text, uuid, text) to authenticated;
