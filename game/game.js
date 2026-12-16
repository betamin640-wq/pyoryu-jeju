'use strict';
/* 탐라 표류기 — 표류와 고양부 신화를 바탕으로 한 생존 게임 (단일 캔버스, 외부 라이브러리 없음) */
(() => {
  // ───────────────────────── 상수 · 유틸 ─────────────────────────
  const W = 3200, H = 2400, CX = 1600, CY = 1200, RX = 1450, RY = 1020;
  const CELL = 8, GW = W / CELL, GH = H / CELL, G = 96;
  const DAY_LEN = 180, WIN_DAY = 10;
  const T = { SEA: 0, SHAL: 1, LAKE: 2, SAND: 3, GRASS: 4, FOREST: 5, MEADOW: 6, ROCK: 7, PEAK: 8 };
  const $ = id => document.getElementById(id);
  const cv = $('c'), ctx = cv.getContext('2d');
  const dark = document.createElement('canvas'), dx = dark.getContext('2d');
  const mini = $('mini'), mctx = mini.getContext('2d');
  let VW = 0, VH = 0, DPR = 1;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
  const hyp = Math.hypot;
  function resize() {
    DPR = Math.min(2, window.devicePixelRatio || 1);
    VW = innerWidth; VH = innerHeight;
    cv.width = VW * DPR; cv.height = VH * DPR;
    cv.style.width = VW + 'px'; cv.style.height = VH + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    dark.width = VW; dark.height = VH;
  }
  addEventListener('resize', resize); resize();

  // 값 잡음 (세계 모양용)
  let SEED = 1;
  function hash(x, y, s) {
    let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 1442695041) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }
  function vnoise(x, y, s) {
    const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    const a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  const fbm = (x, y, s) => vnoise(x, y, s) * 0.6 + vnoise(x * 2, y * 2, s + 7) * 0.3 + vnoise(x * 4, y * 4, s + 13) * 0.1;

  // ───────────────────────── 데이터 ─────────────────────────
  // food: [배고픔, 체력, 정신]
  const ITEMS = {
    log: { n: '통나무', e: '🪵' }, twig: { n: '나뭇가지', e: '🥢' }, grass: { n: '풀', e: '🌿' }, stone: { n: '현무암', e: '🪨' },
    berry: { n: '산딸기', e: '🍓', food: [8, 0, 0] }, mand: { n: '귤', e: '🍊', food: [14, 1, 3] },
    fern: { n: '고사리', e: '🌱', food: [6, 0, 0] }, abal: { n: '전복', e: '🐚', food: [16, 0, 0] },
    meat: { n: '노루 고기', e: '🥩', food: [14, 0, -4] }, cmeat: { n: '구운 고기', e: '🍖', food: [40, 3, 0] },
    cabal: { n: '전복구이', e: '🍢', food: [32, 6, 2] }, cfern: { n: '고사리나물', e: '🥗', food: [14, 2, 2] },
    grain: { n: '오곡', e: '🌾', food: [10, 0, 0] }, rice: { n: '오곡밥', e: '🍚', food: [50, 10, 8] },
    seed: { n: '오곡 씨앗', e: '🫘' }, milk: { n: '우유', e: '🥛', food: [18, 2, 5] },
    rball: { n: '젖은 주먹밥', e: '🍙', food: [25, 0, -2] },
    axe: { n: '돌도끼', e: '🪓', tool: 25 }, pick: { n: '돌곡괭이', e: '⛏️', tool: 20 },
    spear: { n: '돌창', e: '🔱', tool: 22 }, torch: { n: '횃불', e: '🔦', tool: 150 },
  };
  const RECIPES = [
    { cat: '도구', id: 'axe', give: 'axe', need: { twig: 2, stone: 2 }, d: '나무를 빠르게 벤다' },
    { cat: '도구', id: 'pick', give: 'pick', need: { twig: 2, stone: 3 }, d: '큰 바위를 깬다' },
    { cat: '도구', id: 'spear', give: 'spear', need: { twig: 2, stone: 1, grass: 1 }, d: '사냥 · 도채비불 퇴치' },
    { cat: '도구', id: 'torch', give: 'torch', need: { twig: 2, grass: 2 }, d: '[T] 어둠을 밝히고 도채비불을 쫓는다' },
    { cat: '건축', id: 'campfire', build: 'campfire', e: '🔥', n: '화톳불', need: { log: 2, stone: 3 }, d: '불·요리·정신 회복. 땔감을 넣어 유지' },
    { cat: '건축', id: 'hut', build: 'hut', e: '🛖', n: '초가움막', need: { log: 4, grass: 6 }, d: '저녁에 잠들면 체력·정신 회복 (3번)' },
    { cat: '건축', id: 'wall', build: 'wall', e: '🧱', n: '돌담', need: { stone: 2 }, d: '제주 돌담 — 도채비불도 막는다' },
    { cat: '건축', id: 'plot', build: 'plot', e: '🟫', n: '밭', need: { stone: 2, grass: 3 }, d: '오곡 씨앗을 심는다' },
    { cat: '요리 (불 곁에서)', id: 'cmeat', give: 'cmeat', fire: 1, need: { meat: 1 }, d: '' },
    { cat: '요리 (불 곁에서)', id: 'cabal', give: 'cabal', fire: 1, need: { abal: 1 }, d: '' },
    { cat: '요리 (불 곁에서)', id: 'cfern', give: 'cfern', fire: 1, need: { fern: 2 }, d: '' },
    { cat: '요리 (불 곁에서)', id: 'rice', give: 'rice', fire: 1, need: { grain: 2 }, d: '' },
  ];
  const GODS = [
    { k: 'go', n: '고을나', want: ['meat', 'cmeat'], ask: '산과 들에서 얻은 고기',
      ok: '고을나가 고기를 받으며 고개를 끄덕인다. "사냥은 산을 아는 이의 몫이다."' },
    { k: 'yang', n: '양을나', want: ['abal', 'cabal'], ask: '바다에서 건진 전복',
      ok: '양을나가 전복을 받는다. "바다는 주는 만큼 거두어 가지."' },
    { k: 'bu', n: '부을나', want: ['mand', 'berry', 'fern', 'cfern'], ask: '땅에서 난 열매나 나물',
      ok: '부을나가 땅의 것을 받는다. "땅은 정성을 알아본다."' },
  ];

  // 오브젝트 종류: 충돌 반경, 그리기
  const OB = {
    tree: { solid: 10 }, palm: { solid: 8 }, mand: { solid: 9 }, rock: { solid: 16 }, wall: { solid: 13 },
    hut: { solid: 18 }, wreck: { solid: 14 }, box: { solid: 14 }, campfire: { solid: 8 },
    berry: {}, grass: {}, twig: {}, pebble: {}, fern: {}, abal: {}, plot: {}, altar: {},
  };

  // ───────────────────────── 상태 ─────────────────────────
  let typeGrid, dGrid, tcv, mbase, objs, grid, mobs, cnt, order, durs, S, p, cam = { x: 0, y: 0 };
  let invDirty = true, running = false, paused = false, lastT = 0, started = false;
  const keys = {};
  let clickTarget = null;
  let LOC = {}; // 주요 위치

  const typeAt = (x, y) => {
    const gx = x / CELL | 0, gy = y / CELL | 0;
    return (x < 0 || y < 0 || gx >= GW || gy >= GH) ? T.SEA : typeGrid[gy * GW + gx];
  };
  const isLand = ty => ty >= T.SAND;
  const dist = (x, y) => hyp((x - CX) / RX, (y - CY) / RY) + (fbm(x / 420, y / 420, SEED) - 0.5) * 0.28;

  // ───────────────────────── 세계 만들기 ─────────────────────────
  function genType(x, y, d) {
    if (hyp(x - CX, (y - CY) * 1.5) < 44) return T.LAKE; // 백록담
    if (d > 1.0) return T.SEA;
    if (d > 0.945) return T.SHAL;
    if (d > 0.885) return T.SAND;
    if (d < 0.13) return T.PEAK;
    if (d < 0.3) return T.ROCK;
    if (fbm(x / 240, y / 240, SEED + 5) > 0.56) return T.FOREST;
    if (d > 0.45 && fbm(x / 300, y / 300, SEED + 9) > 0.6) return T.MEADOW;
    return T.GRASS;
  }

  function buildTerrain() {
    typeGrid = new Uint8Array(GW * GH);
    dGrid = new Float32Array(GW * GH);
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
      const x = gx * CELL + CELL / 2, y = gy * CELL + CELL / 2, d = dist(x, y);
      dGrid[gy * GW + gx] = d;
      typeGrid[gy * GW + gx] = genType(x, y, d);
    }
    tcv = document.createElement('canvas'); tcv.width = W; tcv.height = H;
    const g = tcv.getContext('2d');
    for (let gy = 0; gy < GH; gy++) for (let gx = 0; gx < GW; gx++) {
      const i = gy * GW + gx, ty = typeGrid[i], d = dGrid[i];
      const n = (vnoise(gx * 0.33, gy * 0.33, SEED + 21) - 0.5) * 20 + (hash(gx, gy, SEED) - 0.5) * 7;
      let r, gg, b;
      switch (ty) {
        case T.SEA: { const k = clamp((d - 1.0) / 0.35, 0, 1); r = 52 - 34 * k; gg = 120 - 70 * k; b = 160 - 62 * k; break; }
        case T.SHAL: r = 96; gg = 170; b = 184; break;
        case T.LAKE: r = 74; gg = 148; b = 176; break;
        case T.SAND: r = 222; gg = 204; b = 150; break;
        case T.GRASS: r = 126; gg = 168; b = 88; break;
        case T.FOREST: r = 86; gg = 130; b = 70; break;
        case T.MEADOW: r = 148; gg = 178; b = 90; break;
        case T.ROCK: r = 112; gg = 106; b = 98; break;
        default: r = 178; gg = 178; b = 176;
      }
      g.fillStyle = `rgb(${r + n | 0},${gg + n | 0},${b + n | 0})`;
      g.fillRect(gx * CELL, gy * CELL, CELL, CELL);
      if (ty === T.MEADOW && hash(gx, gy, SEED + 2) > 0.78) { g.fillStyle = '#f2d84a'; g.fillRect(gx * CELL + 2, gy * CELL + 3, 3, 3); }
      if (ty === T.FOREST && hash(gx, gy, SEED + 3) > 0.85) { g.fillStyle = 'rgba(30,60,30,.45)'; g.fillRect(gx * CELL + 1, gy * CELL + 1, 4, 3); }
      if (ty === T.ROCK && hash(gx, gy, SEED + 4) > 0.82) { g.fillStyle = 'rgba(40,36,34,.5)'; g.fillRect(gx * CELL + 2, gy * CELL + 2, 3, 3); }
      // 파도 거품선: 모래와 맞닿은 얕은 물
      if (ty === T.SHAL && gx > 0 && typeGrid[i - 1] === T.SAND || ty === T.SHAL && gy > 0 && typeGrid[i - GW] === T.SAND) {
        g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(gx * CELL, gy * CELL, CELL, 3);
      }
    }
    // 오름 (작은 화산 언덕)
    LOC.oreums = [];
    for (let k = 0, t = 0; k < 11 && t < 400; t++) {
      const x = rnd(300, W - 300), y = rnd(300, H - 300);
      const ty = typeAt(x, y);
      if (ty !== T.GRASS && ty !== T.MEADOW && ty !== T.FOREST) continue;
      if (LOC.oreums.some(o => hyp(o.x - x, o.y - y) < 260)) continue;
      LOC.oreums.push({ x, y, r: rnd(60, 105) }); k++;
    }
    for (const o of LOC.oreums) {
      const gr = g.createRadialGradient(o.x - o.r * 0.25, o.y - o.r * 0.3, o.r * 0.1, o.x, o.y, o.r);
      gr.addColorStop(0, 'rgba(196,214,120,.7)'); gr.addColorStop(0.6, 'rgba(150,186,92,.4)'); gr.addColorStop(1, 'rgba(120,160,80,0)');
      g.fillStyle = gr; g.beginPath(); g.ellipse(o.x, o.y, o.r, o.r * 0.78, 0, 0, 7); g.fill();
      g.strokeStyle = 'rgba(70,100,50,.35)'; g.lineWidth = 2;
      for (const k of [0.62, 0.3]) { g.beginPath(); g.ellipse(o.x, o.y - o.r * 0.06, o.r * k, o.r * k * 0.7, 0, 0, 7); g.stroke(); }
      g.fillStyle = 'rgba(90,70,50,.5)'; g.beginPath(); g.ellipse(o.x, o.y - o.r * 0.06, o.r * 0.14, o.r * 0.09, 0, 0, 7); g.fill(); // 분화구
    }
    // 작은 미니맵
    mbase = document.createElement('canvas'); mbase.width = mini.width; mbase.height = mini.height;
    const bg = mbase.getContext('2d'); bg.imageSmoothingEnabled = true; bg.drawImage(tcv, 0, 0, W, H, 0, 0, mini.width, mini.height);
  }

  function coastPoint(ang, inset = 22) {
    let last = { x: CX, y: CY };
    for (let s = 0.4; s < 1.3; s += 0.004) {
      const x = CX + Math.cos(ang) * RX * s, y = CY + Math.sin(ang) * RY * s;
      if (isLand(typeAt(x, y))) last = { x, y }; else if (typeAt(x, y) === T.SEA) break;
    }
    return { x: CX + (last.x - CX) * 1, y: CY + (last.y - CY) * 1, ix: last.x - Math.cos(ang) * inset, iy: last.y - Math.sin(ang) * inset };
  }

  // 공간 해시
  const gkey = (cx, cy) => cx * 128 + cy;
  function addObj(t, x, y, extra) {
    const o = Object.assign({ t, x, y, hp: 1, v: Math.random(), dead: false }, extra);
    o.gk = gkey(x / G | 0, y / G | 0);
    let a = grid.get(o.gk); if (!a) grid.set(o.gk, a = []);
    a.push(o); objs.add(o); return o;
  }
  function delObj(o) {
    o.dead = true; objs.delete(o);
    const a = grid.get(o.gk); if (a) { const i = a.indexOf(o); if (i >= 0) a.splice(i, 1); }
  }
  function near(x, y, r, fn) {
    for (let cx = (x - r) / G | 0; cx <= (x + r) / G | 0; cx++) for (let cy = (y - r) / G | 0; cy <= (y + r) / G | 0; cy++) {
      const a = grid.get(gkey(cx, cy)); if (!a) continue;
      for (let i = a.length - 1; i >= 0; i--) { const o = a[i]; if (fn(o) === false) return; }
    }
  }
  function blockedZone(x, y) {
    return hyp(x - LOC.start.x, y - LOC.start.y) < 70 || hyp(x - LOC.altar.x, y - LOC.altar.y) < 150 || hyp(x - LOC.box.x, y - LOC.box.y) < 60;
  }
  function scatter(t, count, ok, box, extra) {
    const b = box || [0, 0, W, H];
    let n = 0, tries = 0;
    while (n < count && tries < count * 60) {
      tries++;
      const x = rnd(b[0], b[2]), y = rnd(b[1], b[3]), ty = typeAt(x, y);
      if (!ok(ty, x, y) || blockedZone(x, y)) continue;
      let clear = true;
      const rr = OB[t].solid ? 30 : 16;
      near(x, y, rr, o => { if (hyp(o.x - x, o.y - y) < rr) { clear = false; return false; } });
      if (!clear) continue;
      addObj(t, x, y, extra ? extra(ty) : null); n++;
    }
  }

  function populate() {
    objs = new Set(); grid = new Map(); mobs = [];
    const land = ty => ty >= T.SAND;
    const green = ty => ty === T.GRASS || ty === T.MEADOW || ty === T.FOREST;
    scatter('tree', 440, (ty) => ty === T.FOREST ? true : ty === T.GRASS ? Math.random() < 0.1 : ty === T.MEADOW ? Math.random() < 0.04 : false, null, () => ({ hp: 4 }));
    scatter('palm', 42, (ty) => ty === T.SAND, null, () => ({ hp: 3 }));
    scatter('mand', 44, (ty, x, y) => (ty === T.GRASS || ty === T.MEADOW) && y > CY + 0.1 * RY, null, () => ({ ripe: true, until: 0 }));
    scatter('berry', 80, (ty) => ty === T.FOREST || ty === T.GRASS, null, () => ({ until: 0 }));
    scatter('fern', 100, (ty) => ty === T.FOREST || ty === T.MEADOW, null, () => ({ until: 0 }));
    scatter('grass', 520, (ty) => ty === T.GRASS || ty === T.MEADOW || ty === T.SAND && Math.random() < 0.2, null, () => ({ until: 0 }));
    scatter('twig', 260, (ty) => ty === T.FOREST || ty === T.GRASS, null, () => ({ until: 0 }));
    scatter('pebble', 200, (ty) => ty === T.GRASS || ty === T.SAND || ty === T.ROCK, null, () => ({ until: 0 }));
    scatter('rock', 110, (ty) => ty === T.ROCK || ty === T.PEAK || (ty === T.SAND && Math.random() < 0.12), null, () => ({ hp: 3 }));
    scatter('abal', 56, (ty) => ty === T.SHAL, null, () => ({ until: 0 }));
    // 시작 지점 주변 보급
    const sx = LOC.start.x, sy = LOC.start.y, bx = [sx - 260, sy - 260, sx + 260, sy + 260];
    scatter('twig', 8, land, bx, () => ({ until: 0 })); scatter('grass', 8, land, bx, () => ({ until: 0 }));
    scatter('pebble', 7, land, bx, () => ({ until: 0 })); scatter('abal', 5, ty => ty === T.SHAL, [sx - 420, sy - 420, sx + 420, sy + 420], () => ({ until: 0 }));
    scatter('tree', 3, ty => ty === T.GRASS || ty === T.FOREST, bx, () => ({ hp: 4 }));
    // 이야기의 장소
    addObj('wreck', LOC.start.x + 36, LOC.start.y + 10, { until: 0 });
    for (let i = 0; i < 3; i++) {
      const a = [[0, -40], [-46, 22], [46, 22]][i];
      addObj('altar', LOC.altar.x + a[0], LOC.altar.y + a[1], { i });
    }
    addObj('box', LOC.box.x, LOC.box.y, { open: false });
    // 동물
    for (let i = 0, t = 0; i < 18 && t < 400; t++) {
      const x = rnd(200, W - 200), y = rnd(200, H - 200), ty = typeAt(x, y);
      if (ty === T.GRASS || ty === T.MEADOW || ty === T.ROCK) mobs.push({ k: 'deer', x, y, hp: 40, dir: rnd(7), t: rnd(3), flee: 0, vx: 0, vy: 0 });
      else continue; i++;
    }
  }

  // ───────────────────────── 새 게임 ─────────────────────────
  function newGame() {
    SEED = Math.random() * 1e6 | 0;
    buildTerrain();
    const st = coastPoint(2.25, 40);
    LOC.start = { x: st.ix, y: st.iy };
    let ax = CX, ay = CY - 0.52 * RY, tries = 0;
    while (!isLand(typeAt(ax, ay)) && tries++ < 40) ay += 20;
    LOC.altar = { x: ax, y: ay };
    const bc = coastPoint(0.08, 8);
    LOC.box = { x: bc.ix, y: bc.iy };
    populate();
    cnt = {}; order = []; durs = {};
    p = { x: LOC.start.x, y: LOC.start.y, hp: 100, hun: 85, san: 100, fx: 0, fy: 1, swing: 0, hurt: 0, cd: 0, torch: false };
    S = {
      gt: DAY_LEN * 0.03, day: 1, q: 0, off: { go: false, yang: false, bu: false }, harv: 0, won: false, over: false,
      rain: 0, rainTimer: 0, sleep: false, sleepDay: 0, spawnT: 8, cause: '', found: { altar: false, box: false },
      tips: {}, flash: 0, killed: 0, pony: null, calf: null, coldNote: 0,
    };
    clickTarget = null; invDirty = true;
    $('toast').innerHTML = '';
    toast('모래밭에서 눈을 떴다. 곁의 부서진 배를 뒤져 보자 [E]');
    say('"여기가… 탐라인가."', 5);
  }

  // ───────────────────────── 인벤토리 · 제작 ─────────────────────────
  const has = (id, n = 1) => (cnt[id] || 0) >= n;
  function add(id, n = 1) {
    const cur = cnt[id] || 0;
    if (cur + n > 40) { n = 40 - cur; if (n <= 0) { toast(`${ITEMS[id].n}은(는) 더 들 수 없다`); return false; } }
    if (!cur) { order.push(id); if (ITEMS[id].tool) durs[id] = ITEMS[id].tool; }
    cnt[id] = cur + n; invDirty = true; return true;
  }
  function take(id, n = 1) {
    cnt[id] -= n;
    if (cnt[id] <= 0) { delete cnt[id]; delete durs[id]; const i = order.indexOf(id); if (i >= 0) order.splice(i, 1); if (id === 'torch') p.torch = false; }
    invDirty = true;
  }
  function useDur(id, a = 1) {
    if (!cnt[id]) return;
    durs[id] -= a; invDirty = true;
    if (durs[id] <= 0) { take(id, 1); toast(`${ITEMS[id].n}이(가) 부서졌다`); }
  }
  function eat(id) {
    const f = ITEMS[id].food; if (!f || !has(id)) return;
    if (p.hun >= 100 && f[1] === 0 && f[2] <= 0) { toast('배가 부르다'); return; }
    take(id, 1);
    p.hun = clamp(p.hun + f[0], 0, 100); p.hp = clamp(p.hp + f[1], 0, 100); p.san = clamp(p.san + f[2], 0, 100);
    toast(`${ITEMS[id].e} ${ITEMS[id].n}을(를) 먹었다` + (f[2] < 0 ? ' (찜찜하다…)' : ''));
  }
  function toggleTorch() {
    if (!has('torch')) { toast('횃불이 없다 — 나뭇가지 2 + 풀 2'); return; }
    p.torch = !p.torch; invDirty = true;
    toast(p.torch ? '🔦 횃불을 밝혔다' : '횃불을 껐다');
  }
  const campfireNear = (x, y, r) => { let f = null; near(x, y, r, o => { if (o.t === 'campfire' && hyp(o.x - x, o.y - y) < r) { f = o; return false; } }); return f; };
  function canCraft(r) {
    for (const k in r.need) if (!has(k, r.need[k])) return false;
    if (r.give && ITEMS[r.give].tool && has(r.give)) return false;
    if (r.fire && !campfireNear(p.x, p.y, 110)) return false;
    return true;
  }
  function place(t) {
    const x = p.x + p.fx * 46, y = p.y + p.fy * 46;
    let ok = isLand(typeAt(x, y));
    near(x, y, 40, o => { if (OB[o.t].solid && hyp(o.x - x, o.y - y) < OB[o.t].solid + 18) { ok = false; return false; } });
    if (!ok) { toast('여기에는 지을 수 없다'); return false; }
    const ex = t === 'campfire' ? { fuel: 110 } : t === 'hut' ? { uses: 3 } : t === 'plot' ? { st: 0, at: 0 } : null;
    addObj(t, x, y, ex); return true;
  }
  function craft(id) {
    const r = RECIPES.find(q => q.id === id); if (!r || !canCraft(r)) return;
    if (r.build && !place(r.build)) return;
    for (const k in r.need) take(k, r.need[k]);
    if (r.give) { add(r.give, 1); toast(`${ITEMS[r.give].e} ${ITEMS[r.give].n}을(를) ${r.fire ? '요리했다' : '만들었다'}`); }
    else toast(`${r.e} ${r.n}을(를) 지었다`);
    craftSig = '';
  }

  // ───────────────────────── 알림 ─────────────────────────
  function toast(msg) {
    const box = $('toast'), d = document.createElement('div'); d.textContent = msg; box.appendChild(d);
    while (box.children.length > 4) box.removeChild(box.firstChild);
    setTimeout(() => d.remove(), 3500);
  }
  let loreTimer = 0;
  function say(msg, sec = 6) {
    const l = $('lore'); l.textContent = msg; l.classList.add('show');
    clearTimeout(loreTimer); loreTimer = setTimeout(() => l.classList.remove('show'), sec * 1000);
  }
  const tip = (k, msg) => { if (!S.tips[k]) { S.tips[k] = 1; toast(msg); } };

  // ───────────────────────── 시간 ─────────────────────────
  const dayT = () => (S.gt % DAY_LEN) / DAY_LEN;
  function phaseOf(t) { return t < 0.55 ? '낮' : t < 0.7 ? '저녁' : t < 0.93 ? '밤' : '새벽'; }
  function darkness(t) {
    if (t < 0.55) return 0;
    if (t < 0.7) return (t - 0.55) / 0.15 * 0.84;
    if (t < 0.93) return 0.86;
    return 0.86 * (1 - (t - 0.93) / 0.07);
  }
  const isNight = t => t >= 0.62 && t < 0.95;

  // ───────────────────────── 상호작용 ─────────────────────────
  function bestWeaponDmg() { return has('spear') ? [34, 'spear'] : has('axe') ? [14, 'axe'] : p.torch && has('torch') ? [16, null] : [7, null]; }
  const ready = o => !o.until || S.gt >= o.until;
  const regrow = (o, days) => { o.until = S.gt + DAY_LEN * days; };

  function targetLabel(t) {
    switch (t.k || t.t) {
      case 'tree': return has('axe') ? '베기' : '베기 (맨손은 느리다)';
      case 'palm': return has('axe') ? '베기' : '베기 (맨손은 느리다)';
      case 'rock': return has('pick') ? '캐기' : '곡괭이 필요';
      case 'mand': return t.ripe && ready(t) ? '귤 따기' : '아직 덜 익었다';
      case 'berry': return ready(t) ? '산딸기 따기' : '아직 열매가 없다';
      case 'fern': return '고사리 꺾기'; case 'grass': return '풀 뽑기'; case 'twig': return '가지 줍기'; case 'pebble': return '돌 줍기';
      case 'abal': return '전복 따기';
      case 'wreck': return '잔해 뒤지기';
      case 'campfire': return '땔감 넣기 (통나무/가지)';
      case 'hut': return '잠자기';
      case 'plot': return t.st === 0 ? '씨앗 심기' : t.st === 1 ? '자라는 중…' : '수확하기';
      case 'altar': return `${GODS[t.i].n}에게 공물 바치기`;
      case 'box': return '자줏빛 석함';
      case 'wall': return '돌담';
      case 'deer': return '사냥하기'; case 'ghost': return '쫓아내기'; case 'pony': return '쓰다듬기'; case 'calf': return '젖 짜기';
    }
    return '';
  }
  function interactable(o) {
    const t = o.t;
    if (t === 'wall') return false;
    if (['berry', 'fern', 'grass', 'twig', 'pebble', 'abal', 'wreck'].includes(t)) return ready(o);
    return true;
  }

  function act(o, isMob) {
    p.swing = 0.22; p.cd = 0.42;
    if (isMob) return actMob(o);
    switch (o.t) {
      case 'tree': case 'palm': {
        const tool = has('axe'); o.hp -= tool ? 1 : 0.34; o.shake = 0.2;
        if (tool) useDur('axe');
        if (o.hp <= 0) {
          delObj(o); add('log', o.t === 'palm' ? 1 : 2); if (Math.random() < 0.5) add('twig', 1);
          if (o.t === 'palm') add('grass', 1);
          return false;
        }
        if (!tool) tip('axe', '맨손으로는 오래 걸린다 — 돌도끼를 만들자 [C]');
        return true;
      }
      case 'rock': {
        if (!has('pick')) { tip('pick', '곡괭이가 필요하다 — 나뭇가지 2 + 현무암 3'); return false; }
        o.hp -= 1; o.shake = 0.2; useDur('pick');
        if (o.hp <= 0) { delObj(o); add('stone', 3); return false; }
        return true;
      }
      case 'mand':
        if (!ready(o)) { toast('귤이 아직 익지 않았다'); return false; }
        add('mand', 2); regrow(o, 1.1); return false;
      case 'berry': add('berry', 2 + (Math.random() < 0.5 ? 1 : 0)); regrow(o, 0.9); return false;
      case 'fern': add('fern', 1); regrow(o, 1.2); return false;
      case 'grass': add('grass', 1); regrow(o, 1.0); return false;
      case 'twig': add('twig', 1); regrow(o, 1.3); return false;
      case 'pebble': add('stone', 1); regrow(o, 1.5); return false;
      case 'abal': add('abal', 1); regrow(o, 1.2); toast('🐚 해녀처럼 물속에서 전복을 땄다'); return false;
      case 'wreck':
        add('twig', 3); add('log', 1); add('rball', 1); add('grass', 2); o.until = 1e12;
        toast('🍙 젖은 주먹밥과 부서진 널빤지를 건졌다'); tip('craft', '[C]로 제작창을 열어 도구를 만들어 보자'); return false;
      case 'campfire': {
        if (has('log')) { take('log', 1); o.fuel = Math.min(220, o.fuel + 90); toast('🔥 통나무를 넣었다'); return true; }
        if (has('twig')) { take('twig', 1); o.fuel = Math.min(220, o.fuel + 25); toast('🔥 가지를 넣었다'); return true; }
        toast('땔감이 없다'); return false;
      }
      case 'hut': {
        const t = dayT();
        if (t < 0.58) { toast('아직 졸리지 않다 — 해가 질 무렵에 쉴 수 있다'); return false; }
        if (p.hun < 20) { toast('배가 너무 고파 잠이 오지 않는다'); return false; }
        S.sleep = true; S.sleepDay = S.day; o.uses--; toast('🛖 잠들었다… (움막 남은 횟수 ' + o.uses + ')');
        if (o.uses <= 0) { delObj(o); toast('움막이 낡아 무너졌다'); }
        return false;
      }
      case 'plot': {
        if (o.st === 0) {
          if (!has('seed')) { toast('심을 씨앗이 없다 (석함에서 얻는다)'); return false; }
          take('seed', 1); o.st = 1; o.at = S.gt; toast('🫘 오곡 씨앗을 심었다'); return false;
        }
        if (o.st === 1) { const pct = Math.min(99, (S.gt - o.at) / (DAY_LEN * 1.6) * 100 | 0); toast(`자라는 중… ${pct}%`); return false; }
        o.st = 0; add('grain', 2); add('seed', 1); S.harv++; toast('🌾 오곡을 거두었다!');
        if (S.q === 2 && S.harv >= 3) { S.q = 3; say('세 번의 수확. 땅이 사람을 먹이기 시작했다.', 6); }
        return false;
      }
      case 'altar': return actAltar(o);
      case 'box': return actBox(o);
    }
    return false;
  }
  function actAltar(o) {
    const g = GODS[o.i];
    if (S.off[g.k]) { say(`${g.n}: "…이미 네 정성을 받았다."`, 3); return false; }
    const it = g.want.find(i => has(i));
    if (!it) { say(`${g.n}: "${g.ask}를 바치라."`, 4); tip('altar' + g.k, `${g.n}의 구멍 앞에 ${g.ask}를 가져오자`); return false; }
    take(it, 1); S.off[g.k] = true; say(g.ok, 6);
    if (S.off.go && S.off.yang && S.off.bu) {
      S.q = 1;
      setTimeout(() => say('세 신인이 입을 모은다. "동쪽 바닷가에 자줏빛 함이 떠밀려 왔다. 이제 그것을 열 때가 되었다."', 9), 5500);
    }
    return false;
  }
  function actBox(o) {
    if (o.open) { toast('석함은 비어 있다'); return false; }
    if (S.q < 1) { say('자줏빛 석함이 굳게 봉인되어 있다. 아직 열 때가 아니다…', 5); return false; }
    o.open = true; S.q = 2;
    add('seed', 5);
    S.pony = { k: 'pony', x: o.x - 30, y: o.y + 24, hp: 99, vx: 0, vy: 0 }; S.calf = { k: 'calf', x: o.x - 54, y: o.y + 40, hp: 99, vx: 0, vy: 0, milk: 0 };
    mobs.push(S.pony, S.calf);
    say('석함이 열렸다 — 오곡의 씨앗, 그리고 망아지와 송아지. 벽랑국 세 공주가 보낸 선물이다.', 9);
    toast('🫘 오곡 씨앗 5개 · 🐴 조랑말 · 🐄 송아지가 곁에 선다'); tip('plot', '[C]에서 밭을 지어 씨앗을 심자');
    return false;
  }
  function actMob(m) {
    switch (m.k) {
      case 'deer': case 'ghost': {
        const [dmg, tool] = bestWeaponDmg(); m.hp -= dmg; m.hit = 0.2;
        if (tool) useDur(tool);
        if (m.k === 'deer') { m.flee = 2.6; }
        if (m.hp <= 0) {
          m.dead = true;
          if (m.k === 'deer') { add('meat', 2); toast('🥩 노루를 잡았다'); } else { p.san = clamp(p.san + 6, 0, 100); S.killed++; }
          return false;
        }
        return true;
      }
      case 'pony': if (S.petDay !== S.day) { S.petDay = S.day; p.san = clamp(p.san + 8, 0, 100); toast('🐴 조랑말을 쓰다듬었다. 마음이 편안해진다'); } else toast('조랑말이 코를 비빈다'); return false;
      case 'calf':
        if (m.milk !== S.day) { m.milk = S.day; add('milk', 1); toast('🥛 송아지 어미젖 대신 우유를 얻었다'); } else toast('오늘은 더 나오지 않는다'); return false;
    }
    return false;
  }

  // ───────────────────────── 업데이트 ─────────────────────────
  function lightZones() {
    const z = [];
    objs.forEach(o => { if (o.t === 'campfire') z.push([o.x, o.y, 120]); });
    z.push([LOC.altar.x, LOC.altar.y, 220]);
    if (p.torch) z.push([p.x, p.y, 84]);
    return z;
  }
  function hurt(n, cause) { p.hp -= n; p.hurt = 0.35; S.cause = cause; S.flash = 0.35; }

  function moveEnt(e, vx, vy, dt, r, flyer) {
    const nx = e.x + vx * dt, ny = e.y + vy * dt;
    if (flyer || typeAt(nx, e.y) !== T.SEA) e.x = nx;
    if (flyer || typeAt(e.x, ny) !== T.SEA) e.y = ny;
    near(e.x, e.y, r + 36, o => {
      const s = OB[o.t].solid; if (!s) return;
      const dx = e.x - o.x, dy = e.y - o.y, d = hyp(dx, dy), m = s + r;
      if (d < m) { const k = d > 0.001 ? (m - d) / d : 0; e.x += dx * k; e.y += dy * k; }
    });
  }

  function step(dt) {
    const t0 = dayT();
    S.gt += dt;
    const t = dayT();
    // 새 하루
    const day = Math.floor(S.gt / DAY_LEN) + 1;
    if (day !== S.day) {
      S.day = day; toast(`☀️ ${day}일째 아침이 밝았다`);
      if (day >= 2 && Math.random() < 0.32) { S.rainTimer = rnd(0.08, 0.35) * DAY_LEN; }
      if (S.sleep) { S.sleep = false; toast('개운하게 눈을 떴다'); }
    }
    if (S.rainTimer > 0 && S.rain <= 0) {
      S.rainTimer -= dt;
      if (S.rainTimer <= 0) { S.rain = 55; say('설문대할망이 한라산 위에서 빨래를 하시나 보다… 비가 내린다.', 5); }
    }
    if (S.rain > 0) { S.rain -= dt; if (S.rain <= 0) toast('비가 그쳤다'); }
    const rain = S.rain > 0;
    if (t0 < 0.55 && t >= 0.55) tip('dusk', '🌇 해가 저문다 — 횃불을 만들거나 불을 피우자');
    if (t0 < 0.7 && t >= 0.7) tip('night', '🌙 도채비불이 나타난다. 불빛 곁에 머물자');

    const night = isNight(t);
    const lights = lightZones();
    const inLight = (x, y) => lights.some(z => hyp(x - z[0], y - z[1]) < z[2]);
    const pLit = inLight(p.x, p.y) || (!night && t < 0.62);

    // ── 플레이어 입력 · 이동
    if (!S.sleep) {
      let ix = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
      let iy = (keys.s || keys.arrowdown ? 1 : 0) - (keys.w || keys.arrowup ? 1 : 0);
      if (ix || iy) { clickTarget = null; }
      else if (clickTarget) {
        const tx = clickTarget.x, ty = clickTarget.y, o = clickTarget.o;
        if (o && (o.dead)) clickTarget = null;
        else {
          const dx = (o ? o.x : tx) - p.x, dy = (o ? o.y : ty) - p.y, d = hyp(dx, dy);
          if (d > (o ? 40 : 5)) { ix = dx / d; iy = dy / d; } else if (!o) clickTarget = null;
        }
      }
      const m = hyp(ix, iy);
      if (m > 0) {
        ix /= m; iy /= m; p.fx = ix; p.fy = iy;
        let sp = 122; if (S.pony && !S.pony.dead) sp *= 1.14; if (rain) sp *= 0.95;
        const ty = typeAt(p.x, p.y); if (ty === T.SHAL || ty === T.LAKE) sp *= 0.62;
        moveEnt(p, ix * sp, iy * sp, dt, 9, false);
      }
      p.cd -= dt; p.swing = Math.max(0, p.swing - dt);
      // 상호작용 대상
      const tg = findTarget();
      S.target = tg;
      if (p.cd <= 0) {
        let go = keys.e || keys[' '];
        if (clickTarget && clickTarget.o && !clickTarget.o.dead && hyp(clickTarget.o.x - p.x, clickTarget.o.y - p.y) < 52) {
          const r = act(clickTarget.o, !!clickTarget.o.k);
          if (!r) clickTarget = null; go = false;
        } else if (go && tg) {
          act(tg.o, tg.mob);
        }
      }
    } else {
      p.swing = 0;
    }

    // ── 수치
    let dHun = -0.26 * (S.sleep ? 0.7 : 1), dSan = 0, dHp = 0;
    if (night && !pLit) dSan -= 0.36; else if (!night) dSan += 0.035;
    if (campfireNear(p.x, p.y, 170)) dSan += 0.45;
    if (hyp(p.x - LOC.altar.x, p.y - LOC.altar.y) < 220) dSan += 0.55;
    if (rain) dSan -= 0.07;
    if (S.sleep) { dHp += 0.9; dSan += 1.3; }
    p.hun = clamp(p.hun + dHun * dt, 0, 100);
    p.san = clamp(p.san + dSan * dt, 0, 100);
    if (p.hun <= 0) hurt(1.3 * dt, '굶주림'); else if (p.hun > 55 && p.san > 15 && p.hp < 100) dHp += 0.18;
    if (p.san <= 0) hurt(0.9 * dt, '광기');
    if (typeAt(p.x, p.y) === T.PEAK && !pLit) { hurt(0.55 * dt, '한라산의 추위'); if (S.coldNote <= 0) { toast('🥶 한라산 꼭대기의 찬바람… 체력이 줄어든다'); S.coldNote = 8; } }
    S.coldNote -= dt;
    p.hp = clamp(p.hp + dHp * dt, 0, 100);
    p.hurt = Math.max(0, p.hurt - dt); S.flash = Math.max(0, S.flash - dt);
    if (p.hun < 25) tip('hungry', '🍚 배가 고프다 — 먹을 것을 찾자 (아래 칸 클릭)');
    if (p.san < 40) tip('mad', '🌀 정신이 흔들린다 — 불 곁이나 삼성혈에서 쉬자');
    if (S.sleep && (p.hun <= 5)) { S.sleep = false; toast('허기에 잠에서 깼다'); }

    // ── 횃불 · 모닥불
    if (p.torch && has('torch')) {
      useDur('torch', dt * (rain ? 2.2 : 1));
      if (rain && Math.random() < dt * 0.1) { /* 비 맞아 깜빡 */ }
    }
    objs.forEach(o => {
      if (o.t === 'campfire') {
        o.fuel -= dt * (rain ? 2 : 1);
        if (o.fuel <= 0) { delObj(o); toast('🔥 화톳불이 꺼졌다'); }
      }
      if (o.shake > 0) o.shake -= dt;
      if (o.t === 'plot' && o.st === 1 && S.gt - o.at >= DAY_LEN * 1.6 / (rain ? 1.4 : 1)) { o.st = 2; toast('🌾 밭의 오곡이 여물었다'); }
    });

    // ── 동물 · 적
    updateMobs(dt, night, inLight);
    // ── 도채비불 생성
    if (!S.sleep) {
      S.spawnT -= dt;
      const ghosts = mobs.filter(m => m.k === 'ghost' && !m.dead).length;
      const cap = Math.min(6, 2 + Math.floor(S.day / 2));
      const madness = p.san < 22;
      if (S.spawnT <= 0 && ((night && ghosts < cap) || (madness && ghosts < 2))) {
        S.spawnT = night ? rnd(4, 8) : rnd(8, 12);
        const a = rnd(7), d = rnd(360, 520), x = p.x + Math.cos(a) * d, y = p.y + Math.sin(a) * d;
        if (typeAt(x, y) > T.SHAL && hyp(x - LOC.altar.x, y - LOC.altar.y) > 260) mobs.push({ k: 'ghost', x, y, hp: 30, vx: 0, vy: 0, cd: 0, ph: rnd(7) });
      }
    }

    // ── 승패
    if (p.hp <= 0 && !S.over) gameOver();
    if (!S.won && S.q >= 3 && S.day >= WIN_DAY) { S.won = true; $('win').classList.add('show'); paused = true; }
  }

  function findTarget() {
    let best = null, bd = 54;
    near(p.x, p.y, 60, o => { if (!interactable(o)) return; const d = hyp(o.x - p.x, o.y - p.y) - (OB[o.t].solid || 0) * 0.5; if (d < bd) { bd = d; best = { o, mob: false }; } });
    for (const m of mobs) { if (m.dead) continue; const d = hyp(m.x - p.x, m.y - p.y) - 6; if (d < bd) { bd = d; best = { o: m, mob: true }; } }
    return best;
  }

  function updateMobs(dt, night, inLight) {
    for (const m of mobs) {
      if (m.dead) continue;
      m.hit = Math.max(0, (m.hit || 0) - dt);
      const dp = hyp(p.x - m.x, p.y - m.y);
      if (m.k === 'deer') {
        m.t -= dt;
        if (dp < 130 && m.flee <= 0 && Math.random() < dt * 3) m.flee = 2.4;
        if (m.flee > 0) { m.flee -= dt; const a = Math.atan2(m.y - p.y, m.x - p.x); m.vx = Math.cos(a) * 108; m.vy = Math.sin(a) * 108; }
        else if (m.t <= 0) { m.t = rnd(2, 5); if (Math.random() < 0.55) { const a = rnd(7); m.vx = Math.cos(a) * 28; m.vy = Math.sin(a) * 28; } else { m.vx = m.vy = 0; } }
        moveEnt(m, m.vx, m.vy, dt, 8, false);
        if (m.vx) m.face = m.vx > 0 ? 1 : -1;
      } else if (m.k === 'ghost') {
        m.ph += dt * 3; m.cd -= dt;
        const t = dayT();
        if (t < 0.55 && p.san >= 22) m.hp -= 12 * dt; // 햇빛에 스러진다
        if (S.sleep) m.hp -= 40 * dt;
        let dmgd = false;
        if (inLight(m.x, m.y)) { m.hp -= 26 * dt; dmgd = true; }
        // 가장 가까운 빛에서 밀려난다
        let sx = 0, sy = 0;
        if (dmgd) { const a = Math.atan2(m.y - p.y, m.x - p.x); sx = Math.cos(a) * 70; sy = Math.sin(a) * 70; }
        else if (dp < 650) { const a = Math.atan2(p.y - m.y, p.x - m.x), sp = 72 + S.day * 3; sx = Math.cos(a) * sp; sy = Math.sin(a) * sp; }
        m.vx = sx; m.vy = sy + Math.sin(m.ph) * 14;
        moveEnt(m, m.vx, m.vy, dt, 9, true);
        if (m.hp <= 0) { m.dead = true; continue; }
        if (dp < 20 && m.cd <= 0 && !S.sleep) { m.cd = 1.5; hurt(9, '도채비불'); p.san = clamp(p.san - 8, 0, 100); toast('👻 도채비불이 스쳤다!'); }
        if (dp > 1100) m.dead = true;
      } else if (m.k === 'pony' || m.k === 'calf') {
        const off = m.k === 'pony' ? [-44, 24] : [46, 34];
        const tx = p.x + off[0], ty = p.y + off[1], d = hyp(tx - m.x, ty - m.y);
        if (d > 900) { m.x = tx; m.y = ty; }
        else if (d > 12) { const sp = Math.min(130, d * 2.2); m.vx = (tx - m.x) / d * sp; m.vy = (ty - m.y) / d * sp; moveEnt(m, m.vx, m.vy, dt, 8, false); m.face = m.vx > 0 ? 1 : -1; }
      }
    }
    for (let i = mobs.length - 1; i >= 0; i--) if (mobs[i].dead) mobs.splice(i, 1);
  }

  function gameOver() {
    S.over = true; paused = true;
    const best = Math.max(+localStorage.getItem('tamna_best') || 0, S.day);
    try { localStorage.setItem('tamna_best', best); } catch (e) { }
    $('overCause').textContent = `사인: ${S.cause || '알 수 없음'}`;
    $('overStat').textContent = `${S.day}일째까지 버텼다 · 쫓아낸 도채비불 ${S.killed}마리 · 최고 기록 ${best}일`;
    $('over').classList.add('show');
  }

  // ───────────────────────── 그리기 ─────────────────────────
  const EMO = '"Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif';
  function emoji(e, x, y, size, rot) {
    ctx.save(); ctx.translate(x, y); if (rot) ctx.rotate(rot);
    ctx.font = `${size}px ${EMO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(e, 0, 0); ctx.restore();
  }
  function shadow(x, y, rx, ry) { ctx.fillStyle = 'rgba(0,0,0,.22)'; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); }
  function blob(x, y, rx, ry, col) { ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, 7); ctx.fill(); }

  function drawObj(o, x, y, tm) {
    const sh = o.shake > 0 ? Math.sin(tm * 60) * 2 : 0;
    switch (o.t) {
      case 'tree': {
        shadow(x, y + 3, 15, 6);
        ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x - 4 + sh, y - 26, 8, 28);
        if (o.v < 0.4) { // 소나무 느낌
          ctx.fillStyle = '#2d5a34'; for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(x + sh, y - 62 + i * 14); ctx.lineTo(x - 22 + i * 3 + sh, y - 22 + i * 8); ctx.lineTo(x + 22 - i * 3 + sh, y - 22 + i * 8); ctx.fill(); }
        } else {
          blob(x + sh, y - 38, 24, 20, '#3f7a40'); blob(x - 9 + sh, y - 32, 15, 13, '#4c8b49'); blob(x + 11 + sh, y - 44, 14, 12, '#356b38');
        }
        break;
      }
      case 'palm': shadow(x, y + 2, 12, 5); emoji('🌴', x + sh, y - 18, 46); break;
      case 'mand': {
        shadow(x, y + 3, 15, 6); ctx.fillStyle = '#6b4a2b'; ctx.fillRect(x - 3, y - 18, 6, 20);
        blob(x, y - 30, 21, 17, '#4d8a3c'); blob(x - 8, y - 26, 12, 10, '#5e9c45');
        if (o.ripe && ready(o)) { ctx.fillStyle = '#f39a1f'; for (const [a, b] of [[-10, -32], [6, -36], [11, -26], [-3, -24], [-14, -24]]) { ctx.beginPath(); ctx.arc(x + a, y + b, 3.6, 0, 7); ctx.fill(); } }
        break;
      }
      case 'rock': {
        shadow(x, y + 4, 20, 7);
        ctx.fillStyle = '#4c4a4c'; ctx.beginPath(); ctx.moveTo(x - 20, y + 3); ctx.lineTo(x - 13, y - 17); ctx.lineTo(x + 3, y - 24); ctx.lineTo(x + 18, y - 12); ctx.lineTo(x + 22, y + 3); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#69666a'; ctx.beginPath(); ctx.moveTo(x - 13, y - 17); ctx.lineTo(x + 3, y - 24); ctx.lineTo(x + 5, y - 6); ctx.lineTo(x - 12, y - 4); ctx.fill();
        ctx.fillStyle = 'rgba(0,0,0,.35)'; for (const [a, b] of [[8, -8], [12, -2], [-4, -2]]) ctx.fillRect(x + a, y + b, 2, 2); // 현무암 구멍
        break;
      }
      case 'wall': {
        shadow(x, y + 3, 15, 5);
        for (const [a, b, r, c] of [[-7, 0, 9, '#5a5658'], [7, 1, 9, '#6b6769'], [0, -8, 9, '#777274']]) blob(x + a, y + b - 4, r, r * 0.82, c);
        break;
      }
      case 'berry': {
        shadow(x, y + 2, 12, 4); blob(x, y - 8, 14, 10, '#3f7a3a'); blob(x - 6, y - 5, 8, 7, '#4d8e44');
        if (ready(o)) { ctx.fillStyle = '#d6284a'; for (const [a, b] of [[-6, -10], [4, -12], [8, -6], [-2, -4]]) { ctx.beginPath(); ctx.arc(x + a, y + b, 2.6, 0, 7); ctx.fill(); } }
        break;
      }
      case 'fern': if (ready(o)) { ctx.strokeStyle = '#2f7a3a'; ctx.lineWidth = 2; for (let i = -2; i <= 2; i++) { ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + i * 6, y - 12, x + i * 9, y - 18 + Math.abs(i) * 3); ctx.stroke(); } } break;
      case 'grass': if (ready(o)) { ctx.strokeStyle = '#4f8f3a'; ctx.lineWidth = 2; for (let i = -3; i <= 3; i++) { ctx.beginPath(); ctx.moveTo(x + i * 2.5, y); ctx.lineTo(x + i * 4 + Math.sin(tm * 2 + o.v * 9) * 2, y - 10 - (i % 2 ? 3 : 0)); ctx.stroke(); } } break;
      case 'twig': if (ready(o)) { ctx.strokeStyle = '#7a5530'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x - 9, y + 2); ctx.lineTo(x + 8, y - 3); ctx.moveTo(x - 1, y); ctx.lineTo(x + 3, y - 8); ctx.stroke(); } break;
      case 'pebble': if (ready(o)) { blob(x - 3, y, 5, 3.6, '#59575a'); blob(x + 4, y + 1, 4, 3, '#77747a'); } break;
      case 'abal': if (ready(o)) { emoji('🐚', x, y, 16); ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(x, y + 4, 13 + Math.sin(tm * 2 + o.v * 6) * 2, 5, 0, 0, 7); ctx.stroke(); } break;
      case 'wreck': {
        shadow(x, y + 4, 26, 8); ctx.save(); ctx.translate(x, y); ctx.rotate(-0.15);
        ctx.fillStyle = '#6a4a2a'; ctx.fillRect(-26, -14, 52, 14); ctx.fillStyle = '#85603a'; ctx.fillRect(-26, -14, 52, 4);
        ctx.fillStyle = '#4a3220'; for (let i = -20; i <= 20; i += 10) ctx.fillRect(i, -14, 2, 14);
        ctx.fillStyle = '#7a5836'; ctx.fillRect(10, -34, 5, 22); ctx.fillStyle = '#d8cfb4'; ctx.beginPath(); ctx.moveTo(15, -34); ctx.lineTo(34, -22); ctx.lineTo(15, -14); ctx.fill();
        ctx.restore(); break;
      }
      case 'altar': {
        const g = GODS[o.i], done = S.off[g.k];
        blob(x, y + 2, 20, 9, 'rgba(0,0,0,.25)'); blob(x, y, 17, 7.5, '#2a2420'); blob(x, y - 1, 13, 5.2, '#0d0a08');
        ctx.strokeStyle = done ? '#ffd77a' : '#8c8068'; ctx.lineWidth = 2; ctx.beginPath(); ctx.ellipse(x, y, 17, 7.5, 0, 0, 7); ctx.stroke();
        if (done) { const gl = ctx.createRadialGradient(x, y - 2, 2, x, y - 2, 34); gl.addColorStop(0, 'rgba(255,225,140,.75)'); gl.addColorStop(1, 'rgba(255,225,140,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y - 2, 34, 0, 7); ctx.fill(); }
        if (hyp(p.x - x, p.y - y) < 160) label(g.n, x, y - 22, done ? '#ffe9a8' : '#e8dcc0');
        break;
      }
      case 'box': {
        shadow(x, y + 5, 22, 8);
        ctx.fillStyle = '#5c3d7a'; ctx.fillRect(x - 17, y - 18, 34, 20); ctx.fillStyle = '#7a52a0'; ctx.fillRect(x - 17, y - 18, 34, 6);
        ctx.strokeStyle = '#e6c46a'; ctx.lineWidth = 2; ctx.strokeRect(x - 17, y - 18, 34, 20); ctx.fillStyle = '#e6c46a'; ctx.fillRect(x - 2, y - 12, 4, 6);
        if (o.open) { ctx.fillStyle = '#3d2a52'; ctx.fillRect(x - 15, y - 32, 30, 8); }
        else if (S.q >= 1) { const gl = ctx.createRadialGradient(x, y - 10, 2, x, y - 10, 46); gl.addColorStop(0, 'rgba(200,150,255,.55)'); gl.addColorStop(1, 'rgba(200,150,255,0)'); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(x, y - 10, 46, 0, 7); ctx.fill(); }
        break;
      }
      case 'campfire': {
        shadow(x, y + 4, 18, 6);
        ctx.strokeStyle = '#5a3a1e'; ctx.lineWidth = 5; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(x - 12, y + 2); ctx.lineTo(x + 12, y - 4); ctx.moveTo(x - 12, y - 4); ctx.lineTo(x + 12, y + 2); ctx.stroke(); ctx.lineCap = 'butt';
        for (let i = 0; i < 5; i++) { const a = i / 5 * 6.28; blob(x + Math.cos(a) * 15, y + 6 + Math.sin(a) * 6, 4, 3, '#5d5a5c'); }
        const fl = 0.7 + Math.min(1, o.fuel / 50) * 0.5;
        emoji('🔥', x, y - 12 - Math.sin(tm * 9 + o.v * 7) * 1.5, 30 * fl * (1 + Math.sin(tm * 11 + o.v * 5) * 0.06));
        break;
      }
      case 'hut': {
        shadow(x, y + 6, 26, 9);
        ctx.fillStyle = '#7b5a36'; ctx.fillRect(x - 20, y - 22, 40, 24);
        ctx.fillStyle = '#c4a24c'; ctx.beginPath(); ctx.moveTo(x - 28, y - 18); ctx.lineTo(x, y - 48); ctx.lineTo(x + 28, y - 18); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = '#9a7c32'; ctx.lineWidth = 1.5; for (let i = -18; i <= 18; i += 9) { ctx.beginPath(); ctx.moveTo(x + i * 0.5, y - 44 + Math.abs(i) * 0.3); ctx.lineTo(x + i, y - 18); ctx.stroke(); }
        ctx.fillStyle = '#2a1c10'; ctx.fillRect(x - 6, y - 14, 12, 16); break;
      }
      case 'plot': {
        ctx.fillStyle = '#6a4a2c'; ctx.fillRect(x - 22, y - 14, 44, 28);
        ctx.strokeStyle = '#4a321c'; ctx.lineWidth = 2; for (let i = -14; i <= 14; i += 9) { ctx.beginPath(); ctx.moveTo(x - 20, y + i * 0.8); ctx.lineTo(x + 20, y + i * 0.8); ctx.stroke(); }
        ctx.strokeStyle = '#6b6769'; ctx.lineWidth = 3; ctx.strokeRect(x - 22, y - 14, 44, 28);
        if (o.st === 1) { const gr = Math.min(1, (S.gt - o.at) / (DAY_LEN * 1.6)); ctx.strokeStyle = '#6fae4a'; ctx.lineWidth = 2; for (let i = -14; i <= 14; i += 9) { ctx.beginPath(); ctx.moveTo(x + i, y + 6); ctx.lineTo(x + i, y + 6 - 4 - gr * 12); ctx.stroke(); } }
        if (o.st === 2) { ctx.strokeStyle = '#d9b43a'; ctx.lineWidth = 2; for (let i = -14; i <= 14; i += 9) { ctx.beginPath(); ctx.moveTo(x + i, y + 6); ctx.lineTo(x + i + Math.sin(tm * 2 + i) * 1.5, y - 14); ctx.stroke(); blob(x + i, y - 15, 3, 5, '#e6c452'); } }
        break;
      }
    }
  }
  function label(txt, x, y, col = '#fff') {
    ctx.font = 'bold 12px "Malgun Gothic",sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(txt, x, y); ctx.fillStyle = col; ctx.fillText(txt, x, y);
  }

  function drawMob(m, x, y, tm) {
    switch (m.k) {
      case 'deer': shadow(x, y + 4, 14, 5); ctx.save(); ctx.translate(x, y - 12); ctx.scale(m.face === 1 ? -1 : 1, 1); ctx.font = `34px ${EMO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🦌', 0, 0); ctx.restore(); break;
      case 'pony': shadow(x, y + 4, 16, 5); ctx.save(); ctx.translate(x, y - 12); ctx.scale(m.face === 1 ? -1 : 1, 1); ctx.font = `34px ${EMO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🐴', 0, 0); ctx.restore(); break;
      case 'calf': shadow(x, y + 4, 14, 5); ctx.save(); ctx.translate(x, y - 10); ctx.scale(m.face === 1 ? -1 : 1, 1); ctx.font = `30px ${EMO}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('🐄', 0, 0); ctx.restore(); break;
    }
    if (m.hit > 0) { ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(x, y - 12, 14, 0, 7); ctx.fill(); }
  }
  function drawGhost(m, x, y, tm) {
    const f = Math.sin(m.ph) * 3;
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    const g = ctx.createRadialGradient(x, y - 14 + f, 2, x, y - 14 + f, 44);
    g.addColorStop(0, 'rgba(120,200,255,.75)'); g.addColorStop(1, 'rgba(60,120,255,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 14 + f, 44, 0, 7); ctx.fill();
    ctx.restore();
    ctx.fillStyle = m.hit > 0 ? '#fff' : '#bfe8ff';
    ctx.beginPath(); ctx.moveTo(x, y - 36 + f); ctx.quadraticCurveTo(x + 14, y - 14 + f, x + 7, y - 2 + f); ctx.quadraticCurveTo(x, y + 5 + f, x - 7, y - 2 + f); ctx.quadraticCurveTo(x - 14, y - 14 + f, x, y - 36 + f); ctx.fill();
    ctx.fillStyle = '#12304a'; ctx.beginPath(); ctx.arc(x - 3.5, y - 15 + f, 1.8, 0, 7); ctx.arc(x + 3.5, y - 15 + f, 1.8, 0, 7); ctx.fill();
  }

  function drawPlayer(x, y, tm) {
    shadow(x, y + 3, 11, 4.5);
    const bob = (keys.w || keys.a || keys.s || keys.d || clickTarget) && !S.sleep ? Math.sin(tm * 14) * 1.5 : 0;
    ctx.save(); ctx.translate(x, y + bob);
    ctx.fillStyle = '#e8dfc8'; ctx.beginPath(); ctx.ellipse(0, -11, 8.5, 12, 0, 0, 7); ctx.fill();         // 도포
    ctx.fillStyle = '#b08f58'; ctx.fillRect(-8.5, -9, 17, 2.5);                                                 // 허리띠
    ctx.fillStyle = '#e9c9a0'; ctx.beginPath(); ctx.arc(0, -25, 6, 0, 7); ctx.fill();                            // 얼굴
    ctx.fillStyle = '#1b1b1b'; ctx.beginPath(); ctx.ellipse(0, -30, 12, 3.4, 0, 0, 7); ctx.fill();               // 갓 챙
    ctx.beginPath(); ctx.ellipse(0, -34, 5.5, 5, 0, 0, 7); ctx.fill();                                           // 갓 통
    ctx.fillStyle = '#222'; ctx.fillRect(-1.5, -24, 1.4, 1.4); ctx.fillRect(2.5, -24, 1.4, 1.4);
    if (p.swing > 0) {
      const a = Math.atan2(p.fy, p.fx), k = p.swing / 0.22;
      ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(0, -12, 22, a - 0.8 + (1 - k) * 1.4, a - 0.2 + (1 - k) * 1.4); ctx.stroke();
    }
    if (p.torch) emoji('🔥', Math.sign(p.fx || 1) * 13, -22, 20 + Math.sin(tm * 12) * 1.5);
    ctx.restore();
    if (S.sleep) { label('Zzz…', x + 10, y - 50 + Math.sin(tm * 3) * 3, '#cfd9ff'); }
  }

  function render(tm) {
    // 카메라
    cam.x = VW >= W ? (W - VW) / 2 : clamp(p.x - VW / 2, 0, W - VW);
    cam.y = VH >= H ? (H - VH) / 2 : clamp(p.y - VH / 2, 0, H - VH);
    cam.x = Math.round(cam.x); cam.y = Math.round(cam.y);
    ctx.fillStyle = '#1a3d58'; ctx.fillRect(0, 0, VW, VH);
    ctx.drawImage(tcv, cam.x, cam.y, VW, VH, 0, 0, VW, VH);
    // 바다 일렁임
    ctx.fillStyle = 'rgba(255,255,255,.05)';
    for (let i = 0; i < 26; i++) {
      const wx = (hash(i, 3, SEED) * W), wy = (hash(i, 5, SEED) * H);
      if (typeAt(wx, wy) > T.SHAL) continue;
      const sx = wx - cam.x + Math.sin(tm * 0.6 + i) * 10, sy = wy - cam.y;
      if (sx < -60 || sx > VW + 60 || sy < -20 || sy > VH + 20) continue;
      ctx.fillRect(sx, sy, 40, 2);
    }
    // 그릴 것 모으기
    const list = [];
    const x0 = cam.x - 60, y0 = cam.y - 80, x1 = cam.x + VW + 60, y1 = cam.y + VH + 60;
    for (let cx = Math.max(0, x0 / G | 0); cx <= x1 / G | 0; cx++) for (let cy = Math.max(0, y0 / G | 0); cy <= y1 / G | 0; cy++) {
      const a = grid.get(gkey(cx, cy)); if (!a) continue;
      for (const o of a) if (o.x > x0 && o.x < x1 && o.y > y0 && o.y < y1) list.push({ y: o.y, o, mob: false });
    }
    for (const m of mobs) if (m.k !== 'ghost' && m.x > x0 && m.x < x1 && m.y > y0 && m.y < y1) list.push({ y: m.y, o: m, mob: true });
    list.push({ y: p.y, player: true });
    list.sort((a, b) => a.y - b.y);
    for (const it of list) {
      if (it.player) drawPlayer(p.x - cam.x, p.y - cam.y, tm);
      else if (it.mob) drawMob(it.o, it.o.x - cam.x, it.o.y - cam.y, tm);
      else drawObj(it.o, it.o.x - cam.x, it.o.y - cam.y, tm);
    }
    // 상호작용 안내
    if (S.target && !S.sleep) {
      const o = S.target.o, tx = o.x - cam.x, ty = o.y - cam.y - (S.target.mob ? 44 : (OB[o.t].solid ? 66 : 28));
      label('[E] ' + targetLabel(o), tx, ty, '#fff3c4');
    }
    // 어둠 / 불빛
    const t = dayT();
    const a = darkness(t) + (S.rain > 0 ? 0.1 : 0);
    if (a > 0.02) {
      dx.globalCompositeOperation = 'source-over'; dx.clearRect(0, 0, VW, VH);
      dx.fillStyle = `rgba(8,12,38,${Math.min(0.92, a)})`; dx.fillRect(0, 0, VW, VH);
      dx.globalCompositeOperation = 'destination-out';
      const hole = (wx, wy, r, s) => {
        const sx = wx - cam.x, sy = wy - cam.y; if (sx < -r || sx > VW + r || sy < -r || sy > VH + r) return;
        const g = dx.createRadialGradient(sx, sy, r * 0.12, sx, sy, r);
        g.addColorStop(0, `rgba(0,0,0,${s})`); g.addColorStop(0.6, `rgba(0,0,0,${s * 0.55})`); g.addColorStop(1, 'rgba(0,0,0,0)');
        dx.fillStyle = g; dx.beginPath(); dx.arc(sx, sy, r, 0, 7); dx.fill();
      };
      const fl = 1 + Math.sin(tm * 10) * 0.03;
      hole(p.x, p.y, 74, 0.85);
      if (p.torch) hole(p.x, p.y, 215 * fl, 1);
      objs.forEach(o => { if (o.t === 'campfire') hole(o.x, o.y, (130 + 110 * Math.min(1, o.fuel / 40)) * fl, 1); else if (o.t === 'altar' && S.off[GODS[o.i].k]) hole(o.x, o.y, 90, 0.8); else if (o.t === 'box' && S.q === 1 && !o.open) hole(o.x, o.y, 90, 0.7); });
      hole(LOC.altar.x, LOC.altar.y, 190, 0.7);
      ctx.drawImage(dark, 0, 0, VW, VH);
    }
    // 도채비불은 어둠 위에 빛난다
    for (const m of mobs) if (m.k === 'ghost') drawGhost(m, m.x - cam.x, m.y - cam.y, tm);
    // 비
    if (S.rain > 0) {
      ctx.fillStyle = 'rgba(60,80,100,.12)'; ctx.fillRect(0, 0, VW, VH);
      ctx.strokeStyle = 'rgba(190,215,240,.5)'; ctx.lineWidth = 1; ctx.beginPath();
      for (let i = 0; i < 150; i++) {
        const rx = (hash(i, 1, 9) * VW + tm * 120) % VW, ry = (hash(i, 2, 9) * VH + tm * 700 + i * 37) % VH;
        ctx.moveTo(rx, ry); ctx.lineTo(rx - 4, ry + 14);
      }
      ctx.stroke();
    }
    // 정신력 낮음 / 피격
    if (p.san < 40) {
      const k = (1 - p.san / 40) * (0.55 + Math.sin(tm * 2.5) * 0.12);
      const g = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.25, VW / 2, VH / 2, Math.max(VW, VH) * 0.7);
      g.addColorStop(0, 'rgba(60,20,90,0)'); g.addColorStop(1, `rgba(60,10,90,${k})`); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    }
    if (S.flash > 0) {
      const g = ctx.createRadialGradient(VW / 2, VH / 2, Math.min(VW, VH) * 0.3, VW / 2, VH / 2, Math.max(VW, VH) * 0.7);
      g.addColorStop(0, 'rgba(200,0,0,0)'); g.addColorStop(1, `rgba(200,20,20,${S.flash * 1.4})`); ctx.fillStyle = g; ctx.fillRect(0, 0, VW, VH);
    }
    if (S.sleep) { ctx.fillStyle = 'rgba(0,0,10,.35)'; ctx.fillRect(0, 0, VW, VH); }
  }

  // ───────────────────────── HUD ─────────────────────────
  let craftSig = '';
  function updateHUD() {
    $('bHun').style.width = p.hun + '%'; $('vHun').textContent = Math.round(p.hun);
    $('bHp').style.width = p.hp + '%'; $('vHp').textContent = Math.round(Math.max(0, p.hp));
    $('bSan').style.width = p.san + '%'; $('vSan').textContent = Math.round(p.san);
    const t = dayT();
    $('cDay').textContent = `탐라 ${S.day}일째`;
    $('cPhase').textContent = (S.sleep ? '😴 ' : { 낮: '☀️ ', 저녁: '🌇 ', 밤: '🌙 ', 새벽: '🌅 ' }[phaseOf(t)]) + phaseOf(t);
    $('cBar').style.width = (t * 100) + '%';
    $('weather').textContent = S.rain > 0 ? '🌧 비 — 횃불·불이 빨리 닳는다' : '';
    // 퀘스트
    const q = S.q; let goal = '', sub = '', tgt = null;
    const ck = (b, s) => `<span class="${b ? 'ok' : 'no'}">${b ? '✔' : '○'} ${s}</span>`;
    if (q === 0) {
      goal = '북쪽 숲 속 삼성혈에서 세 신인에게 공물을 바쳐라';
      sub = ck(S.off.go, '고을나 — 고기') + '<br>' + ck(S.off.yang, '양을나 — 전복') + '<br>' + ck(S.off.bu, '부을나 — 땅의 열매·나물');
      tgt = LOC.altar;
    } else if (q === 1) { goal = '동쪽 바닷가의 자줏빛 석함을 열어라'; sub = '신인들이 가리킨 곳이다'; tgt = LOC.box; }
    else if (q === 2) { goal = '석함의 오곡을 밭에 심어 세 번 거두어라'; sub = `수확 ${S.harv} / 3 — [C]에서 밭을 짓는다`; }
    else { goal = `탐라에서 ${WIN_DAY}일째까지 살아남아라`; sub = S.won ? '🌾 탐라의 시조가 되었다!' : `현재 ${S.day}일째`; }
    if ($('qGoal').dataset.k !== goal + sub) { $('qGoal').dataset.k = goal + sub; $('qGoal').textContent = goal; $('qSub').innerHTML = sub; }
    const ar = $('arrow');
    if (tgt) { ar.style.visibility = 'visible'; ar.style.transform = `rotate(${Math.atan2(tgt.y - p.y, tgt.x - p.x)}rad)`; ar.title = Math.round(hyp(tgt.x - p.x, tgt.y - p.y) / 10) + 'm'; }
    else ar.style.visibility = 'hidden';
    // 찾아냄
    if (hyp(p.x - LOC.altar.x, p.y - LOC.altar.y) < 420) S.found.altar = true;
    if (hyp(p.x - LOC.box.x, p.y - LOC.box.y) < 420) S.found.box = true;
    if (S.found.altar && !S.tips.altarFound) { S.tips.altarFound = 1; say('땅에서 솟은 세 구멍 — 삼성혈이다. 이곳에는 도채비불도 범접하지 못한다.', 7); }
    if (S.found.box && !S.tips.boxFound) { S.tips.boxFound = 1; toast('🟣 해변에 자줏빛 석함이 놓여 있다'); }
    // 인벤토리
    if (invDirty) {
      invDirty = false; const bar = $('bar'); bar.innerHTML = '';
      if (!order.length) bar.innerHTML = '<div id="empty">가진 것이 없다</div>';
      order.forEach((id, i) => {
        const it = ITEMS[id], d = document.createElement('div');
        d.className = 'slot' + (id === 'torch' && p.torch ? ' on' : ''); d.title = it.n + (it.food ? ` (배고픔 +${it.food[0]}${it.food[1] ? ' 체력 +' + it.food[1] : ''}${it.food[2] ? ' 정신 ' + (it.food[2] > 0 ? '+' : '') + it.food[2] : ''})` : '');
        d.innerHTML = `<span class="k">${i < 9 ? i + 1 : i === 9 ? 0 : ''}</span>${it.e}` + (cnt[id] > 1 ? `<span class="n">${cnt[id]}</span>` : '') + (it.tool ? `<div class="du"><b style="width:${Math.max(0, durs[id] / it.tool * 100)}%"></b></div>` : '');
        d.onclick = () => useSlot(id); bar.appendChild(d);
      });
    }
    // 제작창
    if ($('craft').classList.contains('open')) renderCraft();
    drawMini();
  }
  function renderCraft() {
    const fire = !!campfireNear(p.x, p.y, 110);
    const sig = JSON.stringify([cnt, fire, Object.keys(durs).join()]);
    if (sig === craftSig) return; craftSig = sig;
    let h = '', cat = '';
    for (const r of RECIPES) {
      if (r.cat !== cat) { cat = r.cat; h += `<h5>${cat}${r.fire && !fire ? ' — 화톳불 곁에 서야 한다' : ''}</h5>`; }
      const e = r.give ? ITEMS[r.give].e : r.e, n = r.give ? ITEMS[r.give].n : r.n;
      const chips = Object.keys(r.need).map(k => `<span class="chip ${has(k, r.need[k]) ? '' : 'lack'}">${ITEMS[k].e}${cnt[k] || 0}/${r.need[k]}</span>`).join('');
      const desc = r.d || (r.give && ITEMS[r.give].food ? `배고픔 +${ITEMS[r.give].food[0]}` : '');
      const owned = r.give && ITEMS[r.give].tool && has(r.give);
      h += `<div class="rec"><div class="e">${e}</div><div class="m"><b>${n}</b>${owned ? ' <small>(가지고 있음)</small>' : ''}<div>${chips}</div><small>${desc}</small></div><button data-id="${r.id}" ${canCraft(r) ? '' : 'disabled'}>만들기</button></div>`;
    }
    $('craft').innerHTML = h;
  }
  $('craft').addEventListener('click', e => { const b = e.target.closest('button[data-id]'); if (b) craft(b.dataset.id); });
  function useSlot(id) {
    if (!started || paused) return;
    if (ITEMS[id].food) eat(id); else if (id === 'torch') toggleTorch(); else toast(`${ITEMS[id].e} ${ITEMS[id].n} ×${cnt[id]}`);
  }
  function drawMini() {
    mctx.drawImage(mbase, 0, 0);
    const f = mini.width / W;
    const dot = (x, y, c, r = 3) => { mctx.fillStyle = c; mctx.beginPath(); mctx.arc(x * f, y * f, r, 0, 7); mctx.fill(); };
    if (S.found.altar) dot(LOC.altar.x, LOC.altar.y, '#ffd34d', 3.5);
    if (S.found.box) dot(LOC.box.x, LOC.box.y, '#c28bff', 3.5);
    objs.forEach(o => { if (o.t === 'campfire') dot(o.x, o.y, '#ff8a3a', 2); });
    dot(p.x, p.y, '#ffffff', 3.2);
    mctx.strokeStyle = 'rgba(0,0,0,.5)'; mctx.lineWidth = 1; mctx.strokeRect(0.5, 0.5, mini.width - 1, mini.height - 1);
    // 낮밤 틴트
    const a = darkness(dayT()); if (a > 0) { mctx.fillStyle = `rgba(8,12,38,${a * 0.55})`; mctx.fillRect(0, 0, mini.width, mini.height); }
  }

  // ───────────────────────── 입력 ─────────────────────────
  addEventListener('keydown', e => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!started) return;
    if (k === 'p' || k === 'escape') { if (!S.over && !$('win').classList.contains('show')) setPause(!paused); return; }
    if (paused) return;
    if (!keys[k]) {
      if (k === 'c') { $('craft').classList.toggle('open'); craftSig = ''; }
      else if (k === 't') toggleTorch();
      else if (/^[0-9]$/.test(k)) { const i = k === '0' ? 9 : +k - 1; if (order[i]) useSlot(order[i]); }
    }
    keys[k] = true;
  });
  addEventListener('keyup', e => { keys[e.key.toLowerCase()] = false; });
  addEventListener('blur', () => { for (const k in keys) keys[k] = false; });
  cv.addEventListener('mousedown', e => {
    if (!started || paused || S.sleep) return;
    const wx = e.clientX + cam.x, wy = e.clientY + cam.y;
    let best = null, bd = 34;
    near(wx, wy, 60, o => { if (!interactable(o)) return; const d = hyp(o.x - wx, o.y - (wy + 14)); if (d < bd) { bd = d; best = o; } });
    for (const m of mobs) { if (m.dead) continue; const d = hyp(m.x - wx, m.y - 12 - wy); if (d < bd + 4) { bd = d; best = m; } }
    clickTarget = best ? { o: best, x: best.x, y: best.y } : { x: wx, y: wy };
  });
  $('craftBtn').onclick = () => { $('craft').classList.toggle('open'); craftSig = ''; };
  function setPause(v) { paused = v; $('pause').classList.toggle('show', v); }
  $('resumeBtn').onclick = () => setPause(false);
  function restart() { ['over', 'win', 'pause'].forEach(i => $(i).classList.remove('show')); paused = false; newGame(); }
  $('retryBtn').onclick = restart; $('again2').onclick = restart;
  $('contBtn').onclick = () => { $('win').classList.remove('show'); paused = false; };
  $('startBtn').onclick = () => { $('intro').classList.remove('show'); started = true; newGame(); lastT = performance.now(); };

  // ───────────────────────── 메인 루프 ─────────────────────────
  function frame(now) {
    requestAnimationFrame(frame);
    if (!started) return;
    const dt = Math.min(0.05, (now - lastT) / 1000); lastT = now;
    if (!paused && !S.over) {
      const n = S.sleep ? 10 : 1;
      for (let i = 0; i < n; i++) step(dt);
    }
    render(now / 1000);
    updateHUD();
  }
  window.__tamna = { get S() { return S; }, get p() { return p; }, add, craft, step, LOC: () => LOC, mobs: () => mobs, objs: () => objs, act };
  requestAnimationFrame(frame);
})();
