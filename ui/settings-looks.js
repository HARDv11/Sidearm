/* 1.0, the Workshop: the looks of the settings page. "list" is the page as it always was. The others show one section at a
   time and put something of their own above it: a bag with cells, a dial, a lock with three drums, a console. The rows and
   their controls are always the page's own (settings.html, settings.js), only dressed differently, so a new setting works in
   every look by itself. */
(function () {
  'use strict';
  var main = document.querySelector('.s-main'), root = document.documentElement, secs = [].slice.call(main.querySelectorAll(':scope > section'));
  var T = window.SidearmI18n ? window.SidearmI18n.T : function (s) { return s; };
  var stage = document.createElement('div'), look = 'list', at = Math.max(0, secs.findIndex(function (s) { return '#' + s.id === location.hash; })), draw = null, S = {};
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) { n.textContent = text; n.dataset.raw = ''; } return n; }
  var P = {
    general: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 4.5v5M11 14.5v5M7 14.5v5', raven: '', quick: 'M3.5 7.5h17v9h-17zM7 10.5l2 1.5-2 1.5M11.5 13.5h4',
    look: 'M12 3.5a8.5 8.5 0 1 0 0 17c2 0 2-1.5 1.3-2.5-.8-1.2 0-2.5 1.5-2.5H17a3.5 3.5 0 0 0 3.5-3.5c0-5-4-8.5-8.5-8.5zM7.5 12h.01M9.5 8h.01M14.5 8h.01', search: 'M10.5 4.5a6 6 0 1 0 0 12a6 6 0 1 0 0-12zM15 15l5 5',
    pages: 'M12 3.5l7.5 2.5v5.5c0 4.5-3.2 7.5-7.5 9-4.3-1.5-7.5-4.5-7.5-9V6zM9 12l2.2 2.2L15.5 10', lookup: 'M4.5 5h6a2 2 0 0 1 1.5 1v13a2 2 0 0 0-1.5-1h-6zM19.5 5h-6A2 2 0 0 0 12 6v13a2 2 0 0 1 1.5-1h6z',
    links: 'M10 14a4 4 0 0 0 5.7 0l3-3A4 4 0 0 0 13 5.3l-1.3 1.3M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1.3-1.3', translate: 'M4 6h9M8.5 4v2M11 6c-.8 3.8-3.2 6.6-6.5 8.2M6.5 9c1 2.3 2.8 4 5 5M12.5 20l4-9.5 4 9.5M14 17h5',
    gestures: 'M4 17c2-8 5-11 7-8s-2 7 1 7 4-6 8-9M16.5 6.5L20 7l-.5 3.5', shots: 'M4 8h3.5L9 5.5h6L16.5 8H20v11H4zM12 10.2a3.2 3.2 0 1 0 0 6.4a3.2 3.2 0 1 0 0-6.4z', feel: 'M5 14v-3M9 17V7M13 20V4M17 16V8M21 13.5v-3',
    music: 'M9 18V6l10-2v12M6.5 15.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5zM16.5 13.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z', player: 'M3.5 5.500h17v11h-17zM10 8.500v5l4.500-2.500zM7 20h10', ai: 'M12 3.5l1.9 5.6 5.6 1.9-5.6 1.9L12 18.5l-1.9-5.6L4.5 11l5.6-1.9zM19 16.5v4M17 18.5h4', wiki: 'M3.5 6l4 12L12 7.5 16.5 18l4-12M2 6h4M18 6h4',
    sites: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17zM3.5 12h17M12 3.5c3 3 3 14 0 17M12 3.5c-3 3-3 14 0 17', speed: 'M4 17a8.5 8.5 0 1 1 16 0M12 15l4-5.5', advanced: 'M14.5 6.5a4 4 0 0 1 5-1l-2.7 2.7 1.5 1.5L21 7a4 4 0 0 1-5.5 5L8 19.5 4.5 16 12 8.5a4 4 0 0 1 2.5-2z'
  };
  var WING = 'M19.9767 50.9765C30.1062 51.7595 43.0724 46.3271 48.0343 26.689C37.8531 23.9082 12.6427 12.0489 0.270828 0C-0.0203096 2.40424 -0.0492685 4.48545 0.0552561 6.22643C0.315037 10.5534 3.00547 14.1405 6.54663 16.6405C11.2753 19.9788 18.945 24.757 28.4015 28.3571C11.6717 24.1886 9.99749 23.6146 2.27084 18.9995C2.27084 19.4432 2.28943 19.88 2.32342 20.3077C2.76514 25.8675 7.18006 30.0705 12.4631 31.8582C17.657 33.6158 23.5875 34.8544 27.6436 35.4756C19.7708 37.4995 10.8353 34.644 6.83533 34.144C6.93729 34.6847 7.061 35.1997 7.20135 35.6891C8.67099 40.8134 14.173 43.1603 19.5037 43.1984C22.7664 43.2218 26.217 42.8508 30.2707 41.4996C23.7708 46.9994 17.7305 46.3334 13.2708 45.9994C13.8242 49.0819 16.8543 50.7352 19.9767 50.9765Z'; // Raven's own, as on the strip
  function icon(id) { var s = el('span', 'sl-i'); s.innerHTML = id === 'raven' ? '<svg viewBox="0 0 49 52" class="full" aria-hidden="true"><path d="' + WING + '"/></svg>' : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + P[id] + '"/></svg>'; return s; }
  function nameOf(s) { return s.querySelector('h2').textContent; }

  // ───────────── a section's rows, whatever control they have ─────────────
  function parts(sec) {
    var out = [];
    [].forEach.call(sec.children, function (n) { if (n.classList.contains('s-raven-more')) { if (getComputedStyle(n).display !== 'none' || S.raven) out = out.concat([].slice.call(n.children)); } else if (n.tagName !== 'H2') out.push(n); });
    return out.filter(function (n) { return !n.hidden && !n.classList.contains('s-upd') && !n.classList.contains('s-preview') && !(n.classList.contains('s-note') || n.classList.contains('s-msg') || n.classList.contains('s-blockhead')); });
  }
  function title(n, sec) { // a table or a list is named by the heading above it
    var b = /\bs-(mine|gest|rec|table)\b/.test(n.className) ? null : n.querySelector('b'), h = n;
    while (!b && (h = h.previousElementSibling)) if (h.classList.contains('s-blockhead')) b = h.querySelector('b');
    b = b || sec.querySelector('h2'); return (b.firstChild ? b.firstChild.nodeValue || b.textContent : '').trim();
  }
  /** What a row can be set to: { list: [names], at, put(i) }, or null when it has to be done with the control itself. */
  function choices(row) {
    if (!row.classList.contains('s-row')) return null;
    var sw = row.querySelector('.sw'), seg = row.querySelector('.s-seg[data-choice]'), sel = row.querySelector('select'), r = row.querySelector('input[type=range]');
    if (sw) return { list: [T('On'), T('Off')], at: sw.classList.contains('on') ? 0 : 1, put: function (i) { if (sw.classList.contains('on') !== (i === 0)) sw.click(); } };
    if (seg) { var b = [].slice.call(seg.querySelectorAll('button')); return { list: b.map(function (x) { return x.textContent; }), at: b.findIndex(function (x) { return x.classList.contains('on'); }), put: function (i) { if (!b[i].classList.contains('on')) b[i].click(); } }; }
    if (sel) return { list: [].map.call(sel.options, function (o) { return o.textContent; }), at: sel.selectedIndex, put: function (i) { if (sel.selectedIndex === i) return; sel.selectedIndex = i; sel.dispatchEvent(new Event('change', { bubbles: true })); } };
    if (r) {
      var lo = +r.min, step = +r.step || 1, n = Math.round((+r.max - lo) / step), list = []; if (n > 40) { step *= 5; n = Math.floor(n / 5); }
      for (var i = 0; i <= n; i++) list.push(lo + i * step + (r.dataset.range === 'joystickSpeed' ? '' : '%'));
      return { list: list, at: Math.round((+r.value - lo) / step), put: function (i) { var v = String(lo + i * step); if (r.value === v) return; r.value = v; r.dispatchEvent(new Event('input', { bubbles: true })); r.dispatchEvent(new Event('change', { bubbles: true })); } };
    }
    return null;
  }
  /** The section in one word, for its cell or the middle of the dial: its first setting. */
  function gist(sec) {
    var row = parts(sec)[0], c, k; if (!row) return '';
    if (sec.id === 'sites') return String(sec.querySelectorAll('tbody tr').length);
    if (sec.id === 'look') return '';
    if ((k = row.querySelector('.s-key'))) return k.textContent;
    c = choices(row); return c && c.at >= 0 ? c.list[c.at] : '';
  }

  // ───────────── one section at a time ─────────────
  function show(i, still) {
    at = (i + secs.length) % secs.length;
    secs.forEach(function (s, k) { s.classList.toggle('sl-on', k === at); });
    if (!still) { try { history.replaceState(null, '', '#' + secs[at].id); } catch (e) {} if (draw && draw.sticky && scrollY > stage.offsetTop) scrollTo(0, stage.offsetTop - document.querySelector('.s-top').offsetHeight); }
    if (draw && draw.at) draw.at();
  }
  function keys(e) { var d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d) { e.preventDefault(); show(at + d); } }

  var LOOKS = {
    list: function () { return null; },

    inventory: function () {
      var g = el('div', 'sl-bag'), cells = secs.map(function (s, i) {
        var b = el('button', 'sl-cell'); b.type = 'button'; b.appendChild(icon(s.id)); b.appendChild(el('span', 'sl-n', '')); b.appendChild(el('span', 'sl-v', '')); b.addEventListener('click', function () { show(i); }); g.appendChild(b); return b;
      });
      stage.appendChild(g);
      g.addEventListener('keydown', function (e) {
        var cols = getComputedStyle(g).gridTemplateColumns.split(' ').length, d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -cols, ArrowDown: cols }[e.key]; if (!d || at + d < 0 || at + d >= secs.length) return;
        e.preventDefault(); show(at + d); cells[at].focus();
      });
      return {
        at: function () { cells.forEach(function (c, i) { c.setAttribute('aria-pressed', i === at ? 'true' : 'false'); }); },
        fresh: function () { secs.forEach(function (s, i) { cells[i].querySelector('.sl-n').textContent = nameOf(s); var v = gist(s); cells[i].querySelector('.sl-v').textContent = v === T('On') ? '●' : v === T('Off') ? '○' : v; cells[i].title = nameOf(s) + (v ? ': ' + v : ''); }); }
      };
    },

    ring: function () {
      var step = 360 / secs.length, turn = -at * step, w = el('div', 'sl-ring'), disc = el('div', 'sl-disc'), mid = el('div', 'sl-mid'), nm = el('b', 'sl-name', ''), v = el('span', 'sl-gist', ''), drag = null, spun = 0;
      w.tabIndex = 0; w.setAttribute('role', 'slider'); w.setAttribute('aria-label', T('Sections')); w.setAttribute('aria-valuemin', 1); w.setAttribute('aria-valuemax', secs.length);
      var ticks = ''; for (var i = 0; i < 120; i++) ticks += '<path d="M200 ' + (i % 10 ? 6 : 3) + 'V' + (i % 10 ? 11 : 13) + '" transform="rotate(' + i * 3 + ' 200 200)"/>';
      disc.innerHTML = '<svg viewBox="0 0 400 400" aria-hidden="true"><circle class="rim" cx="200" cy="200" r="198"/><g class="tick">' + ticks + '</g><circle class="well" cx="200" cy="200" r="122"/></svg>';
      var spots = secs.map(function (s, i) { var b = el('button', 'sl-spot'); b.type = 'button'; b.tabIndex = -1; b.style.setProperty('--a', i * step + 'deg'); b.appendChild(icon(s.id)); disc.appendChild(b); return b; });
      mid.appendChild(nm); mid.appendChild(v); w.appendChild(disc); w.appendChild(el('i', 'sl-hand')); w.appendChild(mid); stage.appendChild(w);
      function set(a, live) { turn = a; w.classList.toggle('live', !!live); disc.style.setProperty('--turn', a + 'deg'); }
      function angle(e) { var r = disc.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; }
      function near() { return ((Math.round(-turn / step) % secs.length) + secs.length) % secs.length; }
      w.addEventListener('pointerdown', function (e) { if (e.button) return; drag = { a: angle(e), t: turn, x: e.clientX, y: e.clientY, on: e.target.closest('.sl-spot'), far: false }; w.setPointerCapture(e.pointerId); });
      w.addEventListener('pointermove', function (e) {
        if (!drag) return; if (!drag.far && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 5) return; drag.far = true;
        var a = angle(e), d = a - drag.a; if (d > 180) d -= 360; if (d < -180) d += 360; drag.a = a; set(turn + d, true); if (near() !== at) show(near());
      });
      function up(e) { var d = drag; drag = null; if (!d) return; if (!d.far && d.on && e.type === 'pointerup') show(spots.indexOf(d.on)); else show(near()); }
      w.addEventListener('pointerup', up); w.addEventListener('pointercancel', up);
      w.addEventListener('wheel', function (e) { e.preventDefault(); spun += e.deltaY || e.deltaX; if (Math.abs(spun) < 40) return; show(at + (spun > 0 ? 1 : -1)); spun = 0; }, { passive: false });
      w.addEventListener('keydown', keys);
      return {
        sticky: true,
        at: function () {
          var to = -at * step; if (!drag) { to += Math.round((turn - to) / 360) * 360; set(to); } // the short way round
          spots.forEach(function (b, i) { b.classList.toggle('on', i === at); b.title = nameOf(secs[i]); });
          nm.textContent = nameOf(secs[at]); v.textContent = gist(secs[at]); w.setAttribute('aria-valuenow', at + 1); w.setAttribute('aria-valuetext', nm.textContent);
        },
        fresh: function () { this.at(); }
      };
    },

    lock: function () {
      var w = el('div', 'sl-lock'), body = el('div', 'sl-body'), rows = [], cur = 0, ch = null, spring = 0;
      w.innerHTML = '<svg class="sl-bow" viewBox="0 0 160 92" aria-hidden="true"><path class="s" d="M26 92V62a54 50 0 0 1 108 0v30"/><path class="g" d="M20 92V62a60 56 0 0 1 60-56"/></svg>';
      function drum(label, picked) {
        var d = el('div', 'sl-drum'), list = [], now = 0; d.tabIndex = 0; d.setAttribute('role', 'listbox'); d.setAttribute('aria-label', T(label)); body.appendChild(d);
        var H = 36, still = 0;
        function mark() { [].forEach.call(d.querySelectorAll('.sl-o'), function (o, i) { o.setAttribute('aria-selected', i === now ? 'true' : 'false'); }); }
        function go(i, quick) { i = Math.max(0, Math.min(list.length - 1, i)); d.scrollTo({ top: i * H, behavior: quick || root.dataset.motion !== 'full' ? 'auto' : 'smooth' }); }
        function settle() { clearTimeout(still); var i = Math.max(0, Math.min(list.length - 1, Math.round(d.scrollTop / H))); if (i === now || !list.length) return; now = i; mark(); picked(i); }
        d.addEventListener('scrollend', settle); d.addEventListener('scroll', function () { clearTimeout(still); still = setTimeout(settle, 160); });
        d.addEventListener('wheel', function (e) { e.preventDefault(); if (Date.now() - (d.last || 0) < 70) return; d.last = Date.now(); go(Math.round(d.scrollTop / H) + (e.deltaY > 0 ? 1 : -1)); }, { passive: false });
        d.addEventListener('keydown', function (e) { var k = { ArrowUp: now - 1, ArrowDown: now + 1, PageUp: now - 4, PageDown: now + 4, Home: 0, End: list.length - 1 }[e.key]; if (k == null) return; e.preventDefault(); go(k); });
        d.addEventListener('click', function (e) { var o = e.target.closest('.sl-o'); if (o) go(+o.dataset.i); });
        // with a mouse there's no finger to throw the drum: it is pulled
        d.addEventListener('pointerdown', function (e) { if (e.pointerType !== 'mouse' || e.button) return; d.pull = { y: e.clientY, t: d.scrollTop, far: false }; });
        d.addEventListener('pointermove', function (e) { var p = d.pull; if (!p) return; if (!e.buttons) { d.pull = null; d.classList.remove('pull'); return; } if (!p.far && Math.abs(e.clientY - p.y) < 5) return; if (!p.far) { p.far = true; d.setPointerCapture(e.pointerId); d.classList.add('pull'); } d.scrollTop = p.t - (e.clientY - p.y); });
        d.addEventListener('pointerup', function () { var p = d.pull; d.pull = null; if (p && p.far) { d.classList.remove('pull'); go(Math.round(d.scrollTop / H)); } });
        return {
          fill: function (names, i, none) {
            var same = names.length === list.length && names.every(function (x, k) { return x === list[k]; }); d.classList.toggle('none', !names.length);
            if (!same || !d.firstChild) { list = names; d.textContent = ''; (names.length ? names : [none || '']).forEach(function (x, k) { var o = el('div', 'sl-o'), s = el('span', '', x); o.dataset.i = k; o.setAttribute('role', 'option'); o.appendChild(s); d.appendChild(o); }); now = i; mark(); d.scrollTop = i * H; }
            else if (i !== now) { now = i; mark(); go(i, true); }
          }
        };
      }
      var a = drum('Section', function (i) { cur = 0; show(i); }), b = drum('Setting', function (i) { cur = i; line(); }), c = drum('Value', function (i) { if (ch) { ch.put(i); click(); } });
      function click() { w.classList.remove('open'); void w.offsetWidth; w.classList.add('open'); clearTimeout(spring); spring = setTimeout(function () { w.classList.remove('open'); }, 260); }
      function line() { // the setting under the sight, and what it can be
        rows = parts(secs[at]); cur = Math.min(cur, rows.length - 1); ch = rows[cur] ? choices(rows[cur]) : null;
        main.querySelectorAll('.sl-cur').forEach(function (n) { if (n !== rows[cur]) n.classList.remove('sl-cur'); }); if (rows[cur]) rows[cur].classList.add('sl-cur');
        c.fill(ch ? ch.list : [], ch ? Math.max(0, ch.at) : 0, T('Below ↓'));
      }
      function all() { a.fill(secs.map(nameOf), at); rows = parts(secs[at]); b.fill(rows.map(function (n) { return title(n, secs[at]); }), Math.min(cur, Math.max(0, rows.length - 1))); line(); }
      body.appendChild(el('i', 'sl-sight')); w.appendChild(body); stage.appendChild(w);
      return { at: all, fresh: all };
    },

    console: function () {
      var lcd = el('div', 'sl-lcd'), top = el('div', 'sl-lt'), no = el('span', 'sl-ch', ''), nm = el('b', '', ''), v = el('span', 'sl-gist', ''), say = el('p', '', ''), bank = el('div', 'sl-bank'), knobs = [];
      top.appendChild(no); top.appendChild(nm); top.appendChild(v); lcd.appendChild(top); lcd.appendChild(say); lcd.setAttribute('aria-live', 'polite');
      var keysOf = secs.map(function (s, i) { var b = el('button', 'sl-key'); b.type = 'button'; b.appendChild(icon(s.id)); b.addEventListener('click', function () { show(i); }); bank.appendChild(b); return b; });
      bank.addEventListener('keydown', function (e) { keys(e); if (e.defaultPrevented) keysOf[at].focus(); });
      stage.appendChild(lcd); stage.appendChild(bank);
      function told(row) { // what the pointer or the focus is on, on the small screen
        var sec = secs[at], n = row && sec.querySelector('.s-note'), b = row && row.querySelector('b'), d = row && row.querySelector('small');
        nm.textContent = b ? title(row, sec) : nameOf(sec); say.textContent = d ? d.textContent : b ? '' : (n || sec.querySelector('.s-note') || { textContent: T('Point at a control: what it does is written here.') }).textContent;
        var c = row && choices(row); v.textContent = c && c.at >= 0 ? c.list[c.at] : '';
      }
      function over(e) { var r = e.target.closest && e.target.closest('.s-row, .s-block, .s-look'); if (r && r !== over.r && main.contains(r)) { over.r = r; told(r); } }
      main.addEventListener('pointerover', over); main.addEventListener('focusin', over); main.addEventListener('input', again); main.addEventListener('change', again);
      function again() { if (over.r) told(over.r); }
      // the knobs stand in front of the page's own sliders and move them
      document.querySelectorAll('.s-main .s-range').forEach(function (box) {
        var r = box.querySelector('input'), k = el('span', 'sl-knob'), lo = +r.min, hi = +r.max, st = +r.step || 1, C = 2 * Math.PI * 30, d = null; r.classList.add('sl-under');
        k.innerHTML = '<svg viewBox="0 0 76 76" aria-hidden="true"><circle class="t" cx="38" cy="38" r="30" stroke-dasharray="' + C * .75 + ' ' + C + '" transform="rotate(135 38 38)"/><circle class="v" cx="38" cy="38" r="30" transform="rotate(135 38 38)"/><g class="n"><circle class="c" cx="38" cy="38" r="22"/><path d="M38 20v9"/></g></svg>';
        function paint() { var f = (r.value - lo) / (hi - lo); k.querySelector('.v').style.strokeDasharray = C * .75 * f + ' ' + C; k.querySelector('.n').style.transform = 'rotate(' + (-135 + 270 * f) + 'deg)'; }
        function put(x, end) { x = Math.max(lo, Math.min(hi, lo + Math.round((x - lo) / st) * st)); if (String(x) !== r.value) { r.value = x; r.dispatchEvent(new Event('input', { bubbles: true })); } if (end) r.dispatchEvent(new Event('change', { bubbles: true })); }
        k.addEventListener('pointerdown', function (e) { if (e.button) return; e.preventDefault(); r.focus({ preventScroll: true }); d = { x: e.clientX, y: e.clientY, v: +r.value }; k.setPointerCapture(e.pointerId); });
        k.addEventListener('pointermove', function (e) { if (d) put(d.v + (d.y - e.clientY + e.clientX - d.x) / 160 * (hi - lo)); });
        ['pointerup', 'pointercancel'].forEach(function (t) { k.addEventListener(t, function () { if (d) { d = null; put(+r.value, true); } }); });
        k.addEventListener('wheel', function (e) { e.preventDefault(); put(+r.value + (e.deltaY < 0 ? st : -st), true); }, { passive: false });
        r.addEventListener('input', paint); r.before(k); paint(); knobs.push({ r: r, k: k, paint: paint });
      });
      main.querySelectorAll('.s-row').forEach(function (r) { var s = r.querySelector('.s-seg'), b = r.querySelector('.s-btns'); r.classList.toggle('sl-info', r.children.length < 2); r.classList.toggle('sl-wide', r.children.length < 2 || !!(r.querySelector('.s-text') || r.querySelector('small.s-status') || b && b.children.length > 1 || s && [].reduce.call(s.children, function (n, x) { return n + x.textContent.length + 3; }, 0) > 21)); });
      return {
        at: function () { over.r = null; no.textContent = 'CH ' + (at < 9 ? '0' : '') + (at + 1); told(null); keysOf.forEach(function (b, i) { b.setAttribute('aria-pressed', i === at ? 'true' : 'false'); b.title = nameOf(secs[i]); b.setAttribute('aria-label', b.title); }); },
        fresh: function () { knobs.forEach(function (k) { k.paint(); }); if (over.r) told(over.r); else this.at(); },
        gone: function () { main.removeEventListener('pointerover', over); main.removeEventListener('focusin', over); main.removeEventListener('input', again); main.removeEventListener('change', again); knobs.forEach(function (k) { k.k.remove(); k.r.classList.remove('sl-under'); k.r.removeEventListener('input', k.paint); }); main.querySelectorAll('.sl-wide').forEach(function (n) { n.classList.remove('sl-wide', 'sl-info'); }); }
      };
    }
  };

  function wear(l) {
    if (draw && draw.gone) draw.gone();
    main.querySelectorAll('.sl-cur').forEach(function (n) { n.classList.remove('sl-cur'); });
    stage.textContent = ''; look = LOOKS[l] ? l : 'list'; stage.className = 'sl-stage is-' + look; draw = LOOKS[look]();
    if (draw) { if (!stage.parentNode) main.before(stage); show(at, true); if (draw.fresh) draw.fresh(); height(); top0(); }
    else stage.remove();
  }
  // a link to a section scrolls to it by itself; here the section is always right under the dial, the bag or the lock
  function top0() { requestAnimationFrame(function () { scrollTo(0, 0); }); }
  function height() { root.style.setProperty('--s-top', document.querySelector('.s-top').offsetHeight + 'px'); }
  addEventListener('load', function () { if (draw) { height(); top0(); } }); addEventListener('resize', height);
  addEventListener('hashchange', function () { var i = secs.findIndex(function (s) { return '#' + s.id === location.hash; }); if (i >= 0 && draw) { show(i, true); top0(); } });
  window.SidearmSettingsLooks = { fresh: function (s) { S = s || S; if (draw && draw.fresh) draw.fresh(); } };
  document.querySelector('.s-top').appendChild(window.SidearmScreens.button());
  window.SidearmScreens.on(wear);
})();
