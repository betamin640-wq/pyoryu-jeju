-- =====================================================================
-- 서버 함수(drift-hour)가 쓰는 DB 부분
-- 실행 순서: schema.sql → seed.sql → server.sql  (SQL Editor에 붙여 넣고 Run)
-- 앱(anon, authenticated)은 이 파일의 어떤 것도 쓸 수 없고, 서버(service_role)만 씁니다.
-- =====================================================================

-- 장소별 최근 30일 방문 수 (엔진의 쏠림 보정용)
create or replace view place_visits as
  select place_id, count(*)::int as n
  from drift_events
  where place_id is not null
    and type in ('launch', 'move', 'land', 'to_sea')
    and at > now() - interval '30 days'
  group by place_id;

revoke all on place_visits from anon, authenticated;
grant select on place_visits to service_role;


-- 엔진 결과를 한 번에 저장
--  p_states: 엔진이 바꾼 상태들. expected_updated_at 이 지금 값과 같을 때만 바꿈
--            (엔진이 계산하는 사이에 누가 병을 주웠으면 그 병은 건드리지 않음)
--  p_events: 표류 기록. 상태를 실제로 바꾼 편지의 기록만 남김
--  같은 시간을 두 번 처리하면 engine_runs 기본키 때문에 오류로 멈춤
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
      updated_at      = now()
    where letter_id = (s->>'letter_id')::uuid
      and updated_at = (s->>'expected_updated_at')::timestamptz
      and state in ('coast', 'offshore', 'island', 'river');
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

revoke execute on function engine_apply(timestamptz, jsonb, jsonb, jsonb) from public, anon, authenticated;
grant execute on function engine_apply(timestamptz, jsonb, jsonb, jsonb) to service_role;
