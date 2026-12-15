/**
 * 가상 응답 50건 생성기 (시연·결과 화면 확인용)
 *
 * - 이 폼(스크립트가 연결된 폼)을 "[테스트·가상 응답]" 복사본으로 만든 뒤, 복사본에만 응답 50건을 제출합니다.
 * - 원본 폼에는 응답이 들어가지 않습니다. 진짜 조사 결과와 섞이지 않도록 복사본은 시연이 끝나면 지우세요.
 * - 문항 구성(12문항, 객관식 보기 순서)은 docs/설문지_v2_날씨기록.json 과 같아야 합니다.
 * - 같은 값이 다시 나오도록 난수 시드를 고정했습니다(SEED). 실행할 때마다 복사본이 새로 하나씩 만들어집니다.
 */
const SEED = 20260101;
const TEST_PREFIX = "[테스트·가상 응답] ";
// 문항별 보기 개수(검증용): Q1~Q11. Q12는 주관식.
const CHOICE_COUNTS = [6, 6, 6, 3, 5, 3, 8, 5, 6, 6, 5];

// 보기 번호(0부터)는 엑셀의 "보기·행" 순서와 같습니다.
// q7 날씨로 겪은 일: 0못감 1예보다름 2지역차이 3항공배편 4일출놓침 5옷준비 6겪은적없음 7기타
// q8 확인 방법: 0기상청 1포털앱 2해외앱 3현지인 4확인안함
// q9 아쉬운 점: 0동네단위 1예보변경 2일정연결 3외국어 4시간대별 5없음
// q10 기록 방법: 0사진 1SNS 2메모앱 3수첩 4지출 5기록안함
// q11 기록 아쉬움: 0정리귀찮 1날씨장소기억 2사진위치 3앱흩어짐 4기록안하고싶음
const ARCHETYPES = [
  { id: "kr-couple20", n: 8, country: 0, age: [1, 8, 2, 0, 0, 0], comp: 1, visit: [3, 4, 2], trans: [7, 2, 1, 0, 0], wchg: [4, 5, 1],
    q7: [0.6, 0.5, 0.3, 0.1, 0.4, 0.2, 0, 0.05], q8: [0.25, 0.85, 0.05, 0.1, 0], q9: [0.6, 0.5, 0.5, 0, 0.4, 0], q9none: 0.1,
    q10: [0.95, 0.85, 0.5, 0.05, 0.2, 0], q10none: 0.03, q11: [3, 3, 3, 2, 0.3],
    texts: [
      "성산일출봉 가는 날 갑자기 비가 와서 예약해 둔 카페와 일정이 다 꼬였어요. 실내 대안을 바로 알려 주는 게 있으면 좋겠어요.",
      "애월 해안도로에서 바람이 너무 세서 사진을 제대로 못 찍었어요. 바람 세기까지 시간대별로 알고 싶었어요.",
      "렌터카 반납 시간이 정해져 있는데 안개 때문에 1100도로가 통제돼서 돌아가느라 점심을 놓쳤습니다.",
      "날씨 앱에서는 흐림이었는데 우도에 도착하니 맑았다가 오후에 소나기가 왔어요. 동네별 예보가 더 정확하면 좋겠어요.",
      "여행 기록을 남기고 싶은데 사진만 쌓이고 어디서 찍었는지, 날씨가 어땠는지는 나중에 기억이 안 나요.",
      "맛집 웨이팅이 너무 길어서 1시간을 길에 서 있었어요. 비 오는 날은 더 힘들었어요.",
      "바다 색이 날씨에 따라 완전히 달라서 갈 때마다 아쉬웠어요. 날씨 좋은 시간대를 알려 주면 좋겠어요.",
      ""] },
  { id: "kr-family", n: 7, country: 0, age: [0, 1, 5, 5, 1, 0], comp: 3, visit: [2, 4, 3], trans: [8, 2, 1, 0, 0], wchg: [3, 5, 2],
    q7: [0.7, 0.6, 0.4, 0.2, 0.1, 0.5, 0, 0.05], q8: [0.3, 0.8, 0, 0.2, 0], q9: [0.5, 0.6, 0.6, 0, 0.5, 0], q9none: 0.05,
    q10: [0.9, 0.4, 0.3, 0.05, 0.3, 0], q10none: 0.05, q11: [4, 2, 2, 2, 0.5],
    texts: [
      "아이 데리고 갔는데 갑자기 비가 와서 실내 갈 곳을 급하게 검색하느라 힘들었습니다. 아이 동반 가능한 실내 장소가 날씨와 함께 나오면 좋겠어요.",
      "유모차를 끌고 다니는데 바람이 강한 날은 해변이 위험해서 일정을 통째로 바꿨어요.",
      "초등학생 아이와 우도 배를 타려는데 강풍으로 결항됐어요. 결항 가능성을 미리 알 수 있으면 좋겠어요.",
      "비 소식이 자주 바뀌어서 아이 옷을 어떻게 챙길지 매번 고민했어요.",
      "아이가 어려서 이동 시간이 길면 힘들어하는데, 날씨 때문에 동선이 바뀌면 시간 계산이 어려웠습니다.",
      "가족 사진을 많이 찍었는데 나중에 날짜별로 정리하는 게 너무 번거로워요.",
      "한라산 근처는 날씨가 하루에도 몇 번씩 바뀌어서 옷차림 정하기가 정말 어려웠어요.",
      "숙소 체크인 시간 전에 비가 와서 짐을 들고 아이를 데리고 기다려야 했어요."] },
  { id: "kr-solo", n: 7, country: 0, age: [0, 5, 4, 1, 0.5, 0], comp: 0, visit: [3, 4, 3], trans: [2, 1, 5, 0, 0.5], wchg: [2, 4, 3],
    q7: [0.4, 0.4, 0.3, 0.2, 0.3, 0.1, 0, 0.1], q8: [0.3, 0.9, 0.1, 0.2, 0], q9: [0.4, 0.4, 0.3, 0, 0.5, 0], q9none: 0.1,
    q10: [0.9, 0.6, 0.7, 0.3, 0.3, 0], q10none: 0.03, q11: [3, 3, 4, 2, 0.3],
    texts: [
      "혼자 올레길을 걷는데 갑자기 비가 쏟아져서 쉴 곳이 근처에 없었어요. 걷는 중에 근처 대피 장소를 알려 주면 좋겠어요.",
      "버스 배차 간격이 길어서 비를 맞으며 한참 기다렸어요. 도착 시간과 날씨를 같이 보고 싶어요.",
      "혼자 여행이라 일정이 자유로운 만큼 날씨 정보를 직접 비교해야 해서 번거로웠습니다.",
      "오름 정상에서 구름 때문에 아무것도 못 보고 내려왔어요. 시야 정보가 있으면 좋겠어요.",
      "여행 일기를 쓰는데 그날 날씨와 장소를 자동으로 남겨 주면 정말 편할 것 같아요.",
      "새벽에 일출 보러 갔는데 구름이 껴서 허탕을 쳤어요. 일출 가능성 같은 정보가 있으면 좋겠어요.",
      "게스트하우스에서 만난 사람들이 말해 준 날씨가 앱보다 더 잘 맞았어요.",
      "혼자 식사할 곳 찾는 것도 어려운데 비 오는 날은 선택지가 더 줄어들었어요."] },
  { id: "kr-friends", n: 5, country: 0, age: [0, 5, 3, 1, 0, 0], comp: 2, visit: [3, 4, 2], trans: [7, 1.5, 1.5, 0, 0], wchg: [3, 4, 2],
    q7: [0.6, 0.5, 0.3, 0.1, 0.3, 0.2, 0, 0.1], q8: [0.2, 0.85, 0.1, 0.1, 0], q9: [0.5, 0.5, 0.4, 0, 0.4, 0], q9none: 0.1,
    q10: [0.95, 0.8, 0.5, 0.05, 0.3, 0], q10none: 0.03, q11: [3, 2, 3, 3, 0.3],
    texts: [
      "친구들이랑 협재 해변에 가려고 했는데 바람이 너무 강해서 포기하고 카페만 돌았어요.",
      "일정이 빡빡해서 날씨 때문에 하나를 빼면 다른 일정도 줄줄이 꼬였어요.",
      "서로 다른 날씨 앱을 봐서 의견이 갈렸어요. 하나의 믿을 만한 정보가 있으면 좋겠어요.",
      "사진을 많이 찍는데 다 같이 공유하고 정리하기가 번거로워요.",
      "소나기가 갑자기 와서 렌터카 있는 곳까지 한참 뛰었어요."] },
  { id: "kr-parents", n: 4, country: 0, age: [0, 0, 1, 3, 4, 2], comp: 4, visit: [1, 3, 5], trans: [4, 3, 2, 2, 0], wchg: [3, 4, 2],
    q7: [0.6, 0.4, 0.3, 0.2, 0.1, 0.4, 0, 0.05], q8: [0.4, 0.6, 0, 0.3, 0.05], q9: [0.4, 0.5, 0.4, 0, 0.5, 0], q9none: 0.2,
    q10: [0.7, 0.4, 0.15, 0.15, 0.1, 0], q10none: 0.15, q11: [3, 2, 2, 1, 1],
    texts: [
      "부모님이 오래 걷는 걸 힘들어하셔서 비 오는 날 이동이 부담이었어요. 실내 코스를 미리 추천받고 싶었습니다.",
      "어머니가 추위를 많이 타시는데 바람 때문에 체감온도가 많이 낮았어요. 체감온도 안내가 있으면 좋겠어요.",
      "날씨 앱 글씨가 작아서 부모님이 직접 확인하기 어려워하셨어요.",
      "한라산 날씨가 변덕스러워서 올라가기 전에 걱정이 많았습니다."] },
  { id: "jp", n: 4, country: 1, age: [0, 3, 4, 2, 1, 0], comp: [1, 3, 3, 1, 1, 0], visit: [5, 3, 2], trans: [3, 3, 3, 1, 0], wchg: [2, 4, 3],
    q7: [0.5, 0.4, 0.3, 0.2, 0.2, 0.2, 0, 0.05], q8: [0.05, 0.3, 0.6, 0.2, 0], q9: [0.4, 0.4, 0.4, 0.7, 0.4, 0], q9none: 0.05,
    q10: [0.95, 0.7, 0.4, 0.1, 0.2, 0], q10none: 0.03, q11: [3, 3, 3, 2, 0.3],
    texts: [
      "急な雨で予定していた観光地に行けず、代わりの場所を探すのが大変でした。日本語で天気と代替案がわかるとうれしいです。",
      "風が強くて海沿いの散歩を諦めました。時間ごとの風速が知りたかったです。",
      "天気予報が韓国語中心で、レンタカーで山の方に行く前に霧の情報がわかりませんでした。",
      "旅行の記録を残したいですが、写真と天気をまとめて保存できるアプリがあれば使いたいです。"] },
  { id: "cn", n: 5, country: 2, age: [0, 5, 4, 2, 0, 0], comp: [1, 3, 3, 1, 1, 0], visit: [6, 3, 1], trans: [4, 3, 2, 2, 0], wchg: [3, 4, 2],
    q7: [0.55, 0.45, 0.35, 0.15, 0.3, 0.25, 0, 0.05], q8: [0.05, 0.25, 0.7, 0.3, 0.05], q9: [0.4, 0.4, 0.5, 0.8, 0.4, 0], q9none: 0.03,
    q10: [0.95, 0.85, 0.4, 0.05, 0.3, 0], q10none: 0.03, q11: [2, 3, 4, 3, 0.2],
    texts: [
      "下雨天不知道有什麼室內景點可以去，查資料花了很多時間。希望有中文的天氣與替代行程建議。",
      "租車自駕時突然起大霧，很擔心安全。希望能事先知道各地區的天氣差異。",
      "想記錄旅行，但照片和天氣、地點都分散在不同的 App 裡，整理很麻煩。",
      "Weather forecast in English or Chinese for each town would help a lot.",
      "風太大，原本想去的海邊沒辦法久待，希望能看到每小時的風速預報。"] },
  { id: "sea", n: 3, country: 3, age: [0, 4, 4, 1, 0, 0], comp: [2, 2, 3, 1, 1, 0], visit: [7, 2, 1], trans: [3, 3, 3, 2, 0], wchg: [3, 4, 2],
    q7: [0.55, 0.4, 0.4, 0.1, 0.25, 0.5, 0, 0.05], q8: [0, 0.3, 0.7, 0.4, 0.05], q9: [0.4, 0.4, 0.4, 0.8, 0.4, 0], q9none: 0.03,
    q10: [0.95, 0.8, 0.4, 0.05, 0.2, 0], q10none: 0.03, q11: [2, 3, 3, 3, 0.2],
    texts: [
      "It rained suddenly while we were at Seongsan Ilchulbong and I had no idea where the nearest indoor place was.",
      "Most weather apps I used were only in Korean, so I relied on my hotel staff to tell me the forecast.",
      "I want to keep a travel log with photos, places and weather in one place."] },
  { id: "west", n: 4, country: 4, age: [0, 3, 4, 2, 1, 0.5], comp: [3, 2, 2, 1, 1, 0], visit: [8, 1.5, 0.5], trans: [4, 2, 2, 1, 0], wchg: [3, 4, 2],
    q7: [0.5, 0.5, 0.5, 0.2, 0.3, 0.3, 0, 0.05], q8: [0.05, 0.2, 0.9, 0.3, 0.1], q9: [0.5, 0.4, 0.4, 0.9, 0.5, 0], q9none: 0.03,
    q10: [0.95, 0.7, 0.5, 0.2, 0.2, 0], q10none: 0.05, q11: [3, 3, 3, 2, 0.3],
    texts: [
      "The forecast on my phone said sunny, but Hallasan was completely covered in fog. A weather map by area would be really useful.",
      "I did not know how different the weather is between the north and south of the island. We drove an hour just to find rain.",
      "Everything was in Korean when I checked local weather sites. An English app with hourly updates would be great.",
      "Our ferry to Udo was cancelled because of strong wind, and I could not find the information in English until the last minute.",
      "I take lots of photos but I can never remember the exact place and weather afterwards."] },
  { id: "kr-group", n: 3, country: 0, age: [0, 1, 2, 3, 4, 2], comp: 5, visit: [3, 3, 3], trans: [0, 0, 0, 9, 1], wchg: [3, 4, 2],
    q7: [0.5, 0.3, 0.2, 0.1, 0.1, 0.3, 0, 0.1], q8: [0.3, 0.5, 0, 0.3, 0.3], q9: [0.3, 0.4, 0.3, 0, 0.3, 0], q9none: 0.3,
    q10: [0.8, 0.4, 0.2, 0.1, 0.1, 0], q10none: 0.1, q11: [3, 2, 2, 1, 2],
    texts: [
      "단체 일정이라 날씨가 나빠도 변경이 어려웠어요. 가이드가 날씨를 미리 알려 주면 대비가 쉬울 것 같아요.",
      "버스에서 내려 걷는 구간에 비가 와서 우산 없는 분들이 많았어요.",
      "단체 사진을 찍었는데 날씨가 흐려서 아쉬웠어요."] }
];

