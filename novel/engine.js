'use strict';
/* 삼성혈의 아이들 — 비주얼 노벨 엔진: 배경·인물 그리기, 대사/선택, 미니게임 */
const $ = id => document.getElementById(id);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const VN = { auto: false, fast: false, st: null, cancel: 0 };
window.VN = VN;

// ───────────────────────── 인물 ─────────────────────────
const CH = {
  go:   { name: '고을나', col: '#b0692f', robe: '#8a5a34', trim: '#d9a066', hair: '#241a14', band: '#c94a2e', style: 'top', blush: 0,  tag: '사냥꾼 · 맏이' },
  yang: { name: '양을나', col: '#3f7fb0', robe: '#3f6f9a', trim: '#a8d0ea', hair: '#1f1c22', band: '#3fa0d0', style: 'top', blush: 0,  tag: '바다 사람 · 침착한 이' },
  bu:   { name: '부을나', col: '#5e9447', robe: '#5b8a45', trim: '#c9e3a0', hair: '#2a2016', band: '#8cb83a', style: 'top', blush: 0,  tag: '땅의 사람 · 신중한 이' },
  p1:   { name: '큰 공주', col: '#9266c4', robe: '#7a4fa3', trim: '#e6c9ff', hair: '#1c1620', band: '#d83a6a', style: 'bun', blush: 1, tag: '' },
  p2:   { name: '둘째 공주', col: '#c0629a', robe: '#b4558c', trim: '#ffd0ea', hair: '#201418', band: '#f0b030', style: 'bun', blush: 1, tag: '' },
  p3:   { name: '막내 공주', col: '#5d78c4', robe: '#5a58b4', trim: '#d4d8ff', hair: '#1c1822', band: '#40c0b0', style: 'bun', blush: 1, tag: '' },
  env:  { name: '자줏빛 사자', col: '#6a3a96', robe: '#4a2470', trim: '#cfa8f0', hair: '#18121c', band: '#222', style: 'hat', blush: 0, tag: '' },
  hal:  { name: '영등할망', col: '#aab4c8', robe: '#dfe4ee', trim: '#9fb0d0', hair: '#eef0f6', band: '#9fb0d0', style: 'white', blush: 0, tag: '' },
};
const BY_NAME = {}; for (const k in CH) BY_NAME[CH[k].name] = k;

