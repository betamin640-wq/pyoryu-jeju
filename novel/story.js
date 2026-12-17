'use strict';
/* 삼성혈의 아이들 — 시나리오 (5장) */
const PAIR = { go: '큰 공주', yang: '둘째 공주', bu: '막내 공주' };
const ME_DESC = {
  go: '사냥에 능한 맏이. 활 솜씨가 좋고 앞장서길 좋아한다.<br>※ 사냥·활쏘기 미니게임이 쉬워집니다',
  yang: '바다를 읽는 침착한 이. 낚시와 물길에 밝다.<br>※ 낚시·폭풍 미니게임이 쉬워집니다',
  bu: '흙을 믿는 신중한 이. 열매와 씨앗을 잘 안다.<br>※ 농사 미니게임이 쉬워집니다',
};
let st = null;
const byMe = m => m[st.me];
const isMe = k => st.me === k;

function bond(k, n) {
  st.aff[k] += n;
  heart(st.ch >= 3 ? `♥ ${CH[k].name}과(와) ${PAIR[k]}의 마음이 가까워졌다` : `🤝 ${CH[k].name}과(와)의 유대가 깊어졌다`);
}
function trust(n, msg) { st.trust += n; if (msg) heart('✦ ' + msg); }
function score(s) { st.mg.push(s); return s; }

// ───────────────────────── 1장 ─────────────────────────
async function ch1() {
  await chapter('제1장', '땅이 열리던 날');
  setBg('hyeol'); await unfade();
  await nar('아득한 옛날, 탐라에는 사람이 없었다. 바람과 파도와 오름만이 있던 섬.');
  await nar('한라산 북쪽 기슭, 새벽안개 속에서 땅이 낮게 울었다.');
  await nar('쿠르릉— 세 군데가 한꺼번에 갈라지더니, 한 사람씩 흙을 털며 일어섰다.');
  cast({ L: 'go', C: 'yang', R: 'bu' }, { L: 'o', C: 'o', R: 'o' });
  await say('고을나', '…으, 땅이 아직 따뜻하군. 여긴 어디지?', { mood: 'o' });
  await say('양을나', '같은 땅에서 나온 모양이야. 이상하게도 낯설지가 않아. 이름이… 양을나.');
  await say('부을나', '부을나. 누가 알려 준 것도 아닌데 알고 있었어.', { mood: 'h' });
  await say('고을나', '고을나다. 내가 제일 먼저 눈을 떴으니 맏이로 하자.', { mood: 'h' });
  await say('양을나', '순서가 뭐 그리 중요하다고. …뭐, 좋아. 맏이 하든가.');
  await nar(byMe({
    go: '맏이라는 말이 입에 붙는 게 싫지 않았다. 고을나는 어깨를 폈다. 이 둘을 이끌어야 한다는 책임이 그 순간 생겼다.',
    yang: '양을나는 두 사람을 번갈아 보았다. 성미 급한 맏이와 말수 적은 막내 사이에서, 자기 몫은 균형을 잡는 일이 될 것 같았다.',
    bu: '부을나는 발밑의 흙을 한 줌 쥐어 보았다. 이 땅이 자신들을 낳았다는 생각이 들었다. 그래서인지 흙이 이상하게 정다웠다.',
  }));
  await nar('그때 세 사람의 배에서 동시에 꼬르륵 소리가 울렸다.');
  cast({ L: 'go', C: 'yang', R: 'bu' }, { L: 'h', C: 'h', R: 'h' });
  await say('부을나', '…일단 먹는 이야기부터 하자.');
  const c = await choose('무엇부터 할까?', [
    { t: '"고기가 먹고 싶다. 사냥을 하자."', s: '고을나의 의견' },
    { t: '"물가부터 찾자. 물이 있으면 먹을 것도 있어."', s: '양을나의 의견' },
    { t: '"열매와 나물이 어디 있는지부터 살피자."', s: '부을나의 의견' },
  ]);
  const lead = ['go', 'yang', 'bu'][c]; bond(lead, 1); st.lead1 = lead;
  if (c === 0) await say('고을나', '말이 통하는군! 따라와, 이 근처에 발자국이 있었어.', { mood: 'h' });
  if (c === 1) await say('양을나', '물길을 따라가면 짐승도 물을 마시러 오지. 사냥도 그쪽이 낫다.', { mood: 'h' });
  if (c === 2) await say('부을나', '먼저 풀숲을 보자. 열매가 있으면 급한 불은 끌 수 있어.', { mood: 'h' });
  await fade(); setBg('forest'); cast({}); await unfade();
  await nar('숲길을 얼마쯤 걷자, 풀숲에서 노루 한 마리가 고개를 들었다.');
  cast({ C: 'go' }, { C: 'a' });
  await say('고을나', '쉿. 움직이지 마. 내가 맡을게.', { mood: 'a' });
  const bonus = isMe('go') || st.lead1 === 'go';
  const r = score(await play('timing', {
    title: '첫 사냥', icon: '🦌', hitIcon: '🍖', btn: '화살 쏘기 [Space]', rounds: 3, zone: bonus ? 0.24 : 0.15, speed: 1.0,
    hint: `표시가 <b style="color:#9be28b">초록 구간</b>에 들어왔을 때 쏘세요.<br>3번 기회 중 2번 이상 맞히면 사냥 성공!${bonus ? '<br><small>(고을나의 활 솜씨 — 구간이 넓습니다)</small>' : ''}`,
  }));
  setBg('night'); cast({ L: 'go', C: 'yang', R: 'bu' });
  if (r >= 0.6) {
    trust(1, '첫 사냥 성공');
    await nar('화살이 노루의 어깨에 꽂혔다. 그날 밤, 세 사람은 처음으로 불을 피우고 고기를 구웠다.');
    await say('고을나', '봐, 내가 뭐랬어. 산은 먹을 걸 내주는 곳이라고.', { mood: 'h' });
  } else {
    await nar('화살은 번번이 빗나갔다. 노루가 숲으로 사라지고, 세 사람은 부을나가 찾아낸 열매로 그날 밤을 버텼다.');
    await say('부을나', '괜찮아. 내일은 더 잘 쏠 거야. …열매도 나쁘지 않잖아?');
  }
  await nar('남은 가죽을 몸에 둘렀다. 훗날 사람들은 이 세 사람이 가죽옷을 입고 고기를 먹으며 살았다고 전했다.');
  await say('양을나', '다른 사람도 있을까? 이 섬에, 우리만 있는 건 아닐 것 같은데.');
  await say('고을나', '있으면 만나겠지. 없으면… 우리가 처음이 되는 거고.');
  await nar('불꽃 너머, 동쪽 밤하늘에서 별 하나가 자줏빛으로 깜박였다. 부을나만 그것을 보았다.');
}