// 폼에 연결된 스크립트(⋮ → Apps Script)로 열었다면 비워 두세요. 별도 프로젝트에서 쓸 때만 원본 폼 ID를 적습니다.
const SOURCE_FORM_ID = "";

function submitFakeResponses() {
  const src = SOURCE_FORM_ID ? FormApp.openById(SOURCE_FORM_ID) : FormApp.getActiveForm();
  trashEmptyTestCopies_(TEST_PREFIX + src.getTitle());   // 이전 실행에서 남은 "응답 0건" 복사본 정리(휴지통, 복구 가능)
  const copyFile = DriveApp.getFileById(src.getId()).makeCopy(TEST_PREFIX + src.getTitle());
  const form = FormApp.openById(copyFile.getId());
  try {
    form.setTitle(TEST_PREFIX + src.getTitle());
    if (typeof form.setPublished === "function") form.setPublished(true);   // 복사본은 게시 안 된 상태로 만들어진다
    form.setAcceptingResponses(true);
    fillFakeResponses_(form);
  } catch (e) {
    if (form.getResponses().length === 0) copyFile.setTrashed(true);        // 실패했고 응답이 없으면 복사본 정리
    throw e;
  }
}

function trashEmptyTestCopies_(name) {
  const it = DriveApp.getFilesByName(name);
  while (it.hasNext()) {
    const f = it.next();
    if (f.getMimeType() !== MimeType.GOOGLE_FORMS || f.isTrashed()) continue;
    if (FormApp.openById(f.getId()).getResponses().length === 0) f.setTrashed(true);
  }
}