function portraitSvg(k, mood = 'n') {
  const c = CH[k], skin = k === 'hal' ? '#ecd2b6' : '#f1d3b0';
  let s = `<svg viewBox="0 0 200 320" xmlns="http://www.w3.org/2000/svg">`;
  if (c.style === 'white') s += `<path d="M48 124 Q46 56 100 52 Q154 56 152 124 L162 250 L38 250Z" fill="${c.hair}" stroke="#c8ccd8" stroke-width="2"/>`;
  if (c.style === 'bun') s += `<path d="M56 128 Q54 64 100 62 Q146 64 144 128 L148 190 L52 190Z" fill="${c.hair}"/>`;
  // 몸
  s += `<path d="M22 320 Q24 206 100 196 Q176 206 178 320Z" fill="${c.robe}"/>`;
  s += `<path d="M74 200 L100 252 L126 200" fill="none" stroke="${c.trim}" stroke-width="7" stroke-linejoin="round"/>`;
  s += `<path d="M30 300 Q100 276 170 300" fill="none" stroke="${c.trim}" stroke-width="5" opacity=".7"/>`;
  if (k === 'go') s += `<path d="M40 210 L150 318" stroke="#5a3a1c" stroke-width="9"/><path d="M160 150 Q196 220 160 296" fill="none" stroke="#6b4a2b" stroke-width="5"/><path d="M160 150 L160 296" stroke="#e8dcc0" stroke-width="1.5"/>`;
  if (k === 'yang') s += `<path d="M40 214 Q60 280 54 318" fill="none" stroke="#e8dcc0" stroke-width="4" stroke-dasharray="6 5"/>`;
  if (k === 'bu') s += `<ellipse cx="150" cy="300" rx="30" ry="18" fill="#a07a3c" stroke="#6b4a1c" stroke-width="5"/><path d="M130 296 L170 296" stroke="#6b4a1c" stroke-width="2"/>`;
  // 목·얼굴
  s += `<rect x="87" y="172" width="26" height="32" fill="${skin}"/><ellipse cx="100" cy="128" rx="41" ry="49" fill="${skin}"/>`;
  // 머리
  if (c.style === 'top') {
    s += `<path d="M57 126 Q54 66 100 66 Q146 66 143 126 Q134 92 100 92 Q66 92 57 126Z" fill="${c.hair}"/><circle cx="100" cy="56" r="15" fill="${c.hair}"/>`;
    s += `<path d="M59 104 Q100 84 141 104" fill="none" stroke="${c.band}" stroke-width="7"/>`;
  } else if (c.style === 'bun') {
    s += `<path d="M56 130 Q52 64 100 64 Q148 64 144 130 Q140 96 100 92 Q60 96 56 130Z" fill="${c.hair}"/><circle cx="100" cy="56" r="13" fill="${c.hair}"/>`;
    s += `<rect x="92" y="66" width="16" height="6" rx="3" fill="${c.band}"/><path d="M144 112 Q156 150 148 192" fill="none" stroke="${c.band}" stroke-width="7" stroke-linecap="round"/>`;
  } else if (c.style === 'hat') {
    s += `<path d="M57 126 Q56 88 100 86 Q144 88 143 126 Q130 100 100 100 Q70 100 57 126Z" fill="${c.hair}"/>`;
    s += `<ellipse cx="100" cy="92" rx="64" ry="11" fill="#17121c" opacity=".92"/><ellipse cx="100" cy="72" rx="27" ry="23" fill="#17121c"/><path d="M73 96 Q100 108 127 96" fill="none" stroke="#c9a85a" stroke-width="5"/>`;
  } else {
    s += `<path d="M58 118 Q60 78 100 78 Q140 78 142 118 Q128 96 100 96 Q72 96 58 118Z" fill="${c.hair}"/>`;
  }
  // 얼굴 표정
  if (c.blush) s += `<ellipse cx="76" cy="146" rx="9" ry="5" fill="#ff9c9c" opacity=".35"/><ellipse cx="124" cy="146" rx="9" ry="5" fill="#ff9c9c" opacity=".35"/>`;
  if (k === 'hal') s += `<path d="M68 112 Q100 104 132 112" fill="none" stroke="#b89c84" stroke-width="1.5"/><path d="M78 160 L84 164 M122 160 L116 164" stroke="#b89c84" stroke-width="1.4"/>`;
  const eyeY = 128;
  if (mood === 'h') s += `<path d="M73 ${eyeY + 2} Q82 ${eyeY - 8} 91 ${eyeY + 2}" fill="none" stroke="#2a1c14" stroke-width="6" stroke-linecap="round"/><path d="M109 ${eyeY + 2} Q118 ${eyeY - 8} 127 ${eyeY + 2}" fill="none" stroke="#2a1c14" stroke-width="6" stroke-linecap="round"/>`;
  else if (mood === 's') s += `<circle cx="82" cy="${eyeY}" r="5.5" fill="#2a1c14"/><circle cx="118" cy="${eyeY}" r="5.5" fill="#2a1c14"/><path d="M72 ${eyeY - 12} L92 ${eyeY - 8} M128 ${eyeY - 12} L108 ${eyeY - 8}" stroke="#2a1c14" stroke-width="5" stroke-linecap="round"/>`;
  else if (mood === 'o') s += `<circle cx="82" cy="${eyeY}" r="9" fill="#fff" stroke="#2a1c14" stroke-width="5"/><circle cx="118" cy="${eyeY}" r="9" fill="#fff" stroke="#2a1c14" stroke-width="5"/><circle cx="82" cy="${eyeY}" r="4.5" fill="#2a1c14"/><circle cx="118" cy="${eyeY}" r="4.5" fill="#2a1c14"/>`;
  else if (mood === 'a') s += `<circle cx="82" cy="${eyeY}" r="5.5" fill="#2a1c14"/><circle cx="118" cy="${eyeY}" r="5.5" fill="#2a1c14"/><path d="M71 ${eyeY - 10} L92 ${eyeY - 14} M129 ${eyeY - 10} L108 ${eyeY - 14}" stroke="#2a1c14" stroke-width="5" stroke-linecap="round"/>`;
  else s += `<ellipse cx="82" cy="${eyeY}" rx="5.5" ry="6.5" fill="#2a1c14"/><ellipse cx="118" cy="${eyeY}" rx="5.5" ry="6.5" fill="#2a1c14"/><circle cx="83.5" cy="${eyeY - 2}" r="2.2" fill="#fff"/><circle cx="119.5" cy="${eyeY - 2}" r="2.2" fill="#fff"/>`;
  const mouth = { n: `<path d="M90 156 Q100 160 110 156" fill="none" stroke="#7a3a2a" stroke-width="5" stroke-linecap="round"/>`, h: `<path d="M86 152 Q100 168 114 152 Z" fill="#a8483a" stroke="#7a3a2a" stroke-width="2" stroke-linejoin="round"/>`,
    s: `<path d="M90 162 Q100 152 110 162" fill="none" stroke="#7a3a2a" stroke-width="5" stroke-linecap="round"/>`, o: `<ellipse cx="100" cy="158" rx="7" ry="8" fill="#8a3a2e"/>`, a: `<path d="M90 158 L110 158" stroke="#7a3a2a" stroke-width="6" stroke-linecap="round"/>` };
  s += mouth[mood] || mouth.n;
  return s + '</svg>';
}


