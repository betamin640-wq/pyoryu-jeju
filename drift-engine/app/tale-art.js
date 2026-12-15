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
  function p(d, o) {
    return '<path d="' + d + '" fill="' + at(o, 'f', 'none') + '" stroke="' + at(o, 's', INK) + '" stroke-width="' + at(o, 'w', 1.3) +
      '" stroke-linecap="round" stroke-linejoin="round"' + (at(o, 'op') != null ? ' opacity="' + o.op + '"' : '') +
      (at(o, 'da') ? ' stroke-dasharray="' + o.da + '"' : '') + (at(o, 'flt') ? ' filter="url(#' + o.flt + ')"' : '') + '/>';
  }
  function c(x, y, r, o) {
    return '<circle cx="' + f(x) + '" cy="' + f(y) + '" r="' + f(r) + '" fill="' + at(o, 'f', 'none') + '" stroke="' + at(o, 's', 'none') +
      '" stroke-width="' + at(o, 'w', 1.2) + '"' + (at(o, 'op') != null ? ' opacity="' + o.op + '"' : '') + '/>';
  }
  function el(x, y, rx, ry, o, rot) {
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
    var s = '', row = 0;
    for (var y = y0; y <= y1; y += 8 + row * 0.6, row++) {
      var len = 6 + row * 1.2, gap = 16 + row * 2.4;
      for (var x = (row % 2) * gap / 2 - 8 + G.r() * 6; x < W; x += gap + G.r() * 6) s += 'M' + f(x) + ' ' + f(y) + 'q' + f(len / 2) + ' ' + f(-len / 2.4) + ' ' + f(len) + ' 0q-2 -2.4 -4 -1';
    }
    return p(s, { s: col || G.wave, w: 1, op: op != null ? op : 0.6 });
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
  function fish(x, y, len, dir, col, ink, o) {
    var h = len * 0.32, d = 'M0 0q' + f(len / 2) + ' ' + f(-h) + ' ' + f(len) + ' 0q' + f(-len / 2) + ' ' + f(h) + ' ' + f(-len) + ' 0z' +
      'M0 0l' + f(-len * 0.3) + ' ' + f(-h * 0.8) + 'v' + f(h * 1.6) + 'z';
    return g(x, y, dir || 0, 1, p(d, { f: col, s: ink, w: 0.8, op: at(o, 'op', 1) }) + c(len * 0.8, -h * 0.12, 0.9, { f: ink }));
  }
  function bird(x, y, sz, col, w) { return p('M' + f(x - sz) + ' ' + f(y) + 'q' + f(sz / 2) + ' ' + f(-sz * 0.7) + ' ' + f(sz) + ' 0q' + f(sz / 2) + ' ' + f(-sz * 0.7) + ' ' + f(sz) + ' 0', { s: col, w: w || 1.4 }); }
  function person(G, x, y, sc, pose) {
    var s = c(0, -22, 4, { f: G.ink });
    if (pose === 'bend') s = c(10, -13, 3.6, { f: G.ink }) + p('M8 -12q-8 -8 -16 -2M-8 -14l-2 14M-8 -14l4 14M2 -10l2 9', { s: G.ink, w: 1.6 }) + p('M5 -16q5 -6 10 0z', { f: OCH, s: G.ink, w: 0.8 });
    else if (pose === 'run') s += p('M0 -18l-3 10M-3 -8l-6 8M-3 -8l5 7M-1 -15l-7 -3M-1 -15l7 2', { s: G.ink, w: 1.6 });
    else if (pose === 'arms') s += p('M0 -18v10M0 -8l-4 8M0 -8l4 8M0 -15l-6 -6M0 -15l6 -6', { s: G.ink, w: 1.6 });
    else s += p('M0 -18v10M0 -8l-4 8M0 -8l4 8M0 -15l-5 5M0 -15l5 5', { s: G.ink, w: 1.6 });
    return g(x, y, 0, sc || 1, s);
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
    for (var i = 0; i < n; i++) { var x = G.r() * W, y = y0 + G.r() * (y1 - y0); s += 'M' + f(x) + ' ' + f(y) + 'q-1 -5 -3 -7M' + f(x) + ' ' + f(y) + 'q1 -6 4 -8'; }
    return p(s, { s: col || (G.night ? '#8A8E7A' : '#4A4A3A'), w: 0.9, op: 0.7 });
  }
  // 먼 산: 능선은 짙게, 아래로 갈수록 옅어지는 먹 번짐
  function ridge(G, d, top, op, blur) {
    return p(d, { f: lg(G, 'rg' + (G.n++), [[0, top, op], [1, top, 0]]), s: 'none', flt: blur ? 'bl' + G.uid : null }) + p(d.replace(/V\d+H0z$/, ''), { s: top, w: 1.2, op: Math.min(1, op + 0.15) });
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
    bangeo: function (G) { return p('M60 54q10 -6 20 0z', { f: '#6C6A52', s: G.ink, w: 0.8 }) + fish(90, 76, 30, -30, '#6F8798', G.ink) + p('M96 70l20 -10', { s: OCH, w: 1.4 }) + fish(140, 84, 26, 20, '#6F8798', G.ink) + p('M80 92q6 -8 12 0M134 98q6 -8 12 0', { s: '#FFFFFF', w: 1.2 }); },
    dolphin: function (G) { return g(110, 88, 0, 1, p('M-30 4q20 -22 52 -4l6 6', { f: '#7A8C99', s: G.ink, w: 1.2 }) + p('M-4 -12l4 -10l6 9', { f: '#7A8C99', s: G.ink, w: 1 }) + p('M-14 -14q-2 -8 2 -12M-10 -14q2 -8 6 -10', { s: '#FFFFFF', w: 1.2 })) + g(176, 94, 0, 0.6, p('M-30 4q20 -22 52 -4l6 6', { f: '#8A9CA8', s: G.ink, w: 1.4 }) + p('M-4 -12l4 -10l6 9', { f: '#8A9CA8', s: G.ink, w: 1.2 })); },
    dolphins: function (G) { var s = ''; [[60, 80, -20], [110, 70, -10], [160, 82, 10]].forEach(function (q) { s += g(q[0], q[1], q[2], 0.8, p('M-24 10q4 -26 24 -26q20 0 24 26', { s: G.ink, w: 0 }) + p('M-20 8q8 -24 26 -22q10 2 16 14q-8 -4 -16 -2q-14 2 -26 10z', { f: '#7A8C99', s: G.ink, w: 1.2 })); }); return s + p('M50 96q8 -8 16 0M100 92q8 -8 16 0M150 98q8 -8 16 0', { s: '#FFFFFF', w: 1.4 }); },
    sumbi: function (G) { return el(118, 86, 6, 7, { f: ROCK, s: G.ink }) + el(118, 85, 4, 2.2, { f: SIL, s: G.ink, w: 0.8 }) + c(146, 90, 8, { f: ORG, s: G.ink }) + p('M138 90h16M146 82v16', { s: G.ink, w: 0.7 }) + p('M100 70q-6 -10 2 -18M92 72q-10 -14 2 -26', { s: G.ink, w: 1 }); },
    taewak: function (G) { return c(160, 94, 10, { f: ORG, s: G.ink }) + p('M150 94h20M160 84v20M153 87l14 14M167 87l-14 14', { s: G.ink, w: 0.6 }) + p('M160 104q-6 14 0 26q8 -12 0 -26', { s: G.ink, w: 0.8, da: '1.5 2.5' }); },
    bulteok: function (G) { var s = ''; for (var i = 0; i < 11; i++) { var a = Math.PI * (0.95 + i * 0.11); s += el(80 + Math.cos(a) * 42, 126 + Math.sin(a) * 18, 7, 5, { f: '#7A7264', s: INK, w: 0.7 }); } return s + p('M80 124q-6 -10 0 -18q2 8 6 4q2 8 -6 14z', { f: ORG, s: RED, w: 1 }) + person(G, 60, 128, 0.8) + person(G, 98, 128, 0.8) + p('M80 104q-4 -10 2 -18q-4 -8 2 -16', { s: G.ink, w: 0.8, op: 0.5 }); },
    wondam: function (G) { var s = ''; for (var i = 0; i <= 20; i++) { var a = Math.PI * (1.05 + i * 0.045); s += el(205 + Math.cos(a) * 120, 136 + Math.sin(a) * 52, 6, 4, { f: ROCK, s: G.ink, w: 0.7 }); } return s; },
    seaweed: function (G) { var s = ''; for (var i = 0; i < 9; i++) { var x = 110 + i * 14; s += p('M' + x + ' 140q-6 -12 2 -22t-2 -20', { s: '#9A8A44', w: 1.6 }) + c(x - 2, 126, 1.6, { f: '#9A8A44' }) + c(x + 1, 114, 1.6, { f: '#9A8A44' }); } return el(170, 136, 70, 10, { f: ROCK, s: G.ink }) + s; },
    myeolchi: function (G) { var s = ''; for (var i = 0; i < 90; i++) { var cx = i < 45 ? 90 : 230, a = G.r() * 6.28, r = G.r() * 26; s += 'M' + f(cx + Math.cos(a) * r * 1.6) + ' ' + f(100 + Math.sin(a) * r * 0.7) + 'l5 -1'; } return p(s, { s: '#D8DEE0', w: 1.8, op: 0.9 }); },
    gull: function (G) { G.sub = [180, 104, -8, 1.4]; return g(180, 86, 0, 1, el(0, 0, 12, 7, { f: SNOW, s: G.ink }) + p('M-8 -2q8 -8 18 0', { f: '#A7AEB3', s: G.ink, w: 1 }) + c(10, -7, 4.5, { f: SNOW, s: G.ink }) + p('M14 -7l6 1l-6 2', { f: OCH, s: G.ink, w: 0.7 }) + c(11, -8, 0.8, { f: G.ink }) + p('M-2 7v5M3 7v5', { s: OCH, w: 1.2 })); },
    cormorant: function (G) { var s = el(130, 124, 50, 14, { f: ROCK, s: G.ink }); [[110, 108], [150, 106]].forEach(function (q) { s += g(q[0], q[1], 0, 1, p('M0 0q-2 -12 2 -18q4 -2 6 2', { s: ROCK, w: 4 }) + p('M0 -6l-20 -10l4 12zM0 -6l20 -10l-4 12z', { f: ROCK, s: G.ink, w: 0.8 }) + p('M8 -16l5 1', { s: OCH, w: 1.4 })); }); return s; },
    jellyfish: function (G) { var s = ''; [[120, 100], [250, 92], [150, 124], [280, 120]].forEach(function (q) { s += g(q[0], q[1], 0, 1.6, p('M-8 0q8 -14 16 0z', { f: '#FFFFFF', s: '#7F93A3', w: 0.8, op: 0.9 }) + p('M-5 0q-2 6 0 12M0 0q2 6 0 14M5 0q-2 6 0 11', { s: '#7F93A3', w: 0.7 })); }); return s; },
    turtle: function (G) { return g(140, 100, -10, 1, el(0, 0, 18, 11, { f: '#7C7A4E', s: G.ink }) + p('M-10 -4l6 -5h8l6 5l-6 5h-8z', { s: '#A5A26E', w: 0.8 }) + c(22, -4, 5, { f: '#8C8A5A', s: G.ink }) + c(24, -5, 0.8, { f: G.ink }) + p('M-6 9l-8 8M8 9l8 7', { s: '#7C7A4E', w: 3 })); },
    fog: function (G) { var s = p('M60 54h40l-4 4h-32z', { f: ROCK, s: 'none', op: 0.25 }); for (var i = 0; i < 6; i++) s += '<rect x="' + f(-20 + G.r() * 60) + '" y="' + (40 + i * 16) + '" width="' + f(240 + G.r() * 120) + '" height="12" rx="6" fill="#F6F1E4" opacity=".75"/>'; return s; },
    yunseul: function (G) { var s = ''; for (var i = 0; i < 40; i++) { var x = G.r() * W, y = 64 + G.r() * 70; s += 'M' + f(x - 2.5) + ' ' + f(y) + 'h5M' + f(x) + ' ' + f(y - 2.5) + 'v5'; } return c(60, 22, 10, { f: '#FBE6A8', op: 0.8 }) + p(s, { s: '#FFFFFF', w: 1.1 }); },
    sunset: function (G) { return p('M150 70h120M170 80h80M190 92h50', { s: ORG, w: 2, op: 0.6 }) + c(210, 98, 22, { f: ORG, op: 0.18 }); },
    stars: function (G) { return stars(G, 60, 56) + p('M0 40q160 -40 330 -10', { s: '#FFFFFF', w: 14, op: 0.06 }) + (function () { var s = ''; for (var i = 0; i < 20; i++) s += c(G.r() * W, 64 + G.r() * 70, 0.7, { f: '#F6EED6', op: 0.5 }); return s; })(); },
    lighthouse: function (G) { return p('M36 58l40 -120L130 260', { s: 'none' }) + p('M58 30L330 80V112L58 34z', { f: '#FFF2B8', s: 'none', op: G.night ? 0.3 : 0.4 }) + el(56, 64, 26, 8, { f: ROCK, s: G.ink }) + p('M50 62l3 -32h8l3 32z', { f: SNOW, s: G.ink, w: 1 }) + p('M52 44h10', { s: RED, w: 3 }) + p('M51 30h12l-6 -6z', { f: RED, s: G.ink, w: 0.8 }) + c(57, 32, 2.4, { f: '#FFE6A0' }); },
    bigwave: function (G) { G.sub = [150, 70, -40, 1.1]; return p('M0 140V110q60 -10 100 -40q40 -30 80 -20q30 8 30 30q-10 -16 -26 -14q-20 4 -14 22q-40 10 -60 40z', { f: lg(G, 'bw', [[0, '#7E8E90'], [1, '#4A5658']]), s: G.ink, w: 1.2 }) + p('M150 54q10 -6 18 -2M170 52q8 -4 14 2M184 58q6 0 8 8', { s: '#FFFFFF', w: 2 }); },
    spray: function (G) { var s = ''; for (var i = 0; i < 30; i++) { var a = -Math.PI * G.r(), r = 14 + G.r() * 30; s += c(210 + Math.cos(a) * r * 1.4, 96 + Math.sin(a) * r, 1 + G.r() * 2, { f: '#FFFFFF', op: 0.9 }); } return s + p('M180 104q10 -20 30 -24q20 4 30 24', { f: '#FFFFFF', s: 'none', op: 0.6 }); },
    planewind: function (G) { G.sub = [250, 122, -28, 1.1]; return wind(G, 70, 6); },
    rainrings: function (G) { var s = ''; for (var i = 0; i < 9; i++) { var x = 150 + G.r() * 140, y = 74 + G.r() * 56; s += el(x, y, 6, 2, { s: G.ink, w: 0.8, op: 0.6 }) + el(x, y, 11, 3.5, { s: G.ink, w: 0.6, op: 0.35 }); } return rain(G, 40) + s; },
    child: function (G) { return person(G, 230, 128, 0.9, 'run') + person(G, 180, 128, 1.15, 'arms') + p('M246 116q4 -4 8 0M252 112q4 -4 8 0', { s: G.ink, w: 0.8 }); },
    wavetouch: function (G) { return p('M196 140q10 -16 30 -18q10 -2 16 4q8 -6 14 -2q4 6 -2 12q20 0 76 4V140z', { f: '#FFFFFF', s: G.ink, w: 1, op: 0.85 }); },
    sunrise: function (G) { var s = ''; for (var i = 0; i < 7; i++) { var a = Math.PI * (1.1 + i * 0.13); s += 'M' + f(250 + Math.cos(a) * 22) + ' ' + f(52 + Math.sin(a) * 22) + 'L' + f(250 + Math.cos(a) * 34) + ' ' + f(52 + Math.sin(a) * 34); } return c(250, 50, 14, { f: ORG, op: 0.9 }) + p(s, { s: ORG, w: 1.4 }) + p('M190 58l12 -18h8l4 -4h30l6 6h6l14 16z', { f: '#5E5A44', s: G.ink, w: 1 }) + p('M204 44q30 4 56 0', { s: '#8F8A6A', w: 0.8 }); },
    udo: function (G) { return p('M0 70q160 -8 330 0V108q-160 10 -330 -2z', { f: '#8FD0C8', s: 'none', op: 0.45 }) + p('M200 58q30 -10 60 -6q20 0 30 6z', { f: '#6C6A52', s: G.ink, w: 1 }); },
    hamel: function (G) { return '<g opacity=".7">' + p('M60 56h56l-6 8h-46z', { f: '#6B4E32', s: G.ink, w: 1 }) + p('M64 56l-4 -8h10M76 56v-30M92 56v-34M106 56v-24', { s: G.ink, w: 1 }) + p('M70 30h12v18h-12zM85 26h14v22h-14zM100 34h11v14h-11z', { f: SNOW, s: G.ink, w: 0.8 }) + '</g>'; },
    surfers: function (G) { return p('M60 104q40 -30 90 -14q-20 -2 -30 14z', { f: '#6F8FA6', s: G.ink, w: 1 }) + el(100, 88, 14, 2.4, { f: RED, s: G.ink, w: 0.8 }, -10) + person(G, 100, 86, 0.7, 'arms') + el(60, 72, 12, 2, { f: OCH, s: G.ink, w: 0.8 }) + person(G, 60, 70, 0.6); },
    horselights: function (G) { function hl(x, col) { return p('M' + (x - 5) + ' 60v-20q0 -8 6 -10l6 -4l2 6q-4 2 -4 8v20z', { f: col, s: G.ink, w: 1 }) + c(x + 2, 32, 1.6, { f: '#FFE6A0' }); } return p('M200 62h110', { s: ROCK, w: 4 }) + hl(230, RED) + hl(280, SNOW); },
    janghancheol: function (G) { return g(110, 66, -12, 1, p('M-18 0h36l-6 7h-24z', { f: '#6B4E32', s: G.ink, w: 1 }) + p('M0 0v-22', { s: G.ink, w: 1 }) + p('M0 -22h12v16h-12z', { f: '#D8C8A0', s: G.ink, w: 0.8 })) + p('M70 80q20 -14 40 -4t40 0', { s: G.ink, w: 1.2 }); },
    waterfall: function (G) { return p('M0 30h70l8 30l-6 80H0z', { f: '#5A5246', s: G.ink, w: 1 }) + p('M70 32v68M74 34v66M78 38v60', { s: '#FFFFFF', w: 1.6, op: 0.9 }) + el(76, 104, 20, 6, { f: '#FFFFFF', op: 0.7 }) + p('M40 40q4 -10 10 -4M20 50q6 -8 12 0', { s: GRN, w: 2 }); },
    // 먼바다
    cargo: function (G) { return p('M200 54h96l-6 8h-86z', { f: ROCK, s: G.ink, w: 1 }) + '<rect x="210" y="44" width="16" height="10" fill="' + RED + '"/><rect x="228" y="44" width="16" height="10" fill="#4C6E8A"/><rect x="246" y="46" width="16" height="8" fill="' + OCH + '"/>' + p('M270 54v-14h12v14', { f: SNOW, s: G.ink, w: 0.8 }) + p('M40 110q60 -26 120 0t120 0', { s: G.ink, w: 1.4, op: 0.5 }); },
    flyingfish: function (G) { return g(150, 72, -14, 1, fish(0, 0, 26, 0, '#6F8798', G.ink) + p('M8 -2l6 -12l6 12M8 2l6 10l6 -10', { f: '#B8C8D2', s: G.ink, w: 0.8 })) + p('M100 82h-24M104 76h-18M98 88h-14', { s: G.ink, w: 0.8, da: '3 3' }); },
    whale: function (G) { return p('M200 62q40 -14 80 0z', { f: '#3A3F44', s: G.ink, w: 1 }) + p('M230 52l4 -6l3 6', { f: '#3A3F44', s: G.ink, w: 0.8 }) + p('M200 64q40 -6 80 0', { s: '#FFFFFF', w: 1, op: 0.6 }); },
    darksea: function (G) { return ''; },
    fishingboat: function (G) { return boat(G, 90, 66, 1.3) + person(G, 92, 58, 0.7, 'arms') + p('M80 70q40 20 80 30M90 70q30 30 70 34M100 70q24 30 60 38', { s: G.ink, w: 0.6, da: '2 2' }); },
    // 섬
    kids: function (G) { return p('M180 58q30 -10 120 -4v6z', { f: SAND, s: G.ink, w: 1 }) + person(G, 210, 57, 0.4, 'arms') + person(G, 226, 57, 0.4, 'run') + person(G, 244, 57, 0.4, 'arms'); },
    mara: function (G) { return p('M190 58q30 -4 110 0', { s: G.ink, w: 3 }) + el(190, 64, 20, 8, { f: ROCK, s: G.ink }) + p('M176 60q4 -18 14 -20q10 2 14 20', { f: '#FFFFFF', s: 'none', op: 0.85 }) + p('M184 44q6 -8 12 0M172 50q6 -6 10 0', { s: '#FFFFFF', w: 1.4 }); },
    barley: function (G) { var s = ''; for (var i = 0; i < 14; i++) s += 'M' + (205 + i * 6) + ' 50q2 -5 5 -7'; return p('M196 58q20 -10 100 -6v6z', { f: '#8DA65A', s: G.ink, w: 1 }) + p(s, { s: '#5E7A34', w: 1 }) + wind(G, 30, 3); },
    biyang: function (G) { G.sub = [176, 100, 20, 1.1]; return p('M100 120q30 -70 60 -70q30 0 70 70z', { f: '#3A3530', s: G.ink, w: 1.2 }) + p('M150 54q8 -6 16 0', { s: '#5A5246', w: 2 }); },
    // 하천
    eunu: function (G) { var s = ''; for (var i = 0; i < 7; i++) s += fish(150 + G.r() * 40, 84 + i * 7, 10, -100 + G.r() * 20, SIL, G.ink); return s; },
    egret: function (G) { return g(84, 100, 0, 1, el(0, 0, 10, 6, { f: SNOW, s: G.ink }) + p('M6 -3q6 -6 2 -12q-2 -6 4 -8', { s: SNOW, w: 3 }) + p('M6 -3q6 -6 2 -12q-2 -6 4 -8', { s: G.ink, w: 0.6 }) + p('M12 -23l8 2', { s: OCH, w: 1.4 }) + p('M0 6v14', { s: G.ink, w: 1 })); },
    riverflow: function (G) { return rain(G, 30, 0.6) + p('M160 70q-6 20 6 40q8 18 2 30', { s: '#4F7FA8', w: 3 }) + p('M152 96l-6 -4M178 110l6 -4', { s: '#4F7FA8', w: 1.4 }); },
    bridge: function (G) { return p('M100 84h140v-8h-140z', { f: '#8F8566', s: G.ink, w: 1 }) + p('M120 84q50 -2 100 0v6q-50 30 -100 0z', { f: '#2F3A44', s: 'none', op: 0.35 }) + p('M126 84q44 -32 88 0', { s: G.ink, w: 1.2 }); },
    mandarin: function (G) { return g(130, 104, 0, 1, el(0, 0, 10, 6, { f: ORG, s: G.ink, w: 1 }) + c(8, -6, 4.5, { f: '#5B6A3A', s: G.ink, w: 0.8 }) + p('M5 -7l7 1', { s: SNOW, w: 1.4 }) + p('M12 -6l4 1', { s: RED, w: 1.4 }) + p('M-2 -6l4 -6l3 6', { f: ORG, s: G.ink, w: 0.8 })) + g(214, 108, 0, 1, el(0, 0, 9, 5.5, { f: '#8E8070', s: G.ink, w: 1 }) + c(7, -5, 4, { f: '#8E8070', s: G.ink, w: 0.8 }) + p('M6 -6l5 1', { s: SNOW, w: 1 })); },
    puddle: function (G) { return el(170, 116, 60, 14, { f: '#BFD7E6', s: G.ink, w: 1 }) + cloud(150, 116, 0.5, '#FFFFFF', 0.9) + cloud(196, 118, 0.4, '#FFFFFF', 0.9); },
    pool: function (G) { return el(166, 112, 50, 16, { f: '#2F5B78', s: G.ink, w: 1 }) + el(166, 108, 30, 6, { f: '#4C7A98', op: 0.6 }) + p('M100 60v60M240 60v60', { s: ROCK, w: 8, op: 0.6 }); },
    // 오름
    eoksae: function (G) { var s = ''; for (var i = 0; i < 18; i++) { var x = 120 + i * 8 + G.r() * 6, h = 30 + G.r() * 16; s += p('M' + f(x) + ' 132q-2 -' + f(h / 2) + ' 4 -' + f(h), { s: '#9C8E60', w: 1 }) + p('M' + f(x + 4) + ' ' + f(132 - h) + 'q8 2 12 10M' + f(x + 4) + ' ' + f(132 - h) + 'q6 -2 10 4', { s: '#E8DCC0', w: 2.2 }); } return s; },
    noru: function (G) {
      var B = '#B9834A', E = '#4A3018', L = '#8A5A2E', W2 = '#F3EAD6', s = '';
      s += p('M-12 4q-3 10 -1 23M-6 5q1 10 -1 22M12 4q1 10 0 23M17 3q2 10 1 22', { s: L, w: 2.1 }) + p('M-13 27h3M-7 27h3M11 27h3M17 25h3', { s: '#2A1E14', w: 1.6 });
      s += p('M-19 -1q3 -11 19 -11q15 0 21 5q3 6 -1 12q-10 6 -24 4q-12 -2 -15 -10z', { f: B, s: E, w: 0.9 }) + p('M-10 7q11 4 23 0', { s: W2, w: 2.4, op: 0.9 });
      for (var i = 0; i < 9; i++) s += el(-12 + G.r() * 26, -7 + G.r() * 7, 1.2, 0.8, { f: W2, op: 0.85 });
      s += p('M13 -6q3 -11 6 -20l8 3q-2 10 -6 19z', { f: B, s: E, w: 0.9 }) + p('M16 -7q2 -8 4 -14', { s: W2, w: 2, op: 0.8 });
      s += p('M19 -27q7 -4 13 1q2 3 -2 5l-10 -1z', { f: B, s: E, w: 0.9 }) + c(31, -22.4, 1, { f: '#1A120C' }) + c(26, -24.6, 0.9, { f: '#1A120C' });
      s += p('M20 -27l-5 -6l6 2z', { f: B, s: E, w: 0.8 }) + p('M22 -29l-1 -8M21 -34l-3 -2M24 -29l2 -7M25 -33l3 -1', { s: '#5A3A1E', w: 1.1 });
      s += el(-19, -4, 3, 2.2, { f: W2, s: E, w: 0.5 });
      return g(116, 100, 0, 1.15, s);
    },
    horses: function (G) { var s = p('M0 96h330', { s: ROCK, w: 2, da: '6 3' }); [[70, 92], [110, 90], [250, 92]].forEach(function (q, i) { s += g(q[0], q[1], 0, 0.6, el(0, 0, 14, 7, { f: i === 1 ? '#3A2A20' : '#8A5A34', s: G.ink }) + p('M-9 5v12M-3 5v12M7 5v12M11 4v12', { s: G.ink, w: 2 }) + p('M10 -3l8 -12', { s: i === 1 ? '#3A2A20' : '#8A5A34', w: 6 }) + el(20, -16, 5, 3.4, { f: i === 1 ? '#3A2A20' : '#8A5A34', s: G.ink }, 30) + p('M-14 -2q-6 6 -4 14', { s: G.ink, w: 1.6 })); }); return s; },
    crow: function (G) { return g(214, 112, 0, 1, el(0, 0, 12, 7, { f: '#1F1E22', s: G.ink }) + c(10, -6, 5, { f: '#1F1E22' }) + p('M14 -8l9 4l-9 2z', { f: '#1F1E22', s: G.ink, w: 0.6 }) + p('M-10 2l-10 4M-2 7v6M3 7v6', { s: '#1F1E22', w: 1.6 }) + c(11, -7, 0.9, { f: SNOW })); },
    janggi: function (G) { G.sub = [182, 120, -18, 1]; return g(150, 72, -10, 1, el(0, 0, 12, 7, { f: '#9A5C2E', s: G.ink }) + c(11, -5, 4, { f: '#2F5A3A', s: G.ink, w: 0.8 }) + p('M8 -2h6', { s: SNOW, w: 1.4 }) + c(13, -6, 1.6, { f: RED }) + p('M-10 0l-28 6', { s: '#9A5C2E', w: 2.4 }) + p('M-2 -4l-12 -14l18 6zM-2 4l-10 12l16 -6z', { f: '#B58456', s: G.ink, w: 0.8 })) + p('M190 92l-10 6M198 98l-12 4', { s: G.ink, w: 0.8 }); },
    dongbaek: function (G) {
      function flower(x, y, sc) { var s = ''; for (var i = 0; i < 5; i++) { var a = i * 72 - 90; s += el(Math.cos(a * Math.PI / 180) * 6, Math.sin(a * Math.PI / 180) * 6, 6.5, 5, { f: '#C2352B', s: '#7E1F18', w: 0.7 }, a); } return g(x, y, 0, sc, s + c(0, 0, 3.6, { f: '#F2C94C', s: '#B08A2A', w: 0.6 }) + p('M-2 -1l-1 -3M1 -1l1 -3M0 0v-4', { s: '#B08A2A', w: 0.7 })); }
      function leaf(x, y, r) { return g(x, y, r, 1, p('M0 0q8 -7 18 0q-8 7 -18 0z', { f: '#2E4A2C', s: G.ink, w: 0.6 }) + p('M2 0h14', { s: '#5C7A4E', w: 0.6 })); }
      G.sub = [200, 120, -4, 1.1];
      return p('M0 10q40 4 70 20q20 10 40 8', { s: '#5A4632', w: 3 }) + leaf(40, 16, 20) + leaf(70, 30, -10) + leaf(96, 36, 30) + flower(58, 22, 0.9) +
        p('M120 60q6 4 2 10', { s: '#C2352B', w: 2, op: 0.6 }) + leaf(140, 124, -20) + leaf(158, 126, 15) + flower(152, 116, 1.5);
    },
    yuchae: function (G) { var s = ''; for (var i = 0; i < 160; i++) s += c(G.r() * W, 108 + G.r() * 32, 1.5, { f: '#F2D33C', op: 0.9 }); for (i = 0; i < 8; i++) s += c(170 + G.r() * 20, 110 + G.r() * 6, 0.8, { f: '#E0B020' }); return s; },
    gosari: function (G) { var s = person(G, 70, 126, 1, 'bend') + person(G, 250, 124, 0.9, 'bend'); for (var i = 0; i < 6; i++) { var x = 110 + i * 22; s += p('M' + x + ' 138v-12q0 -6 5 -6q4 0 3 4q-1 3 -4 1', { s: '#6B5A2E', w: 1.4 }); } return s; },
    memil: function (G) { var s = ''; for (var i = 0; i < 180; i++) s += c(G.r() * W, 106 + G.r() * 34, 1.2, { f: '#FFFFFF', op: 0.95 }); return s; },
    craterfog: function (G) { G.sub = [176, 116, -6, 1]; return p('M0 76q60 -40 120 -36q40 0 60 10q60 -14 150 26V140H0z', { f: '#F6F1E4', s: 'none', op: 0.8 }) + p('M60 60q60 -30 120 -10', { s: G.ink, w: 1, op: 0.3 }) + '<rect y="90" width="330" height="50" fill="#F6F1E4" opacity=".55"/>'; },
    hikers: function (G) { return person(G, 230, 124, 1.1) + person(G, 256, 122, 1) + p('M226 104h-8v-8h8z', { f: '#3A3F44', s: G.ink, w: 0.8 }) + p('M214 96l-8 -6M212 104l-10 0M214 110l-8 6', { s: OCH, w: 1.2 }); },
    orumstars: function (G) { return stars(G, 90, 90); },
    paraglider: function (G) { return p('M90 40q50 -26 100 0', { f: RED, s: G.ink, w: 1 }) + p('M100 34l10 -4M120 28v-4M150 28v-4M170 30l10 4', { s: OCH, w: 3 }) + p('M92 40l46 30M188 40l-46 30M120 32l18 38M160 32l-18 38', { s: G.ink, w: 0.5 }) + person(G, 140, 86, 0.6) + p('M40 60q100 -50 230 -10', { s: G.ink, w: 0.8, da: '3 4', op: 0.5 }); },
    drums: function (G) { var s = ''; for (var i = 0; i < 6; i++) s += person(G, 30 + i * 18, 104, 0.6); return s + el(160, 98, 10, 8, { f: RED, s: G.ink }) + el(160, 92, 10, 3, { f: '#E8D9B4', s: G.ink, w: 0.8 }) + p('M148 84l-6 -6M172 84l6 -6M160 80v-8', { s: G.ink, w: 1 }) + p('M250 70q-4 -10 2 -16q2 6 6 2q2 8 -8 14z', { f: ORG, s: RED, w: 0.8 }); },
    ridges: function (G) { var s = ''; ['#CDB8A2', '#AE9E90', '#8E837A', '#6E6862'].forEach(function (col, i) { var y = 70 + i * 14; s += p('M0 ' + y + 'q50 -30 100 -6q40 -24 90 -2q60 -30 140 4V' + H + 'H0z', { f: col, s: 'none', op: 0.75 }); }); return s; },
    frogs: function (G) { var s = el(170, 124, 80, 14, { f: '#7FA2A2', s: G.ink }); for (var i = 0; i < 10; i++) s += p('M' + (96 + i * 16) + ' 124v-' + (16 + (i % 3) * 6), { s: '#5E7A34', w: 1.2 }); [[150, 120], [196, 122]].forEach(function (q) { s += g(q[0], q[1], 0, 1, el(0, 0, 6, 4, { f: '#5E8A3A', s: G.ink, w: 0.8 }) + c(-3, -4, 1.6, { f: '#5E8A3A', s: G.ink, w: 0.6 }) + c(3, -4, 1.6, { f: '#5E8A3A', s: G.ink, w: 0.6 })); }); G.sub = [250, 112, -6, 1]; return s; },
    windgrass: function (G) { var s = ''; for (var i = 0; i < 24; i++) { var x = G.r() * W; s += 'M' + f(x) + ' 136q8 -6 20 -8'; } return wind(G, 40, 7) + p(s, { s: GRN, w: 1.4 }); },
    // 하늘
    crows: function (G) { var s = ''; for (var i = 0; i < 6; i++) { var x = 40 + G.r() * 250, y = 18 + G.r() * 60; if (Math.abs(x - 165) < 30 && Math.abs(y - 58) < 20) x += 60; s += el(x, y, 4, 2.4, { f: '#1F1E22' }) + bird(x, y - 1, 8, '#1F1E22', 2); } return s; },
    tangerine: function (G) { var s = p('M0 112h330V140H0z', { f: '#5E6A50', s: 'none', op: 0.6 }); for (var i = 0; i < 120; i++) s += c(G.r() * W, 114 + G.r() * 24, 1.6, { f: ORG }); return s; },
    halla: function (G) { return p('M60 100q60 -70 110 -76q50 6 110 76z', { f: lg(G, 'hl', [[0, '#4F5A52', 0.9], [1, '#4F5A52', 0.1]]), s: G.ink, w: 1 }) + p('M140 32q30 -12 60 0l-6 10l-10 -6l-8 8l-10 -8l-10 6l-8 -8z', { f: SNOW, s: G.ink, w: 0.8 }); },
    fields: function (G) { var s = '', cols = ['#C8B77A', '#9FAE6A', '#B9A06A', '#D4C79A', '#8FA060']; for (var i = 0; i < 9; i++) s += p('M' + (i * 38 - 10) + ' 96l40 -2l6 46h-42z', { f: cols[i % 5], s: '#3A3530', w: 1.4, da: '2 1.5', op: 0.6 }); return s; },
    swallow: function (G) { return p('M120 70q30 -40 70 -16q20 16 -10 30q-40 10 -60 -14', { s: G.ink, w: 0.8, da: '3 3', op: 0.6 }) + g(118, 66, 20, 1, el(0, 0, 6, 2.6, { f: '#26304A' }) + p('M-2 0l-10 -8M-2 0l-10 8', { s: '#26304A', w: 1.4 }) + p('M0 -1q-4 -10 -12 -12M0 1q-4 10 -12 12', { s: '#26304A', w: 2 }) + c(5, 0.6, 1.6, { f: RED })); },
    rainbow: function (G) { var s = ''; ['#C9524A', '#E0873A', '#E5C84C', '#7FA05A', '#5A84B0', '#6A5A9A'].forEach(function (col, i) { s += p('M' + (30 + i * 5) + ' 110a' + (135 - i * 5) + ' ' + (100 - i * 5) + ' 0 0 1 ' + (270 - i * 10) + ' 0', { s: col, w: 4.2, op: 0.3 }); }); return s + rain(G, 14, 0.3); },
    gust: function (G) { G.sub = [165, 60, 50, 1]; return p('M120 60a45 30 0 1 0 90 0a35 22 0 1 0 -70 0a24 15 0 1 0 48 0', { s: G.ink, w: 1, op: 0.55 }); },
    orumdots: function (G) { var s = p('M0 100h330V140H0z', { f: '#D6D0B4', s: 'none', op: 0.7 }); for (var i = 0; i < 22; i++) { var x = G.r() * W, y = 106 + G.r() * 30, r = 6 + G.r() * 8; s += p('M' + f(x - r) + ' ' + f(y) + 'q' + f(r) + ' ' + f(-r * 1.1) + ' ' + f(r * 2) + ' 0z', { f: '#6F8A4E', s: G.ink, w: 0.7 }); } return s; }
  };

  // 소나무 가지를 두를 장면 (위쪽에 다른 그림이 있는 장면은 빼고, 열에 여섯쯤)
  var NOPINE = ' dongbaek paraglider craterfog orumstars ridges drums ';
  function draw(info, uid, label) {
    uid = String(uid).replace(/\W/g, '');
    var where = BASE[info.where] ? info.where : 'sea';
    var G = { r: rng(hash(uid + (info.art || ''))), night: !!info.night, eve: !info.night && !!info.eve, kind: info.kind, sub: null, uid: uid, defs: '', n: 0 };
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
      '<filter id="br' + uid + '" x="-2%" y="-2%" width="104%" height="104%"><feTurbulence type="fractalNoise" baseFrequency="0.05" numOctaves="2" seed="' + (hash(uid) % 89) + '"/><feDisplacementMap in="SourceGraphic" scale="1.8" xChannelSelector="R" yChannelSelector="G"/><feColorMatrix type="saturate" values="0.82"/></filter>' +
      // 마른 붓: 군데군데 먹이 비는 결
      '<filter id="dry' + uid + '" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="2" seed="3" result="n"/><feColorMatrix in="n" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 -2.4 2" result="m"/><feComposite in="SourceGraphic" in2="m" operator="in"/></filter>' +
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
