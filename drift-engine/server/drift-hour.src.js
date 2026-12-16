/*
 * 표류 서버 함수 drift-hour: 1시간마다 한 번
 *   1. 기상청 초단기실황으로 7개 지역 날씨를 받아 weather_obs에 저장
 *   2. DB의 떠 있는 병(drift_states)을 엔진(engine.js) 세계로 옮기고 1시간 진행
 *   3. 바뀐 상태와 표류 기록(drift_events)을 engine_apply 함수로 한 번에 저장
 *
 * 이 파일은 원본입니다. build-function.ps1이 engine.js와 합쳐
 * supabase/functions/drift-hour/index.ts 를 만듭니다. Supabase에는 그 index.ts를 붙여 넣으세요.
 *
 * 비밀 값 (Supabase > Edge Functions > Secrets)
 *   KMA_SERVICE_KEY : 기상청 API허브 인증키
 *   CRON_SECRET     : 자동 실행(cron)만 이 함수를 부를 수 있게 하는 암호 문자열
 *   (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY 는 Supabase가 자동으로 넣어 줍니다)
 *
 * 요청 본문(선택): { "dryRun": true }  → 저장하지 않고 결과만 돌려줌 (처음 시험할 때)
 */

var CENTER = { lat: 33.37, lon: 126.55 };
var LIVE_STATES = ['coast', 'offshore', 'island', 'river', 'orum', 'shore', 'flying'];
var HOUR_MS = 3600 * 1000;

// ---------- 시각 ----------
// 기상청 초단기실황 기준 시각: 정각 40분 이후면 이번 정각, 아니면 한 시간 전 정각 (한국 시간)
function kmaBaseHour(now) {
  var kst = new Date(now.getTime() + 9 * HOUR_MS);
  if (kst.getUTCMinutes() < 40) kst = new Date(kst.getTime() - HOUR_MS);
  kst.setUTCMinutes(0, 0, 0);
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  return {
    at: new Date(kst.getTime() - 9 * HOUR_MS),   // 실제 시각(UTC 기준 Date)
    base_date: kst.getUTCFullYear() + pad(kst.getUTCMonth() + 1) + pad(kst.getUTCDate()),
    base_time: pad(kst.getUTCHours()) + '00'
  };
}