// ───────────────────────── 2장 ─────────────────────────
async function ch2() {
  await chapter('제2장', '바다가 부르는 소리');
  setBg('sea'); cast({}); await unfade();
  await nar('며칠 뒤. 세 사람은 북쪽 바닷가에 닿았다. 짠 바람이 가죽옷 사이로 파고들었다.');
  cast({ L: 'go', C: 'yang', R: 'bu' }, { L: 'o', C: 'h', R: 'o' });
  await say('부을나', '저, 저것 좀 봐. 바위 위에 웅덩이가… 사람 발자국이야. 그런데 너무 커!', { mood: 'o' });
  await say('고을나', '한 칸이 우리 셋이 누워도 남겠는데? 누구 발이야, 이게.', { mood: 'o' });
  await nar('훗날 사람들은 이 섬이 설문대할망이라는 거인 여신이 치마폭에 흙을 날라 만든 곳이라 이야기한다.');
  await nar('흙을 퍼 나르다 치마 터진 구멍으로 흘린 부스러기가 오름이 되었고, 쌓아 올린 흙더미는 한라산이 되었다고 한다.');
  await say('양을나', '…바다도 그분의 것일 테지. 예의부터 차리고 시작하자. 물고기를 잡을 거라면.', { mood: 'n' });
  await say('고을나', '예의는 네가 차려. 난 먹기만 할게.', { mood: 'h' });
  const bonus = isMe('yang');
  const r = score(await play('fish', {
    title: '바다 낚시', bar: bonus ? 104 : 80,
    hint: '마우스(또는 Space)를 <b>꾹 누르면</b> 낚싯줄 칸이 올라가고, 떼면 내려갑니다.<br>물고기 🐟 를 칸 안에 붙들어 오른쪽 게이지를 채우세요.' + (bonus ? '<br><small>(양을나의 물길 감각 — 칸이 큽니다)</small>' : ''),
  }));
  setBg('sea');
  cast({ L: 'go', C: 'yang', R: 'bu' }, { L: 'h', C: 'h', R: 'h' });
  if (r >= 0.9) await nar('낚싯줄 끝에서 은빛이 번쩍였다. 양을나는 팔뚝만 한 물고기를 갯바위 위로 끌어올렸다.');
  else if (r >= 0.5) await nar('한참 실랑이 끝에 중간치 고기 몇 마리를 건졌다. 세 사람이 먹기엔 모자라지 않았다.');
  else await nar('줄이 끊어졌다. 겨우 작은 고기 한 마리와 미역 한 줌이 전부였다.');
  await say('부을나', '이 미역도 먹을 수 있어. 바다는 아낌없이 주는 편이네.');
  if (r >= 0.5) {
    await nar('그런데 그물 안에는 유난히 큰 놈이 한 마리 파닥이고 있었다. 눈이 마주친 것 같았다.');
    const c = await choose('가장 큰 물고기를…', [
      { t: '그물째 들고 가서 모두 배불리 먹는다', s: '고을나와 유대 +1' },
      { t: '바다에 감사하며 놓아 준다', s: '탐라의 신령에 대한 신뢰 +1, 양을나와 유대 +1' },
    ]);
    if (c === 0) { bond('go', 1); await say('고을나', '이렇게 큰 놈은 처음 본다! 오늘은 잔치다!', { mood: 'h' }); }
    else { bond('yang', 1); trust(1, '바다에 예의를 지켰다'); await say('양을나', '다음에 또 만나자. 그땐 네가 먼저 우리를 알아봐 줘.'); await nar('놓아 준 물고기가 물속으로 사라지자, 잔잔하던 수면에 동그란 물결이 번졌다. 마치 인사처럼.'); }
  } else {
    await say('고을나', '다음엔 내가 미끼를 더 좋은 걸로 구해 올게. 풀 죽지 마.');
  }
  await fade(); setBg('shore'); cast({}); await unfade();
  await nar('해 질 녘. 동쪽 해안으로 걸음을 옮기던 양을나가 문득 걸음을 멈췄다.');
  cast({ C: 'yang' }, { C: 'o' });
  await say('양을나', '…저기, 수평선에 뭔가 떠 있어. 배가 아니야. 상자? 저 빛은 뭐지?', { mood: 'o' });
}

