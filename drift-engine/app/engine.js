/*
 * 표류 엔진 (실제 날씨로 유리병·종이배를 옮기는 규칙)
 *
 * 브라우저(<script src="engine.js">)와 Node(require) 양쪽에서 쓸 수 있게 만들었습니다.
 * 날씨를 직접 가져오지는 않습니다. 1시간마다 step(world, weatherByZone)에
 * 지역별 날씨 { vec: 풍향(도, 바람이 불어오는 방향), wsd: 풍속(m/s), rn1: 1시간 강수량(mm) }를 넣어 주세요.
 * (기상청 초단기실황의 VEC, WSD, RN1 값을 그대로 넣으면 됩니다.)
 *
 * 규칙 요약 (기획서 5번 "실제 날씨 표류 엔진 규칙")
 *  1. 해안 유리병: 바람을 해안선 방향에 비춰 시계/반시계 방향으로 이동. 풍속 1m/s ≈ 하루 cellsPerMsPerDay칸.
 *  2. 먼바다 표류: 바다 쪽으로 offshoreThreshold 이상 불면 먼바다로 나갔다가 1~3일 뒤 반대편 해안이나 부속섬에 표착.
 *  3. 하천 종이배: 24시간 강수량이 rainTrigger24h 이상이면 하천을 따라 내려가고, 하구에서 유리병으로 바뀜.
 *  4. 쏠림 보정: 실제 날씨 realWeight + 보정(덜 간 곳·덜 붐비는 곳 쪽으로 + 약간의 무작위) (1 - realWeight).
 *  5. 멈춤 방지: 무풍이면 최소 이동, 비가 오래 안 오면 종이배도 바람으로 조금씩 내려감.
 *  6. 종이비행기(섬 안쪽 오름): 중산간 바람이 planeLiftMs 이상이면 날아올라, 바람이 불어 가는 쪽 오름에 내려앉음.
 *     바람이 부는 쪽에 오름이 없으면 억새에 걸려 머물고, 거센 바람(planeCoastMs 이상)일 때만 그쪽 해안에 떨어짐. 비에 젖으면 planeWetHours 동안 못 날고, 바다로는 가지 않음.
 */