// 도트 변환: SVG를 작은 캔버스에 그린 뒤 색을 줄이고 윤곽선을 둘러 PNG로 만든다
const PX = {}, PXE = {};
function quant(d, step) { for (let i = 0; i < d.length; i += 4) { d[i + 3] = d[i + 3] > 110 ? 255 : 0; if (d[i + 3]) { d[i] = Math.min(255, Math.round(d[i] / step) * step); d[i + 1] = Math.min(255, Math.round(d[i + 1] / step) * step); d[i + 2] = Math.min(255, Math.round(d[i + 2] / step) * step); } } }
function outline(x, w, h, col) {
  const im = x.getImageData(0, 0, w, h), d = im.data, src = new Uint8ClampedArray(d);
  const A = (px, py) => px < 0 || py < 0 || px >= w || py >= h ? 0 : src[(py * w + px) * 4 + 3];
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    if (A(px, py)) continue;
    if (A(px - 1, py) || A(px + 1, py) || A(px, py - 1) || A(px, py + 1)) { const i = (py * w + px) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = 255; }
  }
  x.putImageData(im, 0, 0);
}
const PW = 80, PH = 128;
function pixelize(img) {
  const c = document.createElement('canvas'); c.width = PW + 2; c.height = PH + 2; const x = c.getContext('2d');
  x.imageSmoothingEnabled = true; x.drawImage(img, 1, 1, PW, PH);
  const im = x.getImageData(0, 0, c.width, c.height); quant(im.data, 34); x.putImageData(im, 0, 0);
  outline(x, c.width, c.height, [26, 16, 22]);
  return c.toDataURL();
}
const pxReady = (async () => {
  const jobs = [];
  for (const k in CH) for (const m of ['n', 'h', 's', 'o', 'a']) jobs.push(new Promise(res => {
    const img = new Image(); img.onload = () => { PX[k + m] = pixelize(img); res(); }; img.onerror = res;
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(portraitSvg(k, m));
  }));
  await Promise.all(jobs);
})();
function portrait(k, mood = 'n') { return `<img class="px" src="${PX[k + mood] || PX[k + 'n'] || ''}" draggable="false">`; }

