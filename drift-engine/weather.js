/*
 * 시험용 가짜 날씨 (시뮬레이터 전용)
 *
 * 실제 서비스에서는 kma.js로 기상청 초단기실황을 가져와 같은 모양
 * { [zoneId]: { vec, wsd, rn1 } } 으로 엔진에 넣습니다.
 * 여기서는 엔진 숫자를 조정하려고 계절별로 "그럴듯한" 날씨를 만듭니다. 실제 기후 통계가 아닙니다.
 */
(function (root) {
  'use strict';

  // 시나리오: 하루마다 바람 체계를 뽑고, 지역·시간마다 조금씩 흔듭니다.
  var SCENARIOS = {
    winter: {
      name: '겨울 (북서 계절풍)',
      regimes: [
        { w: 0.55, vec: 315, wsd: [6, 11] },  // 북서풍
        { w: 0.15, vec: 0,   wsd: [5, 9] },   // 북풍
        { w: 0.15, vec: 270, wsd: [4, 8] },   // 서풍
        { w: 0.15, vec: 120, wsd: [1, 3] }    // 약한 남동풍(잔잔한 날)
      ],
      rainDayChance: 0.2, rainMm: [2, 18], northRainBoost: 1.6
    },
    summer: {
      name: '여름 (남풍 계열)',
      regimes: [
        { w: 0.5, vec: 200, wsd: [3, 7] },    // 남남서풍
        { w: 0.25, vec: 160, wsd: [3, 6] },   // 남남동풍
        { w: 0.25, vec: 90,  wsd: [1, 4] }    // 약한 동풍
      ],
      rainDayChance: 0.3, rainMm: [5, 35], northRainBoost: 0.8
    },
    typhoon: {
      name: '여름 + 태풍 (6~7일째)',
      base: 'summer',
      typhoonDays: [5, 6], // 0부터 셈
      typhoon: { vec: 140, wsd: [17, 25], rainMm: [40, 90] }
    }
  };

  // 지역별 특징: 북쪽 지역은 북풍 계열 비가 더 오고, 남쪽은 남풍 계열 비가 더 옴
  var ZONE_SIDE = { jeju: 'north', seongsan: 'east', pyoseon: 'south', seogwipo: 'south', daejeong: 'south', hallim: 'west', midland: 'mid' };

  function makeWeather(scenarioId, days, zones, seed) {
    var rng = root.DriftEngine.util.mulberry32(seed || 7);
    var sc = SCENARIOS[scenarioId];
    var base = sc.base ? SCENARIOS[sc.base] : sc;
    var hours = [];
    for (var d = 0; d < days; d++) {
      var isTyphoon = sc.typhoonDays && sc.typhoonDays.indexOf(d) >= 0;
      var reg = isTyphoon ? sc.typhoon : pick(base.regimes, rng);
      var dayWsd = lerp(reg.wsd, rng());
      var rainy = isTyphoon || rng() < base.rainDayChance;
      var dayRain = rainy ? lerp(isTyphoon ? sc.typhoon.rainMm : base.rainMm, rng()) : 0;
      var rainStart = Math.floor(rng() * 16), rainLen = 4 + Math.floor(rng() * 8);
      for (var h = 0; h < 24; h++) {
        var byZone = {};
        zones.forEach(function (z) {
          var side = ZONE_SIDE[z.id] || 'mid';
          var vec = (reg.vec + (rng() * 2 - 1) * 20 + 360) % 360;
          var diurnal = 1 + 0.15 * Math.sin((h - 9) / 24 * 2 * Math.PI);
          var wsd = Math.max(0, dayWsd * diurnal + (rng() * 2 - 1) * 1.5);
          if (side === 'mid') wsd *= 0.7;
          var rn1 = 0;
          if (rainy && h >= rainStart && h < rainStart + rainLen) {
            var boost = 1;
            var northerly = reg.vec >= 270 || reg.vec <= 45;
            if (northerly && side === 'north') boost = base.northRainBoost;
            if (northerly && side === 'south') boost = 0.5;
            if (!northerly && side === 'south') boost = 1.4;
            if (side === 'mid') boost = 1.5; // 산간은 비가 더 많음
            rn1 = (dayRain / rainLen) * boost * (0.6 + rng() * 0.8);
          }
          byZone[z.id] = { vec: vec, wsd: wsd, rn1: rn1 };
        });
        hours.push(byZone);
      }
    }
    return hours;
  }

  function pick(regimes, rng) {
    var r = rng(), acc = 0;
    for (var i = 0; i < regimes.length; i++) { acc += regimes[i].w; if (r <= acc) return regimes[i]; }
    return regimes[regimes.length - 1];
  }
  function lerp(range, t) { return range[0] + (range[1] - range[0]) * t; }

  var api = { SCENARIOS: SCENARIOS, makeWeather: makeWeather };
  root.DriftWeather = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
