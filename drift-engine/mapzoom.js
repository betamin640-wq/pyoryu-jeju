// 표류: '섬 전체' 지도 확대·이동 (휠, 끌기, 두 손가락 벌리기, 두 번 누르기)
// view = { z, cx, cy } : 확대 배율과 화면 가운데의 지도 좌표(지도 단위 MW×MH)
(function (root) {
  function clampView(v, o) {
    v.z = Math.min(o.zmax, Math.max(o.zmin, v.z));
    var hw = o.MW / 2 / v.z, hh = o.MH / 2 / v.z;
    v.cx = Math.min(o.MW - hw, Math.max(hw, v.cx));
    v.cy = Math.min(o.MH - hh, Math.max(hh, v.cy));
  }

  // o: { view, MW, MH, zmin, zmax, onChange(), onOverZoom() }
  function attach(el, o) {
    var v = o.view, pts = new Map(), over = 0, lastTap = 0, raf = 0, anim = 0;
    el.style.touchAction = 'none';
    function changed() { if (raf) return; raf = requestAnimationFrame(function () { raf = 0; o.onChange(); }); }
    function toMap(cx, cy) {
      var r = el.getBoundingClientRect(), k = o.MW / r.width, sx = (cx - r.left) * k, sy = (cy - r.top) * k;
      return { x: (sx - o.MW / 2) / v.z + v.cx, y: (sy - o.MH / 2) / v.z + v.cy, sx: sx, sy: sy };
    }
    function zoomAt(f, cx, cy) {
      cancelAnimationFrame(anim);
      // 끝까지 확대한 뒤 더 확대하려 하면 '내 주변'으로
      if (f > 1 && v.z >= o.zmax - 1e-6) { over += Math.log(f); if (over > 0.45) { over = 0; if (o.onOverZoom) o.onOverZoom(); } return; }
      over = 0;
      var m = toMap(cx, cy);
      v.z *= f; clampView(v, o);
      v.cx = m.x - (m.sx - o.MW / 2) / v.z; v.cy = m.y - (m.sy - o.MH / 2) / v.z; clampView(v, o);
      changed();
    }
    el.addEventListener('wheel', function (e) { e.preventDefault(); zoomAt(Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0018)), e.clientX, e.clientY); }, { passive: false });
    el.addEventListener('pointerdown', function (e) {
      if (e.target.closest('button')) return;
      try { el.setPointerCapture(e.pointerId); } catch (er) { /* 무시 */ }
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY });
      var now = Date.now();
      if (pts.size === 1 && now - lastTap < 320) { zoomAt(2, e.clientX, e.clientY); lastTap = 0; } else lastTap = pts.size === 1 ? now : 0;
    });
    el.addEventListener('pointermove', function (e) {
      var p = pts.get(e.pointerId); if (!p) return;
      var nx = e.clientX, ny = e.clientY;
      if (pts.size === 1) {
        cancelAnimationFrame(anim);
        var k = o.MW / el.getBoundingClientRect().width;
        v.cx -= (nx - p.x) * k / v.z; v.cy -= (ny - p.y) * k / v.z; clampView(v, o); changed();
        if (Math.abs(nx - p.sx) + Math.abs(ny - p.sy) > 6) lastTap = 0;
      } else if (pts.size === 2) {
        var other = null; pts.forEach(function (q, id) { if (id !== e.pointerId) other = q; });
        var d0 = Math.hypot(p.x - other.x, p.y - other.y), d1 = Math.hypot(nx - other.x, ny - other.y);
        if (d0 > 4) zoomAt(d1 / d0, (nx + other.x) / 2, (ny + other.y) / 2);
      }
      p.x = nx; p.y = ny;
    });
    function up(e) { pts.delete(e.pointerId); }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);

    return {
      zoomBy: function (f) { var r = el.getBoundingClientRect(); zoomAt(f, r.left + r.width / 2, r.top + r.height / 2); },
      flyTo: function (x, y, z, ms) {
        cancelAnimationFrame(anim);
        var a = { z: v.z, cx: v.cx, cy: v.cy }, b = { z: z, cx: x, cy: y }; clampView(b, o);
        var t0 = performance.now(), dur = ms || 500;
        (function step(now) {
          var t = Math.min(1, (now - t0) / dur), e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
          v.z = a.z * Math.pow(b.z / a.z, e); v.cx = a.cx + (b.cx - a.cx) * e; v.cy = a.cy + (b.cy - a.cy) * e;
          o.onChange();
          if (t < 1 && el.isConnected) anim = requestAnimationFrame(step);
        })(t0);
      }
    };
  }

  // '내 주변' 장면에서 두 손가락으로 오므리거나(트랙패드 포함) 하면 '섬 전체'로
  function attachOut(el, onOut) {
    var pts = new Map(), d0 = 0, done = false;
    el.addEventListener('wheel', function (e) {
      if (!e.ctrlKey) return;                      // 일반 휠은 화면 스크롤에 양보
      e.preventDefault(); if (e.deltaY > 4 && !done) { done = true; onOut(); }
    }, { passive: false });
    el.addEventListener('pointerdown', function (e) { pts.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (pts.size === 2) { var a = Array.from(pts.values()); d0 = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y); el.style.touchAction = 'none'; } });
    el.addEventListener('pointermove', function (e) {
      var p = pts.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
      if (pts.size === 2 && d0 > 0 && !done) { var a = Array.from(pts.values()); if (Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) / d0 < 0.75) { done = true; onOut(); } }
    });
    function up(e) { pts.delete(e.pointerId); if (pts.size < 2) d0 = 0; }
    el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
  }

  root.MapZoom = { attach: attach, attachOut: attachOut, clamp: clampView };
})(typeof window !== 'undefined' ? window : this);