// 이모지도 도트로: 작은 캔버스에 그린 뒤 색을 줄이고 윤곽선을 둘러 준다
function pxeCanvas(ch) {
  if (PXE[ch]) return PXE[ch];
  const S = 20, c = document.createElement('canvas'); c.width = c.height = S + 2; const x = c.getContext('2d');
  x.font = `${S - 3}px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(ch, (S + 2) / 2, (S + 2) / 2 + 1);
  const im = x.getImageData(0, 0, S + 2, S + 2); quant(im.data, 48); x.putImageData(im, 0, 0); outline(x, S + 2, S + 2, [26, 16, 22]);
  return PXE[ch] = c;
}
function pxe(ch, cls = '') { return `<img class="pxe ${cls}" src="${pxeCanvas(ch).toDataURL()}" draggable="false">`; }

// ───────────────────────── 배경 ─────────────────────────
const bgc = $('bg'), g = bgc.getContext('2d');
let BG = 'hyeol', bgT = 0, flash = 0;
const BW = 320; let BS = 1;
function fitBg() { bgc.width = BW; bgc.height = Math.max(180, Math.round(BW * innerHeight / innerWidth)); BS = BW / 1280; }
addEventListener('resize', fitBg); fitBg();
const BGS = {
  hyeol: { sky: ['#f6c9a0', '#7a8fc0'], gnd: '#2f4a2c', sun: [0.7, 0.42, '#ffe9b0'], mt: '#4d5f73', holes: 1, trees: 1 },
  forest: { sky: ['#bfe3f0', '#8fc3d6'], gnd: '#3a6a34', sun: [0.2, 0.2, '#fff6c8'], mt: '#5f8a8a', trees: 2 },
  sea: { sky: ['#9fd8f0', '#e8f4f6'], gnd: '#1f6a96', sun: [0.75, 0.22, '#fffbe0'], sea: 1, far: '#5d8fa8' },
  shore: { sky: ['#4a3a80', '#f09a6a'], gnd: '#d9bf86', sun: [0.5, 0.62, '#ffb868'], sea: 1, sand: 1, box: 1, dusk: 1 },
  night: { sky: ['#0a1030', '#26346a'], gnd: '#1b2a1c', stars: 1, moon: 1, fire: 1, mt: '#1a2440', trees: 1 },
  field: { sky: ['#a8dcf4', '#f2f6dc'], gnd: '#8aa84a', sun: [0.82, 0.18, '#fffbd0'], mt: '#6d9a8a', field: 1 },
  storm: { sky: ['#1c2230', '#4a5568'], gnd: '#143a56', sea: 1, storm: 1 },
  dawn: { sky: ['#ffd9a0', '#7fb0d8'], gnd: '#6a9a4a', sun: [0.5, 0.5, '#fff0c0'], mt: '#5a7a8a', oreum: 1 },
};
function drawBg(t) {
  g.setTransform(BS, 0, 0, BS, 0, 0); const W = 1280, H = bgc.height / BS, d = BGS[BG] || BGS.hyeol, hz = H * 0.52;
  const sk = g.createLinearGradient(0, 0, 0, hz); sk.addColorStop(0, d.sky[0]); sk.addColorStop(1, d.sky[1]); g.fillStyle = sk; g.fillRect(0, 0, W, H);
  if (d.stars) { g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { const x = (i * 97 % 100) / 100 * W, y = (i * 53 % 100) / 100 * hz * 0.9; g.globalAlpha = 0.4 + 0.5 * Math.abs(Math.sin(t + i)); g.fillRect(x, y, 5, 5); } g.globalAlpha = 1; }
  if (d.moon) { g.fillStyle = '#fff6d0'; g.beginPath(); g.arc(W * 0.8, H * 0.18, 34, 0, 7); g.fill(); g.fillStyle = '#26346a'; g.beginPath(); g.arc(W * 0.8 + 14, H * 0.18 - 6, 30, 0, 7); g.fill(); }
  if (d.sun) { const gr = g.createRadialGradient(W * d.sun[0], H * d.sun[1], 6, W * d.sun[0], H * d.sun[1], 160); gr.addColorStop(0, d.sun[2]); gr.addColorStop(0.2, d.sun[2]); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.beginPath(); g.arc(W * d.sun[0], H * d.sun[1], 160, 0, 7); g.fill(); }
  // 구름
  if (!d.stars) { g.fillStyle = d.storm ? 'rgba(30,36,48,.9)' : 'rgba(255,255,255,.6)'; for (let i = 0; i < 5; i++) { const cx = ((i * 0.27 + t * 0.006 * (i + 1)) % 1.3 - 0.15) * W, cy = H * (0.1 + i * 0.07); g.beginPath(); g.ellipse(cx, cy, 90, d.storm ? 34 : 20, 0, 0, 7); g.ellipse(cx + 50, cy + 8, 70, d.storm ? 28 : 16, 0, 0, 7); g.fill(); } }
  // 한라산 / 먼 산
  if (d.mt) { g.fillStyle = d.mt; g.beginPath(); g.moveTo(0, hz); g.lineTo(W * 0.18, hz - 70); g.lineTo(W * 0.42, hz - 150); g.quadraticCurveTo(W * 0.5, hz - 172, W * 0.58, hz - 150); g.lineTo(W * 0.82, hz - 60); g.lineTo(W, hz); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.18)'; g.beginPath(); g.moveTo(W * 0.42, hz - 150); g.quadraticCurveTo(W * 0.5, hz - 172, W * 0.58, hz - 150); g.lineTo(W * 0.54, hz - 130); g.lineTo(W * 0.46, hz - 134); g.fill(); }
  // 지면 / 바다
  if (d.sea) {
    const sg = g.createLinearGradient(0, hz, 0, H); sg.addColorStop(0, d.dusk ? '#c0707a' : d.storm ? '#27475f' : '#4aa0c8'); sg.addColorStop(1, d.dusk ? '#4a3a70' : d.storm ? '#10283c' : d.gnd); g.fillStyle = sg; g.fillRect(0, hz, W, H - hz);
    g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 5;
    const amp = d.storm ? 16 : 5, sp = d.storm ? 2.4 : 1;
    for (let r = 0; r < 9; r++) { const y = hz + 14 + r * (H - hz) / 11; g.beginPath(); for (let x = 0; x <= W; x += 24) { const yy = y + Math.sin(x * 0.02 + t * sp + r) * amp * (0.4 + r * 0.15); x ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); }
    if (d.sand) { g.fillStyle = d.gnd; g.beginPath(); g.moveTo(0, H * 0.74); g.quadraticCurveTo(W * 0.5, H * 0.66, W, H * 0.78); g.lineTo(W, H); g.lineTo(0, H); g.fill(); }
  } else { g.fillStyle = d.gnd; g.fillRect(0, hz, W, H - hz); const gg = g.createLinearGradient(0, hz, 0, H); gg.addColorStop(0, 'rgba(255,255,255,.15)'); gg.addColorStop(1, 'rgba(0,0,0,.25)'); g.fillStyle = gg; g.fillRect(0, hz, W, H - hz); }
  if (d.oreum) { for (const [x, r, c] of [[0.15, 150, '#7fae54'], [0.82, 190, '#6f9f4a'], [0.5, 120, '#86b45c']]) { g.fillStyle = c; g.beginPath(); g.ellipse(W * x, hz + 6, r, r * 0.34, 0, Math.PI, 0); g.fill(); } }
  if (d.field) { g.strokeStyle = 'rgba(80,56,24,.6)'; g.lineWidth = 7; for (let i = 0; i < 9; i++) { const y = hz + 20 + i * (H - hz) / 10; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y + 14); g.stroke(); } g.fillStyle = 'rgba(255,255,255,.4)'; for (let i = 0; i < 30; i++) g.fillRect((i * 131 % 100) / 100 * W, hz + 20 + (i * 71 % 100) / 100 * (H - hz - 30), 6, 6); }
  if (d.trees) { for (let i = 0; i < 14; i++) { const x = ((i * 0.083 + (d.trees === 2 ? 0.02 : 0.0)) % 1) * W, y = hz + 10 + (i % 3) * 26, h = 90 + (i * 37 % 60); g.fillStyle = d.stars ? '#0c1a12' : '#244a26'; g.beginPath(); g.moveTo(x, y - h); g.lineTo(x - 34, y); g.lineTo(x + 34, y); g.fill(); g.fillStyle = '#3a2a1a'; g.fillRect(x - 4, y, 8, 18); } }
  if (d.holes) { for (const [x, y] of [[0.5, 0.78], [0.3, 0.84], [0.7, 0.84]]) { g.fillStyle = '#0d0a08'; g.beginPath(); g.ellipse(W * x, H * y, 64, 18, 0, 0, 7); g.fill(); const bm = g.createLinearGradient(0, H * y, 0, H * y - 240); bm.addColorStop(0, 'rgba(255,230,160,.45)'); bm.addColorStop(1, 'rgba(255,230,160,0)'); g.fillStyle = bm; g.beginPath(); g.moveTo(W * x - 50, H * y); g.lineTo(W * x - 18, H * y - 240); g.lineTo(W * x + 18, H * y - 240); g.lineTo(W * x + 50, H * y); g.fill(); } }
  if (d.box) { const bx = W * 0.5, by = H * 0.76; g.fillStyle = 'rgba(0,0,0,.25)'; g.beginPath(); g.ellipse(bx, by + 30, 90, 16, 0, 0, 7); g.fill(); g.fillStyle = '#5c3d7a'; g.fillRect(bx - 70, by - 40, 140, 66); g.fillStyle = '#7a52a0'; g.fillRect(bx - 70, by - 40, 140, 20); g.strokeStyle = '#e6c46a'; g.lineWidth = 4; g.strokeRect(bx - 70, by - 40, 140, 66); g.fillStyle = '#e6c46a'; g.fillRect(bx - 7, by - 24, 14, 18); const gl = g.createRadialGradient(bx, by - 10, 4, bx, by - 10, 200); gl.addColorStop(0, `rgba(210,160,255,${0.35 + 0.15 * Math.sin(t * 2)})`); gl.addColorStop(1, 'rgba(210,160,255,0)'); g.fillStyle = gl; g.beginPath(); g.arc(bx, by - 10, 200, 0, 7); g.fill(); }
  if (d.fire) { const fx = W * 0.5, fy = H * 0.8; const gl = g.createRadialGradient(fx, fy - 20, 6, fx, fy - 20, 300); gl.addColorStop(0, 'rgba(255,170,70,.5)'); gl.addColorStop(1, 'rgba(255,120,40,0)'); g.fillStyle = gl; g.beginPath(); g.arc(fx, fy - 20, 300, 0, 7); g.fill(); g.font = `${50 + Math.sin(t * 9) * 3}px "Segoe UI Emoji",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('🔥', fx, fy - 14); }
  if (d.storm) { if (Math.random() < 0.006) flash = 1; if (flash > 0) { g.fillStyle = `rgba(255,255,255,${flash * 0.5})`; g.fillRect(0, 0, W, H); flash -= 0.06; } g.strokeStyle = 'rgba(190,215,240,.6)'; g.lineWidth = 4; g.beginPath(); for (let i = 0; i < 90; i++) { const x = (i * 53 % 100) / 100 * W + (t * 300 % W) * 0.1, y = ((i * 37 % 100) / 100 * H + t * 800) % H; g.moveTo(x, y); g.lineTo(x - 9, y + 26); } g.stroke(); }
  if (d.dusk) { g.fillStyle = 'rgba(120,40,90,.12)'; g.fillRect(0, 0, W, H); }
  // 대사창 가독을 위한 아래쪽 어둡게
  const vg = g.createLinearGradient(0, H * 0.6, 0, H); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = vg; g.fillRect(0, H * 0.6, W, H * 0.4);
}
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function posterize() {
  const w = bgc.width, h = bgc.height, im = g.getImageData(0, 0, w, h), d = im.data, L = 10, st = 255 / (L - 1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, th = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) * st * 0.6;
    d[i] = Math.round(clamp(d[i] + th, 0, 255) / st) * st; d[i + 1] = Math.round(clamp(d[i + 1] + th, 0, 255) / st) * st; d[i + 2] = Math.round(clamp(d[i + 2] + th, 0, 255) / st) * st;
  }
  g.setTransform(1, 0, 0, 1, 0, 0); g.putImageData(im, 0, 0);
}
let lastBg = 0;
(function loop(now) { requestAnimationFrame(loop); if (now - lastBg < 66) return; lastBg = now; bgT = now / 1000; drawBg(bgT); posterize(); })(0);
function setBg(k) { BG = k; }

