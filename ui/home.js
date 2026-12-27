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
  /* What the blocks see: the data, and in the editor a sample (blocks.js) for every kind there is nothing of yours of yet.
     Writing always goes to the data, and blocks can't be clicked in the editor, so a sample never gets into your things. */
  var samples = null;
  function missing(kind) { return editing && !!samples && kind in samples && B.none(kind, data) && (kind !== 'drawings' || data.ownDrawings); } // under the notes there are no sample drawings
  var seen = new Proxy(data, { get: function (d, kind) { return !missing(kind) ? d[kind] : kind === 'raven' ? Object.assign({}, samples.raven, { title: d.raven && d.raven.title }) : samples[kind]; } });
  function post(m) { if (wv) try { wv.postMessage(m); } catch (e) {} }

  var layout;
  try { layout = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {} // the last one, so nothing jumps while the shell answers
  layout = L.clean(layout, B.all);

  // ───────────── the look of the page ─────────────
  function font(id) { var f = B.fonts.filter(function (x) { return x[0] === id; })[0]; return f && f[2]; }
  function applyLook(l) {
    var k = l.look, theme = B.themes[k.theme] || B.themes.alpha, body = document.body;
    if (window.SidearmLook) window.SidearmLook.wear(k.theme);
    var back = theme.backs.concat(B.live).some(function (b) { return b[0] === k.back; }) ? k.back : theme.backs[0][0];
    body.dataset.back = back; live = B.live.some(function (b) { return b[0] === back; }) ? back : ''; body.classList.toggle('scan', theme.air === 'scan' && k.fx); home.dataset.frame = k.frame; home.dataset.gap = k.gap;
    var set = function (n, v) { if (v) home.style.setProperty(n, v); else home.style.removeProperty(n); };
    set('--r', k.round >= 0 ? k.round + 'px' : '');
    set('--font-label', font(k.head)); set('--font-text', font(k.text)); set('--font-read', font(k.text)); set('--font-digits', font(k.digits));
  }

  // a live backdrop (live.js) is fetched only for a page that wears one
  var live = '', fetching = false;
  function wearLive() {
    if (window.SidearmLive) { window.SidearmLive.wear(live); return; }
    if (!live || fetching) return;
    fetching = true;
    var js = document.createElement('script'); js.src = 'live.js'; js.onload = function () { window.SidearmLive.wear(live); }; js.onerror = function () { fetching = false; };
    document.head.appendChild(js);
  }

  // ───────────── blocks ─────────────
  function settings(l, id) {
    var type = L.typeOf(id), own = l.blocks[id] || {};
    return { type: type, style: B.styleOf(type, l.look.theme, own.style), opt: B.optsOf(type, own, l.look.theme), accent: own.accent || '' };
  }
  function cell(id) {
    if (cells[id]) return cells[id];
    var c = document.createElement('div'), box = document.createElement('section');
    c.className = 'cell'; c.dataset.id = id; c.appendChild(box);
    var def = B.all[L.typeOf(id)];
    return cells[id] = { id: id, el: c, box: box, def: def, block: def.make(box, { data: seen, post: post, mini: false }), sig: '' };
  }
  function draw(c, l, force) {
    var s = settings(l, c.id), sig = s.style + JSON.stringify(s.opt);
    if (force || c.sig !== sig) { c.sig = sig; c.block.draw(s.style, s.opt); }
    c.el.dataset.style = s.style;
    if (force || c.accent !== s.accent + root.dataset.theme) { c.accent = s.accent + root.dataset.theme; B.tint(c.el, s.accent); }
    var waits = (c.def.from ? c.def.from(s.style, s.opt) : [c.def.type]).filter(missing)[0];
    if (waits) c.el.dataset.sample = waits; else delete c.el.dataset.sample;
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
    wearLive();
    beat();
    if (theme !== (l.look.theme + l.look.fx)) { theme = l.look.theme + l.look.fx; still(); gust(); }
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

  // ───────────── a gust of wind: what the theme lets drift over its backdrop ─────────────
  /* Never forever: a few leaves cross the page when it opens, comes back, or you return to it after a while, then they are
     gone and nothing runs. None with calm or no motion, none while the page is hidden. */
  var theme = '', air = null, lastGust = 0, LEAVES = ['#b4551a', '#d08a2a', '#8f3a14', '#c79a2c', '#6f7a2c'];
  function still() { if (air) air.remove(); air = null; }
  function gust() {
    var l = shown || layout, t = B.themes[l.look.theme];
    if (!t || !t.fx || !l.look.fx || !moves() || document.hidden || air) return;
    lastGust = Date.now(); air = document.createElement('div'); air.className = 'fx'; air.setAttribute('aria-hidden', 'true');
    var w = innerWidth, h = innerHeight, left = 0, own = air;
    if (t.air === 'scan') { // one bright line goes down the glass once
      var line = document.createElement('i'); line.className = 'scanline'; air.appendChild(line); document.body.appendChild(air);
      line.animate([{ transform: 'translateY(-160px)' }, { transform: 'translateY(' + (h + 20) + 'px)' }], { duration: 1500 + h, easing: 'linear', fill: 'both' }).onfinish = function () { if (air === own) still(); };
      return;
    }
    for (var i = 0; i < Math.min(12, 6 + Math.round(w / 260)); i++) {
      var n = document.createElement('i'), s = 13 + Math.random() * 13, x = Math.random() * w * 1.15 - w * .3, dx = w * (.12 + Math.random() * .3), spin = Math.random() < .5 ? -1 : 1, keys = [];
      n.innerHTML = '<svg viewBox="0 0 24 24"><path d="M3 21C4 11 9 4 21 3C21 14 15 20 6 18.500z" fill="currentColor"/><path d="M3 21C8 15 12 11 18 6M9.500 14.200L9 9.500M13 10.800L17.500 11.500" fill="none" stroke="#3a2414" stroke-opacity=".45"/></svg>';
      n.style.cssText = 'width:' + s.toFixed(0) + 'px;height:' + s.toFixed(0) + 'px;color:' + LEAVES[i % LEAVES.length];
      for (var k = 0; k <= 6; k++) keys.push({ transform: 'translate(' + (x + dx * k / 6 + (k % 2 ? 26 : -26)).toFixed(0) + 'px,' + (-40 + (h + 80) * k / 6).toFixed(0) + 'px) rotate(' + spin * (k * 62 + (k % 2 ? 30 : 0)) + 'deg) rotateX(' + (k % 2 ? 50 : 0) + 'deg)', easing: 'ease-in-out' });
      air.appendChild(n); left++;
      n.animate(keys, { duration: 6500 + Math.random() * 5000 + h * 2, delay: Math.random() * 2600, fill: 'both' }).onfinish = function () { if (!--left && air === own) still(); };
    }
    document.body.appendChild(air);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) still(); else gust(); });
  window.addEventListener('pointermove', function () { if (Date.now() - lastGust > 90000) gust(); }, { passive: true });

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
  function keep(l) { try { localStorage.setItem(KEY, JSON.stringify(l)); } catch (e) {} if (window.SidearmLook) window.SidearmLook.saveSkin(l.look.theme); }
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
    var css = document.createElement('link'), pics = document.createElement('link'), js = document.createElement('script'), left = 2, done = function () { if (!--left) window.SidearmWorkshop.open(first); };
    pics.rel = 'stylesheet'; pics.href = 'screens.css'; document.head.appendChild(pics); css.rel = 'stylesheet'; css.href = 'workshop.css'; css.onload = done; js.src = 'workshop.js'; js.onload = done;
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
    el: home, data: data, seen: seen, post: post, set: set, edit: edit, cells: cells, spot: spot, moves: moves, settings: settings, commit: commit,
    layout: function () { return layout; },
    /** Shows a layout without keeping it (a drag, a style under the pointer); null = back to the kept one. */
    show: function (l, slide) { shown = l; render(l || layout, slide !== false); },
    mode: function (on) { // the editor opens or closes: hidden blocks appear, or step aside again
      if (on && document.activeElement && home.contains(document.activeElement)) document.activeElement.blur(); // a note being typed is saved first
      editing = on; samples = on ? B.samples() : null; if (!on) flush();
      home.classList.toggle('editing', on); shown = null;
      Object.keys(cells).forEach(function (id) { cells[id].sig = ''; if (!on) delete cells[id].el.dataset.sample; }); render(layout, true);
    }
  };
  new MutationObserver(function () { render(shown || layout); }).observe(root, { attributes: true, attributeFilter: ['data-theme'] }); // a block's own color is another one by day
  render(layout);
})();
