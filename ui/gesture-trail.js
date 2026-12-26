/* Sidearm 1.0: how a mouse gesture looks while you draw it: a smoothed line that tapers, and particles.
   Only the drawing lives here. The points that decide which gesture it is (ui/shapes.js) are kept elsewhere, untouched.
   One canvas, one animation loop that sleeps when nothing moves; end() plays the finish, then removes everything.

     var t = SidearmTrail.start(parent, { look, color, color2, light, motion });
     t.move(x, y); t.end(ok, shapeName); t.stop();   // o.gone() is called once everything is removed

   light: what's under the line is bright (then nothing glows, colors go deeper). motion: full, calm (the line only,
   it fades) or off (the line only, gone at once). */
var SidearmTrail = (function () {
  'use strict';
  var LOOKS = ['plain', 'ember', 'comet', 'bolt', 'tracer', 'ink', 'rune'];
  var CAP = 260, TAU = Math.PI * 2;

  function rgb(h) { var n = parseInt(String(h).slice(1), 16) || 0; return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mix(a, b, t) { return [0, 1, 2].map(function (i) { return Math.round(a[i] + (b[i] - a[i]) * t); }); }
  /** Your color as light or as deep as this page needs (the same limits as ui/look.js), whatever the theme made of it. */
  function fit(c, light) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 2, d = max - min;
    var want = light ? Math.max(.24, Math.min(.42, l)) : Math.max(.55, Math.min(.74, l));
    if (Math.abs(want - l) < .004) return c;
    var s = d ? d / (1 - Math.abs(2 * l - 1)) : 0, C = (1 - Math.abs(2 * want - 1)) * Math.min(s, .85), m = want - C / 2;
    return [r, g, b].map(function (v) { return Math.round((m + (d ? (v - min) / d : 0) * C) * 255); });
  }
  function css(c, a) { return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + (a == null ? 1 : a) + ')'; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  /** A soft round spot, drawn once and then stamped: far cheaper than a shadow on every particle. */
  function spot(c) {
    var s = document.createElement('canvas'); s.width = s.height = 32;
    var g = s.getContext('2d'), f = g.createRadialGradient(16, 16, 0, 16, 16, 16);
    f.addColorStop(0, css(c, .9)); f.addColorStop(.35, css(c, .32)); f.addColorStop(1, css(c, 0));
    g.fillStyle = f; g.fillRect(0, 0, 32, 32);
    return s;
  }

  // small signs in a unit box, for the "rune" look
  var RUNES = [
    [[[0, -1], [0, 1]], [[0, -1], [.7, -.4], [0, .1]]], [[[-.5, 1], [-.5, -1], [.5, 1], [.5, -1]]], [[[0, -1], [0, 1]], [[-.6, -.5], [0, 0], [.6, -.5]]],
    [[[-.5, -1], [.5, 0], [-.5, 1]]], [[[0, -1], [.6, 0], [0, 1], [-.6, 0], [0, -1]]], [[[-.6, -1], [.6, 1]], [[.6, -1], [-.6, 1]]],
    [[[0, 1], [0, -1]], [[0, -1], [.6, -.5]], [[0, -.3], [.6, .2]]], [[[-.5, 1], [-.5, -1], [.5, -.3], [.5, 1]]]
  ];

  function start(parent, o) {
    var look = LOOKS.indexOf(o.look) < 0 ? 'plain' : o.look, light = !!o.light;
    var full = o.motion !== 'calm' && o.motion !== 'off', off = o.motion === 'off';
    var W = innerWidth, H = innerHeight, D = Math.min(o.dpr || window.devicePixelRatio || 1, 2);
    var cv = document.createElement('canvas'), g = cv.getContext('2d');
    cv.width = Math.round(W * D); cv.height = Math.round(H * D);
    cv.style.cssText = 'position:fixed;left:0;top:0;width:' + W + 'px;height:' + H + 'px;pointer-events:none';
    parent.appendChild(cv);

    var base = fit(rgb(o.color), light), second = o.color2 ? fit(rgb(o.color2), light) : mix(base, base[0] >= base[2] ? [232, 64, 128] : [64, 220, 232], .62);
    var white = [255, 252, 240], hot = light ? mix(base, [255, 120, 0], .45) : mix(base, white, .72);
    var col = light ? mix(base, [0, 0, 0], .12) : base;
    var dots = {};
    function dot(name, c) { return dots[name] || (dots[name] = spot(c)); }

    var P = [], S = [], bits = [], marks = [], raf = 0, last = 0, moved = 0, fin = null, gone = false, owed = 0, seed = 1, seedAt = 0, old = null;

    // ── the line ──

    /** Each point leans on its neighbors, evenly on both sides, so the line loses the tremble but never lags behind the pointer. */
    function smoothFrom(from) {
      for (var i = Math.max(0, from); i < P.length; i++) {
        var k = Math.min(4, i, P.length - 1 - i), sx = 0, sy = 0, sw = 0, tot = 0;
        for (var j = -k; j <= k; j++) { var q = P[i + j], w = k + 1 - Math.abs(j); sx += q.x * w; sy += q.y * w; sw += q.w * w; tot += w; }
        S[i] = { x: sx / tot, y: sy / tot, w: sw / tot, t: P[i].t, d: P[i].d };
      }
    }
    function move(x, y) {
      if (gone || fin) return;
      var now = performance.now(), p = P[P.length - 1];
      if (!p) { P.push({ x: x, y: y, t: now, d: 0, w: 1 }); smoothFrom(0); moved = now; return; }
      var dx = x - p.x, dy = y - p.y, len = Math.sqrt(dx * dx + dy * dy);
      if (len < 3) return;
      var v = len / Math.max(4, now - moved), w = p.w + (1.3 - .7 * clamp(v / 3) - p.w) * .3; // quick = thin
      // a fast hand leaves gaps: fill them, or the smoothing has nothing to work with
      for (var n = Math.min(40, Math.ceil(len / 9)), i = 1; i <= n; i++)
        P.push({ x: p.x + dx * i / n, y: p.y + dy * i / n, t: moved + (now - moved) * i / n, d: p.d + len * i / n, w: p.w + (w - p.w) * i / n });
      if (P.length > 1600) { P.splice(0, 400); S.splice(0, 400); }
      smoothFrom(P.length - n - 5);
      moved = now;
      if (full) shed(x, y, dx / len, dy / len, len);
      wake();
    }

    /** A filled ribbon along the line: size(point, 0-1 along it) is its half-width there. */
    function ribbon(from, size, pts) {
      var s = pts || S, n = s.length, L = [], R = [], i;
      if (n - from < 2) return false;
      for (i = from; i < n; i++) {
        var a = s[Math.max(0, i - 1)], b = s[Math.min(n - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.sqrt(dx * dx + dy * dy) || 1;
        var h = size(s[i], (i - from) / (n - 1 - from), dx / l, dy / l);
        L.push([s[i].x - dy / l * h, s[i].y + dx / l * h]); R.push([s[i].x + dy / l * h, s[i].y - dx / l * h]);
      }
      R.reverse();
      g.beginPath(); g.moveTo(L[0][0], L[0][1]);
      [L, R].forEach(function (e) {
        for (var i = 1; i < e.length - 1; i++) g.quadraticCurveTo(e[i][0], e[i][1], (e[i][0] + e[i + 1][0]) / 2, (e[i][1] + e[i + 1][1]) / 2);
        g.lineTo(e[e.length - 1][0], e[e.length - 1][1]);
      });
      g.closePath();
      return true;
    }
    function fill(c, a, from, size, pts) { if (a > .004 && ribbon(from, size, pts)) { g.fillStyle = Array.isArray(c) ? css(c) : c; g.globalAlpha = a; g.fill(); g.globalAlpha = 1; } }
    function taper(p) { return clamp(.25 + p.d / 90); }
    /** The usual body: a quiet edge that keeps it visible on any page, a glow, the line itself. */
    function body(c, half, k, glow) {
      var sz = function (m, add) { return function (p) { return (half * p.w * m + (add || 0)) * taper(p); }; };
      g.globalCompositeOperation = 'source-over';
      fill(light ? [255, 255, 255] : [0, 0, 0], .26 * k, 0, sz(1, 1.6));
      if (glow && !light) { fill(c, .09 * k * glow, 0, sz(4.6)); fill(c, .16 * k * glow, 0, sz(2.5)); }
      else if (glow) fill(c, .1 * k * glow, 0, sz(2.8));
      fill(c, .95 * k, 0, sz(1));
    }
    /** Index of the first point younger than ms. */
    function young(now, ms) { var i = S.length - 1; while (i > 0 && now - S[i].t < ms) i--; return i; }

    // ── particles ──

    function bit(b) { if (bits.length < CAP) { b.age = 0; bits.push(b); } }
    function spark(x, y, vx, vy, big) { bit({ k: 'spark', x: x, y: y, vx: vx, vy: vy, g: 520, drag: 1.6, life: rnd(.35, .85), s: rnd(.8, big ? 2.1 : 1.5) }); }
    function star(x, y, sp) { var a = rnd(0, TAU); bit({ k: 'star', x: x + rnd(-7, 7), y: y + rnd(-7, 7), vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: -14, drag: 1.4, life: rnd(.6, 1.3), s: rnd(2.2, 6.5), c2: Math.random() < .5, tw: rnd(0, TAU) }); }
    /** What falls off the line as it moves: by distance, so a slow and a quick hand shed alike. */
    function shed(x, y, ux, uy, len) {
      owed += len;
      var every = { ember: 7, comet: 11, bolt: 20, tracer: 30, ink: 30, rune: 58 }[look];
      if (!every) return;
      for (var n = 0; owed >= every && n < 24; n++) {
        owed -= every;
        var f = len ? clamp(owed / len) : 0, px = x - ux * len * f, py = y - uy * len * f, side = Math.random() < .5 ? 1 : -1, v = rnd(20, 130);
        if (look === 'ember') spark(px, py, -ux * rnd(0, 90) - uy * side * v, -uy * rnd(0, 90) + ux * side * v - 60, true);
        else if (look === 'comet') star(px, py, rnd(6, 34));
        else if (look === 'bolt') spark(px, py, -uy * side * v * 1.6, ux * side * v * 1.6 - 40);
        else if (look === 'tracer') {
          bit({ k: 'smoke', x: px, y: py, vx: rnd(-8, 8), vy: rnd(-22, -8), g: 0, drag: .6, life: rnd(.6, 1.1), s: rnd(5, 9) });
          if (n % 2 === 0) bit({ k: 'case', x: px, y: py, vx: -uy * 110 + rnd(-30, 30), vy: ux * 40 - rnd(120, 210), g: 760, drag: .4, life: .8, s: 1, r: rnd(0, TAU), vr: rnd(-16, 16) });
        } else if (look === 'ink') {
          var far = rnd(5, 17);
          marks.push({ k: 'blot', x: px - uy * side * far, y: py + ux * side * far, s: rnd(.7, 2.8), t: performance.now() });
        } else if (look === 'rune') {
          marks.push({ k: 'rune', x: px - uy * side * 19, y: py + ux * side * 19, s: rnd(5, 7.5), t: performance.now(), r: RUNES[Math.random() * RUNES.length | 0], a: rnd(-.25, .25) });
          star(px, py, 14);
        }
      }
    }
    function drawBits(dt) {
      for (var i = bits.length - 1; i >= 0; i--) {
        var b = bits[i];
        b.age += dt;
        if (b.age >= b.life) { bits[i] = bits[bits.length - 1]; bits.pop(); continue; }
        var k = 1 - b.age / b.life, dr = Math.exp(-b.drag * dt);
        if (b.to) { var pull = 1 - Math.exp(-7 * dt); b.vx += (b.to.x - b.x) * pull * 9; b.vy += (b.to.y - b.y) * pull * 9; }
        b.vx *= dr; b.vy = b.vy * dr + b.g * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        g.globalCompositeOperation = light || b.k === 'smoke' || b.k === 'case' ? 'source-over' : 'lighter';
        if (b.k === 'spark') {
          var c = k > .55 ? hot : col, r = b.s * 5;
          if (!light) { g.globalAlpha = k * .55; g.drawImage(dot('c', col), b.x - r, b.y - r, r * 2, r * 2); }
          g.globalAlpha = Math.min(1, k * 1.6); g.strokeStyle = css(c); g.lineWidth = b.s; g.lineCap = 'round';
          g.beginPath(); g.moveTo(b.x, b.y); g.lineTo(b.x - b.vx * .028, b.y - b.vy * .028); g.stroke();
        } else if (b.k === 'star') {
          var tw = .55 + .45 * Math.sin(b.tw + b.age * 13), s = b.s * tw * Math.min(1, k * 2.2), q = s * .16, c2 = b.c2 ? second : light ? col : hot;
          if (!light) { g.globalAlpha = k * .5; g.drawImage(b.c2 ? dot('2', second) : dot('c', col), b.x - s * 1.8, b.y - s * 1.8, s * 3.6, s * 3.6); }
          g.globalAlpha = Math.min(1, k * 1.8); g.fillStyle = css(c2);
          g.beginPath(); g.moveTo(b.x, b.y - s); g.lineTo(b.x + q, b.y - q); g.lineTo(b.x + s, b.y); g.lineTo(b.x + q, b.y + q);
          g.lineTo(b.x, b.y + s); g.lineTo(b.x - q, b.y + q); g.lineTo(b.x - s, b.y); g.lineTo(b.x - q, b.y - q); g.fill();
        } else if (b.k === 'smoke') {
          var z = b.s * (1 + (1 - k) * 1.8);
          g.globalAlpha = k * .2; g.drawImage(dot('s', light ? [70, 74, 70] : [190, 196, 186]), b.x - z, b.y - z, z * 2, z * 2);
        } else if (b.k === 'case') {
          g.save(); g.translate(b.x, b.y); g.rotate(b.r + b.vr * b.age); g.globalAlpha = Math.min(1, k * 2.5);
          g.fillStyle = light ? '#9a6f22' : '#d9ab4e'; g.fillRect(-4, -1.6, 6.5, 3.2); g.fillStyle = light ? '#6d4c14' : '#8f6a26'; g.fillRect(2.5, -1.9, 1.5, 3.8); g.restore();
        } else if (b.k === 'wisp') {
          var u = b.s * (1 + (1 - k) * 2.2);
          g.globalAlpha = k * .3; g.drawImage(dot('c', col), b.x - u, b.y - u, u * 2, u * 2);
        }
      }
      g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    }
    function drawMarks(now, k) {
      marks.forEach(function (m) {
        var a = clamp((now - m.t) / 220), pop = a * (2.1 - 1.1 * a);
        if (m.k === 'blot') { g.globalAlpha = .9 * k; g.fillStyle = css(ink()); g.beginPath(); g.arc(m.x, m.y, m.s * pop, 0, TAU); g.fill(); }
        else {
          var up = (now - m.t) / 1000 * 5, z = m.s * pop;
          g.save(); g.translate(m.x, m.y - Math.min(12, up)); g.rotate(m.a); g.lineCap = g.lineJoin = 'round'; g.beginPath();
          m.r.forEach(function (l) { l.forEach(function (p, i) { g[i ? 'lineTo' : 'moveTo'](p[0] * z, p[1] * z); }); });
          g.strokeStyle = light ? 'rgba(255,255,255,.6)' : 'rgba(0,0,0,.35)'; g.lineWidth = 4; g.globalAlpha = a * k; g.stroke();
          g.strokeStyle = css(a < 1 || (fin && fin.ok) ? hot : light ? col : mix(col, white, .2)); g.lineWidth = 1.6; g.stroke(); g.restore();
        }
      });
      g.globalAlpha = 1;
    }
    function ink() { return light ? mix(base, [20, 12, 10], .55) : mix(base, white, .12); }

    // ── the looks ── k: 1 while you draw, then down to 0 over the finish

    var DRAW = {
      plain: function (now, k) { body(col, 2.5, k, .5); },
      ember: function (now, k) {
        body(col, 2.3, k, 1);
        if (!full) return;
        var i = young(now, 420), heat = function (m) { return function (p, f) { return 2.3 * p.w * m * (.2 + .8 * f) * taper(p); }; };
        if (fin && fin.ok) { fill(hot, k * k, 0, function (p) { return 1.7 * p.w * taper(p); }); return; }
        g.globalCompositeOperation = light ? 'source-over' : 'lighter';
        fill(hot, .3 * k, i, heat(2.6)); g.globalCompositeOperation = 'source-over'; fill(hot, k, i, heat(.95));
        tip(k, 15);
      },
      comet: function (now, k) {
        var n = S.length, z = S[n - 1];
        // two colors that flow along the line: a few overlapping pieces are enough, the eye doesn't see the joints
        body(second, 1.5, k * .75, .8);
        var tail = Math.max(0, n - 70), wide = function (m) { return function (p, f) { return (.6 + 4.6 * f * f) * m * taper(p) * (fin ? Math.max(.25, k) : 1); }; };
        var gr = g.createLinearGradient(S[tail].x, S[tail].y, z.x + .1, z.y);
        gr.addColorStop(0, css(second, .5)); gr.addColorStop(.6, css(col)); gr.addColorStop(1, css(light ? col : hot));
        if (!light) { g.globalCompositeOperation = 'lighter'; fill(col, .16 * k, tail, wide(2.6)); g.globalCompositeOperation = 'source-over'; }
        fill(gr, k, tail, wide(1));
        if (full) tip(k, 20);
      },
      bolt: function (now, k) {
        if (full && now - seedAt > 55) { seed = Math.random() * 1e4 | 0; seedAt = now; }
        var amp = 6 + (fin && fin.ok ? (1 - k) * 14 : 0);
        body(col, 1.1, k * .35, 1.6);
        for (var s = 0; s < 2; s++) {
          var z = [], r = seed + s * 91, next = 0;
          for (var i = 0; i < S.length; i++) {
            var p = S[i];
            if (i && i < S.length - 1 && p.d < next) continue;
            r = (r * 16807 + 11) % 2147483647; next = p.d + 9 + r % 12;
            var q = S[Math.min(S.length - 1, i + 1)], b = S[Math.max(0, i - 1)], dx = q.x - b.x, dy = q.y - b.y, l = Math.sqrt(dx * dx + dy * dy) || 1;
            var off1 = i && i < S.length - 1 ? ((r >> 4) % 200 / 100 - 1) * amp : 0;
            z.push([p.x - dy / l * off1, p.y + dx / l * off1, -dy / l * off1, dx / l * off1, r >> 6]);
          }
          g.beginPath();
          z.forEach(function (p, i) { g[i ? 'lineTo' : 'moveTo'](p[0], p[1]); });
          if (!s) z.forEach(function (p) { if (p[4] % 6 === 0) { g.moveTo(p[0], p[1]); g.lineTo(p[0] + p[2] * 1.9 + 4, p[1] + p[3] * 1.9 - 3); g.lineTo(p[0] + p[2] * 3.4, p[1] + p[3] * 3.4 + 4); } });
          g.lineJoin = 'miter'; g.lineCap = 'round';
          if (!s) { g.strokeStyle = light ? 'rgba(255,255,255,.7)' : 'rgba(0,0,0,.35)'; g.lineWidth = 5; g.globalAlpha = k; g.stroke(); g.strokeStyle = css(col); g.lineWidth = light ? 4 : 6; g.globalAlpha = (light ? .3 : .34) * k; g.stroke(); }
          g.strokeStyle = css(s ? col : light ? mix(col, [0, 0, 0], .15) : hot); g.lineWidth = s ? 1.1 : 2; g.globalAlpha = k * (s ? .8 : 1); g.stroke();
        }
        g.globalAlpha = 1;
        if (full) tip(k, 17);
      },
      tracer: function (now, k) {
        var n = S.length, z = S[n - 1];
        body(col, 1.25, k * .9, .8);
        // a tick across the line every 44 px, like the marks on a scope
        g.beginPath();
        for (var i = 2, next = 44; i < n - 1; i++) if (S[i].d >= next) {
          var a = S[i - 1], b = S[i + 1], l = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y)) || 1, h = Math.round(next / 44) % 4 ? 3.5 : 7, ux = -(b.y - a.y) / l * h, uy = (b.x - a.x) / l * h;
          g.moveTo(S[i].x - ux, S[i].y - uy); g.lineTo(S[i].x + ux, S[i].y + uy); next += 44;
        }
        g.strokeStyle = css(col); g.lineWidth = 1.4; g.globalAlpha = .85 * k; g.stroke();
        if (full && !fin) { var y = young(now, 160); fill(hot, 1, y, function (p, f) { return .4 + 2 * f; }); }
        if (!fin) { // the sight at the pointer
          g.globalAlpha = 1; g.lineWidth = 1.6; g.beginPath(); g.arc(z.x, z.y, 10, 0, TAU);
          [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (v) { g.moveTo(z.x + v[0] * 7, z.y + v[1] * 7); g.lineTo(z.x + v[0] * 15, z.y + v[1] * 15); });
          g.strokeStyle = light ? 'rgba(255,255,255,.7)' : 'rgba(0,0,0,.4)'; g.lineWidth = 4; g.stroke(); g.strokeStyle = css(col); g.lineWidth = 1.6; g.stroke();
        } else if (fin.ok && full) { // corners close in around what you drew
          var B = fin.box, e = 1 - Math.pow(1 - clamp(fin.f * 2.6), 3), pad = 12 + (1 - e) * 44, blink = fin.f > .4 && (fin.f * 14 | 0) % 2 ? .35 : 1, c = 16;
          g.beginPath();
          [[B.x0 - pad, B.y0 - pad, 1, 1], [B.x1 + pad, B.y0 - pad, -1, 1], [B.x1 + pad, B.y1 + pad, -1, -1], [B.x0 - pad, B.y1 + pad, 1, -1]].forEach(function (q) { g.moveTo(q[0] + q[2] * c, q[1]); g.lineTo(q[0], q[1]); g.lineTo(q[0], q[1] + q[3] * c); });
          g.lineCap = 'butt'; g.lineJoin = 'miter'; g.globalAlpha = Math.min(1, k * 2.4) * e * blink; g.lineWidth = 2.4; g.stroke();
        }
        g.globalAlpha = 1;
      },
      ink: function (now, k) {
        var grow = fin ? 1 + (1 - k) * .5 : 1, nib = function (m, add) { // a broad nib held at 40 degrees: thick one way, thin the other
          return function (p, f, ux, uy) { return ((1.1 + 4.4 * Math.abs(ux * .64 + uy * .77)) * (.55 + p.w * .45) * m * grow + (add || 0)) * taper(p); };
        };
        fill(light ? [255, 255, 255] : [0, 0, 0], .22 * k, 0, nib(1, 1.5));
        if (fin) fill(ink(), .2 * k, 0, nib(1.9));
        fill(ink(), k * .95, 0, nib(1));
        if (full && !fin) { var i = young(now, 260); fill(mix(ink(), light ? base : white, .45), .55, i, nib(.42)); } // still wet
      },
      rune: function (now, k) {
        body(col, 1.5, k * (fin && fin.ok && fin.ideal && full ? .4 : 1), 1.2);
        if (full && !fin) { var i = young(now, 300); fill(hot, 1, i, function (p, f) { return 1.7 * f; }); tip(1, 16); }
        if (!fin || !fin.ok || !full) return;
        var e = 1 - Math.pow(1 - clamp(fin.f * 2.2), 3), path = fin.ideal; // the shape you meant draws itself, evenly
        if (path) {
          var m = Math.max(2, Math.ceil(path.length * e));
          g.beginPath(); for (var j = 0; j < m; j++) g[j ? 'lineTo' : 'moveTo'](path[j][0], path[j][1]);
        } else { g.beginPath(); S.forEach(function (p, j) { g[j ? 'lineTo' : 'moveTo'](p.x, p.y); }); }
        g.lineJoin = g.lineCap = 'round'; g.strokeStyle = css(col); g.globalAlpha = .28 * k; g.lineWidth = 13; g.stroke(); g.strokeStyle = css(hot); g.globalAlpha = Math.min(1, k * 1.6); g.lineWidth = 2.8; g.stroke();
        var r = fin.r * (1.12 + e * .16); g.strokeStyle = css(col); g.lineWidth = 1.4; g.globalAlpha = k * .8;
        g.setLineDash([3, 9, 16, 9]); g.lineDashOffset = -fin.f * 90; g.beginPath(); g.arc(fin.cx, fin.cy, r, 0, TAU); g.stroke(); g.setLineDash([]); g.globalAlpha = 1;
      }
    };
    /** The bright head at the pointer. */
    function tip(k, r) {
      if (fin) return;
      var z = S[S.length - 1];
      if (!light) { g.globalCompositeOperation = 'lighter'; g.globalAlpha = .8 * k; g.drawImage(dot('h', hot), z.x - r, z.y - r, r * 2, r * 2); g.globalCompositeOperation = 'source-over'; }
      g.globalAlpha = k; g.fillStyle = css(hot); g.beginPath(); g.arc(z.x, z.y, 3, 0, TAU); g.fill(); g.globalAlpha = 1;
    }

    // ── the loop ──

    function wake() { if (!raf && !gone) { last = performance.now(); raf = requestAnimationFrame(frame); } }
    function frame() {
      raf = 0;
      if (gone) return;
      var now = performance.now(), dt = Math.min(.05, (now - last) / 1000), k = 1;
      last = now;
      if (fin) { fin.f = clamp((now - fin.t) / fin.ms); k = 1 - fin.f; k = fin.ok ? Math.min(1, k * 1.25) : k * k; }
      g.setTransform(D, 0, 0, D, 0, 0);
      if (old) g.clearRect(old[0], old[1], old[2], old[3]); // only what the last frame touched
      if (S.length > 1) { drawMarks(now, k); DRAW[look](now, k); }
      drawBits(dt);
      old = touched();
      if (fin && fin.f >= 1 && !bits.length) { stop(); return; }
      if (fin || bits.length || now - moved < 600 || (look === 'bolt' && full)) raf = requestAnimationFrame(frame);
    }
    function touched() {
      var b = box(), x0 = b.x0, y0 = b.y0, x1 = b.x1, y1 = b.y1, pad = 70;
      bits.forEach(function (q) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); y0 = Math.min(y0, q.y); y1 = Math.max(y1, q.y); });
      if (fin && look === 'rune') pad += fin.r;
      x0 = Math.max(0, Math.floor(x0 - pad)); y0 = Math.max(0, Math.floor(y0 - pad));
      return [x0, y0, Math.min(W, Math.ceil(x1 + pad)) - x0, Math.min(H, Math.ceil(y1 + pad)) - y0];
    }
    function box() {
      var b = { x0: 1e9, y0: 1e9, x1: -1e9, y1: -1e9 };
      S.forEach(function (p) { b.x0 = Math.min(b.x0, p.x); b.x1 = Math.max(b.x1, p.x); b.y0 = Math.min(b.y0, p.y); b.y1 = Math.max(b.y1, p.y); });
      return b;
    }
    /** The even version of a drawn shape, as points, or null when it has none. */
    function ideal(name, b) {
      var w = b.x1 - b.x0, h = b.y1 - b.y0, cx = b.x0 + w / 2, cy = b.y0 + h / 2, c = null, out = [], i, j;
      if (name === 'circle' || name === 'circleBack') {
        var r = (w + h) / 4, a = Math.atan2(S[0].y - cy, S[0].x - cx);
        for (i = 0; i <= 60; i++) out.push([cx + Math.cos(a + (name === 'circle' ? 1 : -1) * i / 60 * TAU) * r, cy + Math.sin(a + (name === 'circle' ? 1 : -1) * i / 60 * TAU) * r]);
        return out;
      }
      if (name === 'square') c = [[b.x0, b.y0], [b.x1, b.y0], [b.x1, b.y1], [b.x0, b.y1], [b.x0, b.y0]];
      if (name === 'z') c = [[b.x0, b.y0], [b.x1, b.y0], [b.x0, b.y1], [b.x1, b.y1]];
      if (!c) return null;
      for (i = 1; i < c.length; i++) for (j = 0; j < 16; j++) out.push([c[i - 1][0] + (c[i][0] - c[i - 1][0]) * j / 16, c[i - 1][1] + (c[i][1] - c[i - 1][1]) * j / 16]);
      out.push(c[c.length - 1]);
      return out;
    }

    function end(ok, shape) {
      if (gone || fin) return;
      if (off || S.length < 2) { stop(); return; }
      var b = box(), cx = (b.x0 + b.x1) / 2, cy = (b.y0 + b.y1) / 2;
      fin = { t: performance.now(), f: 0, ok: !!ok, ms: !full ? 220 : ok ? 620 : 260, box: b, cx: cx, cy: cy, r: Math.max(b.x1 - b.x0, b.y1 - b.y0) / 2, ideal: ideal(shape, b) };
      if (full && ok) {
        var many = { ember: 90, comet: 60, bolt: 46, tracer: 14, ink: 34, rune: 40 }[look] || 0;
        for (var i = 0; i < many; i++) {
          var p = S[Math.random() * S.length | 0], a = rnd(0, TAU), v = rnd(40, 260);
          if (look === 'ember') spark(p.x, p.y, Math.cos(a) * v, Math.sin(a) * v - 90, true);
          else if (look === 'bolt') spark(p.x, p.y, Math.cos(a) * v * 1.5, Math.sin(a) * v * 1.5);
          else if (look === 'comet') { star(p.x, p.y, 60); var q = bits[bits.length - 1]; q.to = { x: cx, y: cy }; q.drag = 5; q.g = 0; q.life = rnd(.5, .95); }
          else if (look === 'tracer') bit({ k: 'smoke', x: p.x, y: p.y, vx: rnd(-14, 14), vy: rnd(-40, -10), g: 0, drag: .6, life: rnd(.5, .9), s: rnd(7, 13) });
          else if (look === 'ink') bit({ k: 'wisp', x: p.x, y: p.y, vx: rnd(-16, 16), vy: rnd(-46, -12), g: -20, drag: .8, life: rnd(.5, 1), s: rnd(4, 9) });
          else if (look === 'rune') star(p.x, p.y, 50);
        }
      }
      wake();
    }
    function stop() { gone = true; if (raf) cancelAnimationFrame(raf); raf = 0; cv.remove(); bits = []; marks = []; if (o.gone) { var f = o.gone; o.gone = null; f(); } }

    return { move: move, end: end, stop: stop, state: function () { return { gone: gone, running: !!raf, bits: bits.length, points: P.length, line: S }; } };
  }

  return { looks: LOOKS, start: start };
})();
/*EXPORT*/if (typeof module !== 'undefined' && module.exports) module.exports = SidearmTrail;