// ───────────────────────── 대사 · 선택 ─────────────────────────
const slots = { L: document.querySelector('.slot.L'), C: document.querySelector('.slot.C'), R: document.querySelector('.slot.R') };
const castState = { L: null, C: null, R: null };
function cast(map, moods = {}) {
  for (const pos of ['L', 'C', 'R']) {
    const k = map[pos] || null, el = slots[pos];
    if (k && (castState[pos] !== k || castState[pos + 'm'] !== (moods[pos] || 'n'))) { el.innerHTML = portrait(k, moods[pos] || 'n'); }
    castState[pos] = k; castState[pos + 'm'] = moods[pos] || 'n';
    el.classList.toggle('on', !!k); el.classList.remove('dim', 'talk');
  }
}
function setMood(k, mood) { for (const pos of ['L', 'C', 'R']) if (castState[pos] === k) { slots[pos].innerHTML = portrait(k, mood); castState[pos + 'm'] = mood; } }
function focusOn(k) {
  for (const pos of ['L', 'C', 'R']) { const el = slots[pos]; if (!castState[pos]) continue; el.classList.toggle('dim', !!k && castState[pos] !== k); el.classList.toggle('talk', castState[pos] === k); }
}

let typing = null, waiter = null, autoT = 0;
function say(who, text, opts = {}) {
  return new Promise(res => {
    const k = BY_NAME[who];
    $('name').style.display = who ? 'block' : 'none';
    if (who) { $('name').textContent = who; $('name').style.background = (k && CH[k].col) || '#6b4a22'; }
    $('text').className = who ? '' : 'nar';
    if (k) { if (opts.mood) setMood(k, opts.mood); focusOn(k); } else focusOn(null);
    const el = $('text'); el.textContent = ''; $('next').style.visibility = 'hidden';
    let i = 0; clearTimeout(autoT);
    const finish = () => { clearInterval(typing); typing = null; el.textContent = text; $('next').style.visibility = 'visible'; if (VN.adv) autoT = setTimeout(() => { if (waiter) waiter(); }, 1300 + text.length * 55); };
    if (VN.auto) { finish(); waiter = () => { }; setTimeout(res, 0); return; }
    typing = setInterval(() => { i += VN.fast ? 4 : 1; if (i >= text.length) { finish(); return; } el.textContent = text.slice(0, i); }, 28);
    waiter = () => { if (typing) { finish(); return false; } waiter = null; res(); return true; };
  });
}
const nar = t => say('', t);
function advance() { if (waiter) waiter(); }
$('box').addEventListener('click', advance);
$('cast').addEventListener('click', advance);
addEventListener('keydown', e => {
  if (e.key === ' ' || e.key === 'Enter') { if ($('mg').classList.contains('show') || $('title').classList.contains('show')) return; e.preventDefault(); advance(); }
  if (e.key === 'Control') VN.fast = true;
});
addEventListener('keyup', e => { if (e.key === 'Control') VN.fast = false; });

