/* Sidearm UI strip: the command bar, tabs and readouts. Talks to the C# shell through chrome.webview. */
(function () {
  'use strict';
  var Q = window.SidearmQuery;
  var bridge = window.chrome && window.chrome.webview ? window.chrome.webview : null;
  var TABS_ONLY = /[?&]view=tabs/.test(location.search); // the bottom tab strip, a second copy of this page
  if (TABS_ONLY) document.body.classList.add('tabs-only');
  function send(m) { if (bridge) bridge.postMessage(m); }
  function $(id) { return document.getElementById(id); }

  var el = {
    root: $('root'), chrome: $('chrome'), strip: $('strip'), ticker: $('ticker'), tagline: $('tagline'),
    mem: $('mem'), pin: $('pin'), holster: $('holsterBtn'), back: $('back'), fwd: $('fwd'), reload: $('reload'),
    bar: $('bar'), input: $('q'), badge: $('badge'), idle: $('idle'), inline: $('inline'), newtab: $('newtab'),
    tabs: $('tabs'), progress: $('progress'), palette: $('palette'), zoom: $('zoom'), brand: $('brand'),
    gear: $('gear'), shield: $('shield'), panel: $('panel'), sound: $('sound'), timers: $('timers')
  };

  var state = {
    cfg: { bangs: {}, searchUrl: 'https://www.google.com/search?q={q}' },
    tabs: [], canBack: false, canForward: false, canReopen: false, zoom: 100, page: { web: false }, panel: false,
    glance: null, browserName: 'Zen', aiName: 'Claude', ghost: false, ghostKey: 'Alt+G',
    pinned: false, hotkey: 'Alt+`', tagline: '',
    focusValue: '', open: false, items: [], sel: 0, moved: false, clips: [], friends: [], friendSel: 0
  };

  // ───────────── recent searches (this PC only) ─────────────

  var RECENT_KEY = 'sidearm.recent.v1';
  function loadRecents() {
    try { var r = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]'); return Array.isArray(r) ? r : []; }
    catch (e) { return []; }
  }
  function saveRecents(list) { try { localStorage.setItem(RECENT_KEY, JSON.stringify(list.slice(0, 20))); } catch (e) {} }
  function addRecent(text) {
    text = text.trim();
    if (!text) return;
    var list = loadRecents().filter(function (r) { return r.toLowerCase() !== text.toLowerCase(); });
    list.unshift(text);
    saveRecents(list);
  }

  // ───────────── helpers ─────────────

  function activeTab() {
    for (var i = 0; i < state.tabs.length; i++) if (state.tabs[i].active) return state.tabs[i];
    return null;
  }
  function engineName() {
    var m = /^https?:\/\/(?:www\.)?([^\/]+)/i.exec(state.cfg.searchUrl || '');
    var h = m ? m[1] : 'the web';
    if (/google\./.test(h)) return 'Google';
    if (/duckduckgo/.test(h)) return 'DuckDuckGo';
    if (/bing\./.test(h)) return 'Bing';
    return h;
  }
  function hostOf(url) {
    var m = /^[a-z]+:\/\/([^\/?#]+)/i.exec(url || '');
    return m ? m[1].replace(/^www\./, '') : '';
  }
  function node(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function kbd(text) { return node('kbd', null, text); }
  function TT(s) { return window.SidearmI18n ? window.SidearmI18n.T(s) : s; } // for words in places the translator skips
  function setText(n, v) { if (n && n._v !== v) { n._v = v; n.textContent = v; } }

  // ───────────── layout: tell the shell how tall the strip is ─────────────

  var lastLayout = '';
  // Heights go to the shell in device pixels, so DPI and the uiScale setting are already counted.
  function reportLayout() {
    var dpr = window.devicePixelRatio || 1;
    if (TABS_ONLY) {
      var th = state.tabs.length ? Math.ceil(el.tabs.getBoundingClientRect().height * dpr) : 0;
      if (String(th) !== lastLayout) { lastLayout = String(th); send({ type: 'layout', chrome: th, full: th }); }
      return;
    }
    var css = el.chrome.getBoundingClientRect().height;
    el.palette.style.top = css + 'px';
    var spots = state.open && !el.palette.hidden && el.palette.classList.contains('sk') ? placeLook(css, dpr) : null;
    el.panel.style.top = css + 'px';
    if (state.room) {
      // never taller than the window: past that, the list scrolls instead of being cut off
      var max = Math.max(140, Math.floor(state.room / dpr) - Math.ceil(css) - 2);
      el.panel.style.maxHeight = max + 'px';
      el.palette.style.maxHeight = Math.min(420, max) + 'px';
    }
    var chrome = Math.ceil(css * dpr);
    var full = chrome;
    if (state.open && !el.palette.hidden) {
      var r = el.palette.getBoundingClientRect();
      full = Math.max(chrome, Math.ceil(r.bottom * dpr));
    }
    var cut = null;
    if (spots) { cut = { x: 0, w: 0, r: 0, spots: spots }; full = spots.reduce(function (h, s) { return Math.max(h, s.y + s.h); }, chrome); }
    // 1.0: the island's panel hangs under its pill the same way the shield panel does
    var ip = document.getElementById('islandPanel');
    if (ip && !ip.hidden && !state.panel) {
      // its box without transforms: the opening animation starts it scaled down, and the room must fit the end
      var bottom = ip.offsetTop + ip.offsetHeight;
      full = Math.max(full, Math.ceil((bottom + 4) * dpr));
      if (!state.open) cut = { x: Math.floor(ip.offsetLeft * dpr), w: Math.ceil(ip.offsetWidth * dpr), r: Math.round(18 * dpr) };
      var sp = window.SidearmIsland && window.SidearmIsland.spots();
      if (cut && sp) cut.spots = sp.map(function (s) {
        // the panel's own box never reaches past the panel, not even by part of a pixel
        if (s.exact) { var x0 = Math.ceil(s.x * dpr), y0 = Math.floor(s.y * dpr); return { x: x0, y: y0, w: Math.floor((s.x + s.w) * dpr) - x0, h: Math.floor((s.y + s.h) * dpr) - y0, r: Math.round(s.r * dpr) }; }
        return { x: Math.floor(s.x * dpr), y: Math.floor(s.y * dpr), w: Math.ceil(s.w * dpr), h: Math.ceil(s.h * dpr), r: Math.round(s.r * dpr) }; });
    }
    if (state.panel && !el.panel.hidden) {
      var pr = el.panel.getBoundingClientRect();
      full = Math.max(full, Math.ceil(pr.bottom * dpr));
      // only the panel needs the extra height: the shell clips the strip to it, so the page stays visible beside it
      if (!state.open) cut = { x: Math.floor(pr.left * dpr), w: Math.ceil(pr.width * dpr), r: Math.round(10 * dpr) };
    }
    var key = chrome + ':' + full + ':' + (cut ? JSON.stringify(cut) : '');
    if (key === lastLayout) return;
    lastLayout = key;
    send({ type: 'layout', chrome: chrome, full: full, cut: cut });
  }
  var layoutQueued = false;
  function queueLayout() {
    if (layoutQueued) return;
    layoutQueued = true;
    // the bottom strip starts hidden (zero height), where animation frames don't run: use a timer there
    if (TABS_ONLY) setTimeout(function () { layoutQueued = false; reportLayout(); }, 30);
    else requestAnimationFrame(function () { layoutQueued = false; reportLayout(); });
  }
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(queueLayout);
    ro.observe(el.chrome);
    ro.observe(el.palette);
    ro.observe(el.panel);
  }
  window.addEventListener('resize', queueLayout);

  // ───────────── ticker: tagline, or a toast ─────────────

  var toastTimer = 0;
  function showToast(text, action, look) {
    // with the island on, the strip's messages pop out of it instead of running along the ticker
    if (window.SidearmIsland && window.SidearmIsland.note(text, action, look)) return;
    clearTimeout(toastTimer);
    el.ticker.textContent = '';
    var t = node('span', 'toast', text);
    el.ticker.appendChild(t);
    if (action && action.label) {
      var b = node('button', 'toast-action', action.label);
      b.addEventListener('mousedown', function (e) { e.stopPropagation(); });
      b.addEventListener('click', function () { send({ type: 'cmd', name: action.cmd }); restoreTicker(); });
      el.ticker.appendChild(b);
    }
    el.ticker.classList.add('has-toast');
    toastTimer = setTimeout(restoreTicker, action ? 6000 : 3500);
  }
  function restoreTicker() {
    clearTimeout(toastTimer);
    el.ticker.classList.remove('has-toast');
    el.ticker.textContent = '';
    if (state.glance) { renderGlance(); return; }
    if (state.ghost) { renderGhost(); return; }
    el.tagline.textContent = state.tagline;
    el.ticker.appendChild(el.tagline);
  }

  function renderGhost() {
    el.ticker.textContent = '';
    el.ticker.appendChild(node('span', 'glabel ghostlbl', 'Ghost'));
    var g = node('span', 'gtitle', 'Clicks pass through \u00b7 ' + state.ghostKey.split('+').join(' + ') + ' for solid');
    g.title = 'Ghost mode: see-through and click-through. ' + state.ghostKey + ' or ' + state.hotkey + ' makes Sidearm solid again.';
    el.ticker.appendChild(g);
  }

  // While a Glance is open, the ticker becomes its control bar
  function renderGlance() {
    var g = state.glance;
    el.ticker.textContent = '';
    el.ticker.classList.add('glancing');
    el.strip.classList.add('glancing');
    el.ticker.appendChild(node('span', 'glabel', 'Glance'));
    el.ticker.appendChild(node('span', 'gtitle' + (g.loading ? '' : ' raw'), g.loading ? 'Loading\u2026' : (g.title || g.url)));
    [['promote', 'Open', 'Make it this tab (Alt+Enter)'], ['newtab', 'Tab', 'Open in a new tab (Alt+Shift+Enter)'],
     ['zen', state.browserName.length > 8 ? 'Browser' : state.browserName, 'Open in ' + state.browserName + ' (Ctrl+Enter)'], ['close', '\u00D7', 'Close (Esc or click outside)']].forEach(function (b) {
      var btn = node('button', 'gbtn' + (b[0] === 'close' ? ' gx' : ''), b[1]);
      btn.title = b[2];
      btn.addEventListener('mousedown', function (e) { e.stopPropagation(); });
      btn.addEventListener('click', function () { send({ type: 'glance', op: b[0] }); });
      el.ticker.appendChild(btn);
    });
  }

  // ───────────── tabs ─────────────

  function audioIcon(t) {
    var b = node('button', 'aud' + (t.muted ? ' muted' : ''));
    b.title = t.muted ? 'Muted. Click to unmute (Alt + M)' : 'Playing sound. Click to mute (Alt + M)';
    b.innerHTML = '<svg><use href="#' + (t.muted ? 'i-muted' : 'i-sound') + '"/></svg>';
    b.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    b.addEventListener('click', function (e) { e.stopPropagation(); send({ type: 'mute', id: t.id }); });
    return b;
  }

  // The shell sends the tab list many times a second on busy pages (blocked ads, sound, titles).
  // Tabs are kept and patched, never rebuilt: rebuilding re-created every favicon and icon, and the
  // strip flickered, most visibly when pinned over a game.
  var tabNodes = {}, plusNode = null, lastTabsKey = '';

  function makeTab(id) {
    var tab = node('div', 'tab');
    tab.draggable = true;
    tab.dataset.id = id;
    tab._icon = tab.appendChild(node('span', 'fav'));
    tab._ttl = tab.appendChild(node('span', 'ttl'));
    tab._aud = null;
    tab._num = tab.appendChild(node('span', 'num'));
    var x = tab.appendChild(node('button', 'x'));
    x.title = 'Close (Ctrl + W)';
    x.innerHTML = '<svg><use href="#i-x"/></svg>';
    x.addEventListener('click', function (e) { e.stopPropagation(); send({ type: 'tab', op: 'close', id: id }); });
    tab.addEventListener('mousedown', function (e) { if (e.button === 1) e.preventDefault(); });
    tab.addEventListener('click', function () { send({ type: 'tab', op: 'activate', id: id }); });
    tab.addEventListener('auxclick', function (e) { if (e.button === 1) send({ type: 'tab', op: 'close', id: id }); });
    tab.addEventListener('dragstart', function (e) { e.dataTransfer.setData('text/sidearm-tab', String(id)); e.dataTransfer.effectAllowed = 'move'; });
    tab.addEventListener('dragover', function (e) { e.preventDefault(); tab.classList.add('drop'); });
    tab.addEventListener('dragleave', function () { tab.classList.remove('drop'); });
    tab.addEventListener('drop', function (e) {
      e.preventDefault(); tab.classList.remove('drop');
      var from = parseInt(e.dataTransfer.getData('text/sidearm-tab'), 10);
      if (!isNaN(from) && from !== id) send({ type: 'tab', op: 'move', id: from, to: tab._index });
    });
    return tab;
  }

  function setIcon(tab, t) {
    var want = t.loading ? 'spin' : (t.favicon ? 'img:' + t.favicon : 'dot');
    if (tab._iconKey === want || (tab._iconKey === 'dot!' + t.favicon && want === 'img:' + t.favicon)) return; // a favicon that failed stays a dot
    tab._iconKey = want;
    var icon = tab._icon;
    icon.textContent = '';
    if (t.loading) icon.appendChild(node('span', 'spin'));
    else if (t.favicon) {
      var img = document.createElement('img');
      img.alt = '';
      img.onerror = function () { tab._iconKey = 'dot!' + t.favicon; icon.textContent = ''; icon.appendChild(node('span', 'dot')); };
      img.src = t.favicon;
      icon.appendChild(img);
    } else icon.appendChild(node('span', 'dot'));
  }

  function renderTabs() {
    var key = JSON.stringify(state.tabs);
    if (key === lastTabsKey) return; // nothing about the tabs changed
    lastTabsKey = key;
    var multi = state.tabs.length > 1 || TABS_ONLY;
    el.root.classList.toggle('multi', multi);
    var keep = {};
    state.tabs.forEach(function (t, index) {
      var tab = tabNodes[t.id] || (tabNodes[t.id] = makeTab(t.id));
      keep[t.id] = true;
      tab._index = index;
      var cls = 'tab' + (t.active ? ' active' : '') + (t.asleep && !t.active ? ' asleep' : '') + (t.loading ? ' loading' : '');
      if (tab.className.replace(/\s*drop/, '') !== cls) tab.className = cls;
      var tip = (t.title || 'New tab') + (t.url ? '\n' + t.url : '') + (t.asleep && !t.active ? '\n(asleep)' : '');
      if (tab.title !== tip) tab.title = tip;
      setIcon(tab, t);
      var ttl = t.title || 'New tab';
      if (tab._ttlText !== ttl) { tab._ttlText = ttl; tab._ttl.textContent = ttl; }
      var aud = t.audible ? (t.muted ? 'm' : 's') : '';
      if (tab._audKey !== aud) {
        tab._audKey = aud;
        if (tab._aud) { tab._aud.remove(); tab._aud = null; }
        if (aud) tab._aud = tab.insertBefore(audioIcon(t), tab._num);
      }
      var num = index < 9 ? String(index + 1) : '';
      if (tab._num.textContent !== num) tab._num.textContent = num;
      if (el.tabs.children[index] !== tab) el.tabs.insertBefore(tab, el.tabs.children[index] || null);
    });
    Object.keys(tabNodes).forEach(function (id) {
      if (!keep[id]) { tabNodes[id].remove(); delete tabNodes[id]; }
    });
    // the + sits right after the last tab, where other browsers keep it (with one tab there's no tab row,
    // so the + in the bar row does the job)
    {
      if (!plusNode) {
        plusNode = node('button', 'tab-new');
        plusNode.title = 'New tab (Ctrl + T)';
        plusNode.innerHTML = '<svg><use href="#i-plus"/></svg>';
        plusNode.addEventListener('click', function () { send({ type: 'tab', op: 'new' }); });
      }
      if (el.tabs.lastChild !== plusNode) el.tabs.appendChild(plusNode);
    }
    queueLayout();
  }

  var wheelAt = 0;
  el.tabs.addEventListener('wheel', function (e) {
    e.preventDefault();
    var now = Date.now();
    if (now - wheelAt < 120) return;
    wheelAt = now;
    send({ type: 'tab', op: 'cycle', dir: e.deltaY > 0 || e.deltaX > 0 ? 1 : -1 });
  }, { passive: false });

  function renderActive() {
    var t = activeTab();
    var title = t ? (t.title || '') : '';
    var url = t ? (t.url || '') : '';
    setText(el.idle.querySelector('.t'), url ? title : '');
    setText(el.idle.querySelector('.h'), url ? hostOf(url) : '');
    el.idle.classList.toggle('empty', !url);
    el.back.disabled = !state.canBack;
    el.fwd.disabled = !state.canForward;
    var loading = !!(t && t.loading);
    el.progress.classList.toggle('on', loading);
    var op = loading ? 'stop' : 'reload';
    if (el.reload.dataset.op !== op) { // touch the icon only when it changes: re-creating it every update made it flicker
      el.reload.innerHTML = loading ? '<svg><use href="#i-stop"/></svg>' : '<svg><use href="#i-reload"/></svg>';
      el.reload.title = loading ? 'Stop' : 'Reload (F5)';
      el.reload.dataset.op = op;
    }
    if (document.activeElement !== el.input && el.input.value !== shown(url)) el.input.value = shown(url);
    el.sound.hidden = !(t && t.audible);
    var snd = t && t.audible ? (t.muted ? 'muted' : 'sound') : '';
    if (snd && el.sound.dataset.k !== snd) {
      el.sound.dataset.k = snd;
      el.sound.classList.toggle('muted', !!t.muted);
      el.sound.innerHTML = '<svg><use href="#' + (t.muted ? 'i-muted' : 'i-sound') + '"/></svg>';
      el.sound.title = t.muted ? 'This page is muted. Click to unmute (Alt + M)' : 'Playing sound. Click to mute (Alt + M)';
    }
    var z = Math.round(state.zoom || 100);
    el.zoom.hidden = !url || z === 100;
    el.zoom.textContent = z + '%';
    el.zoom.title = 'Page zoom ' + z + '%. Click to reset to 100% (remembered for this site)';
  }

  // ───────────── the bar ─────────────

  function setPlaceholder() {
    var keys = Object.keys(state.cfg.bangs || {}).slice(0, 8).join(' · ');
    el.input.placeholder = state.site ? 'type your search' : 'Search ' + engineName() + (keys ? ', or ' + keys + ' …' : '');
  }

  // ───────────── what the bar shows for a page (0.8.1) ─────────────
  // A search results page shows what you searched for, as text, so changing two words is just that.
  // Other addresses are shown decoded (Cyrillic stays Cyrillic instead of %D0%B1…).
  var SEARCH_PAGES = [
    { host: /(^|\.)google\.[a-z.]+$/, path: /^\/search/, param: 'q' },
    { host: /(^|\.)youtube\.com$/, path: /^\/results/, param: 'search_query' },
    { host: /(^|\.)bing\.com$/, path: /^\/(images\/|videos\/)?search/, param: 'q' },
    { host: /(^|\.)duckduckgo\.com$/, path: /^\/$/, param: 'q' },
    { host: /(^|\.)wikipedia\.org$/, path: /^\/w\/index\.php/, param: 'search' }
  ];
  function searchOf(url) {
    try {
      var u = new URL(url);
      for (var i = 0; i < SEARCH_PAGES.length; i++) {
        var sp = SEARCH_PAGES[i];
        if (!sp.host.test(u.hostname) || !sp.path.test(u.pathname)) continue;
        var q = u.searchParams.get(sp.param);
        if (q && q.trim()) return { query: q, url: url, param: sp.param };
      }
    } catch (e) {}
    return null;
  }
  function sharesWord(a, b) {
    var w = (b || '').toLowerCase().split(/\s+/).filter(Boolean);
    return (a || '').toLowerCase().split(/\s+/).some(function (x) { return x && w.indexOf(x) >= 0; });
  }
  function shown(url) {
    if (!url) return '';
    var s = searchOf(url);
    if (s) return s.query;
    try { return decodeURI(url); } catch (e) { return url; }
  }

  // 1.0: Tab search. A site picked with Tab stands as a chip before the text, and all you type is the search there
  function ask(text) { return state.site ? Q.onSite(text, state.site) : Q.resolve(text, state.cfg); }
  function pickSite(site, query) {
    state.siteFrom = el.input.value; state.site = site; state.friendSel = 0; setPlaceholder();
    el.input.value = query || ''; el.input.focus(); update(true);
  }
  function dropSite() {
    el.badge.hidden = el.inline.hidden = true; // update() shows them again if they belong to what's in the bar
    if (state.site) { state.site = null; setPlaceholder(); }
  }
  /** The sites Tab would take now: while a plain word or address is being typed. */
  function tabSites(text, r) {
    return state.site || (text === state.focusValue && text) || (r.kind !== 'search' && r.kind !== 'url') ? [] : Q.siteMatches(text, state.cfg);
  }

  function focusBar(selectAll) {
    dropSite();
    var t = activeTab();
    var url = t && t.url ? t.url : '';
    state.search = searchOf(url);
    state.pageUrl = url;
    el.input.value = shown(url);
    state.focusValue = el.input.value;
    el.input.focus();
    if (selectAll) el.input.select();
    update(false);
    // nothing pops open by itself: type, or press Down for recent searches
    if (lookNow() === 'cmd') openPalette(); else closePalette(); // the command line is where you type, so it comes at once
  }

  function update(open) {
    var text = el.input.value;
    var r = ask(text), tab = tabSites(text, r)[0];
    // badge for bangs, inline answer for sums
    el.badge.classList.toggle('site', !!state.site);
    el.inline.classList.remove('tabhint');
    if (state.site) { setText(el.badge, state.site.name); el.badge.title = 'Backspace: search everywhere again'; el.badge.hidden = false; }
    else if (r.kind === 'bang') { el.badge.textContent = r.key; el.badge.title = r.name; el.badge.hidden = false; }
    else el.badge.hidden = true;
    if (r.kind === 'calc' || r.kind === 'units' || r.kind === 'money') { el.inline.textContent = '= ' + (r.display || r.copy); el.inline.hidden = false; }
    else if (r.kind === 'timer' && !r.cancel) { el.inline.textContent = '\u23F1 ' + r.display; el.inline.hidden = false; }
    else if (tab && !Q.bareBang(text, state.cfg.bangs)) { el.inline.textContent = ''; el.inline.appendChild(kbd('Tab')); el.inline.appendChild(document.createTextNode(' ' + tab.name)); el.inline.classList.add('tabhint'); el.inline.hidden = false; }
    else el.inline.hidden = true;
    buildItems(text, r);
    if (open) openPalette(); else if (state.open) renderPalette();
  }

  function buildItems(text, r) {
    var items = [];
    var trimmed = text.trim();
    var unchanged = !state.site && text === state.focusValue && text !== '';
    var bare = !unchanged && !state.site ? Q.bareBang(text, state.cfg.bangs) : null;
    var orders = lookNow() === 'cmd' && !unchanged && !state.site ? SK.commands(trimmed, true) : null; // ":" and a command
    if (orders) items = orders;
    else if (state.site) items.push(r.kind === 'empty' ? { type: 'info', tag: '⇥', label: state.site.name, sub: 'type your search' }
      : { type: 'go', tag: state.site.key || '⇥', label: r.query, sub: r.name, url: r.url, text: r.typed });
    else if (bare && !/\s$/.test(text)) {
      // a prefix on its own: say what it is, then offer a plain search as the second choice
      items.push({ type: 'bang', tag: bare.key, label: bare.name, sub: 'type your search', key: bare.key });
      items.push({ type: 'go', tag: 'Web', label: trimmed, sub: engineName(), url: r.url, text: trimmed });
      Q.bangSuggestions(text, state.cfg.bangs).filter(function (b) { return b.key !== bare.key; }).slice(0, 3).forEach(function (b) {
        items.push({ type: 'bang', tag: b.key, label: b.name, sub: 'then your search', key: b.key });
      });
    } else if (bare) {
      items.push({ type: 'bang', tag: bare.key, label: bare.name, sub: 'type your search', key: bare.key });
    } else if (r.kind === 'clips') {
      clipItems(r.filter).forEach(function (c) { items.push(c); });
    } else if (r.kind === 'friend') {
      friendItems(r).forEach(function (c) { items.push(c); });
    } else if (r.kind === 'empty' || unchanged) {
      if (unchanged && state.pageUrl) items.push({ type: 'go', tag: 'Go', label: hostOf(state.pageUrl) || text, sub: 'Reload this address', url: state.pageUrl, text: text });
      loadRecents().slice(0, 8).forEach(function (q) { items.push({ type: 'recent', text: q }); });
    } else {
      if (r.kind === 'calc') items.push({ type: 'copy', tag: 'Calc', label: '= ' + r.display, sub: trimmed, copy: r.copy });
      else if (r.kind === 'units') items.push({ type: 'copy', tag: 'Units', label: r.label, copy: r.copy });
      else if (r.kind === 'money') items.push({ type: 'copy', tag: 'FX', label: r.label, sub: r.note, copy: r.copy });
      else if (r.kind === 'timer') items.push(r.cancel ? { type: 'timer', tag: '\u23F1', label: TT('Stop all timers'), cancel: true }
        : { type: 'timer', tag: '\u23F1', label: TT('Start a ' + r.display + ' timer'), sub: r.label || 'A chime and a notification when it ends, even while holstered', seconds: r.seconds, name: r.label });
      else if (r.kind === 'bang') items.push({ type: 'go', tag: r.key, label: r.query, sub: r.name, url: r.url, text: r.typed || trimmed });
      else if (r.kind === 'url') items.push({ type: 'go', tag: 'Go', label: r.host, sub: 'Open address', url: r.url, text: trimmed });
      else if (r.kind === 'note') items.push({ type: 'note', tag: '\u270E', label: r.text, sub: 'Add to your notes on the start page', text: r.text });
      else items.push({ type: 'go', tag: 'Web', label: r.query, sub: engineName(), url: r.url, text: trimmed });
      var near = tabSites(text, r).slice(0, 3);
      near.forEach(function (s) { items.push({ type: 'bang', tag: 'Tab', label: s.name, sub: 'search on this site', key: s.key, site: s }); });
      if (r.fix) {
        // typed in the other keyboard layout: offer the same keys the other way (first, if that's an address)
        var fixIt = { type: 'fix', tag: '\u2328', label: r.fix, sub: 'Typed in the other keyboard layout?', text: r.fix };
        if (Q.resolve(r.fix, state.cfg).kind === 'url') items.unshift(fixIt); else items.push(fixIt);
      }

      Q.bangSuggestions(text, state.cfg.bangs).filter(function (b) { return !near.some(function (s) { return s.key === b.key; }); }).slice(0, 4).forEach(function (b) {
        items.push({ type: 'bang', tag: b.key, label: b.name, sub: 'then your search', key: b.key });
      });
      var low = trimmed.toLowerCase();
      // over a page you're editing what's there: keep the list short so it doesn't cover the page
      if (!state.focusValue) loadRecents().filter(function (q) { return q.toLowerCase() !== low && q.toLowerCase().indexOf(low) >= 0; })
        .slice(0, 5).forEach(function (q) { items.push({ type: 'recent', text: q }); });
    }
    state.items = items;
    state.sel = 0;
    state.moved = false;
  }

  // 0.9: Raven from the bar. "@оля" lists the friends that match; "@оля глянь" offers to send, with the page or without
  function friendMatches(who) {
    var w = (who || '').toLowerCase();
    return (state.friends || []).filter(function (f) { return !w || f.name.toLowerCase().indexOf(w) === 0; })
      .concat((state.friends || []).filter(function (f) { return w && f.name.toLowerCase().indexOf(w) > 0; }));
  }
  function friendItems(r) {
    var list = friendMatches(r.who), out = [];
    if (!state.friends.length) return [{ type: 'info', tag: '@', label: 'No friends in Raven yet', sub: 'Settings → Raven: turn it on and add a friend' }];
    if (!list.length) return [{ type: 'info', tag: '@', label: 'No friend called that', sub: 'Tab goes through your friends' }];
    if (!r.text) {
      list.slice(0, 6).forEach(function (f) { out.push({ type: 'friendPick', thumb: 'avatars/' + f.av + '.webp', label: f.name, sub: TT('then your message'), name: f.name }); });
      return out;
    }
    var f = list[(state.friendSel || 0) % list.length], t = activeTab();
    var page = t && t.url && /^https?:/i.test(t.url) ? t : null;
    if (page) out.push({ type: 'friend', thumb: 'avatars/' + f.av + '.webp', label: f.name + ' \u00b7 ' + TT('with this page'), sub: '\u201C' + r.text + '\u201D + ' + hostOf(page.url), key: f.key, text: r.text, withPage: true });
    out.push({ type: 'friend', thumb: 'avatars/' + f.av + '.webp', label: f.name + ' \u00b7 ' + TT('text only'), sub: '\u201C' + r.text + '\u201D', key: f.key, text: r.text, withPage: false });
    if (list.length > 1) out.push({ type: 'info', tag: 'Tab', label: TT('Another friend'), sub: list.filter(function (x) { return x !== f; }).slice(0, 3).map(function (x) { return x.name; }).join(', ') });
    return out;
  }

  // 0.9: what you copied inside Sidearm, newest first (the shell keeps it in memory only)
  function clipItems(filter) {
    var f = (filter || '').toLowerCase(), out = [];
    (state.clips || []).forEach(function (c) {
      if (f && (c.kind !== 'text' || c.text.toLowerCase().indexOf(f) < 0)) return;
      var line = c.kind === 'text' ? c.text.replace(/\s+/g, ' ').trim() : '';
      out.push(c.kind === 'text'
        ? { type: 'clip', tag: 'Clip', label: line.length > 140 ? line.slice(0, 139) + '\u2026' : line, sub: c.at + (c.chars > 140 ? ' \u00b7 ' + c.chars + ' ' + TT('characters') : ''), id: c.id }
        : { type: 'clip', tag: 'Clip', thumb: c.thumb, label: TT('Picture') + ' ' + c.w + '\u00d7' + c.h, sub: c.at, id: c.id });
    });
    if (!out.length) out.push({ type: 'info', tag: 'Clip', label: f ? 'Nothing copied matches that' : 'Nothing copied yet',
      sub: 'What you copy in Sidearm shows up here, text and pictures. Kept in memory only, never saved' });
    return out;
  }

  function openPalette() {
    closePanel();
    el.palette.classList.toggle('sk-in', !state.open);
    state.open = true;
    renderPalette();
  }
  function closePalette() {
    if (!state.open) return;
    state.open = false;
    el.palette.hidden = true;
    barHome();
    reportLayout();
  }

  // ───────────── 1.0: other looks for the list (screens.js, search-looks.js) ─────────────
  var SK = window.SidearmSearchLooks;
  function lookNow() { return SK && window.SidearmScreens && !TABS_ONLY ? SidearmScreens.now('search') : 'list'; }
  function paintLook(look) {
    var p = el.palette, items = state.items, t = activeTab(), brief = !state.moved && (el.input.value === '' || el.input.value === state.focusValue);
    var css = el.chrome.getBoundingClientRect().height, clips = items.some(function (x) { return x.type === 'clip'; });
    if (look === 'cmd') el.root.classList.add('sk-down'); else barHome();
    document.getElementById('barAway').textContent = state.pageUrl ? shown(state.pageUrl) : '';
    SK.paint(look, p, {
      items: look === 'cmd' && brief && !state.site ? items.slice(0, 4) : items, sel: state.moved || (items[0] && items[0].type !== 'recent') ? state.sel : -1, r: ask(el.input.value), text: el.input.value, strip: true,
      page: state.pageUrl ? hostOf(state.pageUrl) : '', pinned: state.pinned, canBack: !!(t && state.canBack), low: roomCss() - css < 320,
      run: function (i, e) { state.sel = i; runItem(items[i], e.shiftKey || e.ctrlKey); },
      fill: fillBar, act: act,
      clear: clips ? { label: 'Clear history', run: function () { send({ type: 'clip', op: 'clear' }); } } : look !== 'cmd' && loadRecents().length && items.some(function (x) { return x.type === 'recent'; }) ? { label: 'Clear recent', run: function () { saveRecents([]); update(true); } } : null
    });
    p.hidden = false;
    reportLayout();
  }
  function barHome() { el.root.classList.remove('sk-down'); el.bar.style.top = ''; } // out of the command line, back into the strip
  function roomCss() { return state.room ? Math.floor(state.room / (window.devicePixelRatio || 1)) : window.innerHeight; }
  function fillBar(text) { dropSite(); el.input.value = text; el.input.focus(); el.input.setSelectionRange(text.length, text.length); update(true); }
  function act(name) {
    var t = activeTab();
    if (name === 'pin') { send({ type: 'pin', on: !state.pinned }); return; }
    closePalette(); el.input.value = ''; el.input.blur();
    if (name === 'back' || name === 'forward' || name === 'reload') send({ type: 'nav', op: name });
    else if (name === 'tab') send({ type: 'tab', op: 'new' });
    else if (name === 'home') send({ type: 'tab', op: 'home' });
    else if (name === 'reader' || name === 'translate') { if (t && t.url) send({ type: 'page', op: name }); }
    else if (name !== 'close') send({ type: 'cmd', name: name }); // raven, shot, notes, draw, settings
  }
  /** Where the boxes of a look are: they float over the page, so the shell cuts the strip to them. In device px. */
  function placeLook(css, dpr) {
    var p = el.palette, room = roomCss(), card = p.querySelector('.sk-card'), fan = p.querySelector('.sk-fan'), con = p.querySelector('.sk-con');
    p.style.height = fan || con ? room - css + 'px' : '';
    if (card) card.style.maxHeight = Math.max(110, Math.min(440, room - css - 16 - (fan ? 206 : 0))) + 'px';
    if (con) { con.style.maxHeight = Math.max(100, Math.min(room * .6, room - css - 24)) + 'px'; var ln = p.querySelector('.sk-line').getBoundingClientRect(); el.bar.style.top = ln.top + 'px'; var out = p.querySelector('.sk-out'); if (!out._put) { out._put = 1; out.scrollTop = out.scrollHeight; var on = out.querySelector('.sel'); if (on) on.scrollIntoView({ block: 'nearest' }); } }
    return Array.prototype.map.call(p.querySelectorAll('[data-spot]'), function (n) { // whole pixels inside the box, so no edge of the page's background shows
      var q = n.getBoundingClientRect(), x = Math.ceil(q.left * dpr - .01), y = Math.ceil(q.top * dpr - .01); return { x: x, y: y, w: Math.floor(q.right * dpr + .01) - x, h: Math.floor(q.bottom * dpr + .01) - y, r: Math.round(+n.dataset.spot * dpr) };
    });
  }

  function renderPalette() {
    var look = lookNow();
    if (look !== 'list') { paintLook(look); return; }
    var p = el.palette;
    if (p.classList.contains('sk')) { p.classList.remove('sk', 'sk-in'); p.style.height = ''; barHome(); }
    p.textContent = '';
    var items = state.items;
    var hasRecentsSection = items.length && items[0].type === 'recent';
    if (hasRecentsSection) p.appendChild(node('div', 'sec', 'Recent'));
    items.forEach(function (it, i) {
      if (i > 0 && it.type === 'recent' && items[i - 1].type !== 'recent') p.appendChild(node('div', 'sec', 'Recent'));
      if (i > 0 && it.type === 'bang' && !it.site && (items[i - 1].type !== 'bang' || items[i - 1].site)) p.appendChild(node('div', 'sec', 'Prefixes'));
      var selected = i === state.sel && (state.moved || it.type !== 'recent');
      var row = node('div', 'row ' + it.type + (selected ? ' sel' : ''));
      var tag = node('span', 'k', it.type === 'recent' ? '↺' : it.thumb ? '' : it.tag);
      if (it.thumb) { var im = document.createElement('img'); im.alt = ''; im.src = it.thumb; tag.appendChild(im); tag.classList.add('thumb'); }
      row.appendChild(tag);
      var main = node('span', 'm');
      main.appendChild(node('span', 'l', it.type === 'recent' ? it.text : it.label));
      if (it.sub) main.appendChild(node('span', 's', it.sub));
      row.appendChild(main);
      var hint = node('span', 'hint');
      if (selected) {
        if (it.type === 'copy' || it.type === 'clip') { hint.appendChild(kbd('Enter')); hint.appendChild(document.createTextNode(' copy')); }
        else if (it.type === 'friend') { hint.appendChild(kbd(it.withPage ? 'Enter' : 'Shift+Enter')); hint.appendChild(document.createTextNode(' send')); }
        else if (it.type === 'friendPick') { hint.appendChild(kbd('Tab')); }
        else if (it.type === 'info') { }
        else if (it.type === 'bang') { hint.appendChild(kbd('Tab')); }
        else if (it.type === 'timer') { hint.appendChild(kbd('Enter')); hint.appendChild(document.createTextNode(it.cancel ? ' stop' : ' start')); }
        else if (it.type === 'note') { hint.appendChild(kbd('Enter')); hint.appendChild(document.createTextNode(' save')); }
        else { hint.appendChild(kbd('Enter')); hint.appendChild(document.createTextNode(' · ')); hint.appendChild(kbd('Shift')); hint.appendChild(document.createTextNode(' new tab')); }
      }
      row.appendChild(hint);
      row.addEventListener('mousedown', function (e) { e.preventDefault(); });
      row.addEventListener('click', function (e) { state.sel = i; runItem(it, e.shiftKey || e.ctrlKey); });
      row.addEventListener('auxclick', function (e) { if (e.button === 1) runItem(it, true); });
      p.appendChild(row);
    });

    if (!items.length) {
      var cheat = node('div', 'cheat');
      [['w', 'wiki'], ['i', 'images'], ['y', 'youtube'], ['t', 'translate'], ['5 ft in cm', 'units'], ['2^10', 'calc']]
        .forEach(function (c) { var s = node('span'); s.appendChild(kbd(c[0])); s.appendChild(document.createTextNode(' ' + c[1])); cheat.appendChild(s); });
      p.appendChild(cheat);
    }

    var foot = node('div', 'foot');
    var left = node('span');
    left.appendChild(kbd('↑↓')); left.appendChild(document.createTextNode(' pick  '));
    left.appendChild(kbd('Esc')); left.appendChild(document.createTextNode(' holster  '));
    left.appendChild(kbd('Alt+V')); left.appendChild(document.createTextNode(' copied'));
    foot.appendChild(left);
    if (items.some(function (x) { return x.type === 'clip'; })) {
      var clr = node('button', 'link', 'Clear history');
      clr.title = 'Forget everything copied this session';
      clr.addEventListener('mousedown', function (e) { e.preventDefault(); });
      clr.addEventListener('click', function () { send({ type: 'clip', op: 'clear' }); });
      foot.appendChild(clr);
    } else if (loadRecents().length) {
      var clear = node('button', 'link', 'Clear recent');
      clear.addEventListener('mousedown', function (e) { e.preventDefault(); });
      clear.addEventListener('click', function () { saveRecents([]); update(true); });
      foot.appendChild(clear);
    }
    p.appendChild(foot);
    p.hidden = false;
    reportLayout(); // straight away: the strip has to grow before the list can be seen
  }

  function moveSel(d) {
    if (!state.items.length) return;
    if (!state.open) { openPalette(); return; }
    if (lookNow() === 'cmd') d = -d; // the command line grows upward
    var n = state.items.length;
    if (!state.moved && state.items[0].type === 'recent') state.sel = d > 0 ? 0 : n - 1; // nothing highlighted yet
    else state.sel = (state.sel + d + n) % n;
    state.moved = true;
    renderPalette();
  }

  function runItem(it, newTab) {
    if (!it) return;
    if (it.type === 'recent') { el.input.value = it.text; run(it.text, newTab); return; }
    if (it.type === 'bang') { var b = state.cfg.bangs[it.key]; pickSite(it.site || { key: it.key, name: b.name || it.key, url: b.url }); return; }
    if (it.type === 'copy') {
      send({ type: 'copy', text: it.copy });
      showToast('Copied ' + it.copy);
      asked();
      return;
    }
    if (it.type === 'act') { SK.fire(it.act, { fill: fillBar, act: act }); return; }
    if (it.type === 'timer') { startTimer(it); return; }
    if (it.type === 'note') { addNote(it.text); return; }
    if (it.type === 'info') return;
    if (it.type === 'friendPick') { el.input.value = '@' + it.name.split(/\s/)[0] + ' '; el.input.focus(); update(true); return; }
    if (it.type === 'friend') {
      send({ type: 'ravenSend', key: it.key, text: it.text, withPage: !!it.withPage });
      closePalette();
      el.input.value = '';
      el.input.blur();
      return;
    }
    if (it.type === 'clip') {
      send({ type: 'clip', op: 'restore', id: it.id });
      closePalette();
      el.input.value = '';
      el.input.blur();
      send({ type: 'focusContent' }); // back to the page, ready for Ctrl + V
      return;
    }
    if (it.type === 'fix') { el.input.value = it.text; run(it.text, newTab); return; }
    if (it.type === 'go') go(it.url, it.text, newTab);
  }
  function asked() { // the command line keeps the sum above and is ready for the next one
    if (lookNow() !== 'cmd') return;
    var r = Q.resolve(el.input.value, state.cfg);
    SK.remember(el.input.value.trim(), r.display || r.copy);
    state.focusValue = ''; el.input.value = ''; update(true);
  }
  function addNote(text) {
    send({ type: 'note', text: text });
    closePalette();
    el.input.value = '';
    el.input.blur();
  }
  function startTimer(it) {
    send(it.cancel ? { type: 'timer', op: 'cancel' } : { type: 'timer', op: 'start', seconds: it.seconds, label: it.name || '' });
    closePalette();
    el.input.value = '';
    el.input.blur();
  }

  function run(text, newTab) {
    var r = ask(text);
    if (r.kind === 'empty') return;
    if (r.kind === 'timer') { startTimer(r.cancel ? { cancel: true } : { seconds: r.seconds, name: r.label }); return; }
    if (r.kind === 'note') { addNote(r.text); return; }
    if (r.kind === 'clips') { runItem(state.items[state.open && state.moved ? state.sel : 0]); return; }
    if (r.kind === 'friend') {
      // Enter: with the page if there is one; Shift + Enter: the text only
      var fi = state.items.filter(function (x) { return x.type === 'friend'; }), pick = state.items.filter(function (x) { return x.type === 'friendPick'; })[0];
      if (fi.length) runItem(newTab ? fi[fi.length - 1] : fi[0]);
      else if (pick) runItem(pick);
      return;
    }
    if (r.kind === 'calc' || r.kind === 'units' || r.kind === 'money') {
      el.input.value = text;
      update(true);
      send({ type: 'copy', text: r.copy });
      showToast('Copied ' + r.copy);
      asked();
      return;
    }
    var url = r.url;
    if (r.kind === 'search' && state.search && sharesWord(text, state.search.query)) {
      // editing the query of a results page: same engine, same tab (Images stays Images), new words.
      // Something entirely new goes to your usual search engine.
      try {
        var u = new URL(state.search.url);
        u.searchParams.set(state.search.param, text.trim());
        ['start', 'first', 'sp', 'page'].forEach(function (k) { u.searchParams.delete(k); });
        url = u.href;
      } catch (e) {}
    }
    go(url, r.typed || text.trim(), newTab);
  }

  function go(url, text, newTab) {
    if (!url) return;
    if (text && !/^https?:\/\//i.test(text)) addRecent(text);
    closePalette();
    state.focusValue = shown(url);
    state.search = searchOf(url);
    send({ type: 'navigate', url: url, newTab: !!newTab });
    el.input.blur();
  }

  el.input.addEventListener('focus', function () {
    el.bar.classList.add('focus');
    if (lookNow() === 'list' || lookNow() === 'card' || state.open) return;
    var t = activeTab(), url = t && t.url ? t.url : ''; // the fan and the command line are there as soon as you click the bar
    state.search = searchOf(url); state.pageUrl = url; state.focusValue = el.input.value; update(true);
  });
  el.input.addEventListener('blur', function () {
    setTimeout(function () {
      if (document.activeElement === el.input) return;
      el.bar.classList.remove('focus');
      dropSite();
      closePalette();
      var t = activeTab();
      el.input.value = shown(t && t.url ? t.url : '');
    }, 0);
  });
  el.input.addEventListener('input', function () { state.friendSel = 0; update(true); });
  el.input.addEventListener('copy', function (e) {
    var v = el.input.value, a = el.input.selectionStart, b = el.input.selectionEnd;
    if (a !== 0 || b !== v.length || !/^https?:\/\//i.test(v)) return;
    if (state.pageUrl && v === shown(state.pageUrl)) v = state.pageUrl; // the decoded address copies as the real one
    e.preventDefault();
    send({ type: 'copy', text: v, clean: true });
  });
  // 1.0: the secret on the arrow keys, here too while the bar has nothing typed in it: it has the keyboard right after drawing
  var strikeCode = strikeMatcher(), strikeN = 0;
  el.input.addEventListener('keydown', function (e) {
    if (TABS_ONLY || !e.isTrusted || e.repeat || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey || el.input.value !== state.focusValue) { strikeCode.reset(); strikeN = 0; return; }
    var n = strikeCode.press(e.key, performance.now());
    if (n >= 3 || strikeN >= 3) send({ type: 'strike', n: n });
    strikeN = n;
    if (n === 5) { e.preventDefault(); e.stopImmediatePropagation(); closePalette(); el.input.select(); }
  });
  el.input.addEventListener('keydown', function (e) {
    switch (e.key) {
      case 'ArrowDown': e.preventDefault(); moveSel(1); break;
      case 'ArrowUp': e.preventDefault(); moveSel(-1); break;
      case 'Tab':
        e.preventDefault();
        if (state.site) break; // the chip is there already
        var it = state.items[state.sel];
        var rk = Q.resolve(el.input.value, state.cfg), near = !state.moved && !e.shiftKey ? tabSites(el.input.value, rk)[0] : null;
        if (rk.kind === 'friend') {
          var pk = state.items.filter(function (x) { return x.type === 'friendPick'; })[state.open && state.moved ? 0 : 0];
          if (it && it.type === 'friendPick') runItem(it);
          else if (!rk.text && pk) runItem(pk);
          else { state.friendSel = (state.friendSel || 0) + (e.shiftKey ? -1 + friendMatches(rk.who).length : 1); update(true); }
          break;
        }
        if (it && it.type === 'bang') runItem(it);
        else if (near) pickSite(near);
        else if (it && it.type === 'recent') {
          var old = Q.resolve(it.text, state.cfg);
          if (old.site) pickSite(old.site, old.query); else { el.input.value = it.text; update(true); }
        }
        else moveSel(e.shiftKey ? -1 : 1);
        break;
      case 'Backspace': // at the very start: the chip goes, and what you typed for it comes back
        if (!state.site || el.input.selectionStart || el.input.selectionEnd) break;
        e.preventDefault();
        if (!el.input.value) el.input.value = state.siteFrom || '';
        dropSite();
        update(true);
        break;
      case 'Enter':
        e.preventDefault();
        if (e.ctrlKey) {
          // Ctrl+Enter: send to your browser (Ctrl+Shift+Enter: private window)
          var rz = ask(el.input.value);
          if (rz.url) { send({ type: 'zen', url: rz.url, private: e.shiftKey }); closePalette(); el.input.blur(); }
          break;
        }
        // Enter runs what you typed, unless you arrowed to something in the list
        var first = state.items[0];
        if (state.open && state.moved && state.items[state.sel]) runItem(state.items[state.sel], e.shiftKey);
        else if (first && (first.type === 'act' || first.tag === ':')) runItem(first);
        else if (first && first.type === 'bang' && Q.bareBang(el.input.value, state.cfg.bangs)) runItem(first);
        else run(el.input.value, e.shiftKey);
        break;
      case 'Escape':
        e.preventDefault();
        if (state.site || el.input.value !== state.focusValue) {
          dropSite();
          el.input.value = state.focusValue;
          el.input.select();
          update(false);
          if (state.focusValue) closePalette();
        } else send({ type: 'holster' });
        break;
    }
  });

  // ───────────── page panel: this site's settings ─────────────
  // Built once when it opens; later updates only patch the numbers and switches, and a switch flips
  // the moment you click it (the shell catches up), so the panel never waits on a round trip.

  function renderShield() {
    var p = state.page || {};
    el.shield.hidden = !p.web;
    if (!p.web) { closePanel(); return; }
    var off = !p.adblock || !p.ads;
    el.shield.classList.toggle('off', off);
    el.shield.classList.toggle('on', state.panel);
    setText(el.shield.querySelector('b'), off || p.ublock ? '' : (p.blocked > 999 ? '999+' : String(p.blocked || 0)));
    var tip = p.ublock ? 'uBlock Origin Lite is blocking on this page. Click for page settings'
      : off ? 'Ad blocking is off here. Click for page settings' : (p.blocked || 0) + ' ads and trackers blocked on this page. Click for page settings';
    if (el.shield._tip !== tip) { el.shield._tip = tip; el.shield.title = tip; }
    if (state.panel) renderPanel(false);
  }

  function setSw(b, on) {
    b._on = on;
    b.classList.toggle('on', on);
    b.setAttribute('aria-checked', on ? 'true' : 'false');
  }
  function toggle(on, label, onChange) {
    var b = node('button', 'sw');
    b.setAttribute('role', 'switch');
    b.title = label;
    b.appendChild(node('i'));
    setSw(b, on);
    b.addEventListener('click', function () {
      var next = !b._on;
      setSw(b, next);
      b._hold = Date.now() + 1500; // ignore older state still on its way from the shell
      onChange(next);
    });
    return b;
  }
  function syncSw(b, on) { if (b && !(b._hold > Date.now())) setSw(b, on); }

  function prow(icon, title, sub, control) {
    var r = node('div', 'prow');
    var ic = node('span', 'pic');
    ic.innerHTML = '<svg><use href="#' + icon + '"/></svg>';
    r.appendChild(ic);
    var t = node('span', 'pt');
    t.appendChild(node('span', 'ptl', title));
    var subEl = node('span', 'pts', sub || '');
    if (!sub) subEl.hidden = true;
    t.appendChild(subEl);
    r.appendChild(t);
    if (control) r.appendChild(control);
    r._sub = subEl;
    return r;
  }

  function pbtn(label, onClick, hint) {
    var b = node('button', 'pbtn', label);
    if (hint) b.title = hint;
    b.addEventListener('click', onClick);
    return b;
  }

  var panelKey = '', refs = null;
  function pageOp(op, on, field, value) {
    if (field) state.page[field] = value;
    send({ type: 'page', op: op, on: on });
  }

  function renderPanel(force) {
    var p = state.page || {};
    var t = activeTab() || {};
    var key = (p.site || '') + '|' + !!p.adblock + '|' + !!p.ublock + '|' + !!p.video;
    if (!force && refs && key === panelKey) { patchPanel(); return; }
    panelKey = key;
    refs = {};
    var box = el.panel;
    box.textContent = '';
    var head = node('div', 'phead');
    head.appendChild(node('span', 'plbl', 'This site'));
    head.appendChild(node('span', 'psite', p.site || ''));
    box.appendChild(head);
    if (!p.adblock) {
      box.appendChild(prow('i-shield', 'Ad & tracker blocking is off', 'Turn it on in Settings', null));
    } else if (p.ublock) {
      box.appendChild(prow('i-shield', 'uBlock Origin Lite is blocking', 'Per-site choices live in its own settings',
        pbtn('uBlock', function () { closePanel(); send({ type: 'page', op: 'ublock' }); }, 'Open uBlock Origin Lite\'s settings in a tab')));
    } else {
      refs.ads = toggle(!!p.ads, 'Block ads on this site', function (on) { pageOp('ads', on, 'ads', on); });
      refs.adsRow = prow('i-shield', 'Block ads & trackers here', '', refs.ads);
      box.appendChild(refs.adsRow);
    }
    if (p.video) box.appendChild(prow('i-pop', 'Pop out video', 'Its own small window that stays up while you play  ·  Alt+P',
      pbtn('Pop out', function () { closePanel(); send({ type: 'page', op: 'popout' }); })));
    box.appendChild(prow('i-pop', 'Pop out page', 'Its own small window over the game, nothing reloads  ·  Alt+Shift+P',
      pbtn('Pop out', function () { closePanel(); send({ type: 'page', op: 'popPage' }); })));
    box.appendChild(prow('i-shot', 'Screenshot', 'A part, what you see, or the whole page; then draw on it, copy or save  ·  Alt+S',
      pbtn('Take', function () { closePanel(); send({ type: 'page', op: 'shot' }); })));
    box.appendChild(prow('i-book', 'Reader view', 'Just the article  ·  Alt+R',
      pbtn('Open', function () { send({ type: 'page', op: 'reader' }); closePanel(); })));
    box.appendChild(prow('i-fog', 'Clear fog', 'Overlays, blur, scroll locks  ·  Alt+F',
      pbtn('Clear', function () { send({ type: 'page', op: 'fog' }); })));
    refs.fogAuto = toggle(!!p.fogAuto, 'Auto-clear fog on this site', function (on) { pageOp('fogAuto', on, 'fogAuto', on); });
    box.appendChild(prow('i-fog', 'Clear fog on every visit', null, refs.fogAuto));
    refs.dark = toggle(!!p.dark, 'Force dark on this site', function (on) { pageOp('dark', on, 'dark', on); });
    box.appendChild(prow('i-moon', 'Force dark', 'For sites with no dark mode', refs.dark));
    refs.lookup = toggle(!!p.lookup, 'Word look-up on this site', function (on) { pageOp('lookup', on, 'lookup', on); });
    box.appendChild(prow('i-word', 'Word look-up', 'Hold Alt over a word', refs.lookup));
    refs.tr = pbtn(p.translated ? 'Original' : 'Translate', function () { send({ type: 'page', op: 'translate' }); closePanel(); });
    refs.trRow = prow('i-globe', 'Translate', '', refs.tr);
    box.appendChild(refs.trRow);
    refs.trAuto = toggle(!!p.trAuto, 'Always translate this site', function (on) { pageOp('trAuto', on, 'trAuto', on); });
    box.appendChild(prow('i-globe', 'Always translate this site', null, refs.trAuto));
    refs.sound = toggle(!t.muted, 'Sound for this tab', function (on) { t.muted = !on; send({ type: 'mute', id: t.id, on: !on }); });
    box.appendChild(prow('i-sound', 'Sound', 'This tab  ·  Alt+M', refs.sound));
    var z = node('span', 'pzoom');
    z.appendChild(pbtn('−', function () { send({ type: 'zoom', op: 'out' }); }, 'Zoom out'));
    refs.zoom = node('b', null, '');
    z.appendChild(refs.zoom);
    z.appendChild(pbtn('+', function () { send({ type: 'zoom', op: 'in' }); }, 'Zoom in'));
    z.appendChild(pbtn('Reset', function () { send({ type: 'zoom', op: 'reset' }); }));
    box.appendChild(prow('i-zoom', 'Zoom', 'Remembered for this site', z));
    var foot = node('div', 'pfoot');
    refs.speed = node('span', 'pspeed');
    foot.appendChild(refs.speed);
    var all = node('button', 'link', 'All settings');
    all.addEventListener('click', function () { closePanel(); send({ type: 'cmd', name: 'settings' }); });
    foot.appendChild(all);
    box.appendChild(foot);
    patchPanel();
    box.hidden = false;
  }

  function patchPanel() {
    if (!refs) return;
    var p = state.page || {}, t = activeTab() || {};
    if (refs.adsRow) {
      refs.adsRow._sub.hidden = false;
      refs.adsRow._sub.textContent = p.ads ? (p.blocked || 0) + ' blocked on this page' : 'Allowed on this site';
    }
    syncSw(refs.ads, !!p.ads);
    syncSw(refs.fogAuto, !!p.fogAuto);
    syncSw(refs.dark, !!p.dark);
    syncSw(refs.lookup, !!p.lookup);
    syncSw(refs.sound, !t.muted);
    syncSw(refs.trAuto, !!p.trAuto);
    refs.tr.textContent = p.translated ? 'Original' : 'Translate';
    refs.trRow._sub.hidden = false;
    refs.trRow._sub.textContent = (p.translated ? (p.inPlace ? 'Translated in place by Google' : 'Translated by Google') : (p.lang ? 'Page language: ' + p.lang.toUpperCase() : 'Into ' + (p.trTo || 'uk').toUpperCase())) + '  \u00b7  Alt+T';
    // how long the page took, and how much of that was Sidearm's own filtering
    if (p.loadMs > 0) {
      refs.speed.textContent = 'Loaded in ' + (p.loadMs >= 1000 ? (p.loadMs / 1000).toFixed(1) + ' s' : p.loadMs + ' ms') +
        '  \u00b7  Sidearm ' + (p.filterMs < 1 ? '<1' : Math.round(p.filterMs)) + ' ms';
      refs.speed.title = 'Sidearm spent ' + p.filterMs + ' ms checking ' + (p.requests || 0) + ' requests against the filter lists; the rest is the site and the network.';
    } else { refs.speed.textContent = 'Loading\u2026'; refs.speed.title = ''; }
    refs.zoom.textContent = Math.round(state.zoom || 100) + '%';
  }

  function openPanel() {
    closePalette();
    if (window.SidearmIsland) window.SidearmIsland.close();
    if (document.activeElement === el.input) el.input.blur();
    state.panel = true;
    renderPanel(true);
    el.shield.classList.add('on');
    reportLayout(); // ask for the room now, not on the next frame
    el.panel.focus({ preventScroll: true });
  }
  function closePanel() {
    if (!state.panel) return;
    state.panel = false;
    el.panel.hidden = true;
    el.shield.classList.remove('on');
    reportLayout();
  }
  el.panel.tabIndex = -1;
  el.shield.addEventListener('mousedown', function (e) { e.preventDefault(); });
  el.shield.addEventListener('click', function () { if (state.panel) closePanel(); else openPanel(); });
  window.addEventListener('blur', closePanel);

  // ───────────── timers: the soonest one counts down in the strip ─────────────

  var timerTick = 0;
  function renderTimers() {
    if (!el.timers) return;
    var list = (state.timers || []).slice().sort(function (a, b) { return a.ends - b.ends; });
    clearTimeout(timerTick);
    if (!list.length) { el.timers.hidden = true; queueLayout(); return; }
    var t = list[0], left = (t.ends - (Date.now() + (state.clockSkew || 0))) / 1000;
    el.timers.hidden = false;
    setText(el.timers.querySelector('b'), Q.clock(Math.max(0, Math.ceil(left))) + (t.label ? ' ' + t.label : '') + (list.length > 1 ? ' +' + (list.length - 1) : ''));
    el.timers.dataset.id = t.id;
    el.timers.classList.toggle('soon', left <= 10);
    timerTick = setTimeout(renderTimers, 1000 - (Date.now() % 1000) + 5);
  }
  if (el.timers) {
    el.timers.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    el.timers.addEventListener('click', function () { send({ type: 'timer', op: 'cancel', id: +el.timers.dataset.id }); });
  }

  // ───────────── buttons and the drag strip ─────────────

  el.back.addEventListener('click', function () { send({ type: 'nav', op: 'back' }); });
  el.fwd.addEventListener('click', function () { send({ type: 'nav', op: 'forward' }); });
  el.reload.addEventListener('click', function () { send({ type: 'nav', op: el.reload.dataset.op || 'reload' }); });
  el.newtab.addEventListener('click', function () { send({ type: 'tab', op: 'new' }); });
  el.holster.addEventListener('click', function () { send({ type: 'holster' }); });
  el.pin.addEventListener('click', function () { send({ type: 'pin', on: !state.pinned }); });
  el.brand.addEventListener('click', function () { send({ type: 'tab', op: 'home' }); });
  el.sound.addEventListener('click', function () { var t = activeTab(); if (t) send({ type: 'mute', id: t.id }); });
  el.zoom.addEventListener('click', function () { send({ type: 'zoom', op: 'reset' }); });
  el.gear.addEventListener('click', function () { send({ type: 'cmd', name: 'settings' }); });

  // Windows runs the move once the pointer has travelled a few pixels with the button still down
  var dragFrom = null;
  el.strip.addEventListener('mousedown', function (e) {
    if (e.button !== 0 || e.target.closest('button, .brand')) return;
    e.preventDefault();
    dragFrom = { x: e.screenX, y: e.screenY };
  });
  window.addEventListener('mousemove', function (e) {
    if (!dragFrom) return;
    if (!(e.buttons & 1)) { dragFrom = null; return; }
    if (Math.abs(e.screenX - dragFrom.x) + Math.abs(e.screenY - dragFrom.y) < 3) return;
    dragFrom = null;
    send({ type: 'dragStart' });
  });
  window.addEventListener('mouseup', function () { dragFrom = null; });
  el.strip.addEventListener('wheel', function (e) {
    if (!e.ctrlKey) return;
    e.preventDefault();
    send({ type: 'opacity', delta: e.deltaY > 0 ? -0.05 : 0.05 });
  }, { passive: false });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Home' && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey && e.target !== el.input) {
      e.preventDefault(); send({ type: 'tab', op: 'home' }); return;
    }
    if (e.target === el.input) return;
    if (e.key === 'Escape') { e.preventDefault(); if (state.panel) closePanel(); else if (window.SidearmIsland && window.SidearmIsland.close()) return; else send({ type: 'holster' }); }
    else if (e.key === '/') { e.preventDefault(); focusBar(true); }
  });
  document.addEventListener('contextmenu', function (e) { if (e.target !== el.input) e.preventDefault(); });

  // 1.0: what island.js may use from the strip
  window.SidearmStrip = {
    send: send, state: state, queueLayout: queueLayout, reportLayout: reportLayout, showToast: showToast,
    closePanel: closePanel, closePalette: closePalette, node: node, el: el
  };

  // ───────────── messages from the shell ─────────────

  function onMessage(m) {
    if (!m || !m.type) return;
    if (TABS_ONLY && m.type !== 'tabs' && m.type !== 'init') return;
    switch (m.type) {
      case 'init':
        try {
          // a new interface language: remember it and reload, so every label is drawn in it
          if ((localStorage.getItem('sidearm.lang') || 'en') !== (m.lang || 'en')) {
            localStorage.setItem('sidearm.lang', m.lang || 'en');
            location.reload();
            return;
          }
        } catch (e) {}
        state.cfg = { bangs: m.bangs || {}, searchUrl: m.searchUrl, rates: m.rates || null, currency: m.currency || 'UAH' };
        state.browserName = m.browserName || 'your browser';
        state.aiName = m.aiName || 'Claude';
        if (window.SidearmLook) { SidearmLook.saveSkin(m.skin); SidearmLook.wear(m.skin, m.theme); } // 1.0: the Workshop's theme, over day or night
        // 1.0: full, calm or off (sidearm.css reads it); saved so the start page and settings follow (look.js)
        document.documentElement.dataset.motion = m.motion || 'full';
        try { localStorage.setItem('sidearm.motion', m.motion || 'full'); } catch (e) {}
        if (window.SidearmScreens && m.screens != null) SidearmScreens.save(m.screens); // 1.0: the looks of the other screens (screens.js)
        // the test copy (proving-ground.txt beside Sidearm.exe): an amber hazard strip and its own name, so it's never mistaken for the real one
        document.documentElement.classList.toggle('proving-ground', !!m.provingGround);
        const brandName = document.querySelector('#brand span');
        if (brandName) brandName.textContent = m.provingGround ? (m.lang === 'uk' ? 'Полігон' : 'Proving Ground') : 'Sidearm';
        if (window.SidearmLook) { SidearmLook.save(m.look || {}); SidearmLook.apply(m.look || {}); }
        el.root.classList.toggle('tabs-bottom', m.tabsPosition === 'bottom' && !TABS_ONLY);
        try {
          // the start page and settings read these on load (same origin, same storage)
          localStorage.setItem('sidearm.theme', m.theme || 'dark');
          localStorage.setItem('sidearm.bangs', JSON.stringify(m.bangs || {}));
          localStorage.setItem('sidearm.hotkey', m.hotkey || 'Alt+`');
          localStorage.setItem('sidearm.ghostkey', m.ghostHotkey || 'Alt+G');
          localStorage.setItem('sidearm.quickkey', m.quickHotkey == null ? 'Alt+Space' : m.quickHotkey);
          localStorage.setItem('sidearm.browser', state.browserName);
          localStorage.setItem('sidearm.ai', state.aiName);
          localStorage.setItem('sidearm.gestures', JSON.stringify(m.gestures || null));
        } catch (e) {}
        queueLayout();
        if (TABS_ONLY) break;
        document.dispatchEvent(new CustomEvent('sidearm-init', { detail: m }));
        state.hotkey = m.hotkey || 'Alt+`';
        state.ghostKey = m.ghostHotkey || 'Alt+G';
        state.tagline = m.tagline || '';
        state.pinned = !!m.pinned;
        el.pin.classList.toggle('on', state.pinned);
        el.holster.title = 'Holster (Esc or ' + state.hotkey + ')';
        setPlaceholder();
        restoreTicker();
        if (m.firstRun) showToast(state.hotkey + ' draws and holsters me. Tap it twice to search your clipboard.');
        else if (m.hotkeyOk === false) showToast(state.hotkey + ' is taken by another app. Pick another key.');
        break;
      case 'nowPlaying':
        // 1.0: the one thing playing in any tab (shell's now-playing model); the island draws it (M2)
        state.nowPlaying = m.on ? m : null;
        state.nowPlayingAt = Date.now();
        document.dispatchEvent(new CustomEvent('sidearm-nowplaying', { detail: state.nowPlaying }));
        break;
      case 'tabs':
        state.tabs = m.tabs || [];
        state.canBack = !!m.canBack; state.canForward = !!m.canForward; state.canReopen = !!m.canReopen;
        state.zoom = m.zoom || 100;
        state.page = m.page || { web: false };
        renderShield();
        var hadGlance = !!state.glance;
        state.glance = m.glance || null;
        if (state.glance) { if (!el.ticker.classList.contains('has-toast')) renderGlance(); }
        else if (hadGlance) { el.ticker.classList.remove('glancing'); el.strip.classList.remove('glancing'); restoreTicker(); }
        renderTabs();
        renderActive();
        break;
      case 'mem':
        var mb = m.mb || 0;
        setText(el.mem.querySelector('b'), mb >= 1024 ? (mb / 1024).toFixed(1) + ' GB' : mb + ' MB');
        el.mem.classList.toggle('heavy', mb >= 600);
        break;
      case 'focusBar':
        focusBar(m.selectAll !== false);
        break;
      case 'runQuery':
        el.input.focus();
        el.input.value = m.text || '';
        state.focusValue = '';
        update(false);
        run(el.input.value, !!m.newTab);
        break;
      case 'drawn':
        // animation frames only run for a view that really paints: answering from one tells the shell
        // the strip is on screen, not an empty rectangle
        requestAnimationFrame(function () { requestAnimationFrame(function () { send({ type: 'painted' }); }); });
        break;
      case 'holstered':
        closePalette();
        closePanel();
        if (window.SidearmIsland) window.SidearmIsland.close();
        break;
      case 'island':
      case 'islandBack':
      case 'islandTg':
      case 'pocketAdd':
      case 'pocketFetched':
      case 'pocketGone':
      case 'pocketDragEnd':
        document.dispatchEvent(new CustomEvent('sidearm-island', { detail: m }));
        break;
      case 'toast':
        showToast(m.text, m.action, m.look);
        break;
      case 'pinned':
        state.pinned = !!m.on;
        el.pin.classList.toggle('on', state.pinned);
        showToast(state.pinned ? 'Pinned: stays on screen while you play' : 'Unpinned: holsters when you click the game');
        break;
      case 'opacity':
        showToast('Opacity ' + Math.round(m.value * 100) + '%');
        break;
      case 'room':
        state.room = m.h || 0;
        lastLayout = '';
        queueLayout();
        break;
      case 'ghost':
        state.ghost = !!m.on;
        if (m.key) state.ghostKey = m.key;
        el.root.classList.toggle('ghost', state.ghost);
        if (!el.ticker.classList.contains('has-toast')) restoreTicker();
        break;
      case 'amnesia':
        saveRecents([]);
        if (state.open) update(true);
        break;
      case 'gesture':
        showToast(m.text);
        break;
      case 'timers':
        state.timers = m.list || [];
        state.clockSkew = (m.now || Date.now()) - Date.now();
        renderTimers();
        document.dispatchEvent(new CustomEvent('sidearm-timers', { detail: state.timers }));
        break;
      case 'raven-friends':
        state.friends = m.list || [];
        break;
      case 'clips':
        state.clips = m.list || [];
        if (state.open && Q.resolve(el.input.value, state.cfg).kind === 'clips') update(true);
        break;
      case 'prefill':
        // Alt + V: the bar opens on a command, its list showing
        el.input.focus();
        el.input.value = m.text || '';
        state.focusValue = '';
        state.search = null;
        update(true);
        break;
      case 'rates':
        state.cfg.rates = m.rates || null;
        if (document.activeElement === el.input) update(false);
        break;
    }
  }

  // the pointer came onto the strip from the page: the page's link bubble and Alt look-up should let go
  {
    var pointerHere = false;
    document.addEventListener('mousemove', function () { if (!pointerHere) { pointerHere = true; send({ type: 'away' }); } }, true);
    document.addEventListener('mouseout', function (e) { if (!e.relatedTarget) pointerHere = false; }, true);
  }

  // the window can get focus a moment after the bar did: keep what's shown selected, so typing replaces it
  window.addEventListener('focus', function () {
    if (document.activeElement === el.input && el.input.value === state.focusValue && el.input.value) el.input.select();
  });

  // Alt held while typing here: the shell passes it to the page under the pointer for a word look-up
  var altRelay = false;
  function altUp() { if (altRelay) { altRelay = false; send({ type: 'alt', down: false }); } }
  if (!TABS_ONLY) {
    window.addEventListener('keydown', function (e) {
      if (e.key === 'Alt' && !e.repeat && !e.ctrlKey && !e.shiftKey && !e.metaKey) { altRelay = true; send({ type: 'alt', down: true }); }
      else if (e.key !== 'Alt') altUp(); // Alt + a key is a shortcut, not a look-up
    }, true);
    window.addEventListener('keyup', function (e) { if (e.key === 'Alt') altUp(); }, true);
    window.addEventListener('blur', altUp);
  }

  // ───────────── Raven: the engine runs here, the shell keeps the files and draws the windows (0.9) ─────────────

  var raven = null;
  function ravenEmit(e) { e.type = 'raven'; send(e); }
  function ravenReply(req, p) {
    p.then(function (v) { send({ type: 'raven', op: 'result', req: req, ok: true, value: v || {} }); },
      function (err) { send({ type: 'raven', op: 'result', req: req, ok: false, error: (err && err.message) || String(err) }); });
  }
  function onRaven(m) {
    if (TABS_ONLY || !window.SidearmRaven) return;
    if (m.op === 'start') {
      if (raven) raven.stop();
      raven = SidearmRaven.create({ server: m.server, emit: ravenEmit });
      raven.start(m.identity || null, m.friends || []).catch(function (e) { ravenEmit({ op: 'log', text: 'start failed: ' + e.message }); });
      return;
    }
    if (m.op === 'stop') { if (raven) raven.stop(); raven = null; return; }
    if (!raven) { if (m.req) send({ type: 'raven', op: 'result', req: m.req, ok: false, error: 'Raven is off' }); return; }
    switch (m.op) {
      case 'friends': ravenReply(m.req, raven.setFriends(m.friends || [], m.push !== false)); break;
      case 'invite': ravenReply(m.req, raven.invite()); break;
      case 'readCode': ravenReply(m.req, raven.readCode(m.code)); break;
      case 'request': ravenReply(m.req, raven.request(m.code, m.profile || {})); break;
      case 'send': ravenReply(m.req, raven.send(m.to, m.body || {}, m.id)); break;
      case 'delete': ravenReply(m.req, raven.deleteInbox()); break;
    }
  }
  // the network came back, or the PC woke up: reconnect now instead of waiting for the backoff
  window.addEventListener('online', function () { if (raven) raven.kick(); });
  document.addEventListener('visibilitychange', function () { if (raven && !document.hidden) raven.kick(); });

  if (bridge) bridge.addEventListener('message', function (e) { if (e.data && e.data.type === 'raven') onRaven(e.data); else onMessage(e.data); });
  if (window.SidearmScreens) SidearmScreens.on(function () { if (state.open) { update(true); } }); // another look while it's open
  window.__sidearm = { onMessage: onMessage, state: state }; // handy for testing in a normal browser

  restoreTicker();
  setPlaceholder();
  renderTabs();
  renderActive();
  send({ type: 'ready' });
  queueLayout();
})();
