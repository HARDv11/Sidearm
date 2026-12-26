/* 1.0, a secret: the 500 kg bomb. A beacon lands where the pointer is, a plane's shadow crosses the page, the bomb sticks
   in it, and the page flies apart and comes back together. The page itself is never touched: what breaks is a picture of it
   on a canvas above, which lets every click through. The shell runs this in a world of its own (MainForm.Strike.cs), so
   the page's scripts can't get at the picture. Everything is drawn from the time alone: draw(t) gives the same frame every time.
   All of it is drawn here; nothing comes from any game. */
var sidearmStrikeTimes = { // seconds; src/Sounds.Strike.cs has the same ones (tests/strike.test.js compares)
  full: { land: 0.55, jet: 1.55, drop: 2.35, stick: 2.62, boom: 3.4, mend: 5.7, end: 7.5 },
  calm: { land: 0.3, jet: 9, drop: 1.3, stick: 2.1, boom: 2.5, mend: 3.4, end: 4.8 },
  off: { land: 0, jet: 9, drop: 0, stick: 0, boom: 9, mend: 9, end: 2.4 }
};

/** o: { x, y (where), motion: full|calm|off, image (a JPEG in base64, or anything drawImage takes), label, unit (seconds), ground: rock|crust|bands, onEnd }.
    Returns { stop(), draw(t), host }. Only one at a time. */