function choose(q, opts) {
  return new Promise(res => {
    const box = $('choices'); box.innerHTML = `<div class="q serif">${q}</div>`;
    if (VN.auto) { res(0); return; }
    opts.forEach((o, i) => {
      const b = document.createElement('button'); b.className = 'ch serif';
      b.innerHTML = o.t + (o.s ? `<small>${o.s}</small>` : ''); b.onclick = () => { box.classList.remove('show'); res(i); };
      box.appendChild(b);
    });
    box.classList.add('show');
  });
}
let heartT;
function heart(msg) {
  const h = $('heart'); h.textContent = msg; h.classList.add('show'); clearTimeout(heartT); heartT = setTimeout(() => h.classList.remove('show'), 2600);
}
async function fade(inMs = 700) { $('fade').classList.add('on'); await sleep(VN.auto ? 0 : inMs); }
async function unfade() { $('fade').classList.remove('on'); await sleep(VN.auto ? 0 : 500); }
async function chapter(a, b) {
  await fade(); cast({}); $('box').style.visibility = 'hidden'; $('hudCh').innerHTML = `<b>${a}</b> ${b}`;
  const c = $('chap'); c.children[0].textContent = a; c.children[1].textContent = b; c.style.display = 'flex'; await sleep(VN.auto ? 0 : 2300); c.style.display = 'none';
  $('box').style.visibility = 'visible';
}

// ───────────────────────── 미니게임 ─────────────────────────
let mgDone = null;
function mgOpen(title, hint) { $('mgTitle').textContent = title; $('mgHint').innerHTML = hint; $('mgInfo').textContent = ''; $('mgArea').innerHTML = ''; $('mg').classList.add('show'); }
function mgClose(score) { $('mg').classList.remove('show'); const d = mgDone; mgDone = null; if (d) d(clamp(score, 0, 1)); }
$('mgSkip').onclick = () => { if (mgStop) mgStop(); mgClose(0.6); };
let mgStop = null;
function play(kind, cfg = {}) {
  if (VN.auto) return Promise.resolve(0.7);
  return new Promise(res => { mgDone = res; ({ timing: mgTiming, fish: mgFish, farm: mgFarm, storm: mgStorm })[kind](cfg); });
}