// ───────────────────────── 3장 ─────────────────────────
async function ch3() {
  await chapter('제3장', '자줏빛 석함');
  setBg('shore'); cast({}); await unfade();
  await nar('파도가 밀려와 큼직한 석함 하나를 모래밭 위에 내려놓았다. 겉면은 자줏빛으로 빛나고, 금빛 띠가 둘려 있었다.');
  cast({ L: 'go', C: 'yang', R: 'bu' }, { L: 'o', C: 'o', R: 'o' });
  await say('고을나', '이건 사람이 만든 거야. 뚜껑이 꼭 맞물려 있어. 누가, 어디서…', { mood: 'o' });
  await nar('그때였다. 저편 모래언덕 위로, 자줏빛 옷에 갓을 쓴 낯선 사람이 걸어오고 있었다.');
  cast({ L: 'go', C: 'env', R: 'bu' }, { L: 'a', C: 'n', R: 'o' });
  await say('자줏빛 사자', '놀라지 마시오. 나는 동쪽 바다 너머 벽랑국에서 온 사자요.');
  await say('자줏빛 사자', '우리 임금께서 이르시길, 탐라의 북쪽에 신인 셋이 솟아났으나 짝이 없다 하셨소. 그래서 세 공주를 보내시는 것이오.');
  await say('고을나', '우, 우리 짝을…? 잠깐만요, 갑자기 그런 이야기를—', { mood: 's' });
  await say('자줏빛 사자', '함 안에는 오곡의 씨앗과 망아지, 송아지도 들어 있소. 이제 사냥에만 의지하지 말고 땅을 일구어 나라를 여시오.');
  await nar('사자는 말을 마치자 자줏빛 구름을 타고 하늘 높이 올라 사라졌다.');
  await say('양을나', '…방금 우리가 본 거 맞지? 꿈 아니지?', { mood: 'o' });
  await nar('세 사람이 힘을 모아 석함의 뚜껑을 밀었다. 향긋한 곡식 냄새와 함께, 환한 빛이 쏟아졌다.');
  await fade(); cast({ L: 'p1', C: 'p2', R: 'p3' }, { L: 'n', C: 'h', R: 's' }); await unfade();
  await nar('함 안에서 자줏빛 옷을 입은 세 여인이 한 사람씩 일어섰다. 그 곁에는 망아지와 송아지, 그리고 오곡 씨앗 주머니가 놓여 있었다.');
  await say('큰 공주', '긴 항해였습니다. …이곳이 탐라군요. 저는 맏이, 이 씨앗 주머니를 지켜 왔습니다.');
  await say('둘째 공주', '와! 땅이다, 진짜 땅! 이 망아지는 제가 맡았어요. 이름은 아직 없는데, 지어 주실래요?', { mood: 'h' });
  await say('막내 공주', '…저는 막내예요. 바다가 너무 오래 흔들려서… 아직 땅이 흔들리는 것 같아요.', { mood: 's' });
  await nar('세 사람은 낯선 땅에서 잔뜩 지쳐 있었다. 가죽옷 차림의 신인들이 먼저 무언가를 해 주어야 했다.');
  cast({ L: 'go', C: 'yang', R: 'bu' }, { L: 'n', C: 'n', R: 'n' });
  const c = await choose('누가 먼저 다가갈까?', [
    { t: '고을나가 큰 공주에게 불을 피워 주며 말을 건다', s: '고을나 ↔ 큰 공주 +2' },
    { t: '양을나가 둘째 공주와 함께 망아지의 이름을 짓는다', s: '양을나 ↔ 둘째 공주 +2' },
    { t: '부을나가 막내 공주에게 따뜻한 열매즙을 건넨다', s: '부을나 ↔ 막내 공주 +2' },
  ]);
  const k = ['go', 'yang', 'bu'][c]; bond(k, 2); st.first3 = k;
  if (c === 0) { cast({ L: 'go', R: 'p1' }, { L: 'h', R: 'n' }); await say('고을나', '추우시죠? 이쪽으로 앉아요. 불은 제가 제일 잘 피웁니다.', { mood: 'h' }); await say('큰 공주', '…고맙습니다. 믿음직한 분이군요. 씨앗은 불 가까이 두면 안 되니, 저쪽에 놓겠습니다.', { mood: 'h' }); }
  if (c === 1) { cast({ C: 'yang', R: 'p2' }, { C: 'h', R: 'h' }); await say('양을나', '파도 소리를 닮은 이름이 좋겠어요. "물결"은 어때요?', { mood: 'h' }); await say('둘째 공주', '물결! 좋아요, 물결아! …앗, 벌써 제 소매를 씹고 있어요!', { mood: 'h' }); }
  if (c === 2) { cast({ C: 'bu', L: 'p3' }, { C: 'h', L: 's' }); await say('부을나', '이 열매즙은 속을 가라앉혀 줘요. 천천히 마셔요.'); await say('막내 공주', '…따뜻해요. 고맙습니다. 땅이 이렇게 단단하다는 걸 이제 알겠어요.', { mood: 'h' }); }
  cast({ L: 'go', C: 'yang', R: 'bu' }, { L: 'n', C: 'n', R: 'n' });
  await nar('그날 밤, 세 쌍은 모닥불가에 둘러앉았다. 큰 공주가 씨앗 주머니를 풀어 놓았다. 보리, 조, 콩, 기장…');
  await say('큰 공주', '이 씨앗을 다 심으면 올봄에 많이 거둘 수 있을 거예요. 하지만 가뭄이 들면 전부 잃을 수도 있어요.');
  const d = await choose('씨앗을 어떻게 할까?', [
    { t: '전부 심는다', s: '풍작이 가능하지만 위험하다' },
    { t: '절반은 남겨 둔다', s: '수확은 줄지만 흉년에 대비한다' },
  ]);
  st.reserve = d === 1;
  await say(isMe('bu') ? '부을나' : '양을나', d === 0 ? '모험이 필요할 때도 있지. 이 땅은 우리를 낳았잖아, 우릴 버리지 않을 거야.' : '아껴 둔 씨앗이 우리를 살릴 때가 올 거야. 조급해하지 말자.');
}

