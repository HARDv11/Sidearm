/* 1.0, the Workshop: the start page itself. Takes the layout (home-layout.js) and the blocks (blocks.js), keeps their
   data from the shell, and builds the page. The editor (workshop.js, workshop.css) loads only when you press Edit, so
   an ordinary start page doesn't pay for it. */
(function () {
  'use strict';
  var L = window.SidearmLayout, B = window.SidearmBlocks, KEY = 'sidearm.home';
  var wv = window.chrome && window.chrome.webview;
  var home = document.getElementById('home'), root = document.documentElement;
  var data = { pins: null, notes: null, raven: null, drawings: null, now: null, timers: null, words: null, rates: null, mem: 0, manual: null, ownDrawings: false, allDrawings: false };
  var cells = {}, editing = false, drawn = '';
  function post(m) { if (wv) try { wv.postMessage(m); } catch (e) {} }

  var layout;
  try { layout = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} // the last one, so nothing jumps while the shell answers
  layout = L.clean(layout, B.all);

  // ───────────── the look of the page ─────────────
  function font(id) { var f = B.fonts.filter(function (x) { return x[0] === id; })[0]; return f && f[2]; }
  function applyLook(l) {
    var k = l.look, theme = B.themes[k.theme] || B.themes.alpha, body = document.body;
    var back = theme.backs.some(function (b) { return b[0] === k.back; }) ? k.back : theme.backs[0][0];
    body.dataset.back = back; home.dataset.frame = k.frame; home.dataset.gap = k.gap;
    var set = function (n, v) { if (v) home.style.setProperty(n, v); else home.style.removeProperty(n); };
    set('--r', k.round >= 0 ? k.round + 'px' : '');
    set('--font-label', font(k.head)); set('--font-text', font(k.text)); set('--font-read', font(k.text)); set('--font-digits', font(k.digits));
  }

  // ───────────── blocks ─────────────
  function settings(l, id) {
    var type = L.typeOf(id), own = l.blocks[id] || {};
    return { type: type, style: B.styleOf(type, l.look.theme, own.style), opt: B.optsOf(type, own), accent: own.accent || '' };
  }
  function cell(id) {
    if (cells[id]) return cells[id];
    var c = document.createElement('div'), box = document.createElement('section');
    c.className = 'cell'; c.dataset.id = id; c.appendChild(box);
    var def = B.all[L.typeOf(id)];
    return cells[id] = { id: id, el: c, box: box, def: def, block: def.make(box, { data: data, post: post, mini: false }), sig: '' };
  }
  function draw(c, l, force) {
    var s = settings(l, c.id), sig = s.style + JSON.stringify(s.opt);
    if (force || c.sig !== sig) { c.sig = sig; c.block.draw(s.style, s.opt); }
    c.el.dataset.style = s.style;
    if (force || c.accent !== s.accent + root.dataset.theme) { c.accent = s.accent + root.dataset.theme; B.tint(c.el, s.accent); }
    var show = editing || !c.def.shows || c.def.shows(data);
    if (c.el.hidden === show) { c.el.hidden = !show; return true; }
    return false;
  }
  function hideEmptyRows() {
    [].forEach.call(home.children, function (r) { if (r.classList.contains('hrow')) r.hidden = ![].some.call(r.children, function (c) { return !c.hidden; }); });
  }

  /** Puts a layout on the page. Blocks keep their elements, so a note being typed or a loaded icon survives a move. */
  function render(l, slide) {
    var before = slide && moves() ? places() : null;
    applyLook(l);
    var had = data.ownDrawings;
    data.ownDrawings = L.ids(l).indexOf('drawings') >= 0;
    var rows = JSON.stringify(l.rows.map(function (r) { return r.b; }));
    if (rows !== drawn) {
      drawn = rows;
      var old = [].slice.call(home.children);
      l.rows.forEach(function (r) {
        var row = document.createElement('div'); row.className = 'hrow' + (r.b[0].indexOf('air') === 0 ? ' air' : '');
        r.b.forEach(function (id) { row.appendChild(cell(id).el); });
        home.appendChild(row);
      });
      old.forEach(function (n) { n.remove(); });
    }
    l.rows.forEach(function (r, i) {
      var row = home.children[i];
      r.b.forEach(function (id, k) {
        var c = cell(id);
        c.el.style.flexGrow = r.b.length === 2 ? (k ? 100 - r.r : r.r) : 1;
        draw(c, l, c.def.type === 'notes' && had !== data.ownDrawings);
      });
      row.classList.toggle('fill', r.b[0].indexOf('air') === 0 && cell(r.b[0]).el.dataset.style === 'fill');
    });
    home.classList.toggle('has-fill', !!home.querySelector('.hrow.fill'));
    home.classList.toggle('lead', !(l.rows[0] && l.rows[0].b.length === 1 && l.rows[0].b[0] === 'emblem' && cell('emblem').el.dataset.style === 'hero'));
    home.classList.toggle('bare', !l.rows.length);
    hideEmptyRows();
    if (before) glide(before);
    beat();
  }
  function onPage() { return [].slice.call(home.querySelectorAll('.cell')); }
  function refresh(kind) { // new data: only the blocks that show it
    var l = shown || layout, moved = false;
    onPage().forEach(function (n) { var c = cells[n.dataset.id]; if (c && c.def.on.indexOf(kind) >= 0) moved = draw(c, l, true) || moved; });
    if (moved) hideEmptyRows();
    beat();
  }

  // ───────────── moving smoothly ─────────────
  function moves() { return (root.dataset.motion || 'full') === 'full'; }
  function spot(n) { var x = 0, y = 0; while (n && n !== home) { x += n.offsetLeft; y += n.offsetTop; n = n.offsetParent; } return { x: x, y: y }; } // where the layout puts it, whatever is still sliding
  function places() { var p = {}; onPage().forEach(function (n) { if (!n.hidden) p[n.dataset.id] = spot(n); }); return p; }
  function glide(before) {
    onPage().forEach(function (n) {
      var a = before[n.dataset.id];
      if (n.hidden || n.classList.contains('lifted')) return;
      if (!a) { n.animate([{ opacity: 0, transform: 'scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: 'cubic-bezier(.2,.8,.2,1)' }); return; }
      var b = spot(n), run = n.getAnimations().filter(function (x) { return x.id === 'glide'; })[0], dx = a.x - b.x, dy = a.y - b.y;
      if (!dx && !dy) return;
      if (run) { var m = new DOMMatrix(getComputedStyle(n).transform); dx += m.e; dy += m.f; run.cancel(); } // caught on its way: go on from there
      n.animate([{ transform: 'translate(' + dx + 'px,' + dy + 'px)' }, { transform: 'none' }], { id: 'glide', duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
  }

  // ───────────── time: one beat for all blocks, only as often as somebody needs it, none while the page is hidden ─────────────
  var beatTimer = 0;
  function beat() {
    clearTimeout(beatTimer); beatTimer = 0;
    if (document.hidden) return;
    var want = '';
    onPage().forEach(function (n) { var c = cells[n.dataset.id]; if (c && !n.hidden && c.block.wants) want = want === 'sec' ? want : c.block.wants; });
    if (!want) return;
    var now = Date.now(), step = want === 'sec' ? 1000 : 60000;
    beatTimer = setTimeout(function () { tick(); beat(); }, step - now % step + 15);
  }
  function tick() { onPage().forEach(function (n) { var c = cells[n.dataset.id]; if (c && !n.hidden && c.block.tick) c.block.tick(); }); }
  document.addEventListener('visibilitychange', function () { if (!document.hidden) tick(); beat(); });

  // ───────────── the layout: what is shown, what is kept ─────────────
  var shown = null, saveTimer = 0;
  function keep(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) {} }
  function commit(l) {
    layout = l; shown = null; render(l, true); keep(l);
    clearTimeout(saveTimer); saveTimer = setTimeout(flush, 350);
  }
  function flush() { if (!saveTimer) return; clearTimeout(saveTimer); saveTimer = 0; post({ t: 'home-layout-set', layout: layout }); }
  window.addEventListener('pagehide', flush);

  // ───────────── the shell ─────────────
  function set(kind, value) { data[kind] = value; refresh(kind); }
  if (wv) {
    wv.addEventListener('message', function (e) {
      var m = e.data;
      if (!m || typeof m !== 'object') return;
      if (m.t === 'pins') set('pins', (m.list || []).slice(0, 12));
      else if (m.t === 'notes') set('notes', m.text || '');
      else if (m.t === 'raven-home') set('raven', m.raven ? { on: m.raven.on, title: m.raven.title, total: m.raven.total, requests: m.raven.requests, list: m.raven.list || [] } : null);
      else if (m.t === 'drawings') set('drawings', { list: m.list || [], total: m.total || 0 });
      else if (m.t === 'home-now') set('now', m.now ? Object.assign({ at: Date.now() }, m.now) : null);
      else if (m.t === 'home-timers') set('timers', m.list || []);
      else if (m.t === 'home-words') set('words', { off: m.off || 0, lines: m.lines || [] });
      else if (m.t === 'home-rates') set('rates', m.rates);
      else if (m.t === 'home-mem') set('mem', m.mb || 0);
      else if (m.t === 'home-layout' && !saveTimer) { // the file, or another start page: the shell's copy wins
        var l = L.clean(m.layout, B.all);
        if (!L.same(l, layout)) { layout = l; keep(l); if (window.SidearmWorkshop && editing) window.SidearmWorkshop.outside(); if (!shown) render(l); }
      }
    });
    post({ t: 'home-get' });
  }

  // ───────────── the way into the editor ─────────────
  var pencil = document.getElementById('edit'), loading = false;
  function edit(first) {
    if (window.SidearmWorkshop) { window.SidearmWorkshop.open(first); return; }
    if (loading) return;
    loading = true;
    var css = document.createElement('link'), js = document.createElement('script'), left = 2, done = function () { if (!--left) window.SidearmWorkshop.open(first); };
    css.rel = 'stylesheet'; css.href = 'workshop.css'; css.onload = done; js.src = 'workshop.js'; js.onload = done;
    css.onerror = js.onerror = function () { loading = false; };
    document.head.appendChild(css); document.head.appendChild(js);
  }
  if (pencil) pencil.addEventListener('click', function () { edit(); });
  window.addEventListener('keydown', function (e) {
    if (editing || e.defaultPrevented || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.code !== 'KeyE') return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    e.preventDefault(); edit();
  });

  window.SidearmHome = {
    el: home, data: data, post: post, set: set, edit: edit, cells: cells, spot: spot, moves: moves, settings: settings, commit: commit,
    layout: function () { return layout; },
    /** Shows a layout without keeping it (a drag, a style under the pointer); null = back to the kept one. */
    show: function (l, slide) { shown = l; render(l || layout, slide !== false); },
    mode: function (on) { // the editor opens or closes: hidden blocks appear, or step aside again
      editing = on; if (!on) flush();
      home.classList.toggle('editing', on); shown = null;
      Object.keys(cells).forEach(function (id) { cells[id].sig = ''; }); render(layout, true);
    }
  };
  new MutationObserver(function () { render(shown || layout); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] }); // a block's own color is another one by day
  render(layout);
})();
