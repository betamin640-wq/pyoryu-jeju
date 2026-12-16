/*
 * 표류 '내 주변' 장면
 * 지금 위치를 크게 확대해, 손으로 칠한 듯한 제주 땅과 바다를 캔버스에 그립니다.
 * - 땅 모양: data.js 해안선(대략값) + 노이즈로 만든 만·곶. 해수욕장은 모래, 나머지는 현무암 갯바위.
 * - 실제 날씨: 바람 방향·세기(억새 흔들림, 바람 결), 비(빗줄기), 시간(밤에는 어둡고 주변만 밝음).
 * - 주울 수 있는 병은 가까운 물가에 떠 있고, 누르면 onPick(id)를 부릅니다.
 * 사용: DriftScene.mount(canvas, { data, center:{lat,lon}, kind, beach, river, riverWet, hills, wx:{vec,wsd,rn1}, hour, bottles:[{id}], onPick })
 */
(function (root) {
  'use strict';
  var TAU = Math.PI * 2;

  // ---------- 노이즈 (세계 좌표 기준이라 같은 곳은 늘 같은 모양) ----------
  function hash(x, y, s) {
    var h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  function vnoise(x, y, s) {
    var xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
    var a = hash(xi, yi, s), b = hash(xi + 1, yi, s), c = hash(xi, yi + 1, s), d = hash(xi + 1, yi + 1, s);
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  }
  function fbm(x, y, s) { return vnoise(x, y, s) * 0.55 + vnoise(x * 2.03, y * 2.03, s + 7) * 0.3 + vnoise(x * 4.1, y * 4.1, s + 13) * 0.15; }
  function rng(seed) {
    var t = seed >>> 0;
    return function () {
      t = (t + 0x6D2B79F5) | 0;
      var r = Math.imul(t ^ (t >>> 15), 1 | t);
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
    };
  }
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    var qx = ax + dx * t - px, qy = ay + dy * t - py;
    return Math.sqrt(qx * qx + qy * qy);
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  // ---------- 하늘: 맑으면 햇빛·바다 반짝임, 흐리면 구름 그림자·회색 막 ----------
  // 구름 정도 0(맑음)~1(흐림). 기상청 하늘상태(sky 1맑음·3구름많음·4흐림)가 있으면 그것을, 없으면 비가 오는지로 어림한다.
  function coverOf(w) {
    if (!w || w.none) return 0.12;
    var s = w.sky != null ? w.sky : ((w.rn1 || 0) >= 0.1 ? 4 : 1);
    return s >= 4 ? 0.9 : s >= 3 ? 0.55 : 0.12;
  }
  function skyKit(cw, ch, seed) {
    var R = rng(seed), c = [], g = [], i;
    for (i = 0; i < 8; i++) c.push({ x: R() * cw, y: R() * ch, rx: cw * (0.18 + R() * 0.22), ry: ch * (0.12 + R() * 0.16), k: 0.6 + R() * 0.6 });
    for (i = 0; i < 90; i++) g.push({ x: R() * cw, y: R() * ch, ph: R() * TAU, s: i / 90, z: 0.6 + R() * 0.8 });
    return { c: c, g: g, t: 0 };
  }
  // 바다 위 햇빛 반짝임 (바다 가리개로 자르기 전에 그린다). str(x,y)는 그 자리의 맑은 정도 0~1
  function drawGlints(tc, kit, t, str) {
    tc.lineCap = 'round'; tc.lineWidth = 0.9;
    kit.g.forEach(function (q) {
      var s = str(q.x, q.y); if (q.s >= s) return;
      var a = Math.pow(0.5 + 0.5 * Math.sin(t * 2.2 + q.ph), 4) * 0.85 * s; if (a < 0.05) return;
      var L = 2.5 * q.z * (1 + a);
      tc.strokeStyle = 'rgba(255,250,228,' + a.toFixed(3) + ')';
      tc.beginPath(); tc.moveTo(q.x - L, q.y); tc.lineTo(q.x + L, q.y); tc.moveTo(q.x, q.y - L * 0.7); tc.lineTo(q.x, q.y + L * 0.7); tc.stroke();
    });
  }
  // 낮 하늘: 바람 따라 흐르는 구름 그림자, 흐리면 회색 막, 맑으면 한쪽에서 비치는 햇빛
  function drawSky(ctx, kit, cw, ch, t, cov, wnd, mean, day) {
    var dt = Math.min(0.2, Math.max(0, t - kit.t)); kit.t = t;
    if (!day) return;
    kit.c.forEach(function (c) {
      var w = wnd(c.x, c.y), k = cov(c.x, c.y), sp = 3 + w.wsd * 1.6;
      c.x += w.dx * sp * dt; c.y += w.dy * sp * dt;
      if (c.x < -c.rx) c.x += cw + 2 * c.rx; if (c.x > cw + c.rx) c.x -= cw + 2 * c.rx;
      if (c.y < -c.ry) c.y += ch + 2 * c.ry; if (c.y > ch + c.ry) c.y -= ch + 2 * c.ry;
      var a = (0.03 + 0.28 * k) * c.k; if (a < 0.02) return;
      ctx.save(); ctx.translate(c.x, c.y); ctx.scale(1, c.ry / c.rx);
      var gr = ctx.createRadialGradient(0, 0, 0, 0, 0, c.rx);
      gr.addColorStop(0, 'rgba(32,44,56,' + a.toFixed(3) + ')'); gr.addColorStop(1, 'rgba(32,44,56,0)');
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(0, 0, c.rx, 0, TAU); ctx.fill(); ctx.restore();
    });
    if (mean > 0.5) { ctx.fillStyle = 'rgba(128,138,146,' + ((mean - 0.5) * 0.5).toFixed(3) + ')'; ctx.fillRect(0, 0, cw, ch); }
    if (mean < 0.35) {
      var lg = ctx.createRadialGradient(cw * 0.12, -ch * 0.1, 0, cw * 0.12, -ch * 0.1, Math.max(cw, ch) * 0.95), la = 0.2 * (1 - mean / 0.35);
      lg.addColorStop(0, 'rgba(255,242,196,' + la.toFixed(3) + ')'); lg.addColorStop(1, 'rgba(255,242,196,0)');
      ctx.fillStyle = lg; ctx.fillRect(0, 0, cw, ch);
    }
  }
  function rgb(c, k, a) { return 'rgba(' + Math.round(clamp(c[0] * k, 0, 255)) + ',' + Math.round(clamp(c[1] * k, 0, 255)) + ',' + Math.round(clamp(c[2] * k, 0, 255)) + ',' + (a == null ? 1 : a) + ')'; }

  // ---------- 색 (겨울 제주, 어둡고 차분하게) ----------
  var COL = {
    deep: [34, 54, 70], shallow: [62, 92, 104], sand: [178, 158, 116], basalt: [52, 50, 46],
    edge: [108, 106, 68], grass: [84, 100, 56], eoksae: [152, 134, 82], turf: [62, 74, 42],
    water: [72, 110, 124], gravel: [138, 130, 112], ink: [28, 22, 16]
  };
  // 0 깊은 바다, 1 얕은 바다, 2 물가, 3 풀 가장자리, 4 풀, 5 억새밭, 6 짙은 풀, 7 하천 물, 8 마른 하천 자갈
  var ISLAND_R = { udo: 1800, biyangdo: 500, gapado: 700, marado: 450 };

  var cache = [];
  function build(st, cw, ch, dpr) {
    var D = st.data, O = D.center, kx = 111320 * Math.cos(O.lat * Math.PI / 180), ky = 110540;
    var toM = function (p) { return [(p.lon - O.lon) * kx, -(p.lat - O.lat) * ky]; };
    var coast = D.coast.map(toM), isl = D.islands.map(function (i) { var m = toM(i); return [m[0], m[1], ISLAND_R[i.id] || 500]; });
    var river = (st.river || []).map(toM), hills = (st.hills || []).map(function (h) { var m = toM(h); return [m[0], m[1], h.r || 240]; });
    var C = toM(st.center), mpp = 640 / cw;
    var W = Math.round(cw * dpr), H = Math.round(ch * dpr);

    function sdRaw(x, y) {
      var inside = false, md = Infinity, n = coast.length;
      for (var i = 0, j = n - 1; i < n; j = i++) {
        var a = coast[i], b = coast[j];
        if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
        var dd = segDist(x, y, a[0], a[1], b[0], b[1]); if (dd < md) md = dd;
      }
      var d = inside ? md : -md;
      for (var k = 0; k < isl.length; k++) { var e = isl[k][2] - Math.hypot(x - isl[k][0], y - isl[k][1]); if (e > d) d = e; }
      return d;
    }
    function sdNoisy(x, y) { return sdRaw(x, y) + (fbm(x / 420, y / 420, 3) - 0.5) * 300 + (fbm(x / 160, y / 160, 4) - 0.5) * 150 + (fbm(x / 55, y / 55, 5) - 0.5) * 40; }
    // 내가 선 곳은 늘 땅이 되도록 둘레를 살짝 들어 올림
    var lift = Math.max(0, 34 - sdNoisy(C[0], C[1]));
    function sd(x, y) { var r2 = (x - C[0]) * (x - C[0]) + (y - C[1]) * (y - C[1]); return sdNoisy(x, y) + lift * Math.exp(-r2 / (2 * 190 * 190)); }
    function riverD(x, y) { var m = Infinity; for (var i = 1; i < river.length; i++) { var dd = segDist(x, y, river[i - 1][0], river[i - 1][1], river[i][0], river[i][1]); if (dd < m) m = dd; } return m; }

    // 저해상 격자로 땅 종류 정하기
    var g = 3, gw = Math.ceil(cw / g) + 1, gh = Math.ceil(ch / g) + 1, cls = new Uint8Array(gw * gh), dv = new Float32Array(gw * gh);
    var wx = function (px) { return C[0] + (px - cw / 2) * mpp; }, wy = function (py) { return C[1] + (py - ch / 2) * mpp; };
    for (var gy = 0; gy < gh; gy++) for (var gx = 0; gx < gw; gx++) {
      var x = wx(gx * g), y = wy(gy * g), d = sd(x, y), c;
      if (d < -70) c = 0; else if (d < 0) c = 1; else if (d < 20) c = 2; else if (d < 48) c = 3;
      else { var f = fbm(x / 230, y / 230, 21); c = f > 0.62 ? 5 : f < 0.36 ? 6 : 4; }
      if (river.length > 1 && d > 0) {
        var rd = riverD(x, y) + (fbm(x / 60, y / 60, 9) - 0.5) * 10;
        if (rd < 9) c = st.riverWet ? 7 : 8; else if (rd < 17) c = 8;
      }
      cls[gy * gw + gx] = c; dv[gy * gw + gx] = d;
    }
    var at = function (px, py) { var ix = clamp(Math.round(px / g), 0, gw - 1), iy = clamp(Math.round(py / g), 0, gh - 1); return iy * gw + ix; };

    // 바탕 색 (저해상 → 부드럽게 늘려서 물감 번진 느낌)
    var small = document.createElement('canvas'); small.width = gw; small.height = gh;
    var sctx = small.getContext('2d'), img = sctx.createImageData(gw, gh);
    for (var i2 = 0; i2 < gw * gh; i2++) {
      var cc = cls[i2], px2 = (i2 % gw) * g, py2 = Math.floor(i2 / gw) * g, X = wx(px2), Y = wy(py2), base, k;
      k = 0.84 + 0.32 * fbm(X / 45, Y / 45, 11);
      if (cc <= 1) { var t = clamp(-dv[i2] / 160, 0, 1); base = [COL.shallow[0] + (COL.deep[0] - COL.shallow[0]) * t, COL.shallow[1] + (COL.deep[1] - COL.shallow[1]) * t, COL.shallow[2] + (COL.deep[2] - COL.shallow[2]) * t]; k = 0.92 + 0.14 * fbm(X / 90, Y / 90, 12); }
      else if (cc === 2) base = st.beach ? COL.sand : COL.basalt;
      else base = [null, null, null, COL.edge, COL.grass, COL.eoksae, COL.turf, COL.water, COL.gravel][cc];
      img.data[i2 * 4] = clamp(base[0] * k, 0, 255); img.data[i2 * 4 + 1] = clamp(base[1] * k, 0, 255); img.data[i2 * 4 + 2] = clamp(base[2] * k, 0, 255); img.data[i2 * 4 + 3] = 255;
    }
    sctx.putImageData(img, 0, 0);

    function layer() { var cv = document.createElement('canvas'); cv.width = W; cv.height = H; var c2 = cv.getContext('2d'); c2.setTransform(dpr, 0, 0, dpr, 0, 0); return [cv, c2]; }
    var gr = layer(), ground = gr[0], gctx = gr[1];
    gctx.imageSmoothingEnabled = true; gctx.imageSmoothingQuality = 'high';
    gctx.drawImage(small, 0, 0, gw * g, gh * g);

    // 오름 (섬 안쪽)
    hills.forEach(function (hl) {
      var sx = cw / 2 + (hl[0] - C[0]) / mpp, sy = ch / 2 + (hl[1] - C[1]) / mpp, r = hl[2] / mpp;
      if (sx < -r || sx > cw + r || sy < -r || sy > ch + r) return;
      var grd = gctx.createRadialGradient(sx - r * 0.3, sy - r * 0.35, r * 0.1, sx, sy, r);
      grd.addColorStop(0, 'rgba(150,140,90,.9)'); grd.addColorStop(0.7, 'rgba(96,104,60,.85)'); grd.addColorStop(1, 'rgba(50,58,34,0)');
      gctx.fillStyle = grd; gctx.beginPath(); gctx.ellipse(sx, sy, r, r * 0.8, 0, 0, TAU); gctx.fill();
      gctx.strokeStyle = 'rgba(40,34,22,.35)'; gctx.lineWidth = 1;
      for (var q = 1; q <= 4; q++) { gctx.beginPath(); gctx.ellipse(sx, sy + q * 2, r * (1 - q * 0.19), r * 0.8 * (1 - q * 0.19), 0, Math.PI * 0.05, Math.PI * 0.95); gctx.stroke(); }
    });

    // 밭담: 세계 좌표 110m 격자를 따라 일부 칸 둘레에 돌담
    gctx.fillStyle = '#2b2925';
    var cell = 130, WA = 0.45, WC = Math.cos(WA), WS = Math.sin(WA);
    var ux = [wx(0), wx(cw)], uy = [wy(0), wy(ch)], us = [], vs = [];
    ux.forEach(function (X) { uy.forEach(function (Y) { us.push(X * WC + Y * WS); vs.push(-X * WS + Y * WC); }); });
    var x0 = Math.min.apply(0, us), x1 = Math.max.apply(0, us), y0 = Math.min.apply(0, vs), y1 = Math.max.apply(0, vs);
    function wallLine(ax, ay, bx, by, seed) {
      var len = Math.hypot(bx - ax, by - ay), steps = Math.ceil(len / (2.6 * mpp));
      for (var s = 0; s <= steps; s++) {
        var tt = s / steps, U = ax + (bx - ax) * tt, V = ay + (by - ay) * tt, off = (fbm(U / 60, V / 60, seed) - 0.5) * 34;
        if (bx === ax) U += off; else V += off;
        if (fbm(U / 25, V / 25, seed + 3) < 0.3) continue;
        var X2 = U * WC - V * WS, Y2 = U * WS + V * WC;
        var sx = cw / 2 + (X2 - C[0]) / mpp, sy = ch / 2 + (Y2 - C[1]) / mpp, cc2 = cls[at(sx, sy)];
        if (cc2 < 3 || cc2 > 6 || Math.hypot(sx - cw / 2, sy - ch / 2) < 16) continue;
        var rr = 1.1 + hash(s, seed, 5) * 0.9;
        gctx.fillStyle = '#2b2925'; gctx.beginPath(); gctx.ellipse(sx, sy, rr * 1.3, rr, 0, 0, TAU); gctx.fill();
        gctx.fillStyle = 'rgba(120,114,100,.55)'; gctx.beginPath(); gctx.arc(sx - rr * 0.35, sy - rr * 0.35, rr * 0.4, 0, TAU); gctx.fill();
      }
    }
    for (var cx2 = Math.floor(x0 / cell); cx2 <= Math.ceil(x1 / cell); cx2++) for (var cy2 = Math.floor(y0 / cell); cy2 <= Math.ceil(y1 / cell); cy2++) {
      if (hash(cx2, cy2, 31) < 0.38) wallLine(cx2 * cell, cy2 * cell, (cx2 + 1) * cell, cy2 * cell, 40 + cy2);
      if (hash(cx2, cy2, 32) < 0.38) wallLine(cx2 * cell, cy2 * cell, cx2 * cell, (cy2 + 1) * cell, 60 + cx2);
    }

    // 동백 덤불
    for (var by2 = 0; by2 < ch; by2 += 13) for (var bx2 = 0; bx2 < cw; bx2 += 13) {
      var BX = Math.floor(wx(bx2) / 40), BY = Math.floor(wy(by2) / 40);
      if (hash(BX, BY, 51) > 0.035) continue;
      var c3 = cls[at(bx2, by2)]; if (c3 < 4 || c3 > 6 || Math.hypot(bx2 - cw / 2, by2 - ch / 2) < 20) continue;
      var sx3 = bx2 + hash(BX, BY, 52) * 10, sy3 = by2 + hash(BX, BY, 53) * 10, R = 5 + hash(BX, BY, 54) * 3;
      gctx.fillStyle = 'rgba(0,0,0,.28)'; gctx.beginPath(); gctx.ellipse(sx3 + 2, sy3 + R * 0.7, R * 1.1, R * 0.45, 0, 0, TAU); gctx.fill();
      [[0, 0, 1], [-0.6, 0.15, 0.7], [0.6, 0.2, 0.72], [0, -0.45, 0.66]].forEach(function (b) { gctx.fillStyle = '#2c3a22'; gctx.beginPath(); gctx.arc(sx3 + b[0] * R, sy3 + b[1] * R, R * b[2], 0, TAU); gctx.fill(); });
      gctx.fillStyle = '#44573a'; gctx.beginPath(); gctx.arc(sx3 - R * 0.3, sy3 - R * 0.4, R * 0.4, 0, TAU); gctx.fill();
      gctx.fillStyle = '#b8383a'; for (var f2 = 0; f2 < 4; f2++) { gctx.beginPath(); gctx.arc(sx3 + (hash(BX, f2, 55) - 0.5) * R * 1.4, sy3 + (hash(BY, f2, 56) - 0.5) * R * 1.1, 1.1, 0, TAU); gctx.fill(); }
    }

    // 바다 가리개 + 물가 점(파도 거품용, 바다 쪽 방향 포함)
    var mk = layer(), seaMask = mk[0], mctx = mk[1];
    var ms = document.createElement('canvas'); ms.width = gw; ms.height = gh;
    var mc = ms.getContext('2d'), mi = mc.createImageData(gw, gh), shore = [];
    for (var i3 = 0; i3 < gw * gh; i3++) {
      mi.data[i3 * 4 + 3] = cls[i3] <= 1 ? 255 : 0;
      var ix = i3 % gw, iy = Math.floor(i3 / gw);
      if (cls[i3] === 2 && ix > 0 && iy > 0 && ix < gw - 1 && iy < gh - 1 && (cls[i3 - 1] <= 1 || cls[i3 + 1] <= 1 || cls[i3 - gw] <= 1 || cls[i3 + gw] <= 1)) {
        var nx = dv[i3 - 1] - dv[i3 + 1], ny = dv[i3 - gw] - dv[i3 + gw], nl = Math.hypot(nx, ny) || 1;
        shore.push({ x: ix * g, y: iy * g, nx: nx / nl, ny: ny / nl, ph: hash(ix, iy, 71) * TAU });
      }
    }
    mc.putImageData(mi, 0, 0); mctx.imageSmoothingEnabled = true; mctx.drawImage(ms, 0, 0, gw * g, gh * g);

    // 손그림 변형 3장 (붓질·윤곽·갯바위를 조금씩 다르게 → 번갈아 보여 주면 그림이 살아 움직임)
    var variants = [0, 1, 2].map(function (v) {
      var L2 = layer(), cv = L2[0], c = L2[1], R2 = rng(1000 + v * 7919);
      c.drawImage(ground, 0, 0, cw, ch);
      c.lineCap = 'round';
      for (var yy = 0; yy < ch; yy += 5) for (var xx = 0; xx < cw; xx += 5) {
        var px = xx + R2() * 5, py = yy + R2() * 5, ci = at(px, py), k2 = cls[ci], X3 = wx(px), Y3 = wy(py);
        var base2 = k2 <= 1 ? (k2 ? COL.shallow : COL.deep) : k2 === 2 ? (st.beach ? COL.sand : COL.basalt) : [0, 0, 0, COL.edge, COL.grass, COL.eoksae, COL.turf, COL.water, COL.gravel][k2];
        if (k2 <= 1) {
          if (R2() > 0.25) continue;
          c.strokeStyle = rgb(base2, 0.75 + R2() * 0.6, 0.35); c.lineWidth = 1.2;
          c.beginPath(); c.moveTo(px - 6, py); c.quadraticCurveTo(px, py - 1.5, px + 6, py); c.stroke(); continue;
        }
        if (k2 === 2 && st.beach) { c.fillStyle = rgb(base2, 0.7 + R2() * 0.5, 0.6); c.fillRect(px, py, 1, 1); continue; }
        if (k2 === 2 || k2 === 8) { c.fillStyle = rgb(base2, 1.2 + R2() * 0.7, 0.5); c.beginPath(); c.arc(px, py, 0.6 + R2() * 0.9, 0, TAU); c.fill(); continue; }
        var ang = (k2 === 5 ? -1.25 : -0.45) + (fbm(X3 / 150, Y3 / 150, 17) - 0.5) * 1.5 + (R2() - 0.5) * 0.5;
        var len = (k2 === 5 ? 7 : 4.5) + R2() * 5, dark = R2() < 0.1;
        c.strokeStyle = dark ? 'rgba(26,22,14,.38)' : rgb(base2, 0.6 + R2() * 0.75, 0.55); c.lineWidth = dark ? 0.9 : 1.1;
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len); c.stroke();
      }
      // 풀 종류가 바뀌는 곳에 거친 경계선
      for (var ey = 1; ey < gh - 1; ey++) for (var ex = 1; ex < gw - 1; ex++) {
        var ei = ey * gw + ex, ec = cls[ei]; if (ec < 3 || ec > 6) continue;
        var en = cls[ei + 1], es = cls[ei + gw]; if ((en === ec || en < 3 || en > 6) && (es === ec || es < 3 || es > 6)) continue;
        if (R2() > 0.7) continue;
        var ea = R2() * Math.PI, el = 2 + R2() * 3, exx = ex * g + (R2() - 0.5) * 2, eyy = ey * g + (R2() - 0.5) * 2;
        c.strokeStyle = ec === 5 ? 'rgba(214,190,120,.55)' : 'rgba(24,22,12,.5)'; c.lineWidth = 1.3;
        c.beginPath(); c.moveTo(exx - Math.cos(ea) * el, eyy - Math.sin(ea) * el); c.lineTo(exx + Math.cos(ea) * el, eyy + Math.sin(ea) * el); c.stroke();
      }
      // 땅·바다 경계의 먹선
      c.fillStyle = rgb(COL.ink, 1, 0.5);
      shore.forEach(function (p) { c.beginPath(); c.arc(p.x + (R2() - 0.5) * 1.6, p.y + (R2() - 0.5) * 1.6, 1.2 + R2() * 1.2, 0, TAU); c.fill(); });
      // 현무암 갯바위
      if (!st.beach) for (var ry = 0; ry < ch; ry += 7) for (var rx = 0; rx < cw; rx += 7) {
        var RX = Math.floor(wx(rx) / 22), RY = Math.floor(wy(ry) / 22), ci2 = at(rx, ry);
        if (cls[ci2] !== 2 && !(cls[ci2] === 1 && dv[ci2] > -18)) continue;
        if (hash(RX, RY, 81) > 0.4) continue;
        var cx4 = rx + hash(RX, RY, 82) * 7, cy4 = ry + hash(RX, RY, 83) * 7, rr2 = 2.6 + hash(RX, RY, 84) * 4.2;
        c.fillStyle = 'rgba(0,0,0,.3)'; c.beginPath(); c.ellipse(cx4 + 1.5, cy4 + rr2 * 0.6, rr2, rr2 * 0.45, 0, 0, TAU); c.fill();
        c.beginPath();
        for (var q2 = 0; q2 < 7; q2++) { var a2 = q2 / 7 * TAU, rad = rr2 * (0.72 + hash(RX * 7 + q2, RY, 85) * 0.38) * (1 + (R2() - 0.5) * 0.08); c[q2 ? 'lineTo' : 'moveTo'](cx4 + Math.cos(a2) * rad, cy4 + Math.sin(a2) * rad * 0.82); }
        c.closePath(); c.fillStyle = '#26241f'; c.fill(); c.strokeStyle = 'rgba(14,12,10,.8)'; c.lineWidth = 0.8; c.stroke();
        c.fillStyle = 'rgba(118,112,98,.55)'; c.beginPath(); c.arc(cx4 - rr2 * 0.3, cy4 - rr2 * 0.3, rr2 * 0.35, 0, TAU); c.fill();
        c.fillStyle = 'rgba(0,0,0,.5)'; for (var q3 = 0; q3 < 3; q3++) { c.beginPath(); c.arc(cx4 + (hash(RX, q3, 86) - 0.5) * rr2, cy4 + (hash(RY, q3, 87) - 0.5) * rr2 * 0.7, 0.45, 0, TAU); c.fill(); }
      }
      return cv;
    });

    // 억새 포기
    var tufts = [];
    for (var ty = 0; ty < ch; ty += 9) for (var tx = 0; tx < cw; tx += 9) {
      var TX = Math.floor(wx(tx) / 18), TY = Math.floor(wy(ty) / 18), kk = cls[at(tx, ty)];
      var p3 = kk === 5 ? 0.3 : kk === 3 ? 0.12 : kk === 4 ? 0.035 : 0;
      if (hash(TX, TY, 91) > p3 || Math.hypot(tx - cw / 2, ty - ch / 2) < 14) continue;
      tufts.push({ x: tx + hash(TX, TY, 92) * 9, y: ty + hash(TX, TY, 93) * 9, h: 7 + hash(TX, TY, 94) * 7, ph: hash(TX, TY, 95) * TAU, col: kk === 5 ? [196, 178, 120] : [150, 150, 92] });
    }
    tufts.sort(function (a, b) { return a.y - b.y; });

    // 물가에 뜬 병 자리 (가까운 바다 쪽)
    function seaSpot(skip, land) {
      var best = null;
      for (var r = 18; r < Math.max(cw, ch); r += 5) {
        for (var a3 = 0; a3 < 36; a3++) {
          var sx = cw / 2 + Math.cos(a3 / 36 * TAU) * r, sy = ch / 2 + Math.sin(a3 / 36 * TAU) * r * 0.85;
          if (sx < 14 || sy < 14 || sx > cw - 14 || sy > ch - 14) continue;
          var id2 = at(sx, sy);
          if (land ? (cls[id2] < 2 || cls[id2] > 6 || r < 34) : (cls[id2] !== 1 || dv[id2] < -45)) continue;
          if (skip.some(function (s2) { return Math.hypot(s2.x - sx, s2.y - sy) < 16; })) continue;
          best = { x: sx, y: sy }; break;
        }
        if (best) break;
      }
      return best;
    }

    // 가장자리 어둡게
    var vg = layer(), vctx = vg[1], vgr = vctx.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.35, cw / 2, ch / 2, Math.hypot(cw, ch) * 0.6);
    vgr.addColorStop(0, 'rgba(10,8,6,0)'); vgr.addColorStop(1, 'rgba(10,8,6,.6)'); vctx.fillStyle = vgr; vctx.fillRect(0, 0, cw, ch);

    return { variants: variants, seaMask: seaMask, shore: shore, tufts: tufts, vignette: vg[0], seaSpot: seaSpot, W: W, H: H, cls: cls, at: at };
  }

  function mount(canvas, st) {
    var dpr = Math.min(2, root.devicePixelRatio || 1);
    var cw = canvas.clientWidth || 340, ch = Math.round(cw * 0.8);
    canvas.style.height = ch + 'px';
    canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    var ctx = canvas.getContext('2d');
    var key = [st.center.lat.toFixed(5), st.center.lon.toFixed(5), cw, dpr, st.kind, st.beach ? 1 : 0, st.riverWet ? 1 : 0].join('|');
    st.month = st.month || (new Date().getMonth() + 1);
    var hit = cache.find(function (e) { return e.key === key; }), L;
    if (hit) L = hit.L; else { L = build(st, cw, ch, dpr); cache.unshift({ key: key, L: L }); cache.length = Math.min(cache.length, 4); }

    var tmp = document.createElement('canvas'); tmp.width = L.W; tmp.height = L.H;
    var tctx = tmp.getContext('2d'); tctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    var w = st.wx || { vec: 0, wsd: 0, rn1: 0 }, wsd = w.wsd || 0, rad = ((w.vec || 0) + 180) * Math.PI / 180;
    var dx = Math.sin(rad), dy = -Math.cos(rad), lean = clamp(dx * wsd * 0.035, -0.6, 0.6);
    var spots = [], bottles = (st.bottles || []).slice(0, 5).map(function (b) { var pl = b.kind === 'plane', s = L.seaSpot(spots, pl); if (s) spots.push(s); return s ? { id: b.id, x: s.x, y: s.y, plane: pl, rot: hash(s.x | 0, s.y | 0, 3) * TAU } : null; }).filter(Boolean);
    var fliers = (st.fliers || []).slice(0, 3).map(function (f, i) { var a = f.dir * Math.PI / 180; return { dx: Math.sin(a), dy: -Math.cos(a), off: i * 0.37 }; });

    // ---------- 장소 소품 · 계절 꽃 (장소마다 달라 보이게) ----------
    // 해안·섬: 해녀, 어선, 갈매기, 바위 / 하천: 왜가리, 징검돌 / 오름: 말 / 계절: 동백·유채·귤 / 이호테우: 등대, 신창: 풍차
    var props = (function () {
      var Rp = rng(Math.floor(hash(Math.round(st.center.lat * 1e4), Math.round(st.center.lon * 1e4), 77) * 1e9) + 1), out = [];
      var cls = L.cls, atI = L.at, K = st.kind, isSea = K === 'coast' || K === 'island', mo = st.month || 1;
      var used = spots.slice(); used.push({ x: cw / 2, y: ch / 2 });
      function spot(ok, r0, r1, n, gap) {
        for (var q = 0; q < (n || 60); q++) {
          var a = Rp() * TAU, r = r0 + Rp() * (r1 - r0), x = cw / 2 + Math.cos(a) * r, y = ch / 2 + Math.sin(a) * r * 0.85;
          if (x < 16 || y < 16 || x > cw - 16 || y > ch - 16) continue;
          if (!ok(cls[atI(x, y)])) continue;
          if (used.some(function (u) { return Math.hypot(u.x - x, u.y - y) < (gap || 26); })) continue;
          var s = { x: x, y: y }; used.push(s); return s;
        }
        return null;
      }
      function add(t, s, extra) { if (s) { var o = { t: t, x: s.x, y: s.y, off: Rp(), flip: Rp() < 0.5 }; if (extra) for (var k in extra) o[k] = extra[k]; out.push(o); } }
      var land = function (c) { return c >= 3 && c <= 6; };
      if (isSea) {
        add('haenyeo', spot(function (c) { return c === 1; }, 40, 150));
        if (Rp() < 0.6) add('haenyeo', spot(function (c) { return c === 1; }, 50, 170));
        add('boat', spot(function (c) { return c <= 1; }, 80, 190, 80, 40));
        if (Rp() < 0.6) add('boat', spot(function (c) { return c === 0; }, 100, 210, 80, 40));
        for (var rk = 0; rk < 2; rk++) add('rock', spot(function (c) { return c === 2; }, 24, 150));
        add('gull', { x: 0, y: 0 }); add('gull', { x: 0, y: 0 }); if (Rp() < 0.5) add('gull', { x: 0, y: 0 });
        if (st.placeId === 'iho') add('lighthouse', spot(land, 60, 150));
        if (st.placeId === 'sinchang') { add('windmill', spot(land, 50, 130), { s: 1 }); add('windmill', spot(land, 80, 170), { s: 0.8 }); }
      } else if (K === 'river') {
        add('heron', spot(function (c) { return c === 8 || c === 3; }, 28, 130));
        for (var sk = 0; sk < 5; sk++) add('stone', spot(function (c) { return c === 7 || c === 8; }, 20, 150, 60, 14));
        if (Rp() < 0.6) add('heron', spot(function (c) { return c === 8 || c === 3; }, 40, 150));
      } else {   // 섬 안쪽 (오름)
        var nh = 2 + (Rp() < 0.5 ? 1 : 0);
        for (var hk = 0; hk < nh; hk++) add('horse', spot(function (c) { return c >= 4 && c <= 6; }, 46, 160, 60, 30));
        add('crow', { x: 0, y: 0 });
      }
      // 계절 (겨울 동백, 봄 유채, 겨울 귤)
      function scatter(t, n, r1, test) { for (var q = 0; q < n; q++) { var s = spot(test || land, 22, r1, 40, 11); if (s) { used.pop(); add(t, s); } } }
      if (K !== 'river' || true) {
        if (mo >= 12 || mo <= 3) scatter('camellia', 14, 190);
        if (mo >= 3 && mo <= 5) scatter('rape', 22, 200);
        if ((mo >= 11 || mo <= 1) && K !== 'island') scatter('tangerine', 4, 180, function (c) { return c === 4 || c === 6; });
      }
      return out;
    })();
    var propsSea = props.filter(function (p) { return p.t === 'haenyeo' || p.t === 'boat'; });
    var propsLand = props.filter(function (p) { return p.t !== 'haenyeo' && p.t !== 'boat' && p.t !== 'gull' && p.t !== 'crow'; }).sort(function (a, b) { return a.y - b.y; });
    var propsAir = props.filter(function (p) { return p.t === 'gull' || p.t === 'crow'; });

    var R = rng(7), wind = [], rain = [];
    var nWind = Math.round(clamp(6 + wsd * 6, 6, 100)), nRain = w.rn1 >= 0.1 ? Math.round(clamp(30 + w.rn1 * 25, 30, 220)) : 0;
    for (var i = 0; i < nWind; i++) wind.push({ x: R() * cw, y: R() * ch, l: R() });
    for (var j = 0; j < nRain; j++) rain.push({ x: R() * cw, y: R() * ch, s: 0.7 + R() * 0.6 });

    var hr = st.hour == null ? 12 : st.hour;
    var dark = hr < 5 || hr >= 20.5 ? 0.55 : hr < 7 ? 0.55 * (7 - hr) / 2 : hr > 17.5 ? 0.55 * (hr - 17.5) / 3 : 0;
    var warm = hr > 15.5 && hr < 19 ? 0.14 * Math.sin((hr - 15.5) / 3.5 * Math.PI) : 0;

    var cover = coverOf(w), day = dark < 0.2, kit = skyKit(cw, ch, 21), wndHere = { dx: dx, dy: dy, wsd: wsd };
    var last = 0, t0 = performance.now(), reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function drawBottle(b, t, i) {
      var bob = Math.sin(t * 2 + i) * 1.3, rot = Math.sin(t * 1.3 + i * 2) * 0.28 - 0.2, x = b.x, y = b.y + bob;
      var ph = (t * 0.6 + i * 0.37) % 1;
      ctx.strokeStyle = 'rgba(220,230,220,' + (0.5 * (1 - ph)).toFixed(3) + ')'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(b.x, b.y + 3, 8 + ph * 12, (8 + ph * 12) * 0.4, 0, 0, TAU); ctx.stroke();
      ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
      ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(1, 4, 8, 2.4, 0, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(186,224,196,.82)'; ctx.strokeStyle = '#17241c'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-8, -3.6, 12, 7.2, 3.4) : ctx.rect(-8, -3.6, 12, 7.2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.rect(4, -1.8, 3.4, 3.6); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#8a6a3e'; ctx.fillRect(7.2, -1.9, 2.2, 3.8);
      ctx.fillStyle = '#efe2bf'; ctx.fillRect(-5.6, -1.6, 7, 3.2);
      ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillRect(-6.5, -2.6, 6, 0.9);
      ctx.restore();
      var tw = 0.5 + 0.5 * Math.sin(t * 3 + i);
      ctx.fillStyle = 'rgba(255,246,210,' + (0.35 + tw * 0.5).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(x + 9, y - 7, 1 + tw, 0, TAU); ctx.fill();
    }
    function planeShape(s) {
      ctx.beginPath(); ctx.moveTo(-7 * s, 2 * s); ctx.lineTo(8 * s, -3 * s); ctx.lineTo(-2 * s, 5 * s); ctx.closePath();
      ctx.fillStyle = '#fbf6e9'; ctx.fill(); ctx.strokeStyle = '#1e170e'; ctx.lineWidth = 1.3; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(8 * s, -3 * s); ctx.lineTo(-3 * s, 1.5 * s); ctx.lineTo(-2 * s, 5 * s); ctx.closePath(); ctx.fillStyle = '#cfc5ad'; ctx.fill(); ctx.stroke();
    }
    function drawGroundPlane(b, t, i) {
      var fl = Math.sin(t * 5 + i * 2) * 0.06 * (0.3 + Math.min(1, wsd / 8));
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(b.x + 2, b.y + 5, 12, 3.4, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.rot + fl); planeShape(1.6); ctx.restore();
      var tw = 0.5 + 0.5 * Math.sin(t * 3 + i);
      ctx.fillStyle = 'rgba(255,246,210,' + (0.35 + tw * 0.5).toFixed(3) + ')';
      ctx.beginPath(); ctx.arc(b.x + 9, b.y - 7, 1 + tw, 0, TAU); ctx.fill();
    }
    // 근처 하늘을 지나가는 종이비행기 (실제 비행 방향으로)
    function drawFlier(f, t) {
      var span = cw + ch, k = (t * 0.06 + f.off) % 1, d = (k - 0.5) * span, side = 40 * (f.off - 0.3);
      var x = cw / 2 + f.dx * d + f.dy * side, y = ch / 2 + f.dy * d - f.dx * side - 30 + Math.sin(t * 2) * 4;
      ctx.fillStyle = 'rgba(0,0,0,.18)'; ctx.beginPath(); ctx.ellipse(x + 10, y + 34, 7, 2, 0, 0, TAU); ctx.fill();
      ctx.save(); ctx.translate(x, y); ctx.rotate(Math.atan2(f.dy, f.dx) + 0.35 + Math.sin(t * 3) * 0.08); planeShape(1.7); ctx.restore();
    }
    function drawPlayer(t) {
      var x = cw / 2, y = ch / 2, br = Math.sin(t * 2.2) * 0.4;
      ctx.save(); ctx.translate(x, y); ctx.scale(1.35, 1.35); ctx.translate(-x, -y);
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(x, y + 1, 6.5, 2.4, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#1c150e'; ctx.lineWidth = 1.1;
      ctx.fillStyle = '#3b2f24'; ctx.fillRect(x - 3, y - 4, 2.2, 4.6); ctx.fillRect(x + 0.8, y - 4, 2.2, 4.6);
      ctx.fillStyle = '#8c5b33'; ctx.beginPath(); ctx.moveTo(x - 4.8, y - 3.2); ctx.lineTo(x + 4.8, y - 3.2); ctx.lineTo(x + 3.8, y - 12 - br); ctx.lineTo(x - 3.8, y - 12 - br); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#5a6b3e'; ctx.fillRect(x - 5.6, y - 11 - br, 2.4, 6);
      ctx.fillStyle = '#e8cda2'; ctx.beginPath(); ctx.arc(x, y - 15 - br, 3.2, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2f2519'; ctx.beginPath(); ctx.ellipse(x, y - 17 - br, 6.4, 1.6, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x, y - 18.6 - br, 2.8, 2, 0, Math.PI, TAU); ctx.fill();
      ctx.restore();
    }
    // ---- 소품 그리기 ----
    function shadow(x, y, rx) { ctx.fillStyle = 'rgba(0,0,0,.28)'; ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.32, 0, 0, TAU); ctx.fill(); }
    function drawHaenyeo(p, t) {
      var ph = (t * 0.1 + p.off) % 1, under = ph < 0.22, bob = Math.sin(t * 1.6 + p.off * 9) * 0.9, rp = (t * 0.7 + p.off) % 1;
      ctx.strokeStyle = 'rgba(228,238,232,' + (0.5 * (1 - rp)).toFixed(3) + ')'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.ellipse(p.x, p.y + 3, 6 + rp * 10, (6 + rp * 10) * 0.38, 0, 0, TAU); ctx.stroke();
      // 테왁(주황 부표)과 망사리
      ctx.fillStyle = '#e8793a'; ctx.strokeStyle = '#3a1d0c'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.arc(p.x + 9, p.y + bob, 3.8, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(40,30,20,.55)'; ctx.beginPath(); ctx.moveTo(p.x + 9, p.y + bob + 3.6); ctx.quadraticCurveTo(p.x + 6, p.y + 9, p.x + 2, p.y + 6); ctx.stroke();
      if (!under) {
        ctx.fillStyle = '#1f2a33'; ctx.beginPath(); ctx.ellipse(p.x, p.y + bob + 2.4, 4.4, 2.2, 0, 0, TAU); ctx.fill();
        ctx.fillStyle = '#e8cda2'; ctx.beginPath(); ctx.arc(p.x - 0.5, p.y + bob - 0.8, 2.7, 0, TAU); ctx.fill();
        ctx.fillStyle = '#15151c'; ctx.beginPath(); ctx.arc(p.x - 0.5, p.y + bob - 1.3, 2.9, Math.PI, TAU); ctx.fill();
      } else {   // 물속으로 들어간 동안 거품만
        for (var b = 0; b < 3; b++) { var u = (t * 0.9 + b * 0.33 + p.off) % 1; ctx.fillStyle = 'rgba(235,244,240,' + (0.7 * (1 - u)).toFixed(3) + ')'; ctx.beginPath(); ctx.arc(p.x - 1 + b * 1.4, p.y - u * 7, 1 + (1 - u), 0, TAU); ctx.fill(); }
      }
    }
    function drawBoat(p, t) {
      var bob = Math.sin(t * 1.2 + p.off * 7) * 1.1, tilt = Math.sin(t * 0.9 + p.off * 5) * 0.05, f = p.flip ? -1 : 1;
      shadow(p.x, p.y + 6 + bob, 13);
      ctx.save(); ctx.translate(p.x, p.y + bob); ctx.rotate(tilt); ctx.scale(f, 1);
      ctx.fillStyle = '#efe8d6'; ctx.strokeStyle = '#1c150e'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(-12, -2); ctx.lineTo(13, -2); ctx.lineTo(9, 5); ctx.lineTo(-9, 5); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#2f6f8f'; ctx.fillRect(-10.5, 0.6, 21, 1.6);
      ctx.fillStyle = '#e9e1cd'; ctx.fillRect(-5, -7, 7, 5); ctx.strokeRect(-5, -7, 7, 5);
      ctx.beginPath(); ctx.moveTo(5, -2); ctx.lineTo(5, -11); ctx.stroke();
      ctx.fillStyle = '#a8473a'; ctx.beginPath(); ctx.moveTo(5, -11); ctx.lineTo(10, -9.5); ctx.lineTo(5, -8); ctx.fill();
      ctx.restore();
      var wk = (t * 0.5 + p.off) % 1;   // 뱃전 물결
      ctx.strokeStyle = 'rgba(228,238,232,' + (0.4 * (1 - wk)).toFixed(3) + ')'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 6 + bob, 14 + wk * 8, 3 + wk * 2, 0, 0, TAU); ctx.stroke();
    }
    function drawRock(p) {
      ctx.fillStyle = '#3d3a34'; ctx.strokeStyle = '#1c1a16'; ctx.lineWidth = 1;
      [[0, 0, 7, 4.6], [-6, 2, 4.4, 3], [5.5, 2.4, 4, 2.8]].forEach(function (e) { ctx.beginPath(); ctx.ellipse(p.x + e[0], p.y + e[1], e[2], e[3], 0, 0, TAU); ctx.fill(); ctx.stroke(); });
      ctx.fillStyle = 'rgba(180,172,150,.45)'; ctx.beginPath(); ctx.ellipse(p.x - 1.5, p.y - 1.4, 3.2, 1.4, -0.2, 0, TAU); ctx.fill();
    }
    function drawHorse(p, t) {
      var f = p.flip ? -1 : 1, dip = Math.max(0, Math.sin(t * 0.45 + p.off * 11)), sw = Math.sin(t * 1.8 + p.off * 5) * (1 + wsd * 0.2);
      shadow(p.x, p.y + 6, 11);
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(f, 1);
      ctx.strokeStyle = '#2a1a0e'; ctx.lineWidth = 1.5; ctx.lineCap = 'round';
      [[-5, 2], [-3, 2], [4, 2], [6, 2]].forEach(function (l, i) { ctx.beginPath(); ctx.moveTo(l[0], l[1]); ctx.lineTo(l[0] + (i % 2 ? 0.8 : -0.4), 7); ctx.stroke(); });
      ctx.fillStyle = '#6b4428'; ctx.beginPath(); ctx.ellipse(0, -1, 9, 4, 0, 0, TAU); ctx.fill(); ctx.lineWidth = 1; ctx.stroke();
      ctx.strokeStyle = '#6b4428'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(6, -3); ctx.lineTo(10 + dip * 1.5, -8 + dip * 11); ctx.stroke();
      ctx.fillStyle = '#5a3820'; ctx.beginPath(); ctx.ellipse(11.5 + dip * 2, -8.6 + dip * 12.5, 3, 1.8, 0.5 + dip * 0.6, 0, TAU); ctx.fill();
      ctx.strokeStyle = '#2a1a0e'; ctx.lineWidth = 1.4; ctx.beginPath(); ctx.moveTo(-9, -3); ctx.quadraticCurveTo(-13 + sw, 0, -12 + sw * 1.6, 5); ctx.stroke();
      ctx.restore();
    }
    function drawHeron(p, t) {
      var f = p.flip ? -1 : 1, bob = Math.max(0, Math.sin(t * 0.7 + p.off * 9)) * 2;
      shadow(p.x, p.y + 1, 5);
      ctx.save(); ctx.translate(p.x, p.y); ctx.scale(f, 1);
      ctx.strokeStyle = '#6b5f3a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(-1, -5); ctx.lineTo(-1, 1); ctx.moveTo(1.5, -5); ctx.lineTo(1.5, 1); ctx.stroke();
      ctx.fillStyle = '#d9dcd6'; ctx.strokeStyle = '#2b2d2a'; ctx.beginPath(); ctx.ellipse(0, -8, 5, 3, -0.3, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(3, -9); ctx.quadraticCurveTo(7, -13, 5, -16 + bob); ctx.stroke();
      ctx.fillStyle = '#e8c04a'; ctx.beginPath(); ctx.moveTo(5, -16 + bob); ctx.lineTo(10, -15 + bob); ctx.lineTo(5, -14 + bob); ctx.fill();
      ctx.restore();
    }
    function drawStone(p, t) {
      var rp = (t * 0.5 + p.off) % 1;
      ctx.strokeStyle = 'rgba(225,236,232,' + (0.35 * (1 - rp)).toFixed(3) + ')'; ctx.lineWidth = 1; ctx.beginPath(); ctx.ellipse(p.x, p.y + 1, 5 + rp * 5, 2 + rp * 2, 0, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#85806f'; ctx.strokeStyle = '#2e2b24'; ctx.beginPath(); ctx.ellipse(p.x, p.y, 5, 2.8, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(220,214,190,.5)'; ctx.beginPath(); ctx.ellipse(p.x - 1, p.y - 0.8, 2.4, 1, 0, 0, TAU); ctx.fill();
    }
    function drawLighthouse(p) {
      shadow(p.x + 3, p.y + 1, 9);
      ctx.fillStyle = '#f2ede0'; ctx.strokeStyle = '#1c150e'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(p.x - 5, p.y); ctx.lineTo(p.x - 3, p.y - 22); ctx.lineTo(p.x + 3, p.y - 22); ctx.lineTo(p.x + 5, p.y); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#a8473a'; ctx.fillRect(p.x - 4.2, p.y - 12, 8.4, 3.4); ctx.fillRect(p.x - 3.2, p.y - 25, 6.4, 3.4);
      ctx.fillStyle = '#e9c050'; ctx.fillRect(p.x - 1.6, p.y - 21.6, 3.2, 2.6);
    }
    function drawWindmill(p, t) {
      var s = p.s || 1, ang = t * (0.5 + wsd * 0.32) + p.off * 6;
      shadow(p.x + 4, p.y + 1, 8 * s);
      ctx.strokeStyle = '#1c150e'; ctx.fillStyle = '#f4f1e8'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(p.x - 2 * s, p.y); ctx.lineTo(p.x - 1 * s, p.y - 26 * s); ctx.lineTo(p.x + 1 * s, p.y - 26 * s); ctx.lineTo(p.x + 2 * s, p.y); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.translate(p.x, p.y - 26 * s); ctx.rotate(ang);
      for (var b = 0; b < 3; b++) { ctx.rotate(TAU / 3); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-1.4 * s, -15 * s); ctx.lineTo(1.4 * s, -15 * s); ctx.closePath(); ctx.fill(); ctx.stroke(); }
      ctx.restore();
      ctx.fillStyle = '#1c150e'; ctx.beginPath(); ctx.arc(p.x, p.y - 26 * s, 1.6 * s, 0, TAU); ctx.fill();
    }
    function drawFlower(p, t) {
      if (p.t === 'camellia') {
        ctx.fillStyle = 'rgba(30,60,32,.85)'; ctx.beginPath(); ctx.ellipse(p.x - 2, p.y + 1, 3, 1.4, 0.4, 0, TAU); ctx.ellipse(p.x + 2, p.y + 1.2, 3, 1.4, -0.4, 0, TAU); ctx.fill();
        ctx.fillStyle = '#c0392b'; ctx.beginPath(); ctx.arc(p.x, p.y, 1.9, 0, TAU); ctx.fill(); ctx.fillStyle = '#f2c94c'; ctx.fillRect(p.x - 0.5, p.y - 0.5, 1, 1);
      } else if (p.t === 'rape') {
        var sw = Math.sin(t * 1.6 + p.off * 8) * 0.5;
        ctx.strokeStyle = '#4c7a2a'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(p.x, p.y + 3); ctx.lineTo(p.x + sw, p.y - 1); ctx.stroke();
        ctx.fillStyle = '#f3c93a'; [[0, -2], [-1.6, -0.4], [1.6, -0.4], [0, -0.6]].forEach(function (d) { ctx.beginPath(); ctx.arc(p.x + sw + d[0], p.y + d[1], 1.2, 0, TAU); ctx.fill(); });
      } else {   // 귤나무
        shadow(p.x, p.y + 5, 7);
        ctx.fillStyle = '#2f5a2c'; ctx.strokeStyle = '#162a14'; ctx.lineWidth = 1; ctx.beginPath(); ctx.arc(p.x, p.y - 2, 6, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#f08a1c'; [[-3, -4], [2, -5], [3, -1], [-2, 0], [0, -2]].forEach(function (d) { ctx.beginPath(); ctx.arc(p.x + d[0], p.y + d[1], 1.4, 0, TAU); ctx.fill(); });
      }
    }
    // 하늘을 지나가는 새 (바람 방향으로): 바다는 갈매기, 오름은 까마귀
    function drawBird(p, t, i) {
      var span = cw + ch, d = ((t * (12 + wsd * 2.5) + (i + p.off) * 170) % span) - span / 2, side = 55 * (p.off - 0.5);
      var x = cw / 2 + dx * d + dy * side, y = ch / 2 + dy * d - dx * side - 36 + Math.sin(t * 0.8 + i) * 6, wg = Math.sin(t * 7 + i * 3) * 3.2;
      ctx.fillStyle = 'rgba(0,0,0,.14)'; ctx.beginPath(); ctx.ellipse(x + 8, y + 40, 6, 1.6, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = p.t === 'crow' ? '#1a1a1e' : '#f6f3e8'; ctx.lineWidth = 1.7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x - 7, y - wg); ctx.quadraticCurveTo(x - 3, y - 3 - wg * 0.3, x, y); ctx.quadraticCurveTo(x + 3, y - 3 - wg * 0.3, x + 7, y - wg); ctx.stroke();
    }

    function frame(now) {
      if (!canvas.isConnected) return;
      if (!reduce) requestAnimationFrame(frame);
      if (now - last < 33) return;
      last = now;
      var t = Math.max(0, (now - t0) / 1000);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.drawImage(L.variants[Math.floor(t / 0.16) % 3], 0, 0, cw, ch);

      // 바다: 물결 무늬 + 해안 거품 → 바다 가리개로 자르기
      tctx.globalCompositeOperation = 'source-over'; tctx.clearRect(0, 0, cw, ch);
      tctx.lineCap = 'round';
      var drift = t * (4 + wsd * 0.8);
      for (var row = -1; row < ch / 20 + 2; row++) {
        var y0 = row * 20 + Math.sin(t * 0.8 + row) * 1.5;
        for (var col = -1; col < cw / 30 + 2; col++) {
          var x0 = ((col * 30 + (row % 2) * 15 + drift * dx) % (cw + 60) + cw + 60) % (cw + 60) - 30, yy = y0 + ((drift * dy) % 20);
          var a = 0.16 + 0.12 * Math.sin(t * 1.4 + col * 1.7 + row);
          tctx.strokeStyle = 'rgba(206,220,214,' + a.toFixed(3) + ')'; tctx.lineWidth = 1.2;
          tctx.beginPath(); tctx.arc(x0, yy, 7, Math.PI * 0.15, Math.PI * 0.85); tctx.stroke();
        }
      }
      for (var s = 0; s < L.shore.length; s += 2) {
        var p = L.shore[s], k = Math.sin(t * 1.5 + p.ph), off = 2.5 + 3 * (k * 0.5 + 0.5);
        tctx.fillStyle = 'rgba(236,232,214,' + (0.25 + 0.5 * Math.max(0, k)).toFixed(3) + ')';
        tctx.beginPath(); tctx.arc(p.x + p.nx * off, p.y + p.ny * off, 1.3 + Math.max(0, k), 0, TAU); tctx.fill();
      }
      if (day && cover < 0.35) drawGlints(tctx, kit, t, function () { return 1 - cover / 0.35; });
      tctx.globalCompositeOperation = 'destination-in'; tctx.drawImage(L.seaMask, 0, 0, cw, ch);
      ctx.drawImage(tmp, 0, 0, cw, ch);

      propsSea.forEach(function (p) { if (p.t === 'haenyeo') drawHaenyeo(p, t); else drawBoat(p, t); });
      bottles.forEach(function (b, i) { if (!b.plane) drawBottle(b, t, i); });

      // 억새: 바람 따라 기울고 흔들림
      ctx.lineCap = 'round';
      L.tufts.forEach(function (tf) {
        var sw = Math.sin(t * (1.4 + wsd * 0.15) + tf.ph) * (0.08 + wsd * 0.012) + lean;
        ctx.strokeStyle = rgb(tf.col, 0.55, 0.9); ctx.lineWidth = 1.2;
        for (var bl = -2; bl <= 2; bl++) {
          var ang = bl * 0.22 + sw * (1 + Math.abs(bl) * 0.1), h = tf.h * (1 - Math.abs(bl) * 0.12);
          var tx = tf.x + Math.sin(ang) * h, ty = tf.y - Math.cos(ang) * h;
          ctx.beginPath(); ctx.moveTo(tf.x + bl * 0.7, tf.y); ctx.quadraticCurveTo(tf.x + bl * 0.7 + Math.sin(ang) * h * 0.3, tf.y - h * 0.6, tx, ty); ctx.stroke();
          if (bl % 2 === 0) { ctx.fillStyle = rgb(tf.col, 1.05, 0.85); ctx.beginPath(); ctx.ellipse(tx, ty, 1.1, 2.4, ang, 0, TAU); ctx.fill(); }
        }
      });

      propsLand.forEach(function (p) {
        if (p.t === 'rock') drawRock(p); else if (p.t === 'horse') drawHorse(p, t); else if (p.t === 'heron') drawHeron(p, t);
        else if (p.t === 'stone') drawStone(p, t); else if (p.t === 'lighthouse') drawLighthouse(p); else if (p.t === 'windmill') drawWindmill(p, t);
        else drawFlower(p, t);
      });
      bottles.forEach(function (b, i) { if (b.plane) drawGroundPlane(b, t, i); });
      drawPlayer(t);
      fliers.forEach(function (f) { drawFlier(f, t); });
      propsAir.forEach(function (p, i) { drawBird(p, t, i); });

      // 바람 결
      ctx.strokeStyle = 'rgba(232,228,212,.32)'; ctx.lineWidth = 1;
      var sp = (18 + wsd * 13) / 30;
      wind.forEach(function (q) {
        q.x += dx * sp + Math.sin(t * 2 + q.l * 9) * 0.3; q.y += dy * sp + Math.cos(t * 2 + q.l * 7) * 0.3;
        if (q.x < -20) q.x += cw + 40; if (q.x > cw + 20) q.x -= cw + 40; if (q.y < -20) q.y += ch + 40; if (q.y > ch + 20) q.y -= ch + 40;
        var len = 5 + wsd * 1.2;
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.quadraticCurveTo(q.x - dx * len * 0.5 + dy * 2, q.y - dy * len * 0.5 - dx * 2, q.x - dx * len, q.y - dy * len); ctx.stroke();
      });
      // 비
      if (nRain) {
        ctx.strokeStyle = 'rgba(200,214,226,.45)'; ctx.lineWidth = 1;
        rain.forEach(function (r) {
          r.y += 12 * r.s; r.x += dx * wsd * 0.25;
          if (r.y > ch + 10) { r.y = -10; r.x = Math.random() * cw; } if (r.x < -10) r.x += cw + 20; if (r.x > cw + 10) r.x -= cw + 20;
          ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - dx * wsd * 0.6, r.y - 9 * r.s); ctx.stroke();
        });
      }
      drawSky(ctx, kit, cw, ch, t, function () { return cover; }, function () { return wndHere; }, cover, day);
      // 시간: 해 질 녘은 따뜻하게, 밤은 내 주변만 밝게
      if (warm) { ctx.fillStyle = 'rgba(255,170,90,' + warm.toFixed(3) + ')'; ctx.fillRect(0, 0, cw, ch); }
      if (dark) {
        var ng = ctx.createRadialGradient(cw / 2, ch / 2 - 8, 26, cw / 2, ch / 2, Math.max(cw, ch) * 0.7);
        ng.addColorStop(0, 'rgba(10,16,34,0)'); ng.addColorStop(0.35, 'rgba(10,16,34,' + (dark * 0.7).toFixed(3) + ')'); ng.addColorStop(1, 'rgba(6,10,24,' + Math.min(0.85, dark * 1.4).toFixed(3) + ')');
        ctx.fillStyle = ng; ctx.fillRect(0, 0, cw, ch);
      }
      ctx.drawImage(L.vignette, 0, 0, cw, ch);
    }
    requestAnimationFrame(frame);

    function bottleAt(e) {
      var r = canvas.getBoundingClientRect(), x = (e.clientX - r.left) * cw / r.width, y = (e.clientY - r.top) * ch / r.height;
      return bottles.find(function (b) { return Math.hypot(b.x - x, b.y - y) < 18; });
    }
    canvas.onclick = function (e) { var b = bottleAt(e); if (b && st.onPick) st.onPick(b.id); };
    canvas.onmousemove = function (e) { canvas.style.cursor = bottleAt(e) ? 'pointer' : 'default'; };
    return { bottles: bottles.length };
  }

  // ======================================================================
  // 섬 전체: 같은 손그림 질감으로 제주 전체를 그림 (위에 SVG 표시를 겹쳐 씀)
  // DriftScene.island(canvas, { data, bounds:{lon0,lon1,lat0,lat1}, ratio, wx:{zone:{vec,wsd,rn1}}, hour, hills:[{lat,lon}] })
  // ======================================================================
  var ISL_KM = { udo: 1.7, biyangdo: 0.8, gapado: 0.9, marado: 0.7 };
  var HALLA = { lat: 33.362, lon: 126.533 };
  var BEACH_RE = /해수욕장|해변|금모래/;
  var COL2 = { forest: [40, 58, 38], rock: [92, 86, 72], field: [104, 112, 64] };
  var icache = [];

  function buildIsland(st, cw, ch, dpr) {
    var D = st.data, B = st.bounds, O = D.center;
    var kx = 111.32 * Math.cos(O.lat * Math.PI / 180), ky = 110.54;
    var km = function (p) { return [(p.lon - O.lon) * kx, -(p.lat - O.lat) * ky]; };
    var lonOf = function (px) { return B.lon0 + px / cw * (B.lon1 - B.lon0); };
    var latOf = function (py) { return B.lat1 - py / ch * (B.lat1 - B.lat0); };
    var scr = function (p) { return [(p.lon - B.lon0) / (B.lon1 - B.lon0) * cw, (B.lat1 - p.lat) / (B.lat1 - B.lat0) * ch]; };
    var coast = D.coast.map(km), beach = D.coast.map(function (c) { return BEACH_RE.test(c.name); });
    var isl = D.islands.map(function (i) { var m = km(i); return [m[0], m[1], ISL_KM[i.id] || 0.7]; });
    var H = km(HALLA), W = Math.round(cw * dpr), Hh = Math.round(ch * dpr);

    function sdInfo(x, y) {
      var inside = false, md = Infinity, mi = 0, n = coast.length;
      for (var i = 0, j = n - 1; i < n; j = i++) {
        var a = coast[i], b = coast[j];
        if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
        var dd = segDist(x, y, a[0], a[1], b[0], b[1]); if (dd < md) { md = dd; mi = i; }
      }
      var d = inside ? md : -md, onIsl = false;
      for (var k = 0; k < isl.length; k++) { var e = isl[k][2] - Math.hypot(x - isl[k][0], y - isl[k][1]); if (e > d) { d = e; onIsl = true; } }
      return { d: d + (fbm(x / 4, y / 4, 3) - 0.5) * 1.1 + (fbm(x / 1.1, y / 1.1, 5) - 0.5) * 0.35, near: mi, isl: onIsl };
    }

    var g = st.view ? 1 : 2, gw = Math.ceil(cw / g) + 1, gh = Math.ceil(ch / g) + 1, cls = new Uint8Array(gw * gh), dv = new Float32Array(gw * gh);
    // 0 깊은 바다, 1 얕은 바다, 2 모래 해변, 3 현무암 해안, 4 해안 풀, 5 풀·밭, 6 억새, 7 짙은 풀, 8 숲, 9 한라산 바위
    for (var gy = 0; gy < gh; gy++) for (var gx = 0; gx < gw; gx++) {
      var p = km({ lon: lonOf(gx * g), lat: latOf(gy * g) }), x = p[0], y = p[1], s = sdInfo(x, y), d = s.d, c;
      if (d < -3) c = 0; else if (d < 0) c = 1;
      else if (d < 0.45) c = (!s.isl && beach[s.near]) ? 2 : 3;
      else if (d < 0.9) c = 4;
      else {
        var e = 1 - Math.hypot((x - H[0]) / 2.05, y - H[1]) / 13.5 + (fbm(x / 3, y / 3, 41) - 0.5) * 0.18;
        if (e > 0.86) c = 9; else if (e > 0.52) c = 8;
        else { var f = fbm(x / 2.6, y / 2.6, 21); c = f > 0.6 ? 6 : f < 0.36 ? 7 : 5; }
      }
      cls[gy * gw + gx] = c; dv[gy * gw + gx] = d;
    }
    var at = function (px, py) { return clamp(Math.round(py / g), 0, gh - 1) * gw + clamp(Math.round(px / g), 0, gw - 1); };
    var PAL = [COL.deep, COL.shallow, COL.sand, COL.basalt, COL.edge, COL2.field, COL.eoksae, COL.turf, COL2.forest, COL2.rock];

    var small = document.createElement('canvas'); small.width = gw; small.height = gh;
    var sc = small.getContext('2d'), img = sc.createImageData(gw, gh);
    for (var i2 = 0; i2 < gw * gh; i2++) {
      var cc = cls[i2], X = (i2 % gw) * g, Y = Math.floor(i2 / gw) * g, base = PAL[cc], k = 0.84 + 0.32 * fbm(X / 9, Y / 9, 11);
      if (cc <= 1) { var t = clamp(-dv[i2] / 4, 0, 1); base = [0, 1, 2].map(function (q) { return COL.shallow[q] + (COL.deep[q] - COL.shallow[q]) * t; }); k = 0.92 + 0.14 * fbm(X / 20, Y / 20, 12); }
      img.data[i2 * 4] = clamp(base[0] * k, 0, 255); img.data[i2 * 4 + 1] = clamp(base[1] * k, 0, 255); img.data[i2 * 4 + 2] = clamp(base[2] * k, 0, 255); img.data[i2 * 4 + 3] = 255;
    }
    sc.putImageData(img, 0, 0);
    function layer() { var cv = document.createElement('canvas'); cv.width = W; cv.height = Hh; var c2 = cv.getContext('2d'); c2.setTransform(dpr, 0, 0, dpr, 0, 0); return [cv, c2]; }
    var gr = layer(), ground = gr[0], gc = gr[1];
    gc.imageSmoothingEnabled = true; gc.drawImage(small, 0, 0, gw * g, gh * g);

    // 하천: 가는 물길
    gc.lineCap = 'round'; gc.lineJoin = 'round';
    D.rivers.forEach(function (r) {
      gc.beginPath(); r.points.forEach(function (pt, i) { var q = scr(pt); gc[i ? 'lineTo' : 'moveTo'](q[0], q[1]); });
      gc.strokeStyle = 'rgba(20,26,22,.55)'; gc.lineWidth = 1.8; gc.stroke();
      gc.strokeStyle = 'rgba(96,130,140,.75)'; gc.lineWidth = 0.9; gc.stroke();
    });
    // 오름: 그림자 진 작은 둔덕
    (st.hills || []).forEach(function (h, i) {
      var q = scr(h), r = 4 + hash(i, 7, 61) * 2.2;
      gc.fillStyle = 'rgba(0,0,0,.35)'; gc.beginPath(); gc.ellipse(q[0] + 1.5, q[1] + 1.5, r * 1.15, r * 0.6, 0, 0, TAU); gc.fill();
      var gd = gc.createRadialGradient(q[0] - r * 0.4, q[1] - r * 0.5, 0.5, q[0], q[1], r * 1.1);
      gd.addColorStop(0, '#a99a62'); gd.addColorStop(1, '#4f5a33');
      gc.fillStyle = gd; gc.beginPath(); gc.ellipse(q[0], q[1], r, r * 0.72, 0, 0, TAU); gc.fill();
      gc.strokeStyle = 'rgba(24,20,12,.7)'; gc.lineWidth = 0.8; gc.stroke();
    });
    // 한라산 꼭대기 백록담 (겨울엔 눈)
    var hq = scr(HALLA);
    var sg = gc.createRadialGradient(hq[0], hq[1] - 2, 1, hq[0], hq[1] - 2, 16);
    sg.addColorStop(0, 'rgba(236,232,222,.85)'); sg.addColorStop(1, 'rgba(236,232,222,0)');
    gc.fillStyle = sg; gc.beginPath(); gc.ellipse(hq[0], hq[1] - 2, 16, 10, 0, 0, TAU); gc.fill();
    gc.strokeStyle = 'rgba(30,26,20,.8)'; gc.lineWidth = 1; gc.beginPath(); gc.ellipse(hq[0], hq[1] - 3, 3.4, 1.8, 0, 0, TAU); gc.stroke();
    gc.fillStyle = 'rgba(120,150,160,.8)'; gc.beginPath(); gc.ellipse(hq[0], hq[1] - 3, 2.2, 1, 0, 0, TAU); gc.fill();

    // 바다 가리개 + 해안 점
    var mk = layer(), seaMask = mk[0], mc = mk[1];
    var ms = document.createElement('canvas'); ms.width = gw; ms.height = gh;
    var mx = ms.getContext('2d'), mi = mx.createImageData(gw, gh), shore = [];
    for (var i3 = 0; i3 < gw * gh; i3++) {
      mi.data[i3 * 4 + 3] = cls[i3] <= 1 ? 255 : 0;
      var ix = i3 % gw, iy = Math.floor(i3 / gw);
      if ((cls[i3] === 2 || cls[i3] === 3) && ix > 0 && iy > 0 && ix < gw - 1 && iy < gh - 1 && (cls[i3 - 1] <= 1 || cls[i3 + 1] <= 1 || cls[i3 - gw] <= 1 || cls[i3 + gw] <= 1)) {
        var nx = dv[i3 - 1] - dv[i3 + 1], ny = dv[i3 - gw] - dv[i3 + gw], nl = Math.hypot(nx, ny) || 1;
        shore.push({ x: ix * g, y: iy * g, nx: nx / nl, ny: ny / nl, ph: hash(ix, iy, 71) * TAU });
      }
    }
    mx.putImageData(mi, 0, 0); mc.imageSmoothingEnabled = true; mc.drawImage(ms, 0, 0, gw * g, gh * g);

    // 손그림 변형 3장
    var variants = [0, 1, 2].map(function (v) {
      var L2 = layer(), cv = L2[0], c = L2[1], R2 = rng(2000 + v * 7919);
      c.drawImage(ground, 0, 0, cw, ch); c.lineCap = 'round';
      for (var yy = 0; yy < ch; yy += 3) for (var xx = 0; xx < cw; xx += 3) {
        var px = xx + R2() * 3, py = yy + R2() * 3, k2 = cls[at(px, py)], b2 = PAL[k2];
        if (k2 <= 1) {
          if (R2() > 0.12) continue;
          c.strokeStyle = rgb(b2, 0.8 + R2() * 0.6, 0.35); c.lineWidth = 0.9;
          c.beginPath(); c.moveTo(px - 3.5, py); c.quadraticCurveTo(px, py - 1, px + 3.5, py); c.stroke(); continue;
        }
        if (k2 === 2) { c.fillStyle = rgb(b2, 0.75 + R2() * 0.5, 0.6); c.fillRect(px, py, 0.8, 0.8); continue; }
        if (k2 === 3 || k2 === 9) { c.fillStyle = rgb(b2, k2 === 3 ? 1.5 + R2() * 0.8 : 0.6 + R2() * 0.7, 0.5); c.beginPath(); c.arc(px, py, 0.4 + R2() * 0.6, 0, TAU); c.fill(); continue; }
        if (k2 === 8) { // 숲: 나무 덤불 점
          if (R2() > 0.55) continue;
          var r3 = 1 + R2() * 1.3;
          c.fillStyle = 'rgba(14,20,12,.45)'; c.beginPath(); c.arc(px + 0.6, py + 0.7, r3, 0, TAU); c.fill();
          c.fillStyle = rgb(b2, 0.9 + R2() * 0.6, 0.9); c.beginPath(); c.arc(px, py, r3, 0, TAU); c.fill(); continue;
        }
        var ang = (k2 === 6 ? -1.25 : -0.5) + (R2() - 0.5) * 0.8, len = (k2 === 6 ? 3.6 : 2.6) + R2() * 2.2, dk = R2() < 0.1;
        c.strokeStyle = dk ? 'rgba(26,22,14,.35)' : rgb(b2, 0.6 + R2() * 0.75, 0.55); c.lineWidth = dk ? 0.7 : 0.9;
        c.beginPath(); c.moveTo(px, py); c.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len); c.stroke();
      }
      // 땅과 바다 경계 먹선
      c.fillStyle = rgb(COL.ink, 1, 0.6);
      shore.forEach(function (q) { c.beginPath(); c.arc(q.x + (R2() - 0.5) * 1.2, q.y + (R2() - 0.5) * 1.2, 0.8 + R2() * 0.9, 0, TAU); c.fill(); });
      return cv;
    });

    // 바람 결을 지역별로 나누기 위한 지역 중심
    var zc = D.zones.map(function (z) { var q = scr(z); return { id: z.id, x: q[0], y: q[1] }; });
    var vg = layer(), vc = vg[1], vgr = vc.createRadialGradient(cw / 2, ch / 2, Math.min(cw, ch) * 0.4, cw / 2, ch / 2, Math.hypot(cw, ch) * 0.62);
    vgr.addColorStop(0, 'rgba(10,8,6,0)'); vgr.addColorStop(1, 'rgba(10,8,6,.55)'); vc.fillStyle = vgr; vc.fillRect(0, 0, cw, ch);
    return { variants: variants, seaMask: seaMask, shore: shore, zc: zc, vignette: vg[0], W: W, H: Hh, cls: cls, at: at };
  }

  function island(canvas, st) {
    var dpr = Math.min(2, root.devicePixelRatio || 1);
    var cw = canvas.clientWidth || 340, ch = Math.round(cw * st.ratio);
    canvas.style.height = ch + 'px'; canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr);
    // 확대할 수 있는 지도는 밑그림을 더 촘촘하게 만들어 둠
    var bd = st.view ? Math.min(4, dpr * 2) : dpr;
    var ctx = canvas.getContext('2d'), key = cw + '|' + bd;
    var hit = icache.find(function (e) { return e.key === key; }), L;
    if (hit) L = hit.L; else { L = buildIsland(st, cw, ch, bd); icache.unshift({ key: key, L: L }); icache.length = Math.min(icache.length, 3); }
    var tmp = document.createElement('canvas'); tmp.width = canvas.width; tmp.height = canvas.height;
    var tc = tmp.getContext('2d'); tc.setTransform(dpr, 0, 0, dpr, 0, 0);
    // 지금 보이는 부분: 배율 z, 화면 왼쪽 위의 원래 지도 좌표(ox, oy, CSS px)
    function viewNow() {
      var v = st.view; if (!v) return { z: 1, ox: 0, oy: 0 };
      var k = cw / st.mw;
      return { z: v.z, ox: v.cx * k - cw / 2 / v.z, oy: v.cy * k - ch / 2 / v.z };
    }
    var wxz = st.wx || {}, zoneW = {};
    L.zc.forEach(function (z) {
      var w = wxz[z.id] || { vec: 0, wsd: 0, rn1: 0 }, r = ((w.vec || 0) + 180) * Math.PI / 180;
      zoneW[z.id] = { dx: Math.sin(r), dy: -Math.cos(r), wsd: w.none ? 0 : w.wsd || 0, rn1: w.none ? 0 : w.rn1 || 0, cov: coverOf(w) };
    });
    function zoneAt(x, y) { var b = null, bd = Infinity; L.zc.forEach(function (z) { var d = (z.x - x) * (z.x - x) + (z.y - y) * (z.y - y); if (d < bd) { bd = d; b = z; } }); return zoneW[b.id]; }
    var R = rng(9), wind = [], rain = [];
    for (var i = 0; i < 90; i++) wind.push({ x: R() * cw, y: R() * ch, l: R() });
    for (var j = 0; j < 160; j++) rain.push({ x: R() * cw, y: R() * ch, s: 0.7 + R() * 0.6 });
    var avg = 0; Object.keys(zoneW).forEach(function (k) { avg += zoneW[k].wsd; }); avg /= Math.max(1, Object.keys(zoneW).length);
    var hr = st.hour == null ? 12 : st.hour;
    var dark = hr < 5 || hr >= 20.5 ? 0.5 : hr < 7 ? 0.5 * (7 - hr) / 2 : hr > 17.5 ? 0.5 * (hr - 17.5) / 3 : 0;
    var warm = hr > 15.5 && hr < 19 ? 0.12 * Math.sin((hr - 15.5) / 3.5 * Math.PI) : 0;
    var day = dark < 0.2, kit = skyKit(cw, ch, 33), meanCov = 0;
    Object.keys(zoneW).forEach(function (k) { meanCov += zoneW[k].cov; }); meanCov /= Math.max(1, Object.keys(zoneW).length);
    var last = 0, t0 = performance.now(), reduce = root.matchMedia && root.matchMedia('(prefers-reduced-motion: reduce)').matches;

    function frame(now) {
      if (!canvas.isConnected) return;
      if (!reduce) requestAnimationFrame(frame);
      if (now - last < 40) return;
      last = now;
      var t = Math.max(0, (now - t0) / 1000);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      var V = viewNow(), sx = V.ox * bd, sy = V.oy * bd, sw = cw / V.z * bd, sh = ch / V.z * bd;
      ctx.drawImage(L.variants[Math.floor(t / 0.18) % 3], sx, sy, sw, sh, 0, 0, cw, ch);
      // 바다 물결 + 해안 거품
      tc.globalCompositeOperation = 'source-over'; tc.clearRect(0, 0, cw, ch); tc.lineCap = 'round';
      var drift = t * (3 + avg * 0.5);
      for (var row = -1; row < ch / 12 + 2; row++) {
        var y0 = row * 12 + Math.sin(t * 0.8 + row) * 1;
        for (var col = -1; col < cw / 18 + 2; col++) {
          var x0 = ((col * 18 + (row % 2) * 9 + drift) % (cw + 36) + cw + 36) % (cw + 36) - 18;
          var a = 0.14 + 0.1 * Math.sin(t * 1.3 + col * 1.7 + row);
          tc.strokeStyle = 'rgba(206,220,214,' + a.toFixed(3) + ')'; tc.lineWidth = 0.9;
          tc.beginPath(); tc.arc(x0, y0, 4, Math.PI * 0.15, Math.PI * 0.85); tc.stroke();
        }
      }
      var zr = Math.sqrt(V.z), step = V.z > 1.8 ? 1 : 2;
      for (var s = 0; s < L.shore.length; s += step) {
        var p = L.shore[s], k = Math.sin(t * 1.5 + p.ph), off = (1.5 + 2 * (k * 0.5 + 0.5)) * zr;
        var fx = (p.x - V.ox) * V.z + p.nx * off, fy = (p.y - V.oy) * V.z + p.ny * off;
        if (fx < -6 || fy < -6 || fx > cw + 6 || fy > ch + 6) continue;
        tc.fillStyle = 'rgba(236,232,214,' + (0.2 + 0.45 * Math.max(0, k)).toFixed(3) + ')';
        tc.beginPath(); tc.arc(fx, fy, (0.9 + Math.max(0, k) * 0.7) * zr, 0, TAU); tc.fill();
      }
      if (day) drawGlints(tc, kit, t, function (x, y) { var c = zoneAt(x / V.z + V.ox, y / V.z + V.oy).cov; return c < 0.35 ? 1 - c / 0.35 : 0; });
      tc.globalCompositeOperation = 'destination-in'; tc.drawImage(L.seaMask, sx, sy, sw, sh, 0, 0, cw, ch);
      ctx.drawImage(tmp, 0, 0, cw, ch);
      // 지역마다 실제 바람 방향·세기로 움직이는 바람 결
      ctx.strokeStyle = 'rgba(232,228,212,.38)'; ctx.lineWidth = 0.9;
      wind.forEach(function (q) {
        var z = zoneAt(q.x / V.z + V.ox, q.y / V.z + V.oy), sp = (8 + z.wsd * 6) / 25;
        q.x += z.dx * sp; q.y += z.dy * sp;
        if (q.x < -10) q.x += cw + 20; if (q.x > cw + 10) q.x -= cw + 20; if (q.y < -10) q.y += ch + 20; if (q.y > ch + 10) q.y -= ch + 20;
        if (z.wsd < 1.5 || (q.l * 14) > z.wsd + 2) return;   // 바람이 약한 지역은 결을 적게
        var len = 3 + z.wsd * 0.7;
        ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.quadraticCurveTo(q.x - z.dx * len * 0.5 + z.dy * 1.5, q.y - z.dy * len * 0.5 - z.dx * 1.5, q.x - z.dx * len, q.y - z.dy * len); ctx.stroke();
      });
      // 비 오는 지역만 빗줄기
      ctx.strokeStyle = 'rgba(200,214,226,.5)'; ctx.lineWidth = 0.8;
      rain.forEach(function (r) {
        r.y += 7 * r.s; if (r.y > ch + 6) { r.y = -6; r.x = Math.random() * cw; }
        var z = zoneAt(r.x / V.z + V.ox, r.y / V.z + V.oy); if (z.rn1 < 0.1 || r.s > 0.7 + Math.min(0.6, z.rn1 / 10)) return;
        ctx.beginPath(); ctx.moveTo(r.x, r.y); ctx.lineTo(r.x - z.dx * 1.5, r.y - 5 * r.s); ctx.stroke();
      });
      drawSky(ctx, kit, cw, ch, t, function (x, y) { return zoneAt(x / V.z + V.ox, y / V.z + V.oy).cov; }, function (x, y) { return zoneAt(x / V.z + V.ox, y / V.z + V.oy); }, meanCov, day);
      if (warm) { ctx.fillStyle = 'rgba(255,170,90,' + warm.toFixed(3) + ')'; ctx.fillRect(0, 0, cw, ch); }
      if (dark) { ctx.fillStyle = 'rgba(8,14,30,' + dark.toFixed(3) + ')'; ctx.fillRect(0, 0, cw, ch); }
      ctx.drawImage(L.vignette, 0, 0, cw, ch);
    }
    requestAnimationFrame(frame);
  }

  root.DriftScene = { mount: mount, island: island };
})(typeof window !== 'undefined' ? window : this);
