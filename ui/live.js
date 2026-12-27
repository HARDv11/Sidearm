/* 1.0, the Workshop: live backdrops. Loaded by home.js only when the start page wears one.
     relief                contour lines that bend at the pointer (the same land as tools/contours.js draws, seed 7)
     light                 a lamp that follows the pointer; blocks throw shadows, and the two colors mix where both lamps reach
     waves, net, retro     patterns that draw themselves once, a new one every time the page opens
   Nothing runs by itself: a frame is asked for only by the pointer, a scroll or a change of the page, and the last one comes
   when everything has settled. Hidden = no frames, and the picture's memory is given back. With calm or no motion each
   backdrop is a still picture. All colors are the theme's own. */
(function () {
  'use strict';
  var root = document.documentElement, body = document.body;
  var canvas = null, kind = '', painter = null, raf = 0, last = 0, col = null, dirty = true;
  var aim = { x: 0, y: 0, on: false, seen: false };

  function moves() { return (root.dataset.motion || 'full') === 'full'; }
  function day() { return root.dataset.theme === 'light'; }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function css(c) { return 'rgb(' + c.map(Math.round).join(',') + ')'; }
  function near(k, dt) { return 1 - Math.exp(-k * dt); } // how far something glides in dt, the same at 60 and at 144 frames
  function colors() { // whatever way a theme writes them, a pixel says what they are
    var c = document.createElement('canvas'), x, probe = document.createElement('i'), out = {}; c.width = c.height = 1; x = c.getContext('2d', { willReadFrequently: true });
    probe.hidden = true; body.appendChild(probe);
    [['page', '--page'], ['text', '--text'], ['a', '--accent'], ['b', '--accent-2']].forEach(function (p) {
      probe.style.color = 'var(' + p[1] + ')'; x.fillStyle = getComputedStyle(probe).color; x.fillRect(0, 0, 1, 1);
      out[p[0]] = [].slice.call(x.getImageData(0, 0, 1, 1).data, 0, 3);
    });
    probe.remove(); return out;
  }
  function random(seed) { return function () { seed = seed * 16807 % 2147483647; return seed / 2147483647; }; }

  // ───────────── frames ─────────────
  function wake() { if (!raf && painter && !document.hidden) raf = requestAnimationFrame(frame); }
  function frame(t) {
    raf = 0; if (!painter) return;
    var dt = last ? Math.min(.05, (t - last) / 1000) : 1 / 60; last = t;
    if (painter.draw(dt)) wake(); else last = 0;
  }
  function size(scale) { // true = it changed
    var w = Math.max(1, Math.round(canvas.clientWidth * scale)), h = Math.max(1, Math.round(canvas.clientHeight * scale));
    if (canvas.width === w && canvas.height === h) return false;
    canvas.width = w; canvas.height = h; return true;
  }

  // ───────────── the two that follow the pointer: a shader over the whole page ─────────────
  function program(gl, src) {
    var p = gl.createProgram();
    [[gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);gl_Position=vec4(p*2.-1.,0,1);}'], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision highp float;\n' + src]].forEach(function (x) {
      var s = gl.createShader(x[0]); gl.shaderSource(s, x[1]); gl.compileShader(s); gl.attachShader(p, s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(s));
    });
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) return null;
    gl.useProgram(p); var at = {}; return function (n) { return n in at ? at[n] : at[n] = gl.getUniformLocation(p, n); };
  }
  function rgb(gl, where, c) { gl.uniform3f(where, c[0] / 255, c[1] / 255, c[2] / 255); }

  var W = 1080, H = 840, STEP = 10; // the tile of land, as in tools/contours.js
  function land() {
    var rnd = random(7), waves = [], sum = 0, nx = W / STEP, ny = H / STEP, out = new Float32Array(nx * ny);
    for (var kx = -9; kx <= 9; kx++) for (var ky = 0; ky <= 7; ky++) {
      var f = Math.hypot(kx / W, ky / H) * 1000; if (f < 1.2 || f > 7.6 || (!ky && kx < 0)) continue;
      var w = [kx / W * 2 * Math.PI, ky / H * 2 * Math.PI, rnd() * 2 * Math.PI, (.5 + rnd()) * Math.exp(-Math.pow((f - 3.3) / 1.9, 2))]; waves.push(w); sum += w[3] * w[3] / 2;
    }
    var norm = Math.sqrt(sum);
    for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) { var v = 0; for (var k = 0; k < waves.length; k++) { var q = waves[k]; v += q[3] * Math.cos(q[0] * i * STEP + q[1] * j * STEP + q[2]); } out[j * nx + i] = v / norm; }
    return out;
  }
  var RELIEF = 'uniform sampler2D land;uniform vec2 view,at,pull,from;uniform float dpr,k,front,ink;uniform vec3 text,accent;uniform vec3 rip[3];out vec4 o;\n' +
    // the land between its points, smooth enough for lines without corners (a cubic B-spline in four reads)
    'float ground(vec2 p){vec2 n=vec2(' + W / STEP + '.,' + H / STEP + '.),q=p/' + STEP + '.,i=floor(q),f=q-i,g=1.-f;vec2 w0=g*g*g/6.,w1=2./3.-.5*f*f*(2.-f),w3=f*f*f/6.,w2=1.-w0-w1-w3,a=w0+w1,b=w2+w3,A=(i-.5+w1/a)/n,B=(i+1.5+w3/b)/n;' +
    'return a.y*(a.x*texture(land,A).r+b.x*texture(land,vec2(B.x,A.y)).r)+b.y*(a.x*texture(land,vec2(A.x,B.y)).r+b.x*texture(land,B).r);}\n' +
    'void main(){vec2 p=vec2(gl_FragCoord.x,view.y*dpr-gl_FragCoord.y)/dpr,d=p-at;float g=exp(-dot(d,d)/26000.)*k;\n' +
    'float h=ground(p-vec2(view.x*.5-540.,0)-pull*g+d*g*.22)+g*.5;\n' + // pulled along like cloth, pushed aside, and lifted a little
    'for(int i=0;i<3;i++){float t=rip[i].z,r=distance(p,rip[i].xy)-t*620.;if(t>0.)h+=.34*(1.-t/1.5)*(1.-t/1.5)*sin(r*.03)*exp(-r*r/9000.);}\n' +
    'float e=distance(p,from)-front;h+=.45*exp(-e*e/16000.);\n' +
    'float v=(h-.013)/.28,n=floor(v+.5),s=max(length(vec2(dFdx(v),dFdy(v)))*dpr,1e-5),away=abs(v-n)/s,heavy=step(abs(mod(n+.5,5.)-.5),.1);\n' +
    'float wide=mix(.45,1.1,heavy),c=clamp((wide-away)*dpr+.5,0.,1.)*min(1.,wide*2.*dpr)*mix(.62,1.,heavy)*smoothstep(0.,150.,-e);\n' +
    'float glow=min(1.,g*1.15);float al=c*mix(ink,min(1.,ink*2.3),glow);o=vec4(mix(text,accent,glow),1)*al;}';
  function relief() {
    var gl = canvas.getContext('webgl2', { alpha: true, antialias: false, depth: false, powerPreference: 'low-power' }), u, m = { x: 0, y: 0 }, s = { x: 0, y: 0 }, k = 0, open = moves() ? 0 : 1, rips = [], from = null;
    if (!gl || !(u = program(gl, RELIEF))) return null;
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, W / STEP, H / STEP, 0, gl.RED, gl.FLOAT, land());
    [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.REPEAT], [gl.TEXTURE_WRAP_T, gl.REPEAT]].forEach(function (p) { gl.texParameteri(gl.TEXTURE_2D, p[0], p[1]); });
    return {
      ripple: function (x, y) { rips.push([x, y, .001]); if (rips.length > 3) rips.shift(); },
      back: function () { if (open >= 1) this.ripple(canvas.clientWidth / 2, canvas.clientHeight * .3); }, // one breath when you return
      draw: function (dt) {
        var still = !moves(), dpr = Math.min(2, devicePixelRatio || 1), w = canvas.clientWidth, h = canvas.clientHeight, far = Math.hypot(w, h) + 700, to = aim.on && !still ? 1 : 0;
        size(dpr); if (!from) from = [w / 2, h * .3];
        if (still) { open = 1; rips = []; k = 0; }
        else {
          open = Math.min(1, open + dt / 1.5);
          if (k < .02) { m.x = s.x = aim.x; m.y = s.y = aim.y; }
          k += (to - k) * near(7, dt); m.x += (aim.x - m.x) * near(16, dt); m.y += (aim.y - m.y) * near(16, dt); s.x += (m.x - s.x) * near(5, dt); s.y += (m.y - s.y) * near(5, dt);
          rips.forEach(function (r) { r[2] += dt; }); rips = rips.filter(function (r) { return r[2] < 1.5; });
        }
        var px = m.x - s.x, py = m.y - s.y, long = Math.hypot(px, py), cut = long > 1 ? 70 * Math.tanh(long / 70) / long : 1, flat = [];
        for (var i = 0; i < 3; i++) flat = flat.concat(rips[i] || [0, 0, 0]);
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(u('view'), w, h); gl.uniform1f(u('dpr'), dpr); gl.uniform2f(u('at'), m.x, m.y); gl.uniform2f(u('pull'), px * cut, py * cut); gl.uniform1f(u('k'), k);
        gl.uniform2f(u('from'), from[0], from[1]); gl.uniform1f(u('front'), open >= 1 ? 1e5 : far * (1 - Math.pow(1 - open, 2))); gl.uniform3fv(u('rip'), flat);
        gl.uniform1f(u('ink'), day() ? .26 : .33); rgb(gl, u('text'), col.text); rgb(gl, u('accent'), col.a);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (still) return false;
        if (Math.abs(to - k) < .004 && to === 0) k = 0;
        return open < 1 || rips.length > 0 || Math.abs(to - k) > .004 || k > 0 && Math.hypot(aim.x - s.x, aim.y - s.y) > .25;
      }
    };
  }

  var BOXES = 28;
  var LIGHT = 'uniform vec2 view;uniform float px,day,far;uniform vec3 page;uniform vec3 lamp[2];uniform vec3 tint[2];uniform vec4 box[' + BOXES + '];uniform int count;out vec4 o;\n' +
    'float turn(vec2 a,vec2 d){return atan(d.x*a.y-d.y*a.x,dot(a,d));}\n' +
    // how much of the lamp a point sees past the blocks: the part of its disc that each one covers
    'float seen(vec2 p,vec2 l,float r){vec2 d=l-p;float w=atan(r,max(length(d),1.)),s=1.;for(int i=0;i<count;i++){vec4 b=box[i];vec2 out2=max(b.xy-l,l-b.zw);float inside=smoothstep(0.,26.,max(out2.x,out2.y));if(inside<=0.)continue;' +
    'vec2 e=max(b.xy-p,p-b.zw);if(max(e.x,e.y)<=0.){s*=1.-inside;continue;}' +
    'vec2 lo=min(b.xy-p,b.xy-l),hi=min(p-b.zw,l-b.zw);float apart=max(max(lo.x,lo.y),max(hi.x,hi.y)),k=1.-smoothstep(0.,r,apart);if(k<=0.)continue;' +
    'float a=turn(b.xy-p,d),c=turn(b.zy-p,d),g=turn(b.zw-p,d),h=turn(b.xw-p,d),m=min(min(a,c),min(g,h)),n=max(max(a,c),max(g,h));if(n-m>3.1416)continue;' +
    's*=1.-inside*k*clamp((min(n,w)-max(m,-w))/(2.*w),0.,1.);if(s<.004)return 0.;}return s;}\n' +
    'void main(){vec2 p=vec2(gl_FragCoord.x,view.y/px-gl_FragCoord.y)*px;vec3 sum=vec3(0);float all=0.;\n' +
    'for(int i=0;i<2;i++){float d=distance(p,lamp[i].xy)/far,f=lamp[i].z*(.8*exp(-d*d*5.)+.34/(1.+d*d*26.));f*=seen(p,lamp[i].xy,i==0?20.:34.);sum+=tint[i]*f;all+=f;}\n' +
    'vec3 dark=page*.82+sum*.5*(1.-page),lit=page*(.9+.1*min(1.,all*1.5))*mix(vec3(1),sum/max(all,1e-4),min(.34,all*.45));\n' +
    'vec3 c=mix(dark,lit,day);float grain=fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5;o=vec4(c+grain/200.,1);}'; // the grain hides the steps between dark shades
  function light() {
    var gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, powerPreference: 'low-power' }), u, m = null, on = moves() ? 0 : 1, boxes = [];
    if (!gl || !(u = program(gl, LIGHT))) return null;
    function look() { // what stands in the light: the cards, and the tiles of pinned sites
      var h = innerHeight, bare = document.getElementById('home').dataset.frame === 'none', seen = [];
      [].forEach.call(document.querySelectorAll('#home .card, #home .pins:is(.is-icons, .is-circles, .is-dial, .is-shields, .is-crates) .pin .ico, #home .pins:is(.is-chips, .is-tiles, .is-covers) .pin'), function (n) {
        if (n.closest('.lifted') || bare && n.classList.contains('card') || n.parentElement.closest('#home .card')) return;
        if (n.closest('.add')) return;
        var r = n.getBoundingClientRect(); if (r.width > 8 && r.height > 8 && r.bottom > -300 && r.top < h + 300) seen.push([r.left + 2, r.top + 2, r.right - 2, r.bottom - 2]);
      });
      boxes = seen.slice(0, BOXES); dirty = false;
    }
    return {
      draw: function (dt) {
        var still = !moves(), w = canvas.clientWidth, h = canvas.clientHeight, small = 2, rest = { x: w * .8, y: h * .16 }, to = aim.seen && !still ? aim : rest;
        size(1 / small); if (dirty) look();
        if (!m) m = still ? { x: rest.x, y: rest.y } : { x: w * .55, y: -60 };
        if (still) { on = 1; m.x = rest.x; m.y = rest.y; } else { on += (1 - on) * near(4, dt); m.x += (to.x - m.x) * near(9, dt); m.y += (to.y - m.y) * near(9, dt); }
        var flat = new Float32Array(BOXES * 4); boxes.forEach(function (b, i) { flat.set(b, i * 4); });
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform2f(u('view'), canvas.height ? canvas.width * small : w, canvas.height * small); gl.uniform1f(u('px'), small); gl.uniform1f(u('day'), day() ? 1 : 0); gl.uniform1f(u('far'), Math.max(620, Math.min(1500, Math.hypot(w, h) * .62)));
        gl.uniform3fv(u('lamp'), [m.x, m.y, on, w * .06, h * .86, .8 * on]); gl.uniform4fv(u('box'), flat); gl.uniform1i(u('count'), boxes.length);
        rgb(gl, u('page'), col.page); gl.uniform3fv(u('tint'), col.a.concat(col.b).map(function (v) { return v / 255; }));
        gl.drawArrays(gl.TRIANGLES, 0, 3);
        if (still) return false;
        if (on > .997) on = 1;
        return on < 1 || Math.hypot(to.x - m.x, to.y - m.y) > .3;
      }
    };
  }

  // ───────────── the ones that draw themselves ─────────────
  function ease(t) { return t <= 0 ? 0 : t >= 1 ? 1 : t < .5 ? 2 * t * t : 1 - Math.pow(2 - 2 * t, 2) / 2; }
  /* A line knows its points and draws only the new ones, so a frame costs next to nothing. shade(i) = its color at a point. */
  function line(pts, wide, shade, at, dur) {
    var done = 0, n = pts.length / 2;
    return { end: at + dur, step: function (x, t) {
      var to = Math.floor(ease((t - at) / dur) * (n - 1)); if (to <= done) return;
      x.lineWidth = wide; x.lineCap = x.lineJoin = 'round';
      for (var i = done; i < to;) {
        var c = shade(i); x.strokeStyle = c; x.beginPath(); x.moveTo(pts[i * 2], pts[i * 2 + 1]);
        do { i++; x.lineTo(pts[i * 2], pts[i * 2 + 1]); } while (i < to && shade(i) === c);
        x.stroke();
      }
      done = to;
    } };
  }
  function ramp(a, b, k, n) { var out = []; for (var i = 0; i < n; i++) out.push(css(mix(col.page, mix(a, b, i / (n - 1)), k))); return out; }
  var PATTERNS = {
    // two ribbons of lines, each one a little further from one curve to another
    waves: function (w, h, rnd) {
      var out = [], many = w < 700 ? 24 : 38, k = day() ? .42 : .4, two = ramp(col.a, col.b, k, many), back = rnd() < .5;
      function curve(mid, high) { var s = [0, 1, 2].map(function (i) { return [high * (.75 + rnd() * .5) / (i * 1.3 + 1), (i + .5 + rnd() * .7) * Math.PI * 2 / Math.max(w, 900), rnd() * 6.283]; }); return function (x) { return s.reduce(function (y, q) { return y + q[0] * Math.sin(q[1] * x + q[2]); }, mid); }; }
      [[.2 + rnd() * .12, .1], [.72 + rnd() * .1, .14]].forEach(function (r, nth) {
        var a = curve(h * r[0], h * (.08 + rnd() * .06)), b = curve(h * (r[0] + .06 + rnd() * .1), h * (r[1] + rnd() * .1)), left = back === !nth;
        for (var i = 0; i < many; i++) {
          var pts = [], t = i / (many - 1), c = two[nth ? many - 1 - i : i];
          for (var x = -12; x <= w + 12; x += 8) { var X = left ? w - x : x; pts.push(X, a(X) * (1 - t) + b(X) * t); }
          out.push(line(pts, i % 6 ? 1 : 1.8, function (c) { return function () { return c; }; }(c), nth * 260 + i * 26, 1500));
        }
      });
      return out;
    },
    // a net with a few weights lying in it
    net: function (w, h, rnd) {
      var out = [], gap = w < 700 ? 30 : 40, wells = [], plain = mix(col.page, col.text, day() ? .15 : .14), lit = [], over = gap * 4, n = w < 700 ? 2 : 3, side = rnd() < .5 ? 0 : 1;
      for (var i = 0; i < n; i++) wells.push({ x: w * ((i + side) % 2 ? .78 + rnd() * .16 : .06 + rnd() * .16), y: h * (.14 + (i + rnd() * .7) / n * .8), r: Math.min(w * .3, 150 + rnd() * 130), s: rnd() < .72 ? .62 + rnd() * .22 : -.5, c: i % 2 ? col.b : col.a });
      wells.forEach(function (q) { var a = []; for (var i = 0; i < 9; i++) a.push(css(mix(plain, mix(col.page, q.c, .72), i / 8))); lit.push(a); });
      plain = css(plain);
      function put(x, y, pts, shades) {
        var X = x, Y = y, best = 0, c = plain;
        wells.forEach(function (q, i) { var dx = q.x - x, dy = q.y - y, g = Math.exp(-(dx * dx + dy * dy) / (q.r * q.r)); X += dx * g * q.s; Y += dy * g * q.s; if (g > best) { best = g; c = g < .06 ? plain : lit[i][Math.round(Math.min(1, g * 1.3) * 8)]; } });
        pts.push(X, Y); shades.push(c);
      }
      function run(along, at, flip) {
        var pts = [], shades = [], far = along ? w : h;
        for (var t = -over; t <= far + over; t += 7) { var q = flip ? far - t : t; if (along) put(q, at, pts, shades); else put(at, q, pts, shades); }
        out.push(line(pts, 1, function (i) { return shades[i]; }, Math.abs(at - (along ? h : w) / 2) / (along ? h : w) * 1300 + (along ? 200 : 0), 1300));
      }
      for (var y = gap / 2 - over, j = 0; y < h + over; y += gap, j++) run(true, y, j % 2);
      for (var x = (w % gap) / 2 - over, k = 0; x < w + over; x += gap, k++) run(false, x, k % 2);
      return out;
    },
    // discs, arcs and stripes on a grid, as on an old book cover; fewer of them where the blocks stand
    retro: function (w, h, rnd) {
      var nx = Math.max(4, Math.round(w / 118)), s = w / nx, ny = Math.ceil(h / s), k = day() ? .34 : .3, out = [];
      var ink = [col.a, col.b, mix(col.a, col.b, .5)].map(function (c) { return css(mix(col.page, c, k)); }).concat([css(mix(col.page, col.text, .11)), css(mix(col.page, col.a, k * .5))]);
      function pick(not) { var c; do c = ink[Math.floor(rnd() * ink.length)]; while (c === not); return c; }
      var SHAPES = [
        function (x, p, a) { x.fillStyle = a; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, s * p, 0, Math.PI / 2); x.fill(); },
        function (x, p, a, b) { x.fillStyle = a; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, s * p, 0, Math.PI / 2); x.fill(); x.fillStyle = b; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, s * .5 * p, 0, Math.PI / 2); x.fill(); },
        function (x, p, a) { x.strokeStyle = a; x.lineWidth = s / 10; x.lineCap = 'butt'; for (var i = 0; i < 5; i++) { x.beginPath(); x.arc(0, 0, s * (i * .2 + .1) - s * .0, 0, Math.PI / 2 * p); x.stroke(); } },
        function (x, p, a, b) { x.fillStyle = a; x.beginPath(); x.arc(s / 2, 0, s / 2, 0, Math.PI * p); x.lineTo(s / 2, 0); x.fill(); x.fillStyle = b; x.beginPath(); x.arc(s / 2, s, s / 2, Math.PI, Math.PI * (1 + p)); x.lineTo(s / 2, s); x.fill(); },
        function (x, p, a) { x.fillStyle = a; for (var i = 0; i < 5; i++) x.fillRect(0, s * (i * .2 + .05), s * p, s * .1); },
        function (x, p, a) { x.fillStyle = a; x.beginPath(); x.moveTo(0, 0); x.lineTo(s * p, 0); x.lineTo(0, s * p); x.fill(); },
        function (x, p, a, b) { x.fillStyle = a; x.beginPath(); x.arc(s / 2, s / 2, s * .5 * p, 0, 7); x.fill(); x.fillStyle = b; x.beginPath(); x.arc(s / 2, s / 2, s * .22 * p, 0, 7); x.fill(); },
        function (x, p, a) { x.fillStyle = a; for (var i = 0; i < 16; i++) { x.beginPath(); x.arc(s * (i % 4 + .5) / 4, s * (Math.floor(i / 4) + .5) / 4, s * .045 * p, 0, 7); x.fill(); } }
      ];
      var set = SHAPES.slice().sort(function () { return rnd() - .5; }).slice(0, 5), corner = Math.floor(rnd() * 4), page = 430; // five kinds at a time, so each picture has a character
      for (var j = 0; j < ny; j++) for (var i = 0; i < nx; i++) (function () {
        var X = i * s, Y = j * s, aside = Math.abs(X + s / 2 - w / 2) > page, much = aside ? .78 : w < 900 ? .5 : .3;
        if (rnd() > much) return;
        var a = pick(), b = pick(a), draw = set[Math.floor(rnd() * set.length)], turn = Math.floor(rnd() * 4), at = Math.hypot(corner % 2 ? nx - i : i, corner > 1 ? ny - j : j) * 95 + rnd() * 260, done = 0;
        out.push({ end: at + 620, step: function (x, t) {
          var p = ease((t - at) / 620); if (p <= done) return; done = p;
          x.save(); x.beginPath(); x.rect(X, Y, s, s); x.clip(); x.clearRect(X, Y, s, s); x.translate(X + s / 2, Y + s / 2); x.rotate(turn * Math.PI / 2); x.translate(-s / 2, -s / 2); draw(x, p, a, b); x.restore();
        } });
      })();
      return out;
    }
  };
  function pattern(name) {
    var x = canvas.getContext('2d'), seed = 0, parts = null, t = 0, end = 0;
    function fresh() { seed = 1 + Math.floor(Math.random() * 2147483645); parts = null; t = 0; }
    fresh();
    return {
      drawn: true,
      again: function () { fresh(); wake(); },
      recolor: function () { parts = null; }, // the same picture in new colors, at once
      draw: function (dt) {
        var dpr = Math.min(2, devicePixelRatio || 1), was = parts, wide = canvas.width, tall = canvas.height;
        if (size(dpr) && wide > 1 && t > 0 && (wide !== canvas.width || tall !== canvas.height)) parts = null;
        if (!parts) {
          var rnd = random(seed); rnd(); rnd();
          x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, canvas.clientWidth, canvas.clientHeight);
          parts = PATTERNS[name](canvas.clientWidth, canvas.clientHeight, rnd); end = parts.reduce(function (m, p) { return Math.max(m, p.end); }, 0);
          if (was || t > 0 || !moves()) t = end;
        }
        if (!moves()) t = end;
        t = Math.min(end, t + dt * 1000); parts.forEach(function (p) { p.step(x, t); });
        return t < end;
      }
    };
  }

  // ───────────── what the page wears ─────────────
  var MAKE = { relief: relief, light: light, waves: pattern, net: pattern, retro: pattern }, INSTEAD = { relief: 'topo', light: 'glow' };
  function start() {
    if (canvas) canvas.remove(); cancelAnimationFrame(raf); raf = 0; last = 0; painter = null; canvas = null; dirty = true;
    if (!kind) return;
    canvas = document.createElement('canvas'); canvas.className = 'live'; canvas.setAttribute('aria-hidden', 'true'); body.appendChild(canvas);
    if (!col) col = colors();
    painter = MAKE[kind](kind);
    if (!painter) { canvas.remove(); canvas = null; body.dataset.back = INSTEAD[kind]; return; } // no graphics card to ask: its still cousin
    canvas.addEventListener('webglcontextlost', function (e) { e.preventDefault(); cancelAnimationFrame(raf); raf = 0; });
    canvas.addEventListener('webglcontextrestored', start);
    if (moves()) wake(); else if (!document.hidden) painter.draw(0); // still: there with the first paint
  }
  function changed() { dirty = true; wake(); }
  function repaint() { if (!painter) return; col = colors(); if (painter.recolor) painter.recolor(); changed(); }
  function follow(x, y) { aim.x = x; aim.y = y; aim.on = aim.seen = true; if (painter && !painter.drawn && moves()) wake(); }
  function leave() { aim.on = false; if (painter && !painter.drawn) wake(); }

  var quiet = { passive: true };
  window.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') follow(e.clientX, e.clientY); }, quiet);
  root.addEventListener('pointerleave', leave, quiet);
  ['touchstart', 'touchmove'].forEach(function (n) { window.addEventListener(n, function (e) { follow(e.touches[0].clientX, e.touches[0].clientY); }, quiet); }); // these go on while the page scrolls, pointer events don't
  ['touchend', 'touchcancel'].forEach(function (n) { window.addEventListener(n, leave, quiet); });
  window.addEventListener('pointerdown', function (e) { if (painter && painter.ripple && moves()) { painter.ripple(e.clientX, e.clientY); wake(); } }, quiet);
  document.addEventListener('dblclick', function (e) { if (/^(HTML|BODY|MAIN)$/.test(e.target.tagName) || e.target.matches('.home, .hrow')) again(); });
  function again() { // another one of the same kind
    if (!painter || !painter.again) return;
    if (!moves()) { painter.again(); return; }
    var c = canvas; c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out' }).onfinish = function () { if (c === canvas && painter) painter.again(); };
  }
  window.addEventListener('scroll', function () { if (kind === 'light') changed(); }, quiet);
  window.addEventListener('resize', changed);
  new ResizeObserver(function () { if (kind === 'light') changed(); }).observe(document.getElementById('home'));
  document.addEventListener('visibilitychange', function () {
    if (!painter) return;
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; last = 0; aim.on = false; canvas.width = canvas.height = 1; if (painter.recolor) painter.recolor(); return; }
    if (painter.back && moves()) painter.back();
    if (painter.draw(0)) wake(); // drawn before the page is seen again
  });
  new MutationObserver(repaint).observe(root, { attributes: true, attributeFilter: ['data-theme', 'data-skin', 'data-motion', 'style'] });
  document.addEventListener('load', function (e) { if (e.target.tagName === 'LINK') repaint(); }, true); // a theme's stylesheet has come

  window.SidearmLive = {
    /** Puts a live backdrop on the page, '' = none. The same one again: the page has changed, look at its blocks anew. */
    wear: function (k) { k = MAKE[k] ? k : ''; if (k === kind) { if (k && !painter) body.dataset.back = INSTEAD[k]; else if (k === 'light') changed(); return; } kind = k; col = null; start(); },
    again: again,
    running: function () { return !!raf; }
  };
})();
