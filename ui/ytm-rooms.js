// ───────────── C, D, E · the scope, the cinema and the cassette ─────────────
// Part of ui/ytm.js: the app pastes this file into it at SIDEARM_YTM_ROOMS, so it shares everything there.
// A room is what lookShell() shows in place of its own five forms: it builds the scene, stands the queue in it, and
// gets the same buttons, line to wind by, search and drawer. Its class names start with z-, away from the shell's.
// The still parts are painted once on canvases; only places and see-through-ness change while it plays.

const ROOM0 = {
  cinema: { form: 'hall', scr: 'film', sub: true, velvet: 'wine', gap: 'curtain', light: true },
  scope: { form: 'scope', see: 'field', ret: 'mil', rcol: 'red', rad: 'green', gls: 'day', gap: 'shot', sub: true, sway: true, awn: 'red' },
  radio: { form: 'deck', body: 'black', boom: 'silver', table: 'wood', shell: 'clear', lab: 'art', vfd: 'teal', sub: true, gap: 'eject' }
};
const ROOM_FORMS = {
  cinema: [
    ['hall', 'Hall'],
    ['plan', 'Seat plan'],
    ['drive', 'Drive-in']
  ],
  scope: [
    ['scope', 'Optics'],
    ['tir', 'Shooting gallery'],
    ['radar', 'Radar']
  ],
  radio: [
    ['deck', 'Deck'],
    ['boom', 'Boombox'],
    ['card', 'Handwritten card']
  ]
};
try {
  CSS.registerProperty({ name: '--z-turn', syntax: '<angle>', inherits: false, initialValue: '0turn' });
} catch (e) {} // the countdown's hand; it is there already on a second look
const rcfg = JSON.parse(JSON.stringify(ROOM0)),
  ROOMS = {};

// ── what the rooms share

/** Elements out of a template. YouTube's pages take no innerHTML, so the few tags the rooms use are read here. */
function html(text) {
  const top = document.createDocumentFragment(),
    open = [top],
    tags = /<\/[\w-]+>|<([\w-]+)((?:\s+[\w:-]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = tags.exec(text))) {
    const into = open[open.length - 1];
    if (m[4] !== undefined) into.append(m[4]);
    else if (!m[1]) {
      if (open.length > 1) open.pop();
    } else {
      const n = m[1] === 'svg' || into.namespaceURI === NS ? document.createElementNS(NS, m[1]) : document.createElement(m[1]);
      for (const a of m[2].matchAll(/([\w:-]+)(?:="([^"]*)")?/g)) {
        if (a[1] === 'style') n.style.cssText = a[2];
        else n.setAttribute(a[1], a[2] || '');
      }
      into.append(n);
      if (!m[3] && m[1] !== 'br') open.push(n);
    }
  }
  return top;
}
function urlOf(u) {
  return 'url("' + String(u || '').replace(/["\\\n]/g, '') + '")';
}
function small(x, px) {
  return (x.big || x.art || '').replace(/=w\d+-h\d+(-[^?]*)?$/, '=w' + px + '-h' + px + '-l90-rj');
}
/** A song's cover as a plain box. */
function coverOf(x, cls, px) {
  const n = el('div', 'cover z-art ' + (cls || ''));
  if (x && (x.art || x.big)) n.style.backgroundImage = urlOf(small(x, px || 226));
  return n;
}
function colors() {
  return [col.c1, col.c2, col.c3];
}
/** A color of its own for a song whose cover hasn't been read: the same every time. */
function hueOf(id) {
  let h = 7;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return hex(h % 360, 0.45 + ((h >>> 9) % 20) / 100, 0.42 + ((h >>> 14) % 16) / 100);
}
const calm = () => motion !== 'full';

const hx = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
const mx = (a, b, k) => {
  a = hx(a);
  b = hx(b);
  return (
    '#' +
    a
      .map((x, i) =>
        Math.round(x + (b[i] - x) * k)
          .toString(16)
          .padStart(2, '0')
      )
      .join('')
  );
};
const rnd = x => () => (x = (x * 16807) % 2147483647) / 2147483647;
const cl = x => clamp(x, 0, 1),
  sm = x => {
    x = cl(x);
    return x * x * (3 - 2 * x);
  };
const poly = (c, p, f) => {
    c.beginPath();
    p.forEach((q, i) => (i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1])));
    c.closePath();
    if (f) {
      c.fillStyle = f;
      c.fill();
    }
  },
  lg = (c, x, y, X, Y, ...st) => {
    const q = c.createLinearGradient(x, y, X, Y);
    st.forEach(z => q.addColorStop(z[0], z[1]));
    return q;
  },
  glow = (c, x, y, rx, ry, col, a) => {
    c.save();
    c.translate(x, y);
    c.scale(1, ry / rx);
    const q = c.createRadialGradient(0, 0, 0, 0, 0, rx),
      h = hx(col).join();
    [
      [0, 1],
      [0.15, 0.72],
      [0.35, 0.38],
      [0.6, 0.13],
      [1, 0]
    ].forEach(([o, k]) => q.addColorStop(o, `rgba(${h},${k * a})`));
    c.fillStyle = q;
    c.fillRect(-rx, -rx, 2 * rx, 2 * rx);
    c.restore();
  };

/** The queue as the rooms see it: what plays and what comes after. A new order counts at once, before the page has caught up. */
let pend = null;
function coming(raw) {
  const all = queue(),
    seen = {};
  let at = -1;
  all.forEach((x, i) => {
    const n = (seen[x.id] = (seen[x.id] || 0) + 1);
    x.k = x.id + (n > 1 ? '#' + n : '');
    x.at = i;
    x.s = secs(x.len);
    if (x.sel) at = i;
  });
  if (tk.id && (at < 0 || all[at].id !== tk.id)) {
    let j = all.findIndex((x, i) => i >= at && x.id === tk.id);
    if (j < 0) j = all.findIndex(x => x.id === tk.id);
    if (j >= 0) at = j;
  }
  let next = all.slice(at + 1);
  if (pend && !raw) {
    const now = next.map(x => x.k),
      done = pend.out ? !now.includes(pend.out) : pend.keys.every((k, i) => now[i] === k);
    if (done || Date.now() > pend.till) pend = null;
    else if (pend.out) next = next.filter(x => x.k !== pend.out);
    else {
      const first = pend.keys.map(k => next.find(x => x.k === k)).filter(Boolean);
      next = first.concat(next.filter(x => !first.includes(x)));
    }
  }
  return { all, at, next, key: tk.id + ':' + next.map(x => x.k).join() };
}
/** These songs come next, in this order. */
function comeNext(keys) {
  if (!qState()) {
    note(L('The queue can\u2019t be sorted right now'));
    pend = null;
    return false;
  }
  const c = coming(true),
    cur = c.next.map(x => x.k);
  keys.forEach((k, i) => {
    const j = cur.indexOf(k);
    if (j < 0 || j === i) return;
    moveItem(c.at + 1 + j, c.at + 1 + i);
    cur.splice(i, 0, cur.splice(j, 1)[0]);
  });
  pend = { keys: keys.slice(), till: Date.now() + 1500 };
  return true;
}
/** Plays a waiting song without passing by the ones in front of it: they stay next. */
function playNow(k) {
  const c = coming(true),
    x = c.next.find(y => y.k === k);
  if (!x) return;
  if (c.next[0] === x) next();
  else if (qState() && comeNext([k])) setTimeout(next, 120);
  else playItem(x);
}
function takeOut(k, node) {
  const c = coming(true),
    x = c.next.find(y => y.k === k),
    st = x && oneList();
  if (!st) return;
  const item = st.q.items[x.at];
  dropItem(x.at);
  pend = { out: k, till: Date.now() + 1500 };
  node.querySelectorAll('.z-undo').forEach(n => n.remove());
  const b = el('button', 'z-undo', null, {
    type: 'button',
    text: L('\u201C{1}\u201D is out. Put it back', brief(x.title)),
    on: {
      click: () => {
        b.remove();
        pend = null;
        try {
          const z = qState();
          z.n.dispatch({ type: 'ADD_ITEMS', payload: { nextQueueItemId: z.q.nextQueueItemId, index: Math.min(x.at, z.q.items.length), items: [item], shuffleEnabled: false, shouldAssignIds: true } });
        } catch (e) {
          fail(e);
        }
        soon();
      }
    }
  });
  node.append(b);
  setTimeout(() => b.remove(), 6000);
}

function brief(t) {
  return t.length > 40 ? clip(t, 38).trim() + '\u2026' : t;
}

/** One hand on the scene: find(e) says what it took ({ now, lift, move, end, click }), and everything drags the same way. */
function hands(node, find) {
  let h = null;
  const grip = e => {
    try {
      node.setPointerCapture(e.pointerId);
    } catch (x) {}
  };
  node.addEventListener('pointerdown', e => {
    if (e.button || h) return;
    const x = find(e);
    if (!x) return;
    h = x;
    h.x = e.clientX;
    h.y = e.clientY;
    h.on = !!h.now;
    if (h.on) {
      e.preventDefault();
      grip(e);
      if (h.lift) h.lift(e);
      if (h.move) h.move(0, 0, e);
    }
  });
  node.addEventListener('pointermove', e => {
    if (!h) return;
    const dx = e.clientX - h.x,
      dy = e.clientY - h.y;
    if (!h.on) {
      if (Math.hypot(dx, dy) < 7) return;
      h.on = true;
      grip(e);
      if (h.lift) h.lift(e);
    }
    if (h.move) h.move(dx, dy, e);
  });
  const up = (e, ok) => {
    if (!h) return;
    const x = h;
    h = null;
    if (x.on) {
      if (x.end) x.end(ok, e.clientX - x.x, e.clientY - x.y);
    } else if (ok && x.click) x.click(e);
  };
  node.addEventListener('pointerup', e => up(e, true));
  node.addEventListener('pointercancel', e => up(e, false));
  return () => !!(h && h.on);
}
/** A drag along something that winds the song: at(e) gives the place in it, 0 to 1. */
function winder(at) {
  let f = 0;
  return {
    now: true,
    move: (dx, dy, e) => {
      if (!dur()) return;
      f = at(e, dx, dy);
      scrubTo(f);
      note(time(shown()) + ' / ' + time(dur()));
    },
    end: ok => {
      const to = f * dur();
      scrubTo(null);
      if (ok && dur()) seek(to);
    }
  };
}
/** Calls step(seconds) for every picture while it says there is more to come. */
function motor(node, step) {
  let raf = 0,
    last = 0;
  const run = t => {
    raf = 0;
    if (!node.isConnected || document.hidden || stage.hidden) return;
    const d = Math.min(0.05, (t - last) / 1000);
    last = t;
    let more = false;
    try {
      more = step(d);
    } catch (e) {
      fail(e);
      return;
    }
    if (more) raf = requestAnimationFrame(run);
  };
  return () => {
    if (motion === 'off') {
      step(9);
      return;
    }
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(run);
    }
  };
}
/** The big parts every painter needs, for one room. */
function brushes(H) {
  const $ = q => H.inn.querySelector(q),
    $$ = q => H.inn.querySelectorAll(q),
    all = (q, f) => $$(q).forEach(f);
  const cvs = (q, w, h, k, read) => {
    const c = $(q);
    c.width = Math.round(w * k);
    c.height = Math.round(h * k);
    const x = c.getContext('2d', { willReadFrequently: !!read });
    x.setTransform(k, 0, 0, k, 0, 0);
    return x;
  };
  return { $, $$, all, cvs };
}

// ───────────── the cinema: the coming songs sit in the seats ─────────────

