// 표류: 주요 마을과 '근처에서 가 볼 만한 곳'
// - 좌표는 지도에서 대략 찍은 값입니다. 실제 서비스 전에 카카오맵/네이버 지도로 하나씩 확인하세요.
// - 개별 식당 이름은 넣지 않았습니다(문을 닫거나 바뀌기 쉬워서). 먹거리는 거리·시장·제철 음식으로 소개합니다.
// - kind: sight(볼거리) food(먹거리) market(시장) cafe(카페 거리)
// - m: 그 달에만 추천 (제철·꽃 시기)
// - w: 날씨 표시 (I 실내 · C 숲·동굴 · S 바닷가 · H 오름·산 · X 트인 야외 · R 비 올 때 볼만 · E 노을·야경 · D 낮에만 · N 밤에도 · T 센 비바람엔 위험)
(function (root) {
  var VILLAGES = [
    { id: 'wondosim',  name: '제주시 원도심',  lat: 33.5130, lon: 126.5220, zone: 'jeju',     note: '탐라국 때부터 섬의 중심이던 곳으로, 관덕정과 제주목 관아가 남아 있어요.' },
    { id: 'sinjeju',   name: '신제주(연동·노형)', lat: 33.4880, lon: 126.4900, zone: 'jeju',   note: '1970년대부터 새로 지은 시가지로, 지금은 제주에서 가장 붐비는 동네예요.' },
    { id: 'aewol',     name: '애월',           lat: 33.4630, lon: 126.3300, zone: 'hallim',   note: '바닷가 바위 위로 마을이 이어진 곳으로, 해안도로를 따라 카페가 많아요.' },
    { id: 'napeup',    name: '납읍',           lat: 33.4400, lon: 126.3300, zone: 'hallim',   note: '마을 한가운데 난대림 숲이 남아 있는, 선비 마을로 이름난 중산간 마을이에요.' },
    { id: 'hallim',    name: '한림',           lat: 33.4110, lon: 126.2650, zone: 'hallim',   note: '서쪽 바다의 큰 항구 마을로, 멸치와 고등어잡이로 이름났어요.' },
    { id: 'jeoji',     name: '저지',           lat: 33.3340, lon: 126.2680, zone: 'hallim',   note: '예술인 마을과 미술관이 들어선, 곶자왈 숲에 기댄 중산간 마을이에요.' },
    { id: 'gosan',     name: '고산',           lat: 33.3000, lon: 126.1800, zone: 'daejeong', note: '섬 서쪽 끝 마을로, 차귀도 너머로 지는 해가 아름다워요.' },
    { id: 'moseulpo',  name: '대정·모슬포',     lat: 33.2190, lon: 126.2530, zone: 'daejeong', note: '바람이 세기로 이름난 마을로, 추사 김정희가 유배를 살던 곳이에요.' },
    { id: 'hwasun',    name: '안덕·화순',       lat: 33.2440, lon: 126.3360, zone: 'daejeong', note: '산방산 아래 마을로, 하멜 일행이 표류해 닿은 바다가 가까워요.' },
    { id: 'jungmun',   name: '중문',           lat: 33.2510, lon: 126.4250, zone: 'seogwipo', note: '천제연폭포와 주상절리가 있는 남쪽 관광 마을이에요.' },
    { id: 'seogwipo',  name: '서귀포 원도심',   lat: 33.2490, lon: 126.5640, zone: 'seogwipo', note: '화가 이중섭이 피란 와 살던 곳으로, 바다가 내려다보이는 골목이 많아요.' },
    { id: 'wimi',      name: '위미',           lat: 33.2750, lon: 126.6670, zone: 'seogwipo', note: '한 할머니가 심은 동백이 숲이 된 마을로, 겨울이면 붉게 물들어요.' },
    { id: 'namwon',    name: '남원',           lat: 33.2800, lon: 126.7100, zone: 'seogwipo', note: '귤밭이 바다까지 이어지는 따뜻한 마을로, 큰엉 해안 산책로가 있어요.' },
    { id: 'gasiri',    name: '가시리',         lat: 33.3640, lon: 126.7380, zone: 'pyoseon',  note: '조선 때 나라 말을 기르던 갑마장이 있던 마을로, 봄 녹산로 유채꽃길이 유명해요.' },
    { id: 'seongeup',  name: '성읍민속마을',    lat: 33.3880, lon: 126.8000, zone: 'pyoseon',  note: '조선 시대 정의현의 읍성 마을로, 초가와 돌담이 그대로 남아 있어요.' },
    { id: 'pyoseon',   name: '표선',           lat: 33.3260, lon: 126.8340, zone: 'pyoseon',  note: '썰물 때 넓은 백사장이 드러나는 동남쪽 바닷가 마을이에요.' },
    { id: 'seongsan',  name: '성산',           lat: 33.4600, lon: 126.9310, zone: 'seongsan', note: '일출봉 아래 포구 마을로, 우도 가는 배가 여기서 떠나요.' },
    { id: 'sehwa',     name: '세화·하도',       lat: 33.5230, lon: 126.8560, zone: 'seongsan', note: '해녀가 가장 많은 동쪽 마을로, 해녀박물관과 오일장이 있어요.' },
    { id: 'songdang',  name: '송당',           lat: 33.4680, lon: 126.7810, zone: 'seongsan', note: '제주 신들의 본향으로 불리는 마을로, 둘레에 오름이 겹겹이 솟아 있어요.' },
    { id: 'gimnyeong', name: '김녕',           lat: 33.5560, lon: 126.7560, zone: 'jeju',     note: '용암동굴 위에 자리한 바닷가 마을로, 만장굴이 가까워요.' },
    { id: 'seonheul',  name: '선흘',           lat: 33.5130, lon: 126.7140, zone: 'jeju',     note: '동백동산 곶자왈 숲을 품은 마을로, 람사르 습지 마을이에요.' },
    { id: 'hamdeok',   name: '조천·함덕',       lat: 33.5400, lon: 126.6650, zone: 'jeju',     note: '옛날 육지로 가는 배가 드나들던 조천포구와 옥빛 함덕 바다가 있는 마을이에요.' },
    { id: 'gyorae',    name: '교래',           lat: 33.4310, lon: 126.6680, zone: 'midland',  note: '한라산 동쪽 중산간 마을로, 토종닭 요리와 숲길이 이름났어요.' }
  ];

  var SPOTS = [
    // ---------- 제주시 ----------
    { name: '관덕정·제주목 관아', kind: 'sight', w: 'XD', lat: 33.5131, lon: 126.5219, note: '조선 시대 제주 관아 터. 관덕정은 제주에서 가장 오래된 건물 가운데 하나예요.' },
    { name: '삼성혈', kind: 'sight', w: 'CD', lat: 33.5045, lon: 126.5290, note: '탐라를 세운 세 신인이 솟아났다는 구멍이 있는 곳이에요.' },
    { name: '동문재래시장', kind: 'market', w: 'IN', lat: 33.5118, lon: 126.5277, note: '제주에서 가장 오래된 상설시장. 저녁엔 야시장이 열려요.' },
    { name: '제주민속오일시장', kind: 'market', w: 'ID', lat: 33.4985, lon: 126.4755, note: '끝자리 2·7일에 열리는 제주 최대의 오일장이에요.' },
    { name: '고기국수 거리', kind: 'food', w: 'IN', lat: 33.5060, lon: 126.5310, note: '돼지 뼈 국물에 두툼한 수육을 올린 제주 고기국수 집들이 모여 있어요.' },
    { name: '흑돼지 거리', kind: 'food', w: 'IN', lat: 33.5148, lon: 126.5318, note: '제주 흑돼지 구이 집들이 줄지어 있는 거리예요.' },
    { name: '도두봉·무지개 해안도로', kind: 'sight', w: 'SHE', lat: 33.5070, lon: 126.4660, note: '비행기가 바로 머리 위로 내려앉는 걸 볼 수 있는 작은 오름과 해안도로예요.' },
    { name: '도두항 한치', kind: 'food', w: 'SEN', lat: 33.5085, lon: 126.4680, m: [6, 7, 8], note: '여름밤 한치잡이 배가 드나드는 철이라, 한치물회를 맛보기 좋아요.' },
    // ---------- 서쪽 ----------
    { name: '애월 해안 카페거리', kind: 'cafe', w: 'IE', lat: 33.4630, lon: 126.3120, note: '한담 해안 산책로를 따라 바다 쪽으로 창을 낸 카페들이 이어져요.' },
    { name: '한림매일시장', kind: 'market', w: 'ID', lat: 33.4115, lon: 126.2660, note: '한림항 곁의 시장으로, 갓 들어온 생선을 볼 수 있어요.' },
    { name: '제주현대미술관·저지 예술인마을', kind: 'sight', w: 'ID', lat: 33.3370, lon: 126.2700, note: '숲속 마을에 작가들의 집과 미술관이 모여 있어요.' },
    { name: '차귀도 포구(자구내)', kind: 'sight', w: 'SE', lat: 33.3075, lon: 126.1645, note: '한치를 말리는 풍경과 차귀도 노을이 아름다운 작은 포구예요.' },
    { name: '서광 녹차밭', kind: 'sight', w: 'XD', lat: 33.3060, lon: 126.2890, note: '중산간에 넓게 펼쳐진 녹차밭이에요.' },
    { name: '제주추사관', kind: 'sight', w: 'ID', lat: 33.2445, lon: 126.2780, note: '추사 김정희가 유배 살며 세한도를 그린 집터에 세운 기념관이에요.' },
    { name: '알뜨르비행장', kind: 'sight', w: 'XD', lat: 33.2050, lon: 126.2870, note: '일제가 만든 비행장 격납고가 밭 사이에 남아 있는 아픈 역사의 현장이에요.' },
    { name: '모슬포 방어', kind: 'food', w: 'IN', lat: 33.2160, lon: 126.2510, m: [11, 12, 1, 2], note: '겨울이면 마라도 앞바다에서 잡은 대방어가 가장 맛있을 때예요.' },
    { name: '산방산·산방굴사', kind: 'sight', w: 'HD', lat: 33.2390, lon: 126.3130, note: '종 모양으로 솟은 산 중턱 굴 안에 작은 절이 있어요.' },
    // ---------- 남쪽 ----------
    { name: '천제연폭포', kind: 'sight', w: 'RC', lat: 33.2520, lon: 126.4180, note: '선녀들이 내려와 목욕했다는 전설이 있는 세 단 폭포예요.' },
    { name: '대포 주상절리대', kind: 'sight', w: 'S', lat: 33.2380, lon: 126.4250, note: '용암이 식으며 만든 육각 돌기둥이 바다에 늘어서 있어요.' },
    { name: '엉또폭포', kind: 'sight', w: 'R', lat: 33.2690, lon: 126.5110, note: '평소엔 말라 있다가 큰비가 와야 쏟아지는 폭포예요. 하천처럼요.' },
    { name: '서귀포매일올레시장', kind: 'market', w: 'IN', lat: 33.2497, lon: 126.5635, note: '서귀포 원도심의 큰 상설시장이에요.' },
    { name: '이중섭거리·미술관', kind: 'sight', w: 'ID', lat: 33.2465, lon: 126.5650, note: '피란 시절 이중섭 가족이 살던 작은 방과 미술관이 있어요.' },
    { name: '새연교·새섬', kind: 'sight', w: 'SEN', lat: 33.2385, lon: 126.5595, note: '서귀포항과 새섬을 잇는 다리로, 저녁 산책길로 좋아요.' },
    { name: '보목포구 자리물회', kind: 'food', w: 'IN', lat: 33.2440, lon: 126.6000, m: [5, 6, 7, 8], note: '초여름 자리돔 철이라, 된장을 푼 시원한 자리물회를 맛보기 좋아요.' },
    { name: '위미 동백군락', kind: 'sight', w: 'C', lat: 33.2760, lon: 126.6650, m: [12, 1, 2], note: '지금 붉은 동백이 한창이에요.' },
    // ---------- 동쪽 ----------
    { name: '녹산로 유채꽃길', kind: 'sight', w: 'X', lat: 33.3800, lon: 126.7300, m: [3, 4], note: '유채꽃과 벚꽃이 함께 피는 길이에요. 지금이 딱 그때예요.' },
    { name: '제주민속촌', kind: 'sight', w: 'XD', lat: 33.3220, lon: 126.8420, note: '옛 제주 초가와 생활 모습을 옮겨 놓은 곳이에요.' },
    { name: '성산포 갈치', kind: 'food', w: 'IN', lat: 33.4720, lon: 126.9320, m: [7, 8, 9, 10, 11], note: '갈치잡이가 한창인 철이라, 갈치조림과 갈치국을 맛보기 좋아요.' },
    { name: '우도 땅콩', kind: 'food', w: 'I', lat: 33.5060, lon: 126.9530, note: '작고 고소한 우도 땅콩으로 만든 아이스크림과 과자가 유명해요.' },
    { name: '해녀박물관', kind: 'sight', w: 'ID', lat: 33.5230, lon: 126.8650, note: '제주 해녀의 물질과 삶을 보여 주는 박물관이에요.' },
    { name: '세화민속오일장', kind: 'market', w: 'ID', lat: 33.5245, lon: 126.8585, note: '끝자리 5·10일에 바닷가 옆에서 열리는 오일장이에요.' },
    { name: '하도 철새도래지', kind: 'sight', w: 'SD', lat: 33.5100, lon: 126.8900, m: [11, 12, 1, 2], note: '겨울 철새가 내려앉는 바닷가 습지예요.' },
    { name: '월정리 카페거리', kind: 'cafe', w: 'IE', lat: 33.5560, lon: 126.7960, note: '옥빛 바다 앞에 카페와 풍력발전기가 늘어선 마을이에요.' },
    { name: '만장굴', kind: 'sight', w: 'ID', lat: 33.5283, lon: 126.7715, note: '세계자연유산 용암동굴로, 안은 한여름에도 서늘해요.' },
    { name: '비자림', kind: 'sight', w: 'CD', lat: 33.4880, lon: 126.8090, note: '수백 년 된 비자나무 수천 그루가 모여 사는 숲이에요.' },
    { name: '너븐숭이 4·3기념관', kind: 'sight', w: 'ID', lat: 33.5450, lon: 126.6970, note: '4·3 때 마을 사람들이 큰 희생을 당한 북촌리의 기념관이에요.' },
    { name: '함덕 서우봉', kind: 'sight', w: 'SHE', lat: 33.5440, lon: 126.6750, note: '함덕 바다 옆 작은 오름으로, 봄이면 유채꽃이 덮여요.' },
    // ---------- 중산간·한라산 ----------
    { name: '제주4·3평화공원', kind: 'sight', w: 'ID', lat: 33.4500, lon: 126.6160, note: '1947~1954년 4·3의 희생자를 기리는 평화공원이에요.' },
    { name: '제주돌문화공원', kind: 'sight', w: 'XD', lat: 33.4500, lon: 126.6640, note: '설문대할망 이야기와 제주의 돌 문화를 모아 놓은 공원이에요.' },
    { name: '사려니숲길', kind: 'sight', w: 'CD', lat: 33.4380, lon: 126.6250, note: '삼나무와 졸참나무 숲 사이로 걷는 긴 숲길이에요.' },
    { name: '교래 토종닭', kind: 'food', w: 'IN', lat: 33.4310, lon: 126.6690, note: '교래 마을은 토종닭 백숙과 샤부샤부 집들이 모여 있어요.' },
    { name: '한라산 성판악 탐방로', kind: 'sight', w: 'HDT', lat: 33.3850, lon: 126.6200, note: '백록담까지 오를 수 있는 길. 미리 탐방 예약이 필요해요.' },
    { name: '한라산 어리목 탐방로', kind: 'sight', w: 'HDT', lat: 33.3920, lon: 126.4950, note: '윗세오름까지 오르는 길로, 어승생악이 바로 곁이에요.' },
    { name: '영실 탐방로', kind: 'sight', w: 'HDT', lat: 33.3600, lon: 126.4970, note: '병풍바위와 오백나한 기암을 지나는 한라산 남서쪽 길이에요.' },
    { name: '1100고지 습지', kind: 'sight', w: 'HD', lat: 33.3570, lon: 126.4630, note: '한라산 고지대의 람사르 습지로, 겨울엔 눈꽃이 피어요.' }
  ];

  var KIND = { sight: '볼거리', food: '먹거리', market: '시장', cafe: '카페' };

  function dist(a, b) {
    var R = 6371, toR = Math.PI / 180, dLat = (b.lat - a.lat) * toR, dLon = (b.lon - a.lon) * toR;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) + Math.cos(a.lat * toR) * Math.cos(b.lat * toR) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  // 가장 가까운 마을 (maxKm 안에 없으면 null)
  function village(p, maxKm) {
    var best = null, bd = Infinity;
    VILLAGES.forEach(function (v) { var d = dist(p, v); if (d < bd) { bd = d; best = v; } });
    return best && bd <= (maxKm || 6) ? { v: best, km: bd } : null;
  }
  // ---------- 날씨에 따른 추천 ----------
  // w 표시: I 실내(지붕 있음) · C 숲·동굴(비바람을 덜 탐) · S 바닷가 · H 오름·산 · X 탁 트인 야외
  //         R 비 올 때 더 볼만(폭포) · E 노을·야경 · D 낮에만 · N 밤에도 갈 만함 · T 센 비바람엔 위험
  var SUNSET = [0, 17.8, 18.3, 18.8, 19.2, 19.6, 19.8, 19.7, 19.3, 18.6, 18.0, 17.6, 17.5];   // 달별 해 지는 시각(대략)
  // wx: { wsd, rn1 } (없으면 날씨는 보지 않음) · hour: 0~24 · month: 1~12
  function context(wx, hour, month) {
    var wsd = wx ? (wx.wsd || 0) : 0, rn = wx ? (wx.rn1 || 0) : 0, ss = SUNSET[month] || 18.5, h = hour == null ? 12 : hour;
    return {
      wsd: wsd, known: !!wx,
      rain: rn >= 8 ? 2 : rn >= 0.5 ? 1 : 0,
      wind: wsd >= 14 ? 3 : wsd >= 9 ? 2 : wsd >= 6 ? 1 : 0,
      phase: (h < 5.5 || h >= ss + 1.5) ? 'night' : h >= ss - 1.5 ? 'eve' : 'day'
    };
  }
  // 장소 하나의 점수(높을수록 지금 가기 좋음)와 이유 한 줄
  function rate(tags, c) {
    var t = tags || '', has = function (ch) { return t.indexOf(ch) >= 0; }, b = 0, why = '', best = 0;
    function add(v, msg) { b += v; if (v > best) { best = v; why = msg; } }
    if (c.known && c.rain) {
      if (has('R')) add(6, '비가 와서 물이 흐르는 지금이 볼만해요');
      if (has('I')) add(4, '비가 와도 안에서 둘러볼 수 있어요');
      else if (has('C')) add(2.5, '숲이 비를 막아 줘서 운치 있어요');
      if (has('S')) b -= 3;
      if (has('H')) b -= 4;
      if (has('X')) b -= 3;
    }
    if (c.known && c.wind >= 2) {
      var k = c.wind - 1;
      if (has('S')) b -= 3 * k;
      if (has('H')) b -= 4 * k;
      if (has('X')) b -= 2 * k;
      if (has('T')) b -= 8;
      if (has('I') || has('C')) add(2, '바람을 피해 둘러보기 좋아요');
    }
    if (c.known && !c.rain && has('R')) b -= 2;   // 비 안 오면 물이 말라 있음
    if (c.phase === 'day' && !(c.known && (c.rain || c.wind >= 2))) {
      if (has('H')) add(3, '맑고 바람이 잔잔해 걷기 좋아요');
      if (has('S') || has('X')) add(2, '탁 트인 풍경을 보기 좋아요');
    }
    if (c.phase === 'eve' && has('E') && !(c.known && c.rain)) add(5, '해 질 녘 풍경이 좋아요');
    if (c.phase === 'night') {
      if (has('N')) add(4, '밤에도 둘러볼 수 있어요');
      else if (has('D')) b -= 6;
      if (has('E') && !has('N')) add(1.5, '야경이 아름다워요');
      if (!has('I') && !has('N') && !has('E')) b -= 2;
    }
    return { b: b, why: why };
  }
  // 오늘 추천의 한 줄 설명
  function headline(c) {
    if (c.known && c.wind >= 3) return '바람이 아주 세요(' + c.wsd + 'm/s). 바닷가와 산길은 피하고 실내 위주로 골랐어요.';
    if (c.known && c.rain) return '비가 내려요. 실내와 숲, 비 올 때 볼만한 곳을 먼저 골랐어요.';
    if (c.known && c.wind >= 2) return '바람이 세요(' + c.wsd + 'm/s). 바닷가와 오름은 뒤로 미뤘어요.';
    if (c.phase === 'night') return '밤이에요. 지금 둘러볼 수 있는 곳 위주로 골랐어요.';
    if (c.phase === 'eve') return '해 질 녘이에요. 노을이 좋은 곳을 먼저 골랐어요.';
    if (c.known) return '비 없이 바람도 잔잔해요. 탁 트인 곳을 먼저 골랐어요.';
    return '';
  }
  // 가까운 곳 추천: 제철 아닌 곳은 빼고, 날씨에 안 맞는 곳은 뒤로, 먹거리·시장도 하나는 섞이게
  // ctx: context()의 결과 (없으면 거리와 제철만 봄)
  function spots(p, month, n, maxKm, ctx) {
    var list = SPOTS.filter(function (s) { return !s.m || s.m.indexOf(month) >= 0; })
      .map(function (s) { var r = ctx ? rate(s.w, ctx) : { b: 0, why: '' }, km = dist(p, s); return { s: s, km: km, why: r.why, b: r.b, key: km - (s.m ? 2 : 0) - r.b * 1.2 }; })   // 제철은 2km, 날씨 점수 1점은 1.2km 가깝게 쳐 줌
      ;
    // 비·강풍이라 가까운 곳이 안 맞으면 조금 더 멀리까지 찾음 (그래도 거리는 순위에 반영됨)
    var bad = ctx && ctx.known && (ctx.rain || ctx.wind >= 2), reach = (maxKm || 10) * (bad ? 2 : 1);
    list = list.filter(function (x) { return x.km <= reach; });
    var ok = list.filter(function (x) { return x.b > -6 && x.km <= (maxKm || 10) * (x.b > 0 ? 2 : 1); });   // 날씨에 크게 안 맞는 곳은 빼되, 너무 적으면 다시 채움
    if (ok.length >= (n || 3)) list = ok;
    else list = list.filter(function (x) { return x.km <= (maxKm || 10); });
    list.sort(function (a, b) { return a.key - b.key; });
    n = n || 3;
    var out = list.slice(0, n);
    if (!out.some(function (x) { return x.s.kind !== 'sight'; })) {
      var eat = list.find(function (x) { return x.s.kind !== 'sight'; });
      if (eat) out[out.length - 1] = eat;
    }
    return out;
  }

  root.DRIFT_NEARBY = { villages: VILLAGES, spots: SPOTS, kind: KIND, village: village, near: spots, dist: dist, context: context, rate: rate, headline: headline };
})(typeof window !== 'undefined' ? window : this);
