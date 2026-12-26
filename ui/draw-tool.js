/* Sidearm 1.0: the live tool on the drawing page. The pen, brush, highlighter or eraser is seen on the sheet, standing on
   its tip where the pointer is: it leans into the movement, sways when you stop or turn, and the brush's hair bends.
   It is a small solid seen from above (the shapes and colors follow the pictures in ui/draw/), painted on a canvas of its
   own once a frame, so the line never waits for it; when the tool comes to rest nothing runs.
   Units: CSS px and seconds. The lean is the tool's axis seen from above: length 0 = upright, 1 = lying on the paper. */
(function () {
  'use strict';
  var REST = [0.53, -0.37];           // how a hand holds it: the end up and to the right, as in the pictures
  var LIGHT = [-0.62, -0.78];         // the light comes from the top left
  var FAR = 1100;                     // the eye above the paper
  var LONG = { pen: 172, brush: 226, marker: 160, eraser: 66 };

  var less = matchMedia('(prefers-reduced-motion: reduce)');
  var probe = document.createElement('canvas').getContext('2d'), known = {};
  function rgb(col) {
    if (known[col]) return known[col];
    probe.fillStyle = '#808080'; probe.fillStyle = col;
    var s = probe.fillStyle, n = parseInt(s.slice(1), 16), m = s.charAt(0) === '#' ? [n >> 16 & 255, n >> 8 & 255, n & 255] : (s.match(/[\d.]+/g) || [128, 128, 128]).slice(0, 3).map(Number);
    if (Object.keys(known).length > 400) known = {};
    return known[col] = m;
  }
  /** k > 0: towards white, k < 0: towards black. */
  function shade(col, k) { var c = rgb(col), to = k > 0 ? 255 : 0, a = Math.abs(k); return 'rgb(' + c.map(function (v) { return Math.round(v + (to - v) * a); }).join() + ')'; }

  function spring(o, i, to, w, z, dt) { o.v[i] += ((to - o.p[i]) * w * w - 2 * z * w * o.v[i]) * dt; o.p[i] += o.v[i] * dt; }

  function make(cv) {
    var c = cv.getContext('2d'), raf = 0, last = 0, on = false, half = 0, dpr = 1;
    var s = { x: 0, y: 0, kind: 'pen', color: '#e5484d', rainbow: false, size: 10, down: false, press: 0.5, tilt: null };
    var px = 0, py = 0, vel = [0, 0];
    var lean = { p: REST.slice(), v: [0, 0] }, bend = { p: [0, 0], v: [0, 0] }, lift = { p: [16], v: [0] }, roll = { p: [0.5], v: [0] };

    function moves() { return (document.documentElement.dataset.motion || 'full') === 'full' && !less.matches; }
    function rest() {
      if (!s.tilt) return REST;
      var x = Math.tan(s.tilt[0] * Math.PI / 180), y = Math.tan(s.tilt[1] * Math.PI / 180), n = Math.sqrt(x * x + y * y + 1);
      return [x / n, y / n];
    }
    function scale() { return Math.max(0.8, Math.min(1.35, 0.72 + s.size / 55)); }

    // ───────────── movement ─────────────

    function step(dt) {
      var k = Math.min(1, dt * 26), r = rest();
      vel[0] += ((s.x - px) / dt - vel[0]) * k; vel[1] += ((s.y - py) / dt - vel[1]) * k; px = s.x; py = s.y;
      var sp = Math.hypot(vel[0], vel[1]), ux = sp ? vel[0] / sp : 0, uy = sp ? vel[1] / sp : 0;
      // the hand goes first and the tip follows; a tablet's own tilt is the truth, so it sways less there
      var push = Math.tanh(sp / 1100) * (s.down ? 0.72 : 0.5) * (s.tilt ? 0.4 : 1), tx = r[0] + ux * push, ty = r[1] + uy * push, far = Math.hypot(tx, ty);
      if (far > 0.9) { tx *= 0.9 / far; ty *= 0.9 / far; }
      var give = scale() * (s.down ? 4 * s.press + Math.tanh(sp / 700) * 24 * (0.55 + s.press * 0.7) : Math.tanh(sp / 1500) * 5);
      for (var left = dt; left > 1e-6; left -= 1 / 240) {
        var h = Math.min(left, 1 / 240);
        spring(lean, 0, tx, 13, 0.3, h); spring(lean, 1, ty, 13, 0.3, h);
        spring(bend, 0, ux * give, 24, 0.32, h); spring(bend, 1, uy * give, 24, 0.32, h);
        spring(lift, 0, s.down ? 0 : 16, 26, 0.6, h); if (lift.p[0] < 0) { lift.p[0] = 0; lift.v[0] *= -0.25; }
        spring(roll, 0, 0.5 + Math.max(-0.9, Math.min(0.9, vel[0] / 1400)), 8, 0.4, h);
      }
      var n = Math.hypot(lean.p[0], lean.p[1]); if (n > 0.95) { lean.p[0] *= 0.95 / n; lean.p[1] *= 0.95 / n; }
      function near(o, to, e) { return o.p.every(function (p, i) { return Math.abs(p - to[i]) < e && Math.abs(o.v[i]) < e * 12; }); }
      return sp < 4 && near(lean, [tx, ty], 0.003) && near(bend, [ux * give, uy * give], 0.15) && near(lift, [s.down ? 0 : 16], 0.2) && near(roll, [0.5], 0.01);
    }
    function still() { var r = rest(); lean.p = r.slice(); lean.v = [0, 0]; bend.p = [0, 0]; bend.v = [0, 0]; lift.p = [s.down ? 0 : 16]; lift.v = [0]; roll.p = [0.5]; roll.v = [0]; vel = [0, 0]; px = s.x; py = s.y; }

    function frame(now) {
      raf = 0; if (!on) return;
      var done = true;
      if (moves()) { var dt = last ? Math.min(0.034, Math.max(0.001, (now - last) / 1000)) : 1 / 60; last = now; done = step(dt); } else still();
      paint();
      if (done) last = 0; else raf = requestAnimationFrame(frame);
    }
    function wake() { if (on && !raf) raf = requestAnimationFrame(frame); }

    // ───────────── the picture ─────────────

    var f = {}; // this frame: the direction seen from above, the axis' slope, the light across the body
    function at(t) { var z = lift.p[0] + t * f.up, k = 1 / (1 - z / FAR); return { x: t * f.n * k, k: k, z: z }; }
    function across(r, col, gloss) {
      var g = c.createLinearGradient(0, -r, 0, r), m = 0.5 + f.h * 0.3;
      g.addColorStop(0, shade(col, f.h < 0 ? -0.08 : -0.42)); g.addColorStop(Math.max(0.02, m - 0.2), shade(col, 0.04)); g.addColorStop(m, shade(col, gloss)); g.addColorStop(Math.min(0.98, m + 0.2), shade(col, 0)); g.addColorStop(1, shade(col, f.h < 0 ? -0.42 : -0.08));
      return g;
    }
    /** A turned part between two distances from the tip; its far edge and its end are round, as the slope shows them. */
    function part(t0, r0, t1, r1, col, gloss, cap) {
      var a = at(t0), b = at(t1), q = Math.PI / 2; r0 *= a.k; r1 *= b.k;
      c.beginPath(); c.moveTo(a.x, -r0); c.lineTo(b.x, -r1); c.ellipse(b.x, 0, r1 * f.up, r1, 0, -q, q); c.lineTo(a.x, r0); c.ellipse(a.x, 0, r0 * f.up, r0, 0, q, 3 * q); c.closePath();
      c.fillStyle = across(Math.max(r0, r1), col, gloss); c.fill();
      if (cap) { c.beginPath(); c.ellipse(b.x, 0, r1 * f.up, r1, 0, 0, 7); c.fillStyle = cap; c.fill(); }
    }
    /** A flat thing on the body's side (the pen's clip, a line of the wood), turned round the axis by ang. */
    function onSide(t0, t1, r, w, ang, col) {
      var y = Math.sin(ang), z = Math.cos(ang); if (z < 0.12) return;
      var a = at(t0), b = at(t1), out = -r * z * f.up, wide = w * z;
      c.beginPath(); c.moveTo(a.x + out * a.k, (r * y - wide) * a.k); c.lineTo(b.x + out * b.k, (r * y - wide) * b.k); c.lineTo(b.x + out * b.k, (r * y + wide) * b.k); c.lineTo(a.x + out * a.k, (r * y + wide) * a.k); c.closePath(); c.fillStyle = col; c.fill();
    }

    /** Where the light throws it: the higher a point, the further from under the tool, and the softer. */
    function shadow(len, r0, r1) {
      var a = lift.p[0], b = a + len * f.up, x0 = bend.p[0] * 0.5 + a * 0.42, y0 = bend.p[1] * 0.5 + a * 0.5, x1 = lean.p[0] * len + bend.p[0] + b * 0.42, y1 = lean.p[1] * len + bend.p[1] + b * 0.5;
      var d = Math.atan2(y1 - y0, x1 - x0), q = Math.PI / 2; c.fillStyle = 'rgba(0,0,0,.05)';
      for (var i = 0; i < 5; i++) { c.beginPath(); c.arc(x0, y0, r0 + i * (0.6 + a * 0.05), d + q, d - q); c.arc(x1, y1, r1 + (i - 1) * 2.6, d - q, d + q); c.closePath(); c.fill(); }
    }

    function inkFill(len) { // the color on the tip; the rainbow shows all of its own
      if (!s.rainbow) return s.color;
      var g = c.createLinearGradient(0, 0, len * lean.p[0] + 1, len * lean.p[1]); for (var i = 0; i <= 5; i++) g.addColorStop(i / 5, 'hsl(' + i * 62 + ',92%,60%)');
      return g;
    }

    var WIDE = [0.02, 0.16, 0.33, 0.52, 0.74, 0.92, 1, 0.99, 0.93, 0.84, 0.76]; // the hair from its point to the ferrule
    function hair(k) {
      var len = 82 * k, e = at(len), ex = lean.p[0] * len * e.k + bend.p[0], ey = lean.p[1] * len * e.k + bend.p[1];
      var qx = bend.p[0] + lean.p[0] * len * 0.42, qy = bend.p[1] + lean.p[1] * len * 0.42; // it leaves the ferrule straight and bends to the tip
      var fat = 14.5 * k * (1 + (s.down ? s.press * 0.22 : 0)), side = [[], []], mids = [], i, N = WIDE.length - 1;
      for (i = 0; i <= N; i++) {
        var t = i / N, u = 1 - t, x = 2 * u * t * qx + t * t * ex, y = 2 * u * t * qy + t * t * ey, dx = 2 * u * qx + 2 * t * (ex - qx), dy = 2 * u * qy + 2 * t * (ey - qy), d = Math.hypot(dx, dy);
        // at the ferrule the hair goes the axis' way, whatever the curve does; seen from the end there is no other way to go by
        var m = d < 3 ? 1 : t * t; dx = dx / (d || 1) * (1 - m) + Math.cos(f.dir) * m; dy = dy / (d || 1) * (1 - m) + Math.sin(f.dir) * m; d = Math.hypot(dx, dy) || 1;
        var w = fat * WIDE[i] * (1 + (e.k - 1) * t); mids.push([x, y]); side[0].push([x - dy / d * w, y + dx / d * w]); side[1].push([x + dy / d * w, y - dx / d * w]);
      }
      function run(p, back) { for (var j = 0; j < p.length; j++) { var a = p[back ? p.length - 1 - j : j], n = p[back ? p.length - 2 - j : j + 1]; if (n) c.quadraticCurveTo(a[0], a[1], (a[0] + n[0]) / 2, (a[1] + n[1]) / 2); else c.lineTo(a[0], a[1]); } }
      function line(a, b, m) { return function (q) { return [a[q][0] + (b[q][0] - a[q][0]) * m, a[q][1] + (b[q][1] - a[q][1]) * m]; }; }
      c.beginPath(); c.moveTo(0, 0); run(side[0], false); c.lineTo(side[1][N][0], side[1][N][1]); run(side[1], true); c.closePath();
      var gx = -Math.sin(f.dir) * fat, gy = Math.cos(f.dir) * fat, cx = mids[6][0], cy = mids[6][1], g = c.createLinearGradient(cx - gx, cy - gy, cx + gx, cy + gy);
      g.addColorStop(0, '#1d1a14'); g.addColorStop(0.5 + f.h * 0.3, '#5b5241'); g.addColorStop(1, '#1d1a14'); c.fillStyle = g; c.fill();
      c.save(); c.clip();
      c.lineWidth = 0.9 * k; // single hairs
      [0.2, 0.36, 0.5, 0.65, 0.82].forEach(function (a, j) { var l = line(side[0], side[1], a); c.beginPath(); c.moveTo(0, 0); for (var q = 1; q <= N; q++) { var o = l(q); c.lineTo(o[0], o[1]); } c.strokeStyle = j % 2 ? 'rgba(255,240,205,.13)' : 'rgba(0,0,0,.28)'; c.stroke(); });
      // the paint: up to the middle of the hair, with a torn edge
      var edge = [4.9, 3.9, 4.7, 3.6, 4.6, 4], pt = function (q, a) { var i0 = Math.floor(q), z = q - i0, l = line(side[0], side[1], a), A = l(i0), B = l(i0 + 1); return [A[0] + (B[0] - A[0]) * z, A[1] + (B[1] - A[1]) * z]; };
      function paint() { c.beginPath(); c.moveTo(0, 0); for (var j = 0; j <= 4; j++) c.lineTo(side[0][j][0], side[0][j][1]); edge.forEach(function (q, j) { var a = j / (edge.length - 1), o = pt(q, a); c.lineTo(o[0], o[1]); }); for (j = 4; j >= 0; j--) c.lineTo(side[1][j][0], side[1][j][1]); c.closePath(); }
      paint(); c.fillStyle = inkFill(len * 0.5); c.strokeStyle = c.fillStyle; c.lineWidth = 2.4 * k; c.lineJoin = 'round'; c.fill(); c.stroke();
      var lit = f.h < 0 ? side[1] : side[0], dark = f.h < 0 ? side[0] : side[1]; // wet: a shine on one side, a shade on the other
      [[lit, 'rgba(255,255,255,.42)', 0.55, 1.8], [dark, 'rgba(0,0,0,.2)', 0.8, 4]].forEach(function (w) { c.beginPath(); for (var j = 1; j <= 4; j++) { var x = mids[j][0] + (w[0][j][0] - mids[j][0]) * w[2], y = mids[j][1] + (w[0][j][1] - mids[j][1]) * w[2]; if (j > 1) c.lineTo(x, y); else c.moveTo(x, y); } c.strokeStyle = w[1]; c.lineWidth = w[3] * k; c.lineCap = 'round'; c.stroke(); });
      c.restore();
    }

    /** The eraser is a block: the sides that face the eye, in three colors, then its end. */
    function block(k) {
      var L = LONG.eraser * k, W = 19 * k, D = 11 * k, a = roll.p[0] * 0.5 + 0.35, up = f.up, sides = [];
      function pt(t, u, v) { // u, v: across the block, turned round its axis
        var y = u * Math.cos(a) - v * Math.sin(a), w = u * Math.sin(a) + v * Math.cos(a), z = lift.p[0] + t * up + w * f.n, q = 1 / (1 - z / FAR); return [(t * f.n - w * up) * q, y * q];
      }
      function face(p, col) { c.beginPath(); p.forEach(function (o, i) { if (i) c.lineTo(o[0], o[1]); else c.moveTo(o[0], o[1]); }); c.closePath(); c.fillStyle = c.strokeStyle = col; c.lineJoin = 'round'; c.lineWidth = 2.6 * k; c.fill(); c.stroke(); }
      var K = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      for (var i = 0; i < 4; i++) {
        var A = K[i], B = K[(i + 1) % 4], nu = (A[0] + B[0]) / 2, nv = (A[1] + B[1]) / 2, ny = nu * Math.cos(a) - nv * Math.sin(a), nw = nu * Math.sin(a) + nv * Math.cos(a);
        if (nw * f.n > 0.01) sides.push({ A: A, B: B, z: nw, lit: 0.12 * nw - 0.2 + 0.3 * ny * f.h });
      }
      sides.sort(function (p, q) { return p.z - q.z; }).forEach(function (o) {
        [[0, 0.36, '#f3ede3'], [0.36, 0.48, '#4c7dd1'], [0.48, 1, '#ec93a8']].forEach(function (b) { face([pt(L * b[0], o.A[0] * W, o.A[1] * D), pt(L * b[1], o.A[0] * W, o.A[1] * D), pt(L * b[1], o.B[0] * W, o.B[1] * D), pt(L * b[0], o.B[0] * W, o.B[1] * D)], shade(b[2], o.lit)); });
      });
      face(K.map(function (o) { return pt(L, o[0] * W, o[1] * D); }), '#f7b4c4');
    }

    function paint() {
      var k = scale(), len = LONG[s.kind] * k, want = Math.ceil(len * 1.32 + 40), d = window.devicePixelRatio || 1;
      if (want !== half || d !== dpr) { half = want; dpr = d; cv.width = cv.height = Math.round(half * 2 * d); cv.style.width = cv.style.height = half * 2 + 'px'; }
      cv.style.transform = 'translate3d(' + (s.x - half) + 'px,' + (s.y - half) + 'px,0)';
      c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, cv.width, cv.height); c.setTransform(dpr, 0, 0, dpr, half * dpr, half * dpr);
      var n = Math.hypot(lean.p[0], lean.p[1]); if (n > 0.02) f.dir = Math.atan2(lean.p[1], lean.p[0]);
      f.n = n; f.up = Math.sqrt(1 - n * n); f.h = -Math.sin(f.dir) * LIGHT[0] + Math.cos(f.dir) * LIGHT[1];
      var fat = { pen: [1, 7], brush: [6, 7], marker: [5, 13], eraser: [14, 16] }[s.kind]; shadow(len, fat[0] * k, fat[1] * k);
      if (s.kind === 'brush') hair(k);
      c.save();
      if (s.kind === 'brush') c.translate(bend.p[0], bend.p[1]);
      c.rotate(f.dir);
      var a = roll.p[0] + 0.2;
      if (s.kind === 'pen') {
        part(0, 1 * k, 3 * k, 1.7 * k, '#8d8d8d', 0.4); part(3 * k, 1.9 * k, 21 * k, 6.9 * k, '#c0c0c0', 0.6);
        part(21 * k, 7.2 * k, 158 * k, 7.6 * k, '#2c948b', 0.35, shade('#2c948b', 0.12)); part(158 * k, 6.6 * k, 160 * k, 6 * k, '#2c948b', 0.35, shade('#2c948b', 0.2)); part(160 * k, 3.4 * k, 171 * k, 3.2 * k, '#a5a5a5', 0.6, '#d9d9d9');
        onSide(88 * k, 150 * k, 8.4 * k, 2.3 * k, a, '#e2e2e2');
      } else if (s.kind === 'brush') {
        part(80 * k, 11.6 * k, 84 * k, 11.9 * k, '#d4d4d4', 0.75); part(84 * k, 10.6 * k, 126 * k, 9.2 * k, '#c9c9c9', 0.8, '#a9a9a9');
        part(125 * k, 8.4 * k, 160 * k, 8 * k, '#d5af69', 0.32); part(160 * k, 8 * k, 214 * k, 5.6 * k, '#d5af69', 0.32); part(214 * k, 5.6 * k, 224 * k, 3.8 * k, '#d5af69', 0.32, '#e4c283');
        onSide(136 * k, 186 * k, 7.6 * k, 0.6 * k, a, 'rgba(120,82,30,.45)'); onSide(150 * k, 208 * k, 6.6 * k, 0.5 * k, a - 0.75, 'rgba(120,82,30,.4)'); onSide(132 * k, 170 * k, 7.8 * k, 0.5 * k, a + 0.7, 'rgba(255,232,180,.5)');
      } else if (s.kind === 'marker') {
        if (s.rainbow) for (var i = 0; i < 6; i++) part((i * 2.8) * k, (4 + i * 0.6) * k, (i * 2.8 + 3) * k, (4.6 + i * 0.6) * k, 'hsl(' + i * 62 + ',92%,60%)', 0.3); else part(0, 4 * k, 17 * k, 7.6 * k, s.color, 0.3);
        part(16 * k, 11 * k, 27 * k, 12.6 * k, '#7a7a7a', 0.35, '#8b8b8b'); 
        if (s.rainbow) for (var j = 0; j < 12; j++) part((27 + j * 8.4) * k, 12.9 * k, (27 + j * 8.4 + 8.9) * k, 12.9 * k, 'hsl(' + j * 30 + ',88%,60%)', 0.45); else part(27 * k, 12.8 * k, 128 * k, 13.2 * k, s.color, 0.45); // the body is the ink's color, as on a real one
        part(126 * k, 13.8 * k, 154 * k, 13.2 * k, '#454545', 0.3); part(154 * k, 13.2 * k, 159 * k, 11 * k, '#454545', 0.3, '#5c5c5c');
        onSide(48 * k, 104 * k, 13 * k, 1.8 * k, a - 0.5, 'rgba(255,255,255,.5)');
      } else block(k);
      c.restore();
    }

    return {
      /** What it is, where, and how it's held. Only what changed has to be given. */
      set: function (o) { for (var k in o) s[k] = o[k]; if (!on) { on = true; still(); last = 0; cv.classList.add('on'); if (moves()) { lift.p = [60]; lean.v = [2.2, 1.2]; } } wake(); },
      hide: function () { if (!on) return; on = false; cancelAnimationFrame(raf); raf = 0; cv.classList.remove('on'); },
      /** A dip in the paint: a new color or tool while it's over the sheet. */
      dip: function () { if (on && moves()) { lift.v[0] += 420; lean.v[0] -= 3.4; lean.v[1] += 2.6; bend.v[0] += 160; wake(); } },
      on: function () { return on; },
      state: function () { return { lean: lean.p.slice(), bend: bend.p.slice(), lift: lift.p[0], running: !!raf, kind: s.kind, color: s.color, x: s.x, y: s.y }; }
    };
  }

  window.SidearmDrawTool = { make: make, shade: shade };
})();