// ───────────────────────── 4장 ─────────────────────────
async function ch4() {
  await chapter('제4장', '혼인지의 봄');
  setBg('field'); cast({}); await unfade();
  await nar('겨울을 가죽옷과 불로 넘기고 나서, 세 쌍은 한라산 동남쪽 연못가에 이르렀다.');
  await nar('훗날 혼인지라 불리게 될 물가였다. 세 쌍은 그곳에서 몸을 씻고 마음을 가다듬은 뒤, 하늘과 땅 앞에 혼례를 올렸다.');
  cast({ L: 'go', C: 'yang', R: 'bu' }, { L: 'h', C: 'h', R: 'h' });
  await say('고을나', '……떨린다. 사냥보다 더.', { mood: 'o' });
  await say('양을나', '파도는 몇 번이나 맞아 봤는데도 이건 다르네.');
  await say('부을나', '괜찮아. 땅도 보고 계실 테니까.');
  cast({ L: 'go', C: 'yang', R: 'bu' }, { L: 'h', C: 'h', R: 'h' });
  await nar(byMe({
    go: '고을나의 옆에 선 큰 공주가 작게 웃었다. "활을 쏠 때보다 손이 떨리시네요." 고을나는 얼굴이 붉어졌다.',
    yang: '양을나의 옆에 선 둘째 공주가 소매를 잡아당겼다. "물결이가 반지를 물고 갔어요!" 두 사람은 웃음을 참느라 혼례를 거의 망칠 뻔했다.',
    bu: '부을나의 옆에 선 막내 공주가 조용히 말했다. "이 땅이 이제 무섭지 않아요." 부을나는 대답 대신 그 손을 오래 잡았다.',
  }));
  await nar('봄이 왔다. 이제 사냥만으로 살 수는 없었다. 씨를 뿌릴 시간이었다.');
  await fade(); setBg('field'); cast({ L: 'bu', R: 'p3', C: 'p1' }, { L: 'n', R: 'h', C: 'n' }); await unfade();
  await say('큰 공주', '비가 오기 전에 심어야 합니다. 반짝이는 흙을 눌러 씨를 넣으세요. 돌은 피하시고요.');
  const bonus = isMe('bu');
  const all = !st.reserve;
  const r = score(await play('farm', {
    title: '오곡 파종', goal: all ? 10 : 7, life: bonus ? 1.9 : 1.45,
    hint: `반짝이는 흙 ✨ 을 눌러 씨앗을 심으세요. 돌 🪨 을 누르면 감점!<br>목표 ${all ? 10 : 7}개 (${all ? '씨앗을 전부 심는 만큼 목표가 높습니다' : '절반만 심으니 목표가 낮습니다'})${bonus ? '<br><small>(부을나의 눈썰미 — 오래 보입니다)</small>' : ''}`,
  }));
  st.harvest = r;
  cast({ L: 'go', C: 'yang', R: 'bu' }, { L: 'h', C: 'h', R: 'h' });
  if (r >= 0.9) await nar('여름이 지나자 밭은 황금빛 물결이 되었다. 낫질 소리가 며칠이나 이어졌다.');
  else if (r >= 0.55) await nar('비가 적당히 와 주었다. 몇몇 이랑은 비었지만, 곳간은 어느 정도 찼다.');
  else await nar('씨는 듬성듬성 났다. 수확은 겨우 겨울을 날 만큼이었다.');
  await fade(); setBg('night'); cast({ L: 'go', C: 'yang', R: 'bu' }, { L: 'h', C: 'n', R: 'h' }); await unfade();
  await say('큰 공주', '첫 곡식으로 밥을 지었어요. 이 밥을 어떻게 할까요? 이 땅이 처음으로 우리에게 내준 것이니까요.');
  const c = await choose('첫 곡식을…', [
    { t: '한라산과 바다를 향해 먼저 바친다', s: '신령에 대한 신뢰 +1' },
    { t: '모두 둘러앉아 배불리 나누어 먹는다', s: '세 형제와 유대 +1 (전체)' },
    { t: '더 많이 거둘 때를 위해 씨앗으로 남긴다', s: '다음 시련에 대비한다 (비축)' },
  ]);
  if (c === 0) { trust(1, '첫 곡식을 신령께 바쳤다'); await say('양을나', '받으셨는지는 모르겠지만… 바람이 한 번 방향을 바꿨어.', { mood: 'h' }); }
  if (c === 1) { for (const k of ['go', 'yang', 'bu']) st.aff[k] += 1; heart('🍚 함께 먹는 첫 밥 — 모두의 마음이 한층 가까워졌다'); await say('고을나', '이게 사람 사는 거지! 이렇게 먹으니 사냥한 고기보다 낫다!', { mood: 'h' }); }
  if (c === 2) { st.reserve = true; await say('부을나', '지금 먹는 게 아까운 게 아니라, 내년이 아까운 거야.'); }
  await nar('밤하늘에 별이 가득했다. 그리고 멀리 서쪽 바다 위로, 이상하리만치 하얀 구름이 천천히 다가오고 있었다.');
}

