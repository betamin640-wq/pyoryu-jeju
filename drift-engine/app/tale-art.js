// 표류: 표해록 '떠돌다 생긴 일' 문장마다 그 장면을 그린 작은 삽화 (수묵담채: 옅은 먹 번짐 바탕에 소재만 담채)
// DriftArt.draw({ art, where, night, eve, kind }, uid, label) → <figure>…</figure>
// 배경(바닷가·먼바다·섬·하천·오름·하늘) × 하늘(낮·해 질 녘·밤) 위에 문장마다 정해진 소재를 얹는다.
// 한지 바탕에 먹 선을 붓처럼 살짝 떨게 하고, 색은 '섬 전체' 지도(scene.js)의 바다·풀·현무암·억새 빛을 옅게 펴 바른다.
(function (root) {
  var W = 330, H = 140;
  var INK = '#2A2520', PAPER = '#F3ECDD', RED = '#A8382B', OCH = '#C9A24E', GRN = '#6E7C48',
    ORG = '#D7783A', SIL = '#C8D2D8', SAND = '#B29E74', ROCK = '#34322E', SNOW = '#F4EEDD',
    SEA1 = '#3E5C68', SEA2 = '#223646', EOK = '#988652', TURF = '#3E4A2A';

  function f(n) { return Math.round(n * 10) / 10; }
  function at(o, k, d) { return o && o[k] != null ? o[k] : d; }
  // ---------- 붓 ----------
  // 선을 일정한 굵기로 긋지 않고, 붓처럼 눌러 시작해 굵어졌다가 끝이 빠지는 먹 획(채운 도형)으로 바꾼다.
  // 브라우저에서 path 길이를 재어 점을 찍고, 진행 방향의 양옆으로 굵기만큼 벌려 윤곽을 만든다.
  var MEAS = null, BRUSH = false, BRR = Math.random, WF = '';
  function meas() {
    if (MEAS !== null) return MEAS;
    MEAS = false;
    try {
      if (typeof document !== 'undefined' && document.createElementNS) {
        var NS = 'http://www.w3.org/2000/svg', sv = document.createElementNS(NS, 'svg'), pa = document.createElementNS(NS, 'path');
        sv.setAttribute('width', '0'); sv.setAttribute('height', '0'); sv.setAttribute('aria-hidden', 'true');
        sv.style.position = 'absolute'; sv.style.visibility = 'hidden'; sv.style.pointerEvents = 'none';
        sv.appendChild(pa); (document.body || document.documentElement).appendChild(sv);
        pa.setAttribute('d', 'M0 0L10 0'); if (pa.getTotalLength() > 9) MEAS = pa;
      }
    } catch (e) { MEAS = false; }
    return MEAS;
  }
  // 붓 누름: 시작은 눌러서 뭉툭, 1/8 지점에서 가장 굵고, 끝 30%에서 빠진다 (닫힌 윤곽은 덜 빠짐)
  function prof(t, closed) {
    if (t < 0.12) return 0.62 + 4.3 * t;
    if (t < 0.7) return 1.14 - (t - 0.12) * 0.5;
    var e = closed ? 0.35 : 0.06;
    return e + (0.85 - e) * Math.pow(Math.max(0, 1 - (t - 0.7) / 0.3), 0.7);
  }
  function brushD(d, w) {
    var M = meas(); if (!M) return null;
    var subs = d.match(/M[^M]*/g); if (!subs) return null;
    var out = '', ring = '', hw0 = Math.max(0.2, w / 2);
    subs.forEach(function (sd) {
      M.setAttribute('d', sd);
      var L = 0; try { L = M.getTotalLength(); } catch (e) { return; }
      if (!(L > 0.6)) { var q = M.getPointAtLength(0), r = hw0 * 1.1; out += 'M' + f(q.x - r) + ' ' + f(q.y) + 'a' + f(r) + ' ' + f(r) + ' 0 1 0 ' + f(2 * r) + ' 0a' + f(r) + ' ' + f(r) + ' 0 1 0 ' + f(-2 * r) + ' 0z'; return; }
      var n = Math.max(5, Math.min(48, Math.round(L / 1.6))), pts = [], i;
      for (i = 0; i <= n; i++) pts.push(M.getPointAtLength(L * i / n));
      var closed = Math.abs(pts[0].x - pts[n].x) + Math.abs(pts[0].y - pts[n].y) < 0.6;
      var ph = BRR() * 6.28, amp = 0.08 + BRR() * 0.14, lp = [], rp = [], tx0 = 0, ty0 = 0, tx1 = 0, ty1 = 0, h0 = 0, h1 = 0;
      for (i = 0; i <= n; i++) {
        var a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)], dx = b.x - a.x, dy = b.y - a.y, ln = Math.sqrt(dx * dx + dy * dy) || 1;
        dx /= ln; dy /= ln;
        var t = i / n, hw = hw0 * prof(t, closed) * (1 + amp * Math.sin(t * 7.3 + ph));
        lp.push(f(pts[i].x - dy * hw) + ' ' + f(pts[i].y + dx * hw));
        rp.unshift(f(pts[i].x + dy * hw) + ' ' + f(pts[i].y - dx * hw));
        if (i === 0) { tx0 = dx; ty0 = dy; h0 = hw; }
        if (i === n) { tx1 = dx; ty1 = dy; h1 = hw; }
      }
      // 끝: 둥글게 빠지는 붓끝 / 시작: 눌러 찍은 뭉툭한 머리
      var seg = 'M' + lp.join('L') + 'Q' + f(pts[n].x + tx1 * h1 * 1.2) + ' ' + f(pts[n].y + ty1 * h1 * 1.2) + ' ' + rp[0] + 'L' + rp.slice(1).join('L') +
        'Q' + f(pts[0].x - tx0 * h0 * 1.3) + ' ' + f(pts[0].y - ty0 * h0 * 1.3) + ' ' + lp[0] + 'z';
      if (closed) ring += seg; else out += seg;
    });
    return { open: out, ring: ring };
  }
  function pRaw(d, o) {
    return '<path d="' + d + '" fill="' + at(o, 'f', 'none') + '"' + (at(o, 'fo') != null ? ' fill-opacity="' + o.fo + '"' : '') + ' stroke="' + at(o, 's', INK) + '" stroke-width="' + at(o, 'w', 1.3) +
      '" stroke-linecap="round" stroke-linejoin="round"' + (at(o, 'op') != null ? ' opacity="' + o.op + '"' : '') +
      (at(o, 'da') ? ' stroke-dasharray="' + o.da + '"' : '') + (at(o, 'flt') ? ' filter="url(#' + o.flt + ')"' : '') + '/>';
  }
  // 칠(담채)은 선보다 조금 비껴 옅게 깔고, 그 위에 먹 획을 얹는다
  // 점선은 길이가 고르지 않은 붓 점찍기로 (돌담·날아간 길)
  function dashD(d, da) {
    var M = meas(), q = String(da).split(/[ ,]+/).map(Number), dl = q[0] || 3, gl = q[1] || dl, out = '';
    (d.match(/M[^M]*/g) || []).forEach(function (sd) {
      M.setAttribute('d', sd);
      var L = M.getTotalLength();
      for (var u = BRR() * gl; u < L; ) {
        var e = Math.min(L, u + dl * (0.6 + BRR() * 0.8)), seg = '';
        for (var v = u; v <= e; v += Math.max(0.8, (e - u) / 4)) { var pt = M.getPointAtLength(v); seg += (seg ? 'L' : 'M') + f(pt.x) + ' ' + f(pt.y); }
        out += seg; u = e + gl * (0.6 + BRR() * 0.8);
      }
    });
    return out;
  }
  function p(d, o) {
    var fill = at(o, 'f', 'none'), st = at(o, 's', INK), w = at(o, 'w', 1.3);
    if (BRUSH && at(o, 'da') && st !== 'none' && fill === 'none' && String(st).indexOf('url(') < 0) {
      var dd = dashD(d, o.da);
      return dd ? p(dd, { s: st, w: w * 1.1, op: at(o, 'op') }) : '';
    }
    if (BRUSH && st !== 'none' && !at(o, 'da') && String(st).indexOf('url(') < 0) {
      var bd = brushD(d, w);
      if (bd !== null) {
        var op = at(o, 'op'), flt = at(o, 'flt'), s = '';
        var A2 = (op != null ? ' opacity="' + op + '"' : '') + (flt ? ' filter="url(#' + flt + ')"' : '');
        if (fill !== 'none') s += '<path d="' + d + '" fill="' + fill + '"' + (String(fill).indexOf('url(') < 0 ? ' fill-opacity=".74"' : '') + ' transform="translate(.5 .4)"' + (op != null ? ' opacity="' + op + '"' : '') + ' filter="url(#' + (flt || WF) + ')"/>';
        if (bd.open) s += '<path d="' + bd.open + '" fill="' + st + '"' + A2 + '/>';
        if (bd.ring) s += '<path d="' + bd.ring + '" fill="' + st + '" fill-rule="evenodd"' + A2 + '/>';
        return s;
      }
    }
    return pRaw(d, o);
  }
  function ellD(x, y, rx, ry) { return 'M' + f(x - rx) + ' ' + f(y) + 'a' + f(rx) + ' ' + f(ry) + ' 0 1 0 ' + f(2 * rx) + ' 0a' + f(rx) + ' ' + f(ry) + ' 0 1 0 ' + f(-2 * rx) + ' 0'; }
  function c(x, y, r, o) {
    if (BRUSH && at(o, 's', 'none') !== 'none') return p(ellD(x, y, r, r), { f: at(o, 'f', 'none'), s: o.s, w: at(o, 'w', 1.2), op: at(o, 'op') });
    return '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r) + '" fill="' + at(o, 'f', 'none') + '" stroke="' + at(o, 's', 'none') +
      '" stroke-width="' + at(o, 'w', 1.2) + '"' + (at(o, 'op') != null ? ' opacity="' + o.op + '"' : '') + '/>';
  }
  function el(x, y, rx, ry, o, rot) {
    if (BRUSH && at(o, 's', 'none') !== 'none') {
      var b = p(ellD(x, y, rx, ry), { f: at(o, 'f', 'none'), s: o.s, w: at(o, 'w', 1.2), op: at(o, 'op') });
      return rot ? '<g transform="rotate(' + rot + ' ' + f(x) + ' ' + f(y) + ')">' + b + '</g>' : b;
    }
    return '<ellipse cx="' + f(x) + '" cy="' + f(y) + '" rx="' + f(rx) + '" ry="' + f(ry) + '" fill="' + at(o, 'f', 'none') + '" stroke="' + at(o, 's', 'none') +
      '" stroke-width="' + at(o, 'w', 1.2) + '"' + (at(o, 'op') != null ? ' opacity="' + o.op + '"' : '') + (rot ? ' transform="rotate(' + rot + ' ' + f(x) + ' ' + f(y) + ')"' : '') + '/>';
  }
  function g(x, y, rot, sc, inner) { return '<g transform="translate(' + f(x) + ' ' + f(y) + ')' + (rot ? ' rotate(' + rot + ')' : '') + (sc && sc !== 1 ? ' scale(' + sc + ')' : '') + '">' + inner + '</g>'; }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
  function rng(seed) { var a = seed || 1; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var q = Math.imul(a ^ a >>> 15, 1 | a); q = q + Math.imul(q ^ q >>> 7, 61 | q) ^ q; return ((q ^ q >>> 14) >>> 0) / 4294967296; }; }
  // 위에서 아래로 번지는 담채 (id는 그림마다 다르게)
  function lg(G, name, stops) {
    var id = name + G.uid;
    G.defs += '<linearGradient id="' + id + '" x1="0" y1="0" x2="0" y2="1">' + stops.map(function (s) { return '<stop offset="' + s[0] + '" stop-color="' + s[1] + '"' + (s[2] != null ? ' stop-opacity="' + s[2] + '"' : '') + '/>'; }).join('') + '</linearGradient>';
    return 'url(#' + id + ')';
  }

  // ---------- 작은 부품 ----------
  // 물결: 끝이 살짝 말리는 붓 자국 (옛 그림의 물결무늬)
  function waveRows(G, y0, y1, col, op) {
    // 산수화의 잔물결: 멀리는 짧고 옅게, 가까이 올수록 길고 굵게 늘어지는 가로 붓질을 띄엄띄엄
    var far = '', near = '', row = 0;
    for (var y = y0 + 2; y <= y1; y += 5 + row * 1.3, row++) {
      var k = (y - y0) / (y1 - y0 + 1);
      for (var x = -10 + G.r() * 30; x < W; ) {
        var len = (10 + k * 46) * (0.5 + G.r()), yy = y + (G.r() - 0.5) * 2, bow = 0.6 + G.r() * (1 + k * 2);
        if (G.r() < 0.7) {
          var seg = 'M' + f(x) + ' ' + f(yy) + 'q' + f(len * 0.3) + ' ' + f(-bow) + ' ' + f(len * 0.55) + ' ' + f(-bow * 0.2) + 't' + f(len * 0.45) + ' ' + f(bow * 0.5);
          if (k < 0.45) far += seg; else near += seg;
        }
        x += len + len * (0.5 + G.r() * 1.6);
      }
    }
    var o = op != null ? op : 0.6;
    return p(far, { s: col || G.wave, w: 0.7, op: o * 0.75 }) + p(near, { s: col || G.wave, w: 1.15, op: o });
  }
  // 병·종이비행기는 지도 장면과 같은 모양·색
  function bottle(G, x, y, rot, sc, dry) {
    var b = p('M-15 -6h18a6 6 0 0 1 6 6a6 6 0 0 1 -6 6h-18a6 6 0 0 1 0 -12z', { f: 'rgba(186,224,196,.85)', s: '#17241c', w: 1.1 }) +
      p('M9 -3.5h7v7h-7', { f: 'rgba(186,224,196,.85)', s: '#17241c', w: 1 }) + p('M16 -3.6h4v7.2h-4z', { f: '#8a6a3e', s: '#17241c', w: 0.8 }) +
      p('M-11 -2.6h12v5.2h-12z', { f: '#efe2bf', s: 'none' });
    if (!dry) b += p('M-20 3q5 -3 10 0t10 0t10 0t10 0', { s: G.wave, w: 1.2, op: 0.9 });
    return g(x, y, rot || -8, sc || 1, b);
  }
  function plane(G, x, y, rot, sc, op) {
    var b = p('M-17 3L17 -7L-4 9Z', { f: '#fbf6e9', s: '#1e170e', w: 1.2 }) + p('M17 -7L-6 4L-4 9Z', { f: '#cfc5ad', s: '#1e170e', w: 1 });
    return '<g opacity="' + (op || 1) + '">' + g(x, y, rot || -6, sc || 1, b) + '</g>';
  }
  function subject(G, x, y, rot, sc) { return G.kind === 'plane' ? plane(G, x, y, rot, sc) : bottle(G, x, y, rot, sc); }
  // ---------- 사람 (풍속화처럼: 작은 머리, 상투·쪽머리, 저고리와 넓은 바지, 소매는 붓 모양) ----------
  // pose: stand, walk, run, arms(두 팔 들기), bend(허리 굽혀 고사리 꺾기), phone(사진 찍기), drum(북채 들기), pull(그물 당기기)
  var SKIN = '#E6CBA4', HAIR = '#221C16';
  function person(G, x, y, sc, pose, col, pants) {
    col = col || '#9A6A3E'; pants = pants || '#D8CDB4';
    var ink = '#2A2018', oc = { f: col, s: ink, w: 0.45 }, sk = { f: SKIN, s: ink, w: 0.35 };
    var LEG = {
      stand: 'M-4.2 -16.4h8.4q0.9 7 0.4 14.4l-3 0.2l-1.4 -10.4l-1.2 10.4l-3 -0.2q-0.9 -7.4 -0.2 -14.4z',
      walk: 'M-4 -16.4h8.2q1.6 6 4 15.8l-3 0.6l-4.2 -10l-2.6 10.2l-3 -0.4q0.6 -9.4 0.6 -16.2z',
      run: 'M-4 -16.4h8.2q3 4 7.6 8l-1.4 3.4l-2.6 -0.8l-4.6 -5.2l-5.4 4.6q-3.4 2 -5.6 0.2l2.2 -2.4q3.2 -2 3.6 -7.8z',
      pull: 'M-4 -16.4h8.2q2 6 5.6 15.6l-3 0.6l-5.4 -10l-1.4 10.2l-3 -0.2q0 -9.6 -1 -16.2z'
    };
    var FEET = { stand: [[-2.8, 0], [2.6, 0]], walk: [[-4.8, -0.2], [6.6, -0.4]], run: [[-10.6, -1.6], [10.2, -6.6]], pull: [[-5, 0], [8.4, -0.4]] };
    var lk = LEG[pose] ? pose : (pose === 'drum' ? 'walk' : 'stand');
    var s = p(LEG[lk], { f: pants, s: ink, w: 0.45 }) + p('M-1 -15l0.6 4M2 -15l-0.4 4', { s: ink, w: 0.35, op: 0.5 });
    FEET[lk].forEach(function (q) { s += el(q[0] + 0.6, q[1] - 0.4, 2, 0.9, { f: '#3A2E22' }); });
    // 윗몸 (허리를 원점으로)
    var up = p('M-3.4 0L-3 -8.4Q0 -9.8 3 -8.4L3.6 0Q0 1.2 -3.4 0Z', oc) + p('M-1 -8.6L0.8 -5M0.8 -5l1.8 3.4M0.8 -5l0.4 3.6', { s: ink, w: 0.4, op: 0.8 }) +
      el(0.4, -11.2, 2.2, 2.5, sk) + p('M-2 -11q-0.2 -3.4 2.6 -3.4q2.4 0 2.2 2.4q-1.4 -1.2 -2.8 -0.6q-1 1.2 -2 1.6z', { f: HAIR, s: 'none' }) + c(-2, -12.6, 1.1, { f: HAIR });
    if (pose === 'bend') up += p('M-4.4 -13.2q4.8 -3.6 9.4 0q-4.6 1 -9.4 0z', { f: '#C9A65E', s: ink, w: 0.45 });
    var SL = {
      stand: ['M-2.6 -8q-1.8 3 -2 7.6l1.8 0.2q0.4 -4 1.6 -6z', 'M2.4 -8q2 3 2.4 7.4l-1.8 0.4q-0.6 -4 -1.8 -6z', [[-3.8, 0.4], [4, 0.2]]],
      walk: ['M-2.6 -8q-3 2.4 -5 6.4l1.6 0.8q1.8 -3 3.4 -5z', 'M2.4 -8q3.4 2 5.4 5.4l-1.6 1q-2 -2.8 -3.8 -4.4z', [[-6.6, -0.6], [7.2, -1.4]]],
      run: ['M-2.6 -8q-4 0 -7 3.4l1.2 1.2q2.6 -2.4 5.8 -2.6z', 'M2.4 -8q4 -2.6 6.4 -7l1.6 0.8q-2 4.6 -6.2 8z', [[-9.2, -3.4], [9.6, -14.2]]],
      arms: ['M-2.6 -8q-2.6 -3 -4 -9l1.8 -0.4q1.4 5 3.4 7.4z', 'M2.4 -8q2.6 -3 4 -9l-1.8 -0.4q-1.4 5 -3.4 7.4z', [[-6, -17.8], [6.2, -17.8]]],
      phone: ['M-2.6 -8q-1.8 3 -2 7.6l1.8 0.2q0.4 -4 1.6 -6z', 'M2.4 -8q3 -1 5 -4.6l1.4 1q-2 4 -5.4 5.4z', [[-3.8, 0.4], [8.2, -13.2]]],
      drum: ['M-2.6 -8q3 1 6 1l0 1.6q-3.6 0.2 -6.6 -1z', 'M2.4 -8q3 -3 4 -8l1.6 0.4q-0.8 5.6 -4.4 9z', [[3.6, -6.2], [7.2, -16.2]]],
      pull: ['M-2.4 -7q5 1.6 9.6 3l-0.4 1.6q-5 -1 -9.4 -2.6z', 'M2.4 -8q4 0 8 1.4l-0.4 1.6q-4 -0.6 -7.8 -1z', [[9.8, -2.6], [10.8, -6.2]]]
    };
    var sl = SL[pose];
    if (sl) {
      up = p(sl[0], { f: col, s: ink, w: 0.4, op: 0.92 }) + up + p(sl[1], oc);
      sl[2].forEach(function (q) { up += c(q[0], q[1], 0.9, sk); });
      if (pose === 'phone') up += p('M7 -17.4h2.6v4.2h-2.6z', { f: '#2E3238', s: 'none' });
      if (pose === 'drum') up += p('M7.2 -16.2l5 -3.4M3.6 -6.2l5.6 -1', { s: '#5A3A1E', w: 0.8 });
    }
    var tilt = { bend: 64, run: 12, walk: 3, pull: -12 }[pose] || 0;
    s += '<g transform="translate(0 -16.4) rotate(' + tilt + ')">' + up + '</g>';
    if (pose === 'bend') s += p('M6.8 -20q0.6 4 1.6 7.6l1.6 -0.4q-1 -3.6 -1.4 -7.4z', oc) + p('M4.6 -19.2q0.4 4 1 7.2l1.6 -0.2q-0.4 -3.6 -0.8 -7.2z', { f: col, s: ink, w: 0.4, op: 0.9 }) + c(9.2, -12.4, 0.9, sk) + c(6.4, -11.8, 0.9, sk);
    return g(x, y, 0, sc || 1, s);
  }
  // 노루 (옆모습, 오른쪽을 봄): 한 줄로 이어진 몸선, 접힌 뒷다리 관절, 흰 엉덩이털·목·배, 등의 흰 점
  function deer(G) {
    var dk = '#4A2C14', far = '#7A4A24';
    var s = p('M7.6 -16q0.4 6 -0.2 8.6l0.6 7.4h-2.2l-0.6 -7.6q-0.4 -4 -0.4 -8.4z', { f: far, s: dk, w: 0.4 }) +
      p('M-12.6 -15q-2.6 5 -1.8 8.4l0.6 6.6h-2.2l-0.8 -6.2q-0.8 -3 0.4 -8.8z', { f: far, s: dk, w: 0.4 });
    s += p('M-18 -26.6C-10 -29 0 -28 8 -27C11 -31 13 -38 15 -42L11 -49L17 -44C20 -45 24 -42 27 -38C28 -36 27 -35 25 -35C22 -35 20 -36 18 -35C16 -30 16 -26 14 -21' +
      'C13 -18 12.6 -16 12.6 -14C13 -12 12.4 -11 12.2 -9L12.6 -1L13.6 0H10.8L10.6 -9C10.4 -12 9.6 -15 9 -17C2 -15 -5 -15 -10 -17' +
      'C-11 -12 -12 -9 -13 -7L-12.6 -1L-11.6 0H-14.4L-15 -6C-16 -9 -17 -11 -18 -14C-20 -18 -20 -22 -19 -24L-21 -26L-18 -26.6Z',
      { f: lg(G, 'dr', [[0, '#9C6232'], [0.7, '#C8945A'], [1, '#E2C08E']]), s: dk, w: 0.6 });
    s += p('M-18 -26.4C-10 -28.6 0 -27.6 8 -26.6', { s: '#5E3416', w: 1.4, op: 0.45 }) + p('M8 -27C11 -31 13 -37 15 -42', { s: '#5E3416', w: 1, op: 0.4 });
    s += p('M-9 -17.2q9 2.2 17.6 0.2', { s: '#F4EAD4', w: 1.6, op: 0.85 }) + p('M15.6 -33.6q0.8 5 -0.8 10.6', { s: '#F4EAD4', w: 1.6, op: 0.85 }) + el(-18.4, -22, 2.4, 3.6, { f: '#F6EEDC', op: 0.95 });
    for (var i = 0; i < 12; i++) s += el(-14 + G.r() * 20, -25 + G.r() * 5, 0.9, 0.6, { f: '#F4EAD4', op: 0.85 });
    s += p('M-12 -20l1.4 1.6M-6 -21l1.4 1.6M0 -20.6l1.4 1.6M4 -22l1.2 1.6', { s: dk, w: 0.4, op: 0.4 });
    s += p('M12.4 -47.4l3 3', { s: '#E8C9A0', w: 1.1 }) + el(22.8, -39.8, 0.9, 0.75, { f: '#120C08' }) + c(23.1, -40.1, 0.25, { f: '#FFFFFF' }) + c(27, -37, 0.8, { f: '#120C08' });
    s += p('M17 -44.4q-0.8 -5 0.2 -9M17.2 -50q-2 -1 -3 -3M17.2 -48q2 -2 2.4 -5', { s: '#5A3A1E', w: 1 });
    s += p('M10.8 0h2.8M-14.4 0h2.8M5.2 0h2.2M-16.8 0h2.2', { s: '#1E140C', w: 1.2 });
    return s;
  }
  // 조랑말 (오른쪽을 봄): 갈기·꼬리, 관절 있는 다리
  function horse(col) {
    var dk = '#24180E', far = '#3A2A1C';
    var s = p('M9 -16l0.6 6l-0.4 9.6h-2.2l0.4 -9.6l-0.8 -6z', { f: far, s: dk, w: 0.4 }) + p('M-15 -15q-1 5 0 8l0.4 7h-2.2l-0.6 -6.6q-1 -4 0 -8.4z', { f: far, s: dk, w: 0.4 }) +
      p('M-21 -25q-6 4 -5 18q2 -6 3 -8q0 6 2 10q0 -10 1 -18z', { f: '#2A1E14', s: 'none' });
    s += p('M-20 -27C-12 -29 0 -27 8 -28C12 -32 16 -38 19 -42L18 -46L21 -43C24 -41 28 -36 30 -32C31 -30 29 -28 27 -29C24 -30 21 -32 19 -33C18 -29 16 -24 15 -19' +
      'C15 -16 14 -14 14 -11L14.4 -6L14.6 -1.6L16 0H12.2V-6L11.6 -11C11.4 -14 10.8 -16 10 -17C2 -15 -6 -15 -12 -17' +
      'C-12.6 -13 -12 -10 -12.8 -7L-12 -1.6L-10.8 0H-14.4L-14.8 -6C-16.4 -9 -18 -12 -20 -16C-22 -20 -22 -25 -20 -27Z',
      { f: col, s: dk, w: 0.6 });
    s += p('M-18 -26C-10 -27.4 0 -26 7 -26.6', { s: '#FFFFFF', w: 1.2, op: 0.18 }) + p('M-6 -16.4q6 1.6 14 0', { s: dk, w: 0.8, op: 0.3 });
    s += p('M8 -28C12 -32 16 -38 19 -42', { s: '#1A120A', w: 2.6 }) + p('M10 -30l-2.6 2M12.6 -34l-2.8 1.6M15 -38l-2.6 1.4M18.4 -41l1 3', { s: '#1A120A', w: 1 }) +
      c(24.4, -37.6, 0.8, { f: '#0E0804' }) + p('M28.6 -31l0.8 0.8', { s: '#0E0804', w: 0.8 }) + p('M12.2 0h3.8M-14.4 0h3.6', { s: '#0E0804', w: 1.4 });
    return s;
  }
  // 큰부리까마귀 (앉은 모습, 오른쪽을 봄)
  function crowSit(x, y, sc) {
    var s = p('M-16 3C-12 -2 -6 -8 2 -10C6 -12 9 -16 12 -16C16 -16 18 -14 19 -12L26 -10.6C22 -9 20 -8.6 18 -8.4C17 -4 14 0 8 3C2 5 -6 5 -12 6L-22 9L-20 5Z',
      { f: '#141418', s: '#000', w: 0.5 }) +
      p('M-12 2C-6 -1 0 -3 8 -4M-14 4C-8 2 -2 1 4 0M-18 6l8 -2', { s: '#4A4E5A', w: 0.7, op: 0.9 }) + p('M2 -8C5 -10 8 -12 11 -12', { s: '#3A3E4A', w: 0.6 }) +
      p('M19 -12C22 -12.4 24 -11.6 26 -10.6', { s: '#4A4C56', w: 0.6 }) + c(14.6, -13, 0.9, { f: '#C9C2B0' }) + c(14.6, -13, 0.4, { f: '#000' }) +
      p('M2 4.4L1 11M6.4 3L7.4 11M-1.4 11h4.4l1 -1M5 11h4.4l1 -1', { s: '#111', w: 0.9 });
    return g(x, y, 0, sc, s);
  }
  // 날아오르는 장끼
  function pheasant(G) {
    var s = p('M-12 1C-22 4 -34 8 -48 13L-47 15C-33 11 -22 7.4 -11 4Z', { f: '#9A6A3A', s: '#3A2414', w: 0.5 }) + p('M-20 5.6l1 2.4M-26 7.8l1 2.4M-32 9.8l1 2.4M-38 11.8l1 2.2M-44 13.6l0.8 1.6', { s: '#3A2414', w: 0.8 });
    s += p('M0 2C-2 10 2 16 8 20C8 14 8 8 6 2Z', { f: '#B88A56', s: '#3A2414', w: 0.5 }) + p('M2 6l3 10M4 5l3 8', { s: '#6A4A2A', w: 0.4 });
    s += p('M-12 2C-8 -6 4 -8 10 -5C13 -4 14 -2 13 0C8 4 -2 5 -12 2Z', { f: lg(G, 'ph', [[0, '#8A4E26'], [1, '#C88A50']]), s: '#3A2414', w: 0.5 }) +
      p('M-6 -2q2 1 4 0M0 -3q2 1 4 0M-4 1q2 1 4 0M2 0q2 1 4 0', { s: '#4A2A12', w: 0.5, op: 0.7 });
    s += p('M9 -4C12 -8 14 -10 17 -10C19 -10 20 -9 20 -8L23 -7L20 -6C19 -4 16 -3 13 -1Z', { f: '#2E5A48', s: '#1A2A22', w: 0.5 }) +
      p('M11 -3.6C12.6 -5 13.6 -5.4 14.4 -5.2', { s: '#F4EEDD', w: 1.5 }) + el(17.4, -8.6, 1.6, 2.1, { f: '#C2352B' }) + c(18.2, -9.4, 0.5, { f: '#111' }) + p('M16.4 -10.4l-1.4 -2', { s: '#1A2A22', w: 0.6 });
    s += p('M-2 -5C-6 -14 -4 -22 4 -29C6 -22 8 -16 6 -5Z', { f: '#C49A66', s: '#3A2414', w: 0.5 }) + p('M0 -8l1 -16M2 -8l2 -14M4 -7l2.4 -10M-1 -10l-1 -10', { s: '#6A4A2A', w: 0.4 });
    return s;
  }
  // 물질하는 해녀: 검은 고무옷 머리, 물안경, 물 위 어깨
  function haenyeo(G, x, y, sc) {
    var s = el(0, 2, 9, 3, { f: '#1E1E22', op: 0.9 }) + p('M-5 0q0 -10 5 -10q5 0 5 10z', { f: '#1E1E22', s: '#0E0E10', w: 0.6 }) +
      el(0, -5, 4.4, 2, { f: '#B9C6C9', s: '#0E0E10', w: 0.6 }) + p('M-4 -5h8', { s: '#0E0E10', w: 0.5 }) + c(1.6, -2.2, 0.8, { f: SKIN }) +
      p('M5 1q5 -2 8 -6', { s: '#1E1E22', w: 2.4 });
    return g(x, y, 0, sc || 1, s);
  }

  // ---------- 새 ----------
  // 나는 새 (날개 끝이 갈라진 붓 자국)
  function bird(x, y, sz, col, w) {
    var k = sz / 8;
    return g(x, y, 0, k, p('M-9 -1q3 -5 8 -1q1 -1 2 0q5 -4 8 1', { s: col, w: (w || 1.4) / k + 0.6 }) + el(0.5, 0, 2.2, 1.2, { f: col }) +
      p('M-9 -1l-2 -1M9 0l2 -1', { s: col, w: 0.8 }));
  }
  // ---------- 물고기 (지느러미·아가미가 있는) ----------
  function fish(x, y, len, dir, col, ink, o) {
    var h = len * 0.3, k = len / 20;
    var body = 'M0 0q5 -6 12 -6q6 0 8 6q-2 6 -8 6q-7 0 -12 -6z';
    var s = p(body, { f: col, s: ink, w: 0.7 / k, op: at(o, 'op', 1) }) + p('M0 0l-5 -4q1 4 0 8z', { f: col, s: ink, w: 0.6 / k }) +
      p('M8 -5.6q3 -3 6 -1M8 5.6q2 2 4 1', { s: ink, w: 0.5 / k }) + p('M15 -3q-1 3 0 6', { s: ink, w: 0.5 / k, op: 0.7 }) + c(17, -1.2, 0.9, { f: ink });
    return g(x, y, dir || 0, k, s);
  }

  // ---------- 짐승 ----------
  // 남방큰돌고래: 주둥이, 등지느러미, 꼬리지느러미
  function dolph(x, y, sc, rot) {
    var D2 = '#6E7E88', s = p('M-26 4q8 -12 24 -12q12 0 20 6l8 1l-7 2q-6 6 -20 6q-14 0 -25 -3z', { f: D2, s: '#2A3238', w: 0.7 }) +
      p('M-2 -8q2 -8 9 -10q-3 6 -1 10z', { f: D2, s: '#2A3238', w: 0.6 }) + p('M-26 4l-7 -6l2 7l-5 4l8 -2z', { f: D2, s: '#2A3238', w: 0.6 }) +
      p('M-18 6q14 4 32 -1', { s: '#C9D2D6', w: 1.6, op: 0.8 }) + p('M6 4q2 5 -2 8q0 -4 -3 -6', { f: '#5E6E78', s: '#2A3238', w: 0.5 }) + c(18, -2.4, 0.8, { f: '#111' });
    return g(x, y, rot || 0, sc || 1, s);
  }
  function boat(G, x, y, sc, lamp) {
    var s = p('M-16 0h32l-5 6h-22z', { f: ROCK, s: G.ink, w: 1 }) + p('M-2 0v-14M-2 -14l10 12', { s: G.ink, w: 1 });
    if (lamp) s += c(-9, -6, 7, { f: '#FFE6A0', op: 0.3 }) + c(-9, -6, 2.2, { f: '#FFF1C2' }) + c(6, -6, 6, { f: '#FFE6A0', op: 0.3 }) + c(6, -6, 2, { f: '#FFF1C2' });
    return g(x, y, 0, sc || 1, s);
  }
  // 구름: 끝이 말린 옛 구름무늬 (먹 선 + 옅은 바탕)
  function cloud(x, y, sc, col, op) {
    return g(x, y, 0, sc || 1, p('M-24 4q-4 -9 5 -10q1 -9 11 -7q5 -9 15 -3q9 -4 12 4q8 1 6 9z', { f: col || SNOW, s: 'none', op: op || 0.8 }) +
      p('M-24 4q-4 -9 5 -10q1 -9 11 -7q5 -9 15 -3q9 -4 12 4q8 1 6 9M-12 -3q4 -2 6 2q-3 2 -5 0M6 -4q4 -3 7 1', { s: INK, w: 0.8, op: (op || 0.8) * 0.6 }));
  }
  function rain(G, n, op) {
    var s = '';
    for (var i = 0; i < n; i++) { var x = G.r() * W, y = G.r() * H * 0.8; s += 'M' + f(x) + ' ' + f(y) + 'l-4 10'; }
    return p(s, { s: G.night ? '#C9D6E2' : '#5E7480', w: 0.8, op: op || 0.6 });
  }
  function stars(G, n, ymax) {
    var s = '';
    for (var i = 0; i < n; i++) s += c(G.r() * W, 4 + G.r() * (ymax || 54), G.r() < 0.15 ? 1.3 : 0.6, { f: '#F2E9CE', op: 0.45 + G.r() * 0.5 });
    return s;
  }
  function wind(G, y, n) {
    var s = '';
    for (var i = 0; i < n; i++) { var x = G.r() * 200, yy = y + i * 9 + G.r() * 6; s += 'M' + f(x) + ' ' + f(yy) + 'q30 -6 60 0t50 -4q6 -2 4 -6'; }
    return p(s, { s: G.ink, w: 0.9, op: 0.4 });
  }
  function grass(G, y0, y1, n, col) {
    var s = '';
    // 풀 한 포기 = 길이·기울기가 다른 잎 3~5개를 한 점에서 쳐 올림 (붓끝이 빠지며 끝이 가늘어진다)
    for (var i = 0; i < n; i++) {
      var x = G.r() * W, y = y0 + G.r() * (y1 - y0), lean = (G.r() - 0.4) * 4, sc = 0.6 + (y - y0) / (y1 - y0 + 1) * 0.7;
      for (var k = 0, nk = 3 + Math.floor(G.r() * 3); k < nk; k++) {
        var a = (k - (nk - 1) / 2) * 2.6 + lean + (G.r() - 0.5) * 2, h = (5 + G.r() * 7) * sc;
        s += 'M' + f(x + k * 0.6) + ' ' + f(y) + 'q' + f(a * 0.2) + ' ' + f(-h * 0.6) + ' ' + f(a) + ' ' + f(-h);
      }
    }
    return p(s, { s: col || (G.night ? '#8A8E7A' : '#3E4034'), w: 1, op: 0.62 });
  }
  // 먼 산: 능선은 짙게, 아래로 갈수록 옅어지는 먹 번짐
  // 능선 아래로는 산수화의 준법처럼 비스듬히 내리긋는 가는 결, 능선 위에는 쌀알 같은 먹점(미점)을 찍는다
  function ridge(G, d, top, op, blur) {
    var line = d.replace(/V\d+H0z$/, '');
    var s = p(d, { f: lg(G, 'rg' + (G.n++), [[0, top, op], [1, top, 0]]), s: 'none', flt: blur ? 'bl' + G.uid : null }) + p(line, { s: top, w: 1.7, op: Math.min(1, op + 0.2) });
    var M = BRUSH && meas();
    if (M) {
      M.setAttribute('d', line);
      var L = M.getTotalLength(), tex = '', dots = '';
      var pts = [], u, k;
      for (u = 0; u <= L; u += 4) pts.push(M.getPointAtLength(u));
      // 준: 비탈을 따라 몇 가닥씩 무리 지어 내리긋고, 무리 사이는 비워 둔다
      for (k = 1 + Math.floor(G.r() * 4); k < pts.length - 1; k += 2 + Math.floor(G.r() * 6)) {
        if (G.r() < 0.3) continue;
        var q = pts[k], dn = pts[k + 1].y - pts[k - 1].y, sl = (dn > 0 ? 1 : -1) * (1.5 + G.r() * 3) - (G.r() - 0.5) * 2;
        for (var j = 0, nj = 1 + Math.floor(G.r() * 3); j < nj; j++) {
          var len = 4 + G.r() * 12, x0 = q.x + j * (1.6 + G.r() * 1.4);
          tex += 'M' + f(x0) + ' ' + f(q.y + 1.5 + G.r() * 2.5) + 'q' + f(sl * 0.3) + ' ' + f(len / 2) + ' ' + f(sl) + ' ' + f(len);
        }
      }
      // 태점: 봉우리(능선이 가장 높은 곳) 근처에만 먹점을 몰아 찍는다
      for (k = 3; k < pts.length - 3; k++) {
        var y = pts[k].y;
        if (!(y <= pts[k - 3].y && y <= pts[k + 3].y && y < pts[k - 1].y + 0.01 && y <= pts[k + 1].y)) continue;
        for (j = 0, nj = 3 + Math.floor(G.r() * 5); j < nj; j++) {
          var dx = (G.r() - 0.5) * 16, dy = (G.r() - 0.3) * 3;
          dots += 'M' + f(pts[k].x + dx) + ' ' + f(y + dy + Math.abs(dx) * 0.12) + 'h' + f(1.2 + G.r() * 1.8);
        }
        k += 6;
      }
      s += p(tex, { s: top, w: 0.65, op: op * 0.7 }) + p(dots, { s: G.night ? top : '#2E302A', w: 2.2, op: Math.min(0.85, op + 0.2) });
    }
    return s;
  }
  function hillsFar(G, y, col, op) { return ridge(G, 'M0 ' + y + 'q40 -22 80 -4q30 -18 70 -2q50 -26 100 -4q40 -14 80 4V' + H + 'H0z', col || '#55603F', op || 0.55, true); }

  // ---------- 배경 (옅은 먹 번짐, 안개, 넓은 여백) ----------
  function mist(G, y, w, op) { return '<ellipse cx="' + f(G.r() * W) + '" cy="' + y + '" rx="' + w + '" ry="' + f(6 + G.r() * 4) + '" fill="' + (G.night ? '#6A7280' : '#FFFFFF') + '" opacity="' + op + '" filter="url(#ms' + G.uid + ')"/>'; }
  function sky(G) {
    if (G.night) return '<rect width="' + W + '" height="' + H + '" fill="' + lg(G, 'sk', [[0, '#3A414B'], [1, '#5A5F66']]) + '"/>' + stars(G, 10) +
      c(282, 24, 16, { f: '#EFE6C8', op: 0.1 }) + c(282, 24, 9, { f: '#F2EAD0', op: 0.95 });
    if (G.eve) return '<rect width="' + W + '" height="' + H + '" fill="' + lg(G, 'sk', [[0, '#E2BFA0'], [0.7, '#EFE0C8'], [1, PAPER]]) + '"/>';
    return '<rect width="' + W + '" height="' + H + '" fill="' + PAPER + '"/>';
  }
  // 먼 섬·산: 안개 속에 흐릿하게
  function farLand(G, hz) {
    return p('M150 ' + hz + 'q30 -16 60 -10q20 -12 46 -4q24 -6 40 14z', { f: G.night ? '#2E343C' : '#A9ABA4', s: 'none', op: 0.55 }) +
      p('M20 ' + hz + 'q24 -8 50 -4q16 -4 30 4z', { f: G.night ? '#2E343C' : '#BDBDB4', s: 'none', op: 0.5 });
  }
  var HZ = 58;
  function seaBody(G, hz, noFar) {
    hz = hz || HZ;
    var fill = G.night ? lg(G, 'se', [[0, '#505864'], [1, '#2C323A']]) : G.eve ? lg(G, 'se', [[0, '#E2CDB6'], [1, '#9C9A94']]) : lg(G, 'se', [[0, PAPER], [0.25, '#D5DAD3'], [1, '#93A3A2']]);
    var s = (noFar ? '' : farLand(G, hz)) + '<rect y="' + hz + '" width="' + W + '" height="' + (H - hz) + '" fill="' + fill + '"/>';
    if (G.eve) s += c(250, hz - 2, 13, { f: '#C6492E', op: 0.85 }) + p('M234 ' + (hz + 6) + 'h32M240 ' + (hz + 12) + 'h20M244 ' + (hz + 18) + 'h12', { s: '#C6492E', w: 1.4, op: 0.5 });
    return s + waveRows(G, hz + 6, H - 4) + mist(G, hz + 2, 90, G.night ? 0.15 : 0.6) + mist(G, hz + 4, 70, G.night ? 0.12 : 0.5);
  }
  // 바위: 짙은 먹에 마른 붓 결 (가장자리 먹점, 흰 물거품)
  function rock(G, d, x0, x1, y0, y1, foam) {
    var s = p(d, { f: lg(G, 'rk' + (G.n++), [[0, '#2E2C28'], [1, '#77736A']]), s: '#1A1814', w: 1.2, flt: 'dry' + G.uid });
    var dab = '';
    for (var i = 0; i < 14; i++) { var x = x0 + G.r() * (x1 - x0), y = y0 + G.r() * (y1 - y0); dab += 'M' + f(x) + ' ' + f(y) + 'q' + f(3 + G.r() * 4) + ' ' + f(-1 - G.r() * 2) + ' ' + f(6 + G.r() * 6) + ' 0'; }
    s += p(dab, { s: '#14120E', w: 2.2, op: 0.7 });
    if (foam) for (i = 0; i < 16; i++) s += c(x0 + G.r() * (x1 - x0), y0 - 4 + G.r() * 8, 0.7 + G.r() * 0.8, { f: '#FFFFFF', op: 0.8 });
    return s;
  }
  // 화면 위를 감싸는 소나무 가지 (참고: 옛 그림의 노송)
  function pine(G, flip) {
    var s = p('M-6 34q30 -8 46 -24q14 -10 40 -10q30 0 52 -8', { s: '#2A2520', w: 6.5, flt: 'dry' + G.uid }) + p('M-6 34q30 -8 46 -24q14 -10 40 -10q30 0 52 -8', { s: '#4A443A', w: 3, op: 0.6 }) + p('M60 0q10 10 30 12M112 -8q6 10 22 12M40 10q-4 10 2 18', { s: '#2A2520', w: 3, flt: 'dry' + G.uid });
    [[30, 22], [44, 6], [72, -4], [94, 12], [124, -8], [140, 6], [160, -6]].forEach(function (q) {
      var nd = '';
      for (var k = 0; k < 20; k++) { var a = Math.PI * 2 * k / 20 + (G.r() - 0.5) * 0.3, r = 8 + G.r() * 6; nd += 'M' + q[0] + ' ' + q[1] + 'l' + f(Math.cos(a) * r * 1.3) + ' ' + f(Math.sin(a) * r * 0.7 + 3); }
      s += el(q[0], q[1] + 2, 15, 7, { f: '#6E7262', op: 0.3 }) + p(nd, { s: '#2E2E26', w: 0.9, op: 0.9 });
    });
    return '<g transform="' + (flip ? 'translate(' + W + ' 4) scale(-1 1)' : 'translate(0 4)') + '">' + s + '</g>';
  }
  var BASE = {
    sea: function (G) {
      return seaBody(G) + rock(G, 'M0 140V112q10 -14 28 -8q10 -16 30 -4q16 -6 24 8q10 2 14 32z', 0, 92, 108, 136, true) +
        p('M196 140q40 -22 134 -26V140z', { f: G.night ? '#5E5A50' : lg(G, 'sd', [[0, '#E2D7BC'], [1, '#C9BB98']]), s: '#5A5448', w: 0.8, op: 0.9 }) +
        p('M200 136q40 -20 130 -24', { s: '#FFFFFF', w: 1.4, op: 0.8 });
    },
    off: function (G) { return seaBody(G, 54); },
    isl: function (G) { return seaBody(G, HZ, true) + p('M196 58q18 -16 36 -13q18 -6 34 13z', { f: G.night ? '#22272E' : lg(G, 'is', [[0, '#55584E'], [1, '#9A9A90']]), s: '#2A2520', w: 0.9, flt: 'dry' + G.uid }); },
    riv: function (G) {
      var s = hillsFar(G, 60, G.night ? '#2A2F36' : '#8A8E86', 0.55);
      var bank = G.night ? '#3E3E3A' : lg(G, 'bk', [[0, '#DCD3B8'], [1, '#BDB496']]);
      s += p('M0 82q60 4 120 -6q20 -2 24 -8L148 66q-30 14 -44 70H0z', { f: bank, s: '#5A5448', w: 0.8 });
      s += p('M330 80q-60 4 -134 -8q-12 -2 -16 -8L178 64q10 40 60 76H330z', { f: bank, s: '#5A5448', w: 0.8 });
      s += p('M148 66L178 64q10 40 60 76H104q14 -56 44 -70z', { f: G.night ? '#3A4450' : lg(G, 'rw', [[0, '#D5DAD3'], [1, '#8FA0A0']]), s: '#5A5448', w: 0.8 });
      for (var i = 0; i < 9; i++) s += el(20 + G.r() * 80, 92 + G.r() * 40, 5 + G.r() * 4, 3, { f: '#6E6A60', s: '#2A2520', w: 0.6, op: 0.85 }) + el(240 + G.r() * 80, 92 + G.r() * 40, 5 + G.r() * 4, 3, { f: '#6E6A60', s: '#2A2520', w: 0.6, op: 0.85 });
      s += p('M160 90q6 -2 12 0M150 110q8 -3 16 0M168 124q8 -3 16 0', { s: '#55625F', w: 0.9, op: 0.6 }) + mist(G, 64, 120, G.night ? 0.15 : 0.7);
      return s;
    },
    orum: function (G) {
      var s = ridge(G, 'M0 66q40 -30 80 -14q30 -20 70 -6q50 -22 90 -2q40 -18 90 4V' + H + 'H0z', G.night ? '#2A2F36' : '#9EA29A', 0.45, true) +
        mist(G, 70, 140, G.night ? 0.15 : 0.8) +
        ridge(G, 'M0 84q50 -36 110 -6q40 -26 90 -4q60 -32 130 0V' + H + 'H0z', G.night ? '#363B40' : '#70746A', 0.55, true) +
        mist(G, 92, 160, G.night ? 0.12 : 0.7) +
        p('M0 106q80 -28 170 -10q90 -16 160 6V' + H + 'H0z', { f: G.night ? '#3A3C36' : lg(G, 'gd', [[0, '#E0D7BB'], [1, '#C4BB98']]), s: '#5A5448', w: 0.8 }) + grass(G, 108, 138, 26);
      return s;
    },
    sky: function (G) {
      return mist(G, 96, 120, G.night ? 0.12 : 0.7) +
        ridge(G, 'M0 120q60 -12 120 -4q70 -12 130 0q40 -8 80 0V' + H + 'H0z', G.night ? '#2A2F36' : '#8A8E86', 0.55, true) +
        p('M40 122q10 -10 20 0M150 118q12 -12 24 0M250 122q10 -8 20 0', { s: '#4A4A3A', w: 0.9, op: 0.5 });
    }
  };
  var SUB = { sea: [210, 98], off: [165, 98], isl: [150, 102], riv: [170, 112], orum: [176, 116], sky: [165, 58] };

  // ---------- 문장별 소재 ----------
  var A = {
    // 바닷가·앞바다
    galchi: function (G) { var s = ''; for (var i = 0; i < 5; i++) { var x = 40 + i * 38 + G.r() * 20, y = 80 + i * 9; s += p('M' + x + ' ' + y + 'q12 -6 24 0t24 0t24 0', { s: SIL, w: 3.2 }) + p('M' + x + ' ' + y + 'q12 -6 24 0t24 0t24 0', { s: '#FFFFFF', w: 0.8, op: 0.8 }); } return s; },
    jipeo: function (G) { var s = ''; for (var i = 0; i < 7; i++) s += boat(G, 30 + i * 44 + G.r() * 10, 56, 0.45, true); return s; },
    sangalchi: function (G) { return p('M10 104q40 -26 80 0t80 0t80 0t70 -6', { s: '#5E6E78', w: 7 }) + p('M10 104q40 -26 80 0t80 0t80 0t70 -6', { s: SIL, w: 5 }) + p('M10 104q40 -26 80 0t80 0t80 0t70 -6', { s: '#FFFFFF', w: 1, op: 0.7 }) + p('M20 96q30 -20 60 -6M100 100q30 -22 70 -2M180 100q30 -22 70 -2', { s: RED, w: 1.6, da: '2 4' }) + c(316, 97, 1.4, { f: G.ink }); },
    hanchi: function (G) { var s = boat(G, 90, 60, 0.9, true) + p('M60 62L30 140H150L110 62z', { f: '#FFF4C8', s: 'none', op: 0.22 }); for (var i = 0; i < 6; i++) { var x = 50 + G.r() * 70, y = 86 + G.r() * 44; s += g(x, y, -70 + G.r() * 30, 1, p('M0 0l7 -3l-7 -3zM0 -1l-6 -2M0 -1l-6 1M0 -2l-6 -4', { f: SNOW, s: '#E6E0CC', w: 0.8 })); } return s; },
    jari: function (G) { var s = ''; for (var i = 0; i < 26; i++) s += fish(110 + G.r() * 110, 100 + G.r() * 26, 7, 180, '#1A1A18', '#B8C4C8'); return s; },
    bangeo: function (G) { return p('M60 54q10 -6 20 0z', { f: '#6C6A60', s: 'none', op: 0.5 }) + fish(86, 78, 34, -30, '#6F8798', '#2A2E30') + p('M92 70l24 -12', { s: OCH, w: 1.4, op: 0.8 }) + fish(140, 86, 28, 22, '#6F8798', '#2A2E30') + p('M78 94q6 -8 12 0M84 90l2 -6M132 100q6 -8 12 0', { s: '#FFFFFF', w: 1.2 }); },
    dolphin: function (G) { return dolph(110, 92, 1.1, -8) + dolph(178, 98, 0.65, -4) + p('M96 70q-2 -8 2 -12M100 70q2 -8 6 -10', { s: '#FFFFFF', w: 1.2, op: 0.9 }); },
    dolphins: function (G) { return dolph(60, 82, 0.9, -28) + dolph(116, 72, 1, -8) + dolph(170, 84, 0.9, 18) + p('M44 96q8 -8 16 0M104 92q8 -8 16 0M158 100q8 -8 16 0', { s: '#FFFFFF', w: 1.4 }); },
    sumbi: function (G) { return haenyeo(G, 120, 88, 1.3) + c(150, 90, 8, { f: ORG, s: '#3A2E22', w: 0.8 }) + p('M142 90h16M150 82v16M145 85l10 10M155 85l-10 10', { s: '#3A2E22', w: 0.5 }) + p('M108 72q-6 -10 2 -18M100 74q-10 -14 2 -26M94 76q-14 -16 0 -32', { s: G.ink, w: 0.8, op: 0.5 }); },
    taewak: function (G) { return c(160, 94, 10, { f: ORG, s: G.ink }) + p('M150 94h20M160 84v20M153 87l14 14M167 87l-14 14', { s: G.ink, w: 0.6 }) + p('M160 104q-6 14 0 26q8 -12 0 -26', { s: G.ink, w: 0.8, da: '1.5 2.5' }); },
    bulteok: function (G) { var s = ''; for (var i = 0; i < 11; i++) { var a = Math.PI * (0.95 + i * 0.11); s += el(80 + Math.cos(a) * 42, 126 + Math.sin(a) * 18, 7, 5, { f: '#7A7264', s: INK, w: 0.7 }); } return s + p('M80 124q-6 -10 0 -18q2 8 6 4q2 8 -6 14z', { f: ORG, s: RED, w: 1 }) + person(G, 60, 130, 0.9, 'stand', '#2A2A30', '#2A2A30') + person(G, 100, 130, 0.9, 'arms', '#2A2A30', '#2A2A30') + p('M80 104q-4 -10 2 -18q-4 -8 2 -16', { s: G.ink, w: 0.8, op: 0.4 }); },
    wondam: function (G) { var s = ''; for (var i = 0; i <= 20; i++) { var a = Math.PI * (1.05 + i * 0.045); s += el(205 + Math.cos(a) * 120, 136 + Math.sin(a) * 52, 6, 4, { f: ROCK, s: G.ink, w: 0.7 }); } return s; },
    seaweed: function (G) { var s = ''; for (var i = 0; i < 9; i++) { var x = 110 + i * 14; s += p('M' + x + ' 140q-6 -12 2 -22t-2 -20', { s: '#9A8A44', w: 1.6 }) + c(x - 2, 126, 1.6, { f: '#9A8A44' }) + c(x + 1, 114, 1.6, { f: '#9A8A44' }); } return el(170, 136, 70, 10, { f: ROCK, s: G.ink }) + s; },
    myeolchi: function (G) { var s = ''; for (var i = 0; i < 90; i++) { var cx = i < 45 ? 90 : 230, a = G.r() * 6.28, r = G.r() * 26; s += 'M' + f(cx + Math.cos(a) * r * 1.6) + ' ' + f(100 + Math.sin(a) * r * 0.7) + 'l5 -1'; } return p(s, { s: '#D8DEE0', w: 1.8, op: 0.9 }); },
    gull: function (G) { G.sub = [180, 104, -8, 1.4]; return g(178, 84, 0, 1.1, p('M-14 2q2 -8 12 -9q10 -1 14 4q2 5 -4 8q-12 3 -22 -3z', { f: '#F4F1EA', s: '#3A3A3A', w: 0.7 }) + p('M-10 -2q8 -6 20 -2q-6 5 -20 2z', { f: '#9AA0A4', s: '#3A3A3A', w: 0.6 }) + p('M-16 0l-6 -3l2 4z', { f: '#1E1E1E' }) + c(10, -8, 4.4, { f: '#F4F1EA', s: '#3A3A3A', w: 0.7 }) + p('M14 -8l7 0.6l-7 1.8z', { f: '#E2B83C', s: '#3A3A3A', w: 0.5 }) + c(19.4, -7, 0.7, { f: RED }) + c(11.4, -9, 0.8, { f: '#111' }) + p('M-2 6v6M3 6v6', { s: '#D99A7A', w: 1.2 })); },
    cormorant: function (G) { var s = rock(G, 'M80 140q10 -22 50 -24q40 2 50 24z', 82, 178, 118, 138, true); [[112, 110, 1], [150, 108, -1]].forEach(function (q) { var K = '#1A1C1E'; s += g(q[0], q[1], 0, 1, p('M-2 2q-2 -8 0 -14q1 -6 5 -8q3 0 4 2', { s: K, w: 3.4 }) + p('M7 -18l5 1.4l-4 1z', { f: '#C9A65E', s: K, w: 0.5 }) + p('M-2 -6q-10 -10 -22 -8q8 2 10 8q-6 0 -10 4q10 2 22 0zM2 -6q10 -10 22 -8q-8 2 -10 8q6 0 10 4q-10 2 -22 0z', { f: K, s: '#000', w: 0.5 }) + p('M-18 -10l3 3M-12 -12l2 4M18 -10l-3 3M12 -12l-2 4', { s: '#4A4E52', w: 0.6 }) + el(0, 0, 4, 6, { f: K })); }); return s; },
    jellyfish: function (G) { var s = ''; [[120, 100], [250, 92], [150, 124], [280, 120]].forEach(function (q) { s += g(q[0], q[1], 0, 1.6, p('M-8 0q8 -14 16 0z', { f: '#FFFFFF', s: '#7F93A3', w: 0.8, op: 0.9 }) + p('M-5 0q-2 6 0 12M0 0q2 6 0 14M5 0q-2 6 0 11', { s: '#7F93A3', w: 0.7 })); }); return s; },
    turtle: function (G) { return g(140, 100, -10, 1.1, p('M-20 0q2 -12 20 -12q18 0 20 12q-6 6 -20 6q-14 0 -20 -6z', { f: '#6F6A44', s: '#2E2A18', w: 0.8 }) + p('M-8 -10l2 6h12l2 -6M-14 -4h28M-6 -4l-2 8M6 -4l2 8', { s: '#A5A26E', w: 0.8 }) + p('M20 -2q8 -6 12 -2q2 4 -4 6q-4 1 -8 -1z', { f: '#8C8A5A', s: '#2E2A18', w: 0.7 }) + c(28, -3, 0.8, { f: '#111' }) + p('M-12 4q-10 4 -14 12q8 -2 14 -8M12 4q10 2 16 10q-8 0 -16 -6', { f: '#7C7A4E', s: '#2E2A18', w: 0.6 })); },
    fog: function (G) { var s = p('M60 54h40l-4 4h-32z', { f: ROCK, s: 'none', op: 0.25 }); for (var i = 0; i < 6; i++) s += '<rect x="' + f(-20 + G.r() * 60) + '" y="' + (40 + i * 16) + '" width="' + f(240 + G.r() * 120) + '" height="12" rx="6" fill="#F6F1E4" opacity=".75"/>'; return s; },
    yunseul: function (G) { var s = ''; for (var i = 0; i < 40; i++) { var x = G.r() * W, y = 64 + G.r() * 70; s += 'M' + f(x - 2.5) + ' ' + f(y) + 'h5M' + f(x) + ' ' + f(y - 2.5) + 'v5'; } return c(60, 22, 10, { f: '#FBE6A8', op: 0.8 }) + p(s, { s: '#FFFFFF', w: 1.1 }); },
    sunset: function (G) { return p('M150 70h120M170 80h80M190 92h50', { s: ORG, w: 2, op: 0.6 }) + c(210, 98, 22, { f: ORG, op: 0.18 }); },
    stars: function (G) { return stars(G, 60, 56) + p('M0 40q160 -40 330 -10', { s: '#FFFFFF', w: 14, op: 0.06 }) + (function () { var s = ''; for (var i = 0; i < 20; i++) s += c(G.r() * W, 64 + G.r() * 70, 0.7, { f: '#F6EED6', op: 0.5 }); return s; })(); },
    lighthouse: function (G) { return p('M36 58l40 -120L130 260', { s: 'none' }) + p('M58 30L330 80V112L58 34z', { f: '#FFF2B8', s: 'none', op: G.night ? 0.3 : 0.4 }) + el(56, 64, 26, 8, { f: ROCK, s: G.ink }) + p('M50 62l3 -32h8l3 32z', { f: SNOW, s: G.ink, w: 1 }) + p('M52 44h10', { s: RED, w: 3 }) + p('M51 30h12l-6 -6z', { f: RED, s: G.ink, w: 0.8 }) + c(57, 32, 2.4, { f: '#FFE6A0' }); },
    bigwave: function (G) { G.sub = [150, 70, -40, 1.1]; return p('M0 140V110q60 -10 100 -40q40 -30 80 -20q30 8 30 30q-10 -16 -26 -14q-20 4 -14 22q-40 10 -60 40z', { f: lg(G, 'bw', [[0, '#7E8E90'], [1, '#4A5658']]), s: G.ink, w: 1.2 }) + p('M150 54q10 -6 18 -2M170 52q8 -4 14 2M184 58q6 0 8 8', { s: '#FFFFFF', w: 2 }); },
    spray: function (G) { var s = ''; for (var i = 0; i < 30; i++) { var a = -Math.PI * G.r(), r = 14 + G.r() * 30; s += c(210 + Math.cos(a) * r * 1.4, 96 + Math.sin(a) * r, 1 + G.r() * 2, { f: '#FFFFFF', op: 0.9 }); } return s + p('M180 104q10 -20 30 -24q20 4 30 24', { f: '#FFFFFF', s: 'none', op: 0.6 }); },
    planewind: function (G) { G.sub = [250, 122, -28, 1.1]; return wind(G, 70, 6); },
    rainrings: function (G) { var s = ''; for (var i = 0; i < 9; i++) { var x = 150 + G.r() * 140, y = 74 + G.r() * 56; s += el(x, y, 6, 2, { s: G.ink, w: 0.8, op: 0.6 }) + el(x, y, 11, 3.5, { s: G.ink, w: 0.6, op: 0.35 }); } return rain(G, 40) + s; },
    child: function (G) { return person(G, 232, 130, 0.8, 'run', '#C9584A', '#EDE4D0') + person(G, 182, 130, 1.05, 'arms', '#4A5A78', '#D8CDB4') + p('M246 116q4 -4 8 0M252 112q4 -4 8 0', { s: G.ink, w: 0.7, op: 0.6 }); },
    wavetouch: function (G) { return p('M196 140q10 -16 30 -18q10 -2 16 4q8 -6 14 -2q4 6 -2 12q20 0 76 4V140z', { f: '#FFFFFF', s: G.ink, w: 1, op: 0.85 }); },
    sunrise: function (G) { var s = ''; for (var i = 0; i < 7; i++) { var a = Math.PI * (1.1 + i * 0.13); s += 'M' + f(250 + Math.cos(a) * 22) + ' ' + f(52 + Math.sin(a) * 22) + 'L' + f(250 + Math.cos(a) * 34) + ' ' + f(52 + Math.sin(a) * 34); } return c(250, 50, 14, { f: ORG, op: 0.9 }) + p(s, { s: ORG, w: 1.4 }) + p('M190 58l12 -18h8l4 -4h30l6 6h6l14 16z', { f: '#5E5A44', s: G.ink, w: 1 }) + p('M204 44q30 4 56 0', { s: '#8F8A6A', w: 0.8 }); },
    udo: function (G) { return p('M0 70q160 -8 330 0V108q-160 10 -330 -2z', { f: '#8FD0C8', s: 'none', op: 0.45 }) + p('M200 58q30 -10 60 -6q20 0 30 6z', { f: '#6C6A52', s: G.ink, w: 1 }); },
    hamel: function (G) { return '<g opacity=".7">' + p('M60 56h56l-6 8h-46z', { f: '#6B4E32', s: G.ink, w: 1 }) + p('M64 56l-4 -8h10M76 56v-30M92 56v-34M106 56v-24', { s: G.ink, w: 1 }) + p('M70 30h12v18h-12zM85 26h14v22h-14zM100 34h11v14h-11z', { f: SNOW, s: G.ink, w: 0.8 }) + '</g>'; },
    surfers: function (G) { return p('M50 106q40 -32 96 -16q-20 -2 -32 16z', { f: lg(G, 'sw', [[0, '#8E9E9E'], [1, '#5A6A6A']]), s: '#3A4646', w: 0.9 }) + p('M70 92q14 -14 40 -10', { s: '#FFFFFF', w: 1.4, op: 0.8 }) + el(100, 90, 15, 2.2, { f: RED, s: '#3A2E22', w: 0.6 }, -10) + person(G, 100, 88, 0.75, 'arms', '#1E1E22', '#1E1E22') + el(56, 74, 13, 2, { f: OCH, s: '#3A2E22', w: 0.6 }) + person(G, 56, 72, 0.6, 'stand', '#1E1E22', '#1E1E22'); },
    horselights: function (G) { function hl(x, col) { return p('M' + (x - 5) + ' 60v-20q0 -8 6 -10l6 -4l2 6q-4 2 -4 8v20z', { f: col, s: G.ink, w: 1 }) + c(x + 2, 32, 1.6, { f: '#FFE6A0' }); } return p('M200 62h110', { s: ROCK, w: 4 }) + hl(230, RED) + hl(280, SNOW); },
    janghancheol: function (G) { return g(110, 66, -12, 1, p('M-18 0h36l-6 7h-24z', { f: '#6B4E32', s: G.ink, w: 1 }) + p('M0 0v-22', { s: G.ink, w: 1 }) + p('M0 -22h12v16h-12z', { f: '#D8C8A0', s: G.ink, w: 0.8 })) + p('M70 80q20 -14 40 -4t40 0', { s: G.ink, w: 1.2 }); },
    waterfall: function (G) { return p('M0 30h70l8 30l-6 80H0z', { f: '#5A5246', s: G.ink, w: 1 }) + p('M70 32v68M74 34v66M78 38v60', { s: '#FFFFFF', w: 1.6, op: 0.9 }) + el(76, 104, 20, 6, { f: '#FFFFFF', op: 0.7 }) + p('M40 40q4 -10 10 -4M20 50q6 -8 12 0', { s: GRN, w: 2 }); },
    // 먼바다
    cargo: function (G) { return p('M200 54h96l-6 8h-86z', { f: ROCK, s: G.ink, w: 1 }) + '<rect x="210" y="44" width="16" height="10" fill="' + RED + '"/><rect x="228" y="44" width="16" height="10" fill="#4C6E8A"/><rect x="246" y="46" width="16" height="8" fill="' + OCH + '"/>' + p('M270 54v-14h12v14', { f: SNOW, s: G.ink, w: 0.8 }) + p('M40 110q60 -26 120 0t120 0', { s: G.ink, w: 1.4, op: 0.5 }); },
    flyingfish: function (G) { return g(150, 72, -14, 1, fish(0, 0, 26, 0, '#6F8798', G.ink) + p('M8 -2l6 -12l6 12M8 2l6 10l6 -10', { f: '#B8C8D2', s: G.ink, w: 0.8 })) + p('M100 82h-24M104 76h-18M98 88h-14', { s: G.ink, w: 0.8, da: '3 3' }); },
    whale: function (G) { return p('M200 62q40 -14 80 0z', { f: '#3A3F44', s: G.ink, w: 1 }) + p('M230 52l4 -6l3 6', { f: '#3A3F44', s: G.ink, w: 0.8 }) + p('M200 64q40 -6 80 0', { s: '#FFFFFF', w: 1, op: 0.6 }); },
    darksea: function (G) { return ''; },
    fishingboat: function (G) { return boat(G, 90, 66, 1.3) + person(G, 96, 60, 0.75, 'pull', '#9A6A3E') + p('M106 64q30 16 56 34M110 64q24 22 50 40M114 64q18 24 44 44', { s: G.ink, w: 0.5, da: '2 2', op: 0.8 }); },
    // 섬
    kids: function (G) { return p('M180 58q30 -10 120 -4v6z', { f: SAND, s: '#5A5448', w: 0.8 }) + person(G, 210, 57, 0.42, 'arms', '#C9584A') + person(G, 228, 57, 0.42, 'run', '#4A5A78') + person(G, 246, 57, 0.4, 'arms', '#D9A441'); },
    mara: function (G) { return p('M190 58q30 -4 110 0', { s: G.ink, w: 3 }) + el(190, 64, 20, 8, { f: ROCK, s: G.ink }) + p('M176 60q4 -18 14 -20q10 2 14 20', { f: '#FFFFFF', s: 'none', op: 0.85 }) + p('M184 44q6 -8 12 0M172 50q6 -6 10 0', { s: '#FFFFFF', w: 1.4 }); },
    barley: function (G) { var s = ''; for (var i = 0; i < 14; i++) s += 'M' + (205 + i * 6) + ' 50q2 -5 5 -7'; return p('M196 58q20 -10 100 -6v6z', { f: '#8DA65A', s: G.ink, w: 1 }) + p(s, { s: '#5E7A34', w: 1 }) + wind(G, 30, 3); },
    biyang: function (G) { G.sub = [176, 100, 20, 1.1]; return p('M100 120q30 -70 60 -70q30 0 70 70z', { f: '#3A3530', s: G.ink, w: 1.2 }) + p('M150 54q8 -6 16 0', { s: '#5A5246', w: 2 }); },
    // 하천
    eunu: function (G) { var s = ''; for (var i = 0; i < 7; i++) s += fish(150 + G.r() * 40, 84 + i * 7, 10, -100 + G.r() * 20, SIL, G.ink); return s; },
    egret: function (G) { return g(84, 102, 0, 1.15, p('M-12 -2q4 -8 14 -6q8 2 6 8q-10 4 -20 -2z', { f: '#F6F3EC', s: '#3A3A3A', w: 0.7 }) + p('M-12 -2q-8 2 -12 6q8 -2 12 -2', { f: '#F6F3EC', s: '#3A3A3A', w: 0.5 }) + p('M6 -6q4 -6 0 -12q-3 -6 2 -10q4 -2 6 0', { s: '#F6F3EC', w: 3 }) + p('M6 -6q4 -6 0 -12q-3 -6 2 -10q4 -2 6 0', { s: '#3A3A3A', w: 0.5 }) + p('M14 -28l10 2l-10 1z', { f: '#2A2A2A' }) + c(12, -28, 0.7, { f: '#D9B23C' }) + p('M-2 4l1 10l-1 8M4 3q4 4 2 8', { s: '#2A2A2A', w: 1 }) + p('M-3 22h4', { s: '#2A2A2A', w: 1 })); },
    riverflow: function (G) { return rain(G, 30, 0.6) + p('M160 70q-6 20 6 40q8 18 2 30', { s: '#4F7FA8', w: 3 }) + p('M152 96l-6 -4M178 110l6 -4', { s: '#4F7FA8', w: 1.4 }); },
    bridge: function (G) { return p('M100 84h140v-8h-140z', { f: '#8F8566', s: G.ink, w: 1 }) + p('M120 84q50 -2 100 0v6q-50 30 -100 0z', { f: '#2F3A44', s: 'none', op: 0.35 }) + p('M126 84q44 -32 88 0', { s: G.ink, w: 1.2 }); },
    mandarin: function (G) { return g(132, 106, 0, 1.2, p('M-10 0q0 -7 10 -7q9 0 11 4q-2 7 -11 7q-9 0 -10 -4z', { f: '#B76A3A', s: '#2E2418', w: 0.6 }) + p('M-2 -6l3 -8l4 7z', { f: ORG, s: '#2E2418', w: 0.5 }) + c(9, -8, 4.4, { f: '#5B6A3A', s: '#2E2418', w: 0.6 }) + p('M6 -9q4 -1 8 1M5 -11l-4 -2', { s: '#F4EEDD', w: 1.2 }) + p('M13 -7l4 1l-4 1.4z', { f: RED }) + c(10.4, -8.4, 0.7, { f: '#111' }) + p('M-6 0q6 3 14 0', { s: '#E6D8B8', w: 1.4 })) + g(212, 110, 0, 1.1, p('M-10 0q0 -6 9 -6q9 0 10 4q-2 6 -10 6q-8 0 -9 -4z', { f: '#8E8070', s: '#2E2418', w: 0.6 }) + c(8, -7, 4, { f: '#8E8070', s: '#2E2418', w: 0.6 }) + p('M7 -8q3 0 5 2', { s: '#F4EEDD', w: 1 }) + p('M12 -6l3 1l-3 1z', { f: '#4A4038' })); },
    puddle: function (G) { return el(170, 116, 60, 14, { f: '#BFD7E6', s: G.ink, w: 1 }) + cloud(150, 116, 0.5, '#FFFFFF', 0.9) + cloud(196, 118, 0.4, '#FFFFFF', 0.9); },
    pool: function (G) { return el(166, 112, 50, 16, { f: '#2F5B78', s: G.ink, w: 1 }) + el(166, 108, 30, 6, { f: '#4C7A98', op: 0.6 }) + p('M100 60v60M240 60v60', { s: ROCK, w: 8, op: 0.6 }); },
    // 오름
    eoksae: function (G) { var s = ''; for (var i = 0; i < 18; i++) { var x = 120 + i * 8 + G.r() * 6, h = 30 + G.r() * 16; s += p('M' + f(x) + ' 132q-2 -' + f(h / 2) + ' 4 -' + f(h), { s: '#9C8E60', w: 1 }) + p('M' + f(x + 4) + ' ' + f(132 - h) + 'q8 2 12 10M' + f(x + 4) + ' ' + f(132 - h) + 'q6 -2 10 4', { s: '#E8DCC0', w: 2.2 }); } return s; },
    noru: function (G) { return g(110, 124, 0, 1.02, deer(G)); },
    horses: function (G) { return p('M0 98h330', { s: '#3A3530', w: 2, da: '6 3', op: 0.7 }) + g(74, 97, 0, 0.55, horse('#8A5A34')) + '<g transform="translate(124 96) scale(-0.55 0.55)">' + horse('#2E221A') + '</g>' + g(258, 98, 0, 0.5, horse('#A0703F')); },
    crow: function (G) { return crowSit(216, 108, 1); },
    janggi: function (G) { G.sub = [186, 122, -18, 1]; return g(150, 74, -8, 1.15, pheasant(G)) + p('M192 94l-10 6M200 100l-12 4', { s: G.ink, w: 0.7, op: 0.5 }); },
    dongbaek: function (G) {
      function flower(x, y, sc) { var s = ''; for (var i = 0; i < 5; i++) { var a = i * 72 - 90; s += el(Math.cos(a * Math.PI / 180) * 6, Math.sin(a * Math.PI / 180) * 6, 6.5, 5, { f: '#C2352B', s: '#7E1F18', w: 0.7 }, a); } return g(x, y, 0, sc, s + c(0, 0, 3.6, { f: '#F2C94C', s: '#B08A2A', w: 0.6 }) + p('M-2 -1l-1 -3M1 -1l1 -3M0 0v-4', { s: '#B08A2A', w: 0.7 })); }
      function leaf(x, y, r) { return g(x, y, r, 1, p('M0 0q8 -7 18 0q-8 7 -18 0z', { f: '#2E4A2C', s: G.ink, w: 0.6 }) + p('M2 0h14', { s: '#5C7A4E', w: 0.6 })); }
      G.sub = [200, 120, -4, 1.1];
      return p('M0 10q40 4 70 20q20 10 40 8', { s: '#5A4632', w: 3 }) + leaf(40, 16, 20) + leaf(70, 30, -10) + leaf(96, 36, 30) + flower(58, 22, 0.9) +
        p('M120 60q6 4 2 10', { s: '#C2352B', w: 2, op: 0.6 }) + leaf(140, 124, -20) + leaf(158, 126, 15) + flower(152, 116, 1.5);
    },
    yuchae: function (G) { var s = ''; for (var i = 0; i < 160; i++) s += c(G.r() * W, 108 + G.r() * 32, 1.5, { f: '#F2D33C', op: 0.9 }); for (i = 0; i < 8; i++) s += c(170 + G.r() * 20, 110 + G.r() * 6, 0.8, { f: '#E0B020' }); return s; },
    gosari: function (G) { var s = person(G, 72, 128, 1.05, 'bend', '#9A6A3E') + person(G, 252, 126, 0.95, 'bend', '#7E6A4A'); for (var i = 0; i < 6; i++) { var x = 110 + i * 22; s += p('M' + x + ' 138v-12q0 -6 5 -6q4 0 3 4q-1 3 -4 1', { s: '#6B5A2E', w: 1.4 }); } return s; },
    memil: function (G) { var s = ''; for (var i = 0; i < 180; i++) s += c(G.r() * W, 106 + G.r() * 34, 1.2, { f: '#FFFFFF', op: 0.95 }); return s; },
    craterfog: function (G) { G.sub = [176, 116, -6, 1]; return p('M0 76q60 -40 120 -36q40 0 60 10q60 -14 150 26V140H0z', { f: '#F6F1E4', s: 'none', op: 0.8 }) + p('M60 60q60 -30 120 -10', { s: G.ink, w: 1, op: 0.3 }) + '<rect y="90" width="330" height="50" fill="#F6F1E4" opacity=".55"/>'; },
    hikers: function (G) { return person(G, 232, 126, 1.1, 'phone', '#4A5A78', '#3A3A40') + person(G, 258, 124, 1, 'stand', '#B0584A', '#3A3A40') + p('M218 106l-8 -6M216 112l-10 0M218 118l-8 6', { s: OCH, w: 1, op: 0.8 }); },
    orumstars: function (G) { return stars(G, 90, 90); },
    paraglider: function (G) { return p('M90 40q50 -26 100 0q-50 -12 -100 0z', { f: RED, s: '#3A2E22', w: 0.8 }) + p('M104 33q-2 4 0 6M120 28v8M140 27v9M160 28v8M176 33q2 4 0 6', { s: '#7A2A20', w: 0.6 }) + p('M92 40l46 34M188 40l-46 34M120 33l18 41M160 33l-18 41', { s: '#3A2E22', w: 0.4 }) + person(G, 140, 92, 0.6, 'stand', '#2E3E5A') + p('M40 60q100 -50 230 -10', { s: G.ink, w: 0.7, da: '3 4', op: 0.4 }); },
    drums: function (G) { var s = ''; var cols = ['#9A6A3E', '#4A5A78', '#EDE4D0', '#9A6A3E', '#7E6A4A', '#B0584A']; for (var i = 0; i < 6; i++) s += person(G, 30 + i * 18, 106, 0.62, i % 2 ? 'stand' : 'walk', cols[i]); return s + person(G, 146, 106, 0.75, 'drum', '#EDE4D0', '#D8CDB4') + el(162, 98, 9, 8, { f: RED, s: '#2E2418', w: 0.8 }) + el(162, 92, 9, 2.6, { f: '#E8D9B4', s: '#2E2418', w: 0.6 }) + p('M154 98h16M156 102h12', { s: '#E0B040', w: 0.8 }) + p('M250 70q-4 -10 2 -16q2 6 6 2q2 8 -8 14z', { f: ORG, s: RED, w: 0.8 }); },
    ridges: function (G) { var s = ''; ['#B8A898', '#9A8E84', '#7C746C', '#5E5A54'].forEach(function (col, i) { var y = 70 + i * 14; s += ridge(G, 'M0 ' + y + 'q50 -30 100 -6q40 -24 90 -2q60 -30 140 4V' + H + 'H0z', G.night ? '#3A4048' : col, 0.5 + i * 0.1, i < 2) + mist(G, y + 8, 150, G.night ? 0.1 : 0.55); }); return s; },
    frogs: function (G) { var s = el(170, 124, 80, 14, { f: '#7FA2A2', s: G.ink }); for (var i = 0; i < 10; i++) s += p('M' + (96 + i * 16) + ' 124v-' + (16 + (i % 3) * 6), { s: '#5E7A34', w: 1.2 }); [[150, 120], [196, 122]].forEach(function (q) { s += g(q[0], q[1], 0, 1, el(0, 0, 6, 4, { f: '#5E8A3A', s: G.ink, w: 0.8 }) + c(-3, -4, 1.6, { f: '#5E8A3A', s: G.ink, w: 0.6 }) + c(3, -4, 1.6, { f: '#5E8A3A', s: G.ink, w: 0.6 })); }); G.sub = [250, 112, -6, 1]; return s; },
    windgrass: function (G) { var s = ''; for (var i = 0; i < 24; i++) { var x = G.r() * W; s += 'M' + f(x) + ' 136q8 -6 20 -8'; } return wind(G, 40, 7) + p(s, { s: GRN, w: 1.4 }); },
    // 하늘
    crows: function (G) { var s = ''; for (var i = 0; i < 6; i++) { var x = 40 + G.r() * 250, y = 18 + G.r() * 60; if (Math.abs(x - 165) < 30 && Math.abs(y - 58) < 20) x += 60; s += bird(x, y, 9, '#17161A', 1.6); } return s; },
    tangerine: function (G) { var s = p('M0 112h330V140H0z', { f: '#5E6A50', s: 'none', op: 0.6 }); for (var i = 0; i < 120; i++) s += c(G.r() * W, 114 + G.r() * 24, 1.6, { f: ORG }); return s; },
    halla: function (G) { return p('M60 100q60 -70 110 -76q50 6 110 76z', { f: lg(G, 'hl', [[0, '#4F5A52', 0.9], [1, '#4F5A52', 0.1]]), s: G.ink, w: 1 }) + p('M140 32q30 -12 60 0l-6 10l-10 -6l-8 8l-10 -8l-10 6l-8 -8z', { f: SNOW, s: G.ink, w: 0.8 }); },
    fields: function (G) { var s = '', cols = ['#C8B77A', '#9FAE6A', '#B9A06A', '#D4C79A', '#8FA060']; for (var i = 0; i < 9; i++) s += p('M' + (i * 38 - 10) + ' 96l40 -2l6 46h-42z', { f: cols[i % 5], s: '#3A3530', w: 1.4, da: '2 1.5', op: 0.6 }); return s; },
    swallow: function (G) { return p('M120 70q30 -40 70 -16q20 16 -10 30q-40 10 -60 -14', { s: G.ink, w: 0.7, da: '3 3', op: 0.5 }) + g(118, 66, 20, 1.2, p('M6 0q-4 -2 -10 -1l-8 -6l4 6l-6 2l6 0l-4 6l8 -6q6 1 10 -1z', { f: '#22283A', s: '#111', w: 0.4 }) + p('M2 -1q-6 -8 -14 -10q4 4 8 10zM2 1q-6 8 -14 10q4 -4 8 -10z', { f: '#22283A', s: '#111', w: 0.4 }) + c(5, 0.4, 1.4, { f: '#B4452B' }) + p('M1 1q3 1 4 0', { s: '#F4EEDD', w: 0.8 })); },
    rainbow: function (G) { var s = ''; ['#C9524A', '#E0873A', '#E5C84C', '#7FA05A', '#5A84B0', '#6A5A9A'].forEach(function (col, i) { s += p('M' + (30 + i * 5) + ' 110a' + (135 - i * 5) + ' ' + (100 - i * 5) + ' 0 0 1 ' + (270 - i * 10) + ' 0', { s: col, w: 4.2, op: 0.3 }); }); return s + rain(G, 14, 0.3); },
    gust: function (G) { G.sub = [165, 60, 50, 1]; return p('M120 60a45 30 0 1 0 90 0a35 22 0 1 0 -70 0a24 15 0 1 0 48 0', { s: G.ink, w: 1, op: 0.55 }); },
    orumdots: function (G) { var s = p('M0 100h330V140H0z', { f: '#D6D0B4', s: 'none', op: 0.7 }); for (var i = 0; i < 22; i++) { var x = G.r() * W, y = 106 + G.r() * 30, r = 6 + G.r() * 8; s += p('M' + f(x - r) + ' ' + f(y) + 'q' + f(r) + ' ' + f(-r * 1.1) + ' ' + f(r * 2) + ' 0z', { f: '#6F8A4E', s: G.ink, w: 0.7 }); } return s; }
  };

  // 소나무 가지를 두를 장면 (위쪽에 다른 그림이 있는 장면은 빼고, 열에 여섯쯤)
  var NOPINE = ' dongbaek paraglider craterfog orumstars ridges drums ';
  // 새로 그린 수묵담채 그림 (img/tales/sNN_k.jpg: NN번째 장의 k번째 칸). 여기 없는 장면은 아래 SVG 그림이 그대로 나옴
  var SHEETS = [
    'galchi jipeo sangalchi hanchi', 'jari bangeo dolphin dolphins', 'sumbi taewak bulteok wondam', 'seaweed myeolchi gull cormorant',
    'jellyfish turtle fog yunseul', 'sunset stars lighthouse bigwave', 'spray planewind rainrings child', 'wavetouch sunrise udo hamel',
    'surfers horselights janghancheol waterfall', 'cargo flyingfish whale darksea', 'fishingboat kids mara barley', 'biyang eunu egret riverflow',
    'bridge mandarin puddle pool', 'eoksae noru horses crow', 'janggi dongbaek yuchae gosari', 'memil craterfog hikers orumstars',
    'paraglider drums ridges frogs', 'windgrass crows tangerine halla', 'fields swallow rainbow gust', 'orumdots'
  ];
  var PIC = {};
  SHEETS.forEach(function (row, i) { row.split(' ').forEach(function (a, k) { PIC[a] = 'img/tales/s' + (i < 9 ? '0' : '') + (i + 1) + '_' + (k + 1) + '.jpg'; }); });
  function draw(info, uid, label) {
    if (PIC[info.art]) {
      var al = String(label || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
      return '<figure class="dfig tfig pic"><img src="' + PIC[info.art] + '" alt="' + al + '" decoding="async" onerror="this.parentNode.style.display=\'none\'"></figure>';
    }
    uid = String(uid).replace(/\W/g, '');
    var where = BASE[info.where] ? info.where : 'sea';
    var G = { r: rng(hash(uid + (info.art || ''))), night: !!info.night, eve: !info.night && !!info.eve, kind: info.kind, sub: null, uid: uid, defs: '', n: 0 };
    BRUSH = !!meas(); BRR = rng(hash(uid + 'brush')); WF = 'wf' + uid;
    G.ink = G.night ? '#E8DFC8' : INK;
    G.wave = G.night ? '#A8B4C0' : '#5D6A68';
    var bg = sky(G) + BASE[where](G);
    var m = A[info.art] ? A[info.art](G) : '';
    var pos = G.sub || SUB[where];
    if (G.kind === 'plane' && where === 'sea' && !G.sub) pos = [260, 124];
    if (G.kind === 'plane' && (where === 'off' || where === 'isl' || where === 'riv') && !G.sub) pos = [pos[0], pos[1] - 4];
    var usePine = (where === 'orum' || where === 'riv') && NOPINE.indexOf(' ' + info.art + ' ') < 0 && hash(uid + 'pine') % 10 < 6;
    var fg = (usePine ? pine(G, hash(uid) % 2 === 1) : '') + m + subject(G, pos[0], pos[1], pos[2], pos[3]);
    var defs = '<defs>' + G.defs +
      // 바탕: 가장자리가 번지고 흐릿한 먹물 (담채)
      '<filter id="wa' + uid + '" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency="0.03" numOctaves="3" seed="' + (hash(uid) % 97) + '"/><feDisplacementMap in="SourceGraphic" scale="4" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="0.5"/></filter>' +
      // 소재: 붓 떨림, 색은 조금 가라앉게
      '<filter id="br' + uid + '" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="' + (hash(uid) % 89) + '"/><feDisplacementMap in="SourceGraphic" scale="1.6" xChannelSelector="R" yChannelSelector="G" result="d"/>' +
      // 먹이 한지에 스며 번진 자국: 흐리게 퍼진 그림자를 옅게 깔고 그 위에 획
      '<feGaussianBlur in="d" stdDeviation="0.9" result="b"/><feComponentTransfer in="b" result="bb"><feFuncA type="linear" slope="0.38"/></feComponentTransfer><feMerge result="m"><feMergeNode in="bb"/><feMergeNode in="d"/></feMerge>' +
      // 물감은 석채처럼 가라앉게: 채도를 낮추고 누렇게 바랜 쪽으로
      '<feColorMatrix in="m" type="saturate" values="0.62" result="s"/><feColorMatrix in="s" type="matrix" values="0.96 0.04 0 0 0.01  0.02 0.94 0.03 0 0.01  0 0.06 0.86 0 0  0 0 0 1 0"/></filter>' +
      // 마른 붓: 군데군데 먹이 비는 결
      '<filter id="dry' + uid + '" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="3" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 2" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>' +
      // 담채: 물감이 종이에 스며 가장자리가 흐릿하고 고르지 않게
      '<filter id="wf' + uid + '" x="-10%" y="-10%" width="120%" height="120%"><feTurbulence type="fractalNoise" baseFrequency="0.09" numOctaves="2" seed="7"/><feDisplacementMap in="SourceGraphic" scale="2.6" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="0.55"/></filter>' +
      '<filter id="bl' + uid + '" x="-5%" y="-20%" width="110%" height="140%"><feGaussianBlur stdDeviation="1.8"/></filter>' +
      '<filter id="ms' + uid + '" x="-30%" y="-200%" width="160%" height="500%"><feGaussianBlur stdDeviation="5"/></filter>' +
      '<filter id="pp' + uid + '" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" seed="11"/><feColorMatrix values="0 0 0 0 0.42  0 0 0 0 0.35  0 0 0 0 0.24  1.1 0 0 0 -0.5"/></filter></defs>';
    var s = defs + '<g filter="url(#wa' + uid + ')">' + bg + '</g><g filter="url(#br' + uid + ')">' + fg + '</g>' +
      '<rect width="' + W + '" height="' + H + '" filter="url(#pp' + uid + ')" opacity=".22"/>' +
      // 왼쪽 아래 붉은 낙관 '漂流'
      '<g transform="translate(12 ' + (H - 34) + ')" opacity=".85"><rect width="12" height="23" rx="1" fill="none" stroke="' + RED + '" stroke-width="1.1"/><text x="6" y="10" font-size="8.5" text-anchor="middle" fill="' + RED + '">漂</text><text x="6" y="20" font-size="8.5" text-anchor="middle" fill="' + RED + '">流</text></g>';
    var lab = String(label || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
    return '<figure class="dfig tfig"><svg viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="' + lab + '">' + s + '</svg></figure>';
  }
  root.DriftArt = { draw: draw, keys: Object.keys(A) };
})(typeof window !== 'undefined' ? window : this);
