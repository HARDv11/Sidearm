/* 1.0: the ASMR station (asmr.html): a queue of videos with the place you stopped at, the mix with the game, angry games.
   The videos play in a tab of their own on their own site; this page only shows and asks. The shell sends 'asmr' (all of it)
   and, while this page is on screen, 'asmr-level' a few times a second. Three looks (screens.js): "list"; "radio", where the
   videos are stations on a dial; "candles", where every video is a candle as tall as what's left of it. */
(function () {
  'use strict';
  var T = window.SidearmI18n ? window.SidearmI18n.T : function (s) { return s; }, wv = window.chrome && window.chrome.webview ? window.chrome.webview : null;
  var page = document.getElementById('page'), modeB = document.getElementById('mode'), sayN = document.getElementById('say');
  var D = { on: false, list: [], now: null, mix: { way: 'back', depth: 40 }, games: [], seen: null }, got = 0, look = 'list', ticks = [], lvl = [], seekTo = null, lifted = null, vol = 60;
  function send(op, m) { m = m || {}; m.t = 'asmr-op'; m.op = op; if (wv) wv.postMessage(m); }
  function el(tag, cls, kids) { var n = document.createElement(tag); if (cls) n.className = cls; (Array.isArray(kids) ? kids : kids != null ? [kids] : []).forEach(function (k) { if (k != null) n.append(k); }); return n; }
  function txt(tag, cls, s) { var n = el(tag, cls); n.textContent = s; return n; }
  function raw(tag, cls, s) { var n = txt(tag, cls, s); n.setAttribute('data-raw', ''); return n; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function time(s) { s = Math.max(0, Math.floor(s || 0)); var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
  function mins(s) { var m = Math.max(1, Math.round(s / 60)); return m < 60 ? T('{1} min').replace('{1}', m) : T('{1} h {2} min').replace('{1}', Math.floor(m / 60)).replace('{2}', m % 60); }
  var IC = { play: 'M8 5v14l11-7z', pause: 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z', prev: 'M7 5h2v14H7zM20 5v14L10 12z', next: 'M15 5h2v14h-2zM4 5v14l10-7z', x: '-M7 7l10 10M17 7L7 17', grip: '-M9 6v.01M15 6v.01M9 12v.01M15 12v.01M9 18v.01M15 18v.01', open: '-M9 6H5v13h13v-4M13 5h6v6M19 5l-9 9', plus: '-M12 5v14M5 12h14', vol: '-M4 9.500v5h3.500l4.500 4v-13l-4.500 4zM15.500 9a4 4 0 0 1 0 6' };
  function icon(n) { var d = IC[n], line = d.charAt(0) === '-', s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); s.setAttribute('class', line ? 'ln' : 'fi'); p.setAttribute('d', line ? d.slice(1) : d); s.append(p); return s; }
  function btn(cls, label, kids, run) { var b = el('button', cls, kids); b.type = 'button'; b.title = T(label); b.setAttribute('aria-label', T(label)); b.addEventListener('click', run); return b; }
  function say(s, undo) { sayN.textContent = ''; sayN.append(raw('span', '', s)); if (undo) { var b = txt('button', '', 'Undo'); b.onclick = function () { undo(); sayN.className = 'as-say'; }; sayN.append(b); } sayN.className = 'as-say on'; clearTimeout(say.t); say.t = setTimeout(function () { sayN.className = 'as-say'; }, 5000); }

  // ───────────── what plays ─────────────
  function now() { return D.now; }
  function item(id) { return D.list.filter(function (x) { return x.id === id; })[0]; }
  function at() { return D.now ? D.list.findIndex(function (x) { return x.id === D.now.id; }) : -1; }
  function pos() { if (seekTo != null) return seekTo; var n = now(); return n ? Math.min(n.dur || 1e9, n.pos + (n.playing ? (Date.now() - got) / 1000 : 0)) : 0; }
  function posOf(x) { return D.now && x.id === D.now.id ? pos() : x.pos || 0; }
  function left(x) { return Math.max(0, x.dur - posOf(x)); }
  function step(d) { var i = at() + d; if (D.list[i]) send('play', { id: D.list[i].id }); }

  /** The video's own picture; without one, a small drawing that always comes out the same for the same title. */
  function pic(x, cls) {
    var n = el('span', 'as-pic ' + (cls || '')); if (x.pic) { var im = el('img'); im.alt = ''; im.src = x.pic; im.onerror = function () { im.remove(); draw(); }; n.append(im); } else draw();
    function draw() {
      var h = 7; for (var i = 0; i < x.title.length; i++) h = (h * 31 + x.title.charCodeAt(i)) >>> 0;
      var hue = [28, 205, 150, 262, 12, 46][h % 6], k = (h >> 4) % 5, a = 'hsl(' + hue + ' 42% 52%)', b = 'hsl(' + (hue + 24) + ' 45% 13%)', c = 'hsl(' + (hue + 8) + ' 40% 32%)', s = '';
      if (k === 0) for (i = 0; i < 5; i++) s += '<path d="M0 ' + (92 + i * 17) + 'q40-' + (22 - i * 3) + ' 80 0t80 0 80 0 80 0v90H0z" fill="' + (i % 2 ? c : b) + '" opacity="' + (0.4 + i * 0.12) + '"/>';
      if (k === 1) { for (i = 0; i < 26; i++) s += '<path d="M' + (h * (i + 3) % 320) + ' ' + (h * (i + 7) % 150) + 'l-5 22" stroke="#fff" stroke-opacity=".3" stroke-width="2"/>'; s += '<path d="M0 134h320v46H0z" fill="' + b + '"/><circle cx="236" cy="92" r="30" fill="#ffd894" opacity=".8"/><path d="M196 134v-44l40-26 40 26v44z" fill="' + b + '" opacity=".9"/><path d="M226 98h20v18h-20z" fill="#ffd894"/>'; }
      if (k === 2) for (i = 6; i > 0; i--) s += '<circle cx="160" cy="98" r="' + i * 17 + '" fill="none" stroke="' + (i % 2 ? c : '#fff') + '" stroke-opacity="' + (i % 2 ? 0.9 : 0.22) + '" stroke-width="7"/>';
      if (k === 3) s = '<g transform="rotate(-9 160 90)"><rect x="70" y="48" width="180" height="96" rx="7" fill="' + b + '"/><rect x="78" y="40" width="180" height="96" rx="7" fill="#efe3c8"/><path d="M96 64h110M96 82h142M96 100h84" stroke="' + c + '" stroke-width="5"/></g>';
      if (k === 4) s = '<path d="M0 126l58-58 46 38 62-74 64 66 38-30 52 58v54H0z" fill="' + c + '"/><path d="M0 146q90-26 170-4t150-4v42H0z" fill="' + b + '"/><circle cx="252" cy="42" r="17" fill="#ffe6b8" opacity=".9"/>';
      n.innerHTML = '<svg viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><defs><linearGradient id="p' + h + '" x2="0" y2="1"><stop stop-color="' + a + '"/><stop offset="1" stop-color="' + b + '"/></linearGradient></defs><path d="M0 0h320v180H0z" fill="url(#p' + h + ')"/>' + s + '</svg>';
    }
    return n;
  }

  // ───────────── parts every look has ─────────────
  function slider(n, label, get, set, st, max) { n.setAttribute('role', 'slider'); n.setAttribute('aria-label', T(label)); n.setAttribute('aria-valuemin', 0); n.setAttribute('aria-valuemax', max()); n.tabIndex = 0; n.addEventListener('keydown', function (e) { var d = { ArrowLeft: -st, ArrowDown: -st, ArrowRight: st, ArrowUp: st }[e.key]; if (d) { e.preventDefault(); set(clamp(get() + d, 0, max())); } }); return n; }
  function drag(n, move, end) { n.addEventListener('pointerdown', function (e) { if (e.button) return; e.preventDefault(); n.setPointerCapture(e.pointerId); n.classList.add('held'); move(e, true); function mv(e) { move(e, false); } function up(e) { n.classList.remove('held'); n.removeEventListener('pointermove', mv); n.removeEventListener('pointerup', up); n.removeEventListener('pointercancel', up); if (end) end(e); } n.addEventListener('pointermove', mv); n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up); }); }
  function bar(get, max, set, label, soft) { // a line you pull; soft = tell only when it's let go
    var f = el('i'), k = el('u'), n = slider(el('div', 'as-bar', [f, k]), label, get, function (v) { set(v, true); }, soft ? 10 : 5, max);
    drag(n, function (e) { var r = n.getBoundingClientRect(); set(clamp((e.clientX - r.left) / r.width, 0, 1) * max(), !soft); n.show(); }, function () { if (soft) set(null, true); });
    n.show = function () { var p = max() ? clamp(get() / max(), 0, 1) * 100 : 0; f.style.width = k.style.left = p + '%'; n.setAttribute('aria-valuenow', Math.round(get())); n.setAttribute('aria-valuemax', Math.round(max())); }; n.show(); return n;
  }
  function timeline() {
    var a = raw('b', '', ''), z = raw('span', '', ''), b = bar(pos, function () { return now() ? now().dur : 0; }, function (v, go) { if (v != null) seekTo = v; if (go) { var t = seekTo; seekTo = null; if (now()) { now().pos = t; got = Date.now(); } send('seek', { v: Math.round(t) }); tick(); } }, 'Time', true);
    ticks.push(function () { var n = now(); b.show(); a.textContent = time(pos()); z.textContent = n ? '−' + time(n.dur - pos()) : ''; });
    return el('div', 'as-time', [a, b, z]);
  }
  function volume() { var b = bar(function () { return vol; }, function () { return 100; }, function (v) { vol = Math.round(v); send('volume', { v: vol }); }, 'Volume'); ticks.push(b.show); return el('div', 'as-vol', [icon('vol'), b]); }
  function playB(cls) { var p = icon('play'), b = btn(cls || 'as-play', 'Play or pause', p, function () { if (now()) send('toggle'); else if (D.list[0]) send('play', { id: D.list[0].id }); }); ticks.push(function () { p.firstChild.setAttribute('d', IC[now() && now().playing ? 'pause' : 'play']); }); return b; }
  function keys(cls) { return el('div', 'as-keys ' + (cls || ''), [btn('k', 'Previous video', icon('prev'), function () { step(-1); }), btn('k n', '10 seconds back', raw('span', '', '−10'), function () { send('skip', { v: -10 }); }), playB(), btn('k n', '10 seconds on', raw('span', '', '+10'), function () { send('skip', { v: 10 }); }), btn('k', 'Next video', icon('next'), function () { step(1); })]); }
  function chips(list, get, set, label) { var n = el('div', 'as-chips'); n.setAttribute('role', 'group'); n.setAttribute('aria-label', T(label)); list.forEach(function (x) { var b = txt('button', '', x[1]); b.type = 'button'; b.setAttribute('aria-pressed', get() === x[0]); b.onclick = function () { set(x[0]); }; n.append(b); }); return n; }
  function adder() {
    var i = el('input'), f = el('form', 'as-add', [i, btn('k', 'Add', icon('plus'), function () { f.requestSubmit(); })]); i.id = 'add'; i.type = 'text'; i.placeholder = T('Paste or drop a link to a video'); i.setAttribute('aria-label', i.placeholder); i.autocomplete = 'off';
    f.addEventListener('submit', function (e) { e.preventDefault(); add(i.value); i.value = ''; }); return f;
  }
  function add(s) { s = (s || '').trim(); if (/^https?:\/\/\S+$/i.test(s)) send('add', { url: s }); else if (s) say(T('That isn’t a link to a page')); }
  function remove(x) { var i = D.list.indexOf(x); send('remove', { id: x.id }); say(T('Taken out: {1}').replace('{1}', x.title), function () { send('undo', { at: i }); }); }
  function note(x) { if (D.now && x.id === D.now.id && left(x) > 20) return T('{1} left').replace('{1}', mins(left(x))); return posOf(x) > 20 && left(x) > 20 ? T('stopped at {1}, {2} left').replace('{1}', time(posOf(x))).replace('{2}', mins(left(x))) : left(x) <= 20 && x.dur ? T('heard to the end') : mins(x.dur || 60); }
  /** Pull a thing along the row and the others make room; axis = 'x' or 'y'. */
  function sortable(n, x, box, axis, grip) {
    (grip || n).addEventListener('pointerdown', function (e) {
      if (e.button || !grip && e.target.closest('button.x')) return; var s = axis === 'x' ? e.clientX : e.clientY, on = false, kids = [], from = 0, to = 0, size = 0;
      function mv(e) {
        var d = (axis === 'x' ? e.clientX : e.clientY) - s;
        if (!on) { if (Math.abs(d) < 6) return; on = true; lifted = x; n.classList.add('up'); (grip || n).setPointerCapture(e.pointerId); kids = [].slice.call(box.children).filter(function (k) { return k.dataset.id; }); from = to = kids.indexOf(n); var a = n.getBoundingClientRect(), b = kids[from + 1] || kids[from - 1]; if (b) { b = b.getBoundingClientRect(); size = Math.abs(axis === 'x' ? b.left - a.left : b.top - a.top); } }
        to = clamp(from + Math.round(d / (size || 1)), 0, kids.length - 1);
        var ax = axis === 'x' ? 'X(' : 'Y('; n.style.transform = 'translate' + ax + d + 'px)';
        kids.forEach(function (k, i) { if (k !== n) k.style.transform = i > from && i <= to ? 'translate' + ax + -size + 'px)' : i < from && i >= to ? 'translate' + ax + size + 'px)' : ''; });
      }
      function up() { removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); lifted = null; if (!on) return; n.dataset.was = 1; setTimeout(function () { delete n.dataset.was; }, 60); if (to !== from) { D.list.splice(to, 0, D.list.splice(from, 1)[0]); send('move', { id: x.id, to: to }); } build(); }
      addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
    });
  }
  function queue() {
    var box = el('div', 'as-list');
    D.list.forEach(function (x, i) {
      var sub = raw('small', '', note(x)), done = el('i'), t = btn('q', 'Play', [pic(x), el('span', 'w', [raw('b', '', x.title), sub]), el('span', 'pr', done)], function () { if (n.dataset.was) return; if (now() && now().id === x.id) send('toggle'); else send('play', { id: x.id }); }), g = el('span', 'grip', icon('grip')); g.title = T('Drag to another place');
      t.title = x.title; t.removeAttribute('aria-label');
      var n = el('div', 'as-q' + (now() && now().id === x.id ? ' now' : ''), [g, t, btn('x', 'Take out of the queue', icon('x'), function () { remove(x); })]); n.dataset.id = x.id;
      n.addEventListener('keydown', function (e) { var d = e.altKey ? { ArrowUp: -1, ArrowDown: 1 }[e.key] : 0; if (d && D.list[i + d]) { e.preventDefault(); D.list.splice(i + d, 0, D.list.splice(i, 1)[0]); send('move', { id: x.id, to: i + d }); build(); var q = page.querySelector('[data-id="' + x.id + '"] .q'); if (q) q.focus(); } });
      function p() { done.style.width = x.dur ? clamp(posOf(x) / x.dur, 0, 1) * 100 + '%' : 0; sub.textContent = note(x); } p(); if (now() && now().id === x.id) ticks.push(p);
      sortable(n, x, box, 'y', g); box.append(n);
    });
    if (!D.list.length) box.append(txt('p', 'as-none', 'The queue is empty. On a video, press the ear among the buttons and “Add to the station’s queue”, or drop a link here.'));
    var sum = D.list.reduce(function (a, x) { return a + left(x); }, 0);
    return el('section', 'as-card as-queue', [el('div', 'as-h', [txt('h2', '', 'Queue'), D.list.length ? raw('span', '', mins(sum)) : null, D.list.length > 2 ? btn('as-t', 'Shuffle what comes next', txt('span', '', 'Shuffle'), function () { send('shuffle'); }) : null]), box, adder()]);
  }

  // ───────────── the mix with the game ─────────────
  function mixCard() {
    var c = el('canvas', 'as-wave'), g = c.getContext('2d'), m = D.mix, d = bar(function () { return m.depth; }, function () { return 90; }, function (v) { m.depth = Math.round(v / 5) * 5; send('mix', { way: m.way, depth: m.depth }); words(); }, 'How much'), dv = raw('b', '', ''), w = raw('p', '', ''), leg = el('div', 'as-leg', [txt('span', 'g', 'the game'), txt('span', 'a', 'ASMR')]);
    function words() { dv.textContent = m.depth + ' %'; w.textContent = m.way === 'off' ? T('ASMR keeps its volume whatever the game does.') : T(m.way === 'back' ? 'When the game gets loud, ASMR steps back by {1} %, so you hear the steps. In menus and lobbies it returns.' : 'When the game gets loud, ASMR comes forward by {1} %, to keep you calm. When it’s quiet, it returns.').replace('{1}', m.depth); how.hidden = m.way === 'off'; }
    var how = el('div', 'as-how', [txt('span', '', 'How much'), d, dv]); words();
    function paint() {
      var W = c.clientWidth, H = c.clientHeight, r = window.devicePixelRatio || 1; if (!W) return; if (c.width !== Math.round(W * r)) { c.width = W * r; c.height = H * r; } g.setTransform(r, 0, 0, r, 0, 0); g.clearRect(0, 0, W, H); var cs = getComputedStyle(c), n = 80, acc = cs.getPropertyValue('--accent'), dim = cs.getPropertyValue('--faint');
      function path(k) { g.beginPath(); for (var i = 0; i < n; i++) { var s = lvl[lvl.length - n + i], v = s ? s[k] : k ? vol / 100 : 0; g[i ? 'lineTo' : 'moveTo'](i / (n - 1) * W, H - 4 - v * (H - 12)); } }
      path(0); g.lineTo(W, H); g.lineTo(0, H); g.fillStyle = dim; g.globalAlpha = 0.35; g.fill(); g.globalAlpha = 1; path(1); g.strokeStyle = acc; g.lineWidth = 2.5; g.lineJoin = 'round'; g.stroke();
      var s = lvl[lvl.length - 1]; if (s) { g.beginPath(); g.arc(W - 4, H - 4 - s[1] * (H - 12), 4, 0, 7); g.fillStyle = acc; g.fill(); }
    }
    mixCard.paint = paint;
    return el('section', 'as-card as-mix', [el('div', 'as-h', [txt('h2', '', 'Mix with the game'), leg]), c, chips([['back', 'Quieter in a fight'], ['front', 'Louder in a fight'], ['off', 'Leave it']], function () { return m.way; }, function (v) { m.way = v; send('mix', { way: v, depth: m.depth }); build(); }, 'Mix with the game'), how, w]);
  }
  function gamesCard() {
    var box = el('div', 'as-games'), seen = D.seen && !D.games.some(function (x) { return x.exe === D.seen.exe; }) ? D.seen : null;
    D.games.forEach(function (x) { box.append(el('span', 'as-game', [raw('b', '', x.name), btn('x', 'Not an angry game any more', icon('x'), function () { send('game', { exe: x.exe, on: false }); })])); });
    if (seen) box.append(btn('as-game new', 'Mark it as an angry game', [icon('plus'), raw('b', '', seen.name)], function () { send('game', { exe: seen.exe, on: true }); }));
    return el('section', 'as-card as-angry', [el('div', 'as-h', [txt('h2', '', 'Angry games')]), box, txt('p', '', D.games.length || seen ? 'When one of these comes to the front, ASMR mode turns itself on and the queue goes on, softly. Leave the game and it stops.' : 'Start a game and come back: it will wait here to be marked. Then ASMR turns itself on with it.')]);
  }
  function knob(cls, label, get, set, st) { // 0..100 over 270 degrees
    var cap = el('i'), n = slider(el('div', 'knob ' + cls, cap), label, get, set, st, function () { return 100; }), a0 = 0, v = 0; function ang(e) { var r = n.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; }
    n.turn = function (e, first) { var a = ang(e); if (first) { a0 = a; v = get(); return v; } v = clamp(v + (((a - a0 + 540) % 360) - 180) / 2.7, 0, 100); a0 = a; return v; };
    n.show = function (x) { cap.style.transform = 'rotate(' + (x * 2.7 - 135) + 'deg)'; n.setAttribute('aria-valuenow', Math.round(x)); }; n.addEventListener('wheel', function (e) { e.preventDefault(); set(clamp(get() + (e.deltaY < 0 ? st : -st), 0, 100)); }, { passive: false }); return n;
  }

  // ───────────── the looks ─────────────
  function title() { var n = now(); return n ? n.title : D.list.length ? T('Nothing is playing') : T('The queue is empty'); }
  function openB() { return now() ? btn('as-t', 'Show the video', [icon('open'), txt('span', '', 'Show the video')], function () { send('show'); }) : null; }
  var LOOK = {
    list: function () { var n = now(); return el('section', 'as-card as-now', [n ? pic(item(n.id) || n, 'big') : el('span', 'as-pic big none'), el('div', 'as-in', [el('div', 'as-h', [raw('h2', '', title()), n ? raw('span', '', n.site || '') : null]), timeline(), el('div', 'as-row', [keys(), volume(), openB()])])]); },
    radio: function () {
      var L = D.list, n = L.length, needle = el('i', 'needle'), scale = el('div', 'scale'), hiss = el('div', 'hiss'), cur = Math.max(0, at()), spot = cur, t = raw('b', '', title()), eye = el('div', 'eye', el('i'));
      function x(i) { return n < 2 ? 50 : n < 4 ? 22 + i / (n - 1) * 56 : 14.5 + i / (n - 1) * 71; }
      L.forEach(function (v, i) { var b = btn('st' + (i === at() ? ' now' : '') + (i % 2 ? ' low' : ''), 'Play', [el('i'), raw('span', '', v.title)], function () { send('play', { id: v.id }); }); b.style.left = x(i) + '%'; b.style.setProperty('--w', (n < 2 ? 80 : n < 4 ? 43 : Math.min(28, 142 / (n - 1) - 2)) + 'cqw'); scale.append(b); });
      function tune(i) { spot = i; needle.style.left = x(i) + '%'; var off = Math.abs(i - Math.round(i)) * 2; hiss.style.opacity = off * 0.8; t.textContent = off < 0.4 && L[Math.round(i)] ? L[Math.round(i)].title : T('hiss between the stations'); tn.show(n < 2 ? 50 : i / (n - 1) * 100); }
      var kv = knob('v', 'Volume', function () { return vol; }, function (v) { vol = Math.round(v); send('volume', { v: vol }); kv.show(vol); }, 4); drag(kv, function (e, f) { var v = kv.turn(e, f); if (!f) { vol = Math.round(v); send('volume', { v: vol }); kv.show(vol); } });
      var tn = knob('t', 'Tuning: turn to another video', function () { return n < 2 ? 50 : spot / (n - 1) * 100; }, function (v) { if (n < 2) return; var i = clamp(Math.round(spot) + (v > spot / (n - 1) * 100 ? 1 : -1), 0, n - 1); tune(i); if (L[i]) send('play', { id: L[i].id }); }, 5);
      drag(tn, function (e, f) { var v = tn.turn(e, f); if (!f && n > 1) tune(v / 100 * (n - 1)); }, function () { var i = Math.round(spot); tune(i); if (L[i] && i !== at()) send('play', { id: L[i].id }); });
      kv.show(vol); if (n) tune(cur); else needle.hidden = true; t.textContent = title();
      LOOK.level = function (g) { eye.style.setProperty('--g', g); };
      return el('section', 'as-radio', [el('i', 'bow'), el('div', 'cab', [el('div', 'cloth'), el('div', 'dial', [scale, needle, hiss]), el('div', 'disp', [eye, el('div', 'dt', [t, timeline()])]), el('div', 'deck', [el('div', 'kn', [kv, txt('small', '', 'Volume')]), keys('push'), el('div', 'kn', [tn, txt('small', '', 'Tuning')])])])]);
    },
    candles: function () {
      var most = Math.max.apply(0, D.list.map(function (x) { return x.dur; }).concat(1800)), row = el('div', 'row');
      D.list.forEach(function (x, i) {
        var lit = now() && now().id === x.id, wax = el('i', 'wax'), was = el('i', 'was'), n = btn('cd' + (lit ? ' now' : '') + (lit && now().playing ? ' lit' : '') + ' c' + i % 4, 'Play', [el('span', 'pole', [was, wax, el('i', 'wick'), el('i', 'fla'), el('i', 'sm')]), el('i', 'cup'), raw('span', 'tag', x.title), raw('small', '', '')], function () { if (n.dataset.was) return; if (lit) send('toggle'); else send('play', { id: x.id }); });
        n.dataset.id = x.id; n.title = x.title + ' · ' + note(x);
        function H(s) { return Math.round(16 + 168 * Math.sqrt(Math.max(0, s) / most)); }
        function p() { n.style.setProperty('--h', H(left(x)) + 'px'); n.style.setProperty('--f', H(x.dur) + 'px'); n.lastChild.textContent = left(x) > 20 ? mins(left(x)) : T('burnt out'); } p(); if (lit) ticks.push(p);
        sortable(n, x, row, 'x'); row.append(n);
      });
      return el('section', 'as-shelf', [el('div', 'wall', [el('i', 'glow' + (now() && now().playing ? ' on' : '')), row, el('i', 'board')]), el('div', 'under', [raw('h2', '', title()), timeline(), el('div', 'as-row', [keys(), volume(), openB()])])]);
    }
  };

  function build() {
    if (lifted) return; if (page.querySelector('.held')) { clearTimeout(build.t); build.t = setTimeout(build, 300); return; } ticks = []; LOOK.level = null; var y = scrollY, typed = document.getElementById('add'), had = typed ? [typed.value, document.activeElement === typed] : null;
    page.textContent = ''; page.className = 'as v-' + look; page.append(LOOK[look](), queue(), mixCard(), gamesCard());
    modeB.setAttribute('aria-checked', D.on); document.body.classList.toggle('calm-on', D.on);
    if (had) { var i = document.getElementById('add'); i.value = had[0]; if (had[1]) i.focus(); } tick(); level(); scrollTo(0, y);
  }
  function tick() { ticks.forEach(function (f) { f(); }); }
  function level() { if (mixCard.paint) mixCard.paint(); if (LOOK.level) LOOK.level(lvl.length ? lvl[lvl.length - 1][0] : 0); }
  setInterval(function () { if (!document.hidden && now() && now().playing) tick(); }, 500);
  modeB.addEventListener('click', function () { D.on = !D.on; modeB.setAttribute('aria-checked', D.on); send('mode', { on: D.on }); });
  addEventListener('resize', level);
  addEventListener('dragover', function (e) { e.preventDefault(); document.body.classList.add('drop'); }); addEventListener('dragleave', function (e) { if (!e.relatedTarget) document.body.classList.remove('drop'); });
  addEventListener('drop', function (e) { e.preventDefault(); document.body.classList.remove('drop'); add((e.dataTransfer.getData('text/uri-list') || e.dataTransfer.getData('text/plain')).split('\n')[0]); });
  addEventListener('keydown', function (e) { if (e.target.closest('input,button,[role=slider]') || e.ctrlKey || e.altKey || e.metaKey) return; if (e.code === 'Space') { e.preventDefault(); send('toggle'); } else if (e.code === 'KeyN') step(1); else if (e.code === 'KeyP') step(-1); });
  if (wv) wv.addEventListener('message', function (e) {
    var m = e.data; if (!m) return;
    if (m.t === 'asmr') { D = m; D.list = m.list || []; D.games = m.games || []; if (m.now && m.now.vol >= 0) vol = m.now.vol; got = Date.now(); build(); }
    else if (m.t === 'asmr-level') { lvl.push([m.g, m.a]); if (lvl.length > 90) lvl.shift(); if (!document.hidden) level(); }
    else if (m.t === 'asmr-say') say(m.text);
  });
  document.querySelector('.as-top').append(SidearmScreens.button());
  SidearmScreens.on(function (l) { look = LOOK[l] ? l : 'list'; build(); });
  if (wv) wv.postMessage({ t: 'asmr-get' });
})();