// ───────────────────────── 5장 ─────────────────────────
async function ch5() {
  await chapter('제5장', '영등할망의 바람');
  setBg('storm'); cast({}); await unfade();
  await nar('이듬해 이른 봄, 하늘이 낮게 가라앉았다. 소는 울고 말은 발을 굴렀다. 바다에서 먼저 바람이 왔다.');
  cast({ L: 'go', C: 'yang', R: 'bu' }, { L: 'a', C: 'a', R: 'o' });
  await say('양을나', '이 바람은 보통이 아니야. 파도 소리가 달라. 오늘 밤 폭풍이 온다.', { mood: 'a' });
  await say('고을나', '시간이 없어. 우린 셋뿐이야. 어디부터 지킬지 정하자!', { mood: 'a' });
  const c = await choose('폭풍이 오기 전, 무엇을 가장 먼저 지킬까?', [
    { t: '말과 소를 안전한 곳으로 옮긴다', s: '고을나가 앞장선다 (가축 보호)' },
    { t: '배와 바닷가의 그물을 단단히 묶는다', s: '양을나가 앞장선다 (바다 장비 보호)' },
    { t: '밭의 곡식과 곳간의 문을 막는다', s: '부을나가 앞장선다 (곡식 보호)' },
  ]);
  st.guard = ['herd', 'boat', 'grain'][c];
  bond(['go', 'yang', 'bu'][c], 1);
  await fade(); setBg('storm'); cast({}); await unfade();
  await nar('밤이 되자 폭풍이 덮쳤다. 지붕이 흔들리고 바닷물이 마을 바로 앞까지 올라왔다.');
  await nar('한 줄로 선 세 쌍은 줄을 잡고 서로의 이름을 불렀다. 파도에 맞춰 노를 젓듯, 몸을 움직여야 했다.');
  const bonus = isMe('yang');
  const r = score(await play('storm', {
    title: '폭풍을 견디다', count: 8, time: bonus ? 1900 : 1500,
    hint: '화면에 나타나는 <b>방향 키(←↑↓→ 또는 WASD)</b>를 제때 누르세요.<br>아래 버튼을 눌러도 됩니다. 놓칠수록 피해가 커집니다.' + (bonus ? '<br><small>(양을나의 바다 경험 — 여유가 더 있습니다)</small>' : ''),
  }));
  st.storm = r;
  setBg('dawn'); cast({}); await unfade();
  await nar('새벽, 폭풍이 물러갔다. 바다는 거짓말처럼 고요했다.');
  const loss = r >= 0.85 ? 0 : r >= 0.5 ? 1 : 2;
  const gName = { herd: '가축', boat: '배와 그물', grain: '곳간' }[st.guard];
  cast({ L: 'go', C: 'yang', R: 'bu' }, { L: 'h', C: 'n', R: 'h' });
  if (loss === 0) { await nar(`피해는 거의 없었다. 특히 ${gName}은(는) 아무 탈 없이 지켜 냈다.`); trust(1, '폭풍을 무사히 넘겼다'); }
  else if (loss === 1) await nar(`군데군데 지붕이 날아가고 그물이 찢겼다. 그래도 ${gName}만큼은 먼저 지킨 덕에 큰 손실은 피했다.`);
  else {
    if (st.reserve) await nar('곳간 절반이 물에 잠기고 짐승도 한 마리를 잃었다. 하지만 남겨 둔 씨앗 주머니만은 무사했다. 다시 시작할 수 있다.');
    else await nar('곳간이 물에 잠기고 씨앗까지 쓸려 갔다. 모두가 말없이 젖은 땅을 바라보았다.');
  }
  await say('부을나', st.reserve ? '남겨 둔 씨앗이 있어. 다시 하면 돼.' : '…다시 처음부터지만, 처음엔 우리도 아무것도 없었어.', { mood: st.reserve ? 'h' : 's' });
  await nar('그때, 안개 속에서 흰옷의 노파가 천천히 걸어 나왔다. 머리칼은 바람처럼 흩날렸다.');
  cast({ C: 'hal', L: 'go', R: 'bu' }, { C: 'n', L: 'o', R: 'o' });
  await say('영등할망', '해마다 이맘때, 나는 바람을 몰고 이 섬을 지나간단다. 올해는 새로운 얼굴들이 있구나.');
  await say('영등할망', '바람이 지나가고 나면, 바다는 씨를 품고 땅은 싹을 틔우지. 너희는 이 땅에 뿌리를 내릴 셈이냐?');
  const a = await choose('영등할망에게 답한다', [
    { t: '"이 땅이 우릴 낳았으니, 우리가 이 땅을 지키겠습니다."', s: '땅과 신령에 대한 신뢰 +1' },
    { t: '"함께할 사람들이 있기에 이 섬에 남겠습니다."', s: '모두와의 유대 +1' },
    { t: '"아직은 모르겠습니다. 다만 살아 보겠습니다."', s: '솔직함 — 유대와 신뢰 반반' },
  ]);
  if (a === 0) { trust(1, '탐라를 지키겠다 맹세했다'); }
  if (a === 1) { for (const k of ['go', 'yang', 'bu']) st.aff[k] += 1; heart('♥ 서로를 향한 마음이 깊어졌다'); }
  if (a === 2) { st.aff[st.me] += 1; trust(1, '정직한 대답이 마음에 닿았다'); }
  await say('영등할망', a === 2 ? '허허, 솔직하구나. 모르는 채로 사는 게 사람이지. 그러면 되었다.' : '좋은 대답이다. 바다와 땅이 너희 말을 기억할 게다.', { mood: 'h' });
  await say('영등할망', '이제 터를 잡을 때가 되었구나. 활을 쏘아 화살이 닿는 곳에 각자 집을 지어 보려무나.');
  await nar('세 사람은 오름 위에 올라, 각자 활을 들었다. 화살이 꽂히는 자리마다 집터가 되기로 했다.');
  await fade(); setBg('dawn'); cast({ L: 'go', C: 'yang', R: 'bu' }, { L: 'a', C: 'a', R: 'a' }); await unfade();
  const bonus2 = isMe('go');
  const r2 = score(await play('timing', {
    title: '활을 쏘아 터를 정하다', icon: '🎯', hitIcon: '🏹', btn: '화살 쏘기 [Space]', rounds: 3, zone: bonus2 ? 0.16 : 0.11, speed: 1.4,
    hint: '세 사람의 화살이 각자 집터를 정합니다. 표시가 <b style="color:#9be28b">초록 구간</b>에 있을 때 쏘세요.<br>멀리 정확히 꽂힐수록 좋은 땅을 얻습니다.' + (bonus2 ? '<br><small>(고을나의 활 솜씨)</small>' : ''),
  }));
  st.arrow = r2;
  cast({ L: 'go', C: 'yang', R: 'bu' }, { L: 'h', C: 'h', R: 'h' });
  if (r2 >= 0.9) await nar('세 대의 화살이 모두 햇살을 가르며 멀리 날아가 기름진 들판에 나란히 꽂혔다. "여기다!"');
  else if (r2 >= 0.5) await nar('화살은 제각각 날아가 서로 다른 언덕에 꽂혔다. 가깝지도 멀지도 않은, 살 만한 땅이었다.');
  else await nar('화살 몇 대는 바위틈에 처박혔다. 세 쌍은 웃으며 조금 거친 땅에 터를 잡기로 했다. "고쳐 쓰면 되지."');
  await nar('이렇게 정해진 터를 훗날 사람들은 일도리, 이도리, 삼도리라 불렀다고 한다.');
}

