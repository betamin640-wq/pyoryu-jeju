// 표류 발표 영상 재생기: 문장별 음성이 끝날 때까지 기다리며, 움직임을 번호 순서대로 보여 줘요.
// cue 한 줄 = 한 문장. slide(보일 슬라이드), r(나타날 움직임 번호), cap(자막), a(음성 파일) 또는 dur(음성 없는 구간 초)
const CUES = [
  { id: '1-1', slide: 'cover', r: '1-1', a: 'audio/1-1.mp3', cap: '안녕하세요. 표류입니다.' },
  { id: '1-2', slide: 'cover', r: '1-2', a: 'audio/1-2.mp3', cap: '제주 날씨를 타고 떠다니는 편지예요.' },
  { id: '1-3', slide: 'cover', r: '1-3', a: 'audio/1-3.mp3', cap: '바다 위 병처럼요.' },
  { id: '2-1', slide: 'idea', r: '2-1', a: 'audio/2-1.mp3', cap: '바닷가에서는 유리병에 편지를 담아요.' },
  { id: '2-2', slide: 'idea', r: '2-2', a: 'audio/2-2.mp3', cap: '오름에서는 종이비행기로 날려요.' },
  { id: '2-3', slide: 'idea', r: '2-3', a: 'audio/2-3.mp3', cap: '어디로 갈지는 아무도 몰라요.' },
  { id: '3-1', slide: 'how', r: '3-1', a: 'audio/3-1.mp3', cap: '해안이나 오름에서 편지를 띄워요.' },
  { id: '3-2', slide: 'how', r: '3-2', a: 'audio/3-2.mp3', cap: '실제 날씨를 따라 매시 사십오 분마다 움직여요.' },
  { id: '3-3', slide: 'how', r: '3-3', a: 'audio/3-3.mp3', cap: '병은 삼백 미터, 비행기는 일 킬로미터 안에서 주워요.' },
  // 시연: 해설 음성과 함께 화면 캡처를 구간별로 보여 줘요 (합계 약 36초)
  { id: '4-1a', slide: 'demo', r: '4-1', a: 'audio/4-1a.mp3', dur: 8, img: 'img/shot1.jpg', cap: '먼저 협재 해변에서 편지를 써요. 글을 적고 유리병으로 띄워요.' },
  { id: '4-1b', slide: 'demo', r: '4-1b', a: 'audio/4-1b.mp3', dur: 8, img: 'img/shot2.jpg', cap: '해변에 닿은 병을 주워서 읽어요. 노을 뱃지 선물이 나와요.' },
  { id: '4-2a', slide: 'demo', r: '4-2', a: 'audio/4-2a.mp3', dur: 8, img: 'img/shot3.jpg', cap: '남는 선물은 답장에 붙일 수 있어요. 귤 사탕을 골라요.' },
  { id: '4-2b', slide: 'demo', a: 'audio/4-2b.mp3', dur: 6, img: 'img/shot4.jpg', cap: '답장을 띄우면 그 선물은 내 모음에서 빠져요.' },
  { id: '4-3', slide: 'demo', r: '4-3', a: 'audio/4-3.mp3', dur: 6, img: 'img/shot5.jpg', cap: '표해록에서는 선물 모음과 지나온 길을 볼 수 있어요.' },
  { id: '5-1', slide: 'gifts', r: '5-1', a: 'audio/5-1.mp3', cap: '선물은 모두 여덟 종이에요.' },
  { id: '5-2', slide: 'gifts', r: '5-2', a: 'audio/5-2.mp3', cap: '다 모으면 상을 받아요. 교환권은 시연용이에요.' },
  { id: '5-3', slide: 'gifts', r: '5-3', a: 'audio/5-3.mp3', cap: '남는 선물은 답장에 붙여 보내요. 삼 일에서 오 일이면 다 모아요.' },
  { id: '6-1', slide: 'next', r: '6-1', a: 'audio/6-1.mp3', cap: '지금은 웹과 안드로이드 앱으로 열려 있어요.' },
  { id: '6-2', slide: 'next', r: '6-2', a: 'audio/6-2.mp3', cap: '다음은 실제 교환권과 휴대폰 시험이에요.' },
  { id: '6-3', slide: 'next', r: '6-3', a: 'audio/6-3.mp3', cap: '감사합니다. 병 하나, 띄워 보세요.' }
];
const GAP = 0.1;        // 문장 사이 쉬는 시간(초)
const LEAD = 0.8;       // 첫 문장 전 여유(초)

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const stage = $('#stage'), box = $('#box'), cap = $('#cap'), au = $('#au');
const playBtn = $('#play'), stopBtn = $('#stop'), startBtn = $('#start'), statusEl = $('#status');
let token = 0, playing = false;

