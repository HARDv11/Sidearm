/* 1.0, the Workshop: other looks for what opens under the command bar and in the quick bar (screens.js, "search").
   "list" is the usual one and is drawn by app.js and quick.js themselves; here are the card, the fan and the command line.
   Both bars keep their own list of answers and what a click does; this file only draws it.
     paint(look, host, c)   c: items, sel (-1 = nothing picked), r (what query.js made of it), run(i, event), fill(text), act(name),
                            strip (the command bar) or not (the quick bar), page (the address), clear ({ label, run } or null)
   A part marked data-spot is a separate box over the page in the strip (its value = the corner's radius): app.js tells the shell. */
(function () {
  'use strict';
  var T = function (s) { return window.SidearmI18n ? window.SidearmI18n.T(s) : s; };
  var uk = function () { return !!(window.SidearmI18n && window.SidearmI18n.lang === 'uk'); };
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function kbd(t) { return el('kbd', null, t); }

  // ───────────── what the bar can do besides searching: the fan's buttons, and ":" in the command line ─────────────
  function I(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  var ICON = {
    back: I('<path d="M15 5l-7 7 7 7"/>'), forward: I('<path d="M9 5l7 7-7 7"/>'), reload: I('<path d="M19 12a7 7 0 1 1-2.050-4.950M19 4v4.500h-4.500"/>'), tab: I('<path d="M12 5v14M5 12h14"/>'),
    pin: I('<path d="M9 3h6l-1 6 4 4H6l4-4z M12 13v8"/>'), raven: '<svg viewBox="-6 -5 61 62" aria-hidden="true"><path stroke="none" fill="currentColor" d="M19.9767 50.9765C30.1062 51.7595 43.0724 46.3271 48.0343 26.689C37.8531 23.9082 12.6427 12.0489 0.270828 0C-0.0203096 2.40424 -0.0492685 4.48545 0.0552561 6.22643C0.315037 10.5534 3.00547 14.1405 6.54663 16.6405C11.2753 19.9788 18.945 24.757 28.4015 28.3571C11.6717 24.1886 9.99749 23.6146 2.27084 18.9995C2.27084 19.4432 2.28943 19.88 2.32342 20.3077C2.76514 25.8675 7.18006 30.0705 12.4631 31.8582C17.657 33.6158 23.5875 34.8544 27.6436 35.4756C19.7708 37.4995 10.8353 34.644 6.83533 34.144C6.93729 34.6847 7.061 35.1997 7.20135 35.6891C8.67099 40.8134 14.173 43.1603 19.5037 43.1984C22.7664 43.2218 26.217 42.8508 30.2707 41.4996C23.7708 46.9994 17.7305 46.3334 13.2708 45.9994C13.8242 49.0819 16.8543 50.7352 19.9767 50.9765Z"/></svg>',
    shot: I('<path d="M4 8V5.500A1.500 1.500 0 0 1 5.500 4H8M16 4h2.500A1.500 1.500 0 0 1 20 5.500V8M20 16v2.500a1.500 1.500 0 0 1-1.500 1.500H16M8 20H5.500A1.500 1.500 0 0 1 4 18.500V16"/><circle cx="12" cy="12" r="3"/>'),
    home: I('<path d="M4 11l8-6.500 8 6.500M6.500 9.500V19h4v-5h3v5h4V9.500"/>'), draw: I('<path d="M14.500 4.500l5 5L10 19l-5.500 .5L5 14z"/>'), settings: I('<circle cx="12" cy="12" r="3.200"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/>'),
    cards: I('<rect x="8" y="5" width="11" height="15" rx="2"/><path d="M8 7.500L5.200 8.300a1.500 1.500 0 0 0-1 1.900L6.500 18M13.500 9.500l2.200 3-2.200 3-2.200-3z"/>'), keys: I('<rect x="3" y="6" width="18" height="12" rx="2.500"/><path d="M7 10h.01M10.500 10h.01M14 10h.01M17 10h.01M8 14h8"/>'), timer: I('<circle cx="12" cy="13.500" r="7"/><path d="M12 13.500V9.500M9.500 3.500h5"/>'), note: I('<path d="M5 4h14v11l-5 5H5zM14 20v-5h5M8.500 8.500h7M8.500 12h4"/>'), notes: I('<rect x="4" y="4" width="7" height="16" rx="1.500"/><path d="M14.500 5H20M14.500 9H20M14.500 13H20M14.500 17h3"/>'), clips: I('<rect x="8" y="8" width="11" height="12" rx="2"/><path d="M15.500 8V6a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h1"/>'),
    reader: I('<path d="M4 5.500C6.500 4.200 9.500 4.200 12 6c2.500-1.800 5.500-1.800 8-.5v13c-2.500-1.300-5.500-1.300-8 .5-2.500-1.800-5.500-1.800-8-.5zM12 6v13"/>'), translate: I('<path d="M4 18l4.500-12h1L14 18M5.800 13.500h6.400M15.500 9.500h5M18 7v13"/>'), x: I('<path d="M7 7l10 10M17 7L7 17"/>')
  };
  // name, words, in the strip, in the quick bar; "fill" types a start for you instead
  var ACTS = [
    { id: 'back', name: 'Back', strip: 1 }, { id: 'forward', name: 'Forward', strip: 1 }, { id: 'reload', name: 'Reload', strip: 1 }, { id: 'tab', name: 'New tab', strip: 1 }, { id: 'home', name: 'Start page', strip: 1 },
    { id: 'raven', name: 'Raven', strip: 1, quick: 1 }, { id: 'shot', name: 'Screenshot', strip: 1 }, { id: 'pin', name: 'Pin the window', strip: 1 }, { id: 'reader', name: 'Reading view', strip: 1 }, { id: 'translate', name: 'Translate the page', strip: 1 },
    { id: 'timer', name: 'Timer', quick: 1, fill: ['timer 5m', 'таймер 5 хв'] }, { id: 'note', name: 'Note', quick: 1, fill: ['n ', 'н '] }, { id: 'clips', name: 'Copied', quick: 1, fill: ['cb ', 'бф '] },
    { id: 'notes', name: 'Notes', strip: 1, quick: 1 }, { id: 'keys', name: 'Keys', strip: 1 }, { id: 'cards', name: 'Raven’s cards', strip: 1 }, { id: 'asmr', name: 'ASMR station', strip: 1 }, { id: 'draw', name: 'Draw', strip: 1, quick: 1 }, { id: 'settings', name: 'Settings', strip: 1, quick: 1 }
  ];
  var FAN = { strip: ['back', 'reload', 'tab', 'raven', 'shot', 'pin'], quick: ['timer', 'note', 'clips', 'raven', 'draw', 'settings'] };
  function act(id) { return ACTS.filter(function (a) { return a.id === id; })[0]; }
  function fire(a, c) { if (a.fill) c.fill(a.fill[uk() ? 1 : 0]); else c.act(a.id); }
  /** ":" and a few letters: the commands that match, as items for the bar's own list. */
  function commands(text, strip) {
    if (text.charAt(0) !== ':') return null;
    var w = text.slice(1).trim().toLowerCase(), list = ACTS.filter(function (a) { return strip ? a.strip : a.quick; }), at = function (a) { var n = [T(a.name).toLowerCase(), a.name.toLowerCase(), a.id]; return n.some(function (x) { return x.indexOf(w) === 0; }) ? 0 : n.some(function (x) { return x.indexOf(w) > 0; }) ? 1 : 2; };
    list = list.map(function (a, i) { return [at(a), i, a]; }).filter(function (x) { return x[0] < 2; }).sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }).map(function (x) { return { type: 'act', tag: ':', label: T(x[2].name), act: x[2] }; });
    return list.length ? list : [{ type: 'info', tag: ':', label: 'No such command' }];
  }

  var SAMPLES = { en: ['2^10', '5 ft in cm', '100 usd', 'timer 5m', 'n buy milk'], uk: ['2^10', '6 футів у см', '100 доларів', 'таймер 5 хв', 'н купити хліб'] };
  var VERB = { copy: 'copy', clip: 'copy', timer: 'start', bang: 'pick', note: 'save', fix: 'use', friend: 'send', friendPick: 'pick', act: 'do it' };
  function verb(it) { return it.type === 'info' ? '' : it.cancel ? 'stop' : VERB[it.type] || 'open'; }

  var OWN = { recent: 1, go: 1, note: 1, fix: 1, clip: 1, friend: 1, friendPick: 1, act: 1, copy: 1 }; // your words (or already translated): the translator leaves them alone
  function own(n, it) { if (OWN[it.type]) n.dataset.raw = ''; return n; }
  function mark(it) { // the small tag, or a picture
    var k = el('span', 'sk-k', it.type === 'recent' ? '↺' : it.thumb || it.act ? '' : it.tag);
    if (it.thumb) { var im = document.createElement('img'); im.alt = ''; im.src = it.thumb; k.appendChild(im); k.classList.add('pic'); }
    if (it.act) { k.innerHTML = ICON[it.act.id]; k.classList.add('ic'); }
    return k;
  }
  function live(n, i, c) {
    n.dataset.i = i; if (i === c.sel) n.classList.add('sel');
    n.addEventListener('mousedown', function (e) { e.preventDefault(); });
    n.addEventListener('click', function (e) { c.run(i, e); });
    n.addEventListener('auxclick', function (e) { if (e.button === 1) c.run(i, { shiftKey: true }); });
    return n;
  }
  function line(it, i, c) {
    var r = live(el('div', 'sk-row ' + it.type), i, c), m = el('span', 'sk-m'); r.appendChild(mark(it));
    m.appendChild(own(el('b', null, it.type === 'recent' ? it.text : it.label), it)); if (it.sub) m.appendChild(el('small', null, it.sub)); r.appendChild(m); return r;
  }
  function chip(it, i, c) { var b = live(el('span', 'sk-chip'), i, c); b.appendChild(el('i', null, it.tag)); b.appendChild(document.createTextNode(T(it.label))); return b; }

  // the answer, big: a number, a time, a slip, a letter or where it goes
  function hero(it, c) {
    var h = live(el('div', 'sk-hero ' + it.type), 0, c), t = el('span', 'sk-t'), r = c.r || {}, go = el('span', 'sk-go');
    if (it.type === 'copy') {
      var parts = String(r.label || '').split(' = ');
      if (r.kind === 'calc') t.appendChild(el('small', null, it.sub)); else if (parts.length === 2) t.appendChild(el('small', null, parts[0]));
      t.appendChild(el('strong', null, r.display || r.copy)); if (r.kind === 'money' && it.sub) t.appendChild(el('small', 'sk-src', it.sub));
    } else if (it.type === 'timer' && !it.cancel) { var d = el('span', 'sk-dial'); d.innerHTML = '<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="20"/><path d="M24 24V10M24 24l8 5"/></svg>'; h.appendChild(d); t.appendChild(el('strong', null, r.display)); var nm = el('small', null, r.label || 'A chime when it ends'); if (r.label) nm.dataset.raw = ''; t.appendChild(nm); }
    else { if (it.type !== 'note') h.appendChild(mark(it)); t.appendChild(own(el('strong', String(it.label).length > 22 ? 'long' : '', it.label), it)); if (it.sub) t.appendChild(el('small', null, it.sub)); }
    h.appendChild(t); var v = verb(it); if (v) { go.appendChild(kbd(it.type === 'bang' || it.type === 'friendPick' ? 'Tab' : 'Enter')); go.appendChild(el('span', null, v)); h.appendChild(go); }
    return h;
  }

  function card(host, c, small) {
    var box = el('div', 'sk-card'), items = c.items, first = items[0], from = 0; if (c.strip) box.dataset.spot = '14';
    if (first && first.type !== 'recent' && first.type !== 'clip' && first.type !== 'info') { box.appendChild(hero(first, c)); from = 1; }
    var rows = el('div', 'sk-rows'), chips = el('div', 'sk-chips'), many = first && first.type === 'clip' ? 20 : small ? 4 : 6;
    items.forEach(function (it, i) { if (i < from) return; if (it.type === 'bang') chips.appendChild(chip(it, i, c)); else if (rows.childNodes.length < many || i === c.sel) rows.appendChild(line(it, i, c)); });
    if (rows.firstChild) box.appendChild(rows); if (chips.firstChild) box.appendChild(chips);
    var foot = el('div', 'sk-foot'), also = el('div', 'sk-also'), key = c.r && { calc: 0, units: 1, money: 2, timer: 3, note: 4 }[c.r.kind];
    also.appendChild(el('span', null, 'Also understands')); SAMPLES[uk() ? 'uk' : 'en'].forEach(function (s, i) { if (i === key) return; var b = el('button', null, s); b.type = 'button'; b.tabIndex = -1; b.dataset.raw = ''; b.addEventListener('mousedown', function (e) { e.preventDefault(); }); b.addEventListener('click', function () { c.fill(s); }); also.appendChild(b); });
    if (c.clear) { var x = el('button', 'sk-clear', c.clear.label); x.type = 'button'; x.tabIndex = -1; x.addEventListener('mousedown', function (e) { e.preventDefault(); }); x.addEventListener('click', c.clear.run); foot.appendChild(x); }
    foot.insertBefore(also, foot.firstChild); box.appendChild(foot); host.appendChild(box);
  }

  function fan(host, c) {
    card(host, c, true); var f = el('div', 'sk-fan'), list = FAN[c.strip ? 'strip' : 'quick'], R = c.strip ? 146 : 138, last = list.length - 1;
    if (c.low) return; // no room for it under the bar
    f.innerHTML = '<svg class="sk-arc" viewBox="0 0 200 200" aria-hidden="true"><path d="M' + (170 - R) + ' 170A' + R + ' ' + R + ' 0 0 1 170 ' + (170 - R) + '"/></svg>';
    list.forEach(function (id, i) {
      var a = act(id), b = el('button', 'sk-petal'), g = (180 + 90 * i / last) * Math.PI / 180; b.type = 'button'; b.tabIndex = -1; b.title = a.name; b.setAttribute('aria-label', a.name); b.innerHTML = ICON[id]; b.dataset.act = id; if (id === 'pin' && c.pinned) b.classList.add('on'); if (id === 'back' && c.canBack === false) b.disabled = true;
      b.style.left = (170 + R * Math.cos(g) - 21).toFixed(1) + 'px'; b.style.top = (170 + R * Math.sin(g) - 21).toFixed(1) + 'px'; b.style.setProperty('--i', i); if (c.strip) b.dataset.spot = '21';
      b.addEventListener('mousedown', function (e) { e.preventDefault(); }); b.addEventListener('click', function () { fire(a, c); }); f.appendChild(b);
    });
    var x = el('button', 'sk-hub'); x.type = 'button'; x.tabIndex = -1; x.title = 'Close'; x.setAttribute('aria-label', x.title); x.innerHTML = ICON.x; if (c.strip) x.dataset.spot = '26'; x.addEventListener('mousedown', function (e) { e.preventDefault(); }); x.addEventListener('click', function () { c.act('close'); }); f.appendChild(x);
    host.appendChild(f);
  }

  // ───────────── the command line: what you asked before stays above, as in a terminal ─────────────
  var past = [];
  function remember(q, a) { if (!q || !a || (past.length && past[past.length - 1][0] === q)) return; past.push([q, a]); if (past.length > 3) past.shift(); }
  var KIND = { empty: 'ready', search: 'search', bang: 'search', url: 'address', calc: 'sum', units: 'units', money: 'money', timer: 'timer', note: 'note', clips: 'copied', friend: 'Raven' };
  function cmd(host, c) {
    var box = el('div', 'sk-con'), out = el('div', 'sk-out'), items = c.items, first = items[0]; if (c.strip) box.dataset.spot = '0';
    past.forEach(function (p) { var a = el('div', 'sk-past'), q = el('p', null, p[0]), r = el('p', 'sk-ans', p[1]); q.dataset.raw = r.dataset.raw = ''; a.appendChild(q); a.appendChild(r); out.appendChild(a); });
    var list = el('div', 'sk-list'), shown = items.slice(0, first && (first.type === 'clip' || first.type === 'act') ? 20 : 9), pr = document.querySelector('.sk-prompt');
    if (pr) pr.hidden = c.text.charAt(0) === ':'; // the colon you typed stands in its place
    shown.forEach(function (it, i) {
      var top = i === 0 && it.type !== 'recent' && it.type !== 'clip' && it.type !== 'act' && it.type !== 'info', r = live(el('div', 'sk-ln ' + it.type + (top ? ' top' : '')), i, c), t = el('b', null, it.type === 'recent' ? it.text : it.type === 'copy' ? (c.r.display || it.label) : it.label);
      own(t, it); r.appendChild(el('span', 'sk-n', top ? '→' : it.type === 'recent' ? '↺' : { Out: '↗', Web: '→', Go: '→', Clip: '·', Tab: '⇥' }[it.tag] || it.tag)); if (it.thumb) { var im = document.createElement('img'); im.alt = ''; im.src = it.thumb; r.appendChild(im); } r.appendChild(t);
      var sub = it.type === 'copy' ? (c.r.kind === 'money' ? it.sub : '') : it.sub; if (sub) r.appendChild(el('small', null, sub)); list.appendChild(r);
    });
    if (!items.length) { var tip = el('div', 'sk-ln tip'); tip.appendChild(el('span', 'sk-n', ':')); tip.appendChild(el('b', null, 'Type : for commands')); list.appendChild(tip); }
    out.appendChild(list); box.appendChild(out);
    if (c.strip) box.appendChild(el('div', 'sk-line')); // the bar itself comes down here (search-looks.css)
    var st = el('div', 'sk-status'), v = c.sel >= 0 && items[c.sel] ? verb(items[c.sel]) : first && first.type !== 'recent' ? verb(first) : '';
    st.appendChild(el('b', null, 'Command')); st.appendChild(el('span', null, c.text.charAt(0) === ':' ? 'commands' : KIND[(c.r || {}).kind] || 'ready')); var pg = el('span', 'sk-page', c.page || ''); pg.dataset.raw = ''; st.appendChild(pg);
    if (v) { var e = el('span', 'sk-do'); e.appendChild(document.createTextNode('Enter ')); e.appendChild(el('span', null, v)); st.appendChild(e); }
    box.appendChild(st); host.appendChild(box); out.scrollTop = c.strip ? out.scrollHeight : 0;
    var on = list.querySelector('.sel'); if (on) on.scrollIntoView({ block: 'nearest' });
  }

  function paint(look, host, c) { host.textContent = ''; host.classList.add('sk'); if (look === 'card') card(host, c); else if (look === 'fan') fan(host, c); else cmd(host, c); }
  window.SidearmSearchLooks = { paint: paint, commands: commands, fire: fire, remember: remember, acts: ACTS };
})();