function fillFakeResponses_(form) {

  const items = form.getItems();
  if (items.length !== 12) throw new Error("문항이 12개가 아닙니다: " + items.length);
  const choices = [];   // 문항별 보기 문자열
  items.forEach(function (it, i) {
    if (i < 11) {
      const t = it.getType();
      const list = t === FormApp.ItemType.CHECKBOX ? it.asCheckboxItem().getChoices() : it.asMultipleChoiceItem().getChoices();
      if (list.length !== CHOICE_COUNTS[i]) throw new Error("Q" + (i + 1) + " 보기 수가 다릅니다: " + list.length);
      choices.push(list.map(function (c) { return c.getValue(); }));
    } else if (it.getType() !== FormApp.ItemType.PARAGRAPH_TEXT) {
      throw new Error("Q12는 장문형이어야 합니다.");
    }
  });

  const rand = makeRng_(SEED);
  const personas = [];
  ARCHETYPES.forEach(function (a) {
    const pool = shuffle_(a.texts.slice(), rand);
    for (let k = 0; k < a.n; k++) personas.push(makePersona_(a, pool[k % pool.length], rand));
  });
  shuffle_(personas, rand);

  const summary = {};
  personas.forEach(function (p, idx) {
    let resp = form.createResponse();
    items.forEach(function (it, i) {
      if (i === 11) { if (p.text) resp = resp.withItemResponse(it.asParagraphTextItem().createResponse(p.text)); return; }
      const picked = p.answers[i].map(function (n) { return choices[i][n]; });
      if (it.getType() === FormApp.ItemType.CHECKBOX) resp = resp.withItemResponse(it.asCheckboxItem().createResponse(picked));
      else resp = resp.withItemResponse(it.asMultipleChoiceItem().createResponse(picked[0]));
    });
    resp.submit();
    summary[p.type] = (summary[p.type] || 0) + 1;
    if ((idx + 1) % 10 === 0) Logger.log((idx + 1) + "건 제출");
  });

  Logger.log("완료: 응답 " + personas.length + "건 → 테스트 복사본");
  Logger.log("유형별: " + JSON.stringify(summary));
  Logger.log("복사본 편집: " + form.getEditUrl());
  Logger.log("복사본 응답 보기: " + form.getSummaryUrl());
  Logger.log("현재 응답 수: " + form.getResponses().length);
}