// 화면 크기에 맞춰 1920×1080 무대를 줄여 보여 줘요
function fit() {
  const w = innerWidth, h = innerHeight - 64;
  const s = Math.min(w / 1920, h / 1080);
  stage.style.transform = 'scale(' + s + ')';
  box.style.width = 1920 * s + 'px';
  box.style.height = 1080 * s + 'px';
}
addEventListener('resize', fit); fit();

const sleep = (sec, t) => new Promise(res => {
  const id = setTimeout(res, sec * 1000);
  sleep.cancel = () => { clearTimeout(id); res(); };
});

function showSlide(id) {
  cap.classList.toggle('left', id === 'demo');
  $$('.slide').forEach(s => s.classList.toggle('on', s.id === id));
}
function resetMotions() {
  $$('.r, .dimmable').forEach(e => e.classList.remove('on'));
}
function reveal(key) {
  $$('[data-r="' + key + '"]').forEach(e => e.classList.add('on'));
}
function setCap(text) {
  cap.textContent = text;
  cap.classList.toggle('show', !!text);
}
// 소리는 Web Audio로 한 줄기로 이어서 틀어요. <audio>를 문장마다 껐다 켜면 기기가 소리를 다시 여는 동안 앞 단어가 잘려요.
let ctx = null, curSrc = null; const bufs = {};
async function loadAll() {
  ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
  const ready = ctx.resume();
  await Promise.all(CUES.filter(c => c.a).map(async c => {
    if (bufs[c.a]) return;
    const r = await fetch(c.a + '?v=4');
    bufs[c.a] = await ctx.decodeAudioData(await r.arrayBuffer());
  }));
  await ready;
}
function playAudio(src) {
  const b = bufs[src];
  if (!ctx || !b) return playAudioTag(src);
  return new Promise(res => {
    const s = ctx.createBufferSource();
    s.buffer = b; s.connect(ctx.destination);
    curSrc = s; s.onended = res;
    s.start(ctx.currentTime + 0.05);
  });
}
function playAudioTag(src) {
  return new Promise(res => {
    au.onended = res; au.onerror = res;
    au.src = src + '?v=4';
    const p = au.play();
    if (p && p.catch) p.catch(res);   // 재생이 막히면 바로 다음으로
  });
}

async function run() {
  if (playing) return;
  playing = true; const my = ++token;
  startBtn.classList.add('hide');
  stage.classList.remove('idle');
  resetMotions();
  playBtn.disabled = true; stopBtn.disabled = false;
  statusEl.textContent = '재생 중…';
  // 사용자 클릭 안에서 한 번 소리를 열어 둬요
  try { await loadAll(); } catch (e) { console.error('음성 준비 실패', e); }
  showSlide(CUES[0].slide);
  await sleepToken(LEAD, my);
  let cur = '';
  for (let i = 0; i < CUES.length; i++) {
    if (my !== token) return;
    const c = CUES[i];
    if (c.slide !== cur) {
      cur = c.slide; showSlide(c.slide);
      if (i > 0) await sleepToken(0.7, my);
    }
    if (my !== token) return;
    if (c.img) { const im = $('#shot'); im.src = c.img; }
    if (c.r) reveal(c.r);
    setCap(c.cap);
    statusEl.textContent = '재생 중 · ' + c.id;
    const t0 = Date.now();
    if (c.a) await playAudio(c.a); else await sleepToken(c.dur, my);
    if (c.a && c.dur && my === token) { const rest = c.dur - (Date.now() - t0) / 1000; if (rest > 0) await sleepToken(rest, my); }
    if (my !== token) return;
    await sleepToken(GAP, my);
  }
  setCap('');
  statusEl.textContent = '끝났어요 · 다시 보려면 재생 버튼을 눌러요';
  playing = false; playBtn.disabled = false; stopBtn.disabled = true;
}
function sleepToken(sec, my) {
  return new Promise(res => { const id = setTimeout(res, sec * 1000); sleepToken.id = id; sleepToken.res = res; });
}
function stop() {
  token++; playing = false;
  clearTimeout(sleepToken.id); if (sleepToken.res) sleepToken.res();
  try { if (curSrc) { curSrc.onended = null; curSrc.stop(); } } catch (e) {}
  au.pause(); au.onended = null;
  setCap('');
  stage.classList.add('idle');
  showSlide('cover');
  startBtn.classList.remove('hide');
  playBtn.disabled = false; stopBtn.disabled = true;
  statusEl.textContent = '멈췄어요 · 처음부터 다시 재생할 수 있어요';
}
playBtn.addEventListener('click', run);
startBtn.addEventListener('click', run);
stopBtn.addEventListener('click', stop);