// ───────────────────────── 엔딩 ─────────────────────────
async function ending() {
  await fade(); setBg('dawn'); cast({}); $('box').style.visibility = 'hidden';
  const mgSum = st.mg.reduce((a, b) => a + b, 0);
  const others = ['go', 'yang', 'bu'].filter(k => k !== st.me).reduce((a, k) => a + st.aff[k], 0);
  const V = st.aff[st.me] * 1.5 + others * 0.5 + st.trust + mgSum * 0.8;
  let id, title, body;
  const partner = PAIR[st.me], me = CH[st.me].name;
  if (V >= 9) {
    id = 'A'; title = '탐라국의 첫 아침';
    body = `세 쌍이 지은 집에서 연기가 올랐다. 곡식이 자라고 망아지는 말이 되었으며, 송아지는 소가 되어 밭을 갈았다.\n${me}은(는) 해 질 녘이면 ${partner}와 함께 오름에 올라 마을 불빛을 세어 보곤 했다. 처음엔 세 개였던 불빛이 해마다 늘어 갔다.\n\n사람들은 훗날 이 땅의 처음을 이렇게 전한다. 땅에서 솟은 세 사람과, 바다에서 온 세 여인이 탐라를 열었다고.`;
  } else if (V >= 5.5) {
    id = 'B'; title = '작지만 단단한 마을';
    body = `풍요롭다고만은 할 수 없는 날들이었다. 가뭄이 든 해도, 바람이 센 해도 있었다. 그래도 세 쌍은 서로의 곁에서 해마다 씨를 뿌렸다.\n${me}은(는) ${partner}와 나란히 앉아 낡은 화살을 손질하며 말하곤 했다. "처음엔 우리만 있었는데, 이젠 이렇게 이야기가 쌓였네."\n\n작은 마을은 천천히, 그러나 무너지지 않게 자라났다.`;
  } else {
    id = 'C'; title = '바람 앞의 불씨';
    body = `서로 어긋난 날들도 있었다. 수확은 모자랐고 폭풍은 매서웠다. 한때는 이 섬을 떠나야 하나 생각한 날도 있었다.\n그러나 ${me}은(는) ${partner}가 건넨 따뜻한 국 한 그릇 앞에서 생각을 고쳐먹었다. 불씨가 작아도 불은 불이다.\n\n이야기는 아직 끝나지 않았다. 바람은 지나가고, 이 땅은 이미 그들의 것이었으니까.`;
  }
  $('endSub').textContent = `ENDING ${id} · ${me}의 이야기`;
  $('endTitle').textContent = title; $('endBody').textContent = body;
  $('endStat').textContent = `미니게임 성적 ${Math.round(mgSum / st.mg.length * 100)}% · 신령에 대한 신뢰 ${st.trust} · 고을나 ${st.aff.go} / 양을나 ${st.aff.yang} / 부을나 ${st.aff.bu}`;
  try { localStorage.removeItem('tamna_vn'); } catch (e) { }
  await unfade(); $('end').classList.add('show');
}