// ---------- 기상청 ----------
function kmaWeather(key, fetchFn) {
  fetchFn = fetchFn || fetch;
  key = String(key).trim().replace(/^["']|["']$/g, '');   // 붙여 넣을 때 섞인 공백·따옴표 제거
  var apihub = key.length <= 40 && !/[%+\/=]/.test(key);
  function urlOf(op, q) {
    return apihub
      ? 'https://apihub.kma.go.kr/api/typ02/openApi/VilageFcstInfoService_2.0/' + op + '?' + q + '&authKey=' + encodeURIComponent(key)
      : 'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/' + op + '?serviceKey=' +
        (/%[0-9A-Fa-f]{2}/.test(key) ? key : encodeURIComponent(key)) + '&' + q;
  }
  // 하늘상태(SKY 1맑음·3구름많음·4흐림): 초단기실황에는 없어 초단기예보에서 받는다.
  // 예보는 매시 30분 발표라, 실황 기준 시각 30분 전(직전 발표)의 첫 예보 시각(= 실황 시각) 값을 쓴다. 못 받으면 null (날씨 저장은 그대로 진행).
  async function skyOf(zone, base) {
    var b = new Date(base.at.getTime() - 30 * 60000 + 9 * HOUR_MS), pad = function (n) { return (n < 10 ? '0' : '') + n; };
    var q = 'pageNo=1&numOfRows=60&dataType=JSON&base_date=' + b.getUTCFullYear() + pad(b.getUTCMonth() + 1) + pad(b.getUTCDate()) +
            '&base_time=' + pad(b.getUTCHours()) + '30&nx=' + zone.nx + '&ny=' + zone.ny;
    var res = await fetchFn(urlOf('getUltraSrtFcst', q));
    if (!res.ok) return null;
    var items = ((((await res.json()) || {}).response || {}).body || {}).items;
    var list = ((items && items.item) || []).filter(function (it) { return it.category === 'SKY'; });
    if (!list.length) return null;
    var hit = list.filter(function (it) { return it.fcstTime === base.base_time; })[0] || list[0];
    var v = parseInt(hit.fcstValue, 10);
    return v === 1 || v === 3 || v === 4 ? v : null;
  }
  async function one(zone, base) {
    var q = 'pageNo=1&numOfRows=20&dataType=JSON&base_date=' + base.base_date + '&base_time=' + base.base_time +
            '&nx=' + zone.nx + '&ny=' + zone.ny;
    var res = await fetchFn(urlOf('getUltraSrtNcst', q));
    if (!res.ok) throw new Error('HTTP ' + res.status + ' (' + (apihub ? 'API허브' : '공공데이터포털') + ', 키 길이 ' + key.length + '자)');
    var json = await res.json();
    var items = (((json || {}).response || {}).body || {}).items;
    if (!items || !items.item) throw new Error('응답 오류 ' + JSON.stringify(json).slice(0, 120));
    var out = { vec: null, wsd: null, rn1: 0 };
    items.item.forEach(function (it) {
      var v = parseFloat(it.obsrValue);
      if (it.category === 'VEC') out.vec = v;
      if (it.category === 'WSD') out.wsd = v;
      if (it.category === 'RN1') out.rn1 = isNaN(v) || v < 0 ? 0 : v;
    });
    if (out.vec === null || out.wsd === null || isNaN(out.vec) || isNaN(out.wsd)) throw new Error('풍향·풍속 없음');
    try { out.sky = await skyOf(zone, base); } catch (e) { out.sky = null; }
    return out;
  }
  // 지역마다 한 번 다시 시도
  return async function (zones, base) {
    var result = {}, errors = {};
    for (var i = 0; i < zones.length; i++) {
      var z = zones[i];
      try { result[z.id] = await one(z, base); }
      catch (e1) {
        try { result[z.id] = await one(z, base); }
        catch (e2) { errors[z.id] = String(e2.message || e2); }
      }
    }
    return { weather: result, errors: errors };
  };
}

// ---------- DB (Supabase) ----------
function supabaseStore(db) {
  function check(r) { if (r.error) throw new Error(r.error.message); return r.data; }
  async function selectAll(build) {   // 1000행씩 끊어 읽기
    var out = [], from = 0;
    for (;;) {
      var rows = check(await build().range(from, from + 999));
      out = out.concat(rows);
      if (rows.length < 1000) return out;
      from += 1000;
    }
  }
  return {
    loadMap: async function () {
      return {
        zones: check(await db.from('weather_zones').select('*')),
        places: check(await db.from('places').select('*')),
        rivers: check(await db.from('rivers').select('*')),
        points: check(await db.from('river_points').select('*').order('river_id').order('seq'))
      };
    },
    hasRun: async function (hourIso) {
      return check(await db.from('engine_runs').select('hour_at').eq('hour_at', hourIso)).length > 0;
    },
    recentObs: async function (fromIso, toIso) {   // fromIso 이상, toIso 미만
      return check(await db.from('weather_obs').select('zone_id, observed_at, vec, wsd, rn1')
        .gte('observed_at', fromIso).lt('observed_at', toIso).order('observed_at'));
    },
    saveObs: async function (rows) {
      var r = await db.from('weather_obs').upsert(rows, { onConflict: 'zone_id,observed_at' });
      if (r.error && /sky/.test(r.error.message)) {   // db/sky.sql을 아직 안 돌렸으면 하늘상태만 빼고 저장
        r = await db.from('weather_obs').upsert(rows.map(function (o) { var c = Object.assign({}, o); delete c.sky; return c; }), { onConflict: 'zone_id,observed_at' });
      }
      check(r);
    },
    loadStates: async function () {
      return selectAll(function () { return db.from('drift_states').select('*').in('state', LIVE_STATES).order('letter_id'); });
    },
    loadVisits: async function () {
      return check(await db.from('place_visits').select('*'));
    },
    apply: async function (hourIso, params, states, events) {
      return check(await db.rpc('engine_apply', { p_hour: hourIso, p_params: params, p_states: states, p_events: events }));
    }
  };
}

// ---------- DB 행 ↔ 엔진 ----------
function buildData(map) {
  var coast = map.places.filter(function (p) { return p.kind === 'coast'; })
    .sort(function (a, b) { return a.ring_order - b.ring_order; })
    .map(function (p) { return { id: p.id, name: p.name, lat: p.lat, lon: p.lon, zone: p.zone_id, popular: p.popular }; });
  var islands = map.places.filter(function (p) { return p.kind === 'island'; })
    .map(function (p) { return { id: p.id, name: p.name, lat: p.lat, lon: p.lon, zone: p.zone_id }; });
  var rivers = map.rivers.map(function (r) {
    return {
      id: r.id, name: r.name, zone: r.zone_id, mouthCoastId: r.mouth_place_id, mvp: r.mvp,
      points: map.points.filter(function (p) { return p.river_id === r.id; })
        .sort(function (a, b) { return a.seq - b.seq; })
        .map(function (p) { return { name: p.name, lat: p.lat, lon: p.lon }; })
    };
  });
  var orums = map.places.filter(function (p) { return p.kind === 'orum'; })
    .map(function (p) { return { id: p.id, name: p.name, lat: p.lat, lon: p.lon }; });
  var zones = map.zones.map(function (z) { return { id: z.id, name: z.name, lat: z.lat, lon: z.lon, nx: z.nx, ny: z.ny }; });
  return { center: CENTER, zones: zones, coast: coast, islands: islands, rivers: rivers, orums: orums };
}

function rowToItem(world, row) {
  var t = row.offshore_target, target = null, pl = row.plane || {};
  if (t && t.type === 'island') target = { type: 'island', id: t.id };
  else if (t && t.type === 'coast') target = { type: 'coast', idx: world.coastIndex[t.place_id] };
  return {
    id: row.letter_id, kind: row.form, state: row.state,
    coastIdx: row.state === 'coast' ? world.coastIndex[row.place_id] : (row.place_id && world.coastIndex[row.place_id] !== undefined ? world.coastIndex[row.place_id] : null),
    islandId: row.state === 'island' ? row.place_id : null,
    riverId: row.state === 'river' ? row.river_id : null,
    riverIdx: row.state === 'river' ? row.river_idx : 0,
    progress: row.progress || 0, offshoreHours: row.offshore_hours || 0, offshoreLeft: row.offshore_left || 0,
    offshoreTarget: target, islandLeft: row.island_left || 0, idleHours: row.idle_hours || 0,
    orumId: row.state === 'orum' ? row.place_id : null,
    wetLeft: pl.wetLeft || 0, flyLeft: pl.flyLeft || 0, flyTotal: pl.flyTotal || 0, flyFrom: pl.flyFrom || null,
    flyTarget: !pl.flyTarget ? null : pl.flyTarget.type === 'orum' ? { type: 'orum', id: pl.flyTarget.id, d: pl.flyTarget.d }
      : { type: 'coast', idx: world.coastIndex[pl.flyTarget.place_id], d: pl.flyTarget.d },
    launchedAt: 0, log: [], _updatedAt: row.updated_at
  };
}
// 종이비행기 내부 값 (drift_states.plane). 바닷가 목적지는 순서 번호 대신 장소 id로 저장
function planeToJson(world, it) {
  if (it.kind !== 'plane') return null;
  var t = it.flyTarget;
  return {
    wetLeft: it.wetLeft || 0, flyLeft: it.flyLeft || 0, flyTotal: it.flyTotal || 0, flyFrom: it.flyFrom || null,
    flyTarget: !t ? null : t.type === 'orum' ? { type: 'orum', id: t.id, d: t.d } : { type: 'coast', place_id: world.data.coast[t.idx].id, d: t.d }
  };
}

function itemToRow(world, it) {
  var coast = world.data.coast, t = it.offshoreTarget;
  return {
    letter_id: it.id,
    expected_updated_at: it._updatedAt,   // 그 사이 누가 주웠으면 저장하지 않음
    form: it.kind,
    state: it.state,
    place_id: (it.state === 'coast' || it.state === 'shore') ? coast[it.coastIdx].id : it.state === 'island' ? it.islandId : it.state === 'orum' ? it.orumId : null,
    river_id: it.state === 'river' ? it.riverId : null,
    river_idx: it.state === 'river' ? it.riverIdx : null,
    progress: Math.round(it.progress * 10000) / 10000,
    offshore_hours: it.offshoreHours || 0,
    offshore_left: it.offshoreLeft || 0,
    offshore_target: t ? (t.type === 'island' ? { type: 'island', id: t.id } : { type: 'coast', place_id: coast[t.idx].id }) : null,
    island_left: it.islandLeft || 0,
    idle_hours: it.idleHours || 0,
    plane: planeToJson(world, it)
  };
}

var EVENT_TYPE = { move: 'move', offshore: 'offshore', land: 'land', toSea: 'to_sea', launch: 'launch' };

function logToEvent(world, it, entry) {
  var a = entry.at || {}, coast = world.data.coast, ev = { letter_id: it.id, type: EVENT_TYPE[entry.type] || entry.type,
    place_id: null, river_id: null, river_idx: null, zone_id: null, vec: null, wsd: null, rn1: null };
  if (a.orumId && (a.state === 'orum' || a.state === 'flying')) {   // 오름에 있거나, 오름에서 날아오른 순간
    ev.place_id = a.orumId; ev.zone_id = 'midland';
  } else if (a.state === 'river') {
    var r = world.data.rivers.filter(function (x) { return x.id === a.riverId; })[0];
    ev.river_id = a.riverId; ev.river_idx = a.riverIdx; ev.zone_id = r ? r.zone : null;
  } else if (a.state === 'island') {
    var s = world.data.islands[world.islandIndex[a.islandId]];
    ev.place_id = a.islandId; ev.zone_id = s ? s.zone : null;
  } else if (a.coastIdx !== null && a.coastIdx !== undefined) {   // coast, 그리고 먼바다로 나간 순간(떠난 해안)
    ev.place_id = coast[a.coastIdx].id; ev.zone_id = coast[a.coastIdx].zone;
  }
  if (entry.weather) { ev.vec = entry.weather.vec; ev.wsd = entry.weather.wsd; ev.rn1 = entry.weather.rn1; }
  return ev;
}

// ---------- 한 시간 처리 ----------
async function runHour(store, getWeather, opts) {
  var E = globalThis.DriftEngine;
  var now = opts.now || new Date();
  var base = kmaBaseHour(now);
  var hourIso = base.at.toISOString();
  var summary = { hour: hourIso, kst: base.base_date + ' ' + base.base_time, dryRun: !!opts.dryRun };

  if (!opts.dryRun && await store.hasRun(hourIso)) { summary.skipped = '이미 처리한 시간입니다'; return summary; }

  var data = buildData(await store.loadMap());

  // 1. 날씨
  var got = await getWeather(data.zones, base);
  var weather = got.weather;
  summary.kmaErrors = got.errors;
  var missing = data.zones.filter(function (z) { return !weather[z.id]; }).map(function (z) { return z.id; });
  var recent = await store.recentObs(new Date(base.at.getTime() - 23 * HOUR_MS).toISOString(), hourIso);
  if (missing.length) {
    // 받지 못한 지역은 3시간 안의 마지막 값으로 대신 (그것도 없으면 이번 시간은 건너뜀)
    var limit = base.at.getTime() - 3 * HOUR_MS;
    missing.forEach(function (zid) {
      var last = recent.filter(function (o) { return o.zone_id === zid && new Date(o.observed_at).getTime() >= limit; }).pop();
      if (last) weather[zid] = { vec: last.vec, wsd: last.wsd, rn1: 0, fallback: true };
    });
    var still = data.zones.filter(function (z) { return !weather[z.id]; }).map(function (z) { return z.id; });
    if (still.length) throw new Error('기상청 날씨를 받지 못해 이번 시간은 건너뜁니다: ' + still.join(', ') + ' ' + JSON.stringify(got.errors));
    summary.fallbackZones = missing;
  }
  summary.weather = weather;
  var obsRows = data.zones.filter(function (z) { return !weather[z.id].fallback; }).map(function (z) {
    return { zone_id: z.id, observed_at: hourIso, vec: weather[z.id].vec, wsd: weather[z.id].wsd, rn1: weather[z.id].rn1, sky: weather[z.id].sky == null ? null : weather[z.id].sky, source: 'kma' };
  });
  if (!opts.dryRun) await store.saveObs(obsRows);

  // 2. 엔진 세계 만들기 (시간마다 다른 무작위 씨앗)
  var seed = Math.floor(base.at.getTime() / HOUR_MS);
  var world = E.createWorld(data, { seed: seed });
  data.zones.forEach(function (z) {   // 최근 23시간 비 기록 (이번 시간 값은 step이 넣음)
    world.rainHistory[z.id] = recent.filter(function (o) { return o.zone_id === z.id; }).map(function (o) { return o.rn1 || 0; }).slice(-23);
  });
  (await store.loadVisits()).forEach(function (v) { if (world.visits[v.place_id] !== undefined) world.visits[v.place_id] = v.n; });

  var rows = await store.loadStates();
  var bad = [];
  rows.forEach(function (row) {
    var it = rowToItem(world, row);
    if ((it.state === 'coast' && it.coastIdx === undefined) || (it.state === 'river' && !world.data.rivers.some(function (r) { return r.id === it.riverId; }))) { bad.push(row.letter_id); return; }
    world.items.push(it);
  });
  if (bad.length) summary.skippedItems = bad;

  // 3. 1시간 진행
  var wx = {};
  data.zones.forEach(function (z) { wx[z.id] = { vec: weather[z.id].vec, wsd: weather[z.id].wsd, rn1: weather[z.id].rn1 }; });
  E.step(world, wx);

  var states = world.items.map(function (it) { return itemToRow(world, it); });
  var events = [];
  world.items.forEach(function (it) { it.log.forEach(function (entry) { events.push(logToEvent(world, it, entry)); }); });

  summary.items = states.length;
  summary.events = events.length;
  summary.moved = world.items.filter(function (it) { return it.log.length > 0; }).length;
  summary.sample = events.slice(0, 10);

  if (!opts.dryRun) {
    summary.saved = await store.apply(hourIso, world.params, states, events);
  }
  return summary;
}

// ---------- Supabase Edge Function 입구 ----------
if (typeof Deno !== 'undefined' && Deno.serve) {
  Deno.serve(async function (req) {
    var reply = function (obj, status) {
      return new Response(JSON.stringify(obj, null, 2), { status: status, headers: { 'Content-Type': 'application/json; charset=utf-8' } });
    };
    var secret = Deno.env.get('CRON_SECRET');
    if (!secret || req.headers.get('x-cron-secret') !== secret) return reply({ error: '허용되지 않은 호출입니다' }, 401);
    var key = Deno.env.get('KMA_SERVICE_KEY');
    if (!key) return reply({ error: 'KMA_SERVICE_KEY 비밀 값이 없습니다' }, 500);
    var body = {};
    try { body = await req.json(); } catch (e) { body = {}; }
    // 서버 키: 예전 방식(service_role) 또는 새 방식(sb_secret_...) 중 있는 것
    var adminKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || Deno.env.get('SUPABASE_SECRET_KEY');
    if (!adminKey && Deno.env.get('SUPABASE_SECRET_KEYS')) {
      try { var ks = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')); adminKey = ks['default'] || Object.values(ks)[0]; } catch (e) { adminKey = null; }
    }
    if (!adminKey) return reply({ error: '서버 키(service_role / secret)를 찾지 못했습니다' }, 500);
    var db = createClient(Deno.env.get('SUPABASE_URL'), adminKey, { auth: { persistSession: false } });
    try {
      var result = await runHour(supabaseStore(db), kmaWeather(key), { now: new Date(), dryRun: !!body.dryRun });
      return reply(result, 200);
    } catch (e) {
      console.error(e);
      return reply({ error: String(e && e.message || e) }, 500);
    }
  });
}