// 타이밍: 움직이는 표시가 초록 구간에 있을 때 쏜다
function mgTiming(c) {
  mgOpen(c.title, c.hint);
  const area = $('mgArea'); area.innerHTML = `<div class="big" id="tIcon">${pxe(c.icon)}</div><div class="tbar"><div class="zone" id="tZone"></div><div class="mk" id="tMk"></div></div><button class="btn play" id="tBtn">${c.btn}</button>`;
  let round = 0, hits = 0, pos = 0, dir = 1, raf, last = performance.now(), locked = false;
  const zw = c.zone, speed = c.speed;
  const newZone = () => { const z = rnd(0.12, 1 - 0.12 - zw); $('tZone').style.left = z * 100 + '%'; $('tZone').style.width = zw * 100 + '%'; return z; };
  let z0 = newZone();
  const info = () => $('mgInfo').textContent = `${round + 1}/${c.rounds}번째 · 명중 ${hits}`;
  info();
  const tick = now => { const dt = (now - last) / 1000; last = now; pos += dir * speed * dt * (1 + round * 0.18); if (pos > 1) { pos = 1; dir = -1; } if (pos < 0) { pos = 0; dir = 1; } $('tMk').style.left = pos * 100 + '%'; raf = requestAnimationFrame(tick); };
  raf = requestAnimationFrame(tick);
  const shoot = () => {
    if (locked) return; locked = true;
    const hit = pos >= z0 && pos <= z0 + zw; if (hit) hits++;
    const ic = $('tIcon'); ic.innerHTML = pxe(hit ? c.hitIcon : '💨'); ic.classList.add('pop'); setTimeout(() => ic.classList.remove('pop'), 200);
    round++;
    setTimeout(() => {
      if (round >= c.rounds) { stop(); mgClose(hits / c.rounds); return; }
      ic.innerHTML = pxe(c.icon); z0 = newZone(); locked = false; info();
    }, 700);
  };
  const keyH = e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); shoot(); } };
  const stop = () => { cancelAnimationFrame(raf); removeEventListener('keydown', keyH); mgStop = null; };
  mgStop = stop; $('tBtn').onclick = shoot; addEventListener('keydown', keyH);
}
const rnd = (a, b) => a + Math.random() * (b - a);