// ───────────────────────── 진행 / 타이틀 ─────────────────────────
const CHAPS = [ch1, ch2, ch3, ch4, ch5];
function save(i) { try { localStorage.setItem('tamna_vn', JSON.stringify({ i, st })); } catch (e) { } }
async function run(from) {
  $('title').classList.remove('show'); $('end').classList.remove('show');
  for (let i = from; i < CHAPS.length; i++) { st.ch = i + 1; save(i); await CHAPS[i](); }
  await ending();
}
function begin(me) {
  st = { me, aff: { go: 0, yang: 0, bu: 0 }, trust: 0, mg: [], ch: 1 };
  $('fade').classList.add('on'); run(0);
}
const pick = $('pick');
pxReady.then(() => {
  for (const k of ['go', 'yang', 'bu']) {
    const d = document.createElement('div'); d.className = 'pc';
    d.innerHTML = portrait(k, 'h') + `<b class="serif">${CH[k].name}</b><small>${ME_DESC[k]}</small>`;
    d.onclick = () => begin(k); pick.appendChild(d);
  }
});
try {
  const sv = JSON.parse(localStorage.getItem('tamna_vn') || 'null');
  if (sv && sv.st) { $('bCont').style.display = 'inline-block'; $('bCont').textContent = `이어하기 (${CH[sv.st.me].name} · ${sv.i + 1}장부터)`; $('bCont').onclick = () => { st = sv.st; $('fade').classList.add('on'); run(sv.i); }; }
} catch (e) { }
$('bHome').onclick = () => { if (confirm('처음 화면으로 돌아갈까요? (장 시작 지점까지는 자동 저장됩니다)')) location.reload(); };
$('bAgain').onclick = () => location.reload();
$('bAuto').onclick = () => { VN.adv = !VN.adv; $('bAuto').textContent = VN.adv ? '자동 ■' : '자동 ▶'; if (VN.adv && waiter && !typing) waiter(); };
$('bSave').onclick = () => heart('장이 시작될 때마다 자동 저장됩니다');
// 테스트용
VN.test = async function () { await pxReady; VN.auto = true; begin('go'); };