ROOMS.cinema = function (H) {
  const O = H,
    s = H.cfg,
    { $, $$, all, cvs } = brushes(H);
  let nar = false,
    GEO = null,
    IMG = null,
    imgOf = '',
    hold = 0,
    was = null,
    was0 = null,
    wasOn = null,
    key = '',
    cap = 0,
    first = true;
  let seats = [],
    discs = {},
    songs = {},
    busy = () => false; // seats[place] = a song's key; the first places are the ones by the screen
  const CAR =
    '<svg class="z-car" viewBox="0 0 100 100"><path d="M22 46q3-22 10-24h36q7 2 10 24z" fill="#14121a"/><path d="M27 43q2-14 7-16h32q5 2 7 16z" fill="#4c5674"/><path d="M12 46h76q5 2 5 9v24H7V55q0-7 5-9z" fill="var(--k)"/><path d="M12 46h76q3 1 4 5H8q1-4 4-5z" fill="#fff4"/><path d="M7 74h86v7H7z" fill="#0008"/><path d="M11 81h15v9H11zM74 81h15v9H74z" fill="#0c0b10"/><path class="z-tl" d="M9 55h13v11H9zM78 55h13v11H78z"/><rect x="37" y="80" width="26" height="9" rx="1.5" fill="#f4f1ea"/><text x="50" y="87" font-size="7.5" text-anchor="middle" font-family="Arial,sans-serif" font-weight="700" fill="#17141c"></text></svg>';
  const line = () => seats.filter(k => k !== undefined);

  // ── the hall itself, painted once
  const VEL = { wine: ['#a02a38', '#4f0f1a'], blue: ['#33508f', '#131f42'] },
    vel = () => VEL[s.velvet] || [mx(col.c1, '#000000', 0.25), mx(col.c2, '#000000', 0.35)];
  const fl0 = (G, x, z) => [G.w / 2 + x * z, G.vy + G.gy * z],
    ce0 = (G, x, z) => [G.w / 2 + x * z, G.vy - G.ch * z];
  const strip0 = (G, x, X, z, Z) => [fl0(G, x, z), fl0(G, X, z), fl0(G, X, Z), fl0(G, x, Z)];
  function edges(G) {
    const z = [];
    for (let r = 0; r < G.R; r++) z.push(r ? (G.z[r - 1] + G.z[r]) / 2 : G.z[0] - (G.z[1] - G.z[0]) * 0.5);
    z.push(G.z[G.R - 1] * 1.13);
    z.push(1.9);
    return z;
  }
  function hall(c, G, L) {
    const { w, h, S, E, zf } = G,
      k = (a, b) => (L ? b : a),
      [v1, v2] = vel();
    c.fillStyle = '#050407';
    c.fillRect(0, 0, w, h);
    /* the ceiling, with a cove of light around it */
    const zn = 2.2;
    poly(c, [ce0(G, -E, zf), ce0(G, E, zf), ce0(G, E, zn), ce0(G, -E, zn)], k('#0a080c', '#4a3128'));
    const yc = G.vy - G.ch * zf,
      yf = G.vy + G.gy * zf,
      xl = w / 2 - E * zf,
      xr = w / 2 + E * zf;
    /* the wall with the screen: pleated cloth */
    c.fillStyle = k('#0b080d', '#3b1d22');
    c.fillRect(xl, yc, xr - xl, yf - yc);
    for (let x = xl; x < xr; x += 9) {
      c.fillStyle = lg(c, x, 0, x + 9, 0, [0, k('#ffffff05', '#ffffff14')], [0.5, '#0000'], [1, k('#0004', '#0006')]);
      c.fillRect(x, yc, 9, yf - yc);
    }
    if (L) {
      c.fillStyle = lg(c, 0, yc, 0, yf, [0, '#ffc98a55'], [0.5, '#ffc98a11'], [1, '#0005']);
      c.fillRect(xl, yc, xr - xl, yf - yc);
    }
    /* the side walls: panels, a wooden foot, lamps */
    const D = 7,
      dz = i => 1 / (1 / zf + ((1 / 1.55 - 1 / zf) * i) / D);
    for (const m of [-1, 1])
      for (let i = 0; i < D; i++) {
        const a = dz(i),
          b = dz(i + 1),
          W = z => w / 2 + m * E * z,
          y = (z, f) => G.vy - G.ch * z + (G.ch + G.gy) * z * f,
          P4 = (z, Z, f, F) => [
            [W(z), y(z, f)],
            [W(Z), y(Z, f)],
            [W(Z), y(Z, F)],
            [W(z), y(z, F)]
          ];
        poly(c, P4(a, b, 0, 1), k('#0e0a11', '#5b2c2b'));
        const g1 = a + (b - a) * 0.1,
          g2 = b - (b - a) * 0.1;
        poly(c, P4(g1, g2, 0.06, 0.7), lg(c, W(g1), 0, W(g2), 0, [0, k('#17111a', '#81423a')], [1, k('#110c14', '#6a342f')]));
        poly(c, P4(a, b, 0.76, 1), k('#0b0709', '#3f2417'));
        poly(c, P4(a, b, 0.75, 0.765), k('#1d1512', '#a87545'));
        poly(c, P4(b - (b - a) * 0.05, b, 0, 1), '#0006');
      }
    /* the floor goes down to the screen in steps */
    poly(c, strip0(G, -E, E, zf, 1.9), lg(c, 0, yf, 0, h, [0, k('#0c0910', '#3a1c20')], [1, k('#080609', '#2a1418')]));
    const Z = edges(G);
    for (let r = 0; r < Z.length - 1; r++) {
      const y0 = fl0(G, 0, Z[r])[1],
        y1 = fl0(G, 0, Z[r + 1])[1];
      poly(c, strip0(G, -E, E, Z[r], Z[r + 1]), lg(c, 0, y0, 0, y1, [0, k('#17121a', '#60302f')], [0.16, k('#110d14', '#47232a')], [1, k('#070508', '#200f13')]));
      c.strokeStyle = k('#2c242b', '#a8705099');
      c.lineWidth = Math.max(1, S * 0.022 * Z[r]);
      c.beginPath();
      c.moveTo(...fl0(G, -E, Z[r]));
      c.lineTo(...fl0(G, E, Z[r]));
      c.stroke();
    }
    /* the aisle: a runner and small lights along its steps */
    const aw = G.aw;
    if (aw) {
      const zz = [zf, ...Z];
      poly(c, strip0(G, -aw, aw, zf, 1.9), lg(c, 0, yf, 0, h, [0, k(mx(v2, '#000000', 0.72), mx(v1, '#000000', 0.15))], [1, k(mx(v2, '#000000', 0.82), v2)]));
      for (let i = 0; i < zz.length - 1; i++)
        for (let j = 0; j < 2; j++) {
          const z = zz[i] + ((zz[i + 1] - zz[i]) * j) / 2,
            z2 = z + (zz[i + 1] - zz[i]) * 0.5,
            y = fl0(G, 0, z)[1],
            Y = fl0(G, 0, z2)[1];
          poly(c, strip0(G, -aw, aw, z, z2), lg(c, 0, y, 0, Y, [0, '#ffffff1c'], [0.2, '#0000'], [1, '#0007']));
        }
      for (const m of [-1, 1]) poly(c, [fl0(G, m * aw * 0.9, zf), fl0(G, m * aw * 0.96, zf), fl0(G, m * aw * 0.96, 1.9), fl0(G, m * aw * 0.9, 1.9)], k('#6b522955', '#e0b56acc'));
    }
    if (!L) {
      const N = 9;
      for (let i = 0; i <= N; i++) {
        const z = 1 / (1 / zf + ((1 / 1.25 - 1 / zf) * i) / N);
        for (const m of [-1, 1]) {
          if (aw) {
            const q = fl0(G, m * aw * 1.02, z);
            glow(c, q[0], q[1], S * 0.34 * z, S * 0.13 * z, '#ffb45e', 0.6);
            glow(c, q[0], q[1], S * 0.05 * z, S * 0.035 * z, '#fff0cf', 1);
          }
          const p = fl0(G, m * E * 0.985, z);
          glow(c, p[0], p[1], S * 0.3 * z, S * 0.12 * z, '#ffb45e', 0.34);
        }
      }
    }
    /* under the seats */
    G.L.forEach(q => {
      const z = q.z,
        y = q.y + S * z * 0.44;
      glow(c, q.x, y, S * z * 0.75, S * z * 0.22, '#000000', k(0.8, 0.85));
    });
  }
  function lamps(c, G) {
    const { w, h, E, zf, S } = G,
      D = 7,
      dz = i => 1 / (1 / zf + ((1 / 1.55 - 1 / zf) * i) / D);
    for (const m of [-1, 1])
      for (let i = 0; i < D; i++) {
        const z = 1 / ((1 / dz(i) + 1 / dz(i + 1)) / 2),
          x = w / 2 + m * E * z,
          H = (G.ch + G.gy) * z,
          y = G.vy - G.ch * z + H * 0.42;
        glow(c, x, y - H * 0.16, H * 0.16, H * 0.3, '#ffb765', 0.75);
        glow(c, x, y + H * 0.16, H * 0.15, H * 0.28, '#ffa84f', 0.6);
        glow(c, x, y, H * 0.05, H * 0.05, '#fff3d8', 1);
        glow(c, x - m * H * 0.1, y + H * 0.55, H * 0.5, H * 0.14, '#ffb765', 0.28);
      }
    glow(c, w / 2, G.vy - G.ch * zf, E * zf * 1.25, h * 0.2, '#ffce8f', 0.6);
    glow(c, w / 2, h * 0.62, w * 0.62, h * 0.4, '#ffb870', 0.16);
  }
  /* what the picture's own light can reach: bright = catches it */
  function reach(c, G) {
    const { w, h, S, E, zf } = G,
      yf = G.vy + G.gy * zf;
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    if (s.form === 'drive') {
      c.fillStyle = lg(c, 0, G.hz, 0, h, [0, '#444'], [0.18, '#9a9a9a'], [0.55, '#4a4a4a'], [1, '#0c0c0c']);
      c.fillRect(0, G.hz, w, h);
      c.globalCompositeOperation = 'multiply';
      c.fillStyle = lg(c, 0, 0, w, 0, [0, '#000'], [0.25, '#ccc'], [0.5, '#fff'], [0.75, '#ccc'], [1, '#000']);
      c.fillRect(0, 0, w, h);
      c.globalCompositeOperation = 'source-over';
    } else {
      c.fillStyle = '#3a3a3a';
      c.fillRect(w / 2 - E * zf, 0, 2 * E * zf, yf);
      for (const m of [-1, 1]) {
        const x = z => w / 2 + m * E * z;
        poly(
          c,
          [
            [x(zf), 0],
            [x(1.9), 0],
            [x(1.9), h],
            [x(zf), yf]
          ],
          lg(c, x(zf), 0, x(1.25), 0, [0, '#585858'], [0.4, '#262626'], [1, '#0b0b0b'])
        );
        for (let i = 1; i < 7; i++) {
          const z = 1 / (1 / zf + ((1 / 1.55 - 1 / zf) * i) / 7);
          c.fillStyle = '#0008';
          c.fillRect(x(z) - 1.5 * z, 0, 3 * z, h);
        }
      }
      poly(c, strip0(G, -E, E, zf, 1.9), lg(c, 0, yf, 0, h, [0, '#9a9a9a'], [0.3, '#454545'], [1, '#070707']));
      edges(G)
        .slice(0, -1)
        .forEach((z, r) => {
          const y = fl0(G, 0, z)[1],
            Y = fl0(G, 0, z * 1.09)[1];
          poly(c, strip0(G, -E, E, z, z * 1.09), lg(c, 0, y, 0, Y, [0, `rgba(255,255,255,${0.5 - 0.1 * r})`], [0.25, 'rgba(255,255,255,.06)'], [1, '#fff0']));
        });
    }
    /* every seat (or car) throws a shadow away from the screen */
    c.filter = 'blur(4px)';
    G.L.forEach((q, p) => {
      if (s.form === 'drive' && seats[p] === undefined) return;
      const z = q.z,
        xh = (q.x - w / 2) / z,
        W = S * (s.form === 'drive' ? 0.4 : 0.47),
        z1 = z * (s.form === 'drive' ? 1.02 : 0.985),
        z2 = z * 1.3;
      const y = fl0(G, 0, z1)[1],
        Y = fl0(G, 0, z2)[1];
      poly(c, [fl0(G, xh - W, z1), fl0(G, xh + W, z1), fl0(G, xh * 1.05 + W * 1.1, z2), fl0(G, xh * 1.05 - W * 1.1, z2)], lg(c, 0, y, 0, Y, [0, '#000f'], [0.4, '#000b'], [1, '#0000']));
    });
    c.filter = 'none';
  }
  /* a zoom blur of the cover: rays that carry the picture's colours into the hall */
  function rays(c, G, m, N, far, a) {
    const { scr: q } = G,
      t = document.createElement('canvas');
    t.width = 72;
    t.height = Math.round((72 * q.h) / q.w);
    const x = t.getContext('2d'),
      k = q.h / q.w;
    x.filter = 'blur(1.6px) saturate(1.5)';
    const nw = m.naturalWidth,
      nh = Math.min(m.naturalHeight, nw * k);
    x.drawImage(m, 0, (m.naturalHeight - nh) / 2, nw, nh, 0, 0, 72, t.height);
    c.globalCompositeOperation = 'lighter';
    c.imageSmoothingQuality = 'high';
    for (let i = 0; i < N; i++) {
      const f = 1 + far * Math.pow(i / N, 1.35);
      c.globalAlpha = a * Math.pow(1 - i / N, 1.15);
      c.drawImage(t, q.x - (q.w * f) / 2, q.y - (q.h * f) / 2, q.w * f, q.h * f);
    }
    c.globalAlpha = 1;
    c.globalCompositeOperation = 'source-over';
  }

  function light() {
    const G = GEO,
      m = IMG;
    if (!G || !m || !$('.z-set') || s.form === 'plan' || !m.naturalWidth) return;
    const { w, h, scr: q } = G;
    let c = cvs('.z-sp', w, h, 0.25, true); // soft light: small is enough, and it's read back with every song
    c.fillStyle = '#000';
    c.fillRect(0, 0, w, h);
    rays(c, G, m, 44, 4.6, 0.1);
    c.globalCompositeOperation = 'multiply';
    c.drawImage(G.rc, 0, 0, w, h);
    c.globalCompositeOperation = 'source-over';
    /* light as see-through colour, so the page needs no blend modes */ {
      const D = c.getImageData(0, 0, c.canvas.width, c.canvas.height),
        d = D.data;
      for (let i = 0; i < d.length; i += 4) {
        const m = Math.max(d[i], d[i + 1], d[i + 2]);
        if (m) {
          const k = 255 / m;
          d[i] *= k;
          d[i + 1] *= k;
          d[i + 2] *= k;
        }
        d[i + 3] = m;
      }
      c.putImageData(D, 0, 0);
    }
    c = cvs('.z-hz', w, h, 0.25);
    rays(c, G, m, 40, 3.4, 0.02);
    /* over the seats: only below and beside the picture */ c.globalCompositeOperation = 'destination-in';
    c.fillStyle = lg(c, 0, q.y, 0, h, [0, '#0002'], [0.3, '#000b'], [0.62, '#0006'], [1, '#0000']);
    c.fillRect(0, 0, w, h);
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = '#000';
    c.fillRect(q.x - q.w / 2, q.y - q.h / 2, q.w, q.h);
    /* the projector's beam comes from above and behind */
    c.globalCompositeOperation = 'source-over';
    const X = w / 2,
      b = (f, a) => {
        c.filter = `blur(${Math.round(w * 0.008)}px)`;
        poly(
          c,
          [
            [X - w * 0.012, -8],
            [X + w * 0.012, -8],
            [q.x + (q.w / 2) * f, q.y + q.h / 2],
            [q.x - (q.w / 2) * f, q.y + q.h / 2]
          ],
          lg(c, 0, 0, 0, q.y + q.h / 2, [0, `rgba(255,250,236,${a})`], [0.35, `rgba(255,250,236,${a * 0.32})`], [1, 'rgba(255,250,236,0)'])
        );
        c.filter = 'none';
      };
    b(0.98, 0.2);
    b(0.5, 0.12);
    b(0.2, 0.1);
  }
  /* cloth */
  function cloth() {
    const G = GEO,
      q = G.scr;
    if (s.form !== 'hall') return;
    const [a, b] = vel(),
      pw = q.w / 2 + G.cm + 10,
      ph = q.h + G.ct0 + G.cb;
    [0, 1].forEach(j => {
      const c = cvs('.z-cr' + j, pw, ph, 2);
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(pw, 0);
      for (let x = pw; x >= 0; x -= 3) c.lineTo(x, ph - 4 - 3 * Math.sin(x * 0.21 + j * 2) - 2 * Math.sin(x * 0.083));
      c.closePath();
      c.clip();
      c.fillStyle = lg(c, 0, 0, 0, ph, [0, mx(a, '#000000', 0.45)], [0.3, a], [1, mx(a, b, 0.55)]);
      c.fillRect(0, 0, pw, ph);
      let x = 0,
        i = 0;
      while (x < pw) {
        const f = 15 + 8 * Math.sin(i * 2.4 + j) + 4 * Math.sin(i * 5.1);
        c.fillStyle = lg(c, x, 0, x + f, 0, [0, '#000a'], [0.22, '#0003'], [0.46, '#ffb9a42e'], [0.62, '#ffffff12'], [0.86, '#0004'], [1, '#000a']);
        c.fillRect(x, 0, f + 0.5, ph);
        x += f;
        i++;
      }
      c.fillStyle = lg(c, 0, ph - 30, 0, ph, [0, '#0000'], [0.4, '#0003'], [0.42, '#c99a4a'], [0.62, '#f0d28e'], [0.8, '#a87632'], [1, '#7a5320']);
      c.globalAlpha = 0.75;
      c.fillRect(0, ph - 16, pw, 16);
      c.globalAlpha = 1;
    });
    const W = q.w + 2 * G.cm + 16,
      H = G.vh,
      c = cvs('.z-vl', W, H + 10, 2),
      N = Math.max(5, Math.round(W / 95)),
      u = W / N;
    for (let i = 0; i < N; i++) {
      c.save();
      c.beginPath();
      c.moveTo(i * u, 0);
      c.lineTo(i * u + u, 0);
      c.lineTo(i * u + u, H * 0.55);
      c.quadraticCurveTo(i * u + u / 2, H * 1.45, i * u, H * 0.55);
      c.closePath();
      c.shadowColor = '#000b';
      c.shadowBlur = 14;
      c.shadowOffsetY = 5;
      c.fillStyle = lg(c, 0, 0, 0, H, [0, mx(a, '#000000', 0.35)], [0.6, a], [1, mx(a, b, 0.6)]);
      c.fill();
      c.shadowColor = '#0000';
      c.clip();
      for (let k = 1; k < 5; k++) {
        c.strokeStyle = k % 2 ? '#0006' : '#ffb9a426';
        c.lineWidth = H * 0.09;
        c.beginPath();
        c.moveTo(i * u - 2, H * 0.12 * k - 4);
        c.quadraticCurveTo(i * u + u / 2, H * (0.12 * k + 0.2 * k), i * u + u + 2, H * 0.12 * k - 4);
        c.stroke();
      }
      c.restore();
      c.strokeStyle = '#d9ae5e';
      c.lineWidth = 2.4;
      c.beginPath();
      c.moveTo(i * u, H * 0.55);
      c.quadraticCurveTo(i * u + u / 2, H * 1.45, i * u + u, H * 0.55);
      c.stroke();
    }
  }
  /* the field with the cars */
  function field(c, G, L) {
    const { w, h, S, vy, gy } = G,
      hz = G.hz;
    c.fillStyle = lg(c, 0, 0, 0, hz, [0, '#070b1c'], [0.55, '#1a2146'], [0.85, '#46365f'], [1, '#8a5a5e']);
    c.fillRect(0, 0, w, hz);
    let x = 11;
    const R = () => (x = (x * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 150; i++) {
      const y = R() * hz * 0.8;
      c.fillStyle = `rgba(255,255,255,${(0.25 + 0.75 * R()) * (1 - y / hz)})`;
      const z = R() < 0.12 ? 1.9 : 1.1;
      c.fillRect(R() * w, y, z, z);
    }
    glow(c, w * 0.07, h * 0.075, h * 0.13, h * 0.13, '#dfe6ff', 0.32);
    {
      const q = h * 0.026;
      c.save();
      c.translate(w * 0.07, h * 0.075);
      c.rotate(0.5);
      c.fillStyle = '#f3efe0';
      c.beginPath();
      c.arc(0, 0, q, Math.PI * 1.5, Math.PI * 2.5);
      c.ellipse(0, 0, q * 0.45, q, 0, Math.PI * 0.5, -Math.PI * 0.5, true);
      c.fill();
      c.restore();
    }
    for (const [a, col, f] of [
      [0.05, '#231f3f', 0.006],
      [0.028, '#12122a', 0.013]
    ]) {
      c.fillStyle = col;
      c.beginPath();
      c.moveTo(0, hz);
      for (let X = 0; X <= w; X += 4) c.lineTo(X, hz - h * a * (0.62 + 0.3 * Math.sin(X * f + a * 99) + 0.16 * Math.sin(X * f * 3.7)));
      c.lineTo(w, hz);
      c.fill();
    }
    for (let i = 0; i < 34; i++) glow(c, R() * w, hz - R() * h * 0.016, 3.5, 3.5, R() < 0.5 ? '#ffcf8a' : '#cfe0ff', 0.85);
    for (let i = 0; i < 30; i++) {
      const X = (i < 15 ? R() * 0.2 : 0.8 + R() * 0.2) * w,
        H = h * (0.05 + 0.05 * R());
      c.fillStyle = '#090a17';
      poly(
        c,
        [
          [X, hz - H],
          [X + H * 0.24, hz + 2],
          [X - H * 0.24, hz + 2]
        ],
        '#090a17'
      );
    }
    c.fillStyle = lg(c, 0, hz, 0, h, [0, L ? '#4b4340' : '#1b1a26'], [0.35, L ? '#3b3432' : '#15141d'], [1, L ? '#241f1e' : '#0c0b11']);
    c.fillRect(0, hz, w, h - hz);
    for (let i = 0; i < 2600; i++) {
      const y = hz + Math.pow(R(), 0.75) * (h - hz),
        z = (y - vy) / gy;
      c.fillStyle = R() < 0.5 ? '#ffffff0d' : '#0000002b';
      c.fillRect(R() * w, y, 2.6 * z, 1.1 * z);
    }
    /* bays: two side lines and a stop line in front, all running to the same point */
    const P1 = G.bay,
      W = S * 0.05,
      y1 = (z, Z) => lg(c, 0, vy + gy * z, 0, vy + gy * Z, [0, L ? '#fff3d899' : '#e9e6f055'], [1, L ? '#fff3d8dd' : '#e9e6f09c']);
    G.z.forEach(z => {
      const a = z * 0.9,
        b = z * 1.13;
      P1.forEach(([l, r]) => {
        for (let i = 0; i <= r - l; i++) {
          const X = G.X0(l + i) * S;
          poly(c, [fl0(G, X - W / 2, a), fl0(G, X + W / 2, a), fl0(G, X + W / 2, b), fl0(G, X - W / 2, b)], y1(a, b));
        }
        poly(c, strip0(G, G.X0(l) * S - W / 2, G.X0(r) * S + W / 2, a, a * 1.012), L ? '#fff3d899' : '#e9e6f055');
      });
    });
    if (G.aw)
      for (const z of [0.62, 0.78, 0.98]) {
        const X = 0,
          k = S * 0.13;
        /* arrows on the lane */ poly(
          c,
          [
            fl0(G, X, z),
            fl0(G, X + k, z * 1.05),
            fl0(G, X + k * 0.35, z * 1.05),
            fl0(G, X + k * 0.35, z * 1.12),
            fl0(G, X - k * 0.35, z * 1.12),
            fl0(G, X - k * 0.35, z * 1.05),
            fl0(G, X - k, z * 1.05)
          ],
          L ? '#fff3d877' : '#e9e6f03a'
        );
      }
    /* the lamp posts and the screen's legs */
    const q = G.scr;
    for (const m of [-1, 1]) {
      const X = w / 2 + m * Math.min(w * 0.47, q.w / 2 + w * 0.075),
        Y = q.y - q.h * 0.16,
        B = hz + (h - hz) * 0.3;
      c.fillStyle = L ? '#3a3230' : '#0d0c16';
      c.fillRect(X - 3, Y, 6, B - Y);
      c.fillRect(m > 0 ? X - 28 : X, Y, 28, 6);
      c.fillRect(X - m * 24 - 8, Y + 3, 16, 5);
      glow(c, X, B, 16, 5, '#000000', 0.8);
    }
    for (const m of [-1, 1]) {
      const X = q.x + m * q.w * 0.32,
        B = hz + (h - hz) * 0.16;
      c.fillStyle = lg(c, X - 6, 0, X + 6, 0, [0, '#0c0b14'], [0.4, '#4b4760'], [1, '#14121f']);
      c.fillRect(X - 6, q.y, 12, Math.max(q.y + q.h / 2 + 14, B) - q.y);
      c.strokeStyle = '#2c2940';
      c.lineWidth = 4;
      c.beginPath();
      c.moveTo(X, q.y + q.h / 2);
      c.lineTo(X + m * 26, Math.max(q.y + q.h / 2 + 12, B));
      c.stroke();
    }
    G.L.forEach((g, p) => {
      if (seats[p] !== undefined) glow(c, g.x, g.y + S * g.z * 0.38, S * g.z * 0.62, S * g.z * 0.12, '#000000', 0.95);
    });
  }
  function posts(c, G) {
    const { w, h, hz, scr: q } = G;
    for (const m of [-1, 1]) {
      const X = w / 2 + m * Math.min(w * 0.47, q.w / 2 + w * 0.075),
        Y = q.y - q.h * 0.16,
        B = hz + (h - hz) * 0.3;
      const x = X - m * 24;
      c.filter = 'blur(7px)';
      poly(
        c,
        [
          [x - 7, Y + 6],
          [x + 7, Y + 6],
          [x + w * 0.13, B + h * 0.06],
          [x - w * 0.13, B + h * 0.06]
        ],
        lg(c, 0, Y, 0, B + h * 0.06, [0, '#ffe0a8cc'], [0.5, '#ffd59044'], [1, '#ffd59018'])
      );
      c.filter = 'none';
      glow(c, x, Y + 7, 34, 34, '#ffe7bd', 1);
      glow(c, x, B + h * 0.05, w * 0.26, h * 0.09, '#ffd08a', 0.62);
    }
    glow(c, w / 2, h * 0.75, w * 0.6, h * 0.3, '#ffce8d', 0.2);
  }
  let lit = null;
  function paint() {
    const G = GEO,
      q = $('.z-set');
    if (!q) return;
    const k = [s.form, G.w, G.h, Math.round(G.S), s.velvet, s.velvet === 'tint' ? col.c1 : ''].join(),
      k2 = s.form === 'drive' ? seats.map((x, i) => (x === undefined ? '' : i)).join() : '';
    if (s.form === 'plan') return;
    if (q.dataset.k !== k + k2) {
      q.dataset.k = k + k2;
      const d = Math.min(2, devicePixelRatio || 1),
        { w, h } = G,
        f = s.form === 'hall' ? hall : field;
      f(cvs('.z-c0', w, h, d), G, false);
      f(cvs('.z-c1', w, h, d), G, true);
      (s.form === 'hall' ? lamps : posts)(cvs('.z-lm', w, h, 1), G);
      const r = document.createElement('canvas');
      r.width = w / 2;
      r.height = h / 2;
      const x = r.getContext('2d');
      x.scale(0.5, 0.5);
      reach(x, G);
      G.rc = r;
      paint.r = r;
      cloth();
      lit = null;
    }
    G.rc = paint.r;
    if (lit !== IMG) {
      lit = IMG;
      light();
    }
  }

  // ── what moves: one clock for the curtain, the house lights and the picture's light, so nothing jumps when they meet
  const A = { cu: 0, li: 0, pw: 1, v: 0, shut: false, b: '' },
    ease = x => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(2 - 2 * x, 3) / 2),
    to = (x, g, d, a, b) => (x < g ? Math.min(g, x + d / a) : Math.max(g, x - d / b));
  function goal() {
    const on = playing();
    return { cu: A.shut ? 1 : 0, li: !on && s.light ? 1 : A.shut && s.form === 'hall' ? 0.36 : 0, pw: on ? 1 : 0.62 };
  }
  const wake = motor(H.node, d => {
    if (calm()) d = 9;
    const G = goal(),
      c = ease(A.cu);
    A.cu = to(A.cu, G.cu, d, 1.05, 1.75);
    A.v = d && d < 9 ? (ease(A.cu) - c) / d : 0;
    A.li = to(A.li, G.li, d, 2.1, 2.7);
    A.pw = to(A.pw, G.pw, d, 0.9, 0.9);
    show();
    return A.cu !== G.cu || A.li !== G.li || A.pw !== G.pw || !!A.v;
  });
  function show() {
    if (!$('.z-set')) return;
    const op = 1 - ease(A.cu),
      drive = s.form !== 'hall',
      bulb = sm(A.li * 1.9),
      wash = sm(A.li * 1.25 - 0.25),
      pic = sm(op * 1.25) * A.pw,
      o = (c, x) => {
        const e = $(c);
        if (e) e.style.opacity = x.toFixed(3);
      };
    o('.z-c1', wash);
    o('.z-lm', bulb);
    o('.z-sp', pic * (1 - 0.6 * wash));
    o('.z-hz', pic * (1 - 0.8 * wash));
    o('.z-ov', drive ? 1 - op : 0);
    o('.z-wa', wash * 0.2);
    if (!drive) {
      const k = Math.max(0.13, 1 - op * 0.87),
        sk = clamp(A.v * 1.7, -2.4, 2.4),
        e = $('.z-cur'),
        b = 'brightness(' + (0.36 + 0.64 * wash + 0.3 * bulb * (1 - wash)).toFixed(2) + ')';
      [0, 1].forEach(j => {
        const e = $('.z-cr' + j);
        if (e) e.style.transform = `${j ? 'scaleX(-1) ' : ''}skewX(${(-sk).toFixed(2)}deg) scaleX(${k.toFixed(4)})`;
      });
      if (e && (A.b !== b || !e.style.filter)) e.style.filter = A.b = b;
    }
    const R = GEO ? GEO.R : 3;
    all('.z-dm', e => {
      const r = +e.dataset.r,
        x = sm(A.li * 1.7 - 0.35 - 0.35 * (1 - r / (R - 1)));
      e.style.opacity = ((1 - x) * (e.dataset.m || 0.7)).toFixed(3);
    });
    all('.z-rim', e => {
      e.style.opacity = (pic * (1 - 0.7 * wash)).toFixed(3);
    });
  }

  // ── where the seats stand: rows grow towards you
  function plan() {
    const I = O.inn,
      w = I.offsetWidth,
      h = I.offsetHeight,
      e = (16 * O.fs()) / 100,
      q = $('.z-scr'),
      ct = $('.z-ct').offsetHeight,
      C = nar ? 4 : 8;
    const V = s.form,
      sh = nar ? Math.min(h * 0.3, (w - 2.6 * e) * 0.6) : h * (V === 'plan' ? 0.44 : 0.44),
      sw = Math.min(w - (V === 'hall' ? 3.4 : 1.8) * e, sh * (nar ? 1.7 : 1.9)),
      st = nar ? 3.9 * e : (V === 'hall' ? 2.1 : 1.5) * e;
    Object.assign(q.style, { left: (w - sw) / 2 + 'px', top: st + 'px', width: sw + 'px', height: sh + 'px' });
    const top = st + sh,
      H = h - ct - top + (nar ? 0.4 : 1.5) * e,
      R = nar && H > w * 0.8 ? 4 : 3,
      a = nar ? 0.25 : 0.8,
      L = [],
      G = { C, R, L, w, h, scr: { x: w / 2, y: st + sh / 2, w: sw, h: sh } };
    if (V === 'plan') {
      const S = (G.S = Math.min((w * 0.95) / ((C + a) * 1.08), (H - 0.6 * e) / (R * 1.12 + 0.1)));
      let y = top + 0.35 * e + Math.max(0, H - 0.6 * e - S * (R * 1.12 + 0.1)) * 0.4;
      for (let r = 0; r < R; r++) {
        y += S * 0.56;
        for (let c = 0; c < C; c++) {
          const u = c - (C - 1) / 2;
          L.push({ x: w / 2 + (u * 1.08 + (nar ? 0 : (Math.sign(u) * a) / 2)) * S, y, z: 1, r });
        }
        y += S * 0.56;
      }
      return (GEO = G);
    }
    /* one vanishing point for everything: seats, steps, walls and parking lines */
    const q0 = (V === 'drive' ? 0.6 : 0.66) - (R - 3) * 0.07,
      D = (q0 / (1 - q0)) * (R - 1),
      z = (G.z = [...Array(R)].map((_, r) => D / (D + R - 1 - r))),
      pt = V === 'drive' ? 1.16 : 1.04,
      kp = V === 'drive' ? 0.66 : 0.62,
      S = (G.S = Math.min((w * 0.95) / ((C + a) * pt), (H - 1.1 * e) / (kp * (R - 1) + 0.5 + 0.62 * q0))),
      y0 = top + 1.1 * e + 0.62 * S * q0,
      Y = Math.min(top + H - 0.52 * S, y0 + (V === 'drive' ? 1.15 : 1.02) * S * (R - 1));
    G.vy = (y0 - q0 * Y) / (1 - q0);
    G.gy = Y - G.vy + S * 0.46;
    G.aw = nar ? 0 : (a / 2) * S * 0.92;
    for (let r = 0; r < R; r++)
      for (let c = 0; c < C; c++) {
        const u = c - (C - 1) / 2;
        L.push({ x: w / 2 + (u * pt + (nar ? 0 : (Math.sign(u) * a) / 2)) * S * z[r], y: G.vy + (Y - G.vy) * z[r] - (V === 'hall' ? Math.pow(u / (C / 2), 2) * S * 0.07 * z[r] : 0), z: z[r], r });
      }
    G.cm = nar ? 0.7 * e : sw * 0.065;
    G.ct0 = 0.7 * e;
    G.cb = 0.75 * e;
    G.vh = (nar ? 1.7 : 2.1) * e;
    const yf = top + G.cb + 0.25 * e;
    G.zf = (yf - G.vy) / G.gy;
    G.E = Math.max((sw / 2 + G.cm + 0.8 * e) / G.zf, S * (((C + a) * pt) / 2 + 0.25));
    G.ch = (G.vy - Math.max(4, st - 1.3 * e)) / G.zf;
    G.hz = G.vy + (nar ? 0 : 0.01 * h);
    const ga = nar ? 0 : a;
    G.bay = nar
      ? [[0, C]]
      : [
          [0, C / 2],
          [C / 2 + 1, C + 1]
        ];
    G.X0 = i => (nar ? (i - C / 2) * pt : i <= C / 2 ? (i - C / 2) * pt - ga / 2 : (i - 1 - C / 2) * pt + ga / 2);
    if (V === 'hall') {
      const p = $('.z-cur');
      Object.assign(p.style, { left: (w - sw) / 2 - G.cm + 'px', top: st - G.ct0 + 'px', width: sw + 2 * G.cm + 'px', height: sh + G.ct0 + G.cb + 'px' });
    }
    return (GEO = G);
  }

  const rise = () => (s.form === 'hall' ? -0.23 : 0),
    spot = p => {
      const q = GEO.L[p];
      return `translate(${q.x}px,${q.y + rise() * GEO.S * q.z}px) scale(${q.z})`;
    },
    onScreen = k => `translate(${GEO.scr.x}px,${GEO.scr.y}px) scale(${k})`;

  /** The songs of the queue take their seats. Whoever sits already stays, a new one finds a place in order. */
  function sit() {
    const N = GEO.L.length,
      up = coming().next,
      T = up.slice(0, cap).map(x => x.k),
      place = {},
      taken = new Set();
    songs = {};
    up.forEach(x => {
      songs[x.k] = x;
    });
    if (!line().length) {
      seats = [];
      T.forEach((k, i) => {
        seats[nar || T.length > 10 ? Math.floor((i * N) / Math.max(1, T.length)) : [2, 3, 6, 9, 12, 13, 17, 18, 20, 21][i]] = k;
      });
      return;
    }
    seats.forEach((k, p) => {
      if (k !== undefined && T.includes(k)) {
        place[k] = p;
        taken.add(p);
      }
    });
    let last = -1,
      right = true;
    T.forEach(k => {
      if (k in place) {
        if (place[k] < last) right = false;
        last = place[k];
      }
    });
    T.forEach((k, i) => {
      if (k in place) return;
      let lo = -1,
        hi = N;
      for (let j = i - 1; j >= 0; j--)
        if (T[j] in place) {
          lo = place[T[j]];
          break;
        }
      for (let j = i + 1; j < T.length; j++)
        if (T[j] in place) {
          hi = place[T[j]];
          break;
        }
      const free = [];
      for (let p = lo + 1; p < hi; p++) if (!taken.has(p)) free.push(p);
      let p = free.length ? free[hi === N ? Math.min(free.length - 1, i % 3) : free.length - 1] : -1;
      if (p < 0) {
        right = false;
        for (p = N - 1; p >= 0 && taken.has(p); p--);
        if (p < 0) return;
      }
      place[k] = p;
      taken.add(p);
    });
    const spots = [...taken].sort((a, b) => a - b);
    seats = [];
    if (right) for (const k in place) seats[place[k]] = k;
    else
      T.filter(k => k in place).forEach((k, i) => {
        seats[spots[i]] = k;
      });
  }
  function seat() {
    nar = H.nar();
    if (!$('.z-scr')) return;
    const G = plan(),
      N = G.L.length;
    if (seat.N !== N) {
      seat.N = N;
      cap = nar ? 7 : 11;
      const keep = line();
      seats = [];
      if (keep.length) {
        songs = {};
      }
    }
    sit();
    paint();
    const f = $('.z-fl');
    f.style.setProperty('--sw', G.S + 'px');
    $('.z-ex').style.top = G.L[0].y - (s.form === 'hall' ? G.S * 1.05 : 10) + 'px';
    if (f.querySelectorAll('.z-st').length !== N) {
      f.querySelectorAll('.z-st').forEach(x => x.remove());
      G.L.forEach((q, p) =>
        f.append(
          html(`<div class="z-st" data-n="${p}"><div class="z-bk"><div class="z-rim"></div><div class="z-dm" data-r="${q.r}"></div><div class="z-pp">+</div><div class="z-no"></div></div></div>`)
        )
      );
    }
    const ln = line();
    f.querySelectorAll('.z-st').forEach(q => {
      const p = +q.dataset.n,
        g = G.L[p],
        k = seats[p],
        i = ln.indexOf(k);
      q.style.transform = `translate(${g.x}px,${g.y}px) scale(${g.z})`;
      q.style.zIndex = g.r * 10 + (s.form === 'hall' ? 2 : 0);
      q.style.pointerEvents = k === undefined || s.form !== 'hall' ? '' : 'none';
      q.classList.toggle('z-full', k !== undefined);
      q.classList.toggle('z-first', i === 0);
      put(q.querySelector('.z-no'), k === undefined ? '' : i === 0 ? L('Next') : String(i + 1));
    });
    const away = `translate(${G.w + G.S}px,${G.L[0].y}px) scale(.6)`;
    ln.forEach((k, i) => {
      const x = songs[k],
        p = seats.indexOf(k),
        g = G.L[p];
      let q = discs[k];
      if (!x) return;
      if (!q) {
        const nod = el('div', 'z-nd', [html(CAR), el('div', 'z-d', [coverOf(x, '', 120), el('div', 'z-dm z-ds', null, { 'data-m': '.34' })])]);
        q = discs[k] = el('div', 'z-rc', nod, { title: x.title + ' \u00B7 ' + x.by });
        q.k = k;
        q.style.setProperty('--k', hueOf(x.id));
        q.style.setProperty('--dl', '-' + ((f.children.length * 0.37) % 1.04).toFixed(2) + 's');
        q.style.transition = 'none';
        q.style.opacity = 0;
        q.style.transform = key ? (was && k.split('#')[0] === was ? onScreen(1.2) : away) : spot(p);
        f.append(q);
        q.offsetWidth;
        q.style.transition = '';
      }
      q.gone = false;
      q.querySelector('.z-dm').dataset.r = g.r;
      put(q.querySelector('text'), i === 0 ? L('NEXT') : '\u2116 ' + (i + 1));
      if (q.classList.contains('z-up')) return;
      q.style.transform = spot(p);
      q.style.opacity = 1;
      q.style.zIndex = g.r * 10 + 1;
    });
    for (const k in discs)
      if (!ln.includes(k) && !discs[k].gone) {
        const q = discs[k];
        q.gone = true;
        q.style.zIndex = 65;
        q.style.pointerEvents = 'none';
        q.style.opacity = 0;
        q.style.transform = k.split('#')[0] === tk.id ? onScreen(1.5) : away;
        delete discs[k];
        setTimeout(() => q.remove(), 1000);
      }
    const n = $('.z-nx');
    if (n) {
      n.textContent = '';
      n.append(el('span', 'by1', null, { text: ln.length ? L('Next') : L('The hall is empty') }));
      if (ln.length && songs[ln[0]]) n.append(el('span', 'ti1', null, { text: songs[ln[0]].title }));
    }
    key = coming().key;
    show();
    wake();
  }
  /** The queue follows the seats. */
  function settle() {
    cap = Math.max(cap, line().length);
    comeNext(line());
    seat();
  }

  // ── a new song: the curtain closes over the old picture and opens on the new one
  function reveal() {
    $('.z-scr').style.removeProperty('--sm-cover');
    loadArt();
  }
  function loadArt() {
    const u = tk.art.replace(/=w\d+-h\d+/, '=w226-h226');
    if (!u || imgOf === u) return;
    imgOf = u;
    const m = new Image();
    m.crossOrigin = 'anonymous';
    m.onload = () => {
      if (imgOf === u) {
        IMG = m;
        if (GEO) light();
        show();
      }
    };
    m.src = u;
  }
  function changed(old) {
    const q = $('.z-scr'),
      cd = $('.z-cd');
    clearTimeout(hold);
    hold = 0;
    cd.classList.remove('on');
    // an empty front row: the hall moves up
    seats.forEach((k, p) => {
      if (k !== undefined && (k.split('#')[0] === tk.id || !coming().next.some(x => x.k === k))) delete seats[p];
    });
    const C = GEO.C;
    if (line().length) for (let i = 0; i < GEO.R - 1 && !seats.slice(0, C).some(k => k !== undefined); i++) seats = seats.slice(C);
    if (s.gap === 'no' || calm()) {
      A.shut = false;
      reveal();
      return;
    }
    if (!q.style.getPropertyValue('--sm-cover')) q.style.setProperty('--sm-cover', urlOf(old.art));
    if (s.gap === 'curtain') {
      A.shut = true;
      hold = setTimeout(
        () => {
          reveal();
          hold = setTimeout(() => {
            hold = 0;
            A.shut = false;
            wake();
          }, 320);
        },
        (1 - A.cu) * 1050 + 60
      );
    } else {
      let k = 3;
      cd.classList.add('on');
      const f = () => {
        if (!k) {
          hold = 0;
          reveal();
          cd.classList.remove('on');
          return;
        }
        cd.textContent = k--;
        cd.animate([{ '--z-turn': '0turn' }, { '--z-turn': '1turn' }], 460);
        hold = setTimeout(f, 480);
      };
      f();
    }
  }

  // ── the hand: a song to another seat, onto the screen or out of the door
  const near = (x, y, m) => {
    let b = -1,
      d = m * GEO.S;
    GEO.L.forEach((q, p) => {
      const D = Math.hypot(q.x - x, q.y + rise() * GEO.S * q.z - y);
      if (D < d) {
        d = D;
        b = p;
      }
    });
    return b;
  };
  function carried(q) {
    const k = q.k,
      p = seats.indexOf(k),
      a = GEO.L[p];
    let to = -1,
      play = false,
      out = false;
    return {
      click: () => ticket(k),
      lift: () => {
        ticket();
        q.classList.add('z-up');
        q.style.zIndex = 68;
        $('.z-ex').classList.add('z-sh');
      },
      move: (dx, dy) => {
        const x = a.x + dx,
          y = a.y + rise() * GEO.S * a.z + dy,
          c = GEO.scr;
        q.style.transform = `translate(${x}px,${y}px) scale(${a.z * 1.15})`;
        play = Math.abs(x - c.x) < c.w / 2 && y < c.y + c.h / 2 - GEO.S * 0.12;
        out = !play && x > GEO.w - GEO.S * 0.35 && near(x, y, 0.5) < 0;
        to = play || out ? -1 : near(x, y, 0.85);
        $('.z-scr').classList.toggle('on', play);
        $('.z-ex').classList.toggle('on', out);
        all('.z-st', z => z.classList.toggle('to', +z.dataset.n === to));
      },
      end: ok => {
        q.classList.remove('z-up');
        all('.z-st.to,.z-scr.on,.z-ex.on', x => x.classList.remove('to', 'on'));
        $('.z-ex').classList.remove('z-sh');
        const at = seats.indexOf(k);
        if (!ok || at < 0) {
          seat();
          return;
        }
        if (play) {
          playNow(k);
          seat();
          return;
        }
        if (out) {
          delete seats[at];
          takeOut(k, H.node);
          seat();
          return;
        }
        if (to >= 0 && to !== at) {
          const o = seats[to];
          seats[to] = k;
          if (o === undefined) delete seats[at];
          else seats[at] = o;
          const i = line().indexOf(k);
          note(i ? L('\u201C{1}\u201D is number {2} in the queue now', brief(songs[k].title), i + 1) : L('\u201C{1}\u201D plays next', brief(songs[k].title)));
          settle();
          return;
        }
        seat();
      }
    };
  }
  function pop(p, kids) {
    ticket();
    const q = el('div', 'z-tk', kids),
      a = GEO.L[p];
    $('.z-ex').after(q);
    q.style.left = clamp(a.x, q.offsetWidth / 2 + 8, GEO.w - q.offsetWidth / 2 - 8) + 'px';
    q.style.top = clamp(a.y - GEO.S * 0.62 * a.z - q.offsetHeight, 8, Math.max(8, GEO.h - q.offsetHeight - 8)) + 'px';
  }
  const act = (text, cls, run) =>
    el('button', cls, null, {
      type: 'button',
      text: L(text),
      on: {
        click: () => {
          ticket();
          run();
        }
      }
    });
  /** A click on a song: its ticket, with what can be done. */
  function ticket(k) {
    all('.z-tk', x => x.remove());
    if (k === undefined || !songs[k]) return;
    const i = line().indexOf(k);
    pop(seats.indexOf(k), [
      el('b', 'ti1', null, { text: songs[k].title }),
      el('span', 'by1', null, { text: songs[k].by + ', ' + (i ? L('number {1} in the queue', i + 1) : L('plays next')) }),
      el('div', 'z-r', [
        act('Play', 'z-m', () => playNow(k)),
        i
          ? act('Play next', '', () => {
              const T = [];
              seats.forEach((v, p) => {
                if (v !== undefined) T.push(p);
              });
              const rest = line().filter(v => v !== k);
              if (T[0] > 0) {
                delete seats[seats.indexOf(k)];
                seats[T[0] - 1] = k;
              } else {
                seats = [];
                [k].concat(rest).forEach((v, j) => {
                  seats[T[j]] = v;
                });
              }
              settle();
            })
          : null,
        act('Out', '', () => {
          delete seats[seats.indexOf(k)];
          takeOut(k, H.node);
          seat();
        })
      ])
    ]);
  }
  /** A click on an empty seat: the songs further in the queue wait in the lobby. */
  function lobby(p) {
    const here = line(),
      rest = coming()
        .next.filter(x => !here.includes(x.k))
        .slice(0, nar ? 4 : 6);
    pop(
      p,
      [el('span', 'by1', null, { text: rest.length ? L('Who sits here?') : L('Everybody is in the hall already') })].concat(
        rest.map(x =>
          el('button', 'z-lo', [coverOf(x, '', 120), el('span', '', [el('b', 'ti1', null, { text: x.title }), el('span', 'by1', null, { text: x.by })])], {
            type: 'button',
            on: {
              click: () => {
                ticket();
                songs[x.k] = x;
                seats[p] = x.k;
                settle();
              }
            }
          })
        )
      )
    );
  }

  return {
    form: () => [s.form, s.scr].join(),
    cls: () => `v-${s.form} z-x-${s.scr} z-e-${s.velvet}${s.sub ? ' z-sb' : ''}${playing() ? '' : ' z-pz'}`,
    build: () => {
      nar = H.nar();
      discs = {};
      key = '';
      GEO = null;
      const plan1 = s.form === 'plan',
        c = list => list.map(x => el('canvas', 'z-' + x)),
        P = H.parts();
      P.line = el('div', 'z-su');
      const screen = [el('div', 'z-fm cover big')];
      if (s.scr === 'whole') screen.push(el('div', 'z-wh', el('div', 'cover')));
      if (s.scr === 'words') screen.push((P.words = H.words('z-words')));
      busy =
        busy.node === H.inn
          ? busy
          : Object.assign(
              hands(H.inn, e => {
                const t = e.target,
                  rc = t.closest('.z-rc'),
                  st = t.closest('.z-st');
                if (t.closest('.z-tk,.z-ct,.lw')) return null;
                if (rc && !rc.gone) return carried(rc);
                if (st && seats[st.dataset.n] === undefined) return { click: () => lobby(+st.dataset.n) };
                ticket();
                return null;
              }),
              { node: H.inn }
            );
      return [
        el('div', 'z-set', plan1 ? [] : c(['c0', 'c1', 'sp'])),
        el('div', 'z-scr', screen.concat(P.line, el('div', 'z-wa'), el('div', 'z-ov'), el('div', 'z-cd'))),
        s.form === 'hall' ? el('div', 'z-cur', c(['cr0', 'cr1', 'vl'])) : null,
        el('div', 'z-fl'),
        el('div', 'z-air', plan1 ? [] : c(['lm', 'hz'])),
        el('div', 'z-ex', null, { text: L('EXIT') }),
        el('div', 'z-ct', [H.name(), el('div', '', nar ? [H.seek(), H.keys()] : [H.keys(), H.seek()]), el('div', 'z-nx')])
      ];
    },
    seat,
    wake,
    track: () => {
      const old = was0;
      was0 = { id: tk.id, art: tk.art };
      if (first || !old || !GEO) {
        first = false;
        loadArt();
        if (GEO) seat();
        return;
      }
      if (old.id !== tk.id) {
        was = old.id;
        changed(old);
        seat();
      } else if (!hold) loadArt();
    },
    tick: () => {
      const on = playing();
      if (on !== wasOn) {
        wasOn = on;
        H.classes();
        wake();
      }
      if (GEO && !busy() && coming().key !== key) seat();
    }
  };
};