function sidearmStrike(o) {
  'use strict';
  var T = sidearmStrikeTimes[o.motion] || sidearmStrikeTimes.full, full = o.motion !== 'calm' && o.motion !== 'off', still = o.motion === 'off';
  var W = innerWidth, H = innerHeight, S = Math.max(0.62, Math.min(1.25, Math.min(W / 900, H / 640)));
  var DPR = Math.min(window.devicePixelRatio || 1, 1.5, Math.sqrt(2.1e6 / (W * H))); // about 2 million points at most, also on a 4K screen
  var X = Math.max(W * 0.14, Math.min(W * 0.86, o.x == null || o.x < 0 ? W / 2 : o.x));
  var Y = Math.max(Math.min(H * 0.5, 250), Math.min(H * 0.84, o.y == null || o.y < 0 ? H * 0.68 : o.y));
  var L = Math.min(300 * S, Y * 1.02), TILT = X > W / 2 ? 0.13 : -0.13;

  var host = document.createElement('sidearm-strike'), cv = document.createElement('canvas'), g = cv.getContext('2d');
  host.setAttribute('aria-hidden', 'true');
  host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483646;pointer-events:none;overflow:hidden;contain:strict';
  cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
  cv.style.cssText = 'display:block;width:' + W + 'px;height:' + H + 'px';
  (host.attachShadow ? host.attachShadow({ mode: 'closed' }) : host).appendChild(cv);
  (document.body || document.documentElement).appendChild(host);

  // ── small helpers ──
  var seed = 500;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  function rr(a, b) { return a + (b - a) * rnd(); }
  function cl(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function step(a, b, t) { return cl((t - a) / (b - a)); }
  function smooth(v) { return v * v * (3 - 2 * v); }
  function out(v) { return 1 - Math.pow(1 - v, 3); }
  function sheet(w, h, draw, k) { // a picture drawn once
    var c = document.createElement('canvas'); k = k || DPR; c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    var x = c.getContext('2d'); x.scale(k, k); draw(x); return c;
  }
  function poly(x, pts) { x.beginPath(); pts.forEach(function (p, i) { if (i) x.lineTo(p[0], p[1]); else x.moveTo(p[0], p[1]); }); x.closePath(); }

  // ── noise, for the smoke and for the ground ──
  var LAT = new Float32Array(65536), li0 = seed; seed = 1234; for (var n0 = 0; n0 < 65536; n0++) LAT[n0] = rnd(); seed = li0;
  function noise(x, y) {
    var i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = (j & 255) << 8, b = (j + 1 & 255) << 8, k = i & 255, m = i + 1 & 255; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
    return (LAT[a + k] * (1 - u) + LAT[a + m] * u) * (1 - v) + (LAT[b + k] * (1 - u) + LAT[b + m] * u) * v;
  }
  function fbm(x, y, n) { var s = 0, a = 0.5, t = 0; for (; n--; a *= 0.5, x = x * 2.03 + 17.3, y = y * 2.03 + 9.1) { s += a * noise(x, y); t += a; } return s / t; }
  function ramp(stops, k) { // colors by heat or light: [[at, r, g, b], …]
    for (var i = 1; i < stops.length - 1 && k > stops[i][0]; i++); var p = stops[i - 1], q = stops[i], m = cl((k - p[0]) / (q[0] - p[0]));
    return [p[1] + (q[1] - p[1]) * m, p[2] + (q[2] - p[2]) * m, p[3] + (q[3] - p[3]) * m];
  }

  // ── smoke, fire and dust, drawn like a picture and not like a photo: round puffs in a few flat colors. A whole group is
  // painted color by color, so its puffs grow together into one body, with the hottest color deepest inside. Every color has
  // an outline of its own: the same one, only smaller, would look like a flower ──
  var HEAT = [[0, 38, 20, 14], [0.22, 116, 30, 10], [0.42, 222, 84, 16], [0.62, 255, 156, 40], [0.82, 255, 220, 120], [1, 255, 247, 214]];
  var PUFFS = [0, 1, 2, 3, 4].map(function (v) { // a round middle with smaller rounds along its edge, about 1 wide each way
    var p = new Path2D(), n = 5 + v % 2; p.arc(0, 0, 0.8, 0, 7);
    for (var i = 0; i < n; i++) { var a = (i + rr(-0.42, 0.42)) / n * 6.283, q = rr(0.3, 0.62), d = rr(0.95, 1.06) - q; p.moveTo(Math.cos(a) * d + q, Math.sin(a) * d); p.arc(Math.cos(a) * d, Math.sin(a) * d, q, 0, 7); }
    return p;
  });
  // [color, size at a heat, how far towards the light]
  function cold(k) { return function () { return k; }; }
  function hot(k, w, b) { return function (h) { return k * smooth(cl(h * w - b)); }; }
  var SMOKE = [['#3a2920', cold(1), 0], ['#614733', cold(0.85), 0.1], ['#8f6c4b', cold(0.56), 0.27]];
  var FIRE = SMOKE.concat([['#e87413', hot(1, 2.6, 0), 0], ['#ffaa1c', hot(0.88, 2, 0.06), 0], ['#ffd23c', hot(0.73, 1.7, 0.14), 0], ['#ffee96', hot(0.52, 1.6, 0.3), 0], ['#fffdf0', hot(0.33, 1.6, 0.46), 0]]);
  var DUST = [['#9a7440', cold(1), 0], ['#c99c56', cold(0.85), 0.09], ['#eac683', cold(0.55), 0.26]];
  // every color of every puff once, side by side on one sheet: copying from it costs next to nothing, tracing the outlines anew does
  var PT = 144, sheetTones = still || !full ? DUST : FIRE.concat(DUST), stamps = sheet(PT * 5, PT * sheetTones.length, function (x) {
    sheetTones.forEach(function (c, j) { c[3] = j; x.fillStyle = c[0]; PUFFS.forEach(function (p, i) { x.save(); x.translate((i + 0.5) * PT, (j + 0.5) * PT); x.scale(PT / 2.16, PT / 2.16); x.fill(p); x.restore(); }); });
  }, 1);
  // the blast is painted on a smaller canvas and laid over in one go: a third of the points, and its edges get the softness of light
  var FW = 480 * S, FT = 560 * S, FB = 130 * S, FK = 0.62, fx = null, fg = null;
  function puffs(list, tones, small) { // list: [x, y, size, which, turn, heat]
    var g = small ? fg : cv.getContext('2d'), D = small ? FK * DPR : DPR, ox = small ? X - FW : 0, oy = small ? Y - FT : 0;
    tones.forEach(function (c, n) {
      list.forEach(function (p) {
        var h = p[5] || 0, z = p[2] * c[1](h); if (z < 0.6 || tones === FIRE && (n === 1 || n === 2) && h > 0.5) return; // no smoke is painted where fire will cover it
        var a = p[4] + n * 2.1, co = Math.cos(a) * z * D, si = Math.sin(a) * z * D;
        g.setTransform(co, si, -si, co, (p[0] - ox - p[2] * c[2] * 0.55) * D, (p[1] - oy - p[2] * c[2]) * D);
        g.drawImage(stamps, (p[3] + n) % 5 * PT, c[3] * PT, PT, PT, -1.08, -1.08, 2.16, 2.16);
      });
    });
    g.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  // light that adds itself to what it falls on
  var glow = full && sheet(128, 128, function (x) { var m = x.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, 1], [0.2, 0.72], [0.45, 0.3], [0.7, 0.09], [1, 0]].forEach(function (q) { m.addColorStop(q[0], 'rgba(255,168,48,' + q[1] + ')'); }); x.fillStyle = m; x.fillRect(0, 0, 128, 128); }, 1);
  function shine(x, y, rx, ry, k) { if (k < 0.004) return; g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = cl(k); g.drawImage(glow, x - rx, y - ry, rx * 2, ry * 2); g.restore(); }

  // ── the bomb, nose down at (0, 0) of its own sheet ──
  var BW = L * 0.31, PAD = 16;
  var bomb = sheet(BW * 1.5 + PAD * 2, L + PAD * 2, function (x) {
    x.translate(BW * 0.75 + PAD, L + PAD); x.lineJoin = 'round';
    var r = BW / 2, metal = function (a, b, c, w) { var m = x.createLinearGradient(-w, 0, w, 0); m.addColorStop(0, c); m.addColorStop(0.2, b); m.addColorStop(0.36, a); m.addColorStop(0.58, b); m.addColorStop(1, c); return m; };
    // the tail: a cone, four fins (two seen from the side, one towards you) and the ring that joins them
    x.fillStyle = metal('#7d8465', '#565d43', '#262b1e', r);
    poly(x, [[-r * 0.86, -L * 0.66], [r * 0.86, -L * 0.66], [r * 0.34, -L * 0.93], [-r * 0.34, -L * 0.93]]); x.fill();
    [-1, 1].forEach(function (s) {
      x.fillStyle = s < 0 ? '#6b7253' : '#343a28'; x.strokeStyle = '#1c2016'; x.lineWidth = 1.4;
      poly(x, [[s * r * 0.66, -L * 0.735], [s * r * 1.32, -L * 0.83], [s * r * 1.32, -L * 0.985], [s * r * 0.36, -L * 0.955]]); x.fill(); x.stroke();
    });
    x.fillStyle = metal('#8b9170', '#5d6448', '#2a2f20', r * 1.32); x.fillRect(-r * 1.32, -L * 0.985, r * 2.64, L * 0.075); x.strokeStyle = '#1c2016'; x.strokeRect(-r * 1.32, -L * 0.985, r * 2.64, L * 0.075);
    x.fillStyle = '#474d37'; poly(x, [[-r * 0.09, -L * 0.72], [r * 0.09, -L * 0.72], [r * 0.09, -L * 0.99], [-r * 0.09, -L * 0.99]]); x.fill(); x.stroke();
    // the body
    var body = function () { x.beginPath(); x.moveTo(0, 0); x.bezierCurveTo(r * 0.62, -L * 0.055, r, -L * 0.17, r, -L * 0.3); x.lineTo(r, -L * 0.56); x.bezierCurveTo(r, -L * 0.62, r * 0.94, -L * 0.65, r * 0.84, -L * 0.69); x.lineTo(-r * 0.84, -L * 0.69); x.bezierCurveTo(-r * 0.94, -L * 0.65, -r, -L * 0.62, -r, -L * 0.56); x.lineTo(-r, -L * 0.3); x.bezierCurveTo(-r, -L * 0.17, -r * 0.62, -L * 0.055, 0, 0); x.closePath(); };
    body(); x.fillStyle = metal('#9aa27d', '#666e4e', '#272c1d', r); x.fill();
    x.save(); x.clip();
    // paint: a yellow band, a thin one, the fuse, the seams, the letters, scratches
    var arc = function (y, h, c) { x.beginPath(); x.moveTo(-r, y); x.quadraticCurveTo(0, y + r * 0.2, r, y); x.lineTo(r, y + h); x.quadraticCurveTo(0, y + h + r * 0.2, -r, y + h); x.closePath(); x.fillStyle = c; x.fill(); };
    arc(-L * 0.292, L * 0.034, metal('#ffd964', '#dda62a', '#6d4a10', r)); arc(-L * 0.24, L * 0.009, metal('#ffd964', '#dda62a', '#6d4a10', r));
    arc(-L * 0.06, L * 0.08, metal('#b9b7ac', '#77766e', '#2c2c2a', r * 0.6));
    x.strokeStyle = 'rgba(18,21,13,.55)'; x.lineWidth = 1.3;
    [-0.345, -0.56, -0.625].forEach(function (y) { x.beginPath(); x.moveTo(-r, L * y); x.quadraticCurveTo(0, L * y + r * 0.2, r, L * y); x.stroke(); });
    x.fillStyle = 'rgba(16,18,12,.6)'; for (var i = 0; i < 7; i++) { var q = -1 + (i + 0.5) * 2 / 7; x.beginPath(); x.arc(Math.sin(q * 1.4) * r, -L * 0.592 + Math.cos(q * 1.5) * r * 0.1, 1.5, 0, 7); x.fill(); }
    x.fillStyle = 'rgba(244,238,214,.92)'; x.textAlign = 'center'; x.font = '800 ' + BW * 0.42 + 'px "Bahnschrift","Arial Narrow",Impact,sans-serif'; x.fillText('500', 0, -L * 0.435);
    x.font = '700 ' + BW * 0.24 + 'px "Bahnschrift","Arial Narrow",Impact,sans-serif'; x.fillText((o.label || '').replace(/[\d\s]/g, '') || 'KG', 0, -L * 0.37);
    x.strokeStyle = 'rgba(214,218,190,.4)'; x.lineWidth = 0.9; var keep = seed; seed = 9;
    for (i = 0; i < 16; i++) { var sx = rr(-r, r * 0.6), sy = -rr(L * 0.1, L * 0.66), sl = rr(4, 15); x.beginPath(); x.moveTo(sx, sy); x.lineTo(sx + rr(-3, 3), sy + sl); x.stroke(); }
    seed = keep;
    var sh = x.createLinearGradient(-r, 0, r, 0); sh.addColorStop(0, 'rgba(0,0,0,.3)'); sh.addColorStop(0.3, 'rgba(255,255,230,.1)'); sh.addColorStop(0.62, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.42)'); x.fillStyle = sh; x.fillRect(-r, -L, r * 2, L);
    x.restore(); body(); x.strokeStyle = '#1a1e14'; x.lineWidth = 1.6; x.stroke();
  });
  function putBomb(x, y, turn, alpha) { g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(turn); g.drawImage(bomb, -BW * 0.75 - PAD, -L - PAD, BW * 1.5 + PAD * 2, L + PAD * 2); g.restore(); }

  // ── the plane, only ever seen as a shadow ──
  var JS = Math.max(340, H * 0.62), jet = full && sheet(JS * 1.3, JS * 1.3, function (x) {
    x.translate(JS * 0.65, JS * 0.65); x.scale(JS / 100, JS / 100); x.filter = 'blur(' + 9 * DPR + 'px)'; x.fillStyle = '#0a0c0e';
    var half = [[0, -50], [3.500, -40], [5, -24], [10, -17], [11, -6], [44, 18], [44, 25], [12, 20], [10, 33], [23, 43], [23, 48], [5, 45], [3, 50]];
    poly(x, half.concat(half.slice(1).reverse().map(function (p) { return [-p[0], p[1]]; }))); x.fill();
  }, 1);

  // ── the pieces the page breaks into: rings and spokes around the place, wobbling so that no two are alike ──
  var img = null, paint = null, shards = [], cracks = [], moved = false, reach = Math.hypot(Math.max(X, W - X), Math.max(Y, H - Y)) + 40;
  (function () {
    if (!full) return;
    var SP = 15, R = [0, 46 * S, 105 * S, 185 * S, 290 * S, 430 * S, 620 * S, 880 * S, 1300 * S, 2000 * S].filter(function (r, i, a) { return i === 0 || a[i - 1] < reach; }), grid = [], i, j;
    if (R[R.length - 1] < reach) R.push(reach * 1.3);
    for (i = 0; i < R.length; i++) { grid.push([]); for (j = 0; j < SP; j++) { var a = (j + (i % 2) * 0.35 + rr(-0.26, 0.26)) / SP * 6.283, r = R[i] * (i === R.length - 1 ? 1.15 : rr(0.86, 1.14)); grid[i].push([X + Math.cos(a) * r, Y + Math.sin(a) * r]); } }
    for (i = 0; i < R.length - 1; i++) for (j = 0; j < SP; j++) {
      var n = (j + 1) % SP, quad = i === 0 ? [[X, Y], grid[1][j], grid[1][n]] : [grid[i][j], grid[i + 1][j], grid[i + 1][n], grid[i][n]];
      var split = i > 0 && rnd() < 0.72 ? (rnd() < 0.5 ? [[quad[0], quad[1], quad[2]], [quad[0], quad[2], quad[3]]] : [[quad[0], quad[1], quad[3]], [quad[1], quad[2], quad[3]]]) : [quad];
      split.forEach(function (p) {
        var cx = 0, cy = 0; p.forEach(function (q) { cx += q[0] / p.length; cy += q[1] / p.length; });
        if (p.every(function (q) { return q[0] < 0; }) || p.every(function (q) { return q[0] > W; }) || p.every(function (q) { return q[1] < 0; }) || p.every(function (q) { return q[1] > H; })) return;
        var dx = cx - X, dy = cy - Y, d = Math.hypot(dx, dy) || 1, near = Math.exp(-d / (330 * S));
        shards.push({ p: p, r: Math.max.apply(null, p.map(function (q) { return Math.hypot(q[0] - cx, q[1] - cy); })), x: cx, y: cy, d: d, dx: dx / d, dy: dy / d, far: (60 + 620 * near) * S * rr(0.75, 1.25), turn: rr(-1, 1) * (0.16 + 2.6 * near), grow: rr(0.02, 0.1) + near * rr(0.2, 0.7), gone: d < 200 * S, late: rr(0, 0.12) });
      });
    }
    shards.sort(function (a, b) { return b.d - a.d; }); // the ones that fly highest are drawn last
    for (j = 0; j < SP; j++) { var line = [[X, Y]];
      for (i = 1; i < Math.min(grid.length, j % 3 === 0 ? 6 : j % 3 === 1 ? 4 : 3); i++) { // jagged between the corners
        var from = line[line.length - 1], to = grid[i][j], len = Math.hypot(to[0] - from[0], to[1] - from[1]);
        for (var m = 1; m < 4; m++) line.push([from[0] + (to[0] - from[0]) * m / 4 + rr(-0.07, 0.07) * len, from[1] + (to[1] - from[1]) * m / 4 + rr(-0.07, 0.07) * len]);
        line.push(to);
      }
      cracks.push(line); if (j % 2 === 0) cracks.push([grid[1][j], grid[1][(j + 1) % SP]]); if (j % 4 === 1) cracks.push([grid[2][j], grid[2][(j + 1) % SP]]); }
  })();
  // what's under the page: dark volcanic ground with a shallow crater; and apart from it, because they cool, the glow and the burnt lines
  var RC = 150 * S, QC = 490 * S, QH = 370 * S, ground = null, live = null, burns = [];
  function burn(x, y, dir, len, w, twig) { // one line: [x, y, half its width] from the crater out, a hair at the tip
    var b = [], n = Math.max(6, Math.round(len / (17 * S))), fork = twig ? -1 : Math.round(n * rr(0.25, 0.6));
    for (var i = 0; i <= n; i++) {
      var q = i / n, h = dir + rr(-0.42, 0.42); b.push([x, y, i === n ? 0 : w * Math.min(1, (twig ? 0.8 : 0.12) + q * 4.5) * Math.pow(1 - q, 1.15) * rr(0.72, 1.2)]);
      if (i === fork && rnd() < 0.7) burn(x, y, dir + (rnd() < 0.5 ? -1 : 1) * rr(0.4, 0.75), len * rr(0.25, 0.45), b[i][2] * 0.75, true);
      x += Math.cos(h) * len / n; y += Math.sin(h) * len / n * 0.72;
    }
    burns.push(b);
  }
  function trace(x, m) { // all of them as one shape, m times as wide
    x.beginPath(); burns.forEach(function (b) {
      var side = b.map(function (p, i) { var f = b[Math.max(0, i - 1)], t = b[Math.min(b.length - 1, i + 1)], dx = t[0] - f[0], dy = t[1] - f[1], d = Math.hypot(dx, dy) || 1; return [-dy / d * p[2] * m, dx / d * p[2] * m]; });
      b.forEach(function (p, i) { if (i) x.lineTo(p[0] + side[i][0], p[1] + side[i][1]); else x.moveTo(p[0] + side[i][0], p[1] + side[i][1]); });
      for (var i = b.length - 1; i >= 0; i--) x.lineTo(b[i][0] - side[i][0], b[i][1] - side[i][1]);
      x.closePath();
    }); x.fill();
  }
  if (full) (function () {
    var i, j, k, x, y, a, q;
    function shade(x2, f, tones, dim) { // one flat facet: [x, y, height] three times
      var ux = f[1][0] - f[0][0], uy = f[1][1] - f[0][1], uz = f[1][2] - f[0][2], vx = f[2][0] - f[0][0], vy = f[2][1] - f[0][1], vz = f[2][2] - f[0][2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, n = (Math.hypot(nx, ny, nz) || 1) * (nz < 0 ? -1 : 1);
      var c = ramp(tones, Math.round(cl((-0.5 * nx - 0.62 * ny) / n * 0.95 + 0.42) * 6) / 6); x2.fillStyle = x2.strokeStyle = 'rgb(' + c.map(function (v) { return v * dim | 0; }) + ')'; poly(x2, f); x2.fill(); x2.stroke();
    }
    var ROCK = [[0, 30, 20, 25], [0.35, 56, 39, 39], [0.6, 88, 62, 52], [0.8, 128, 90, 66], [1, 176, 126, 84]];
    function rock(x2) { // facets in rings around the blast, thrown outwards
      var R = [0], n = 22, net, t; for (t = 0.24; R[R.length - 1] * RC < reach * 1.25; t = t < 1.2 ? t + 0.24 : t * 1.2) R.push(t);
      net = R.map(function (e, j) { var ring = []; for (var i = 0; i < n; i++) { var a = (i + (j & 1) * 0.5 + rr(-0.24, 0.24)) / n * 6.283, d = e * rr(0.93, 1.07), hi = d < 1.1 ? (d * d - 0.4) * 46 : 34 * Math.exp(-(d - 1.1) * 1.3); ring.push([X + Math.cos(a) * d * RC, Y + Math.sin(a) * d * RC * 0.68, (hi + rr(0, 13 + 9 * Math.min(3, d))) * S]); } return ring; });
      x2.fillStyle = '#38272a'; x2.fillRect(0, 0, W, H); x2.lineJoin = 'round'; x2.lineWidth = 0.8;
      for (var j = 0; j < net.length - 1; j++) for (var i = 0; i < n; i++) { var m = (i + 1) % n, A = net[j][i], B = net[j][m], C = net[j + 1][i], D = net[j + 1][m], dim = 0.62 + 0.38 * cl(R[j] / 1.3); (j & 1 ? [[A, B, D], [A, D, C]] : [[A, B, C], [B, D, C]]).forEach(function (f) { shade(x2, f, ROCK, dim); }); }
    }
    function crust(x2) { // slabs of cooled lava, still hot in the cracks near the blast
      x2.fillStyle = '#120c0d'; x2.fillRect(0, 0, W, H);
      x2.save(); x2.translate(X, Y); x2.scale(1, 0.72); var m = x2.createRadialGradient(0, 0, RC * 0.3, 0, 0, RC * 3.4); m.addColorStop(0, '#ffb63a'); m.addColorStop(0.3, '#ec6a16'); m.addColorStop(0.65, 'rgba(150,40,12,.8)'); m.addColorStop(1, 'rgba(60,16,8,0)'); x2.fillStyle = m; x2.fillRect(-W * 2, -H * 3, W * 4, H * 6); x2.restore();
      var G = 74 * S, V = 0.76, cols = Math.ceil(W / G) + 4, rows = Math.ceil(H / G / V) + 4, at = [], i, j;
      for (j = 0; j < rows; j++) for (i = 0; i < cols; i++) at.push([(i - 1.5 + (j & 1) * 0.5 + rr(-0.36, 0.36)) * G, (j - 1.5 + rr(-0.36, 0.36)) * G]);
      at.forEach(function (c, k) {
        var cell = [[c[0] - G * 2, c[1] - G * 2], [c[0] + G * 2, c[1] - G * 2], [c[0] + G * 2, c[1] + G * 2], [c[0] - G * 2, c[1] + G * 2]], ci = k % cols, cj = k / cols | 0;
        for (var b = Math.max(0, cj - 2); b <= Math.min(rows - 1, cj + 2); b++) for (var a = Math.max(0, ci - 2); a <= Math.min(cols - 1, ci + 2); a++) { // cut halfway to every neighbor
          var o2 = at[b * cols + a]; if (o2 === c) continue; var dx = o2[0] - c[0], dy = o2[1] - c[1], lim = (o2[0] * o2[0] + o2[1] * o2[1] - c[0] * c[0] - c[1] * c[1]) / 2 - 2.6 * S * Math.hypot(dx, dy), next = [];
          cell.forEach(function (p, i) { var q = cell[(i + 1) % cell.length], u = p[0] * dx + p[1] * dy - lim, v = q[0] * dx + q[1] * dy - lim; if (u <= 0) next.push(p); if (u < 0 !== v < 0) { var f = u / (u - v); next.push([p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f]); } }); cell = next;
        }
        if (cell.length < 3) return; var y0 = c[1] * V, e = Math.hypot(c[0] - X, (y0 - Y) / 0.7) / RC; if (e < 0.36) return; // nothing left right under it
        var far = cl((e - 0.3) / 2.4), v = Math.round((rnd() * 0.5 + 0.5 * noise(c[0] / G / 2, c[1] / G / 2)) * 4) / 4, lift = 5 * S, k2 = 0.9 + 0.1 * far, tone = ramp([[0, 47, 33, 35], [0.5, 68, 49, 46], [1, 96, 70, 60]], v), warm = Math.pow(1 - far, 2) * 46;
        cell = cell.map(function (p) { return [c[0] + (p[0] - c[0]) * k2, (c[1] + (p[1] - c[1]) * k2) * V]; });
        x2.fillStyle = 'rgb(' + [tone[0] * 0.42 + warm | 0, tone[1] * 0.4 + warm * 0.3 | 0, tone[2] * 0.42 | 0] + ')'; poly(x2, cell); x2.fill();
        var up = cell.map(function (p) { return [p[0], p[1] - lift]; }); x2.fillStyle = 'rgb(' + [tone[0] + warm | 0, tone[1] + warm * 0.45 | 0, tone[2] + warm * 0.1 | 0] + ')'; poly(x2, up); x2.fill();
        x2.fillStyle = 'rgba(255,214,170,.1)'; poly(x2, up.map(function (p) { return [c[0] + (p[0] - c[0]) * 0.72 - 3 * S, y0 - lift + (p[1] - y0 + lift) * 0.72 - 2.500 * S]; })); x2.fill();
      });
    }
    function bands(x2) { // like the contour lines of a map: step by step down to the blast
      var tones = ['#5b4038', '#4f3732', '#432e2c', '#382627', '#2d1f22', '#23181c', '#190f13'], sizes = [5.2, 3.7, 2.65, 1.9, 1.32, 0.88, 0.5];
      function ring(e, dy, seedling) { x2.beginPath(); for (var i = 0; i <= 120; i++) { var a = i / 120 * 6.283, d = e * RC * (1 + (fbm(Math.cos(a) * 1.8 + 30 + seedling * 0.33, Math.sin(a) * 1.8 + 30, 3) - 0.5) * 0.85); x2.lineTo(X + Math.cos(a) * d, Y + dy + Math.sin(a) * d * 0.68); } x2.closePath(); }
      x2.fillStyle = '#6a4b40'; x2.fillRect(0, 0, W, H);
      sizes.forEach(function (e, j) { ring(e, 0, j); x2.fillStyle = '#120a0d'; x2.fill(); ring(e, 5 * S, j); x2.save(); x2.clip(); ring(e, 0, j); x2.restore(); x2.fillStyle = tones[j]; x2.fill(); x2.lineWidth = 1.4 * S; x2.strokeStyle = 'rgba(255,190,130,' + (0.1 + j * 0.035) + ')'; ring(e, 5 * S, j); x2.stroke(); });
    }
    ground = sheet(W, H, function (x2) {
      ({ crust: crust, bands: bands }[o.ground] || rock)(x2);
      for (i = 0; i < 46; i++) { // stones, each with a light side and a dark one
        a = rr(0, 6.283); var far = RC * (1.05 + Math.pow(rnd(), 1.5) * 4), sx = X + Math.cos(a) * far, sy = Y + Math.sin(a) * far * 0.66, z = rr(4, 12) * S * (rnd() < 0.15 ? 1.6 : 1), top = [sx + rr(-0.25, 0.1) * z, sy - z * 0.25], sh = [];
        for (q = 0; q < 6; q++) sh.push([sx + Math.cos(q * 1.047) * z * rr(0.8, 1.15), sy + Math.sin(q * 1.047) * z * 0.72 * rr(0.8, 1.15)]);
        x2.fillStyle = 'rgba(8,5,4,.5)'; x2.beginPath(); x2.ellipse(sx + z * 0.4, sy + z * 0.5, z * 1.25, z * 0.6, 0, 0, 7); x2.fill();
        for (q = 0; q < 6; q++) { x2.fillStyle = ['#3d2b2a', '#2c1f22', '#573f38', '#94694f', '#b58660', '#6b4c40'][q]; poly(x2, [top, sh[q], sh[(q + 1) % 6]]); x2.fill(); }
      }
      for (i = 0; i < 20; i++) { a = i / 20 * 6.283 + rr(-0.13, 0.13); q = RC * rr(0.12, 0.5); burn(X + Math.cos(a) * q, Y + Math.sin(a) * q * 0.66, a, rr(150, 380) * S, rr(3.4, 6.8) * S); }
      x2.save(); x2.filter = 'blur(' + 7 * S + 'px)'; x2.fillStyle = 'rgba(5,3,2,.75)'; trace(x2, 3.2); x2.restore(); x2.fillStyle = '#080504'; trace(x2, 1.5); // charred along the edges
      var v = x2.createRadialGradient(X, Y, RC, X, Y, reach); v.addColorStop(0, 'rgba(12,8,5,0)'); v.addColorStop(1, 'rgba(12,8,5,.3)'); x2.fillStyle = v; x2.fillRect(0, 0, W, H);
    }, 1);
    var warmth = ground.getContext('2d'); warmth.save(); warmth.translate(X, Y + RC * 0.06); warmth.scale(1, 0.7); // the ground is hot near the middle
    var heat = warmth.createRadialGradient(0, 0, 0, 0, 0, 330 * S); [[0, 'rgba(255,176,64,.8)'], [0.2, 'rgba(230,92,24,.55)'], [0.58, 'rgba(96,28,10,.24)'], [1, 'rgba(40,12,6,0)']].forEach(function (c) { heat.addColorStop(c[0], c[1]); }); warmth.fillStyle = heat; warmth.fillRect(-QC, -QC, QC * 2, QC * 2); warmth.restore();
    [0, 1].forEach(function (f) { // the fire inside the lines, twice: once for good, once coming and going over it, which makes it live
      var F = 200, tex = document.createElement('canvas'); tex.width = tex.height = F; var g3 = tex.getContext('2d'), ti = g3.createImageData(F, F);
      for (k = 0; k < F * F; k++) { x = k % F; y = k / F | 0; var e = fbm(x / 4.5 + f * 40, y / 4.5 + f * 23 + 9, 3), v = ramp(HEAT, 0.2 + smooth(cl((e - 0.3) / 0.4)) * 0.56); ti.data[k * 4] = v[0]; ti.data[k * 4 + 1] = v[1]; ti.data[k * 4 + 2] = v[2]; ti.data[k * 4 + 3] = 255; }
      g3.putImageData(ti, 0, 0);
      var lines = sheet(QC * 2, QH * 2, function (x2) {
        x2.translate(QC - X, QH - Y); x2.fillStyle = '#fff'; trace(x2, 1); // the shape, then flames in it, then a hotter heart
        x2.globalCompositeOperation = 'source-atop'; x2.imageSmoothingQuality = 'high'; x2.drawImage(tex, X - QC, Y - QC, QC * 2, QC * 2);
        x2.filter = 'blur(' + 1.2 * S + 'px)'; x2.fillStyle = 'rgba(255,214,120,.62)'; trace(x2, 0.3);
        x2.globalCompositeOperation = 'destination-over'; x2.filter = 'blur(' + 3 * S + 'px)'; x2.fillStyle = 'rgba(255,98,22,.5)'; trace(x2, 1.5);
        x2.filter = 'blur(' + 11 * S + 'px)'; x2.fillStyle = 'rgba(232,66,14,.42)'; trace(x2, 3.4);
      }, f ? 0.75 : 1);
      if (f) live = lines; else { warmth.save(); warmth.globalCompositeOperation = 'lighter'; warmth.drawImage(lines, X - QC, Y - QH, QC * 2, QH * 2); warmth.restore(); }
    });
  })();

  // ── what flies: made once, moved by the time alone ──
  var clouds = [], balls = [[], [], []], chunks = [], sparks = [], i, a, v; // balls: far, middle, near
  if (full) {
    for (i = 0; i < 34; i++) { a = i / 34 * 6.283 + rr(-0.1, 0.1); v = rr(380, 1150) * S; clouds.push({ vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.4, up: rr(6, 30) * S, s: rr(26, 62) * S, turn: rr(0, 6.283), w: rr(-0.3, 0.3), life: rr(0.9, 1.7), k: 2.6, at: rr(0, 0.06) }); }
    for (i = 0; i < 66; i++) { // the ball of fire: wide at the foot, a round head on top
      v = i / 66; a = rr(-1, 1); var wide = (v < 0.5 ? 235 - 190 * v : 140 + 85 * Math.sin((v - 0.5) / 0.5 * 3.1416)) * S * rr(0.8, 1.15);
      balls[i % 3].push({ x: a * wide, y: -(v * 400 - 26) * S + a * a * 34 * S, s: rr(48, 84) * S * (1.12 - 0.42 * Math.abs(a)) * (1 - 0.12 * v), turn: rr(0, 6.283), w: rr(-0.5, 0.5), at: v * 0.13 + rr(0, 0.05), hot: rr(0.75, 1.15) * (1.15 - 0.45 * Math.abs(a)), life: rr(1.15, 1.75) + v * 0.3, up: rr(24, 62) * S });
    }
    for (i = 0; i < 64; i++) { a = rr(-3.0, -0.14); v = rr(420, 1500) * S; chunks.push({ vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: rr(4, 16) * S, w: rr(-9, 9), life: rr(0.9, 2), p: [0, 1, 2, 3, 4].map(function (n) { var q = n / 5 * 6.283, d = rr(0.55, 1.15); return [Math.cos(q) * d, Math.sin(q) * d * 0.8]; }) }); }
    for (i = 0; i < 90; i++) { a = rr(0, 6.283); v = rr(100, 900) * S; sparks.push({ vx: Math.cos(a) * v, vy: Math.sin(a) * v - 220 * S, up: rr(20, 90) * S, life: rr(0.7, 3), s: rr(0.8, 2.3), ph: rr(0, 6) }); }
  } else for (i = 0; i < 22; i++) { a = i / 22 * 6.283; v = rr(60, 260) * S; clouds.push({ vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.4 - 20 * S, up: rr(10, 30) * S, s: rr(26, 52) * S, turn: rr(0, 6.283), w: rr(-0.15, 0.15), life: rr(1, 1.7), k: 2.4, at: 0 }); }

  // ── the parts of a frame ──
  function beam(k, t) { // a soft column of light over the beacon, breathing slowly
    var w = 74 * S, br = still ? 1 : 0.86 + 0.14 * Math.sin(t * 5), m = g.createLinearGradient(X - w, 0, X + w, 0);
    m.addColorStop(0, 'rgba(226,58,42,0)'); m.addColorStop(0.4, 'rgba(226,58,42,.13)'); m.addColorStop(0.475, 'rgba(238,80,58,.5)'); m.addColorStop(0.5, 'rgba(255,206,188,.85)'); m.addColorStop(0.525, 'rgba(238,80,58,.5)'); m.addColorStop(0.6, 'rgba(226,58,42,.13)'); m.addColorStop(1, 'rgba(226,58,42,0)');
    g.save(); g.globalAlpha = k * br; g.fillStyle = m; g.fillRect(X - w, Y - out(k) * (Y + 20), w * 2, out(k) * (Y + 20) - 5 * S);
    if (!still) for (var i = 0; i < 2; i++) { var q = (t * 0.75 + i / 2) % 1; g.globalAlpha = k * (1 - q) * 0.6; g.strokeStyle = '#e2432f'; g.lineWidth = 2; g.beginPath(); g.ellipse(X, Y, 14 + q * 92 * S, (14 + q * 92 * S) * 0.34, 0, 0, 7); g.stroke(); }
    g.restore();
  }
  function beacon(x, y, turn, alpha) {
    var r = 12.5 * S; g.save(); g.globalAlpha = alpha; g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(X, Y + r * 0.8, r * 1.3, r * 0.4, 0, 0, 7); g.fill();
    g.translate(x, y); g.rotate(turn); var m = g.createRadialGradient(-r * 0.4, -r * 0.5, 1, 0, 0, r * 1.1); m.addColorStop(0, '#aab2b3'); m.addColorStop(0.5, '#4a5254'); m.addColorStop(1, '#171b1c');
    g.fillStyle = m; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.strokeStyle = '#0e1112'; g.lineWidth = 1.2; g.stroke();
    g.fillStyle = '#ff6b4d'; g.fillRect(-r * 0.97, -r * 0.17, r * 1.94, r * 0.34); g.fillStyle = '#ffd9c9'; g.fillRect(-r * 0.5, -r * 0.08, r, r * 0.16);
    g.fillStyle = '#252b2d'; g.fillRect(-r * 0.2, -r * 1.24, r * 0.4, r * 0.4); g.restore();
  }
  function tag(text, sub, alpha) {
    var f = Math.round(15 * Math.max(0.9, S)); g.save(); g.globalAlpha = alpha; g.font = '700 ' + f + 'px "Bahnschrift","Arial Narrow",system-ui,sans-serif';
    var w1 = g.measureText(text).width, w = w1 + (sub ? f * 3 : 0) + 24, h = f + 16, side = X < W * 0.62 ? 1 : -1, by = still ? BW * 0.95 : 30 * S, x = side > 0 ? X + by : X - by - w, y = Y - 78 * S;
    g.fillStyle = '#14181a'; g.fillRect(x, y, w, h); g.fillStyle = '#b8392e'; g.fillRect(side > 0 ? x : x + w - 4, y, 4, h);
    g.fillStyle = '#f0ede2'; g.textBaseline = 'middle'; g.fillText(text, x + 12, y + h / 2 + 1); if (sub) { g.fillStyle = '#ffb13b'; g.textAlign = 'right'; g.fillText(sub, x + w - 12, y + h / 2 + 1); } g.restore();
  }
  function crackLines(k) {
    g.save(); g.lineCap = 'round';
    [['rgba(255,255,255,.5)', 3.4, 1.1], ['#14110e', 2.6, 0]].forEach(function (s) {
      g.strokeStyle = s[0]; cracks.forEach(function (c) {
        var len = (c.length - 1) * k;
        for (var i = 1; i < c.length; i++) { // wide at the bomb, a hair at the end
          var q = cl(len - i + 1); if (q <= 0) break;
          g.lineWidth = s[1] * S * (c.length > 2 ? 0.3 + 1.7 * Math.pow(1 - (i - 1) / (c.length - 1), 1.6) : 0.6); g.beginPath(); g.moveTo(c[i - 1][0] + s[2], c[i - 1][1] + s[2]);
          g.lineTo(c[i - 1][0] + (c[i][0] - c[i - 1][0]) * q + s[2], c[i - 1][1] + (c[i][1] - c[i - 1][1]) * q + s[2]); g.stroke();
        }
      });
    }); g.restore();
  }
  function stuck(t, alpha) { // the bomb with its nose in the page and what it threw up around it
    var deep = L * 0.17, sway = full && t < T.stick + 0.5 ? Math.sin((t - T.stick) * 62) * 0.035 * Math.exp(-(t - T.stick) * 9) : 0;
    g.save(); g.globalAlpha = alpha; g.fillStyle = 'rgba(8,7,6,.86)'; g.beginPath(); g.ellipse(X, Y, BW * 0.86, BW * 0.26, 0, 0, 7); g.fill(); g.restore();
    g.save(); g.beginPath(); g.rect(-50, -200, W + 100, Y + 200); g.ellipse(X, Y, BW * 0.8, BW * 0.2, 0, 0, 7); g.clip(); putBomb(X - Math.sin(TILT) * deep * 0.4, Y + deep, TILT + sway, alpha); g.restore();
    seed = 31; for (var i = 0; i < 15; i++) { var a = 0.1 + i / 14 * 2.95, x = X + Math.cos(a) * BW * rr(0.66, 0.9), y = Y + Math.sin(a) * BW * rr(0.14, 0.26), s = rr(5, 12) * S; g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(rr(0, 6)); g.fillStyle = i % 3 ? '#3a332b' : '#8d8371'; poly(g, [[-s, s * 0.5], [-s * 0.2, -s * 0.8], [s, -s * 0.1], [s * 0.4, s * 0.7]]); g.fill(); g.restore(); }
  }
  function shimmer(t, k) { g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = cl(k * 0.8); g.drawImage(live, X - QC, Y - QH, QC * 2, QH * 2); g.restore(); }
  function page(t) { // the picture of the page: shaken, then in pieces, then whole again
    if (!full || !img || moved) return;
    var b = t - T.boom, q = t - T.stick, amp = 0;
    if (q >= 0 && b < 0) amp = 7 * S * Math.exp(-q * 9); else if (b >= 0) amp = 15 * S * Math.exp(-b * 2.6);
    var sx = Math.sin(t * 71) * amp, sy = Math.sin(t * 87 + 1) * amp;
    if (b < 0) { g.save(); g.fillStyle = '#17130f'; if (amp > 0.3) g.fillRect(0, 0, W, H); else { sx = sy = 0; } g.drawImage(img, sx, sy, W, H); g.restore(); return; }
    g.drawImage(ground, 0, 0, W, H);
    shimmer(t, Math.exp(-b * 0.2) * (0.5 + 0.32 * Math.sin(t * 4.3) + 0.18 * Math.sin(t * 7.1 + 1)));
    g.save(); g.translate(sx, sy);
    var whole = [], i;
    shards.forEach(function (s) {
      var go = out(cl((b - s.d / (2600 * S)) / (0.75 + s.d / (1500 * S)))), wait = T.mend + (1 - cl(s.d / reach)) * 0.55 + s.late;
      s.k = go * (1 - smooth(step(wait, wait + 0.75, t))); if (s.k < 0.0005) whole.push(s);
    });
    if (whole.length) { // everything still (or again) in its place is one piece: no seams
      g.save(); g.beginPath(); whole.forEach(function (s) { s.p.forEach(function (p, n) { if (n) g.lineTo(p[0], p[1]); else g.moveTo(p[0], p[1]); }); g.closePath(); });
      if (whole.length < shards.length) g.clip(); g.drawImage(img, 0, 0, W, H); g.restore();
    }
    if (!paint) { paint = g.createPattern(img, 'no-repeat'); paint.setTransform(new DOMMatrix().scale(W / img.width, H / img.height)); }
    for (i = 0; i < shards.length; i++) {
      var s = shards[i], k = s.k; if (k < 0.0005) continue;
      var alpha = s.gone ? 1 - cl((k - 0.55) / 0.4) : 1; if (alpha <= 0) continue;
      var drift = 1 + 0.1 * cl(b / 3), z = 1 + s.grow * k, x = s.x + s.dx * s.far * k * drift, y = s.y + s.dy * s.far * k * drift;
      if (x + s.r * z < -20 || x - s.r * z > W + 20 || y + s.r * z < -20 || y - s.r * z > H + 20) continue;
      g.save(); g.globalAlpha = alpha; g.translate(x, y); g.rotate(s.turn * k); g.scale(z, z); g.translate(-s.x + 3 * k * S + 1, -s.y + 6 * k * S + 1);
      poly(g, s.p); g.fillStyle = 'rgba(30,22,16,.6)'; g.fill(); g.translate(-3 * k * S - 1, -6 * k * S - 1); // its shadow and thickness in one
      poly(g, s.p); g.fillStyle = paint; g.fill(); var dirt = 0.42 * k * Math.exp(-s.d / (420 * S)); if (dirt > 0.03) { g.fillStyle = 'rgba(24,14,8,' + dirt + ')'; g.fill(); } // soot near the middle
      g.strokeStyle = 'rgba(255,246,228,' + 0.55 * cl(k * 6) + ')'; g.lineWidth = 0.9; g.stroke(); g.restore();
    }
    g.restore();
  }
  function blast(t) {
    var b = t - T.boom, i, c, q, e, mv; if (b < 0) return;
    var clear = 1 - smooth(step(T.mend - 0.1, T.mend + (full ? 0.9 : 1), t));
    if (full) { // golden light over everything around, which stays for as long as the fire does
      q = smooth(cl(b / 0.24)) * (1 - smooth(cl((b - 0.5) / 1.5))) * clear; shine(X, Y - 60 * S, 740 * S, 580 * S, 0.54 * q);
    }
    // a puff swells, and goes by getting smaller, not by turning to haze
    puffs(clouds.map(function (c, n) { q = b - c.at; if (q <= 0) return [0, 0, 0, 0, 0]; mv = (1 - Math.exp(-q * c.k)) / c.k; return [X + c.vx * mv, Y + c.vy * mv - c.up * q, c.s * (0.3 + 0.7 * out(cl(q / 0.5)) + q * 0.12) * cl(q / 0.1) * (1 - smooth(step(c.life * 0.45, c.life, q))) * clear, n, c.turn + c.w * q]; }), DUST);
    if (b < 2.7 && clear > 0) {
      if (!fx) { fx = document.createElement('canvas'); fg = fx.getContext('2d'); }
      var fw = Math.ceil(FW * 2 * FK * DPR), fh = Math.ceil((FT + FB) * FK * DPR); if (fx.width !== fw || fx.height !== fh) { fx.width = fw; fx.height = fh; } else { fg.setTransform(1, 0, 0, 1, 0, 0); fg.clearRect(0, 0, fw, fh); }
      balls.forEach(function (group, z) {
        puffs(group.map(function (c, n) { q = b - c.at; if (q <= 0) return [0, 0, 0, 0, 0]; e = out(cl(q / 0.6)); return [X + c.x * (e + q * 0.1), Y + c.y * e - c.up * q, c.s * (0.35 + 0.65 * e + q * 0.1) * cl(q / 0.07) * (1 - smooth(step(c.life * 0.55, c.life + 0.25, q))) * clear, n + z, c.turn + c.w * q, cl(1.12 - q / c.hot)]; }), FIRE, true);
      });
      g.drawImage(fx, X - FW, Y - FT, fw / FK / DPR, fh / FK / DPR);
    }
    if (!full) return;
    if (b < 0.7) { // the wave: one soft ring
      q = b / 0.7; var R = out(q) * reach * 0.95 + 20; g.save(); g.lineWidth = (10 + 46 * q) * S; g.strokeStyle = 'rgba(255,238,212,' + 0.2 * (1 - q) * (1 - q) + ')'; g.beginPath(); g.ellipse(X, Y, R, R * 0.8, 0, 0, 7); g.stroke(); g.restore();
    }
    for (i = 0; i < chunks.length; i++) {
      c = chunks[i]; if (b > c.life) continue; mv = (1 - Math.exp(-b * 1.1)) / 1.1;
      g.save(); g.globalAlpha = cl((c.life - b) * 4); g.translate(X + c.vx * mv, Y - 20 * S + c.vy * mv + 780 * S * b * b * 0.5); g.rotate(c.w * b);
      g.scale(c.s, c.s); g.fillStyle = '#2f2118'; poly(g, c.p); g.fill(); g.fillStyle = b < 0.9 ? '#d8952c' : '#5c4332'; poly(g, [c.p[2], c.p[3], c.p[4], [0.08, 0]]); g.fill(); g.restore(); // rock, with the light on one side
    }
    for (i = 0; i < sparks.length; i++) {
      c = sparks[i]; if (b > c.life) continue; mv = (1 - Math.exp(-b * 2.4)) / 2.4; g.globalAlpha = cl((c.life - b) * 1.6) * 0.9; g.fillStyle = b < 0.6 ? '#ffe9b0' : '#ffa648';
      g.beginPath(); g.arc(X + c.vx * mv + Math.sin(b * 3 + c.ph) * 9, Y + c.vy * mv - c.up * b, c.s * S, 0, 7); g.fill();
    } g.globalAlpha = 1;
    shine(X, Y - 170 * S, 400 * S, 380 * S, 0.16 * smooth(cl(b / 0.3)) * (1 - smooth(cl((b - 0.6) / 0.9))) * clear); // and the fire itself glows
  }

  function draw(t) {
    g.setTransform(DPR, 0, 0, DPR, 0, 0); g.globalAlpha = 1; g.clearRect(0, 0, W, H);
    if (still) { var heap = []; for (var i = 0; i < 12; i++) heap.push([X + (i - 5.5) * BW * 0.26, Y + (i % 2 ? 6 : -4) * S, BW * (0.27 - Math.abs(i - 5.5) * 0.025), i, i]); puffs(heap, DUST); stuck(0, 1); tag(o.label || '500 kg', '', 1); return; }
    var left = Math.max(0, T.stick - t), sub = left.toFixed(1).replace('.', o.comma ? ',' : '.') + ' ' + (o.unit || 's');
    if (t >= T.stick) page(t);
    if (t < T.boom) {
      if (jet && t > T.jet && t < T.jet + 0.95) { var j = (t - T.jet) / 0.95, side = TILT < 0 ? 1 : -1; g.save(); g.globalAlpha = 0.34; g.translate(X + side * (j - 0.56) * (W + JS * 1.5), Y - 60 * S - (j - 0.56) * (H + JS) * 0.62); g.rotate(side * 1.02); g.drawImage(jet, -JS * 0.65, -JS * 0.65, JS * 1.3, JS * 1.3); g.restore(); }
      if (t >= T.stick) {
        var k = out(step(T.stick, T.stick + (full ? 0.5 : 0.9), t)); if (full) crackLines(k); stuck(t, 1);
        var up = [], q = t - T.stick; for (var d = 0; d < 10; d++) { var w = d - 4.5; up.push([X + w * 17 * S * (1 + out(cl(q * 1.6)) * 1.4), Y + 4 * S - q * 12 * S, (13 + 12 * out(cl(q * 2)) + (d % 3) * 4) * S * cl(q * 14) * (1 - smooth(cl(q / 0.75))), d, w]); } puffs(up, DUST);
      } else {
        var on = full ? step(T.land, T.land + 0.25, t) : smooth(step(0, 0.5, t));
        if (on > 0) beam(on, t);
        if (full && t < T.land) { var th = t / T.land, sx = X + (X > W / 2 ? -1 : 1) * (1 - th) * W * 0.34; beacon(sx, H + 30 + (Y - H - 30) * th - Math.sin(th * 3.1416) * H * 0.34, (1 - th) * 13, 1); }
        else beacon(X, Y - (full ? Math.abs(Math.sin(cl((t - T.land) / 0.3) * 6.283)) * 13 * S * (1 - cl((t - T.land) / 0.3)) : 0), 0, full ? 1 : on);
        if (t >= T.drop) { // down it comes
          var f = step(T.drop, T.stick, t), e = full ? f * f * 0.5 + f * 0.5 : smooth(f), from = -L * 0.1, to = Y + L * 0.17, by = from + (to - from) * e, bx = X + Math.sin(TILT) * (Y - by - L * 0.07);
          if (full) { for (var n = 3; n > 0; n--) putBomb(bx + Math.sin(TILT) * n * 34 * S, by - n * 34 * S, TILT, 0.13 * (4 - n)); g.save(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.4; for (n = -2; n < 3; n++) { g.beginPath(); g.moveTo(bx + n * BW * 0.3, by - L * 1.05); g.lineTo(bx + n * BW * 0.3 + Math.sin(TILT) * L, by - L * (1.6 + (n & 1) * 0.35)); g.stroke(); } g.restore(); }
          g.save(); g.beginPath(); g.rect(-50, -L * 2, W + 100, L * 2 + Y); g.clip(); putBomb(bx, by, TILT, full ? 1 : cl(f * 3)); g.restore();
        }
      }
      tag(o.label || '500 kg', sub, (full ? step(T.land + 0.1, T.land + 0.25, t) : smooth(step(0.1, 0.6, t))) * (1 - step(T.stick - 0.14, T.stick, t)));
    } else if (!full) stuck(t, 1 - smooth(step(T.mend - 0.4, T.mend + 0.5, t)));
    blast(t);
  }

  // ── running it ──
  var t0 = 0, raf = 0, over = false, quit = 0, scroll0 = [scrollX, scrollY], timer = 0;
  function end() {
    if (over) return; over = true; cancelAnimationFrame(raf); clearTimeout(timer); host.remove();
    ['keydown', 'pointerdown', 'wheel'].forEach(function (k) { removeEventListener(k, hurry, true); });
    removeEventListener('resize', end); document.removeEventListener('visibilitychange', gone);
    if (img && img.close) img.close();
    if (o.onEnd) o.onEnd();
  }
  // once the page looks broken, any key, click or turn of the wheel means "enough": it clears at once, and the page gets the press as always
  function hurry(e) { if (!over && !quit && t0 && performance.now() - t0 > T.stick * 1000 && (still || !e || !/^Arrow/.test(e.key || ''))) { quit = performance.now(); if (still) end(); } }
  function gone() { if (document.hidden) end(); }
  // the big pictures go to the graphics card before the blast needs them, one a frame
  function warm(n) { var p = [stamps, ground, live, glow, img][n]; if (p) { g.save(); g.globalAlpha = 0.01; g.drawImage(p, 0, 0, 1, 1); g.restore(); } }
  var frames = 0, last = 0, slow = 0;
  function tick(now) {
    if (over) return; var t = (now - t0) / 1000;
    // a machine that can't keep up gets fewer points, not fewer frames
    if (last && t > 0.4) { slow = slow * 0.72 + Math.min(80, now - last) * 0.28; if (slow > 25 && DPR > 0.5) { DPR = Math.max(0.5, DPR * 0.72); cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR); slow = 8; } } last = now;
    if (t >= T.end || quit && now - quit > 200) { end(); return; }
    if (Math.abs(scrollX - scroll0[0]) + Math.abs(scrollY - scroll0[1]) > 3) moved = true; // the picture no longer fits what's below: only the blast is left
    try { draw(Math.max(0, t)); if (full && ++frames % 6 === 0) warm(frames / 6 - 1); } catch (e) { end(); return; }
    host.style.opacity = String(quit ? 1 - (now - quit) / 200 : 1 - step(T.end - 0.3, T.end, t));
    raf = requestAnimationFrame(tick);
  }
  addEventListener('resize', end); document.addEventListener('visibilitychange', gone);
  ['keydown', 'pointerdown', 'wheel'].forEach(function (k) { addEventListener(k, hurry, { capture: true, passive: true }); });
  if (typeof o.image === 'string') {
    try { // bytes, not a data: address: a page's own rules may forbid those
      var raw = atob(o.image), bytes = new Uint8Array(raw.length); for (i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);
      createImageBitmap(new Blob([bytes], { type: 'image/jpeg' })).then(function (b) { if (over) b.close(); else img = b; }, function () {});
    } catch (e) {}
  } else img = o.image || null;
  if (!o.held) {
    if (still) { t0 = performance.now(); draw(0); timer = setTimeout(end, T.end * 1000); }
    else { t0 = performance.now(); raf = requestAnimationFrame(tick); timer = setTimeout(end, T.end * 1000 + 1500); } // a page that stops drawing doesn't keep it
  }
  return { stop: end, draw: draw, host: host, canvas: cv };
}
/*EXPORT*/
if (typeof module !== 'undefined') module.exports = sidearmStrikeTimes;