(function (root) {
  'use strict';

  var DEFAULT_PARAMS = {
    cellsPerMsPerDay: 0.4,   // 해안선 방향 바람 1m/s가 하루에 옮기는 칸 수
    realWeight: 0.7,         // 실제 날씨 비중 (나머지는 쏠림 보정)
    biasMs: 4,               // 보정이 만드는 등가 풍속(m/s)
    crowdFree: 2,            // 한 장소에 이 개수까지는 괜찮음
    crowdMsPerBottle: 1.2,   // 그보다 많으면 병 하나당 이만큼(m/s) 덜 붐비는 이웃 쪽으로 밀어냄
    offshoreThreshold: 9,    // 바다 쪽 바람 성분이 이 값(m/s) 이상이
    offshoreHoursNeeded: 6,  // 이 시간 동안 계속되면 먼바다 표류 시작 (잠깐 부는 돌풍은 무시)
    offshoreMinHours: 24,
    offshoreMaxHours: 72,
    islandChance: 0.35,      // 먼바다 표류가 부속섬에 닿을 확률
    islandStayHours: 48,     // 부속섬에 머무는 시간, 그 뒤 가장 가까운 해안으로
    calmMinMs: 0.6,          // 무풍일 때 최소 이동(등가 풍속)
    rainTrigger24h: 10,      // 종이배가 출발하는 24시간 강수량(mm)
    boatWindAfterHours: 120, // 이 시간 동안 못 움직이면 바람으로 조금씩
    boatWindFactor: 0.15,    // 종이배 바람 이동 계수 (풍속 × 계수 / 24 = 시간당 진행)
    planeLiftMs: 3,          // 종이비행기가 뜨는 최소 풍속(m/s)
    planeTakeoffMax: 0.45,   // 한 시간에 날아오를 확률의 최대값 (바람이 셀수록 높아짐)
    planeConeDeg: 60,        // 바람이 불어 가는 방향에서 이 각도 안에 있는 오름만 목적지
    planeCoastMs: 11,        // 바람 쪽에 오름이 없을 때 이 풍속 이상이면 바닷가까지 날려 감
    planeKmPerMs: 1.6,       // 풍속 1m/s당 날 수 있는 거리(km), 최대 planeMaxKm
    planeMaxKm: 22,
    planeGustChance: 0.07,   // 바람 쪽에 오름이 없을 때, 한 시간에 돌풍으로 다른 오름으로 날려 갈 확률
    planeGustKm: 10,         // 돌풍으로 날려 갈 수 있는 거리(km)
    planeSpeed: 0.5,         // 비행 속도 = 풍속 × 이 값
    planeWetMm: 1,           // 내려앉아 있을 때 이만큼(mm) 비가 오면 젖음
    planeWetHours: 12,
    seed: 1
  };

  // ---------- 작은 도구들 ----------
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  var RAD = Math.PI / 180;
  function bearing(a, b) { // a에서 b로 가는 방위(도, 북=0, 시계 방향)
    var y = Math.sin((b.lon - a.lon) * RAD) * Math.cos(b.lat * RAD);
    var x = Math.cos(a.lat * RAD) * Math.sin(b.lat * RAD) -
            Math.sin(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.cos((b.lon - a.lon) * RAD);
    return (Math.atan2(y, x) / RAD + 360) % 360;
  }
  function distKm(a, b) {
    var dLat = (b.lat - a.lat) * RAD, dLon = (b.lon - a.lon) * RAD;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
            Math.cos(a.lat * RAD) * Math.cos(b.lat * RAD) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }
  function cosDeg(d) { return Math.cos(d * RAD); }
  function mod(n, m) { return ((n % m) + m) % m; }

  // ---------- 세계 만들기 ----------
  function createWorld(data, params) {
    var p = {};
    var k;
    for (k in DEFAULT_PARAMS) p[k] = DEFAULT_PARAMS[k];
    for (k in (params || {})) if (params[k] !== undefined) p[k] = params[k];

    var n = data.coast.length;
    // 해안 장소마다 시계 방향 접선 방위와 바다 쪽(바깥) 방위를 미리 계산
    var geo = data.coast.map(function (pl, i) {
      var prev = data.coast[mod(i - 1, n)], next = data.coast[mod(i + 1, n)];
      return {
        tangentCW: bearing(prev, next),       // 이웃 두 점을 이은 방향 = 해안선 방향
        outward: bearing(data.center, pl)     // 섬 중심에서 바깥쪽
      };
    });

    var visits = {};
    data.coast.forEach(function (pl) { visits[pl.id] = 0; });

    return {
      data: data, params: p, geo: geo, n: n,
      coastIndex: indexBy(data.coast), islandIndex: indexBy(data.islands), orumIndex: indexBy(data.orums || []),
      visits: visits, items: [], hour: 0,
      rng: mulberry32(p.seed),
      rainHistory: {}  // zone -> 최근 24시간 rn1 배열
    };
  }
  function indexBy(arr) { var o = {}; arr.forEach(function (x, i) { o[x.id] = i; }); return o; }

  // ---------- 띄우기 ----------
  // kind: 'bottle'(해안 장소 id), 'boat'(하천 id, 기본은 상류 첫 점), 'plane'(오름 id, opts.wx가 있으면 바로 날아오름)
  function launch(world, opts) {
    var item = {
      id: opts.id, kind: opts.kind, state: null,
      coastIdx: null, islandId: null, riverId: null, riverIdx: 0,
      progress: 0, offshoreLeft: 0, offshoreTarget: null, islandLeft: 0,
      idleHours: 0, launchedAt: world.hour, log: []
    };
    if (opts.kind === 'plane') {
      item.state = 'orum'; item.orumId = opts.orum; item.wetLeft = 0;
      if (world.orumIndex[opts.orum] === undefined) throw new Error('알 수 없는 오름: ' + opts.orum);
      pushLog(world, item, 'launch', orumOf(world, opts.orum).name, null);
      world.items.push(item);
      if (opts.wx && opts.wx.wsd >= world.params.planeLiftMs) takeOff(world, item, opts.wx);
      return item;
    }
    if (opts.kind === 'boat') {
      item.state = 'river';
      var mvpRiver = world.data.rivers.filter(function (r) { return r.mvp; })[0] || world.data.rivers[0];
      item.riverId = opts.riverId || mvpRiver.id;
      item.riverIdx = opts.riverIdx || 0;
      pushLog(world, item, 'launch', riverPoint(world, item).name, null);
    } else {
      item.state = 'coast';
      item.coastIdx = world.coastIndex[opts.at];
      if (item.coastIdx === undefined) throw new Error('알 수 없는 장소: ' + opts.at);
      world.visits[opts.at] += 1;
      pushLog(world, item, 'launch', world.data.coast[item.coastIdx].name, null);
    }
    world.items.push(item);
    return item;
  }

  function riverOf(world, item) {
    return world.data.rivers.filter(function (r) { return r.id === item.riverId; })[0];
  }
  function riverPoint(world, item) { return riverOf(world, item).points[item.riverIdx]; }

  function pushLog(world, item, type, placeName, wx) {
    item.log.push({
      hour: world.hour, type: type, place: placeName,
      // 서버가 DB 기록(drift_events)으로 옮길 때 쓰는 위치 값
      at: { state: item.state, coastIdx: item.coastIdx, islandId: item.islandId, riverId: item.riverId, riverIdx: item.riverIdx, orumId: item.orumId || null },
      weather: wx ? { vec: Math.round(wx.vec), wsd: Math.round(wx.wsd * 10) / 10, rn1: Math.round((wx.rn1 || 0) * 10) / 10 } : null
    });
  }

  // ---------- 1시간 진행 ----------
  function step(world, weatherByZone) {
    // 지역별 24시간 강수 기록 갱신
    Object.keys(weatherByZone).forEach(function (z) {
      var h = world.rainHistory[z] || (world.rainHistory[z] = []);
      h.push(weatherByZone[z].rn1 || 0);
      if (h.length > 24) h.shift();
    });
    // 지금 해안 장소마다 병이 몇 개 있는지 (쏠림 보정용)
    world.occupancy = {};
    world.items.forEach(function (it) {
      if (it.state === 'coast') world.occupancy[it.coastIdx] = (world.occupancy[it.coastIdx] || 0) + 1;
    });
    world.items.forEach(function (item) {
      if (item.state === 'picked') return;
      if (item.state === 'coast') stepCoast(world, item, weatherByZone);
      else if (item.state === 'offshore') stepOffshore(world, item, weatherByZone);
      else if (item.state === 'island') stepIsland(world, item, weatherByZone);
      else if (item.state === 'river') stepRiver(world, item, weatherByZone);
      else if (item.state === 'orum' || item.state === 'shore') stepPlaneRest(world, item, weatherByZone);
      else if (item.state === 'flying') stepFlying(world, item, weatherByZone);
    });
    world.hour += 1;
  }

  function rain24(world, zone) {
    var h = world.rainHistory[zone] || [];
    return h.reduce(function (s, v) { return s + v; }, 0);
  }

  function stepCoast(world, item, wxz) {
    var p = world.params, i = item.coastIdx, pl = world.data.coast[i];
    var wx = wxz[pl.zone];
    if (!wx) return;
    var toward = (wx.vec + 180) % 360;               // 바람이 불어 가는 방향
    var along = wx.wsd * cosDeg(toward - world.geo[i].tangentCW); // + 이면 시계 방향
    var offshore = wx.wsd * cosDeg(toward - world.geo[i].outward);

    // 2. 먼바다 표류: 바다 쪽 강풍이 offshoreHoursNeeded 시간 이어지면
    item.offshoreHours = offshore >= p.offshoreThreshold ? (item.offshoreHours || 0) + 1 : 0;
    if (item.offshoreHours >= p.offshoreHoursNeeded) {
      item.offshoreHours = 0;
      startOffshore(world, item, wx);
      return;
    }

    // 4. 쏠림 보정: 지금 덜 붐비고, 덜 다녀갔고, 인기 장소가 아닌 이웃 쪽으로
    var n = world.n, occ = world.occupancy || {};
    var iNext = mod(i + 1, n), iPrev = mod(i - 1, n);
    var nextPl = world.data.coast[iNext], prevPl = world.data.coast[iPrev];
    var crowdNext = 2 * (occ[iNext] || 0) + 0.1 * world.visits[nextPl.id] + (nextPl.popular ? 1.5 : 0);
    var crowdPrev = 2 * (occ[iPrev] || 0) + 0.1 * world.visits[prevPl.id] + (prevPl.popular ? 1.5 : 0);
    var dir = crowdNext < crowdPrev ? 1 : (crowdNext > crowdPrev ? -1 : (world.rng() < 0.5 ? -1 : 1));
    var bias = p.biasMs * (0.6 * dir + 0.4 * (world.rng() * 2 - 1));
    var eff = p.realWeight * along + (1 - p.realWeight) * bias;
    // 한 곳에 너무 많이 모였으면 추가로 밀어냄
    var extra = (occ[i] || 0) - p.crowdFree;
    if (extra > 0) eff += dir * p.crowdMsPerBottle * extra;

    // 5. 멈춤 방지
    if (Math.abs(eff) < p.calmMinMs) eff = p.calmMinMs * (eff === 0 ? (world.rng() < 0.5 ? -1 : 1) : Math.sign(eff));

    item.progress += eff * p.cellsPerMsPerDay / 24;
    while (item.progress >= 1) { moveCoast(world, item, 1, wx); item.progress -= 1; }
    while (item.progress <= -1) { moveCoast(world, item, -1, wx); item.progress += 1; }
  }

  function moveCoast(world, item, delta, wx) {
    item.coastIdx = mod(item.coastIdx + delta, world.n);
    var pl = world.data.coast[item.coastIdx];
    world.visits[pl.id] += 1;
    pushLog(world, item, 'move', pl.name, wx);
  }

  function startOffshore(world, item, wx) {
    var p = world.params, n = world.n;
    item.state = 'offshore';
    item.progress = 0;
    item.offshoreLeft = Math.round(p.offshoreMinHours + world.rng() * (p.offshoreMaxHours - p.offshoreMinHours));
    if (world.rng() < p.islandChance) {
      // 지금 위치에서 가장 가까운 부속섬 2개 중 하나
      var here = world.data.coast[item.coastIdx];
      var sorted = world.data.islands.slice().sort(function (a, b) { return distKm(here, a) - distKm(here, b); });
      var isl = sorted[world.rng() < 0.6 ? 0 : 1];
      item.offshoreTarget = { type: 'island', id: isl.id };
    } else {
      var opposite = mod(item.coastIdx + Math.round(n / 2) + Math.round((world.rng() * 2 - 1) * 3), n);
      item.offshoreTarget = { type: 'coast', idx: opposite };
    }
    pushLog(world, item, 'offshore', '먼바다', wx);
  }

  function stepOffshore(world, item, wxz) {
    item.offshoreLeft -= 1;
    if (item.offshoreLeft > 0) return;
    var t = item.offshoreTarget;
    if (t.type === 'island') {
      var isl = world.data.islands[world.islandIndex[t.id]];
      item.state = 'island'; item.islandId = isl.id; item.islandLeft = world.params.islandStayHours;
      pushLog(world, item, 'land', isl.name, wxz[isl.zone]);
    } else {
      var pl = world.data.coast[t.idx];
      item.state = 'coast'; item.coastIdx = t.idx;
      world.visits[pl.id] += 1;
      pushLog(world, item, 'land', pl.name, wxz[pl.zone]);
    }
    item.offshoreTarget = null;
  }

  function stepIsland(world, item, wxz) {
    item.islandLeft -= 1;
    if (item.islandLeft > 0) return;
    var isl = world.data.islands[world.islandIndex[item.islandId]];
    var best = 0, bestD = Infinity;
    world.data.coast.forEach(function (pl, i) { var d = distKm(isl, pl); if (d < bestD) { bestD = d; best = i; } });
    item.state = 'coast'; item.coastIdx = best; item.islandId = null;
    world.visits[world.data.coast[best].id] += 1;
    pushLog(world, item, 'move', world.data.coast[best].name, wxz[isl.zone]);
  }

  function stepRiver(world, item, wxz) {
    var p = world.params, river = riverOf(world, item);
    var wx = wxz[river.zone] || wxz[Object.keys(wxz)[0]];
    var last = river.points.length - 1;
    var moved = false;

    if (rain24(world, river.zone) >= p.rainTrigger24h) {
      // 3. 비가 충분히 오면 1시간에 한 지점씩 내려감
      item.riverIdx = Math.min(last, item.riverIdx + 1);
      moved = true;
    } else {
      item.idleHours += 1;
      if (item.idleHours >= p.boatWindAfterHours && wx) {
        // 5. 비가 오래 안 오면 바람으로 조금씩
        item.progress += wx.wsd * p.boatWindFactor / 24;
        if (item.progress >= 1) { item.progress -= 1; item.riverIdx = Math.min(last, item.riverIdx + 1); moved = true; }
      }
    }
    if (!moved) return;
    item.idleHours = 0;
    if (item.riverIdx >= last) {
      // 하구 도착 → 유리병으로 변신
      var idx = world.coastIndex[river.mouthCoastId];
      item.kind = 'bottle'; item.state = 'coast'; item.coastIdx = idx; item.progress = 0;
      world.visits[river.mouthCoastId] += 1;
      pushLog(world, item, 'toSea', world.data.coast[idx].name + ' (유리병으로 바뀜)', wx);
    } else {
      pushLog(world, item, 'move', river.points[item.riverIdx].name, wx);
    }
  }

  // ---------- 종이비행기 ----------
  function orumOf(world, id) { return world.data.orums[world.orumIndex[id]]; }
  function restPoint(world, item) {
    return item.state === 'shore' ? world.data.coast[item.coastIdx] : orumOf(world, item.orumId);
  }
  function stepPlaneRest(world, item, wxz) {
    var p = world.params, wx = wxz.midland || wxz[Object.keys(wxz)[0]];
    if (item.state === 'shore') wx = wxz[world.data.coast[item.coastIdx].zone] || wx;
    if (!wx) return;
    if ((wx.rn1 || 0) >= p.planeWetMm) {
      if (!(item.wetLeft > 0)) pushLog(world, item, 'wet', restPoint(world, item).name, wx);
      item.wetLeft = p.planeWetHours; return;
    }
    if (item.wetLeft > 0) { item.wetLeft -= 1; return; }
    if (wx.wsd < p.planeLiftMs) return;
    var chance = Math.min(p.planeTakeoffMax, (wx.wsd - p.planeLiftMs + 1) / 12);
    if (world.rng() < chance) takeOff(world, item, wx);
  }
  // 바람이 불어 가는 쪽 오름 중 하나로. 없으면 그쪽 해안으로 (해안에 있으면 그대로 머묾)
  function takeOff(world, item, wx) {
    var p = world.params, from = restPoint(world, item), toward = (wx.vec + 180) % 360;
    var range = Math.min(p.planeMaxKm, wx.wsd * p.planeKmPerMs), cands = [];
    world.data.orums.forEach(function (o) {
      if (item.state === 'orum' && o.id === item.orumId) return;
      var d = distKm(from, o); if (d < 0.5 || d > range) return;
      var off = Math.abs(((bearing(from, o) - toward) % 360 + 540) % 360 - 180);
      if (off > p.planeConeDeg) return;
      cands.push({ type: 'orum', id: o.id, d: d, score: off / p.planeConeDeg + d / range * 0.6 + world.rng() * 0.5 });
    });
    if (!cands.length) {
      // 바람 쪽에 오름이 없으면: 거센 바람일 때만 바닷가까지 날려 감
      var best = null;
      if (item.state !== 'shore' && wx.wsd >= p.planeCoastMs) {
        world.data.coast.forEach(function (c, i) {
          var off = Math.abs(((bearing(from, c) - toward) % 360 + 540) % 360 - 180);
          var d = distKm(from, c), s = off / 30 + d / 30;
          if (off < 35 && (!best || s < best.score)) best = { type: 'coast', idx: i, d: d, score: s };
        });
      }
      if (best) cands.push(best);
      else {
        // 그렇지 않으면 억새에 걸려 머물다가, 돌풍이 불면 방향과 상관없이 가까운 오름으로 날려 감
        // (바람이 계속 한쪽이어도 마지막 오름에 영영 갇히지 않게. 상태를 따로 저장하지 않으려고 확률로 처리)
        if (world.rng() >= p.planeGustChance) return;
        var gr = Math.max(range, p.planeGustKm);
        world.data.orums.forEach(function (o) {
          if (item.state === 'orum' && o.id === item.orumId) return;
          var d = distKm(from, o); if (d < 0.5 || d > gr) return;
          cands.push({ type: 'orum', id: o.id, d: d, score: d / gr + world.rng() * 0.6 });
        });
        if (!cands.length) return;
      }
    }
    cands.sort(function (a, b) { return a.score - b.score; });
    var t = cands[0];
    item.flyFrom = { lat: from.lat, lon: from.lon, name: from.name };
    item.flyTarget = t;
    item.flyTotal = item.flyLeft = Math.max(1, Math.round(t.d / (wx.wsd * p.planeSpeed * 3.6)));
    item.state = 'flying';
    pushLog(world, item, 'fly', from.name, wx);
  }
  function stepFlying(world, item, wxz) {
    item.flyLeft -= 1;
    if (item.flyLeft > 0) return;
    var t = item.flyTarget, wx = wxz.midland;
    if (t.type === 'orum') { item.state = 'orum'; item.orumId = t.id; item.coastIdx = null; }
    else { item.state = 'shore'; item.coastIdx = t.idx; item.orumId = null; wx = wxz[world.data.coast[t.idx].zone] || wx; }
    item.flyTarget = null; item.flyFrom = null; item.wetLeft = 0;
    pushLog(world, item, 'alight', restPoint(world, item).name, wx);
  }

  // ---------- 현재 위치 ----------
  function positionOf(world, item) {
    if (item.state === 'coast') { var c = world.data.coast[item.coastIdx]; return { lat: c.lat, lon: c.lon, name: c.name, zone: c.zone }; }
    if (item.state === 'island') { var s = world.data.islands[world.islandIndex[item.islandId]]; return { lat: s.lat, lon: s.lon, name: s.name, zone: s.zone }; }
    if (item.state === 'river') { var r = riverPoint(world, item); return { lat: r.lat, lon: r.lon, name: r.name, zone: riverOf(world, item).zone }; }
    if (item.state === 'offshore') return { lat: null, lon: null, name: '먼바다', zone: null };
    if (item.state === 'orum') { var o = orumOf(world, item.orumId); return { lat: o.lat, lon: o.lon, name: o.name, zone: 'midland' }; }
    if (item.state === 'shore') { var sc = world.data.coast[item.coastIdx]; return { lat: sc.lat, lon: sc.lon, name: sc.name, zone: sc.zone }; }
    if (item.state === 'flying') {
      var f = item.flyFrom, tg = item.flyTarget.type === 'orum' ? orumOf(world, item.flyTarget.id) : world.data.coast[item.flyTarget.idx];
      var k = 1 - item.flyLeft / item.flyTotal;
      return { lat: f.lat + (tg.lat - f.lat) * k, lon: f.lon + (tg.lon - f.lon) * k, name: '하늘', to: tg.name, zone: 'midland' };
    }
    return null;
  }

  var api = {
    DEFAULT_PARAMS: DEFAULT_PARAMS,
    createWorld: createWorld, launch: launch, step: step, positionOf: positionOf,
    util: { bearing: bearing, distKm: distKm, mulberry32: mulberry32 }
  };
  root.DriftEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