// ───────────── the scope: the coming songs are targets ─────────────

ROOMS.scope = function (H) {
  const s = H.cfg,
    { $, $$, all, cvs } = brushes(H),
    P = H.node;
  let nar = false,
    GEO = null,
    VG = {},
    list = [],
    total = 0,
    seenAt = 0,
    wasId = '',
    wasOn = null,
    key = '',
    sec = -1,
    held = null,
    busy = () => false,
    live = 0,
    tg = {},
    bd = {},
    order = [];
  let cp = 0,
    cf = 0,
    cv = 0,
    cb = 0,
    hold0 = 0,
    mxs = 0,
    mys = 0,
    mX = 0,
    mY = 0,
    swA = 0,
    secA = 0;
  const YS = [0, -0.05, 0.035, -0.02, 0.05, -0.045, 0.02, -0.03],
    ang = {},
    DUR = () => dur() || 1;
  /** Seconds until the k-th of these songs plays. */
  const wait = (k, q) => {
    let t = Math.max(0, DUR() - shown());
    q = q || list;
    for (let i = 0; i < k && i < q.length; i++) t += q[i].s || 200;
    return t;
  };
  const most = () => (s.form === 'tir' ? (nar ? 8 : 12) : 12);
  const TH =
    `<svg width="0" height="0" style="position:absolute"><filter id="th" color-interpolation-filters="sRGB"><feColorMatrix values=".3 .59 .11 0 0 .3 .59 .11 0 0 .3 .59 .11 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR tableValues=".05 .35 .8 1 1 1"/><feFuncG tableValues=".02 .02 .12 .45 .85 1"/><feFuncB tableValues=".2 .5 .45 .1 .1 .8"/></feComponentTransfer></filter></svg>`.replace(
      /tableValues/g,
      'type="table" tableValues'
    );
  /* reticles */
  const two = d => `<path class="o" stroke-width="2.4" d="${d}"/><path class="c" stroke-width="1" d="${d}"/>`,
    thick = 'M-106 0h50M56 0h50M0 106V56',
    cross = 'M-56 0h49M7 0h49M0 56V7M0-106V-7',
    mil = [1, 2, 3, 4, 5]
      .flatMap(i => [
        [-i * 9.5, 0],
        [i * 9.5, 0],
        [0, i * 9.5],
        [0, -i * 9.5]
      ])
      .map(([x, y]) => `<circle class="f" cx="${x}" cy="${y}" r="1.25" stroke="#0009" stroke-width=".6"/>`)
      .join('');
  const bold = `<path class="o" stroke-width="5.4" d="${thick}"/><path class="c" stroke-width="3.6" d="${thick}"/>`,
    dot = '<circle class="f" r="1.6" stroke="#0009" stroke-width=".7"/>';
  const RET = {
    mil: bold + two(cross) + mil + dot,
    cross: two('M-106 0H-5M5 0h101M0-106V-5M0 5v101') + two('M-4 24h8M-3 36h6M-2.5 48h5M-2 60h4'.replace('2.5', '2.5')) + dot,
    dot: two('M22 0A22 22 0 1 1 22-.01M-30 0h8M22 0h8M0 22v8M0-30v8') + dot,
    chev: two('M-9 12L0 0l9 12M-4 24h8M-3 34h6M-2 44h4M-44 0h22M22 0h22')
  };
  const RING = () => {
    let k = '';
    for (let i = 0; i < 120; i++) {
      const a = (i * 3 * Math.PI) / 180,
        g1 = i % 10 === 0,
        r = g1 ? 172 : 175.5;
      k += `M${(200 + r * Math.sin(a)).toFixed(1)} ${(200 - r * Math.cos(a)).toFixed(1)}L${(200 + 179 * Math.sin(a)).toFixed(1)} ${(200 - 179 * Math.cos(a)).toFixed(1)}`;
    }
    return `<svg class="z-rg" viewBox="0 0 400 400"><path class="z-tk0" d="${k}"/><circle class="z-rl0" cx="200" cy="200" r="166"/><circle class="z-ar" cx="200" cy="200" r="166" pathLength="1000" transform="rotate(-90 200 200)"/><circle class="z-ht" data-ring cx="200" cy="200" r="168"/><circle class="z-dt" r="8"/></svg>`;
  };
  const DISC = {
    scope: () =>
      `<div class="z-disc"><canvas class="z-tb"></canvas><div class="z-gl">${TH}<div class="z-w0"><canvas class="z-wf"></canvas></div><div class="z-wd"><canvas class="z-wn"></canvas></div><div class="z-tn"></div><div class="z-vg"></div><svg class="z-rt" viewBox="-106 -106 212 212">${RET[s.ret]}</svg><div class="z-su" data-line></div><div class="z-fz"></div><div class="z-gr"></div></div>${RING()}<div class="z-tu z-tv" data-tur="vol" title="${L('Volume')}"><i></i><span></span></div><div class="z-tu z-ts" data-tur="sec" title="${L('Fine winding')}"><i></i><span>${L('FINE')}</span></div></div>`,
    radar: () =>
      `<div class="z-disc"><canvas class="z-tb"></canvas><div class="z-gl"><canvas class="z-rf"></canvas><svg class="z-rr" viewBox="0 0 320 320"></svg><div class="z-sw"></div><div class="z-gr"></div></div>${RING()}</div>`
  };

  // ── where everything stands
  const G0 = () => Math.max(1, list.length);
  function plan() {
    const I = H.inn,
      w = I.offsetWidth,
      h = I.offsetHeight,
      e = (16 * H.fs()) / 100,
      G = { w, h, e, N: G0() },
      N = G0(),
      f = $('.z-fl');
    if (s.form !== 'tir') {
      const sc = s.form === 'scope',
        D = $('.z-disc'),
        C = $('.z-col'),
        pt = sc ? 0.11 : 0,
        B = (G.B = Math.floor(nar ? Math.min(w * (sc ? 0.8 : 0.96), ((h - 3.2 * e) * (sc ? 0.5 : 0.6)) / (1 + pt)) : Math.min((h - 2 * e) / (1.02 + pt * 1.6), w * (sc ? 0.5 : 0.54)))),
        x = (G.x = nar ? (w - B) / 2 : Math.max(1.2 * e, w * 0.03)),
        y = (G.y = nar ? 3.1 * e + B * pt + (sc ? 0 : -0.2 * e) : (h - B) / 2 + B * pt * 0.5);
      D.style.cssText = `left:${x}px;top:${y}px;--B:${B}px`;
      const S = (G.S = sc ? (nar ? Math.min(w * 0.19, 5.2 * e) : Math.min(5.4 * e, h * 0.13)) : B * 0.138);
      P.style.setProperty('--rh', S + 1.7 * e + 'px');
      if (nar) C.style.cssText = `left:1.1em;right:1.1em;top:${y + B * 1.02}px;bottom:.6em;justify-content:space-between`;
      else C.style.cssText = `left:${x + B * (sc ? 1.12 : 1) + 2.2 * e}px;right:2.2em;top:3.9em;bottom:1.6em`;
      G.cx = x + B / 2;
      G.cy = y + B / 2;
      if (sc) {
        const r = $('.z-rl'),
          a = r.getBoundingClientRect(),
          b = I.getBoundingClientRect(),
          X = a.left - b.left,
          Y = a.top - b.top,
          W0 = a.width,
          m = (G.m = Math.max(1, Math.min(N, Math.floor((W0 + S * 0.18) / (S * 1.18))))),
          u = Math.min(S * 1.42, m > 1 ? (W0 - S) / (m - 1) : S);
        G.sp = k => (k < 0 ? { x: G.cx, y: G.cy, z: (G.B * 0.42) / S, o: 0 } : { x: X + S / 2 + Math.min(k, m - 1) * u, y: Y + S / 2, z: k < m ? 1 : 0.7, o: k < m ? 1 : 0 });
        G.near = (x0, y0) => (Math.abs(y0 - Y - S / 2) > S * 1.2 && x0 < X - S * 0.4 ? -1 : Math.max(0, Math.min(m - 1, Math.round((x0 - X - S / 2) / u))));
      } else {
        const R = B * 0.4,
          mxT = Math.max(total, 1);
        G.R = R;
        G.rad = T => R * (0.4 + 0.44 * Math.pow(Math.min(1, T / mxT), 0.8));
        G.big = (B * 0.19) / S;
        G.sp = (k, i, q) => {
          if (k < 0) return { x: G.cx, y: G.cy, z: G.big, o: 1 };
          const r = G.rad(wait(k, q)),
            a = (ang[i] * Math.PI) / 180;
          return { x: G.cx + r * Math.sin(a), y: G.cy - r * Math.cos(a), z: 1, o: 1, r };
        };
      }
    } else {
      const ct = $('.z-ct').offsetHeight;
      G.ct = ct;
      const top = (G.aw = nar ? 3.7 * e + h * 0.05 : h * 0.13 + 1.3 * e),
        bt = h - ct - (nar ? 0.4 : 0.8) * e;
      let S, X, Y, box;
      const L = $('.z-led');
      G.R = Math.min(4, Math.max(1, Math.ceil(N / (nar ? 4 : N > 8 ? 5 : 4))));
      if (nar) {
        const rh = Math.min((bt - top) * 0.185, w * 0.21);
        G.row = r => top + 0.6 * e + rh * (r * 1.22 + 0.5);
        box = [0.05 * w, 0.95 * w];
        G.rh = rh;
        const y1 = G.row(G.R - 1) + rh * 0.75;
        L.style.cssText = `left:1em;right:1em;height:2.6em;top:${bt - 2.9 * e}px`;
        const b2 = s.sub && h > 700 ? bt - 3.2 * e : bt;
        if (h <= 700) L.style.display = 'none';
        S = Math.min(w * 0.72, b2 - y1 - 0.8 * e);
        X = w / 2;
        Y = y1 + (b2 - y1) / 2 + 0.1 * e;
      } else {
        S = Math.min(w * 0.4, bt - top - 1 * e);
        X = w * 0.045 + S / 2;
        Y = top + (bt - top) / 2;
        box = [X + S / 2 + w * 0.045, w * 0.965];
        const y1 = top + (s.sub ? 4.4 : 1.2) * e;
        L.style.cssText = `left:${box[0]}px;width:${box[1] - box[0]}px;height:3em;top:${top + 1 * e}px`;
        const rh = Math.min((bt - y1) / (G.R * 1.22), (box[1] - box[0]) / 4.6);
        G.rh = rh;
        const gp = (bt - y1 - rh * 1.22 * G.R) / (G.R + 1);
        G.row = r => y1 + gp * (r + 1) + rh * (1.22 * r + 0.5);
      }
      G.S = S;
      G.X = X;
      G.Y = Y;
      G.box = box;
      const per = r => Math.ceil((N - r) / G.R),
        at0 = k => {
          let r = 0;
          while (k >= per(r)) {
            k -= per(r);
            r++;
          }
          const m = per(r),
            W0 = box[1] - box[0],
            u = Math.min(W0 / m, G.rh * 1.35);
          return { x: (box[0] + box[1]) / 2 + (k - (m - 1) / 2) * u, y: G.row(r), z: G.rh / S, o: 1 };
        };
      G.sp = k => (k < 0 ? { x: X, y: Y, z: 1, o: 1 } : at0(k));
      G.near = (x, y) => {
        if (Math.hypot(x - X, y - Y) < S * 0.5) return -1;
        let b = 0,
          d = 1e9;
        for (let k = 0; k < N; k++) {
          const q = at0(k),
            D = Math.hypot(q.x - x, q.y - y);
          if (D < d) {
            d = D;
            b = k;
          }
        }
        return b;
      };
    }
    f.style.setProperty('--S', G.S + 'px');
    return (GEO = G);
  }

  /** On the radar the blips keep apart. */
  function spread(q) {
    if (s.form !== 'radar') return;
    const seen = [];
    q.forEach((x, k) => {
      if (ang[x.k] === undefined) ang[x.k] = (40 + k * 137.5) % 360;
      for (let j = 0; j < 24; j++) {
        const r = GEO.rad(wait(k, q)),
          a = (ang[x.k] * Math.PI) / 180,
          X = r * Math.sin(a),
          Y = r * Math.cos(a);
        if (seen.every(p => Math.hypot(p[0] - X, p[1] - Y) > GEO.S * 1.24)) {
          seen.push([X, Y]);
          break;
        }
        ang[x.k] = (ang[x.k] + 15) % 360;
      }
    });
  }
  const HOLES = (() => {
    const R = rnd(77),
      a = [];
    for (let i = 0; i < 21; i++) {
      const q = i * 2.4 + R(),
        r = 36 + R() * 12;
      a.push(
        `<g transform="translate(${(50 + r * Math.cos(q)).toFixed(1)} ${(50 + r * Math.sin(q)).toFixed(1)})"><circle r="2.1" fill="#fff8"/><circle cx=".2" cy=".25" r="1.55" fill="#0b0908"/><path d="M-1.45.5A1.55 1.55 0 0 1 .6-1.3" stroke="#0006" stroke-width=".5" fill="none"/></g>`
      );
    }
    return '<svg class="z-hs" viewBox="0 0 100 100">' + a.join('') + '</svg>';
  })();

  /** Puts every target where it belongs; q is the order being tried while one is in the hand. */
  function look(q) {
    const f = $('.z-fl');
    if (!f || !GEO) return;
    q = q || list;
    spread(q);
    const now = { k: '=' + tk.id, art: tk.art, big: tk.art, title: tk.title, by: tk.artist };
    [now].concat(q).forEach((x, i) => {
      const k = i - 1,
        me = i === 0;
      let n = tg[x.k];
      // the target that has just been hit was a waiting one a moment ago
      if (me && !n) {
        const o = Object.keys(tg).find(j => j.split('#')[0] === tk.id);
        if (o) {
          n = tg[x.k] = tg[o];
          delete tg[o];
        }
      }
      if (!me && !n && x.id === wasId && tg['=' + wasId]) {
        n = tg[x.k] = tg['=' + wasId];
        delete tg['=' + wasId];
      }
      const fresh = !n;
      if (fresh) {
        n = tg[x.k] = el('div', 'z-tg', [el('div', 'z-nd', [el('div', 'z-pp'), el('div', 'z-fc', coverOf(x)), html(HOLES), el('div', 'z-lt')]), el('b', 'z-lb')]);
        n.style.opacity = 0;
        n.style.setProperty('--dl', '-' + ((f.children.length * 0.7) % 2.3).toFixed(1) + 's');
        n.style.transition = 'none';
        f.append(n);
      }
      n.k = x.k;
      n.x = x;
      n.title = x.title + ' \u00B7 ' + x.by;
      if (n.classList.contains('z-up')) return;
      n.classList.toggle('z-me', me);
      n.classList.toggle('z-k0', k === 0);
      n.querySelector('.z-art').classList.toggle('big', me && s.form !== 'scope');
      if (me) n.querySelector('.z-art').style.backgroundImage = urlOf(small(now, 544));
      const p = GEO.sp(k, x.k, q);
      n.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) scale(${p.z.toFixed(4)})`;
      n.style.setProperty('--iz', (1 / p.z).toFixed(2));
      n.style.opacity = p.o;
      n.style.pointerEvents = p.o ? '' : 'none';
      n.style.zIndex = me ? 20 : 30 - Math.max(0, k);
      if (fresh) {
        n.offsetWidth;
        n.style.transition = '';
      }
      put(n.querySelector('.z-lb'), me ? '' : s.form === 'tir' ? (k ? String(k + 1) : L('Next')) : time(wait(k, q)));
    });
    for (const k in tg)
      if (k !== now.k && !q.some(x => x.k === k) && !tg[k].classList.contains('z-up')) {
        const n = tg[k];
        delete tg[k];
        n.style.opacity = 0;
        n.style.pointerEvents = 'none';
        setTimeout(() => n.remove(), 450);
      }
    const m = $('.z-nx');
    if (m) {
      m.textContent = '';
      if (q[0]) m.append(el('span', 'by1', null, { text: L('Next') }), el('span', 'ti1', null, { text: q[0].title }));
    }
  }
  /** The queue, read again; the glass keeps its place in the valley when the queue shifts under it. */
  function read(turned) {
    const c = coming();
    key = c.key;
    order = c.all;
    list = c.next.slice(0, most());
    total = wait(list.length + 1, c.next.slice(0, most() + 1)) || 1;
    const o = Math.max(0, c.at);
    if (turned === undefined || !GEO) {
      cb -= o - cf;
      cp += o - cf;
      cf = o;
      if (!GEO) cp = o;
      return;
    }
    const sh = o - (cf + turned);
    cp += sh;
    cb -= sh;
    cf = o; // one step over the valley, however far the song was
  }
  function seat() {
    nar = H.nar();
    if (!$('.z-disc,.z-sc0')) return;
    if (!GEO) read();
    plan();
    paint();
    if (s.form === 'scope') Object.assign(GEO, VG);
    look();
    boards();
    second();
    world();
    pip();
    wake();
  }

  // ── painting
  function paint() {
    const G = GEO,
      d = Math.min(2, devicePixelRatio || 1),
      q = $('.z-disc,.z-sc0'),
      k = [s.form, G.w, G.h, Math.round(G.B || G.S), nar, s.see, s.awn, s.awn === 'tint' && s.form === 'tir' ? col.c1 : '', s.form === 'tir' ? G.N : ''].join();
    if (q.dataset.k === k) return;
    q.dataset.k = k;
    if (s.form === 'tir') return tir(d);
    tube(d);
    if (s.form === 'scope') valley();
    else face(d);
  }
  function tube(d) {
    const B = GEO.B,
      c = cvs('.z-tb', B * 1.18, B * 1.18, d),
      m = B * 0.59,
      R = (r, f) => {
        c.beginPath();
        c.arc(m, m, B * r, 0, 7);
        c.fillStyle = f;
        c.fill();
      },
      cg = (a, ...st) => {
        const g = c.createConicGradient(a, m, m);
        st.forEach(z => g.addColorStop(z[0], z[1]));
        return g;
      };
    c.shadowColor = '#000c';
    c.shadowBlur = B * 0.05;
    c.shadowOffsetY = B * 0.02;
    R(0.5, '#111');
    c.shadowColor = '#0000';
    const met = (a, b) => cg(-2.2, [0, b], [0.1, a], [0.2, b], [0.42, '#090a09'], [0.58, mx(b, '#000000', 0.3)], [0.66, mx(a, '#000000', 0.45)], [0.76, mx(b, '#000000', 0.3)], [1, b]);
    R(0.5, met('#8b9288', '#2b2e2a'));
    for (let i = 0; i < 220; i++) {
      const a = (i / 220) * Math.PI * 2;
      c.strokeStyle = i % 2 ? '#0009' : '#ffffff17';
      c.lineWidth = B * 0.006;
      c.beginPath();
      c.moveTo(m + B * 0.478 * Math.cos(a), m + B * 0.478 * Math.sin(a));
      c.lineTo(m + B * 0.497 * Math.cos(a), m + B * 0.497 * Math.sin(a));
      c.stroke();
    }
    R(0.474, '#050605');
    R(0.47, met('#525850', '#20231f'));
    R(0.462, '#121412');
    R(0.458, cg(1, [0, '#191c19'], [0.5, '#0d0f0d'], [1, '#191c19']));
    R(0.404, '#000');
    if (s.form === 'scope') {
      /* the turrets' feet */ c.fillStyle = lg(c, m - B * 0.14, 0, m + B * 0.14, 0, [0, '#0b0c0b'], [0.5, '#4f554d'], [1, '#0b0c0b']);
      c.fillRect(m - B * 0.14, m - B * 0.525, B * 0.28, B * 0.045);
      c.fillStyle = lg(c, 0, m - B * 0.14, 0, m + B * 0.14, [0, '#0b0c0b'], [0.5, '#4f554d'], [1, '#0b0c0b']);
      c.fillRect(m + B * 0.48, m - B * 0.14, B * 0.045, B * 0.28);
    }
  }
  /* the valley behind the glass goes round: its end meets its beginning */
  const N0 = 8;
  function valley() {
    const G = GEO,
      D = (G.D = G.B * 0.8);
    G.ST = D * (s.see === 'full' ? 1.16 : 1.3);
    G.bw = s.see === 'full' ? D * 1.1 : D * 0.6;
    $('.z-wd').style.setProperty('--bw', G.bw + 'px');
    const L = (G.L = N0 * G.ST),
      M = D * 0.9,
      k = Math.min(1, 3600 / L),
      LF = L * 0.32,
      wv = (x, l, ...a) => a.reduce((v, [f, h, p]) => v + h * Math.sin((x / l) * Math.PI * 2 * f + p), 0),
      H = D * 1.7;
    G.M = M;
    G.H = H;
    let c = cvs('.z-wf', LF + 2 * M, H, Math.min(1.5, k * 1.6));
    $('.z-wf').style.cssText = `width:${LF + 2 * M}px;height:${H}px`;
    const W1 = LF + 2 * M,
      hz = H * 0.55;
    c.fillStyle = lg(c, 0, 0, 0, hz, [0, '#4d7ba6'], [0.5, '#9dbfcf'], [0.85, '#f3dcb8'], [1, '#fbe7c6']);
    c.fillRect(0, 0, W1, H);
    const R = rnd(9);
    for (let i = 0; i < 9; i++) {
      const x = R() * LF,
        y = H * (0.14 + R() * 0.24),
        w = D * (0.18 + R() * 0.22);
      for (let j = 0; j < 6; j++) {
        const X = x + (R() - 0.5) * w,
          r = w * (0.18 + R() * 0.2);
        for (const o of [-LF, 0, LF]) glow(c, M + X + o, y + (R() - 0.5) * r * 0.3, r * 1.6, r * 0.5, '#fff6e6', 0.4);
      }
    }
    [
      [0.115, '#8fa9b8', [5, 0.022, 1], [11, 0.012, 2], [23, 0.005, 0]],
      [0.07, '#6d8a92', [4, 0.02, 3], [9, 0.014, 0.4], [27, 0.004, 2]],
      [0.032, '#4d6f66', [3, 0.014, 2], [13, 0.007, 1], [31, 0.003, 0]]
    ].forEach(([h, col, ...a]) => {
      c.beginPath();
      c.moveTo(0, H);
      for (let x = 0; x <= W1; x += 3) c.lineTo(x, hz - H * (h + wv(x - M, LF, ...a)));
      c.lineTo(W1, H);
      c.fillStyle = lg(c, 0, hz - H * 0.16, 0, hz + H * 0.02, [0, col], [1, mx(col, '#f3dcb8', 0.55)]);
      c.fill();
    });
    /* near: a wood, a meadow, grass */
    c = cvs('.z-wn', L + 2 * M, H, k);
    $('.z-wn').style.cssText = `width:${L + 2 * M}px;height:${H}px`;
    const W2 = L + 2 * M,
      g0 = x => hz - H * 0.012 + H * wv(x - M, L, [3, 0.007, 0], [8, 0.004, 1]),
      T = rnd(5),
      wrap = (x, f) => {
        for (const o of [-L, 0, L]) {
          const X = M + x + o;
          if (X > -60 && X < W2 + 60) f(X);
        }
      };
    for (let i = 0; i < 300; i++) {
      const x = T() * L,
        hh = H * (0.03 + 0.05 * T()) * (0.6 + 0.6 * Math.abs(Math.sin((x / L) * Math.PI * 6))),
        col = mx('#2d5145', '#1e3b35', T());
      wrap(x, X => {
        const y = g0(X) + 4;
        for (let j = 0; j < 4; j++) {
          const a = j / 4,
            ww = hh * (0.13 + 0.12 * a);
          poly(
            c,
            [
              [X, y - hh * (1 - a * 0.8)],
              [X + ww, y - hh * (0.62 - a * 0.62)],
              [X - ww, y - hh * (0.62 - a * 0.62)]
            ],
            col
          );
        }
      });
    }
    c.beginPath();
    c.moveTo(0, H);
    for (let x = 0; x <= W2; x += 4) c.lineTo(x, g0(x));
    c.lineTo(W2, H);
    c.fillStyle = lg(c, 0, hz, 0, H, [0, '#a7a866'], [0.18, '#7f9150'], [0.5, '#5c7a3e'], [1, '#2f4a26']);
    c.fill();
    for (let i = 0; i < 9000; i++) {
      const u = Math.pow(T(), 1.4),
        y = hz + H * 0.004 + u * H * 0.46,
        x = T() * L,
        l = H * (0.004 + 0.03 * u),
        b = (T() - 0.5) * l * 0.7,
        col = ['#c9c27a', '#8fa457', '#4c6b34', '#39572b', '#dccf8c'][Math.floor(T() * 5)];
      c.strokeStyle = col + (u < 0.3 ? '66' : '8c');
      c.lineWidth = 0.6 + 2 * u;
      wrap(x, X => {
        c.beginPath();
        c.moveTo(X, y);
        c.quadraticCurveTo(X + b * 0.2, y - l * 0.7, X + b, y - l);
        c.stroke();
      });
    }
    for (let i = 0; i < 130; i++) {
      const u = T(),
        y = hz + H * 0.05 + u * H * 0.36,
        x = T() * L,
        r = 1 + 2.6 * u,
        col = ['#fff', '#ffd95a', '#ff8a6b'][i % 3];
      wrap(x, X => {
        c.fillStyle = col;
        c.beginPath();
        c.arc(X, y, r, 0, 7);
        c.fill();
      });
    }
    VG = { D, ST: G.ST, bw: G.bw, L, M, H, hz };
  }
  function face(d) {
    const B = GEO.B * 0.8,
      c = cvs('.z-rf', B, B, d),
      m = B / 2,
      g = c.createRadialGradient(m, m, 0, m, m, m);
    g.addColorStop(0, '#0d2a1b');
    g.addColorStop(0.7, '#071a10');
    g.addColorStop(1, '#030b07');
    c.fillStyle = g;
    c.fillRect(0, 0, B, B);
    const R = rnd(3);
    for (let i = 0; i < 500; i++) {
      c.fillStyle = `rgba(190,255,210,${0.05 * R()})`;
      c.fillRect(R() * B, R() * B, 1.5, 1.5);
    }
  }
  function rings() {
    const q = $('.z-rr');
    if (!q || !GEO) return;
    const u = (160 / GEO.R) * 1;
    let h = '';
    for (let a = 0; a < 360; a += 30) {
      const x = Math.sin((a * Math.PI) / 180),
        y = -Math.cos((a * Math.PI) / 180);
      h += `<path stroke-opacity=".16" d="M${160 + x * 66} ${160 + y * 66}L${160 + x * 160} ${160 + y * 160}"/>`;
    }
    const an = list.map(x => ang[x.k]).filter(x => x !== undefined),
      fr0 = a => Math.min(180, ...an.map(b => Math.abs(((((a - b) % 360) + 540) % 360) - 180)));
    if (rings.a === undefined || fr0(rings.a) < 20) rings.a = [...Array(24)].map((_, i) => i * 15).sort((a, b) => fr0(b) - fr0(a))[0];
    const sx = Math.sin((rings.a * Math.PI) / 180),
      sy = -Math.cos((rings.a * Math.PI) / 180);
    for (const m of [5, 15, 25]) {
      if (m * 60 > total) break;
      const r = GEO.rad(m * 60) * u;
      h += `<circle cx="160" cy="160" r="${r.toFixed(1)}"/><text x="${160 + r * sx}" y="${160 + r * sy + 3}" style="paint-order:stroke;stroke:#04110a;stroke-width:4px;stroke-opacity:1">${m === 5 ? L('{1} min', 5) : m}</text>`;
    }
    if (rings.h !== h || !q.childNodes.length) {
      rings.h = h;
      q.textContent = '';
      q.append(...html('<svg>' + h + '</svg>').firstChild.childNodes);
    }
  }
  /* the gallery at a fair */
  function tir(d) {
    const G = GEO,
      { w, h, e, ct, S, X, Y, aw, box, rh } = G,
      c = cvs('.z-c0', w, h, d),
      b0 = h - ct - (nar ? 0.4 : 0.8) * e,
      [a1, a2] = { red: ['#c6352b', '#f3e7cf'], blue: ['#2f5f9e', '#f3e7cf'], tint: [mx(col.c1, '#000000', 0.08), mx(col.c3, '#ffffff', 0.3)] }[s.awn];
    const R = rnd(21);
    /* planks */
    c.fillStyle = '#1f4a48';
    c.fillRect(0, 0, w, h);
    let x = 0,
      i = 0;
    while (x < w) {
      const pw = 46 + R() * 16;
      c.fillStyle = lg(c, x, 0, x + pw, 0, [0, '#0006'], [0.04, mx('#2b6360', '#1b413f', R())], [0.96, mx('#2b6360', '#1b413f', R())], [1, '#0008']);
      c.fillRect(x, 0, pw, h);
      for (let j = 0; j < 16; j++) {
        c.strokeStyle = R() < 0.5 ? '#0000001f' : '#ffffff0d';
        c.lineWidth = 1;
        const X0 = x + R() * pw,
          y0 = R() * h,
          l = 60 + R() * 160;
        c.beginPath();
        c.moveTo(X0, y0);
        c.bezierCurveTo(X0 + 3, y0 + l * 0.3, X0 - 3, y0 + l * 0.6, X0 + 1, y0 + l);
        c.stroke();
      }
      x += pw;
    }
    /* painted hills and stars on the wall */
    c.fillStyle = '#e8b04a2b';
    for (let i = 0; i < 26; i++) {
      const X0 = R() * w,
        Y0 = aw + R() * (b0 - aw) * 0.7,
        r = 5 + R() * 8;
      c.beginPath();
      for (let k = 0; k < 10; k++) {
        const a = (k * Math.PI) / 5 - Math.PI / 2,
          q = k % 2 ? r * 0.42 : r;
        c.lineTo(X0 + q * Math.cos(a), Y0 + q * Math.sin(a));
      }
      c.fill();
    }
    c.fillStyle = '#143633';
    c.beginPath();
    c.moveTo(0, b0);
    for (let X0 = 0; X0 <= w; X0 += 6) c.lineTo(X0, b0 - h * (0.1 + 0.05 * Math.sin(X0 * 0.011) + 0.025 * Math.sin(X0 * 0.031)));
    c.lineTo(w, b0);
    c.fill();
    c.fillStyle = lg(c, 0, aw - 10, 0, aw + h * 0.2, [0, '#000b'], [1, '#0000']);
    c.fillRect(0, aw - 10, w, h * 0.2 + 10);
    glow(c, X, Y, S * 0.9, S * 0.75, '#ffd18a', 0.3);
    glow(c, (box[0] + box[1]) / 2, G.row(0) + rh * 0.4, (box[1] - box[0]) * 0.75, rh * 2.2, '#ffd18a', 0.22);
    /* shelves */
    const wood = (x, y, W, H, a = '#a8713d', b = '#5c3618') => {
      c.fillStyle = lg(c, 0, y, 0, y + H, [0, a], [0.14, mx(a, '#ffffff', 0.22)], [0.2, a], [1, b]);
      c.fillRect(x, y, W, H);
      for (let j = 0; j < W / 26; j++) {
        c.strokeStyle = '#2b14071f';
        c.lineWidth = 1;
        const X0 = x + R() * W,
          Y0 = y + H * (0.25 + R() * 0.7);
        c.beginPath();
        c.moveTo(X0, Y0);
        c.lineTo(Math.min(x + W, X0 + 30 + R() * 90), Y0 + R() * 2 - 1);
        c.stroke();
      }
    };
    for (let r = 0; r < G.R; r++) {
      const y = G.row(r) + rh * 0.5,
        X0 = box[0] - 0.6 * e,
        W0 = box[1] - box[0] + 1.2 * e;
      c.fillStyle = lg(c, 0, y + rh * 0.13, 0, y + rh * 0.45, [0, '#000a'], [1, '#0000']);
      c.fillRect(X0, y + rh * 0.13, W0, rh * 0.32);
      wood(X0, y - rh * 0.03, W0, rh * 0.055, '#c48b52', '#8a5a2c');
      wood(X0, y + rh * 0.025, W0, rh * 0.115);
      for (const z of [0.06, 0.94]) {
        c.fillStyle = '#3a2210';
        poly(
          c,
          [
            [X0 + W0 * z - 4, y + rh * 0.14],
            [X0 + W0 * z + 4, y + rh * 0.14],
            [X0 + W0 * z, y + rh * 0.3]
          ],
          '#3a2210'
        );
      }
    }
    /* the big target hangs on two chains */
    for (const m of [-1, 1]) {
      c.strokeStyle = '#1c1512';
      c.lineWidth = 5;
      c.beginPath();
      c.moveTo(X + m * S * 0.3, nar ? G.row(G.R - 1) + rh * 0.62 : aw - 20);
      c.lineTo(X + m * S * 0.3, Y - S * 0.36);
      c.stroke();
      c.strokeStyle = '#c9b48a';
      c.lineWidth = 2;
      c.setLineDash([5, 4]);
      c.beginPath();
      c.moveTo(X + m * S * 0.3, nar ? G.row(G.R - 1) + rh * 0.62 : aw - 20);
      c.lineTo(X + m * S * 0.3, Y - S * 0.36);
      c.stroke();
      c.setLineDash([]);
    }
    c.fillStyle = '#0004';
    c.beginPath();
    c.ellipse(X + S * 0.03, Y + S * 0.045, S * 0.505, S * 0.505, 0, 0, 7);
    c.fill();
    /* the counter */
    wood(-5, b0, w + 10, 0.75 * e, '#b97f47', '#7a4a22');
    c.fillStyle = lg(c, 0, b0 + 0.75 * e, 0, h, [0, '#3b2010'], [0.25, '#59331a'], [1, '#24130a']);
    c.fillRect(0, b0 + 0.75 * e, w, h);
    for (let X0 = 0; X0 < w; X0 += nar ? 70 : 104) {
      c.strokeStyle = '#0007';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(X0, b0 + 0.75 * e);
      c.lineTo(X0, h);
      c.stroke();
      c.strokeStyle = '#ffffff10';
      c.beginPath();
      c.moveTo(X0 + 2, b0 + 0.75 * e);
      c.lineTo(X0 + 2, h);
      c.stroke();
    }
    c.fillStyle = lg(c, 0, b0 + 0.75 * e, 0, b0 + 1.9 * e, [0, '#000a'], [1, '#0000']);
    c.fillRect(0, b0 + 0.75 * e, w, 1.2 * e);
    /* spent corks */
    for (let i = 0; i < (nar ? 5 : 11); i++) {
      const x = R() * w,
        y = b0 + 0.18 * e + R() * 0.3 * e;
      c.save();
      c.translate(x, y);
      c.rotate(R() * 0.8 - 0.4);
      c.fillStyle = lg(c, 0, -5, 0, 5, [0, '#e6bd85'], [1, '#8f6334']);
      c.fillRect(-7, -4.5, 14, 9);
      c.fillStyle = '#c8955a';
      c.fillRect(5, -4.5, 2.5, 9);
      c.restore();
    }
    /* the canopy */
    const n0 = nar ? 9 : 17,
      u = w / n0,
      y0 = aw - 1.6 * e;
    for (let i = 0; i < n0; i++) {
      c.save();
      c.beginPath();
      c.moveTo(i * u, 0);
      c.lineTo((i + 1) * u + 0.5, 0);
      c.lineTo((i + 1) * u + 0.5, y0);
      c.arc((i + 0.5) * u, y0, u / 2 + 0.3, 0, Math.PI);
      c.closePath();
      c.shadowColor = '#0009';
      c.shadowBlur = 10;
      c.shadowOffsetY = 6;
      const a = i % 2 ? a1 : a2;
      c.fillStyle = lg(c, 0, 0, 0, y0 + u / 2, [0, mx(a, '#000000', 0.55)], [0.55, mx(a, '#000000', 0.12)], [0.7, a], [0.72, mx(a, '#000000', 0.3)], [0.78, a], [1, mx(a, '#000000', 0.2)]);
      c.fill();
      c.restore();
    }
    /* bulbs */
    const g1 = cvs('.z-g1', w, h, 1),
      g2 = cvs('.z-g2', w, h, 1),
      nb = nar ? 14 : 26,
      yb = (y0 + u / 2) * 0.7 + 0.1 * e;
    for (let i = 0; i < nb; i++) {
      const x = ((i + 0.5) * w) / nb;
      c.fillStyle = '#2a1a10';
      c.fillRect(x - 3, yb - 7, 6, 6);
      c.fillStyle = '#e8c98a';
      c.beginPath();
      c.arc(x, yb + 2, 5, 0, 7);
      c.fill();
      const g = i % 2 ? g1 : g2;
      glow(g, x, yb + 2, 46, 46, '#ffc163', 0.75);
      glow(g, x, yb + 2, 7, 7, '#fffbe9', 1);
    }
    for (const g of [g1, g2]) glow(g, w / 2, aw + h * 0.06, w * 0.6, h * 0.2, '#ffc163', 0.16);
  }

  // ── the world in the glass
  function boards() {
    if (s.form !== 'scope') return;
    const w = $('.z-wd'),
      keep = {};
    order.forEach((x, j) => {
      if (Math.abs(j - cp) > 2.5 && Math.abs(j - cf) > 2.5) return;
      const me = j === cf,
        id = me ? '=' + tk.id : x.k;
      let n = bd[id] || bd[x.k] || bd['=' + x.id];
      if (!n) {
        n = el('div', 'z-bd', [el('div', 'z-lg'), el('div', 'z-fr', [coverOf(x, '', 544), el('div', 'z-hl')])]);
        w.append(n);
      }
      n.j = j;
      n.querySelector('.z-art').classList.toggle('big', me);
      if (me) n.querySelector('.z-art').style.backgroundImage = urlOf(tk.art);
      keep[id] = n;
    });
    for (const k in bd) if (!Object.values(keep).includes(bd[k])) bd[k].remove();
    bd = keep;
  }
  function world() {
    if (s.form !== 'scope' || !GEO?.L) return;
    const G = GEO,
      { D, ST, L, M, H, hz } = G,
      X = ((((cp + cb) * ST) % L) + L) % L,
      fr = Math.abs(cp - Math.round(cp)) * 2,
      k = 1 - (s.see === 'full' ? 0.1 : 0.2) * sm(fr),
      i = Math.floor(cp),
      f = cp - i,
      ye = j => (s.see === 'full' ? 0 : YS[(((j + cb) % 8) + 8) % 8] * D),
      yv = ye(i) * (1 - f) + ye(i + 1) * f,
      sw = s.sway && !calm() && (playing() || held),
      T = performance.now() / 1000,
      ox = (sw ? (Math.sin(T * 0.9) * 0.6 + Math.sin(T * 0.53)) * D * 0.006 : 0) - mxs * D * 0.05,
      oy = (sw ? (Math.sin(T * 1.1 + 1) * 0.6 + Math.sin(T * 0.61)) * D * 0.006 : 0) - mys * D * 0.05,
      cy = hz + D * 0.07,
      a = $('.z-wd').style,
      b = $('.z-w0').style;
    a.transform = `translate3d(${(D / 2 - (M + X) * k + ox).toFixed(2)}px,${(D / 2 - (cy + yv) * k + oy).toFixed(2)}px,0) scale(${k.toFixed(4)})`;
    const kf = 1 - (1 - k) * 0.5;
    b.transform = `translate3d(${(D / 2 - (M + X * 0.32) * kf + ox * 0.5).toFixed(2)}px,${(D / 2 + D * 0.07 - yv * 0.3 - (hz + D * 0.07) * kf + oy * 0.5 - D * 0.0).toFixed(2)}px,0) scale(${kf.toFixed(4)})`;
    for (const id in bd) {
      const q = bd[id],
        d = q.j - cp,
        v = Math.abs(d) < 1.45;
      if (q.v !== v) {
        q.v = v;
        q.style.visibility = v ? '' : 'hidden';
      }
      if (v) q.style.transform = `translate(${(M + X + d * ST).toFixed(1)}px,${(cy + ye(q.j)).toFixed(1)}px)`;
    }
    $('.z-vg').style.transform = `translate(${(mxs * D * 0.035 - cv * D * 0.012 - ox * 0.6).toFixed(1)}px,${(mys * D * 0.035 - oy * 0.6).toFixed(1)}px)`;
  }

  function step(d) {
    const on = playing();
    if (d > 1) {
      cp = cf;
      cv = 0;
      mxs = mX = mys = mY = 0;
    }
    mxs += (mX - mxs) * Math.min(1, d * 5);
    mys += (mY - mys) * Math.min(1, d * 5);
    if (s.form === 'scope') {
      if (!held && performance.now() > hold0) {
        const w = 8.2,
          z = 0.78,
          n = Math.max(1, Math.ceil(Math.min(d, 0.1) / 0.012));
        for (let i = 0; i < n; i++) {
          const h = Math.min(d, 0.1) / n;
          cv += (-w * w * (cp - cf) - 2 * z * w * cv) * h;
          cp += cv * h;
        }
        if (Math.abs(cp - cf) < 0.0008 && Math.abs(cv) < 0.01) {
          cp = cf;
          cv = 0;
        }
      }
      world();
      const v = volume(),
        a = $('.z-tv');
      if (a) {
        a.firstChild.style.transform = `translateX(${((v * 2.4) % 8).toFixed(1)}px)`;
        put(a.lastChild, (nar ? '' : L('VOLUME') + ' ') + v);
        $('.z-ts i').style.transform = `translateY(${(((secA % 8) + 8) % 8).toFixed(1)}px)`;
      }
    }
    if (s.form === 'radar' && on) {
      swA = (swA + d * 62) % 360;
      const w = $('.z-sw');
      if (w) w.style.transform = `rotate(${swA.toFixed(1)}deg)`;
      for (const k in tg) {
        if (ang[k] === undefined) continue;
        const l = tg[k].querySelector('.z-lt'),
          x = (((swA - ang[k]) % 360) + 360) % 360,
          o = x < 130 ? Math.pow(1 - x / 130, 2) : 0;
        l.style.opacity = o.toFixed(2);
        l.style.transform = `scale(${(0.8 + 0.35 * Math.min(1, x / 60)).toFixed(3)})`;
      }
    }
    pip();
    return s.form !== 'tir' && (on || held || cp !== cf || performance.now() < live);
  }
  let pipOf = null,
    pipAt = -1;
  const run = motor(H.node, step),
    wake = () => {
      live = performance.now() + 1200;
      run();
    };
  function pip() {
    const f = cl(shown() / DUR()),
      q = $('.z-rg');
    // four times a second is enough for a ring that takes minutes; drawn with every picture it cost more than all the rest
    if (!q || (q === pipOf && Math.abs(f - pipAt) * DUR() < 0.25)) return;
    pipOf = q;
    pipAt = f;
    const d = q.querySelector('.z-dt');
    q.querySelector('.z-ar').setAttribute('stroke-dasharray', `${Math.max(0.01, f * 1000).toFixed(1)} 2000`);
    d.setAttribute('cx', 200 + 166 * Math.sin(f * 2 * Math.PI));
    d.setAttribute('cy', 200 - 166 * Math.cos(f * 2 * Math.PI));
  }
  /** Once a second: the times, the places on the radar, the holes, when the queue ends. */
  function second() {
    if (!GEO || busy()) return;
    look();
    rings();
    const c = coming().next,
      e = new Date(Date.now() + wait(c.length, c) * 1000);
    all('.z-end', x => put(x, L('the queue lasts until {1}', String(e.getHours()).padStart(2, '0') + ':' + String(e.getMinutes()).padStart(2, '0'))));
    all('.z-left', x => put(x, L('{1} left', time(DUR() - shown()))));
    all('.z-tg.z-me .z-hs g', (x, i) => x.classList.toggle('on', i < Math.floor((shown() / DUR()) * 21)));
  }
  function bang() {
    if (calm()) return;
    if (s.form === 'scope') {
      $('.z-fz').animate([{ opacity: 0 }, { opacity: 0.75, offset: 0.12 }, { opacity: 0 }], { duration: 260 });
      $('.z-disc').animate([{ transform: 'none' }, { transform: 'translate(.4%,-2.2%) scale(1.018)', offset: 0.12 }, { transform: 'translateY(.6%)', offset: 0.5 }, { transform: 'none' }], {
        duration: 480,
        easing: 'ease-out'
      });
    } else {
      const q = $('.z-tg.z-me .z-nd');
      if (q) q.animate([{ transform: 'none' }, { transform: 'scale(.95) rotate(-3deg)', offset: 0.2 }, { transform: 'rotate(2deg)', offset: 0.55 }, { transform: 'none' }], { duration: 420 });
    }
  }

  // ── the hand
  function carried(n) {
    const x = n.x,
      base = list.slice();
    let ox = 0,
      oy = 0,
      z = 1,
      at = null,
      q = base;
    const z0 = H.inn.getBoundingClientRect();
    return {
      click: () => playNow(x.k),
      lift: e => {
        held = n;
        const b = n.getBoundingClientRect();
        ox = b.left + b.width / 2 - e.clientX;
        oy = b.top + b.height / 2 - e.clientY;
        z = GEO.sp(Math.max(0, base.indexOf(x)), x.k).z;
        n.classList.add('z-up');
        $('.z-ex').classList.add('z-sh');
      },
      move: (dx, dy, e) => {
        const X = e.clientX - z0.left,
          Y = e.clientY - z0.top,
          r = $('.z-ex').getBoundingClientRect(),
          out = e.clientX > r.left - 10 && e.clientX < r.right + 10 && e.clientY > r.top - 10 && e.clientY < r.bottom + 10;
        let k;
        n.style.transform = `translate(${X + ox}px,${Y + oy}px) scale(${z * 1.1})`;
        $('.z-ex').classList.toggle('on', out);
        const o = base.filter(y => y !== x);
        if (s.form === 'radar') {
          const A = X - GEO.cx,
            B = Y - GEO.cy,
            r = Math.hypot(A, B);
          ang[x.k] = ((Math.atan2(A, -B) * 180) / Math.PI + 360) % 360;
          if (r < GEO.B * 0.1) k = -1;
          else {
            k = 0;
            while (k < o.length && GEO.rad(wait(k, o) + (o[k].s || 200) * 0.5) < r) k++;
          }
        } else k = s.form === 'scope' && Math.hypot(X - GEO.cx, Y - GEO.cy) < GEO.B * 0.45 ? -1 : GEO.near(X, Y);
        if (out) k = -2;
        if (k === at) return;
        at = k;
        if (k >= 0) o.splice(k, 0, x);
        q = o;
        look(o);
        put(n.querySelector('.z-lb'), k === -1 ? L('Play') : k === -2 ? L('Take out') : s.form === 'tir' ? (k ? String(k + 1) : L('Next')) : time(wait(k, o)));
      },
      end: ok => {
        held = null;
        n.classList.remove('z-up');
        $('.z-ex').classList.remove('z-sh', 'on');
        if (ok && at === -1) playNow(x.k);
        else if (ok && at === -2) takeOut(x.k, H.node);
        else if (ok && at !== null) {
          if (comeNext(q.map(y => y.k))) list = q;
        }
        if (at === -2) list = base.filter(y => y !== x);
        look();
        wake();
      }
    };
  }
  /** Sideways over what plays: the next song or the one before. */
  const turn = d => {
    if (d > 0) next();
    else prev();
  };
  function find(e) {
    const t = e.target,
      tur = t.closest('[data-tur]'),
      n = t.closest('.z-tg');
    if (t.closest('.right,.kr,.seek,button')) return null;
    if (tur && tur.dataset.tur === 'vol') {
      const v = volume();
      return {
        now: true,
        move: dx => {
          setVolume(clamp(Math.round(v + dx * 0.35), 0, 100));
          note(L('Volume {1}', volume() + '%'));
          wake();
        }
      };
    }
    if (tur) {
      const t0 = pos(),
        a0 = secA,
        w = winder((e, dx, dy) => {
          secA = a0 + dy;
          wake();
          return cl((t0 - dy * 0.08) / DUR());
        });
      return w;
    }
    if (t.closest('[data-ring]')) {
      const r = $('.z-rg').getBoundingClientRect();
      let last;
      return winder(e => {
        const f = (Math.atan2(e.clientX - r.left - r.width / 2, -(e.clientY - r.top - r.height / 2)) / (2 * Math.PI) + 1) % 1;
        if (last !== undefined && Math.abs(f - last) > 0.5) return last > 0.5 ? 0.999 : 0;
        last = f;
        return f;
      });
    }
    if (n && !n.classList.contains('z-me')) return carried(n);
    if (n)
      return {
        click: toggle,
        move: dx => {
          n.querySelector('.z-nd').style.transform = `translate(${(dx * 0.35) / GEO.sp(-1).z}px)`;
        },
        end: (ok, dx) => {
          n.querySelector('.z-nd').style.transform = '';
          if (ok && Math.abs(dx) > 50) turn(-dx);
        }
      };
    if (s.form === 'scope' && t.closest('.z-gl')) {
      const c0 = cp;
      return {
        click: toggle,
        lift: () => {
          held = t;
          wake();
        },
        move: dx => {
          cp = clamp(c0 - dx / GEO.ST, c0 - 1.1, c0 + 1.1);
        },
        end: ok => {
          held = null;
          const d = cp - c0;
          if (ok && Math.abs(d) > 0.16) turn(d);
          wake();
        }
      };
    }
    return null;
  }

  return {
    form: () => [s.form, s.ret].join(),
    cls: () => `v-${s.form} z-x-${s.see} z-q-${s.gls} z-w-${s.form === 'radar' ? s.rad : s.rcol}${s.sub ? ' z-sb' : ''}${playing() ? '' : ' z-pz'}`,
    build: () => {
      nar = H.nar();
      GEO = null;
      tg = {};
      bd = {};
      sec = -1;
      const P1 = H.parts(),
        ex = el('div', 'z-ex', null, { text: L('Take out') });
      if (find.on !== H.inn) {
        find.on = H.inn;
        busy = hands(H.inn, find);
        H.inn.addEventListener('pointermove', e => {
          const g = s.form === 'scope' && e.pointerType === 'mouse' && $('.z-gl'),
            r = g && g.getBoundingClientRect();
          if (!r) return;
          const x = ((e.clientX - r.left) / r.width) * 2 - 1,
            y = ((e.clientY - r.top) / r.height) * 2 - 1,
            i = Math.hypot(x, y) < 1;
          mX = i ? x : 0;
          mY = i ? y : 0;
          if (s.sway) wake();
        });
      }
      if (s.form === 'tir') {
        P1.line = el('span');
        return [
          el('div', 'z-sc0', [el('canvas', 'z-c0'), el('div', 'z-dk'), el('canvas', 'z-g1'), el('canvas', 'z-g2')]),
          el('div', 'z-led', P1.line),
          el('div', 'z-fl'),
          ex,
          el('div', 'z-ct', [H.name(), el('div', '', nar ? [H.seek(), H.keys()] : [H.keys(), H.seek()]), el('div', 'z-nx')])
        ];
      }
      const disc = html(DISC[s.form]()),
        col1 = el('div', 'z-col', [
          el('div', 'z-hud', [el('span', 'z-left'), el('span', 'z-end')]),
          H.name(),
          nar ? (s.form === 'radar' && s.sub ? (P1.sung = el('div', 'z-sung')) : null) : H.side('z-side'),
          s.form === 'scope' ? el('div', 'z-rl') : null,
          H.keys()
        ]);
      P1.line = disc.querySelector('.z-su') || P1.sung;
      return [disc, col1, el('div', 'z-fl'), ex];
    },
    seat,
    wake,
    track: () => {
      const old = wasId;
      if (old === tk.id && GEO) {
        read();
        seat();
        return;
      }
      if (!GEO || !old) {
        wasId = tk.id;
        seat();
        return;
      }
      const c = cf,
        ids = order.map(x => x.id),
        d = ids.indexOf(tk.id) >= 0 && ids.indexOf(tk.id) < c ? -1 : 1;
      if (d > 0 && s.gap === 'shot' && s.form !== 'radar') {
        bang();
        const b = bd['=' + old];
        if (b && s.form === 'scope' && !calm()) {
          b.classList.add('z-dn0');
          hold0 = performance.now() + 230;
          setTimeout(() => b.classList.remove('z-dn0'), 1500);
        }
      }
      read(d);
      wasId = tk.id;
      seat();
      setTimeout(() => {
        if (GEO && !busy()) boards();
      }, 1600);
    },
    tick: () => {
      const on = playing(),
        n = Math.floor(shown());
      if (on !== wasOn) {
        wasOn = on;
        H.classes();
      }
      if (!GEO) return;
      if (!busy() && coming().key !== key) {
        read();
        seat();
      }
      if (n !== sec) {
        sec = n;
        second();
      }
      wake();
    }
  };
};

// ───────────── the cassette: the queue in tapes ─────────────

ROOMS.radio = function (H) {
  const s = H.cfg,
    { $, $$, all, cvs } = brushes(H),
    P = H.node;
  let nar = false,
    GEO = null,
    list = [],
    key = '',
    sec = -1,
    wasId = '',
    wasOn = null,
    busy = () => false,
    tg = {},
    hold = 0,
    live = 0,
    vt = 0,
    slip = 0;
  const sa = [0, 0],
    lvl = [0, 0],
    DUR = () => dur() || 1,
    wait = (k, q) => {
      let t = Math.max(0, DUR() - shown());
      q = q || list;
      for (let i = 0; i < k && i < q.length; i++) t += q[i].s || 200;
      return t;
    };
  const TAPE = () => {
    const S = { c: colors() },
      [a, b] = { solid: [mx(S.c[1], '#000000', 0.1), mx(S.c[1], '#000000', 0.5)], black: ['#3a3736', '#161514'], clear: [mx(S.c[2], '#ffffff', 0.6), mx(S.c[2], '#ffffff', 0.35)] }[s.shell],
      cl0 = s.shell === 'clear',
      W = 'M56 39H104A13 13 0 0 1 104 65H56A13 13 0 0 1 56 39Z',
      ink = '#23304f',
      pa = s.lab === 'paper';
    return `<svg class="z-sh" viewBox="0 0 160 101"><defs><linearGradient id="g1" x1="0" y1="0" x2=".3" y2="1"><stop stop-color="${mx(a, '#ffffff', 0.25)}"/><stop offset=".25" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient><clipPath id="lc"><path clip-rule="evenodd" d="M13 8H147A4 4 0 0 1 151 12V70A4 4 0 0 1 147 74H13A4 4 0 0 1 9 70V12A4 4 0 0 1 13 8Z${W}"/></clipPath></defs>
<path fill-rule="evenodd" fill="url(#g1)" fill-opacity="${cl0 ? 0.34 : 1}" d="M6 .5H154A5.5 5.5 0 0 1 159.5 6V95A5.5 5.5 0 0 1 154 100.5H6A5.5 5.5 0 0 1 .5 95V6A5.5 5.5 0 0 1 6 .5Z${W}"/><path d="M6 1.5H154" stroke="#ffffff80" stroke-width="1"/>
<g clip-path="url(#lc)">${pa ? `<rect x="9" y="8" width="142" height="66" fill="#fbf5e6"/><path d="M9 32H151M9 70H151" stroke="#5b86b855" stroke-width=".7"/><path d="M9 26h142v3.5H9z" fill="${S.c[0]}"/><path d="M9 66h142v8H9z" fill="${S.c[1]}"/><image x="12" y="34" width="28" height="28" preserveAspectRatio="xMidYMid slice"/><image x="120" y="34" width="28" height="28" preserveAspectRatio="xMidYMid slice"/>` : `<image x="9" y="8" width="142" height="66" preserveAspectRatio="xMidYMid slice"/><path d="M9 8h142v18H9z" fill="#fbf5e6"/><path d="M9 26h142v1H9z" fill="#0004"/>`}
<rect x="13" y="11" width="11" height="12" rx="1.5" fill="${S.c[0]}"/><text x="18.5" y="20.5" text-anchor="middle" font-family="Jost,sans-serif" font-weight="800" font-size="10" fill="#fff">${L('A')}</text><text class="z-ttl" x="29" y="21" font-family="SidearmHand,'Segoe Print',cursive" font-weight="700" font-size="13" fill="${ink}"></text></g>
<path fill="none" stroke="#0007" stroke-width="1.200" d="${W}"/><path d="M36 100.5L41 80.5Q41.5 79 43 79H117Q118.5 79 119 80.5L124 100.5Z" fill="#0003" stroke="#0004" stroke-width=".7"/><path d="M42 80H118" stroke="#ffffff40" stroke-width=".7"/>
${[
  [52, 92, 3],
  [108, 92, 3],
  [66, 94, 2],
  [94, 94, 2]
]
  .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="#0b0a0a"/>`)
  .join('')}${[
      [6, 6],
      [154, 6],
      [6, 95],
      [154, 95],
      [80, 87]
    ]
      .map(
        ([x, y]) =>
          `<circle cx="${x}" cy="${y}" r="2.200" fill="#c9c5be"/><path d="M${x - 1.4} ${y - 1.4}L${x + 1.4} ${y + 1.4}M${x - 1.4} ${y + 1.4}L${x + 1.4} ${y - 1.4}" stroke="#4a4642" stroke-width=".7"/>`
      )
      .join('')}</svg>`.replace(/(\.\d)00/g, '$1');
  };
  const HUB =
    '<svg viewBox="0 0 40 40" width="100%" height="100%"><circle cx="20" cy="20" r="19.5" fill="#f4efe6" stroke="#0005"/><circle cx="20" cy="20" r="13" fill="#17130f"/><g fill="#f4efe6">'.replace(
      '.5',
      '.5'
    ) +
    [0, 60, 120, 180, 240, 300].map(a => `<path d="M17.8 6h4.400v7.5h-4.400z" transform="rotate(${a} 20 20)"/>`.replace(/(\.\d)00/g, '$1')).join('') +
    '</g><circle cx="29" cy="5.5" r="1.200" fill="#d9423a"/></svg>'.replace(/(\.\d)00/g, '$1');
  const WELL = `<div class="z-wl"><div class="z-rc0"></div><div class="z-cs"><div class="z-in0"></div><div class="z-pk"></div><div class="z-pk z-r0"></div><div class="z-hb">${HUB}</div><div class="z-hb z-r0">${HUB}</div><div class="z-shw"></div><div class="z-gs"></div><div class="z-hh" data-reel></div><div class="z-hh z-r0" data-reel></div></div><div class="z-do"></div></div>`;
  const VU = () => {
      const pt = (a, r) => {
        a *= Math.PI / 180;
        return (50 + r * Math.sin(a)).toFixed(1) + ' ' + (66 - r * Math.cos(a)).toFixed(1);
      };
      let k = '';
      for (let a = -42; a <= 42; a += 6) k += `M${pt(a, 50)}L${pt(a, a % 12 ? 52.5 : 54)}`;
      return `<div class="z-vu"><svg viewBox="0 0 100 58"><path d="M${pt(-42, 50)}A50 50 0 0 1 ${pt(42, 50)}" fill="none" stroke="#2a1a10" stroke-width=".9"/><path d="${k}" stroke="#2a1a10" stroke-width=".7"/><path d="M${pt(20, 50.8)}A51 51 0 0 1 ${pt(42, 50.8)}" fill="none" stroke="#c8321c" stroke-width="2.4"/>${[
        '20',
        '10',
        '7',
        '5',
        '3',
        '0',
        '3'
      ]
        .map((x, i) => {
          const [a, b] = pt(-40 + i * 13.4, 56.5).split(' ');
          return `<text x="${a}" y="${b}" font-size="5" font-family="Jost,sans-serif" font-weight="700" text-anchor="middle" fill="${i > 4 ? '#c8321c' : '#2a1a10'}">${x}</text>`;
        })
        .join('')}<text x="50" y="42" font-size="7.5" font-family="Jost,sans-serif" font-weight="800" text-anchor="middle" fill="#2a1a10">VU</text></svg><i></i></div>`;
    },
    CN = `<div class="z-cn" data-tur="sec" title="${L('The counter: pull it up or down to wind')}">${[0, 1, 2].map(() => `<b><span>${[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(x => x + '<br>').join('')}</span></b>`).join('')}</div>`,
    KN = () => `<div class="z-kn" data-tur="vol" title="${L('Volume')}"><i></i><span></span></div>`;
  const DL = () => {
    let k = '';
    for (let i = 0; i <= 40; i++) k += `M${8 + i * 4.6} ${i % 5 ? 9 : 5}V14`;
    return `<div class="z-dial" data-seek2><svg viewBox="0 0 200 40" preserveAspectRatio="none"><path d="${k}" stroke="#3a2412" stroke-width=".7" vector-effect="non-scaling-stroke"/></svg><i></i><span class="tm z-now"></span><span class="tm z-left"></span></div>`;
  };

  // ── where everything stands
  const bx = (q, x, y, w, h) => {
    const e = $(q);
    if (!e) return;
    e.hidden = w === undefined;
    if (w !== undefined) Object.assign(e.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h === undefined ? '' : h + 'px' });
  };
  function plan() {
    const I = H.inn,
      w = I.offsetWidth,
      h = I.offsetHeight,
      e = (16 * H.fs()) / 100,
      G = { w, h, e },
      N = Math.max(1, list.length),
      K = 3.95 * e,
      sk = sh.seek === 'line' ? 2.2 * e : 2.8 * e;
    let cw, cx, cy, st;
    if (s.form === 'deck') {
      if (nar) {
        const y0 = 3.2 * e,
          dh = (s.sub ? 6.1 : 3.9) * e;
        bx('.z-dp', 0.8 * e, y0, w - 1.6 * e, dh);
        cw = Math.min(w - 3.4 * e, (h - y0 - dh - K - sk - 6.4 * e) * 0.72 * 1.585);
        const ch = cw / 1.585,
          p = (cw / 160) * 6;
        cx = (w - cw) / 2;
        cy = y0 + dh + p + 0.7 * e;
        const yb = cy + ch + p + 0.4 * e;
        bx('.z-bt', 0.8 * e, yb, w - 1.6 * e);
        bx('.z-mt');
        G.m = G.zone = 0;
        st = [0.8 * e, w - 0.8 * e, yb + K + sk + 1.3 * e, h - 0.8 * e];
      } else {
        const L = w * 0.032,
          LW = Math.min(w * 0.57, (h - 5 * e) * 1.05),
          yB = h - 1.2 * e - K - sk - 0.3 * e;
        const mh0 = Math.max(4.6 * e, Math.min(9.5 * e, h * 0.17)),
          top = 1.3 * e;
        let ch = yB - top - mh0 - 3.4 * e;
        cw = Math.min(LW - 1.6 * e, ch * 1.585) * 0.96;
        ch = cw / 1.585;
        const p = (cw / 160) * 6,
          sl = yB - top - ch - 2 * p - 1.4 * e,
          mh = Math.min(sl, 10.5 * e);
        cx = L + (LW - cw) / 2;
        const g0 = Math.max(0, sl - mh) / 2;
        bx('.z-mt', L, top + g0, LW, mh);
        cy = top + g0 + mh + 0.9 * e + p;
        bx('.z-bt', L, Math.min(yB, cy + ch + p + 1.1 * e), LW);
        const X = L + LW + w * 0.03,
          W = w - X - w * 0.03,
          dh = (s.sub ? 8.6 : 5.6) * e;
        bx('.z-dp', X, 3.9 * e, W, dh);
        st = [X, X + W, 3.9 * e + dh + 1.1 * e, h - 1.2 * e];
      }
      const [x0, x1, y0, y1] = st,
        rh = Math.min(nar ? 3.7 * e : 5.2 * e, Math.max(3 * e, (y1 - y0) / Math.max(1, N) - 0.4 * e)),
        pt = rh + 0.42 * e,
        m = (G.m = Math.max(0, Math.min(N, Math.floor((y1 - y0 + 0.42 * e) / pt))));
      G.S = x1 - x0;
      G.T = rh;
      G.st = st;
      G.rh = rh;
      G.pt = pt;
      G.sp = k => ({ x: (x0 + x1) / 2, y: y0 + rh / 2 + Math.min(k, m) * pt, z: 1, o: k < m ? 1 : 0 });
      G.near = (x, y) => Math.max(0, Math.min(m - 1, Math.round((y - y0 - rh / 2) / pt)));
    } else if (s.form === 'boom') {
      const X = nar ? 0.6 * e : w * 0.05,
        BW = w - 2 * X;
      let by, bh, sd;
      if (nar) {
        by = 5.2 * e;
        const qh = Math.min(h * 0.2, 8.4 * e);
        bh = h - by - qh - K - 2.6 * e;
        const dh = 2.8 * e,
          y1 = by + 1 * e;
        bx('.z-dial', X + 1 * e, y1, BW - 2 * e, dh);
        cw = Math.min(BW - 3 * e, (bh - dh - 3.2 * e - 4.8 * e) * 0.8 * 1.585);
        const ch = cw / 1.585,
          p = (cw / 160) * 6;
        cx = (w - cw) / 2;
        cy = y1 + dh + p + 0.7 * e;
        const y2 = cy + ch + p + 0.6 * e;
        sd = Math.min(by + bh - y2 - 0.6 * e, BW * 0.21);
        const yy = y2 + (by + bh - y2 - sd) / 2 - 0.1 * e;
        G.sk = [
          [X + 0.8 * e, yy, sd],
          [X + BW - 0.8 * e - sd, yy, sd]
        ];
        const dx = X + sd + 1.4 * e;
        bx('.z-dp', dx, yy, w - 2 * dx, sd);
        bx('.z-mt');
        bx('.z-bt', 0.6 * e, h - K - 0.5 * e, w - 1.2 * e);
        st = [0.8 * e, w - 0.8 * e, by + bh + 1.5 * e, h - K - 1 * e];
      } else {
        by = h * 0.13 + 1.2 * e;
        bh = h * 0.56;
        sd = Math.min(bh * 0.84, BW * 0.285);
        const y = by + (bh - sd) / 2;
        G.sk = [
          [X + bh * 0.06, y, sd],
          [X + BW - bh * 0.06 - sd, y, sd]
        ];
        const x0 = X + bh * 0.06 + sd + 1.6 * e,
          x1 = w - x0,
          cw0 = x1 - x0,
          dh = 3 * e,
          tight = s.sub && by + bh - by - 2 * e - 3.7 * e - K - 0.5 * e - 7.5 * e < 4.6 * e,
          gh = (s.sub && !tight ? 6.9 : 4.3) * e;
        $('.z-dp .z-l0').hidden = tight;
        let yy = by + 1 * e;
        bx('.z-dial', x0, yy, cw0, dh);
        yy += dh + 0.7 * e;
        const rest0 = by + bh - 1 * e - K - 0.5 * e - yy;
        const side = cw0 > rest0 * 2.1;
        /* very wide: the display stands beside the tape */ if (side) {
          cw = (rest0 - 0.8 * e) * 1.585 * 0.93;
          cw = Math.min(cw, cw0 * 0.56);
          const p = (cw / 160) * 6;
          cx = x0 + p;
          cy = yy + (rest0 - cw / 1.585) / 2;
          const X2 = cx + cw + p + 1 * e;
          bx('.z-dp', X2, yy + 0.2 * e, x1 - X2, rest0 - 0.4 * e - Math.min(5.6 * e, rest0 * 0.42));
          const kd = Math.min(4.6 * e, rest0 * 0.36);
          bx('.z-mt', x1 - kd - 0.4 * e, yy + rest0 - kd - 0.4 * e, kd, kd);
        } else {
          bx('.z-dp', x0, yy, cw0, gh);
          bx('.z-mt');
          const rr = rest0 - gh - 0.6 * e;
          cw = Math.min(cw0 * 0.93, rr * 1.585 * 0.92);
          const p = (cw / 160) * 6;
          cx = (w - cw) / 2;
          cy = yy + gh + 0.6 * e + (rr - cw / 1.585) / 2;
        }
        bx('.z-bt', x0, by + bh - 1 * e - K, cw0);
        st = [X, w - X, by + bh + 2.2 * e, h - 1.1 * e];
      }
      G.by = by;
      G.bh = bh;
      G.X0 = X;
      G.BW = BW;
      const [x0, x1, y0, y1] = st,
        m = (G.m = nar ? Math.min(N, Math.max(4, Math.floor((x1 - x0) / (5.2 * e)))) : Math.min(N, 10)),
        S = (G.S = Math.min((x1 - x0) / m / 1.09, (y1 - y0) / 1.36, 11 * e)),
        T = (G.T = S * 1.33),
        u = Math.min((x1 - x0 - S) / Math.max(1, m - 1), S * 1.3);
      G.tb = y0;
      G.sp = k => ({ x: (x0 + x1) / 2 + (Math.min(k, m - 1) - (m - 1) / 2) * u, y: (y0 + y1) / 2, z: 1, o: k < m ? 1 : 0 });
      G.near = (x, y) => Math.max(0, Math.min(m - 1, Math.round((x - (x0 + x1) / 2) / u + (m - 1) / 2)));
      G.sk.forEach((q, i) => {
        const c = $$('.z-sp0')[i];
        Object.assign(c.style, { left: q[0] + 'px', top: q[1] + 'px', width: q[2] + 'px', height: q[2] + 'px' });
      });
    } else {
      G.m = 0;
      if (nar) {
        const H = h * 0.36,
          D = (G.D = Math.min(H - 3.4 * e, w * 0.52)),
          x = (G.cvx = w * 0.05),
          y = 3.2 * e;
        bx('.z-cv1', x, y, D, D);
        cw = Math.min(w * 0.62, D * 1.15);
        cx = w - cw - 0.9 * e;
        cy = y + D - (cw / 1.585) * 0.86;
        G.rot = -5;
        const py = y + D + (cw / 1.585) * 0.14 + 0.5 * e;
        bx('.z-pp', 0.6 * e, py, w - 1.2 * e, h - py - 0.6 * e);
      } else {
        const PW = Math.min(w * 0.47, 34 * e),
          D = (G.D = Math.min(w - PW - w * 0.09, h * 0.72)),
          x = w * 0.03 + (w - PW - w * 0.075 - D) / 2,
          y = (h - D) / 2 - h * 0.05;
        bx('.z-cv1', x, y, D, D);
        cw = D * 0.86;
        cx = x + D * 0.17;
        cy = y + D - (cw / 1.585) * 0.58;
        G.rot = -6;
        bx('.z-pp', w - PW - w * 0.03, 3.7 * e, PW, h - 5 * e);
      }
      $('.z-pp')?.style.setProperty('--ln', 1.75 * e + 'px');
    }
    G.cw = cw;
    G.cx = cx;
    G.cy = cy;
    const W = $('.z-wl');
    W.style.setProperty('--u', cw / 160 + 'px');
    Object.assign(W.style, { left: cx + 'px', top: cy + 'px', width: cw + 'px', height: (cw / 160) * 101 + 'px', rotate: G.rot ? G.rot + 'deg' : '' });
    const f = $('.z-fl');
    if (f) {
      f.style.setProperty('--S', G.S + 'px');
      f.style.setProperty('--T', G.T + 'px');
    }
    G.wx = cx + cw / 2;
    G.wy = cy + cw / 3.17;
    return (GEO = G);
  }

  function look(q) {
    const f = $('.z-fl');
    if (!f || !GEO) return;
    q = q || list;
    const rest = `translate(${GEO.wx}px,${GEO.wy}px) scale(${((GEO.cw / GEO.S) * (s.form === 'boom' ? 0.7 : 0.9)).toFixed(3)})`;
    q.forEach((x, k) => {
      let n = tg[x.k];
      const p = GEO.sp(k),
        fresh = !n;
      if (fresh) {
        n = tg[x.k] = el('div', 'z-tg', [el('div', 'z-fc', coverOf(x)), el('div', 'z-tx', [el('b', 'z-hw', null, { text: x.title }), el('span', '', null, { text: x.by })]), el('b', 'z-lb')], {
          title: x.title + ' \u00B7 ' + x.by
        });
        n.style.opacity = 0;
        n.style.transition = 'none';
        n.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px) scale(.7)`;
        f.append(n);
        n.offsetWidth;
        n.style.transition = '';
      }
      n.x = x;
      if (n.classList.contains('z-up')) return;
      n.classList.toggle('z-k0', k === 0);
      n.style.transform = `translate(${p.x.toFixed(1)}px,${p.y.toFixed(1)}px)`;
      n.style.opacity = p.o;
      n.style.pointerEvents = p.o ? '' : 'none';
      n.style.zIndex = 30 - k;
      put(n.querySelector('.z-lb'), time(wait(k, q)));
    });
    for (const k in tg)
      if (!q.some(x => x.k === k) && !tg[k].classList.contains('z-up')) {
        const n = tg[k];
        delete tg[k];
        n.style.pointerEvents = 'none';
        n.style.zIndex = 40;
        if (k.split('#')[0] === tk.id) n.style.transform = rest;
        n.style.opacity = 0;
        setTimeout(() => n.remove(), 750);
      }
  }
  function read() {
    const c = coming();
    key = c.key;
    list = c.next.slice(0, 14);
  }
  function seat() {
    nar = H.nar();
    if (!$('.z-wl')) return;
    read();
    plan();
    paint();
    look();
    second();
    reels(0);
    wake();
  }

  // ── painting
  const metal = (c, x, y, W, H, cols, R) => {
      c.fillStyle = lg(c, x, y, x, y + H, [0, cols[0]], [0.5, cols[1]], [1, cols[2]]);
      c.fillRect(x, y, W, H);
      for (let i = 0; i < H * 1.6; i++) {
        c.fillStyle = R() < 0.5 ? '#ffffff0a' : '#0000000d';
        c.fillRect(x, y + R() * H, W, 0.6 + R());
      }
      c.fillStyle = lg(c, x, 0, x + W, 0, [0, '#0003'], [0.3, '#ffffff1f'], [0.55, '#0000'], [0.8, '#ffffff14'], [1, '#0004']);
      c.fillRect(x, y, W, H);
    },
    MT = { black: ['#393634', '#262423', '#181716'], silver: ['#d8d6d2', '#b9b7b2', '#96938e'], cream: ['#f3e8cd', '#e2d3ae', '#c6b389'] },
    rr0 = (c, x, y, w, h, r) => {
      c.beginPath();
      c.roundRect(x, y, w, h, r);
    },
    screw = (c, x, y, r) => {
      c.fillStyle = '#0007';
      c.beginPath();
      c.arc(x, y + 1, r + 1.5, 0, 7);
      c.fill();
      c.fillStyle = lg(c, x - r, y - r, x + r, y + r, [0, '#f1efea'], [1, '#7a7772']);
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
      c.strokeStyle = '#2b2826';
      c.lineWidth = 1.6;
      c.beginPath();
      c.moveTo(x - r * 0.6, y - r * 0.4);
      c.lineTo(x + r * 0.6, y + r * 0.4);
      c.stroke();
    };
  const wood0 = (c, x, y, W, H, R, a, b, pw) => {
    for (let X = x, i = 0; X < x + W; i++) {
      const p = pw * (0.8 + 0.4 * R()),
        col = mx(a, b, R());
      c.fillStyle = lg(c, X, 0, X + p, 0, [0, '#0007'], [0.02, col], [0.98, mx(col, '#000000', 0.08)], [1, '#0008']);
      c.fillRect(X, y, p, H);
      for (let j = 0; j < p / 5; j++) {
        c.strokeStyle = R() < 0.6 ? '#00000024' : '#ffffff10';
        c.lineWidth = 0.6 + R();
        const x0 = X + R() * p,
          k = R() * 9;
        c.beginPath();
        c.moveTo(x0, y);
        c.bezierCurveTo(x0 + k, y + H * 0.3, x0 - k, y + H * 0.6, x0 + k * 0.5, y + H);
        c.stroke();
      }
      X += p;
    }
  };
  function paint() {
    const G = GEO,
      { w, h, e } = G,
      d = Math.min(2, devicePixelRatio || 1),
      q = $('.z-c0'),
      k = [
        s.form,
        w,
        h,
        nar,
        s.body,
        s.boom,
        s.boom === 'tint' && s.form === 'boom' ? col.c1 : '',
        s.table,
        Math.round(G.cw),
        H.fs(),
        s.sub,
        sh.seek,
        G.m,
        s.form === 'card' ? '' : Math.round(G.S)
      ].join();
    if (q.dataset.k === k) return;
    q.dataset.k = k;
    const c = cvs('.z-c0', w, h, d),
      R = rnd(31);
    if (s.form === 'deck') {
      metal(c, 0, 0, w, h, MT[s.body], R);
      const [x0, x1, y0, y1] = G.st;
      /* the box for tapes */ rr0(c, x0 - 0.5 * e, y0 - 0.5 * e, x1 - x0 + 1 * e, Math.max(G.rh, G.pt * G.m - 0.42 * e) + 1 * e, 0.5 * e);
      c.fillStyle = '#0d0b0a';
      c.fill();
      c.save();
      c.clip();
      c.shadowColor = '#000';
      c.shadowBlur = 18;
      c.strokeStyle = '#000';
      c.lineWidth = 8;
      c.stroke();
      c.restore();
      c.strokeStyle = '#ffffff2e';
      c.lineWidth = 1.5;
      c.stroke();
      if (!nar)
        for (const [x, y] of [
          [1 * e, 1 * e],
          [1 * e, h - 1 * e],
          [w - 1 * e, h - 1 * e]
        ])
          screw(c, x, y, 0.42 * e);
    } else if (s.form === 'boom') {
      c.fillStyle = lg(c, 0, 0, 0, G.tb, [0, '#3b2f4a'], [0.6, '#5b4152'], [1, '#7c5552']);
      c.fillRect(0, 0, w, h);
      for (let y = 0, r = 0; y < G.tb; y += 26, r++)
        for (let x = (r % 2) * -32; x < w; x += 64) {
          c.fillStyle = `rgba(${R() < 0.5 ? '255,200,170' : '20,8,20'},${0.03 + 0.06 * R()})`;
          c.fillRect(x + 1.5, y + 1.5, 61, 23);
          c.fillStyle = '#0002';
          c.fillRect(x, y + 24.5, 64, 1.5);
        }
      glow(c, w * 0.5, G.by + G.bh * 0.4, w * 0.6, h * 0.5, '#ffb27a', 0.3);
      const ty = nar ? G.by + G.bh - 0.4 * e : G.by + G.bh - 1.2 * e;
      c.save();
      c.beginPath();
      c.rect(0, ty, w, h - ty);
      c.clip();
      c.translate(0, ty);
      c.save();
      c.rotate(-Math.PI / 2);
      c.translate(-(h - ty), 0);
      wood0(c, 0, 0, h - ty, w, R, '#8a5a34', '#6d4324', (h - ty) / (nar ? 4 : 4));
      c.restore();
      c.fillStyle = lg(c, 0, 0, 0, h - ty, [0, '#0009'], [0.22, '#0000'], [1, '#0006']);
      c.fillRect(0, 0, w, h - ty);
      c.restore();
      const { X0: X, BW: W, by: y, bh: H } = G,
        B = { silver: ['#dedcd8', '#b9b6b1', '#85827d'], red: ['#d8412f', '#b02a1e', '#6f140f'], tint: [mx(col.c1, '#ffffff', 0.12), col.c1, mx(col.c1, '#000000', 0.45)] }[s.boom],
        rad = Math.min(1.8 * e, H * 0.08);
      /* handle, aerial, shadow */ c.strokeStyle = '#141212';
      c.lineWidth = nar ? 0.75 * e : 1.25 * e;
      c.lineJoin = 'round';
      const hx0 = X + W * 0.14,
        hh = nar ? 1.7 * e : Math.min(h * 0.09, 4.4 * e);
      c.beginPath();
      c.moveTo(hx0, y + e);
      c.lineTo(hx0 + 0.3 * e, y - hh + 0.8 * e);
      c.quadraticCurveTo(hx0 + 0.4 * e, y - hh, hx0 + 1.4 * e, y - hh);
      c.lineTo(w - hx0 - 1.4 * e, y - hh);
      c.quadraticCurveTo(w - hx0 - 0.4 * e, y - hh, w - hx0 - 0.3 * e, y - hh + 0.8 * e);
      c.lineTo(w - hx0, y + e);
      c.stroke();
      c.strokeStyle = '#ffffff3b';
      c.lineWidth = 2;
      c.beginPath();
      c.moveTo(hx0 + 1.4 * e, y - hh - 0.3 * e);
      c.lineTo(w - hx0 - 1.4 * e, y - hh - 0.3 * e);
      c.stroke();
      if (!nar) {
        c.strokeStyle = '#d9d6d0';
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(X + W * 0.9, y + 4);
        c.lineTo(X + W * 0.995, -6);
        c.stroke();
      }
      c.save();
      c.filter = 'blur(14px)';
      c.fillStyle = '#000c';
      c.fillRect(X + 6, y + H - 14, W - 12, 30);
      c.filter = 'none';
      c.restore();
      rr0(c, X, y, W, H, rad);
      c.save();
      c.clip();
      metal(c, X, y, W, H, B, R);
      c.restore();
      rr0(c, X + 1.5, y + 1.5, W - 3, H - 3, rad);
      c.strokeStyle = '#ffffff66';
      c.lineWidth = 1.5;
      c.stroke();
      rr0(c, X + 0.45 * e, y + 0.45 * e, W - 0.9 * e, H - 0.9 * e, rad * 0.8);
      c.strokeStyle = '#0005';
      c.lineWidth = 2;
      c.stroke();
      G.sk.forEach(([x, y, D], i) => {
        const m = D / 2,
          cx = x + m,
          cy = y + m;
        c.fillStyle = '#0008';
        c.beginPath();
        c.arc(cx, cy + 3, m + 0.35 * e, 0, 7);
        c.fill();
        c.fillStyle = lg(c, x, y, x + D, y + D, [0, '#f1efea'], [0.5, '#6b6864'], [1, '#d5d2cc']);
        c.beginPath();
        c.arc(cx, cy, m + 0.2 * e, 0, 7);
        c.fill();
        c.fillStyle = '#0b0a0a';
        c.beginPath();
        c.arc(cx, cy, m - 0.1 * e, 0, 7);
        c.fill();
        if (!nar)
          for (let a = 0; a < 4; a++) {
            const t = (a * Math.PI) / 2 + Math.PI / 4;
            screw(c, cx + (m + 0.05 * e) * Math.cos(t), cy + (m + 0.05 * e) * Math.sin(t), 0.28 * e);
          }
        const z = cvs('.z-k' + i, D, D, d),
          g = (r, ...st) => {
            const q = z.createRadialGradient(m, m, 0, m, m, r);
            st.forEach(t => q.addColorStop(t[0], t[1]));
            z.fillStyle = q;
            z.beginPath();
            z.arc(m, m, r, 0, 7);
            z.fill();
          };
        g(m * 0.94, [0, '#1a1817'], [0.8, '#262322'], [0.86, '#3d3937'], [0.93, '#1a1817'], [1, '#0c0b0b']);
        g(m * 0.74, [0, '#0c0b0b'], [0.35, '#1b1918'], [0.9, '#3a3633'], [1, '#191716']);
        for (let r = 0.32; r < 0.74; r += 0.055) {
          z.strokeStyle = '#ffffff0d';
          z.lineWidth = 1.2;
          z.beginPath();
          z.arc(m, m, m * r, 0, 7);
          z.stroke();
        }
        g(m * 0.28, [0, '#5c5753'], [0.5, '#2f2b29'], [1, '#121110']);
        z.fillStyle = '#ffffff1f';
        z.beginPath();
        z.ellipse(m * 0.93, m * 0.88, m * 0.11, m * 0.07, -0.6, 0, 7);
        z.fill();
      });
    } else {
      if (s.table === 'denim') {
        c.fillStyle = '#33496e';
        c.fillRect(0, 0, w, h);
        for (let i = 0; i < (w * h) / 60; i++) {
          c.strokeStyle = R() < 0.5 ? '#ffffff14' : '#0b173026';
          c.lineWidth = 1;
          const x = R() * w,
            y = R() * h;
          c.beginPath();
          c.moveTo(x, y);
          c.lineTo(x + 4, y - 5);
          c.stroke();
        }
        for (const x of [w * 0.485, w * 0.485 + 9]) {
          c.strokeStyle = '#e0a04a';
          c.lineWidth = 2.4;
          c.setLineDash([11, 6]);
          c.beginPath();
          c.moveTo(x, 0);
          c.bezierCurveTo(x - 20, h * 0.3, x + 14, h * 0.6, x - 10, h);
          c.stroke();
          c.setLineDash([]);
        }
      } else {
        c.save();
        c.translate(0, h);
        c.rotate(-Math.PI / 2);
        wood0(c, 0, 0, h, w, R, s.table === 'dark' ? '#3a2619' : '#a8743f', s.table === 'dark' ? '#291a11' : '#8d5c2f', nar ? 90 : 120);
        c.restore();
      }
      glow(c, w * 0.3, h * 0.2, w * 0.7, h * 0.8, '#ffe2b0', 0.22);
      c.fillStyle = lg(c, 0, 0, 0, h, [0, '#0000'], [1, '#0006']);
      c.fillRect(0, 0, w, h);
    }
  }

  // ── what turns
  function reels(d) {
    const t = shown(),
      f = cl(t / DUR()),
      r = [Math.sqrt(1 - f * 0.86), Math.sqrt(0.14 + f * 0.86)],
      dt = t - vt;
    vt = t;
    slip += Math.abs(dt) > 40 ? 0 : clamp(dt, -26, 26);
    const x = slip * Math.min(1, d * 9);
    slip -= x;
    all('.z-pk', (e, i) => {
      e.style.transform = `scale(${r[i].toFixed(4)})`;
    });
    [0, 1].forEach(i => {
      sa[i] = (sa[i] + (x * 82) / (0.35 + r[i])) % 360;
    });
    all('.z-hb', (e, i) => {
      e.style.transform = `rotate(${sa[i].toFixed(1)}deg)`;
    });
  }
  function step(d) {
    if (!$('.z-cs')) return false;
    reels(Math.min(d, 0.2));
    const on = playing(),
      v = volume(),
      T = performance.now() / 1000,
      real = levels(),
      beat = Math.pow(Math.max(0, Math.sin(T * Math.PI * 2.06)), 6);
    // the needles follow the sound itself; when the page can't be listened to, they swing on their own
    [0, 1].forEach(i => {
      const x = !on || hold ? 0 : anSrc ? real[i] : (0.36 + 0.2 * Math.sin(T * (2.1 + i * 0.4)) * Math.sin(T * 1.3 + i) + 0.34 * beat + 0.12 * Math.sin(T * (7 + i * 2))) * (0.35 + (0.65 * v) / 100);
      lvl[i] += (x - lvl[i]) * Math.min(1, d * (x > lvl[i] ? 16 : 6));
    });
    all('.z-vu i', (e, i) => {
      e.style.transform = `rotate(${(-44 + Math.max(0, Math.min(1, lvl[i % 2])) * 86).toFixed(1)}deg)`;
    });
    all('.z-sp0 canvas', (e, i) => {
      e.style.transform = `scale(${(1 + 0.045 * lvl[i % 2]).toFixed(4)})`;
    });
    const k = $('.z-kn');
    if (k && k.v !== v) {
      k.v = v;
      k.firstChild.style.transform = `rotate(${-135 + v * 2.7}deg)`;
      put(k.lastChild, String(v));
    }
    const n = $('.z-dial');
    if (n) n.style.setProperty('--f', cl(shown() / DUR()).toFixed(4));
    return on || hold || Math.abs(slip) > 0.01 || lvl[0] > 0.01 || performance.now() < live;
  }
  const run = motor(H.node, step),
    wake = () => {
      live = performance.now() + 900;
      run();
    };
  function second() {
    if (!GEO || busy()) return;
    look();
    const x = $('.z-cn'),
      t = shown();
    if (x) {
      const m = Math.floor(t / 60) % 10,
        q = Math.floor(t % 60);
      [m, Math.floor(q / 10), q % 10].forEach((v, i) => {
        x.children[i].firstChild.style.transform = `translateY(${-v * 1.4}em)`;
      });
    }
    put($('.z-now'), time(t));
    put($('.z-left'), '-' + time(DUR() - t));
  }
  /** The tape's label carries the song's name, written by hand; a long one is written smaller. */
  function tape() {
    const w = $('.z-shw');
    if (!w) return;
    w.textContent = '';
    w.append(html(TAPE()));
    w.querySelectorAll('image').forEach(x => x.setAttribute('href', tk.art.replace(/=w\d+-h\d+/, '=w400-h400')));
    const t = w.querySelector('.z-ttl'),
      s1 = brief(tk.title || '\u266A');
    t.textContent = s1;
    if (s1.length > 21) t.setAttribute('font-size', Math.max(7.5, (13 * 21) / s1.length).toFixed(1));
  }
  /** The tape comes out and the next one goes in. */
  function swap(d) {
    clearTimeout(hold);
    hold = 0;
    vt = 0;
    slip = 0;
    if (s.gap !== 'eject' || calm()) {
      tape();
      return;
    }
    const c = $('.z-cs'),
      o = $('.z-do'),
      card = s.form === 'card',
      dir = d < 0 ? -1 : 1,
      P3 = x => ({ transform: `perspective(60em) rotateX(${x}deg)` });
    [c, o].forEach(x => x.getAnimations().forEach(a => a.cancel()));
    if (!card) snd('deckKey');
    o.animate(
      [P3(0), { ...P3(-52), offset: 0.22, easing: 'linear' }, { ...P3(-52), offset: 0.74, easing: 'cubic-bezier(.6,0,.9,.6)' }, { ...P3(0), offset: 0.95 }, { ...P3(-3), offset: 0.975 }, P3(0)],
      1080
    );
    const off = card ? `translate(${-dir * 30}%,-26%) rotate(${-dir * 14}deg)` : 'translateY(-34%) scale(1.05)',
      inn = card ? `translate(${dir * 34}%,-20%) rotate(${dir * 12}deg)` : 'translateY(-30%) scale(1.05)';
    c.animate(
      [
        { transform: 'none', opacity: 1 },
        { transform: 'none', opacity: 1, offset: 0.25 },
        { transform: off, opacity: 0 }
      ],
      { duration: 430, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' }
    );
    hold = setTimeout(() => {
      tape();
      c.getAnimations().forEach(a => a.cancel());
      c.animate(
        [
          { transform: inn, opacity: 0 },
          { transform: 'translateY(1.5%)', opacity: 1, offset: 0.8 },
          { transform: 'none', opacity: 1 }
        ],
        { duration: 470, easing: 'cubic-bezier(.2,.7,.3,1)' }
      );
      hold = setTimeout(() => {
        hold = 0;
        if (!card) snd('deckUp');
        wake();
      }, 470);
    }, 440);
    wake();
  }

  // ── the hand
  function carried(n) {
    const x = n.x,
      base = list.slice(),
      z0 = H.inn.getBoundingClientRect();
    let ox = 0,
      oy = 0,
      at = null,
      q = base;
    return {
      click: () => playNow(x.k),
      lift: e => {
        const b = n.getBoundingClientRect();
        ox = b.left + b.width / 2 - e.clientX;
        oy = b.top + b.height / 2 - e.clientY;
        n.classList.add('z-up');
        $('.z-ex').classList.add('z-sh');
      },
      move: (dx, dy, e) => {
        const X = e.clientX - z0.left,
          Y = e.clientY - z0.top,
          r = $('.z-ex').getBoundingClientRect(),
          out = e.clientX > r.left - 10 && e.clientX < r.right + 10 && e.clientY > r.top - 10 && e.clientY < r.bottom + 10;
        n.style.transform = `translate(${X + ox}px,${Y + oy}px) scale(${s.form === 'deck' ? 1.02 : 1.08})`;
        $('.z-ex').classList.toggle('on', out);
        const k = out ? -2 : Math.abs(X - GEO.wx) < GEO.cw * 0.55 && Math.abs(Y - GEO.wy) < GEO.cw * 0.36 ? -1 : GEO.near(X, Y);
        if (k === at) return;
        at = k;
        const o = base.filter(y => y !== x);
        if (k >= 0) o.splice(k, 0, x);
        q = o;
        look(o);
        put(n.querySelector('.z-lb'), k === -1 ? L('Play') : k === -2 ? L('Take out') : time(wait(k, o)));
      },
      end: ok => {
        n.classList.remove('z-up');
        $('.z-ex').classList.remove('z-sh', 'on');
        if (ok && at === -1) playNow(x.k);
        else if (ok && at === -2) {
          takeOut(x.k, H.node);
          list = base.filter(y => y !== x);
        } else if (ok && at !== null && comeNext(q.map(y => y.k))) list = q;
        look();
        wake();
      }
    };
  }
  function find(e) {
    const t = e.target,
      tur = t.closest('[data-tur]'),
      reel = t.closest('[data-reel]'),
      n = t.closest('.z-tg'),
      dial = t.closest('[data-seek2]');
    if (t.closest('.right,.kr,.seek,button')) return null;
    if (tur && tur.dataset.tur === 'vol') {
      const v = volume();
      let last = v;
      return {
        now: true,
        move: dx => {
          setVolume(clamp(Math.round(v + dx * 0.35), 0, 100));
          if (Math.abs(volume() - last) >= 10) {
            last = volume();
            snd('deckKnob');
          }
          note(L('Volume {1}', volume() + '%'));
          wake();
        }
      };
    }
    if (tur) {
      const t0 = pos();
      return winder((e, dx, dy) => {
        wake();
        return cl((t0 - dy * 0.08) / DUR());
      });
    }
    if (reel) {
      const r = reel.getBoundingClientRect(),
        cx = r.left + r.width / 2,
        cy = r.top + r.height / 2;
      let a = Math.atan2(e.clientY - cy, e.clientX - cx),
        t1 = pos();
      return winder(e => {
        const f = Math.atan2(e.clientY - cy, e.clientX - cx);
        let D = f - a;
        if (D > Math.PI) D -= 2 * Math.PI;
        if (D < -Math.PI) D += 2 * Math.PI;
        a = f;
        t1 = clamp(t1 + (D / Math.PI) * 5, 0, DUR() - 1);
        wake();
        return t1 / DUR();
      });
    }
    if (dial) {
      const r = dial.getBoundingClientRect();
      return winder(e => {
        wake();
        return cl(((e.clientX - r.left) / r.width - 0.04) / 0.92);
      });
    }
    if (n) return carried(n);
    if (t.closest('.z-wl,.z-cv1')) {
      const c = $('.z-cs');
      return {
        click: toggle,
        move: dx => {
          c.style.transform = `translateX(${dx * 0.4}px) rotate(${dx * 0.01}deg)`;
        },
        end: (ok, dx) => {
          c.style.transform = '';
          if (ok && Math.abs(dx) > 50) {
            if (dx < 0) next();
            else prev();
          }
        }
      };
    }
    return null;
  }

  return {
    loud: true,
    form: () => [s.form, s.shell, s.lab].join(),
    cls: () => `v-${s.form} z-m-${s.form === 'boom' ? s.boom : s.body} z-f-${s.vfd} z-t-${s.shell}${s.sub ? ' z-sb' : ''}${playing() ? '' : ' z-pz'}`,
    build: () => {
      nar = H.nar();
      GEO = null;
      tg = {};
      sec = -1;
      const P1 = H.parts(),
        dp = () => el('div', 'z-dp', [H.name(), (P1.line = el('div', 'z-l0'))]),
        ex = el('div', 'z-ex', null, { text: L('Take out') }),
        c0 = el('canvas', 'z-c0'),
        wl = html(WELL);
      if (find.on !== H.inn) {
        find.on = H.inn;
        busy = hands(H.inn, find);
        H.inn.addEventListener(
          'pointerdown',
          e => {
            if (s.form !== 'card' && e.target.closest('.kr .b')) snd('deckKey');
          },
          true
        );
        H.inn.addEventListener(
          'pointerup',
          e => {
            if (s.form !== 'card' && e.target.closest('.kr .b')) snd('deckUp');
          },
          true
        );
      }
      if (s.form === 'deck') return [c0, el('div', 'z-mt', [html(CN), html(VU()), html(VU()), html(KN())]), wl, el('div', 'z-bt', [H.seek(), H.keys()]), dp(), el('div', 'z-fl'), ex];
      if (s.form === 'boom')
        return [
          c0,
          el('div', 'z-sp0', el('canvas', 'z-k0')),
          el('div', 'z-sp0', el('canvas', 'z-k1')),
          html(DL()),
          wl,
          dp(),
          el('div', 'z-mt', html(KN())),
          el('div', 'z-bt', H.keys()),
          el('div', 'z-fl'),
          ex
        ];
      return [c0, el('div', 'z-cv1', el('div', 'cover big')), wl, el('div', 'z-pp', [H.name(), H.side('z-hand'), H.seek(), H.keys()])];
    },
    seat,
    wake,
    track: () => {
      const old = wasId;
      wasId = tk.id;
      if (!GEO || !old || old === tk.id) {
        tape();
        seat();
        return;
      }
      const c = coming();
      swap(c.next.some(x => x.id === old) ? -1 : 1);
      seat();
    },
    tick: () => {
      const on = playing(),
        n = Math.floor(shown());
      if (on !== wasOn) {
        wasOn = on;
        H.classes();
      }
      if (!GEO) return;
      if (!busy() && coming().key !== key) {
        read();
        plan();
        paint();
        look();
      }
      if (n !== sec) {
        sec = n;
        second();
      }
      wake();
    }
  };
};

const ROOM_CSS = [
  '.z-undo{position:absolute;left:50%;bottom:9em;translate:-50% 0;z-index:80;background:#f2e8d2;color:#2a2322;border-radius:24px;min-height:46px;padding:0 18px;white-space:nowrap;max-width:94%;overflow:hidden;text-overflow:ellipsis;box-shadow:0 6px 24px rgba(0,0,0,.6)}.z-art{background-size:cover;background-position:center}',
  '@scope(.k-cinema){',
  ':scope.v-hall>.bg,:scope.v-plan>.bg{background:radial-gradient(90% 60% at 50% 30%,color-mix(in srgb,var(--sm-c1),#0b090d 72%),#0b090d)!important}:scope.v-drive>.bg{background:linear-gradient(#0a1026,#1b2145 34%,#3a2f55 50%,#17151f 50.2%,#0d0c12)!important}',
  '.z-scr{position:absolute;overflow:hidden;background:#000;border-radius:.3em;box-shadow:0 0 6em .3em color-mix(in srgb,var(--sm-c1),#0000 45%),0 0 0 .35em #0a080c}:scope.v-hall .z-scr{box-shadow:0 0 0 .3em #040305}:scope.v-drive .z-scr{box-shadow:0 0 3em .2em color-mix(in srgb,var(--sm-c1),#0000 60%),0 0 0 .4em #d8d2c6,0 0 0 .55em #0008}',
  '.z-set,.z-air,.z-set canvas,.z-air canvas{position:absolute;inset:0;width:100%;height:100%}.z-air{z-index:3;pointer-events:none;overflow:hidden}.z-set .z-c1,.z-air .z-lm{opacity:0}',
  '.z-cur{position:absolute;z-index:1;pointer-events:none}.z-cur canvas{position:absolute;top:0;left:0}.z-cr0,.z-cr1{width:calc(50% + 10px);height:100%;transform-origin:0 0;will-change:transform}.z-cur .z-cr1{left:100%}.z-cur .z-vl{left:-8px;top:-1em;width:calc(100% + 16px);height:3.1em}',
  '.z-scr .z-ov{background:#000;opacity:0;z-index:2}.z-scr .z-wa{background:#ffd9a0;opacity:0;z-index:2}',
  '.z-scr{z-index:1}.z-fl{z-index:2}.z-ct{z-index:41}.z-scr>*{position:absolute;inset:0}.z-scr .z-fm{bottom:auto!important;aspect-ratio:1;animation:z-pan 18s ease-in-out infinite alternate}.z-scr .z-fm.film{bottom:0!important;height:100%;aspect-ratio:auto;animation:none;filter:none!important;opacity:1!important}.z-scr:has(.film) :is(.z-wh,.lw){display:none!important}@keyframes z-pan{from{transform:translateY(-6%)}to{transform:translateY(-41%)}}:scope.z-x-words .z-fm,:scope.z-x-whole .z-fm{opacity:.4;filter:blur(1.4em)}.z-scr .z-wh{display:none;place-items:center}:scope.z-x-whole .z-wh{display:grid}.z-wh .cover{height:88%;aspect-ratio:1;border-radius:.3em;box-shadow:0 .4em 1.4em #0009}',
  '.z-scr .z-su{inset:auto 1em .7em;text-align:center;font-weight:700;font-size:1.35em;line-height:1.2;text-shadow:0 .1em .2em #000,0 0 .4em #000;display:none}:scope.z-sb .z-su{display:block}:scope.z-x-words .z-su{display:none!important}',
  '.z-scr .z-cd{background:#d9d2c4;color:#2a2322;display:grid;place-items:center;font:700 6em/1 SidearmText,serif;opacity:0;z-index:4}.z-scr .z-cd:before{content:"";position:absolute;inset:0;background:conic-gradient(#0003 var(--z-turn,0turn),#0000 0),linear-gradient(#2a2322,#2a2322) center/1px 100% no-repeat,linear-gradient(#2a2322,#2a2322) center/100% 1px no-repeat}.z-scr .z-cd:after{content:"";position:absolute;height:78%;aspect-ratio:1;border:.03em solid;border-radius:50%}.z-scr .z-cd.on{opacity:1}',
  '.z-fl{position:absolute;inset:0;pointer-events:none}.z-st,.z-rc{position:absolute;left:0;top:0;width:var(--sw);height:var(--sw);margin:calc(var(--sw)/-2) 0 0 calc(var(--sw)/-2);pointer-events:auto;will-change:transform}.z-st{cursor:pointer}',
  ':scope.z-e-wine{--v1:#a02a38;--v2:#4f0f1a}:scope.z-e-blue{--v1:#33508f;--v2:#131f42}:scope.z-e-tint{--v1:color-mix(in srgb,var(--sm-c1),#000 25%);--v2:color-mix(in srgb,var(--sm-c2),#000 35%)}',
  '.z-bk{position:absolute;inset:50% 3% 0;border-radius:22% 22% 8% 8%/44% 44% 12% 12%;background:linear-gradient(90deg,#0006,#0000 14% 86%,#0006),linear-gradient(var(--v1),var(--v2) 88%);box-shadow:inset 0 .16em .1em color-mix(in srgb,var(--sm-c3),#0000 45%),0 .3em .8em #0009;transition:filter .2s}.z-bk .z-dm,.z-bk .z-rim{position:absolute;inset:0 -6% 0;border-radius:inherit}.z-bk .z-dm{background:linear-gradient(#0a060ad0,#050306 70%);z-index:1}.z-bk .z-rim{inset:0;z-index:2;box-shadow:inset 0 .13em .07em -.02em color-mix(in srgb,var(--sm-c3),#0000 15%),inset 0 .5em .5em -.3em color-mix(in srgb,var(--sm-c1),#0000 45%)}.z-bk .z-no,.z-bk .z-pp{z-index:3}.z-ds{position:absolute;inset:0;border-radius:50%;background:#08050a}.z-bk:before,.z-bk:after{content:"";position:absolute;bottom:0;width:12%;height:70%;left:-6%;border-radius:.4em .4em 0 0;background:linear-gradient(#4a3626,#1d140d)}.z-bk:after{left:auto;right:-6%}',
  '.z-no{position:absolute;left:50%;top:54%;translate:-50% -50%;min-width:1.7em;padding:0 .4em;border-radius:.3em;background:linear-gradient(#f0d692,#b88a3c);color:#2a1d0a;font:700 calc(var(--sw)*.17)/1.5 SidearmText,serif;text-align:center;box-shadow:0 .1em .2em #0008;opacity:0;transition:opacity .3s}.z-st.z-full .z-no{opacity:1}.z-st.z-first .z-no{background:#fff}.z-st.to .z-bk{filter:brightness(1.7)}:scope.v-plan .z-st .z-pp,:scope.v-drive .z-st .z-pp{inset:0}.z-st .z-pp{position:absolute;inset:0;display:grid;place-items:center;color:#ffffff59;font-size:1.3em}.z-st.z-full .z-pp{display:none}',
  '.z-rc{cursor:grab;touch-action:none;transition:transform .95s cubic-bezier(.45,.05,.2,1),opacity .55s ease .2s}.z-rc.z-up{transition:none;cursor:grabbing}.z-rc .z-d{position:absolute;inset:9%;border-radius:50%;background:conic-gradient(from 20deg,#fff0,#ffffff3d 5%,#fff0 11% 48%,#ffffff2b 54%,#fff0 60%),repeating-radial-gradient(circle,#121015 0 2px,#2a262f 2px 4px);box-shadow:0 .15em .7em #000b,inset 0 0 0 1px #ffffff30}.z-rc .z-d .z-art{position:absolute;inset:17%;border-radius:50%;overflow:hidden}.z-rc .z-d:after{content:"";position:absolute;inset:47%;border-radius:50%;background:#0c0b10;box-shadow:0 0 0 1px #fff6}.z-rc .z-nd{position:absolute;inset:0;transform-origin:50% 90%;animation:z-nod 1.04s ease-in-out infinite alternate;animation-delay:var(--dl)}:scope.z-pz .z-nd,.z-rc.z-up .z-nd{animation-play-state:paused}@keyframes z-nod{from{transform:rotate(-3.5deg)}to{transform:rotate(3.5deg)}}.z-rc .z-car{display:none}:scope.v-plan .z-nd{animation:none}',
  ':scope.v-plan .z-bk{inset:2% 4% 2%;border-radius:.9em .9em .5em .5em;background:linear-gradient(var(--v1),var(--v2));opacity:.85}:scope.v-plan .z-bk:before,:scope.v-plan .z-bk:after{height:70%;bottom:8%}:scope.v-plan .z-no{top:96%}:scope.v-plan .z-rc .z-d{inset:13%}',
  ':scope.v-drive .z-bk{inset:12% 0 0;background:none;box-shadow:none;border-radius:.6em}:scope.v-drive .z-bk:before,:scope.v-drive .z-bk:after,:scope.v-drive .z-bk .z-dm,:scope.v-drive .z-bk .z-rim,:scope.v-plan .z-dm,:scope.v-plan .z-rim{display:none}:scope.v-drive .z-no{display:none}:scope.v-drive .z-st.to .z-bk{background:#ffffff2e}:scope.v-drive .z-rc .z-car,:scope.v-drive .z-rc .z-d{scale:1.12}:scope.v-drive .z-rc .z-car{display:block;position:absolute;inset:0;width:100%;height:100%;overflow:visible}:scope.v-drive .z-rc .z-d{inset:36% 27.5% 19%;box-shadow:0 0 0 .14em #17141c}:scope.v-drive .z-rc .z-d .z-art{inset:14%}:scope.v-drive .z-nd{animation-name:z-idl;animation-duration:.52s}@keyframes z-idl{from{transform:none}to{transform:translateY(-1.2%)}}.z-car .z-tl{fill:#8e1b22}:scope.z-pz .z-car .z-tl{fill:#ff3b3b;filter:drop-shadow(0 0 5px #ff3b3b)}',
  '.z-ex{position:absolute;pointer-events:none;border-radius:.4em;padding:.25em .7em;background:#0f6b3e;color:#eafff2;font-weight:700;letter-spacing:.06em;box-shadow:0 0 1.4em #17c26c66;opacity:0;transition:opacity .25s,scale .2s;z-index:60;right:.8em}:scope.v-hall:not(:scope.nr) .z-ex{opacity:.6;font-size:.8em}.z-ex.z-sh{opacity:1}.z-ex.on{scale:1.25;background:#17a45c}.z-scr.on{outline:.25em solid #fff}',
  '.z-ct{position:absolute;left:0;right:0;bottom:0;z-index:41;padding:1.6em 2.4em .8em;background:linear-gradient(#0000,#000c 32%);display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2.3fr) minmax(0,1fr);align-items:end;gap:1.6em;pointer-events:none}.z-ct>*{pointer-events:auto}.z-ct .nm1{padding-bottom:.6em}.z-ct .ti1{font-size:1.35em}.z-ct .z-nx{text-align:right;padding-bottom:.6em}:scope.nr .z-ct{display:flex;flex-direction:column;align-items:stretch;gap:.1em;padding:1.4em 1.1em .7em}:scope.nr .z-nx{display:none}:scope.nr .z-ct .nm1{padding:0}',
  '.z-tk{position:absolute;z-index:70;width:15.5em;translate:-50% 0;background:#f2e8d2;color:#2a2322;border-radius:.6em;padding:.7em .8em .8em;box-shadow:0 .6em 2em #000c;animation:z-tk .18s}.z-tk .by1{color:#5b4f4a}@keyframes z-tk{from{opacity:0;scale:.94}}.z-tk .z-r{display:flex;flex-wrap:wrap;gap:.4em;margin-top:.55em}.z-tk .z-r button{flex:1 1 auto;min-height:2.75em;padding:0 .8em;border-radius:.5em;background:#2a232218;font-weight:700}.z-tk .z-r button.z-m{background:#8f1f2d;color:#fff}.z-tk .z-lo{display:flex;align-items:center;gap:.6em;width:100%;text-align:left;padding:.3em;border-radius:.5em}.z-tk .z-lo .z-art{width:2.7em;height:2.7em;border-radius:.4em;flex:none}.z-tk .z-lo span{flex:1}',
  '.stage.idle :scope .z-nx{opacity:0}',
  '.lw.z-words{position:absolute;inset:0 1em}.z-words .run button{text-align:center;font-size:clamp(1.3em,3.2cqw,2.6em)}.z-tk .ti1{white-space:normal}.z-ex{z-index:45}:scope.v-hall .z-ex:not(.z-sh){z-index:3}',
  '}',
  '@scope(.k-scope){',
  ':scope.v-scope>.bg,:scope.v-radar>.bg{background:radial-gradient(75% 90% at 34% 46%,color-mix(in srgb,var(--sm-c1),#0b0c0b 66%),#090a09)!important}:scope.nr>.bg{background:radial-gradient(110% 60% at 50% 30%,color-mix(in srgb,var(--sm-c1),#0b0c0b 66%),#090a09)!important}:scope.v-tir>.bg{background:#120d0b!important}',
  ':scope.z-w-red{--rt:#ff4334}:scope.z-w-green{--rt:#6dff7a}:scope.z-w-amber{--rt:#ffb530}:scope.z-w-tint{--rt:color-mix(in srgb,var(--sm-c3),#fff 15%)}',
  '.z-disc{position:absolute;width:var(--B);height:var(--B);will-change:transform}.z-disc>*{position:absolute}.z-tb{inset:-9%;width:118%;height:118%;pointer-events:none}',
  '.z-gl{inset:10%;border-radius:50%;overflow:hidden;background:#0a0d0b;isolation:isolate;cursor:grab;touch-action:none;z-index:1}.z-gl>*{position:absolute}.z-w0,.z-wd{left:0;top:0;width:0;height:0;will-change:transform;transform-origin:0 0}.z-w0 canvas,.z-wd canvas{position:absolute;left:0;top:0}',
  '.z-tn{inset:0;opacity:.3;background:linear-gradient(var(--sm-c1),#0000 75%);pointer-events:none}:scope.z-q-nv .z-tn{background:#22ff5526;opacity:1}:scope.z-q-th .z-tn{opacity:0}',
  '.z-bd{position:absolute;left:0;top:0;width:var(--bw);height:var(--bw);margin:calc(var(--bw)/-2) 0 0 calc(var(--bw)/-2)}.z-bd .z-lg{position:absolute;left:12%;right:12%;top:60%;height:78%;border:solid #4a3424;border-width:0 calc(var(--bw)*.045);z-index:-1}.z-bd .z-fr{position:absolute;inset:0;background:#f1ebdd;padding:5.5%;border-radius:calc(var(--bw)*.02);box-shadow:0 .4em 1em #0008;transform-origin:50% 100%;transition:transform .45s cubic-bezier(.5,0,.9,.6)}.z-bd .z-fr:after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,#ffffff2e,#fff0 35%,#0000 70%,#0003)}.z-bd .z-no{position:absolute;left:50%;top:101%;translate:-50% 0;background:#1c1712;color:#ffe9b8;font-weight:700;padding:.1em .6em;border-radius:.3em;font-size:.95em;white-space:nowrap}.z-bd.z-dn0 .z-fr{transform:perspective(40em) rotateX(-88deg)}.z-bd .z-hl{position:absolute;left:46%;top:44%;width:9%;aspect-ratio:1;border-radius:50%;background:radial-gradient(#050505 38%,#5c5248 42% 55%,#0000 60%);opacity:0;z-index:2}.z-bd.z-dn0 .z-hl{opacity:1}',
  ':scope.z-x-full .z-bd{border-radius:0}:scope.z-x-full .z-bd :is(.z-lg,.z-no){display:none}:scope.z-x-full .z-bd .z-fr{padding:0}:scope.z-x-full .z-bd .z-fr:after{display:none}',
  ':scope.z-q-nv .z-gl :is(.z-fr>.z-art,canvas){filter:grayscale(1) brightness(.62) contrast(1.15) sepia(1) hue-rotate(62deg) saturate(3.4)}:scope.z-q-nv .z-bd .z-fr{background:#8fd48b}:scope.z-q-nv .z-bd .z-lg{border-color:#2c5a2c}:scope.z-q-th .z-gl :is(.z-fr>.z-art,canvas){filter:url(#th)}:scope.z-q-th .z-bd .z-fr{background:#ffe75a}:scope.z-q-th .z-bd .z-lg{border-color:#7b2380}',
  '.z-rt{inset:-3%;width:106%;height:106%;pointer-events:none;will-change:transform}.z-rt .o{stroke:#0009;fill:none}.z-rt .c{stroke:var(--rt);fill:none}.z-rt .f{fill:var(--rt)}',
  '.z-gl .z-su{left:14%;right:14%;top:77%;text-align:center;font-weight:700;font-size:1.15em;line-height:1.2;text-shadow:0 1px 2px #000,0 0 .5em #000,0 0 .2em #000;pointer-events:none}.z-gl .z-su,:scope.z-x-full .z-gl .z-su{display:none}:scope.z-sb .z-gl .z-su{display:block!important}:scope.nr .z-gl .z-su{font-size:.92em;left:20%;right:20%;top:73%}',
  '.z-vg{inset:-30%;background:radial-gradient(closest-side,#0000 50%,#0006 57%,#000d 62%,#000 66%);pointer-events:none;will-change:transform}.z-gr{inset:0;border-radius:50%;pointer-events:none;background:radial-gradient(60% 40% at 32% 14%,#cfe4ff30,#fff0),radial-gradient(50% 30% at 72% 92%,#b58cff1f,#fff0);box-shadow:inset 0 0 0 .2em #0009}',
  '.z-fz{inset:0;background:radial-gradient(#fff,#ffd27a 40%,#ff8b2a00 75%);opacity:0;pointer-events:none}',
  '.z-rg{inset:0;width:100%;height:100%;z-index:2;overflow:visible;pointer-events:none;will-change:transform}.z-rg .z-tk0{stroke:#d9ddd3;stroke-opacity:.55;stroke-width:1}.z-rg .z-rl0{fill:none;stroke:#ffffff26;stroke-width:4}.z-rg .z-ar{fill:none;stroke:var(--rt);stroke-width:4;stroke-linecap:round}.z-rg .z-dt{fill:#fff;stroke:#0b0c0b;stroke-width:2.5}.z-rg .z-ht{fill:none;stroke:#0000;stroke-width:34;pointer-events:stroke;cursor:pointer;touch-action:none}.z-rg text{fill:#d9ddd3;font:700 8.5px var(--lab);text-anchor:middle}',
  '.z-tu{touch-action:none;border-radius:.5em;overflow:hidden;box-shadow:0 .2em .7em #000b,inset 0 0 0 1px #0008;background:#1b1d1b;z-index:3}.z-tv{left:33%;width:34%;height:9.5%;bottom:calc(100% + .5%);cursor:ew-resize}.z-ts{top:33%;height:34%;width:9.5%;left:calc(100% + .5%);cursor:ns-resize}',
  '.z-tu i{position:absolute;will-change:transform}.z-tv i{left:-60px;right:-60px;top:46%;bottom:0;background:repeating-linear-gradient(90deg,#4d524c 0 2px,#2d302c 2px 5px,#0c0d0c 5px 8px)}.z-ts i{top:-60px;bottom:-60px;left:0;right:46%;background:repeating-linear-gradient(#4d524c 0 2px,#2d302c 2px 5px,#0c0d0c 5px 8px)}.z-tu:after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,#000d,#0000 28% 45%,#ffffff24 50%,#0000 60% 72%,#000d)}.z-ts:after{background:linear-gradient(#000d,#0000 28% 45%,#ffffff24 50%,#0000 60% 72%,#000d)}.z-tu span{position:absolute;display:grid;place-items:center;font:700 .78em/1 var(--lab);color:#e9ede2;white-space:nowrap}.z-tv span{inset:0 0 54%}.z-ts span{inset:0 0 0 54%;writing-mode:vertical-rl}',
  ':scope.nr .z-rr text{font-size:11px}:scope.v-radar .z-ts,:scope.v-radar .z-tv{display:none}',
  '.z-col{position:absolute;display:flex;flex-direction:column;gap:.55em}.z-col .ti1{font-size:1.9em;line-height:1.15}.z-hud{display:flex;gap:1.3em;font:700 .95em var(--lab);color:var(--rt);white-space:nowrap;overflow:hidden}.z-end{color:#ffffffb8}.z-col .right{flex:1 1 0}.z-col .run button{font-size:1.35em}.z-rl{flex:none;height:var(--rh)}.z-rl p{color:#ffffffa8;font-size:.9em}:scope.nr .z-col{gap:.35em}:scope.nr .z-col .ti1{font-size:1.5em}',
  '.z-fl{position:absolute;inset:0;pointer-events:none;z-index:4}.z-tg{position:absolute;left:0;top:0;width:var(--S);height:var(--S);margin:calc(var(--S)/-2) 0 0 calc(var(--S)/-2);pointer-events:auto;cursor:grab;touch-action:none;will-change:transform;transition:transform .8s cubic-bezier(.4,.05,.2,1),opacity .4s}.z-tg.z-up{transition:none;cursor:grabbing;z-index:68!important}.z-tg .z-pp{position:absolute;inset:0;border-radius:50%;background:radial-gradient(#fff0 66%,#20231f 67%),conic-gradient(from 45deg,#e9ede2,#9ea399 12% 25%,#e9ede2 37% 50%,#9ea399 62% 75%,#e9ede2);box-shadow:0 .25em .8em #000b}.z-tg .z-fc{position:absolute;inset:5%;border-radius:50%;overflow:hidden}.z-tg .z-lb{position:absolute;top:104%;left:50%;translate:-50% 0;font:700 calc(.88em*var(--iz,1)) var(--lab);white-space:nowrap;font-variant-numeric:tabular-nums;color:#ffffffd9;text-shadow:0 1px 2px #000}.z-tg.z-k0 .z-lb{color:var(--rt)}.z-tg.z-k0 .z-pp{box-shadow:0 0 0 .18em var(--rt),0 .25em .8em #000b}.z-tg.zz{outline:none}',
  ':scope.v-scope .z-tg.z-me{pointer-events:none}',
  ':scope.v-radar .z-gl{background:#04110a;cursor:default}:scope.v-radar .z-rf{inset:0;width:100%;height:100%}:scope.v-radar .z-rr{inset:0;width:100%;height:100%;fill:none;stroke:var(--rt);stroke-opacity:.3}.z-rr text{fill:var(--rt);fill-opacity:.85;stroke:none;font:700 7.5px var(--lab);text-anchor:middle}.z-sw{inset:0;border-radius:50%;background:conic-gradient(from 0deg,#0000 0 70%,color-mix(in srgb,var(--rt),#0000 90%) 80%,color-mix(in srgb,var(--rt),#0000 48%) 99.6%,var(--rt) 100%);will-change:transform}',
  ':scope.v-radar .z-tg .z-pp{background:#07140c;box-shadow:0 0 0 .13em color-mix(in srgb,var(--rt),#0000 35%)}:scope.v-radar .z-tg .z-fc{inset:3%}:scope.v-radar .z-tg .z-lt{position:absolute;inset:-22%;border-radius:50%;border:.16em solid var(--rt);box-shadow:0 0 1em var(--rt);opacity:0}:scope.v-radar .z-tg .z-lb{background:#04110ac9;border-radius:.4em;padding:0 .35em}:scope.v-radar .z-tg.z-me{cursor:pointer}:scope.v-radar .z-tg.z-me .z-lb{display:none}:scope.v-radar .z-tg.z-me .z-pp{box-shadow:0 0 0 .05em var(--rt),0 0 1em #000}',
  '.z-sc0{position:absolute;inset:0}.z-sc0 canvas{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}.z-sc0 .z-dk{position:absolute;inset:0;background:#0a0710;opacity:0;transition:opacity .9s}:scope.z-pz .z-sc0 .z-dk{opacity:.5}.z-sc0 .z-g1,.z-sc0 .z-g2{transition:opacity .6s}:scope.v-tir:not(:scope.z-pz) .z-g1{animation:z-bl 1.4s steps(1) infinite}:scope.v-tir:not(:scope.z-pz) .z-g2{animation:z-bl 1.4s steps(1) -.7s infinite}@keyframes z-bl{0%{opacity:1}50%{opacity:.35}}:scope.z-pz .z-sc0 :is(.z-g1,.z-g2){opacity:.12}',
  ':scope.v-tir .z-tg .z-pp{background:radial-gradient(closest-side,#c6352b 0 74%,#f5ecd9 74.6% 83%,#c6352b 83.6% 91%,#f5ecd9 91.6%);box-shadow:0 .5em .9em #0009,inset 0 0 0 1px #0004}:scope.v-tir .z-tg .z-fc{inset:14%}:scope.v-tir .z-tg .z-fc:after{content:"";position:absolute;inset:0;border-radius:50%;box-shadow:inset 0 0 .5em #0006}:scope.v-tir .z-tg .z-lb{background:linear-gradient(#f0d692,#b88a3c);color:#2a1d0a;text-shadow:none;border-radius:.3em;padding:.05em .5em;top:101%}:scope.v-tir .z-tg.z-k0 .z-lb{background:#fff}:scope.v-tir .z-tg.z-k0 .z-pp{box-shadow:0 .5em .9em #0009}:scope.v-tir .z-tg.z-me{cursor:pointer}:scope.v-tir .z-tg.z-me .z-lb{display:none}.z-tg .z-hs{position:absolute;inset:0;width:100%;height:100%;overflow:visible;opacity:0;transition:opacity .3s;pointer-events:none}:scope.v-tir .z-tg.z-me .z-hs{opacity:1}.z-hs g{display:none}.z-hs g.on{display:inline}:scope.v-tir .z-tg .z-nd{position:absolute;inset:0;transform-origin:50% 104%;animation:z-wb 2.3s ease-in-out infinite alternate;animation-delay:var(--dl)}:scope.v-tir .z-tg.z-me .z-nd,:scope.z-pz .z-nd{animation-play-state:paused}:scope.v-tir .z-tg.z-me .z-nd{animation:none}@keyframes z-wb{from{transform:rotate(-2.2deg)}to{transform:rotate(2.2deg)}}.z-nd{position:absolute;inset:0}',
  '.z-led{position:absolute;display:grid;place-items:center;background:#120c08;border:.2em solid #5a3a1e;border-radius:.4em;padding:0 1em;color:#ffcf6b;font-weight:700;text-align:center;line-height:1.15;box-shadow:inset 0 0 1em #000,0 .3em .8em #0009}:scope.v-tir:not(:scope.z-sb) .z-led{display:none}',
  '.z-ct{position:absolute;left:0;right:0;bottom:0;z-index:41;padding:.6em 2.4em .7em;display:grid;grid-template-columns:minmax(0,1fr) minmax(0,2.3fr) minmax(0,1fr);align-items:center;gap:1.6em;pointer-events:none}.z-ct>*{pointer-events:auto}.z-ct .ti1{font-size:1.35em}.z-ct .z-nx{text-align:right}.z-ct .by1{color:#ffffffe0}:scope.nr .z-ct{display:flex;flex-direction:column;align-items:stretch;gap:.1em;padding:.5em 1.1em .6em}:scope.nr .z-nx{display:none}',
  '.z-ex{position:absolute;z-index:60;pointer-events:none;border-radius:2em;padding:.5em 1.1em;background:#7d1f1c;font-weight:700;opacity:0;transition:opacity .2s,scale .2s;left:50%;top:.7em;translate:-50% 0;box-shadow:0 .3em 1em #000a}:scope.nr .z-ex{left:1em;translate:none}.z-ex.z-sh{opacity:1}.z-ex.on{scale:1.2;background:#c6352b}',
  '.stage.idle :scope .z-tu{opacity:.4}.z-tu{transition:opacity .5s}',
  '.z-fr{display:grid}.z-fr>.z-art,.z-fc>.z-art{width:100%;height:100%;border-radius:0;box-shadow:none}.z-tg .z-art.big{cursor:pointer}@container (max-height:640px){.z-side .tune{display:none}}.z-sung{flex:1;display:grid;align-content:center;font-weight:700;font-size:1.3em;line-height:1.3;color:#ffffffd9}',
  '}',
  '@scope(.k-radio){',
  '.bg{background:#0d0c0b!important}.z-c0{position:absolute;inset:0;width:100%;height:100%;pointer-events:none}',
  '.z-hw{font-family:SidearmHand,"Segoe Print",cursive;font-weight:700}',
  '.z-wl{position:absolute;touch-action:none;z-index:2}.z-wl .z-rc0{position:absolute;inset:calc(var(--u)*-6);border-radius:calc(var(--u)*5);background:linear-gradient(#050505,#1d1b1a);box-shadow:inset 0 .3em 1em #000,0 0 0 .12em #0008,0 .12em 0 .12em #ffffff24}:scope.v-card .z-rc0,:scope.v-card .z-do{display:none}',
  '.z-cs{position:absolute;inset:0;will-change:transform}.z-cs>*{position:absolute}.z-cs .z-shw{inset:0}.z-cs .z-sh{inset:0;width:100%;height:100%;filter:drop-shadow(0 calc(var(--u)*1.2) calc(var(--u)*1.6) #000a)}.z-cs .z-in0{left:calc(var(--u)*30);top:calc(var(--u)*30);width:calc(var(--u)*100);height:calc(var(--u)*46);background:#1b1614}',
  '.z-pk,.z-hb,.z-hh{border-radius:50%;left:calc(var(--u)*56);top:calc(var(--u)*52);will-change:transform}.z-r0{left:calc(var(--u)*104)!important}.z-pk{width:calc(var(--u)*56);height:calc(var(--u)*56);margin:calc(var(--u)*-28);background:repeating-radial-gradient(circle,#4a3023 0 .8px,#38231a .8px 2px);box-shadow:0 0 0 .5px #0008}.z-pk:after{content:"";position:absolute;inset:0;border-radius:50%;background:conic-gradient(from 30deg,#fff0,#ffffff30 6%,#fff0 13% 50%,#ffffff24 56%,#fff0 63%)}.z-hb{width:calc(var(--u)*20);height:calc(var(--u)*20);margin:calc(var(--u)*-10)}.z-hh{width:calc(var(--u)*30);height:calc(var(--u)*30);margin:calc(var(--u)*-15);cursor:grab;touch-action:none;z-index:3}',
  '.z-cs .z-gs{left:calc(var(--u)*43);top:calc(var(--u)*39);width:calc(var(--u)*74);height:calc(var(--u)*26);border-radius:calc(var(--u)*13);pointer-events:none;background:linear-gradient(160deg,#ffffff38,#fff0 38% 70%,#ffffff1a);box-shadow:inset 0 .1em .4em #0009}',
  '.z-do{position:absolute;inset:calc(var(--u)*-6);border-radius:calc(var(--u)*5);pointer-events:none;transform-origin:50% 100%;background:linear-gradient(118deg,#ffffff1f 0 16%,#fff0 16.4% 24%,#ffffff12 24.4% 31%,#fff0 31.4%),linear-gradient(#fff1,#fff0 20%);box-shadow:inset 0 0 0 calc(var(--u)*1.1) #ffffff17,inset 0 0 0 calc(var(--u)*1.4) #0006;z-index:4}',
  ':scope.v-deck .kr,:scope.v-boom .kr{gap:.22em;padding:.4em;border-radius:.55em;background:#0b0a0a;box-shadow:inset 0 .15em .5em #000,0 1px 0 #ffffff2b;justify-content:stretch}:scope.v-deck .kr .b:not(.spare *),:scope.v-boom .kr .b:not(.spare *){flex:1;width:auto;height:3.1em;border-radius:.28em .28em .35em .35em;background:linear-gradient(var(--k1),var(--k2) 78%,var(--k3) 80%);color:var(--ki);box-shadow:inset 0 .08em 0 #ffffff59,0 .22em .3em #000a;transition:transform .1s,filter .1s}:scope.v-deck .kr .b.play:not(.spare *),:scope.v-boom .kr .b.play:not(.spare *){flex:1.5}:scope.v-deck .kr .b:active,:scope.v-boom .kr .b:active,:scope.v-deck:not(:scope.z-pz) .kr .play,:scope.v-boom:not(:scope.z-pz) .kr .play{scale:1;transform:translateY(.14em);filter:brightness(.82)}:scope.v-deck .kr .b.on:not(.spare *),:scope.v-boom .kr .b.on:not(.spare *){color:#ff5a3c}.kr .b.play .i{width:1.8em;height:1.8em}',
  ':scope.z-m-black{--k1:#4b4847;--k2:#2b2928;--k3:#151413;--ki:#f1ece4;--tx:#f1ece4}:scope.z-m-silver{--k1:#f4f3f0;--k2:#c3c1bc;--k3:#85837f;--ki:#1f1c1a;--tx:#1f1c1a}:scope.z-m-cream{--k1:#fbf3df;--k2:#d9cba9;--k3:#98885f;--ki:#2b2118;--tx:#2b2118}:scope.z-m-red,:scope.z-m-tint{--k1:#f4f3f0;--k2:#c3c1bc;--k3:#85837f;--ki:#1f1c1a;--tx:#fff}',
  '.z-bt{position:absolute;display:flex;flex-direction:column;gap:.3em;z-index:3}:scope.v-deck .z-bt,:scope.v-deck .z-bt .tm{color:var(--tx)}:scope.v-deck .z-bt .sl:before{background:#0007;box-shadow:0 1px 0 #ffffff40}:scope.v-deck .z-bt .sl>i{background:#ff5a3c}:scope.v-deck .z-bt .wave .bars i{background:color-mix(in srgb,var(--tx),#0000 70%)}:scope.v-deck .z-bt .wave .bars i.on{background:#ff5a3c}:scope.v-deck .fat{background:#0006}:scope.v-deck .fat>i{background:#ff5a3c}',
  ':scope.v-boom .z-kn{max-height:none;height:100%}:scope.nr.v-boom .z-dp{padding:.3em .7em}:scope.nr.v-boom .z-dp .ti1{font-size:1.1em}:scope.nr.v-boom .z-dp .by1{display:none}:scope.nr.v-boom .z-dp .z-l0{font-size:.9em;min-height:0;margin-top:.3em}:scope.z-t-clear .z-in0{background:#1b161499!important}',
  '.z-dp{position:absolute;z-index:3;background:linear-gradient(#0a1213,#0e1a1b);border-radius:.5em;box-shadow:inset 0 .2em .9em #000,0 0 0 .12em #0009,0 .12em 0 .12em #ffffff24;padding:.6em 1em;color:#8ff5e2;display:flex;flex-direction:column;justify-content:center;overflow:hidden}.z-dp:after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,#ffffff17,#fff0 34%);pointer-events:none}.z-dp .ti1{font-size:1.5em;line-height:1.2;text-shadow:0 0 .5em #4fe0c888}.z-dp .by1{color:#8ff5e2b8}.z-dp .z-l0{color:#ffcf6b;font-weight:700;line-height:1.25;min-height:2.5em;display:flex;align-items:center;text-shadow:0 0 .6em #ffb02a66}:scope.z-f-amber .z-dp{color:#ffbe55;background:linear-gradient(#150c04,#1d1207)}:scope.z-f-amber .z-dp .ti1{text-shadow:0 0 .5em #ff9a2a88}:scope.z-f-amber .z-dp :is(.by1){color:#ffbe55b8}:scope.z-f-red .z-dp{color:#ff6a52;background:linear-gradient(#150605,#1d0a08)}:scope.z-f-red .z-dp .ti1{text-shadow:0 0 .5em #ff2a1a88}:scope.z-f-red .z-dp .by1{color:#ff6a52c0}',
  '.z-dp:not(:scope.z-sb *) .z-l0{display:none}',
  '.z-mt{position:absolute;display:flex;gap:1em;align-items:stretch;z-index:3}.z-vu{flex:1;align-self:center;aspect-ratio:100/58;max-height:100%;position:relative;border-radius:.4em;overflow:hidden;background:radial-gradient(90% 120% at 50% 100%,#ffe9ae,#f0b957 60%,#b9742a);box-shadow:inset 0 .2em .8em #0009,0 0 0 .14em #0b0a0a,0 .12em 0 .14em #ffffff24}.z-vu svg{position:absolute;inset:0;width:100%;height:100%}.z-vu i{position:absolute;left:50%;top:9%;width:2px;height:105%;margin-left:-1px;background:#1b1210;transform-origin:50% 100%;will-change:transform;box-shadow:.2em 0 .2em #0004}.z-vu:after{content:"";position:absolute;inset:0;background:linear-gradient(115deg,#ffffff4d,#fff0 40%)}:scope.z-pz .z-vu{filter:brightness(.55)}.z-vu{transition:filter .6s}',
  '.z-kn{flex:none;aspect-ratio:1;align-self:center;max-height:6.4em;height:86%;border-radius:50%;position:relative;cursor:ew-resize;touch-action:none;background:conic-gradient(from 20deg,#6c6966,#23211f 12% 30%,#8d8a86 42%,#23211f 56% 74%,#7a7773 86%,#6c6966);box-shadow:0 .4em .8em #000a,0 0 0 .3em #0b0a0a}.z-kn i{position:absolute;inset:0;will-change:transform}.z-kn i:after{content:"";position:absolute;left:50%;top:7%;width:.24em;height:26%;margin-left:-.12em;border-radius:1em;background:#ff5a3c}.z-kn span{position:absolute;inset:22%;border-radius:50%;display:grid;place-items:center;font:700 1em var(--lab);background:linear-gradient(#3b3836,#1c1a19);color:#f1ece4}',
  '.z-cn{flex:none;align-self:center;display:flex;gap:.12em;background:#0b0a0a;padding:.35em .4em;border-radius:.35em;cursor:ns-resize;touch-action:none;box-shadow:inset 0 0 .4em #000,0 .1em 0 #ffffff24;font:700 1.5em/1.4 var(--lab);color:#f6f1e7}.z-cn b{display:block;width:.9em;height:1.4em;overflow:hidden;text-align:center;border-radius:.12em;background:linear-gradient(#000,#3a3735 45% 55%,#000)}.z-cn b:first-child{background:linear-gradient(#200,#a32a1a 45% 55%,#200)}.z-cn b span{display:block;transition:transform .35s cubic-bezier(.4,0,.2,1)}',
  '.z-fl{position:absolute;inset:0;pointer-events:none;z-index:5}.z-tg{position:absolute;left:0;top:0;width:var(--S);height:var(--T);margin:calc(var(--T)/-2) 0 0 calc(var(--S)/-2);pointer-events:auto;cursor:grab;touch-action:none;will-change:transform;transition:transform .7s cubic-bezier(.4,.05,.2,1),opacity .35s}.z-tg.z-up{transition:none;cursor:grabbing;z-index:68!important}.z-tg .z-fc{overflow:hidden}.z-tg .z-tx{line-height:1.1;overflow:hidden}.z-tg .z-lb{font:700 .9em var(--lab);font-variant-numeric:tabular-nums}',
  ':scope.v-deck .z-tg{display:flex;align-items:center;gap:.7em;border-radius:.3em;padding-right:.8em;background:linear-gradient(90deg,#0004,#0000 14%),linear-gradient(#fbf5e6,#e7dcc1);color:#2a2018;box-shadow:0 .16em .4em #0009,inset 0 0 0 1px #0003,inset 0 .12em 0 #fff}:scope.v-deck .z-tg .z-fc{height:100%;aspect-ratio:1;border-radius:.3em 0 0 .3em;flex:none}:scope.v-deck .z-tg .z-tx{flex:1}:scope.v-deck .z-tg .z-tx b{font-size:1.45em;line-height:1}:scope.v-deck .z-tg :is(.z-tx b,.z-tx span){display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}:scope.v-deck .z-tg .z-tx span{font-size:.85em;color:#6a5a48}:scope.v-deck .z-tg.z-k0{box-shadow:0 .16em .4em #0009,inset .3em 0 0 #ff5a3c}',
  ':scope.v-boom .z-tg{border-radius:.35em;background:linear-gradient(#fbf5e6,#e7dcc1);color:#2a2018;padding:calc(var(--S)*.05);box-shadow:0 .5em .9em #0009,0 0 0 1px #0004;display:flex;flex-direction:column;gap:calc(var(--S)*.04)}:scope.v-boom .z-tg .z-fc{width:100%;aspect-ratio:1;border-radius:.15em;flex:none}:scope.v-boom .z-tg .z-tx{flex:1;margin:0 calc(var(--S)*-.03);text-align:center;display:grid;grid-template-columns:100%;align-items:center}:scope.v-boom .z-tg .z-tx b{font-size:min(1.25em,calc(var(--S)*.14));line-height:1;max-height:2.05em;overflow:hidden;padding:0 .15em}:scope.v-boom .z-tg .z-tx span{display:none}:scope.v-boom .z-tg .z-lb{position:absolute;top:-.55em;left:50%;translate:-50% 0;background:#1b1614;color:#fff;border-radius:.4em;padding:.05em .45em;white-space:nowrap}:scope.v-boom .z-tg.z-k0 .z-lb{background:#ff5a3c;color:#1b0b06}:scope.v-boom .z-tg:after{content:"";position:absolute;inset:0;border-radius:inherit;background:linear-gradient(115deg,#ffffff57,#fff0 30% 75%,#ffffff2b);pointer-events:none}',
  '.z-sp0{position:absolute;border-radius:50%;z-index:2}.z-sp0 canvas{position:absolute;inset:0;width:100%;height:100%;will-change:transform}.z-dial{position:absolute;z-index:3;border-radius:.4em;background:linear-gradient(#f7e8c0,#e9cf93);box-shadow:inset 0 .15em .6em #0008,0 0 0 .14em #0b0a0a,0 .12em 0 .14em #ffffff2e;color:#3a2412;cursor:ew-resize;touch-action:none;overflow:hidden;transition:filter .5s}:scope.z-pz .z-dial{filter:brightness(.6)}.z-dial svg{position:absolute;inset:0;width:100%;height:100%}.z-dial i{position:absolute;top:0;bottom:0;left:calc(4% + var(--f)*92%);width:.18em;margin-left:-.09em;background:#e0311c;box-shadow:0 0 .5em #ff5a3c}.z-dial .tm{position:absolute;bottom:.15em;color:#3a2412;font-weight:700}.z-dial .tm:first-of-type{left:.6em}.z-dial .tm:last-of-type{right:.6em}',
  ':scope.v-card .z-cv1{position:absolute;border-radius:.3em;overflow:hidden;box-shadow:0 1em 2.4em #000a,0 0 0 1px #0005}:scope.v-card .z-cv1:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#0005,#0000 3% 5%,#ffffff2b 5.4%,#0000 7%),linear-gradient(115deg,#ffffff33,#fff0 28%)}',
  '.z-pp{position:absolute;color:#23304f;display:flex;flex-direction:column;gap:.3em;padding:1em 1.4em .8em 3.4em;border-radius:.2em;background:linear-gradient(90deg,#0000 2.6em,#d9534f8c 2.6em calc(2.6em + 1.5px),#0000 calc(2.6em + 1.5px)),repeating-linear-gradient(#0000 0 calc(var(--ln) - 1px),#5b86b83d calc(var(--ln) - 1px) var(--ln)),#fbf6e8;box-shadow:0 1em 2.4em #000a;z-index:1}.z-pp .by1,.z-pp .tm{color:#5a6580}.z-pp .ti1{font:700 2.3em/1.05 SidearmHand,"Segoe Print",cursive;color:#1d2b52}.z-pp .by1{font:700 1.35em/1.1 SidearmHand,"Segoe Print",cursive}.z-pp .tab{color:#5a6580;height:2.5em}.z-pp .tab[aria-selected=true]{background:#23304f;color:#fbf6e8}.z-pp .row{min-height:3.4em;border-radius:.3em}.z-pp .row .pic{width:2.7em;height:2.7em;border-radius:.2em}.z-pp .row b{font:700 1.5em/1 SidearmHand,"Segoe Print",cursive}.z-pp .row small,.z-pp .row em{color:#5a6580}.z-pp .row small{font-size:.85em}.z-pp .row.sel{background:linear-gradient(100deg,#ffe45c00 1%,#ffe45cd9 4% 95%,#ffe45c00)}.z-pp .qrow.lift{background:#fff}.z-pp .qrow .b{color:#23304f80}.z-pp .qrow .b:hover{color:#23304f}.z-pp .run button{font:700 1.8em/1.1 SidearmHand,"Segoe Print",cursive;color:#23304f73}.z-pp .run button.now{color:#1d2b52}.z-pp .sl:before,.z-pp .wave .bars i{background:#23304f3d}.z-pp .sl>i,.z-pp .sl>b,.z-pp .wave .bars i.on{background:#d9423a}.z-pp .fat{background:#23304f24}.z-pp .fat>i{background:#d9423a73}.z-pp .fat span{color:#23304f}.z-pp .b.play{background:#23304f;color:#fbf6e8}.z-pp .b.on{color:#d9423a}:scope.nr .z-pp{padding:.7em .9em .5em 1.1em;background:repeating-linear-gradient(#0000 0 calc(var(--ln) - 1px),#5b86b83d calc(var(--ln) - 1px) var(--ln)),#fbf6e8}:scope.nr .z-pp .ti1{font-size:1.9em}:scope.nr .z-pp .nm1{display:flex;gap:.7em;align-items:baseline}:scope.nr .z-pp .ti1{flex:none;max-width:70%}.z-pp .right{flex:1 1 0}',
  '.z-ex{position:absolute;z-index:60;pointer-events:none;border-radius:2em;padding:.5em 1.1em;background:#7d1f1c;font-weight:700;opacity:0;transition:opacity .2s,scale .2s;left:50%;top:.7em;translate:-50% 0;box-shadow:0 .3em 1em #000a}:scope.nr .z-ex{left:1em;translate:none}.z-ex.z-sh{opacity:1}.z-ex.on{scale:1.2;background:#c6352b}',
  '.stage.idle :scope.v-deck .kr,.stage.idle :scope.v-boom .kr{opacity:1}',
  '.z-fc>.z-art{width:100%;height:100%}.z-cv1 .cover{position:absolute!important;inset:0;width:auto;height:auto;border-radius:0}.z-pp .ly p,.z-pp .mute{color:#23304f!important}.z-pp .chip{border-color:#23304f66;background:none;color:#23304f}.z-pp .chip[aria-pressed=true]{background:#23304f;color:#fbf6e8}.z-hand{margin:0}.z-pp .kr .b:not(.play,.on,.spare *){color:#23304f}:scope .z-pp .right .tab{color:#5a6580}:scope .z-pp .right .tab[aria-selected=true]{background:#23304f;color:#fbf6e8}',
  '}'
].join('\n');
