/*
 * 기상청 초단기실황 연동 (서버에서 사용할 참고 코드)
 *
 * - 인증키는 두 곳에서 받을 수 있고, 둘 다 씁니다.
 *     기상청 API허브(apihub.kma.go.kr): authKey (짧은 키). 키 발급 뒤 API마다 활용신청 필요.
 *     공공데이터포털(data.go.kr): "기상청_단기예보 조회서비스" 신청 후 serviceKey (긴 키).
 * - 이 API는 브라우저에서 바로 부르면 CORS 때문에 막힐 가능성이 큽니다.
 *   Supabase Edge Function, Firebase Functions 같은 서버 쪽에서 1시간마다 불러 DB에 저장하고,
 *   앱과 표류 엔진은 그 값을 쓰세요.
 * - latLonToGrid()는 시뮬레이터에서 동작을 확인했습니다. fetchUltraSrtNcst()는 아직 실제로 호출해 보지 않았습니다.
 * - 인증키 연결은 test-kma.ps1로 먼저 확인할 수 있습니다.
 * - 인증키는 코드에 직접 쓰지 말고, 서버의 비밀 값(예: Supabase Secrets의 KMA_SERVICE_KEY)으로 넣으세요.
 *
 * 엔진에 넣는 모양: { [zoneId]: { vec: 풍향(도), wsd: 풍속(m/s), rn1: 1시간 강수량(mm) } }
 */
(function (root) {
  'use strict';

  // 위경도 → 기상청 격자(nx, ny). 기상청이 공개한 람베르트 정각원추도법 변환식입니다.
  function latLonToGrid(lat, lon) {
    var RE = 6371.00877, GRID = 5.0, SLAT1 = 30.0, SLAT2 = 60.0, OLON = 126.0, OLAT = 38.0, XO = 43, YO = 136;
    var DEGRAD = Math.PI / 180.0;
    var re = RE / GRID;
    var slat1 = SLAT1 * DEGRAD, slat2 = SLAT2 * DEGRAD, olon = OLON * DEGRAD, olat = OLAT * DEGRAD;
    var sn = Math.tan(Math.PI * 0.25 + slat2 * 0.5) / Math.tan(Math.PI * 0.25 + slat1 * 0.5);
    sn = Math.log(Math.cos(slat1) / Math.cos(slat2)) / Math.log(sn);
    var sf = Math.tan(Math.PI * 0.25 + slat1 * 0.5);
    sf = Math.pow(sf, sn) * Math.cos(slat1) / sn;
    var ro = Math.tan(Math.PI * 0.25 + olat * 0.5);
    ro = re * sf / Math.pow(ro, sn);
    var ra = Math.tan(Math.PI * 0.25 + lat * DEGRAD * 0.5);
    ra = re * sf / Math.pow(ra, sn);
    var theta = lon * DEGRAD - olon;
    if (theta > Math.PI) theta -= 2.0 * Math.PI;
    if (theta < -Math.PI) theta += 2.0 * Math.PI;
    theta *= sn;
    return {
      nx: Math.floor(ra * Math.sin(theta) + XO + 0.5),
      ny: Math.floor(ro - ra * Math.cos(theta) + YO + 0.5)
    };
  }

  // 초단기실황은 매시 정각 기준으로, 보통 정각 40분쯤 이후에 조회됩니다. 그 전이면 한 시간 전 자료를 씁니다.
  function baseDateTime(now) {
    var d = new Date(now.getTime() + 9 * 3600 * 1000); // KST
    if (d.getUTCMinutes() < 40) d = new Date(d.getTime() - 3600 * 1000);
    var pad = function (n) { return (n < 10 ? '0' : '') + n; };
    return {
      base_date: d.getUTCFullYear() + pad(d.getUTCMonth() + 1) + pad(d.getUTCDate()),
      base_time: pad(d.getUTCHours()) + '00'
    };
  }

  // 공공데이터포털 인증키는 Encoding 키(%2B 같은 글자가 섞임)와 Decoding 키 두 가지입니다. 어느 쪽을 넣어도 되게 합니다.
  function encodeKey(key) {
    return /%[0-9A-Fa-f]{2}/.test(key) ? key : encodeURIComponent(key);
  }

  // 키 종류 고르기: 기상청 API허브 키는 짧고(22자 정도) 특수문자가 없음, 공공데이터포털 키는 김
  function guessProvider(key) {
    return (key.length <= 40 && !/[%+\/=]/.test(key)) ? 'apihub' : 'datagokr';
  }

  // 서버에서 호출: 한 지역의 현재 풍향·풍속·강수량
  // provider: 'apihub'(기상청 API허브) 또는 'datagokr'(공공데이터포털). 생략하면 키 모양으로 고름.
  async function fetchUltraSrtNcst(serviceKey, lat, lon, now, provider) {
    var g = latLonToGrid(lat, lon);
    var bt = baseDateTime(now || new Date());
    var q = 'pageNo=1&numOfRows=20&dataType=JSON' +
      '&base_date=' + bt.base_date + '&base_time=' + bt.base_time +
      '&nx=' + g.nx + '&ny=' + g.ny;
    var url = (provider || guessProvider(serviceKey)) === 'apihub'
      ? 'https://apihub.kma.go.kr/api/typ02/openApi/VilageFcstInfoService_2.0/getUltraSrtNcst?' + q +
        '&authKey=' + encodeURIComponent(serviceKey)
      : 'https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getUltraSrtNcst?serviceKey=' +
        encodeKey(serviceKey) + '&' + q;
    var res = await fetch(url);
    var json = await res.json();
    var items = (((json || {}).response || {}).body || {}).items;
    if (!items || !items.item) throw new Error('기상청 응답 오류: ' + JSON.stringify(json).slice(0, 200));
    var out = { vec: 0, wsd: 0, rn1: 0 };
    items.item.forEach(function (it) {
      var v = parseFloat(it.obsrValue);
      if (it.category === 'VEC') out.vec = v;
      if (it.category === 'WSD') out.wsd = v;
      if (it.category === 'RN1') out.rn1 = isNaN(v) ? 0 : v;
    });
    return out;
  }

  // 모든 날씨 지역을 한 번에
  async function fetchAllZones(serviceKey, zones, now, provider) {
    var result = {};
    for (var i = 0; i < zones.length; i++) {
      result[zones[i].id] = await fetchUltraSrtNcst(serviceKey, zones[i].lat, zones[i].lon, now, provider);
    }
    return result;
  }

  var api = { latLonToGrid: latLonToGrid, baseDateTime: baseDateTime, guessProvider: guessProvider,
              fetchUltraSrtNcst: fetchUltraSrtNcst, fetchAllZones: fetchAllZones };
  root.DriftKMA = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
