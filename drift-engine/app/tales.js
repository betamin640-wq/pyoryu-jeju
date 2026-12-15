// 표류: 표해록에 끼워 넣는 '떠돌다 일어날 만한 일'들
// 장소(바다·먼바다·섬·하천·오름·하늘), 계절(월), 시간(밤낮), 바람·비, 지역에 맞는 것만 골라
// 편지와 날짜로 정해지는 난수로 하나를 고른다. 같은 편지는 언제 봐도 같은 이야기가 나온다.
(function (root) {
  // 문장 안 표시: {병이} {병을} {병은} {병} → 종이비행기면 알맞게 바뀜, {곳} → 그날 머문 곳
  // where: sea(바닷가) off(먼바다) isl(섬) riv(하천) orum(오름) sky(하늘)
  // m: 그 달에만, night/day: 밤·낮만, eve: 해 질 녘, windy/calm/rain: 날씨, zone: 지역, at: 장소 이름, bottle/plane: 그 종류만, rare: 드물게
  var T = [
    // ---------- 바닷가·앞바다 ----------
    { a: 'galchi', w: 'sea off', m: [6, 7, 8, 9, 10, 11], night: 1, zone: 'seogwipo daejeong pyoseon seongsan', t: '밤바다에 은빛 갈치 떼가 지나가며 {병} 둘레를 반짝반짝 감쌌다.' },
    { a: 'jipeo', w: 'sea off', m: [6, 7, 8, 9, 10, 11], night: 1, t: '수평선을 따라 갈치잡이 배들의 집어등이 낮은 별처럼 줄지어 빛났다.' },
    { a: 'sangalchi', w: 'off', rare: 1, t: '깊은 물속에서 몸이 긴 산갈치가 은빛 띠처럼 떠올랐다가 꿈처럼 사라졌다. 평생 바다에 산 사람도 좀처럼 못 본다는 물고기였다.' },
    { a: 'hanchi', w: 'sea off', m: [6, 7, 8], night: 1, t: '한치잡이 배의 불빛 아래로 한치들이 몰려들어 물속이 희게 일렁였다.' },
    { a: 'jari', w: 'sea', m: [5, 6, 7, 8], zone: 'seogwipo daejeong', t: '까만 자리돔 떼가 {병} 아래를 구름 그림자처럼 지나갔다. 여름이면 자리물회를 기다리는 사람들이 많다.' },
    { a: 'bangeo', w: 'sea off', m: [11, 12, 1, 2], zone: 'daejeong', t: '마라도 쪽 거센 물살에서 살 오른 방어 떼가 힘차게 뛰어올랐다.' },
    { a: 'dolphin', w: 'sea', zone: 'daejeong hallim', day: 1, t: '남방큰돌고래 무리가 곁을 지나며 숨구멍으로 물을 뿜었다. 새끼 한 마리가 {병} 쪽으로 고개를 돌렸다.' },
    { a: 'dolphins', w: 'sea', zone: 'daejeong hallim', day: 1, rare: 1, t: '남방큰돌고래들이 줄지어 뛰어오르는 바람에 {병이} 그 물살에 한참 흔들렸다.' },
    { a: 'sumbi', w: 'sea', day: 1, m: [3, 4, 5, 6, 7, 8, 9, 10], t: '물질하던 해녀의 숨비소리가 "호오이" 하고 바다 위로 길게 퍼졌다.' },
    { a: 'taewak', w: 'sea', day: 1, t: '해녀의 주황빛 테왁 곁을 지나며 잠시 나란히 물결에 흔들렸다.' },
    { a: 'bulteok', w: 'sea', day: 1, m: [12, 1, 2], t: '바닷가 불턱에서 물질을 마친 해녀들이 불을 쬐며 웃는 소리가 들렸다.' },
    { a: 'wondam', w: 'sea', t: '썰물에 드러난 원담 안에 {병이} 갇혔다가, 밀물이 차오르자 돌 틈으로 다시 빠져나왔다.' },
    { a: 'seaweed', w: 'sea', m: [2, 3, 4, 5], t: '바위에 붙은 톳과 모자반 사이에 {병이} 잠시 걸려 있었다.' },
    { a: 'myeolchi', w: 'sea', m: [3, 4, 5, 6], t: '멸치 떼가 은가루처럼 흩어졌다가 다시 모이기를 몇 번이고 되풀이했다.' },
    { a: 'gull', w: 'sea off', t: '괭이갈매기 한 마리가 {병} 위에 내려앉았다가, 먹을 것이 아님을 알고는 시큰둥하게 날아갔다.', bottle: 1 },
    { a: 'cormorant', w: 'sea', day: 1, t: '검은 현무암 위에서 가마우지들이 날개를 활짝 펴고 몸을 말리고 있었다.' },
    { a: 'jellyfish', w: 'sea off', m: [7, 8, 9], t: '투명한 해파리들이 {병} 곁을 천천히, 아무 일 없다는 듯 떠다녔다.', bottle: 1 },
    { a: 'turtle', w: 'sea off', m: [5, 6, 7, 8, 9], rare: 1, t: '바다거북 한 마리가 고개를 내밀어 {병을} 한참 바라보다가 물속으로 사라졌다.' },
    { a: 'fog', w: 'sea off', calm: 1, m: [3, 4, 5, 6, 7], t: '짙은 해무가 바다를 덮어 한동안 아무것도 보이지 않았다. 뱃고동 소리만 멀리서 울렸다.' },
    { a: 'yunseul', w: 'sea off', calm: 1, day: 1, t: '잔잔한 물 위로 햇빛이 잘게 부서져, {병이} 윤슬 사이에 숨은 듯 보였다.', bottle: 1 },
    { a: 'sunset', w: 'sea off isl', eve: 1, t: '노을이 바다를 붉게 물들이자 {병} 속 편지도 잠시 붉게 비쳤다.', bottle: 1 },
    { a: 'stars', w: 'sea off isl', night: 1, calm: 1, t: '구름 한 점 없는 밤, {병} 위로 별이 쏟아질 듯 떠 있었다.' },
    { a: 'lighthouse', w: 'sea', night: 1, t: '멀리 등대 불빛이 일정한 간격으로 {병을} 스치고 지나갔다.' },
    { a: 'bigwave', w: 'sea off', windy: 1, t: '높은 파도에 {병이} 몇 번이고 뒤집혔지만, 마개는 끝내 단단했다.', bottle: 1 },
    { a: 'spray', w: 'sea off', windy: 1, t: '흰 물보라가 {병을} 덮쳤다가 놓아주기를 되풀이했다.', bottle: 1 },
    { a: 'planewind', w: 'sea', windy: 1, plane: 1, t: '바닷바람에 날개 끝이 파르르 떨렸지만, 모래에 박힌 앞머리 덕에 날아가지는 않았다.' },
    { a: 'rainrings', w: 'sea', rain: 1, t: '빗방울이 수면에 동그라미를 그리며 {병} 곁에서 톡톡 튀었다.', bottle: 1 },
    { a: 'child', w: 'sea', day: 1, plane: 1, t: '바닷가를 걷던 아이가 종이비행기를 집어 들려다, 파도 소리에 놀라 엄마에게 뛰어갔다.' },
    { a: 'wavetouch', w: 'sea', day: 1, plane: 1, t: '밀려온 파도가 날개 끝을 적시고 물러갔다. 조금만 더 가까웠으면 바다로 끌려갈 뻔했다.' },
    { a: 'sunrise', w: 'sea', at: '성산일출봉|광치기해변|섭지코지', h: [5, 6, 7, 8], t: '일출봉 너머로 해가 솟는 것을 {병이} 함께 지켜보았다.' },
    { a: 'udo', w: 'sea isl', at: '우도|종달리 해안', day: 1, t: '우도 앞바다의 하얀 모래가 물속에서 옥빛으로 비쳤다.' },
    { a: 'hamel', w: 'sea', at: '용머리해안|화순금모래해변|송악산|대평포구', t: '1653년 하멜 일행이 표류해 왔다는 바다를, 이 {병}도 지나고 있었다.' },
    { a: 'surfers', w: 'sea', at: '중문색달해변', windy: 1, day: 1, t: '좋은 파도를 기다리던 서퍼들 사이로 {병이} 미끄러지듯 지나갔다.', bottle: 1 },
    { a: 'horselights', w: 'sea', at: '이호테우해변', day: 1, t: '말 모양 등대 두 개가 {병을} 내려다보고 있었다.' },
    { a: 'janghancheol', w: 'sea', at: '한담해안', t: '1771년 이 바다에서 표류해 표해록을 남긴 장한철도 이런 물빛을 보았을까.' },
    { a: 'waterfall', w: 'sea', at: '정방폭포', t: '바다로 바로 떨어지는 폭포 소리가 물속까지 울렸다.' },
    // ---------- 먼바다 ----------
    { a: 'cargo', w: 'off', t: '큰 화물선이 지나가며 만든 너울에 {병이} 높이 들렸다가 천천히 내려앉았다.', bottle: 1 },
    { a: 'flyingfish', w: 'off', m: [6, 7, 8, 9], day: 1, t: '날치가 물 위를 스치듯 날아올라 {병} 머리 위를 지나갔다.' },
    { a: 'whale', w: 'off', rare: 1, t: '고래인지 바위인지 모를 검은 등이 멀리서 잠깐 떠올랐다가 가라앉았다.' },
    { a: 'darksea', w: 'off', night: 1, t: '사방이 캄캄한 바다 한가운데서, 물결에 부딪히는 소리만이 {병} 곁을 지켰다.', bottle: 1 },
    { a: 'fishingboat', w: 'off', t: '고깃배 한 척이 다가왔다가, 그물에 걸린 것이 병이 아님을 확인하고는 멀어졌다.', bottle: 1 },
    // ---------- 섬 ----------
    { a: 'kids', w: 'isl', day: 1, t: '섬 아이들이 모래밭에서 뛰노는 소리가 물결 너머로 들려왔다.' },
    { a: 'mara', w: 'isl', at: '마라도', t: '국토의 가장 남쪽 끝, 바위에 부서지는 파도가 유난히 하얬다.' },
    { a: 'barley', w: 'isl', at: '가파도', m: [3, 4, 5], t: '청보리밭이 바람에 물결처럼 일렁이는 것이 바다에서도 보였다.' },
    { a: 'biyang', w: 'isl', at: '비양도', t: '천 년 전 바다에서 솟았다는 섬의 검은 바위에 {병이} 살며시 기댔다.', bottle: 1 },
    // ---------- 하천 ----------
    { a: 'eunu', w: 'riv', m: [4, 5, 6, 7, 8, 9], t: '은어 떼가 물살을 거슬러 오르며 {병} 곁을 스쳤다.' },
    { a: 'egret', w: 'riv', day: 1, t: '백로 한 마리가 외다리로 선 채, {병이} 지나가는 것을 오래도록 지켜보았다.' },
    { a: 'riverflow', w: 'riv', rain: 1, t: '늘 말라 있던 바닥에 비로소 물이 흐르기 시작했다. 제주의 하천은 비가 와야 길이 열린다.' },
    { a: 'bridge', w: 'riv', t: '다리 아래 그늘에서 {병이} 한참 제자리를 맴돌았다.' },
    { a: 'mandarin', w: 'riv', m: [11, 12, 1, 2], t: '원앙 한 쌍이 {병} 곁에서 나란히 헤엄쳤다.' },
    { a: 'puddle', w: 'riv', t: '물웅덩이에 비친 하늘 위로 {병이} 떠 있는 것처럼 보였다.' },
    { a: 'pool', w: 'riv', at: '효돈천|쇠소깍', t: '물이 깊고 푸르러 바닥이 보이지 않는 소(沼)를 지났다.' },
    // ---------- 오름 (종이비행기가 쉬는 곳) ----------
    { a: 'eoksae', w: 'orum', m: [9, 10, 11], t: '은빛 억새 사이에 날개가 걸려, 바람이 불 때마다 억새와 함께 흔들렸다.' },
    { a: 'noru', w: 'orum', t: '노루 한 마리가 다가와 코를 킁킁거리더니 껑충껑충 뛰어갔다.' },
    { a: 'horses', w: 'orum', day: 1, t: '오름 아래 목장의 말들이 풀을 뜯다가 일제히 고개를 들었다.' },
    { a: 'crow', w: 'orum', t: '큰부리까마귀가 날개 끝을 부리로 툭 건드려 보고는 깍깍 웃듯 울었다.' },
    { a: 'janggi', w: 'orum', day: 1, t: '풀숲에서 장끼가 푸드덕 날아올라, 놀란 종이비행기가 조금 미끄러졌다.' },
    { a: 'dongbaek', w: 'orum', m: [12, 1, 2, 3], t: '바람에 떨어진 붉은 동백꽃 한 송이가 종이비행기 곁에 나란히 놓였다.' },
    { a: 'yuchae', w: 'orum', m: [3, 4], t: '오름 아래로 노란 유채꽃밭이 펼쳐져, 날개 위로 노란 꽃가루가 묻었다.' },
    { a: 'gosari', w: 'orum', m: [4, 5], day: 1, t: '고사리를 꺾으러 온 사람들이 허리를 굽힌 채 천천히 지나갔다.' },
    { a: 'memil', w: 'orum', m: [5, 6, 9, 10], t: '오름 자락 메밀밭이 하얗게 피어 소금을 뿌려 놓은 듯했다.' },
    { a: 'craterfog', w: 'orum', calm: 1, t: '분화구에 안개가 가득 차올라 한동안 세상이 온통 하얬다.' },
    { a: 'hikers', w: 'orum', day: 1, t: '오름에 오른 사람들이 종이비행기를 발견하고는 웃으며 사진을 찍었다.' },
    { a: 'orumstars', w: 'orum', night: 1, calm: 1, t: '오름 꼭대기의 밤하늘은 별이 너무 많아 오히려 어두운 곳이 드물었다.' },
    { a: 'paraglider', w: 'orum', at: '금오름', day: 1, t: '패러글라이더가 종이비행기 위로 크게 원을 그리며 날았다. 날개 큰 동무가 생긴 것 같았다.' },
    { a: 'drums', w: 'orum', at: '새별오름', m: [3], t: '들불축제를 준비하는 사람들이 오름 아래에 모여 북을 울렸다.' },
    { a: 'ridges', w: 'orum', at: '다랑쉬오름|용눈이오름', eve: 1, t: '둥근 오름들이 겹겹이 이어진 능선이 해 질 녘 빛에 부드럽게 물들었다.' },
    { a: 'frogs', w: 'orum', at: '물영아리오름|물찻오름', t: '분화구 습지에서 개구리 소리가 낮게 울려 퍼졌다.' },
    { a: 'windgrass', w: 'orum', windy: 1, t: '거센 바람에 날개가 들썩였지만, 억새 뿌리에 걸려 간신히 버텼다.' },
    // ---------- 하늘 (날아가는 중) ----------
    { a: 'crows', w: 'sky', t: '까마귀 떼와 한동안 나란히 날았다. 까마귀들이 이상하다는 듯 곁눈질했다.' },
    { a: 'tangerine', w: 'sky', m: [11, 12, 1], day: 1, t: '아래로 귤밭이 주황빛 점처럼 촘촘히 펼쳐졌다.' },
    { a: 'halla', w: 'sky', m: [12, 1, 2, 3], t: '멀리 한라산 꼭대기가 눈을 덮어쓰고 하얗게 빛났다.' },
    { a: 'fields', w: 'sky', day: 1, t: '검은 돌담으로 나뉜 밭들이 조각보처럼 내려다보였다.' },
    { a: 'swallow', w: 'sky', m: [4, 5, 6, 7, 8], t: '제비 한 마리가 장난치듯 곁을 몇 바퀴 맴돌다 갔다.' },
    { a: 'rainbow', w: 'sky', rain: 1, day: 1, t: '비가 그친 하늘에 무지개가 걸려, 그 아래를 가로질러 날았다.' },
    { a: 'gust', w: 'sky', windy: 1, t: '돌풍에 휘말려 빙글빙글 돌다가 겨우 자세를 바로잡았다.' },
    { a: 'orumdots', w: 'sky', t: '아래로 오름들이 초록 물방울처럼 점점이 흩어져 있었다.' }
  ];
  var PLANE_FIX = { '병이': '종이비행기가', '병을': '종이비행기를', '병은': '종이비행기는', '병': '종이비행기' };

  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed || 1; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  var has = function (list, v) { return (' ' + list + ' ').indexOf(' ' + v + ' ') >= 0; };

  // c: { where, kind, month, hour, wsd, rn1, zone, place }, seed, used: 이미 쓴 문장(되풀이 막기), out: 고른 문장의 그림 정보를 받을 곳
  function pick(c, seed, used, out) {
    var night = c.hour >= 20 || c.hour < 5, eve = c.hour >= 17 && c.hour < 20, day = !night && !eve;
    var plane = c.kind === 'plane';
    var ok = T.filter(function (e, i) {
      if (used && used[i]) return false;
      if (!has(e.w, c.where)) return false;
      if (e.m && e.m.indexOf(c.month) < 0) return false;
      if (e.h && e.h.indexOf(c.hour) < 0) return false;
      if (e.night && !night) return false;
      if (e.day && !day) return false;
      if (e.eve && !eve) return false;
      if (e.windy && !(c.wsd >= 9)) return false;
      if (e.calm && !(c.wsd < 4)) return false;
      if (e.rain && !(c.rn1 >= 0.5)) return false;
      if (e.zone && !has(e.zone, c.zone)) return false;
      // 장소 이름은 | 로 구분, '효돈천'은 '효돈천 중류'처럼 앞부분이 같아도 맞음
      if (e.at && !e.at.split('|').some(function (a) { return c.place === a || String(c.place || '').indexOf(a + ' ') === 0; })) return false;
      if (e.bottle && plane) return false;
      if (e.plane && !plane) return false;
      return true;
    });
    if (!ok.length) return '';
    var R = rng(seed), bag = [];
    // 그 장소에만 있는 이야기는 더 자주, 드문 일은 드물게
    ok.forEach(function (e) { var n = e.rare ? 1 : e.at ? 6 : 3; for (var k = 0; k < n; k++) bag.push(e); });
    var e = bag[Math.floor(R() * bag.length)];
    if (used) used[T.indexOf(e)] = 1;
    if (out) { out.art = e.a; out.where = c.where; out.night = night; out.eve = eve; out.kind = c.kind; }
    var t = e.t;
    return t.replace(/\{(병이|병을|병은|병)\}/g, function (_, k) { return plane ? PLANE_FIX[k] : k; });
  }

  // 오늘 이야기가 일어날지 (대략 열에 여섯 날)
  function chance(seed) { return rng(seed ^ 0x9e3779b9)() < 0.62; }

  // 머문 곳 이름으로 장소 종류를 짐작 (앱의 기록에는 이름만 있음)
  function whereOf(data, name, type, kind) {
    if (type === 'fly') return 'sky';
    if (type === 'offshore' || name === '먼바다') return 'off';
    if (data.orums && data.orums.some(function (o) { return o.name === name; })) return 'orum';
    if (data.islands.some(function (s) { return s.name === name; })) return 'isl';
    if (data.rivers.some(function (r) { return r.name === name || r.points.some(function (p, i) { return p.name === name && i < r.points.length - 1; }); })) return 'riv';
    return 'sea';
  }
  function zoneOf(data, name) {
    var c = data.coast.find(function (x) { return x.name === name; }) || data.islands.find(function (x) { return x.name === name; });
    if (c) return c.zone;
    var r = data.rivers.find(function (x) { return x.name === name || x.points.some(function (p) { return p.name === name; }); });
    return r ? r.zone : 'midland';
  }

  root.DriftTales = { pick: pick, chance: chance, hash: hash, whereOf: whereOf, zoneOf: zoneOf, count: T.length };
})(typeof window !== 'undefined' ? window : this);