function makePersona_(a, text, rand) {
  const country = Array.isArray(a.country) ? pick_(a.country, rand) : a.country;
  const comp = Array.isArray(a.comp) ? pick_(a.comp, rand) : a.comp;
  const wchg = pick_(a.wchg, rand);
  let q7;
  if (wchg === 2) q7 = rand() < 0.7 ? [6] : [[1, 4, 5][Math.floor(rand() * 3)]];
  else q7 = multi_(a.q7, 6, 0, rand);
  const q10 = multi_(a.q10, 5, a.q10none || 0, rand);
  const q11 = q10[0] === 5 && q10.length === 1 && rand() < 0.8 ? 4 : pick_(a.q11, rand);
  return {
    type: a.id,
    text: text,
    answers: [
      [country], [pick_(a.age, rand)], [comp], [pick_(a.visit, rand)], [pick_(a.trans, rand)], [wchg],
      q7, multi_(a.q8, 4, 0, rand), multi_(a.q9, 5, a.q9none || 0, rand), q10, [q11]
    ]
  };
}

// 가중치 배열에서 하나의 번호를 뽑는다.
function pick_(weights, rand) {
  let sum = 0; weights.forEach(function (w) { sum += w; });
  let r = rand() * sum;
  for (let i = 0; i < weights.length; i++) { r -= weights[i]; if (r < 0) return i; }
  return weights.length - 1;
}

// 항목마다 확률 p로 선택. 아무것도 안 뽑히면 하나를 고른다. noneIdx("해당 없음")는 단독으로만 선택된다.
function multi_(probs, noneIdx, noneP, rand) {
  if (rand() < noneP) return [noneIdx];
  const out = [];
  probs.forEach(function (p, i) { if (i !== noneIdx && rand() < p) out.push(i); });
  if (!out.length) out.push(pick_(probs.map(function (p, i) { return i === noneIdx ? 0 : p + 0.01; }), rand));
  return out;
}

function makeRng_(seed) {   // mulberry32: 같은 시드면 같은 결과
  let a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle_(arr, rand) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    const t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}
