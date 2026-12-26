/* 1.0, the Workshop: Raven's looks (screens.js lists them; "chat" is raven.js itself). A look has any of these:
     top(R, f)              instead of the row of avatars over a chat
     thread(R, f, msgs, n)  fills n with the messages its own way; n._end() is called once n is on the page
     hand(R, f, input)      something between the messages and the box you write in
     list(R, friends)       a map of the friends over the list
   R is raven.js's own toolbox. Everything is drawn again on each change, so what a look has to remember is kept here. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', INK = ['#b7a6f2', '#f0c24b', '#7db7ea', '#ec8a6c', '#8fd07c']; // a color for each avatar
  function ink(f) { return INK[f.av] || INK[0]; }
  function letter(name) { return (String(name || '?').trim().charAt(0) || '?').toUpperCase(); }
  function svg(w, h, html, cls) { var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', '0 0 ' + w + ' ' + h); s.setAttribute('width', w); s.setAttribute('height', h); s.setAttribute('aria-hidden', 'true'); if (cls) s.setAttribute('class', cls); s.innerHTML = html; return s; }
  function hash(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function calls(f) { return f.name + (f.unread ? ' · ' + f.unread : ''); }
  function people(R, not) { return R.state().friends.filter(function (x) { return x.status === 'friend' && x.key !== not; }).sort(function (a, b) { return (b.unread > 0) - (a.unread > 0) || b.lastAt - a.lastAt; }); }
  function count(R, f) { return f.unread ? R.el('span', 'rv-dot', f.unread > 9 ? '9+' : String(f.unread)) : null; }
  function dots(R) { var b = R.button('rv-more', null, R.all, R.T('All friends')); b.appendChild(R.el('i')); b.appendChild(R.el('i')); b.appendChild(R.el('i')); return b; }
  function seal(R, name, color, cls) { var s = R.el('span', 'rl-seal' + (cls ? ' ' + cls : '')); if (color) s.style.setProperty('--wax', color); s.appendChild(R.raw('b', null, letter(name))); s.setAttribute('aria-hidden', 'true'); return s; }

  // ───────────── letters: envelopes with a seal, and words on ruled paper ─────────────
  var WAX = ['#6a4f9c', '#a8741d', '#2c5a86', '#9b2f26', '#3f6b33'];
  function envelope(R, f, on) {
    var b = R.button('rl-env' + (on ? ' on' : ''), null, function () { R.open(f.key); }, calls(f));
    b.appendChild(svg(58, 40, '<path class="p" d="M1 1h56v38H1z"/><path class="s" d="M1 39l22-20M57 39L35 19"/><path class="t" d="M1 1h56L29 24z"/>')); b.appendChild(seal(R, f.name, WAX[f.av]));
    var n = count(R, f); if (n) b.appendChild(n); b.appendChild(R.raw('span', 'rl-env-n', f.name)); if (on) b.setAttribute('aria-current', 'true'); return b;
  }
  /** Messages of one person that came close together are one letter. */
  function letters(msgs) {
    var out = [], last = null;
    msgs.forEach(function (m) { if (last && last.mine === !!m.mine && m.at - last.at < 3 * 3600e3) { last.list.push(m); last.at = m.at; } else out.push(last = { mine: !!m.mine, at: m.at, list: [m] }); });
    return out;
  }
  var LETTER = {
    top: function (R, f) {
      var t = R.el('div', 'rl-envs'), r = R.el('div', 'rl-rail'); r.appendChild(envelope(R, f, true)); people(R, f.key).slice(0, 8).forEach(function (x) { r.appendChild(envelope(R, x)); });
      t.appendChild(r); t.appendChild(dots(R)); return t;
    },
    thread: function (R, f, msgs, box) {
      var me = R.state().me || {}, all = letters(msgs);
      all.forEach(function (l, i) {
        var s = R.el('article', 'rl-sheet' + (l.mine ? ' mine' : '') + (i === all.length - 1 ? ' last' : '')), h = R.el('header'), last = l.list[l.list.length - 1];
        h.appendChild(l.mine ? R.el('strong', null, 'You') : R.raw('strong', null, f.name)); h.appendChild(R.raw('time', null, R.when(l.at))); s.appendChild(h);
        l.list.forEach(function (m) { s.appendChild(R.bubble(m, f.key)); });
        var foot = R.el('footer'); if (l.mine && last.state) foot.appendChild(R.el('span', 'rl-mark ' + last.state, last.state === 'delivered' ? 'delivered' : last.state === 'sent' ? 'sent' : last.state === 'failed' ? 'not sent' : 'sending…'));
        else foot.appendChild(seal(R, l.mine ? me.name : f.name, l.mine ? '' : WAX[f.av], 'big')); s.appendChild(foot); box.appendChild(s);
      });
    },
    list: function (R, friends) { var r = R.el('div', 'rl-pigeon'); friends.filter(function (f) { return f.status === 'friend'; }).slice(0, 8).forEach(function (f) { r.appendChild(envelope(R, f)); }); return r; }
  };

  // ───────────── radar: how long ago they wrote is how far they are ─────────────
  var RINGS = [[3600e3, '1h'], [86400e3, '1d'], [7 * 86400e3, '1w']];
  function far(at) { var h = Math.max(0, Date.now() - (at || 0)) / 3600e3; return at ? Math.min(.93, .17 + Math.log(1 + h) / Math.log(1 + 24 * 21) * .74) : .93; } // an hour to three weeks, on a log scale
  function disc(R, size, list, cur, big) {
    var d = R.el('div', 'rl-radar'), c = size / 2, r = c - 2, lines = ''; d.style.width = d.style.height = size + 'px';
    RINGS.forEach(function (x) { lines += '<circle cx="' + c + '" cy="' + c + '" r="' + (far(Date.now() - x[0]) * r).toFixed(1) + '"/>'; });
    d.appendChild(svg(size, size, '<g class="ring">' + lines + '<circle cx="' + c + '" cy="' + c + '" r="' + r + '"/><path d="M' + c + ' 2V' + (size - 2) + 'M2 ' + c + 'H' + (size - 2) + '"/></g>'));
    var sw = R.el('i', 'rl-sweep'); sw.style.animationDelay = -(Date.now() % 6000) + 'ms'; d.appendChild(sw); // drawn again, it goes on from where it was
    if (big) RINGS.forEach(function (x) { var t = R.el('span', 'rl-ring', x[1]); t.style.top = c - far(Date.now() - x[0]) * r + 'px'; d.appendChild(t); });
    var taken = [];
    list.forEach(function (f, i) {
      // the angle is the friend's own; two at one spot step aside
      var a = (hash(f.key + f.name) % 360) * Math.PI / 180, q = far(f.lastAt) * (r - (big ? 15 : 7)), x, y, room = big ? 34 : 21;
      for (var k = 0; k < 14; k++) { x = c + q * Math.cos(a); y = c + q * Math.sin(a); if (!taken.some(function (p) { return Math.hypot(p[0] - x, p[1] - y) < room; })) break; a += .45; }
      taken.push([x, y]);
      var b = R.button('rl-blip' + (f.key === cur ? ' on' : '') + (f.unread ? ' new' : ''), null, function () { R.open(f.key); }, calls(f) + (f.lastAt ? ' · ' + R.when(f.lastAt) : ''));
      b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.setProperty('--ink', ink(f)); if (big) b.appendChild(R.avatar(f.av, 28)); else b.appendChild(R.el('i')); d.appendChild(b);
    });
    return d;
  }
  var RADAR = {
    top: function (R, f) {
      var t = R.el('div', 'rl-scope'), side = R.el('div', 'rl-near'), all = [f].concat(people(R, f.key)); t.appendChild(disc(R, 128, all.slice(0, 9), f.key));
      side.appendChild(R.el('span', 'rl-cap', 'In range'));
      all.slice().sort(function (a, b) { return b.lastAt - a.lastAt; }).slice(0, 4).forEach(function (x) {
        var b = R.button('rl-line' + (x.key === f.key ? ' on' : ''), null, function () { R.open(x.key); }, calls(x)), i = R.el('i'); i.style.background = ink(x); b.appendChild(i); b.appendChild(R.raw('b', null, x.name)); b.appendChild(x.unread ? count(R, x) : R.raw('span', null, R.when(x.lastAt).replace(/^.* (?=\d\d:)/, ''))); side.appendChild(b);
      });
      t.appendChild(side); t.appendChild(dots(R)); return t;
    },
    thread: function (R, f, msgs, box) { // radiograms: who, when, and the words
      var was = ''; msgs.forEach(function (m) {
        var d = R.day(m.at); if (d !== was) { box.appendChild(R.raw('div', 'rv-day', d)); was = d; }
        var n = R.el('div', 'rl-gram' + (m.mine ? ' mine' : '')), h = R.el('div', 'rl-gram-h'); if (!m.mine) n.style.setProperty('--ink', ink(f));
        h.appendChild(m.mine ? R.el('b', null, 'You') : R.raw('b', null, f.name)); h.appendChild(R.meta(m)); n.appendChild(h); n.appendChild(R.bubble(m, f.key)); box.appendChild(n);
      });
    },
    list: function (R, friends) { var w = R.el('div', 'rl-big'); w.appendChild(disc(R, 246, friends.filter(function (f) { return f.status === 'friend'; }).slice(0, 14), '', true)); w.appendChild(R.el('p', 'rl-hint', 'The closer to the middle, the more recently they wrote')); return w; }
  };

  // ───────────── orbit: the others go round the one you talk to ─────────────
  var turn = 0; // where the orbit was left
  function orbit(R, w, h, center, list, big) {
    var o = R.el('div', 'rl-orbit'), cx = w / 2, cy = big ? h / 2 - 12 : h / 2 - 14, rx = w / 2 - 34, ry = big ? h / 2 - 34 : h / 2 - 36, items = []; o.style.height = h + 'px'; o.tabIndex = -1;
    o.appendChild(svg(w, h, '<ellipse cx="' + cx + '" cy="' + cy + '" rx="' + rx + '" ry="' + ry + '"/><ellipse class="in" cx="' + cx + '" cy="' + cy + '" rx="' + rx * .62 + '" ry="' + ry * .62 + '"/>'));
    center.style.left = cx + 'px'; center.style.top = cy + 'px'; o.appendChild(center);
    list.forEach(function (f) { var b = R.button('rl-moon' + (f.unread ? ' new' : ''), null, function () { if (!moved) R.open(f.key); }, calls(f)); b.appendChild(R.avatar(f.av, 38)); var n = count(R, f); if (n) b.appendChild(n); if (big) b.appendChild(R.raw('span', 'rl-moon-n', f.name)); o.appendChild(b); items.push(b); });
    function place() {
      items.forEach(function (b, i) {
        var a = turn + Math.PI / 2 + (i + .5) * 2 * Math.PI / Math.max(3, items.length), z = (Math.sin(a) + 1) / 2; // z: 0 behind, 1 in front
        b.style.transform = 'translate(' + (cx + rx * Math.cos(a) - 19).toFixed(1) + 'px,' + (cy + ry * Math.sin(a) - 19).toFixed(1) + 'px) scale(' + (.7 + .34 * z).toFixed(3) + ')'; b.style.zIndex = z > .5 ? 3 : 1; b.style.opacity = (.55 + .45 * z).toFixed(2);
      });
    }
    var from = null, moved = false;
    o.addEventListener('wheel', function (e) { if (items.length < 2) return; e.preventDefault(); turn += (e.deltaY || e.deltaX) / 420; o.classList.add('go'); place(); }, { passive: false });
    o.addEventListener('mousedown', function (e) { e.stopPropagation(); }); // the window isn't dragged by its orbit
    o.addEventListener('pointerdown', function (e) { if (e.button || items.length < 2) return; from = { x: e.clientX, t: turn, id: e.pointerId }; moved = false; });
    o.addEventListener('pointermove', function (e) { if (!from) return; var d = e.clientX - from.x; if (!moved && Math.abs(d) < 5) return; if (!moved) { moved = true; try { o.setPointerCapture(from.id); } catch (x) {} } o.classList.remove('go'); turn = from.t - d / (rx * .9); place(); });
    ['pointerup', 'pointercancel'].forEach(function (k) { o.addEventListener(k, function () { from = null; setTimeout(function () { moved = false; }, 0); }); });
    place(); return o;
  }
  var ORBIT = {
    top: function (R, f) {
      var c = R.el('span', 'rl-sun'); c.appendChild(R.avatar(f.av, 66)); var o = orbit(R, 320, 158, c, people(R, f.key).slice(0, 8)); o.appendChild(dots(R)); return o;
    },
    list: function (R, friends) {
      var me = R.state().me || {}, c = R.el('span', 'rl-sun'); c.appendChild(R.avatar(me.av, 62)); return orbit(R, 308, 224, c, friends.filter(function (f) { return f.status === 'friend'; }).slice(0, 10), true);
    }
  };

  // ───────────── stack: one letter at a time ─────────────
  var at = {}; // chat → how many letters back from the newest
  var CARDS = {
    thread: function (R, f, msgs, box) {
      box.classList.add('rl-stack'); box.tabIndex = 0; box.setAttribute('aria-label', R.T('Letters')); var pile = R.el('div', 'rl-pile'), bar = R.el('div', 'rl-pager'), back = Math.min(at[f.key] || 0, msgs.length - 1), wheel = 0;
      if (at[f.key + '#'] !== msgs.length) { if (at[f.key + '#'] !== undefined || R.fresh()) back = 0; at[f.key + '#'] = msgs.length; at[f.key] = back; } // a new letter comes on top
      var older = R.button('rl-page', null, function () { go(1); }, R.T('An older letter')), newer = R.button('rl-page', null, function () { go(-1); }, R.T('A newer letter')), num = R.raw('span', 'rl-num');
      older.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 5.500L8 12l6.500 6.500"/></svg>'; newer.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9.500 5.500L16 12l-6.500 6.500"/></svg>';
      function card(m, depth, dir) {
        var c = R.el('article', 'rl-card' + (m.mine ? ' mine' : '') + (depth ? ' d' + depth : '') + (dir ? (dir > 0 ? ' up' : ' down') : '')), h = R.el('header');
        h.appendChild(R.avatar(m.mine ? (R.state().me || {}).av : f.av, 28)); h.appendChild(m.mine ? R.el('b', null, 'You') : R.raw('b', null, f.name)); h.appendChild(R.meta(m)); c.appendChild(h);
        if (depth) { c.appendChild(R.raw('p', 'rl-peek', m.text || m.title || '')); c.addEventListener('click', function () { go(depth); }); } else { var b = R.el('div', 'rl-in'); b.appendChild(R.bubble(m, f.key)); c.appendChild(b); }
        return c;
      }
      function draw(dir) {
        var i = msgs.length - 1 - back; pile.textContent = '';
        for (var d = Math.min(2, i); d >= 0; d--) pile.appendChild(card(msgs[i - d], d, d ? 0 : dir));
        num.textContent = (i + 1) + ' / ' + msgs.length; older.disabled = i <= 0; newer.disabled = back <= 0;
      }
      function go(n) { var b = Math.max(0, Math.min(msgs.length - 1, back + n)); if (b === back) return; back = at[f.key] = b; draw(n); }
      box.addEventListener('wheel', function (e) {
        var inner = e.target.closest('.rl-in'); if (inner && inner.scrollHeight > inner.clientHeight + 1 && !(e.deltaY < 0 && inner.scrollTop <= 0) && !(e.deltaY > 0 && inner.scrollTop + inner.clientHeight >= inner.scrollHeight - 1)) return;
        e.preventDefault(); if (Date.now() - wheel < 130) return; wheel = Date.now(); go(e.deltaY < 0 ? 1 : -1);
      }, { passive: false });
      box.addEventListener('keydown', function (e) { var n = { ArrowLeft: 1, ArrowUp: 1, ArrowRight: -1, ArrowDown: -1 }[e.key]; if (n) { e.preventDefault(); go(n); } });
      bar.appendChild(older); bar.appendChild(num); bar.appendChild(newer); box.appendChild(pile); box.appendChild(bar); draw(0);
    }
  };

  // ───────────── duel: letters are cards on a table ─────────────
  var held = '', open = {}; // the reply lifted from the hand; the card looked at in each chat
  /** What a letter is worth: attack is its feelings, armor its length, the gem the days of silence before it. */
  function worth(m, prev) {
    var t = m.text || '', emo = 0; try { emo = (t.match(/\p{Extended_Pictographic}/gu) || []).length; } catch (e) {}
    var loud = (t.match(/[!?]/g) || []).length, caps = (t.match(/(^|[^\wА-Яа-яІіЇїЄєҐґ])[A-ZА-ЯІЇЄҐ]{3,}/g) || []).length;
    return { hit: Math.min(9, 1 + emo * 2 + loud + caps * 2 + (m.pic ? 2 : 0)), armor: Math.min(9, Math.max(1, Math.round(t.length / 18) + (m.url ? 2 : 0) + (m.pic ? 1 : 0))), gem: Math.min(9, prev ? Math.floor((m.at - prev.at) / 86400e3) : 0) };
  }
  function face(R, f, m, prev, click) {
    var w = worth(m, prev), b = R.button('rl-duel' + (m.mine ? ' mine' : ''), null, click, R.when(m.at)), art = R.el('span', 'rl-art');
    if (m.pic) { var p = R.bubble({ pic: m.pic, w: m.w, h: m.h }, f.key).querySelector('img'); p.className = 'rl-pic'; art.appendChild(p); }
    else if (m.url) { art.appendChild(R.icon('rv-link')); art.appendChild(R.raw('small', null, R.host(m.url))); }
    else art.appendChild(R.avatar(m.mine ? (R.state().me || {}).av : f.av, 34));
    b.appendChild(art); b.appendChild(R.raw('span', 'rl-words', m.text || m.title || R.host(m.url) || '')); b.appendChild(R.raw('i', 'rl-gem', String(w.gem))); b.appendChild(R.raw('i', 'rl-hit', String(w.hit))); b.appendChild(R.raw('i', 'rl-arm', String(w.armor))); return b;
  }
  var DUEL = {
    thread: function (R, f, msgs, box) {
      box.classList.add('rl-table'); var rail = R.el('div', 'rl-field'), last = msgs.slice(-24), first = msgs.length - last.length;
      last.forEach(function (m, i) {
        var c = R.el('div', 'rl-slot' + (m.mine ? ' mine' : '') + (i === last.length - 1 && R.fresh() ? ' in' : '')); c.appendChild(face(R, f, m, msgs[first + i - 1], function () { open[f.key] = m.id; look(m); })); rail.appendChild(c);
      });
      rail.addEventListener('wheel', function (e) { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { rail.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
      box.appendChild(rail); box.appendChild(last[last.length - 1].mine ? R.el('span', 'rl-turn', 'Their move') : R.el('span', 'rl-turn on', 'Your move'));
      function look(m) { // a card taken up from the table, with everything it says
        var old = box.querySelector('.rl-look'); if (old) old.remove(); var i = msgs.indexOf(m), w = worth(m, msgs[i - 1]), n = R.el('div', 'rl-look' + (m.mine ? ' mine' : '')), h = R.el('header'), foot = R.el('footer');
        h.appendChild(m.mine ? R.el('b', null, 'You') : R.raw('b', null, f.name)); h.appendChild(R.meta(m)); h.appendChild(R.iconButton('rv-icon', 'rv-x', R.T('Put it back'), shut)); n.appendChild(h); n.appendChild(R.bubble(m, f.key));
        [['Feelings', w.hit, 'hit'], ['Length', w.armor, 'arm'], ['Days of silence', w.gem, 'gem']].forEach(function (x) { var s = R.el('span'); s.appendChild(R.raw('i', 'rl-' + x[2], String(x[1]))); s.appendChild(R.el('small', null, x[0])); foot.appendChild(s); });
        n.appendChild(foot); n.addEventListener('click', function (e) { if (!e.target.closest('a, button')) shut(); }); box.appendChild(n);
      }
      function shut() { delete open[f.key]; var n = box.querySelector('.rl-look'); if (n) n.remove(); }
      if (R.fresh()) delete open[f.key]; var up = msgs.filter(function (m) { return m.id === open[f.key]; })[0]; if (up) look(up);
      box._end = function () { rail.scrollLeft = rail.scrollWidth; };
    },
    hand: function (R, f, input) {
      var h = R.el('div', 'rl-hand'), list = (R.state().replies || []).slice(0, 5); if (R.fresh()) held = '';
      list.forEach(function (r, i) {
        // the first click lifts the card, the second plays it; or throw it up onto the table
        var b = R.button('rl-play', null, function () { if (skip) { skip = false; return; } if (held === r) play(); else { held = r; mark(); } }, R.T('Click twice, or throw it on the table: it’s sent')), y = 0, skip = false, id = -1; b.dataset.r = r;
        b.style.setProperty('--k', i - (list.length - 1) / 2); b.appendChild(R.raw('span', null, r)); b.appendChild(R.el('small', null, 'Send'));
        function play() { held = ''; b.classList.add('gone'); R.send({ t: 'send', key: f.key, text: r }); }
        b.addEventListener('pointerdown', function (e) { if (e.button) return; id = e.pointerId; y = e.clientY; skip = false; });
        b.addEventListener('pointermove', function (e) { if (id < 0) return; var d = Math.min(0, e.clientY - y); if (d > -6 && !skip) return; if (!skip) { skip = true; b.classList.add('fly'); try { b.setPointerCapture(id); } catch (x) {} } b.style.setProperty('--y', d + 'px'); b.classList.toggle('far', d < -70); });
        b.addEventListener('pointerup', function (e) { if (id < 0) return; id = -1; var d = e.clientY - y; b.classList.remove('fly', 'far'); b.style.removeProperty('--y'); if (skip && d < -70) play(); setTimeout(function () { skip = false; }, 0); });
        b.addEventListener('pointercancel', function () { id = -1; skip = false; b.classList.remove('fly', 'far'); b.style.removeProperty('--y'); });
        h.appendChild(b);
      });
      function mark() { h.querySelectorAll('.rl-play').forEach(function (b) { b.classList.toggle('up', b.dataset.r === held); }); } mark();
      if (!list.length) h.hidden = true; return h;
    }
  };

  window.SidearmRavenLooks = { letter: LETTER, radar: RADAR, orbit: ORBIT, cards: CARDS, duel: DUEL };
})();
