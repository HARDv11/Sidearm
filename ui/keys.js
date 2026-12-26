/* 1.0: the page of keys (keys.html). Everything it says comes from the field manual (manual.js), so there is nothing to
   keep up to date here but the moments. Three looks (screens.js): "list", the groups one under another; "board", a drawn
   keyboard and mouse whose lit keys do something; "moments", what helps in a game, with a guide, on a page of files… */
(function () {
  'use strict';
  var M = window.SidearmManual, U = M.uses(), T = window.SidearmI18n ? window.SidearmI18n.T : function (s) { return s; };
  var wv = window.chrome && window.chrome.webview ? window.chrome.webview : null, page = document.getElementById('page'), find = document.getElementById('find'), look = 'list';
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function raw(n) { n.setAttribute('data-raw', ''); return n; }
  function btn(cls, label, run) { var b = el('button', cls, label); b.type = 'button'; b.addEventListener('click', run); return b; }

  /** "Ctrl + Shift + T|+ button" as key caps; what isn't a key stays words. */
  function caps(text, most) {
    var w = raw(el('span', 'kc'));
    text.split('|').slice(0, most || 9).forEach(function (one, i) {
      if (i) w.appendChild(el('i', null, T('or')));
      var c = M.combo(one), isKey = c && (c.mods.length || !/^(Mouse|Wheel|Point)/.test(c.keys[0])) && !/^Hold|^Hover/.test(one), g = el('span', isKey ? 'kc-way' : 'kc-way words');
      var say = one === 'Delete' ? one : T(one); // the key, not the verb
      if (c && c.twice) { var cut = say.lastIndexOf(', '); g.className = 'kc-way'; if (cut > 0) g.appendChild(el('span', 'kc-tail', say.slice(0, cut + 1))); [0, 1].forEach(function () { g.appendChild(el('kbd', null, c.keys[0])); }); w.appendChild(g); return; }
      say.split(' + ').forEach(function (p, k) {
        if (k) g.appendChild(el('s', null, '+'));
        var tail = isKey && /^(.|Esc|Alt|Ctrl)(?:,? )([^\u2026].+)$/.exec(p); // "` twice": the cap, then the word
        g.appendChild(el('kbd', null, tail ? tail[1] : p)); if (tail) g.appendChild(el('span', 'kc-tail', tail[2]));
      });
      w.appendChild(g);
    });
    return w;
  }
  function row(keys, what, most) { var r = el('div', 'kp-row'); r.appendChild(caps(keys, most)); r.appendChild(el('span', 'kp-what', what)); return r; }
  function hit(q, group, r) { return (group + ' ' + T(group) + ' ' + r[0] + ' ' + T(r[0]) + ' ' + r[1] + ' ' + T(r[1])).toLowerCase().indexOf(q) >= 0; }
  function query() { return find.value.trim().toLowerCase(); }
  function none() { return el('p', 'kp-none', 'No command matches that.'); }

  // ───────────── the list ─────────────
  function mine() { // the three keys that are yours to change
    var b = el('div', 'kp-mine');
    [[M.mine.draw, 'Draw or holster'], [M.mine.quick, 'Quick bar'], [M.mine.ghost, 'Ghost mode']].forEach(function (k) {
      var c = btn('kp-own', null, function () { if (wv) wv.postMessage({ t: 'home-open', page: 'settings' }); }); c.title = 'Change it in the settings';
      c.appendChild(k[0] ? caps(k[0]) : el('span', 'kp-off', 'Off')); c.appendChild(el('span', 'kp-what', k[1])); b.appendChild(c);
    }); return b;
  }
  function groups(q) {
    var box = el('div', 'kp-groups'), any = 0;
    M.groups.forEach(function (g, i) {
      var rows = g[1].filter(function (r) { return !q || hit(q, g[0], r); }); if (!rows.length) return; any++;
      var s = el('section', 'kp-group'), h = el('h2', null, g[0]); s.id = 'g' + i; s.appendChild(h); rows.forEach(function (r) { s.appendChild(row(r[0], r[1])); }); box.appendChild(s);
    });
    if (!any) box.appendChild(none()); return box;
  }
  var watch = null;
  function list() {
    var q = query(), nav = el('nav', 'kp-nav'), body = el('div', 'kp-body'); nav.setAttribute('aria-label', 'Sections');
    if (!q) body.appendChild(mine()); body.appendChild(groups(q));
    if (!q) {
      M.groups.forEach(function (g, i) { var b = btn(null, g[0], function () { document.getElementById('g' + i).scrollIntoView({ block: 'start' }); // at once: a smooth scroll over the whole manual takes a second
      }); b.dataset.g = 'g' + i; nav.appendChild(b); });
      page.appendChild(nav);
    }
    page.appendChild(body); page.classList.toggle('found', !!q);
    if (watch) watch.disconnect(); if (q) return;
    watch = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; nav.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-current', b.dataset.g === e.target.id ? 'true' : 'false'); if (b.dataset.g === e.target.id && nav.scrollWidth > nav.clientWidth) nav.scrollLeft = b.offsetLeft - nav.clientWidth / 2 + b.offsetWidth / 2; }); }); }, { rootMargin: '-18% 0px -76% 0px' });
    page.querySelectorAll('.kp-group').forEach(function (s) { watch.observe(s); });
  }

  // ───────────── the keyboard ─────────────
  // [key, width]; a key without a width is one unit
  var ROWS = [
    [['Esc', 1.250], 'F1', 'F2', 'F3', 'F4', 'F5', 'F6', 'F7', 'F8', 'F9', 'F10', 'F11', 'F12', ['Delete', 1.750]],
    ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', ['Backspace', 2]],
    [['Tab', 1.500], 'Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P', '[', ']', ['\\', 1.500]],
    [['Caps', 1.750], 'A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L', ';', '\'', ['Enter', 2.250]],
    [['Shift', 2.250], 'Z', 'X', 'C', 'V', 'B', 'N', 'M', ',', '.', '/', ['Up', 1], ['Shift', 1.750]],
    [['Ctrl', 1.500], ['Win', 1.100], ['Alt', 1.300], ['Space', 5], ['Alt', 1.300], ['Home', 1.300], ['Play', 1], ['Left', 1], ['Down', 1], ['Right', 1]]
  ];
  var FACE = { Up: '\u2191', Down: '\u2193', Left: '\u2190', Right: '\u2192', Play: '\u23ef\ufe0e', Backspace: '\u232b', Delete: 'Del', Win: '\u229e' }, MOD = { Ctrl: 1, Alt: 1, Shift: 1, Win: 1 };
  var NAME = { Up: '\u2191', Down: '\u2193', Left: '\u2190', Right: '\u2192', Play: 'Play/Pause', MouseL: 'Left button', MouseR: 'Right button', MouseM: 'Middle button', Wheel: 'Wheel', Point: 'Pointer' };
  var CODE = { Backquote: '`', Minus: '-', Equal: '=', Backspace: 'Backspace', Tab: 'Tab', BracketLeft: '[', BracketRight: ']', Backslash: '\\', CapsLock: 'Caps', Semicolon: ';', Quote: '\'', Enter: 'Enter', NumpadEnter: 'Enter', Comma: ',', Period: '.', Slash: '/', Space: 'Space', Home: 'Home', Delete: 'Delete', Escape: 'Esc', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', MediaPlayPause: 'Play', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', AltLeft: 'Alt', AltRight: 'Alt', ShiftLeft: 'Shift', ShiftRight: 'Shift', MetaLeft: 'Win', MetaRight: 'Win' };
  var latched = ['Alt'], held = [], picked = '', over = '';
  function mods() { return held.length ? held : latched; }
  function same(a, b) { return a.length === b.length && a.every(function (x) { return b.indexOf(x) >= 0; }); }
  function has(way, k) { return way.keys.indexOf(k) >= 0 || way.keys[0] === 'Arrows' && /^(Up|Down|Left|Right)$/.test(k); }
  /** The lines a key (with what is held down) stands for. */
  function linesOf(k) {
    var m = mods();
    return U.filter(function (u) { return u.ways.some(function (w) {
      if (k) return has(w, k) && (!m.length || same(w.mods, m));
      return m.length && (m.every(function (x) { return w.mods.indexOf(x) >= 0; }) || m.length === 1 && w.keys[0] === m[0]);
    }); });
  }
  function part(k, u, face) {
    var b = btn('kk', null, function () { press(k); }); b.dataset.k = k; b.style.flexGrow = u; raw(b); b.appendChild(el('span', null, face)); return b;
  }
  function press(k) {
    over = '';
    if (MOD[k]) { var i = latched.indexOf(k); if (i >= 0) latched.splice(i, 1); else latched.push(k); picked = ''; } else picked = picked === k ? '' : k;
    light();
  }
  var MICE = '<svg viewBox="0 0 100 150"><path class="b" d="M50 6h-6C22 6 8 24 8 48v14h42z" data-k="MouseL"/><path class="b" d="M50 6h6c22 0 36 18 36 42v14H50z" data-k="MouseR"/><path class="b" d="M8 66h84v36c0 25-18 42-42 42S8 127 8 102z" data-k="Point"/><rect class="b" x="41" y="18" width="18" height="36" rx="9" data-k="MouseM"/><g class="b" data-k="Wheel"><path class="room" d="M41 29v-2a9 9 0 0 1 18 0v2zM41 43v2a9 9 0 0 0 18 0v-2z"/><path d="M44.500 26l5.500-5.500 5.500 5.500zM44.500 46l5.500 5.500 5.500-5.500z"/></g></svg>';
  function board() {
    var box = el('div', 'kb'), keys = el('div', 'kb-keys'), mouse = el('div', 'kb-mouse'), out = el('section', 'kb-out'); out.setAttribute('aria-live', 'polite');
    ROWS.forEach(function (r) { var line = el('div', 'kb-line'); r.forEach(function (k) { var u = 1; if (Array.isArray(k)) { u = k[1]; k = k[0]; } line.appendChild(part(k, u, FACE[k] || (k === 'Space' ? T('Space') : k))); }); keys.appendChild(line); });
    mouse.innerHTML = MICE;
    mouse.querySelectorAll('[data-k]').forEach(function (n) { n.setAttribute('role', 'button'); n.setAttribute('tabindex', '0'); n.setAttribute('aria-label', T(NAME[n.dataset.k])); n.addEventListener('click', function () { press(n.dataset.k); }); n.addEventListener('keydown', function (e) { if (e.key === 'Enter') press(n.dataset.k); }); });
    box.appendChild(keys); box.appendChild(mouse); page.appendChild(box); page.appendChild(out);
    // the pointer over a key shows what it is for; away from the keys, the picked one is back
    box.addEventListener('pointerover', function (e) { if (e.pointerType !== 'mouse') return; var n = e.target.closest('[data-k]'), k = n && !MOD[n.dataset.k] ? n.dataset.k : ''; if (k !== over) { over = k; tell(); } });
    box.addEventListener('pointerleave', function () { if (over) { over = ''; tell(); } });
    light();
  }
  function light() {
    var q = query(), m = mods(), found = q ? U.filter(function (u) { return hit(q, u.group, [u.keys, u.what]); }) : null;
    page.querySelectorAll('.kb [data-k]').forEach(function (n) {
      var k = n.dataset.k, on, down = !!MOD[k] && m.indexOf(k) >= 0;
      if (found) { on = found.some(function (u) { return u.ways.some(function (w) { return has(w, k) || w.mods.indexOf(k) >= 0; }); }); down = false; } else on = !!MOD[k] ? U.some(function (u) { return u.ways.some(function (w) { return w.mods.indexOf(k) >= 0 || w.keys[0] === k; }); }) : linesOf(k).length > 0;
      n.classList.toggle('on', on); n.classList.toggle('down', down); n.classList.toggle('pick', !found && k === picked);
      n.setAttribute('aria-pressed', down || k === picked ? 'true' : 'false');
    });
    tell();
  }
  function tell() {
    var out = page.querySelector('.kb-out'); if (!out) return; out.textContent = '';
    var q = query(), k = over && linesOf(over).length ? over : picked, L = q ? U.filter(function (u) { return hit(q, u.group, [u.keys, u.what]); }) : linesOf(k), m = mods();
    if (!q) { var h = el('h2'), c = raw(el('span', 'kc')), way = el('span', 'kc-way'); m.concat(k || []).forEach(function (x, i) { if (i) way.appendChild(el('s', null, '+')); way.appendChild(el('kbd', null, NAME[x] ? T(NAME[x]) : x === 'Space' ? T('Space') : x)); }); c.appendChild(way); if (m.length || k) h.appendChild(c); else h.textContent = 'Press a key'; out.appendChild(h); }
    if (q && !L.length) { out.appendChild(none()); return; }
    if (!L.length) { out.appendChild(el('p', 'kp-none', k ? 'Nothing yet. Alt, Ctrl and Shift can be held down with it' : 'The lit ones do something. Hold Alt, Ctrl or Shift, or click them, to see what goes with them')); return; }
    var was = ''; L.sort(function (a, b) { return a.at - b.at; }).forEach(function (u) {
      if (u.group !== was) { was = u.group; out.appendChild(el('h3', null, u.group)); }
      // only the ways this key is in: "F6" out of "Ctrl + L|F6|Alt + D|/"
      var ways = u.keys.split('|'); if (!q) { var mine = ways.filter(function (w) { var c = M.combo(w); return c && (k ? has(c, k) && (!m.length || same(c.mods, m)) : m.every(function (x) { return c.mods.indexOf(x) >= 0; }) || c.keys[0] === m[0]); }); if (mine.length) ways = mine; }
      out.appendChild(row(ways.join('|'), u.what));
    });
  }

  // ───────────── the moments ─────────────
  var HOW = [
    ['game', 'In a game', '<path d="M7 8h10a5 5 0 0 1 4.900 6l-.6 3a2.500 2.500 0 0 1-4.500 1L15 15.500H9L7.200 18a2.500 2.500 0 0 1-4.500-1l-.6-3A5 5 0 0 1 7 8z"/><path d="M8 10.500v3M6.500 12h3M15.500 11h.01M17.500 13h.01"/>', [[M.mine.draw, 'Draw Sidearm, and put it away again'], [M.mine.quick, 'Ask without leaving the game: a sum, a price, a timer'], [M.mine.ghost, 'See the game through a map or a guide'], ['Alt + Shift + P', 'The page in a small window over the game'], ['Alt + M', 'Sound of this tab on or off']]],
    ['read', 'Reading a guide', '<path d="M12 6.500C10 5 7 4.500 3.500 5v13.500c3.500-.5 6.500 0 8.500 1.500 2-1.500 5-2 8.500-1.500V5C17 4.500 14 5 12 6.500zM12 6.500V20"/>', [['Alt + R', 'Only the article, without the rest'], ['Ctrl + F', 'Find a word on the page'], ['Hold Alt over a word', 'What it means, and in Ukrainian'], ['Alt + T', 'The whole page in your language'], ['Alt + F', 'Away with what covers the text']]],
    ['take', 'Taking things from a site', '<path d="M12 4v10M8 10.500l4 4 4-4M5 16v3.500h14V16"/>', [['Alt + S', 'A screenshot: a part, what you see, the whole page'], ['Alt + drag over a page', 'A box: download everything in it'], ['Hover an image, Ctrl Ctrl', 'The picture on the whole window, as big as there is'], ['Ctrl + Shift + C', 'Copy without the styles, or a clean link'], ['Alt + V', 'The last ten things you copied']]],
    ['tabs', 'Going through links', '<path d="M10 14a4 4 0 0 0 6 .5l3-3a4 4 0 0 0-5.700-5.700L12 7.200M14 10a4 4 0 0 0-6-.5l-3 3a4 4 0 0 0 5.700 5.700l1.300-1.400"/>', [['Alt + click a link', 'Look at it over this page'], ['Alt + Enter', 'Keep it: it becomes this tab'], ['Esc', 'Or close it and read on'], ['Ctrl + click a link', 'Save it for later in a tab behind'], ['Ctrl + Shift + T', 'Bring back the tab you closed']]],
    ['video', 'Video and music', '<path d="M4 6h16v12H4zM10.500 9.500v5l4-2.500z"/>', [['Alt + P', 'The video in a small window that stays on top'], ['Play/Pause', 'Your keyboard\'s own media keys work'], ['Swipe the island down', 'The mini-player over the game'], ['Ctrl + Tab', 'Go on reading: a tab you can hear never sleeps']]],
    ['help', 'Something went wrong', '<path d="M12 4l9 15.500H3zM12 10v4.500M12 17h.01"/>', [['Esc', 'Closes what is on top, then puts Sidearm away'], ['F5', 'Load the page again'], ['Alt + F', 'Away with walls, blur and a locked scroll'], ['Ctrl + 0', 'The usual size again'], ['Ctrl + Z', 'One step back, in the Workshop and in a drawing']]]
  ];
  function moments() {
    if (query()) { page.appendChild(groups(query())); page.classList.add('found'); return; }
    var box = el('div', 'km');
    HOW.forEach(function (h, i) {
      var c = el('article', 'km-card'), head = el('header'), pic = el('span', 'km-pic'); c.dataset.of = h[0]; c.style.setProperty('--i', i);
      pic.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true">' + h[2] + '</svg>'; head.appendChild(pic); head.appendChild(el('h2', null, h[1])); c.appendChild(head);
      h[3].forEach(function (r) { if (r[0]) c.appendChild(row(r[0], r[1])); }); box.appendChild(c);
    });
    page.appendChild(box);
  }

  function draw() { page.textContent = ''; page.classList.remove('found'); over = ''; ({ list: list, board: board, moments: moments }[look] || list)(); }

  // ───────────── search and the real keyboard ─────────────
  find.addEventListener('input', function () { if (look === 'board') light(); else { draw(); scrollTo(0, 0); } });
  addEventListener('keydown', function (e) {
    if (e.target === find) { if (e.key === 'Escape' && find.value) { e.stopPropagation(); e.preventDefault(); find.value = ''; if (look === 'board') light(); else draw(); } return; }
    if (look !== 'board') { if (e.key === '/') { e.preventDefault(); find.focus(); } return; }
    var k = /^Key[A-Z]$/.test(e.code) ? e.code.slice(3) : /^Digit\d$/.test(e.code) ? e.code.slice(5) : /^F\d+$/.test(e.code) ? e.code : CODE[e.code]; if (!k || e.repeat || document.querySelector('.scr-box')) return;
    if (MOD[k]) { if (held.indexOf(k) < 0) held.push(k); picked = ''; if (k === 'Alt') e.preventDefault(); } else if (!((k === 'Enter' || k === 'Space' || k === 'Tab') && !held.length)) { picked = k; if (!held.length) latched = []; } else return;
    if (find.value) return; light();
  }, true);
  addEventListener('keyup', function (e) { var k = CODE[e.code], i = held.indexOf(k); if (i >= 0) { held.splice(i, 1); if (!held.length) latched = [k]; light(); } });
  addEventListener('blur', function () { if (held.length) { held = []; light(); } });

  if (window.SidearmScreens) { document.querySelector('.kp-top').appendChild(SidearmScreens.button()); SidearmScreens.on(function (l) { look = l; draw(); }); } else draw();
})();