// 낚시: 누르고 있으면 낚싯줄 칸이 올라가 물고기를 따라간다
function mgFish(c) {
  mgOpen(c.title, c.hint);
  const area = $('mgArea'); area.innerHTML = '<canvas id="fishC" width="140" height="165"></canvas>';
  const cv = $('fishC'), x = cv.getContext('2d'); x.imageSmoothingEnabled = false;
  let fy = 150, ft = 150, bar = 200, vel = 0, prog = 30, timeLeft = 24, hold = false, raf, last = performance.now();
  const bh = c.bar;
  const dn = e => { hold = true; }, up = () => { hold = false; };
  const kd = e => { if (e.key === ' ') { e.preventDefault(); hold = true; } }, ku = e => { if (e.key === ' ') hold = false; };
  cv.addEventListener('mousedown', dn); addEventListener('mouseup', up); cv.addEventListener('touchstart', e => { e.preventDefault(); hold = true; }); cv.addEventListener('touchend', up);
  addEventListener('keydown', kd); addEventListener('keyup', ku);
  let nextT = 0;
  const stop = () => { cancelAnimationFrame(raf); removeEventListener('mouseup', up); removeEventListener('keydown', kd); removeEventListener('keyup', ku); mgStop = null; };
  mgStop = stop;
  const tick = now => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; timeLeft -= dt; nextT -= dt;
    if (nextT <= 0) { ft = rnd(40, 290); nextT = rnd(0.6, 1.6); }
    fy += (ft - fy) * Math.min(1, dt * 2.4);
    vel += (hold ? -420 : 340) * dt; vel = clamp(vel, -230, 230); bar += vel * dt;
    if (bar < 0) { bar = 0; vel = 0; } if (bar > 330 - bh) { bar = 330 - bh; vel = 0; }
    const inside = fy > bar && fy < bar + bh; prog += (inside ? 22 : -13) * dt; prog = clamp(prog, 0, 100);
    x.setTransform(0.5, 0, 0, 0.5, 0, 0); x.clearRect(0, 0, 280, 330);
    for (const [y0, col] of [[0, '#3c86ae'], [90, '#34799e'], [180, '#2a6688'], [260, '#1f5575']]) { x.fillStyle = col; x.fillRect(0, y0, 280, 90); }
    x.fillStyle = inside ? 'rgba(130,240,130,.5)' : 'rgba(255,255,255,.28)'; x.fillRect(60, bar, 100, bh); x.strokeStyle = '#fff'; x.lineWidth = 2; x.strokeRect(60, bar, 100, bh);
    x.drawImage(pxeCanvas('🐟'), 88, fy - 22, 44, 44);
    x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(220, 20, 22, 290); x.fillStyle = prog > 66 ? '#7be07b' : prog > 33 ? '#f0d070' : '#e07060'; x.fillRect(220, 310 - prog * 2.9, 22, prog * 2.9);
    x.strokeStyle = '#fff'; x.strokeRect(220, 20, 22, 290);
    $('mgInfo').textContent = `남은 시간 ${Math.max(0, timeLeft).toFixed(0)}초`;
    if (prog >= 100) { stop(); mgClose(1); return; }
    if (timeLeft <= 0) { stop(); mgClose(prog / 100 * 0.9); return; }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

// 농사: 반짝이는 흙에 씨앗을 심고 돌은 피한다
function mgFarm(c) {
  mgOpen(c.title, c.hint);
  const area = $('mgArea'); area.innerHTML = '<div class="grid" id="fg"></div>';
  const cells = []; for (let i = 0; i < 12; i++) { const d = document.createElement('div'); d.className = 'cell'; d.dataset.i = i; $('fg').appendChild(d); cells.push({ el: d, st: 0, t: 0 }); }
  let planted = 0, time = 22, spawn = 0, iv;
  const goal = c.goal;
  $('fg').onclick = e => {
    const el = e.target.closest('.cell'); if (!el) return; const cell = cells[+el.dataset.i];
    if (cell.st === 1) { cell.st = 3; planted++; el.className = 'cell done'; el.textContent = '🌱'; }
    else if (cell.st === 2) { cell.st = 0; el.className = 'cell'; el.innerHTML = ''; planted = Math.max(0, planted - 1); $('mgInfo').textContent = '돌을 건드렸다! (−1)'; }
  };
  const stop = () => { clearInterval(iv); mgStop = null; }; mgStop = stop;
  iv = setInterval(() => {
    time -= 0.1; spawn -= 0.1;
    cells.forEach(cl => { if ((cl.st === 1 || cl.st === 2) && (cl.t -= 0.1) <= 0) { cl.st = 0; cl.el.className = 'cell'; cl.el.innerHTML = ''; } });
    if (spawn <= 0) {
      spawn = rnd(0.35, 0.7); const free = cells.filter(cl => cl.st === 0);
      if (free.length) { const cl = free[Math.random() * free.length | 0]; cl.st = Math.random() < 0.72 ? 1 : 2; cl.t = c.life; cl.el.className = 'cell ' + (cl.st === 1 ? 'spot' : 'stone'); cl.el.innerHTML = pxe(cl.st === 1 ? '✨' : '🪨'); }
    }
    if ($('mgInfo').textContent.startsWith('돌') && Math.random() < 0.06) $('mgInfo').textContent = '';
    if (!$('mgInfo').textContent.startsWith('돌')) $('mgInfo').textContent = `심은 씨앗 ${planted}/${goal} · 남은 시간 ${Math.max(0, time).toFixed(0)}초`;
    if (time <= 0 || planted >= goal + 2) { stop(); mgClose(planted / goal); }
  }, 100);
}

// 폭풍: 나타나는 방향대로 노를 젓는다(←↑→↓ 또는 WASD)
function mgStorm(c) {
  mgOpen(c.title, c.hint);
  const area = $('mgArea');
  area.innerHTML = `<div class="big" id="sArrow"></div><div class="rbar"><b id="sBar"></b></div><div class="pad"><span></span><button data-d="U">↑</button><span></span><button data-d="L">←</button><button data-d="D">↓</button><button data-d="R">→</button></div>`;
  const ICON = { U: '⬆️', D: '⬇️', L: '⬅️', R: '➡️' }, KEY = { arrowup: 'U', w: 'U', arrowdown: 'D', s: 'D', arrowleft: 'L', a: 'L', arrowright: 'R', d: 'R' };
  const N = c.count; let idx = 0, miss = 0, cur, t0, iv, locked = false;
  const next = () => { if (idx >= N) { stop(); mgClose(1 - miss / N); return; } cur = 'UDLR'[Math.random() * 4 | 0]; $('sArrow').innerHTML = pxe(ICON[cur]); t0 = performance.now(); locked = false; $('mgInfo').textContent = `${idx + 1}/${N} · 놓친 횟수 ${miss}`; };
  const answer = d => { if (locked) return; locked = true; if (d !== cur) { miss++; $('sArrow').innerHTML = pxe('💦'); } else $('sArrow').innerHTML = pxe('🌊'); idx++; setTimeout(next, 220); };
  const kh = e => { const d = KEY[e.key.toLowerCase()]; if (d) { e.preventDefault(); answer(d); } };
  const stop = () => { clearInterval(iv); removeEventListener('keydown', kh); mgStop = null; }; mgStop = stop;
  addEventListener('keydown', kh);
  area.querySelectorAll('.pad button').forEach(b => b.onclick = () => answer(b.dataset.d));
  iv = setInterval(() => { if (locked) return; const f = 1 - (performance.now() - t0) / c.time; $('sBar').style.width = Math.max(0, f * 100) + '%'; if (f <= 0) { miss++; locked = true; idx++; $('sArrow').innerHTML = pxe('💦'); setTimeout(next, 220); } }, 40);
  next();
}
