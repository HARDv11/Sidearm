/* Sidearm: runs at the start of every web page you open in a tab.
   - Esc holsters, / jumps to the command bar, Home goes to the start page
   - hold the right mouse button and flick for a gesture
   - hold Alt over a word (or double-click it) for a look-up pop-up
   - hides ad boxes and cookie banners (rules come from the shell), clears fog, forces dark
   It can only ask the shell for: holster, focus the bar, go home, a gesture's action, look up a word, ask Claude,
   search, hiding rules. */
(function () {
  'use strict';
  if (window.top !== window || !window.chrome || !window.chrome.webview) return;
  var CFG = /*SIDEARM_CFG*/{};
  /*SIDEARM_SHAPES*/
  /*SIDEARM_STRIKE*/
  /*SIDEARM_TRAIL*/
  /*SIDEARM_YTM*/
  /*SIDEARM_PLAYER*/
  var wv = window.chrome.webview;
  // 0.9.8: the shell only listens to messages that carry this key. It lives in this closure and nowhere else, and
  // the sender is taken now, before any of the page's scripts run, so the page can neither read it nor listen in.
  var KEY = CFG.key; delete CFG.key;
  var rawPost = wv.postMessage.bind(wv);
  var OURS = location.hostname === 'sidearm.example';
  var SITE = siteOf(location.hostname);
  function siteOf(h) {
    h = (h || '').toLowerCase();
    var p = h.split('.');
    if (p.length <= 2) return h;
    var two = p.slice(-2).join('.');
    return /^(co|com|org|net|gov|ac|edu|in|kiev|kyiv|ne|or)\.[a-z]{2}$|^(github\.io|blogspot\.com|appspot\.com)$/.test(two) ? p.slice(-3).join('.') : two;
  }
  function listed(list) { return !!(list && list.indexOf(SITE) >= 0); }
  /** Sidearm's own words in the interface language (the shell passes the page's share of the dictionary). */
  function L(s) {
    var d = CFG.dict, t = d && d[s] ? d[s] : s;
    for (var i = 1; i < arguments.length; i++) if (arguments[i] != null) t = t.split('{' + i + '}').join(arguments[i]);
    return t;
  }
  // your accent color (Settings → Look), or the theme's brass
  function ACC() { return CFG.accent || PAL().acc; }
  /** Colors of everything Sidearm draws over a page: night, day, or the Workshop's theme (ui/themes/<name>.css has the same ones). */
  var PALS = {
    dark: { bg: '#15191b', fg: '#e2e4de', ln: '#343c3f', ln2: '#262c2f', dim: '#979e98', fnt: '#687069', acc: '#d4a24c', ink: '#17120a', rs: '#1f2427', sk2: '#2b3134', tx2: '#b9beb7', tip: 'rgba(23,27,29,.96)', tipInk: '#c9ccc6', ring: 'rgba(21,25,27,.78)', veil: 'rgba(8,10,11,.94)', sep: '#2b3134' },
    light: { bg: '#fbfaf6', fg: '#1d2023', ln: '#c4bdae', ln2: '#e0dbcf', dim: '#5b605c', fnt: '#878a83', acc: '#a26c14', ink: '#fff8ea', rs: '#ebe8e0', sk2: '#dcd7cb', tx2: '#3f4440', tip: 'rgba(251,250,246,.97)', tipInk: '#1d2023', ring: 'rgba(251,250,246,.82)', veil: 'rgba(236,233,225,.96)', sep: '#d8d2c4' },
    medieval: { bg: '#f8efd6', fg: '#3a2414', ln: '#a88a55', ln2: '#d6c08c', dim: '#6b4a2a', fnt: '#7d5f38', acc: '#7a1f1f', ink: '#fbefd6', rs: '#ecdcb2', sk2: '#dcc795', tx2: '#54361e', tip: 'rgba(248,239,214,.97)', tipInk: '#3a2414', ring: 'rgba(248,239,214,.85)', veil: 'rgba(232,215,174,.96)', sep: '#cdb47c' },
    military: { bg: '#1c251d', fg: '#e3e8d8', ln: '#46543f', ln2: '#2f3b2e', dim: '#a5b097', fnt: '#7f8b74', acc: '#e2574e', ink: '#1a0605', rs: '#26322a', sk2: '#344034', tx2: '#c3ccb2', tip: 'rgba(28,37,29,.97)', tipInk: '#d3dac4', ring: 'rgba(28,37,29,.8)', veil: 'rgba(12,17,13,.95)', sep: '#344034' }
  };
  function PAL() { return PALS[CFG.skin] || PALS[CFG.theme] || PALS.dark; }
  // look-up switched off for this site only (shield panel): Alt then offers to turn it back on instead of doing nothing
  var SITE_OFF = !OURS && CFG.lookup && listed(CFG.noLookup);
  if (OURS || listed(CFG.noLookup)) CFG.lookup = false;
  // an object literal on purpose: assigning the key to an existing object could run a setter the page planted
  function post(m) { try { rawPost(KEY ? { k: KEY, m: m } : m); } catch (e) {} }
  function typing(t) {
    if (!t) return false;
    if (t.isContentEditable) return true;
    var n = (t.tagName || '').toLowerCase();
    return n === 'input' || n === 'textarea' || n === 'select';
  }

  // ───────────── keys ─────────────

  window.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && current) { e.stopPropagation(); e.preventDefault(); hide(); return; }
    if (e.key === 'Alt' && !e.repeat && (CFG.lookup || SITE_OFF)) { altDown = true; altRelayed = false; schedule(380); }
    else if (altDown && e.key !== 'Alt') { altDown = false; clearTimeout(hoverTimer); } // Alt+key is a shortcut, not a look-up
  }, true);
  window.addEventListener('keyup', function (e) { if (e.key === 'Alt') { altDown = false; clearTimeout(hoverTimer); } }, true);
  window.addEventListener('keydown', function (e) {
    if (e.defaultPrevented || e.repeat) return;
    if (e.key === 'Escape' && !document.fullscreenElement && !typing(e.target)) post({ t: 'esc' });
    else if (e.key === '/' && !e.ctrlKey && !e.altKey && !e.metaKey && !typing(e.target)) {
      e.preventDefault();
      post({ t: 'focusBar' });
    }
    else if (e.key === 'Home' && !e.ctrlKey && !e.altKey && !e.shiftKey && !e.metaKey && !typing(e.target) && !document.fullscreenElement && !viewer) {
      e.preventDefault();
      post({ t: 'home' });
    }
  });

  // 1.0: a secret on the arrow keys (ui/strike-code.js). It looks at a press only after the page is done with it, and one
  // that the page took for itself (a game, a gallery, a player, a list) doesn't count. Nothing is ever held back.
  var strikeShow = null;
  if (typeof strikeMatcher === 'function') {
    var strikeCode = strikeMatcher(), strikeHud = null;
    strikeShow = function (n, low) {
      if (n >= 3 && !strikeHud) strikeHud = strikePlate({ motion: CFG.motion, label: L('500 kg') });
      if (strikeHud) strikeHud.show(n, low);
      if (n >= 3) post({ t: 'strike', n: n, x: mouse.x, y: mouse.y });
    };
    window.addEventListener('keydown', function (e) {
      if (!strikeCounts(e, typing)) { strikeCode.reset(); if (strikeHud) strikeHud.show(0); return; }
      var key = e.key, at = performance.now();
      setTimeout(function () { if (e.defaultPrevented) strikeCode.reset(); else strikeShow(strikeCode.press(key, at)); }, 0);
    }, { capture: true, passive: true });
  }

  // ───────────── look-up: where, and which word ─────────────

  var mouse = { x: -1, y: -1 }, ctx = { x: 40, y: 40 }, altDown = false, hoverTimer = 0;
  // Alt held while the keyboard is in Sidearm's command bar: the shell relays it here (0.8), so a look-up works
  // right after drawing, without clicking into the page first. Only while the pointer is over this page.
  var altRelayed = false, pointerIn = false, offHinted = false;
  // (the script runs before <html> exists, so listen on the window: leaving the page has no related target)
  window.addEventListener('mouseout', function (e) { if (!e.relatedTarget) pointerIn = false; }, true);
  var host = null, root = null, card = null, current = null, seq = 0;

  window.addEventListener('mousemove', function (e) {
    if (!e.isTrusted) return; // the joystick's own drag on a map
    mouse.x = e.clientX; mouse.y = e.clientY; pointerIn = true;
    if (altDown && !e.altKey && !altRelayed) altDown = false; // Alt was released outside the page
    if (altDown) schedule(260);
  }, { capture: true, passive: true });
  window.addEventListener('contextmenu', function (e) { ctx.x = e.clientX; ctx.y = e.clientY; }, true);
  window.addEventListener('blur', function () { altDown = false; clearTimeout(hoverTimer); });

  // ───────────── 0.9.8: buttons through pointer events ─────────────
  // The joystick, mouse gestures and the Alt + drag box used mouse events only. A page that cancels pointerdown
  // (a web map that pans with the middle button) gets no mousedown, mousemove or mouseup for that press at all,
  // so they never saw it. Now the pointer event comes first, in the capture phase on the window, before the page's
  // own listeners. Each press is handled once: by the pointer event, or by the mouse event when there was none
  // (a second button pressed while one is held fires only mousedown). A pen or a finger goes its own way:
  // a pen's barrel button arrives as a right click and must not start a gesture.
  var lastPointer = '';
  window.addEventListener('pointerdown', function (e) { lastPointer = e.pointerType || ''; }, true);
  window.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' && e.isTrusted) { mouse.x = e.clientX; mouse.y = e.clientY; } }, { capture: true, passive: true });
  /** kind 'down' or 'up'; fn(e, eat): eat() keeps the press from the page (and its mouse event, when it follows). */
  function onButton(kind, fn) {
    var pending = null;
    window.addEventListener(kind === 'down' ? 'pointerdown' : 'pointerup', function (e) {
      if (e.pointerType !== 'mouse' || !e.isTrusted) return;
      var p = pending = { b: e.button, t: e.timeStamp, eat: false };
      // not preventDefault: that would cancel the mouse event that follows, and with it the place where the
      // engine's own default (autoscroll, a drag) is stopped
      fn(e, function () { p.eat = true; e.stopPropagation(); });
    }, true);
    window.addEventListener(kind === 'down' ? 'mousedown' : 'mouseup', function (e) {
      if (!e.isTrusted) return; // the joystick's own drag on a map
      var p = pending; pending = null;
      if (p && p.b === e.button && Math.abs(e.timeStamp - p.t) < 250) {
        if (p.eat) { e.preventDefault(); e.stopPropagation(); }
        return;
      }
      if (lastPointer === 'pen' || lastPointer === 'touch') return;
      fn(e, function () { e.preventDefault(); e.stopPropagation(); });
    }, true);
  }
  function onMouseMove(fn) {
    window.addEventListener('pointermove', function (e) { if (e.pointerType === 'mouse' && e.isTrusted) fn(e); }, true);
  }
  window.addEventListener('dblclick', function (e) {
    if (!CFG.lookup || !CFG.dbl || typing(e.target) || inCard(e.target)) return;
    setTimeout(function () {
      var sel = window.getSelection();
      var text = sel ? sel.toString().trim() : '';
      if (!text || text.length > 48 || text.split(/\s+/).length > 4 || /^[\d\s.,:/-]+$/.test(text)) return;
      try { lookup(text, sel.getRangeAt(0).getBoundingClientRect()); } catch (err) {}
    }, 0);
  }, true);
  window.addEventListener('mousedown', function (e) {
    if (e.altKey) { altDown = false; clearTimeout(hoverTimer); }
    if (current && !inCard(e.target)) hide();
  }, true);

  // ───────────── Glance: Alt+click or middle-click a link ─────────────

  function linkOf(t) {
    var a = t && t.closest ? t.closest('a[href]') : null;
    return a && /^https?:/i.test(a.href) ? a.href : null;
  }
  window.addEventListener('click', function (e) {
    if (selEat > Date.now()) { e.preventDefault(); e.stopPropagation(); selEat = 0; return; } // the end of an Alt + drag box
    if (!e.altKey || e.button !== 0 || OURS) return;
    var url = linkOf(e.target);
    if (!url) return;
    e.preventDefault(); e.stopPropagation(); // Alt+click would otherwise download the link
    post({ t: 'glance', url: url });
  }, true);
  window.addEventListener('auxclick', function (e) {
    if (e.button === 1 && joyEat > Date.now()) { e.preventDefault(); e.stopPropagation(); return; }
    if (e.button !== 1 || !CFG.middleGlance || OURS) return;
    var url = linkOf(e.target);
    if (!url) return;
    e.preventDefault(); e.stopPropagation();
    post({ t: 'glance', url: url });
  }, true);

  var dimHost = null;
  function dim(on) {
    if (!on) { if (dimHost) dimHost.remove(); dimHost = null; return; }
    if (dimHost) return;
    dimHost = document.createElement('sidearm-dim');
    dimHost.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483645;background:rgba(5,7,8,.5);cursor:zoom-out;';
    dimHost.addEventListener('mousedown', function (e) { e.preventDefault(); e.stopPropagation(); post({ t: 'glance-close' }); }, true);
    (document.documentElement || document.body).appendChild(dimHost);
  }

  function setTheme(v, accent, onAccent, skin, own) {
    CFG.theme = v; CFG.skin = skin || '';
    if (accent !== undefined) { CFG.accent = accent || ''; CFG.onAccent = onAccent || ''; }
    if (host) {
      if (CFG.accent) { host.style.setProperty('--acc', CFG.accent); host.style.setProperty('--ink', CFG.onAccent || '#17120a'); }
      else { host.style.removeProperty('--acc'); host.style.removeProperty('--ink'); }
    }
    if (cardCss) cardCss.textContent = cardStyle();
    if (PLAYER) PLAYER.theme();
    if (OURS) {
      try { localStorage.setItem('sidearm.theme', own || v); } catch (e) {}
      if (window.SidearmLook) { window.SidearmLook.saveSkin(CFG.skin); window.SidearmLook.wear(CFG.skin, own || v); }
      else document.documentElement.dataset.theme = v;
    }
  }
  window.addEventListener('scroll', function () { if (current) hide(); }, { capture: true, passive: true });
  window.addEventListener('resize', function () { if (current) hide(); });

  function inCard(t) { return host && (t === host || host.contains(t)); }

  function schedule(delay) {
    clearTimeout(hoverTimer);
    hoverTimer = setTimeout(function () {
      if (!altDown) return;
      var w = wordAt(mouse.x, mouse.y);
      if (!w) return;
      if (!CFG.lookup) {
        // switched off for this site: say so once, with a way back, instead of silently ignoring Alt
        if (SITE_OFF && !offHinted) { offHinted = true; post({ t: 'lookup-off' }); }
        return;
      }
      if (!current || current.text.toLowerCase() !== w.text.toLowerCase()) lookup(w.text, w.rect);
    }, delay);
  }

  var WORD = /[\p{L}\p{M}\p{N}'’\-]/u;
  function wordAt(x, y) {
    if (x < 0 || !document.caretRangeFromPoint) return null;
    // a selection under the pointer wins: that's how you look up a phrase
    var sel = window.getSelection();
    if (sel && !sel.isCollapsed && sel.rangeCount) {
      var st = sel.toString().trim();
      var sr = sel.getRangeAt(0).getBoundingClientRect();
      if (st && st.length <= 60 && x >= sr.left && x <= sr.right && y >= sr.top && y <= sr.bottom) return { text: st, rect: sr };
    }
    var range = document.caretRangeFromPoint(x, y);
    if (!range) return null;
    var node = range.startContainer;
    if (!node || node.nodeType !== 3 || inCard(node.parentNode)) return null;
    var text = node.data, i = range.startOffset;
    if (i >= text.length || !WORD.test(text[i])) i--;
    if (i < 0 || !WORD.test(text[i])) return null;
    var s = i, e = i + 1;
    while (s > 0 && WORD.test(text[s - 1])) s--;
    while (e < text.length && WORD.test(text[e])) e++;
    var r = document.createRange();
    r.setStart(node, s); r.setEnd(node, e);
    var rect = r.getBoundingClientRect();
    if (x < rect.left - 3 || x > rect.right + 3 || y < rect.top - 3 || y > rect.bottom + 3) return null;
    var w = text.slice(s, e).replace(/^['’-]+|['’-]+$/g, '');
    if (w.length < 2 || /^\d+$/.test(w)) return null;
    return { text: w, rect: rect };
  }

  // ───────────── look-up: the card ─────────────

  wv.addEventListener('message', function (e) {
    var m = e.data;
    if (!m || typeof m !== 'object') return;
    if (m.t === 'lookup-result' && current && m.id === current.id) render(m);
    else if (m.t === 'lookup-sel' && m.text) lookup(m.text, { left: ctx.x, right: ctx.x, top: ctx.y - 10, bottom: ctx.y + 4 });
    else if (m.t === 'lookup-cancel') { altDown = false; clearTimeout(hoverTimer); hide(); linkTip(null); }
    else if (m.t === 'away') { pointerIn = false; altDown = false; clearTimeout(hoverTimer); linkTip(null); } // the pointer went to the strip
    else if (m.t === 'cosmetic-css' && m.selectors) addHiding(m.selectors);
    else if (m.t === 'fog') { var n = fog(); post({ t: 'fog-done', n: n }); }
    else if (m.t === 'dark') setDark(!!m.on);
    else if (m.t === 'media-load') mediaLoad(m.vid, m.at);
    else if (m.t === 'media-cmd') { if (!YTM || !YTM.cmd(m.a, m.v)) mediaCmd(m.a, m.v); }
    else if (m.t === 'ytm') { if (YTM) YTM.cfg(m); }
    else if (m.t === 'player') { if (PLAYER) { if ('motion' in m) PLAYER.motion(m.motion); if (m.cfg) PLAYER.set(m.cfg); if ('cover' in m) PLAYER.cover(m.cover === 'flip' ? null : m.cover); } }
    else if (m.t === 'duck') { duckK = Math.max(0.05, Math.min(2, +m.k || 1)); loud(mainMedia()); }
    else if (m.t === 'ytm-tr') { if (YTM) YTM.tr(m.id, m.texts); }
    else if (m.t === 'cfg') {
      CFG.lookup = !!m.lookup && !OURS; SITE_OFF = !!m.siteOff && !OURS; CFG.dbl = !!m.dbl;
      if (m.media) CFG.media = m.media;
      if ('gestures' in m) GEST = m.gestures || null;
      if ('myGestures' in m) MINE = m.myGestures || [];
      if ('joy' in m) CFG.joy = m.joy;
      if ('trail' in m) CFG.trail = m.trail;
      if ('selColor' in m) CFG.selColor = m.selColor;
    }
    else if (m.t === 'alt') {
      if (m.down && (CFG.lookup || SITE_OFF) && pointerIn && !document.hasFocus()) { altDown = true; altRelayed = true; schedule(380); }
      else if (!m.down && altRelayed) { altDown = false; altRelayed = false; clearTimeout(hoverTimer); }
    }
    else if (m.t === 'theme') setTheme(m.value, m.accent, m.onAccent, m.skin, m.own);
    else if (m.t === 'soft') { soften(m.table || ''); if (m.tell) requestAnimationFrame(function () { requestAnimationFrame(function () { post({ t: 'soft-off' }); }); }); }
    else if (m.t === 'dim') dim(!!m.on);
    else if (m.t === 'tr-inplace') { if (m.on) trStart(m.to); else trStop(); }
    else if (m.t === 'tr-result') trResult(m.id, m.texts);
    else if (m.t === 'strike-show') { if (strikeShow) strikeShow(m.n, true); } // the code pressed in the command bar
    else if (m.t === 'shot-pick') { trailDrop(); shotPick(m.token, !!m.raven); } // no line in the picture
    else if (m.t === 'dl-token') dlToken(m.token, m.folder);
    else if (m.t === 'dl-folder') dlFolder(m.folder);
    else if (m.t === 'dl-progress') dlProgress(m);
    else if (m.t === 'joy-cfg') { CFG.joy = m.joy; }
  });

  function lookup(text, rect) {
    text = String(text).replace(/\s+/g, ' ').trim();
    if (!text) return;
    current = { id: ++seq, text: text, rect: rect };
    ensureHost();
    card.innerHTML = '';
    card.appendChild(head(text, '', ''));
    var load = el('div', 'loading');
    load.appendChild(el('i')); load.appendChild(el('i')); load.appendChild(el('i'));
    card.appendChild(load);
    show(rect);
    post({ t: 'lookup', id: current.id, text: text });
  }

  function render(m) {
    card.innerHTML = '';
    card.appendChild(head(m.word || current.text, m.phonetic || '', m.source || ''));
    var any = false;
    if (m.defs && m.defs.length) {
      any = true;
      var list = el('div', 'defs');
      m.defs.forEach(function (d) {
        var row = el('div', 'def');
        if (d.pos) row.appendChild(el('span', 'pos', d.pos));
        row.appendChild(el('span', 'txt', d.text));
        if (d.example) row.appendChild(el('div', 'ex', '“' + d.example + '”'));
        list.appendChild(row);
      });
      card.appendChild(list);
    }
    if (m.summary) {
      any = true;
      var sum = el('div', 'sum');
      sum.appendChild(el('p', null, m.summary));
      if (m.summaryUrl) {
        var a = el('a', 'more', L('Wikipedia ›'));
        a.href = m.summaryUrl; a.target = '_blank'; a.rel = 'noopener';
        sum.appendChild(a);
      }
      card.appendChild(sum);
    }
    if (!any) card.appendChild(el('div', 'none', L('No definition found.')));
    if (m.translation) {
      var tr = el('div', 'tr');
      var line = el('div', 'trline');
      line.appendChild(el('span', 'lang', m.tlang || 'UA'));
      line.appendChild(el('span', 'trword', m.translation));
      tr.appendChild(line);
      if (m.explainTr) tr.appendChild(el('div', 'trexp', m.explainTr));
      card.appendChild(tr);
    }
    var acts = el('div', 'acts');
    var ask = el('button', 'act', L('Ask {1}', CFG.aiName || 'Claude'));
    ask.addEventListener('click', function () { post({ t: 'claude', text: current.text }); hide(); });
    var search = el('button', 'act', L('Search'));
    search.addEventListener('click', function () { post({ t: 'search', text: current.text }); hide(); });
    acts.appendChild(ask); acts.appendChild(search);
    card.appendChild(acts);
    show(current.rect);
  }

  function head(word, phon, source) {
    var h = el('div', 'head');
    var w = el('div', 'word', word);
    if (phon) w.appendChild(el('span', 'phon', phon));
    h.appendChild(w);
    if (source) h.appendChild(el('span', 'src', source));
    var x = el('button', 'x', '×');
    x.title = L('Close (Esc)');
    x.addEventListener('click', hide);
    h.appendChild(x);
    return h;
  }

  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }

  function show(rect) {
    host.style.display = 'block';
    card.style.visibility = 'hidden';
    card.style.left = '0px'; card.style.top = '0px';
    var w = card.offsetWidth, h = card.offsetHeight;
    var vw = window.innerWidth, vh = window.innerHeight;
    var left = Math.max(10, Math.min(rect.left, vw - w - 10));
    var top = rect.bottom + 8;
    if (top + h > vh - 8 && rect.top - h - 8 > 8) top = rect.top - h - 8;
    top = Math.max(8, Math.min(top, vh - h - 8));
    card.style.left = left + 'px'; card.style.top = top + 'px';
    card.style.visibility = 'visible';
  }

  function hide() {
    current = null;
    if (host) host.style.display = 'none';
  }

  var fontsLoaded = false;
  function loadFonts() {
    if (fontsLoaded || !window.FontFace || !CFG.fontBase) return;
    fontsLoaded = true;
    [['SidearmRead', 'Sourcerer-Regular.ttf', '400'], ['SidearmRead', 'Sourcerer-Bold.ttf', '700'],
     ['SidearmText', 'NV_Bitter-Regular.ttf', '400'], ['SidearmText', 'NV_Bitter-Bold.ttf', '700'],
     ['SidearmLabel', 'NV_Jost-Bold.ttf', '700']].forEach(function (f) {
      try {
        var face = new FontFace(f[0], 'url(' + CFG.fontBase + f[1] + ')', { weight: f[2] });
        document.fonts.add(face);
        face.load().catch(function () {});
      } catch (e) {}
    });
  }

  function ensureHost() {
    if (host && host.isConnected) { card = root.querySelector('.card'); return; }
    loadFonts();
    host = document.createElement('sidearm-lookup');
    host.style.cssText = 'all:initial;position:fixed;inset:0 auto auto 0;width:0;height:0;z-index:2147483647;display:none;';
    root = host.attachShadow({ mode: 'closed' });
    if (CFG.accent) { host.style.setProperty('--acc', CFG.accent); host.style.setProperty('--ink', CFG.onAccent || '#17120a'); }
    cardCss = document.createElement('style');
    cardCss.textContent = cardStyle();
    root.appendChild(cardCss);
    card = el('div', 'card');
    root.appendChild(card);
    (document.documentElement || document.body).appendChild(host);
  }

  var cardCss = null;
  function cardStyle() {
    var p = PAL();
    return ':host{--bg:' + p.bg + ';--fg:' + p.fg + ';--ln:' + p.ln + ';--ln2:' + p.ln2 + ';--dim:' + p.dim + ';--fnt:' + p.fnt + ';--acc:' + p.acc + ';--ink:' + p.ink + ';--sk1:' + p.rs + ';--sk2:' + p.sk2 + ';--tx2:' + p.tx2 + '}' + CSS;
  }
  var CSS = [
    '.card{position:fixed;width:min(380px,calc(100vw - 20px));max-height:min(440px,calc(100vh - 16px));overflow:auto;',
    'background:var(--bg);color:var(--fg);border:1px solid var(--ln);border-radius:10px;padding:14px 16px 12px;',
    'box-shadow:0 18px 44px rgba(0,0,0,.55),0 0 0 1px rgba(0,0,0,.3);font:15px/1.5 SidearmRead,"Sourcerer",Georgia,serif;',
    'text-align:left;letter-spacing:normal;text-transform:none;animation:pop .14s ease-out;box-sizing:border-box}',
    '.card::before{content:"";position:absolute;left:-1px;top:-1px;width:12px;height:12px;border-left:2px solid var(--acc);border-top:2px solid var(--acc);border-top-left-radius:10px}',
    '@keyframes pop{from{opacity:0;transform:translateY(4px)}}',
    '.head{display:flex;align-items:baseline;gap:10px;margin-bottom:8px}',
    '.word{flex:1;min-width:0;font:700 21px/1.2 SidearmRead,Georgia,serif;overflow-wrap:anywhere}',
    '.phon{margin-left:10px;font:400 13px/1 Consolas,monospace;color:var(--dim)}',
    '.src{font:700 10.5px/1 SidearmLabel,"Segoe UI",sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--fnt)}',
    '.x{all:unset;cursor:pointer;color:var(--dim);font:20px/1 "Segoe UI",sans-serif;padding:0 2px;margin-left:2px}.x:hover{color:var(--fg)}',
    '.defs{display:grid;gap:9px}',
    '.pos{display:inline-block;margin-right:8px;padding:2px 6px 1px;border:1px solid var(--acc);border-radius:3px;',
    'font:700 10.5px/1.3 SidearmLabel,"Segoe UI",sans-serif;letter-spacing:.14em;text-transform:uppercase;color:var(--acc);vertical-align:2px}',
    '.ex{margin-top:3px;color:var(--dim);font-style:italic;font-size:14px}',
    '.sum p{margin:0;display:-webkit-box;-webkit-line-clamp:7;-webkit-box-orient:vertical;overflow:hidden}',
    '.more{display:inline-block;margin-top:6px;color:var(--acc);text-decoration:none;font:600 13px/1 SidearmText,"Segoe UI",sans-serif}.more:hover{text-decoration:underline}',
    '.none{color:var(--dim);font-style:italic}',
    '.tr{margin-top:12px;padding-top:11px;border-top:1px solid var(--ln2)}',
    '.trline{display:flex;align-items:baseline;gap:10px}',
    '.lang{flex:none;padding:3px 6px 2px;border-radius:3px;background:var(--acc);color:var(--ink);font:700 11px/1.2 SidearmLabel,"Segoe UI",sans-serif;letter-spacing:.12em}',
    '.trword{font:700 17px/1.35 SidearmText,"Segoe UI",sans-serif;overflow-wrap:anywhere}',
    '.trexp{margin-top:5px;color:var(--tx2);font:14px/1.45 SidearmText,"Segoe UI",sans-serif}',
    '.acts{display:flex;gap:8px;margin-top:12px}',
    '.act{all:unset;cursor:pointer;padding:6px 10px 5px;border:1px solid var(--ln);border-radius:5px;color:var(--dim);',
    'font:700 11px/1 SidearmLabel,"Segoe UI",sans-serif;letter-spacing:.14em;text-transform:uppercase}',
    '.act:hover{color:var(--fg);border-color:var(--acc)}',
    '.loading{display:grid;gap:8px;padding:4px 0 6px}.loading i{display:block;height:10px;border-radius:5px;',
    'background:linear-gradient(90deg,var(--sk1),var(--sk2),var(--sk1));background-size:200% 100%;animation:sh 1s linear infinite}',
    '.loading i:nth-child(2){width:85%}.loading i:nth-child(3){width:60%}',
    '@keyframes sh{to{background-position:-200% 0}}'
  ].join('');

  // ───────────── hiding ad boxes and cookie banners ─────────────
  // The page tells the shell which classes and ids it uses; the shell answers with matching rules.

  var sheet = null, sentKeys = new Set(), hidingCount = 0;
  function collectKeys(rootEl, out) {
    var els = rootEl.querySelectorAll ? rootEl.querySelectorAll('[id],[class]') : [];
    var add = function (el) {
      if (el.id && typeof el.id === 'string') { var k = '#' + el.id; if (!sentKeys.has(k)) { sentKeys.add(k); out.push(k); } }
      if (el.classList) for (var i = 0; i < el.classList.length; i++) {
        var c = '.' + el.classList[i]; if (!sentKeys.has(c)) { sentKeys.add(c); out.push(c); }
      }
    };
    if (rootEl.nodeType === 1) add(rootEl);
    for (var i = 0; i < els.length && out.length < 6000; i++) add(els[i]);
    return out;
  }
  function addHiding(selectors) {
    try {
      if (!sheet) sheet = new CSSStyleSheet();
      if (document.adoptedStyleSheets.indexOf(sheet) < 0) document.adoptedStyleSheets = document.adoptedStyleSheets.concat([sheet]);
      for (var i = 0; i < selectors.length; i++) {
        try { sheet.insertRule(selectors[i] + '{display:none!important}', sheet.cssRules.length); hidingCount++; } catch (e) {}
      }
    } catch (e) {}
  }
  if (CFG.adblock && !OURS) {
    var started = false;
    var start = function () {
      if (started || !document.documentElement) return;
      started = true;
      post({ t: 'cosmetic', first: true, keys: collectKeys(document, []) });
      // banners and ad slots that arrive later (most consent pop-ups do)
      var pending = [], timer = 0, stopAt = Date.now() + 30000;
      var mo = new MutationObserver(function (records) {
        if (Date.now() > stopAt) { mo.disconnect(); return; }
        for (var r = 0; r < records.length; r++) {
          var added = records[r].addedNodes;
          for (var a = 0; a < added.length; a++) if (added[a].nodeType === 1) collectKeys(added[a], pending);
          if (records[r].type === 'attributes' && records[r].target.nodeType === 1) collectKeys(records[r].target, pending);
        }
        if (pending.length && !timer) timer = setTimeout(function () {
          timer = 0;
          var keys = pending.splice(0, pending.length);
          if (keys.length) post({ t: 'cosmetic', first: false, keys: keys });
        }, 500);
      });
      mo.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'id'] });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
  }

  // ───────────── fog remover ─────────────
  // Overlays, blur, scroll locks and "read more" fades. Only reveals what the page already has.

  function fog() {
    var n = 0, vw = innerWidth, vh = innerHeight, area = vw * vh;
    var hide = function (el) { el.style.setProperty('display', 'none', 'important'); n++; };
    var all = document.body ? document.body.getElementsByTagName('*') : [];
    var limit = Math.min(all.length, 8000);
    var list = [];
    for (var i = 0; i < limit; i++) list.push(all[i]);
    for (var j = 0; j < list.length; j++) {
      var el = list[j];
      if (el === host) continue;
      var cs = getComputedStyle(el);
      if (cs.display === 'none') continue;
      if (cs.position === 'fixed' || cs.position === 'sticky') {
        var r = el.getBoundingClientRect();
        var w = Math.max(0, Math.min(r.right, vw) - Math.max(r.left, 0)), h = Math.max(0, Math.min(r.bottom, vh) - Math.max(r.top, 0));
        var z = parseInt(cs.zIndex, 10) || 0;
        // a curtain over the page, or a banner sitting on the lower part of it
        if (w * h > area * 0.3 || (w * h > area * 0.1 && z >= 10 && r.top > vh * 0.35)) { hide(el); continue; }
      }
      if ((cs.filter && cs.filter.indexOf('blur') >= 0) || (cs.backdropFilter && cs.backdropFilter !== 'none')) {
        el.style.setProperty('filter', 'none', 'important');
        el.style.setProperty('backdrop-filter', 'none', 'important');
        n++;
      }
      if (cs.overflowY === 'hidden' && el.clientHeight > 80 && el.scrollHeight > el.clientHeight + 60 && el.getElementsByTagName('p').length >= 2) {
        el.style.setProperty('max-height', 'none', 'important');
        el.style.setProperty('height', 'auto', 'important');
        el.style.setProperty('overflow', 'visible', 'important');
        n++;
      }
      if (cs.position === 'absolute' && cs.backgroundImage.indexOf('gradient') >= 0 && !el.querySelector('img,video') && (el.textContent || '').trim().length < 60) {
        var rr = el.getBoundingClientRect();
        if (rr.height > 30 && rr.height < 500) hide(el);
      }
    }
    [document.documentElement, document.body].forEach(function (e) {
      if (!e) return;
      var cs = getComputedStyle(e);
      if (cs.overflow === 'hidden' || cs.overflowY === 'hidden') { e.style.setProperty('overflow', 'auto', 'important'); e.style.setProperty('overflow-y', 'auto', 'important'); n++; }
      if (cs.position === 'fixed') { e.style.setProperty('position', 'static', 'important'); n++; }
      if (cs.userSelect === 'none') e.style.setProperty('user-select', 'text', 'important');
      if (cs.pointerEvents === 'none') e.style.setProperty('pointer-events', 'auto', 'important');
    });
    return n;
  }
  if (listed(CFG.fog) && !OURS) {
    var autoFog = function () {
      var n = fog();
      setTimeout(fog, 1500);
      setTimeout(fog, 4000);
      if (n) post({ t: 'fog-done', n: n, silent: true });
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', autoFog); else autoFog();
  }

  // ───────────── force dark ─────────────

  var darkSheet = null, darkOn = false;
  function setDark(on) {
    try {
      if (!darkSheet) {
        darkSheet = new CSSStyleSheet();
        darkSheet.replaceSync('html{filter:invert(.9) hue-rotate(180deg)!important;background:#fff!important}' +
          'img,video,picture,canvas,iframe,embed,object,svg image,[style*="background-image"]{filter:invert(1) hue-rotate(180deg)!important}');
      }
      var list = document.adoptedStyleSheets.filter(function (s) { return s !== darkSheet; });
      document.adoptedStyleSheets = on ? list.concat([darkSheet]) : list;
      darkOn = on; if (softTable) soften(softTable);
    } catch (e) {}
  }
  if (listed(CFG.dark) && !OURS) setDark(true);

  // ───────────── softer light tones on an HDR monitor (1.0, MainForm.Hdr.cs) ─────────────
  // The shell works out the curve (dark and middle tones stay, white ends lower) and an SVG filter on the root applies it.
  // On the root a filter leaves position: fixed alone. Dialogs and popovers live above the root, so they get their own;
  // a video on the whole window is above it too, and stays as it is. A screenshot takes the curve off for a moment.

  var softTable = '', softSheet = null, softSvg = null, softOwn = '', softWait = null;
  function softNode() {
    if (!softTable || softSvg && softSvg.isConnected) return;
    if (!document.body) { // nothing is painted before there is a body
      if (!softWait) { softWait = new MutationObserver(function () { if (document.body) { softWait.disconnect(); softWait = null; softNode(); } }); softWait.observe(document, { childList: true, subtree: true }); }
      return;
    }
    var ns = 'http://www.w3.org/2000/svg', f = document.createElementNS(ns, 'filter'), c = document.createElementNS(ns, 'feComponentTransfer');
    softSvg = document.createElementNS(ns, 'svg');
    softSvg.setAttribute('aria-hidden', 'true');
    softSvg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
    f.id = 'sidearm-soft';
    f.setAttribute('color-interpolation-filters', 'sRGB');
    // far past the root's own box: on a short page the white goes on below it
    f.setAttribute('filterUnits', 'userSpaceOnUse');
    ['x', 'y'].forEach(function (a) { f.setAttribute(a, '-1000000'); });
    ['width', 'height'].forEach(function (a) { f.setAttribute(a, '10000000'); });
    ['R', 'G', 'B'].forEach(function (k) { var n = document.createElementNS(ns, 'feFunc' + k); n.setAttribute('type', 'table'); c.appendChild(n); });
    f.appendChild(c); softSvg.appendChild(f);
    document.documentElement.appendChild(softSvg);
    softFill();
  }
  function softFill() { if (softSvg) softSvg.querySelectorAll('filter > * > *').forEach(function (n) { n.setAttribute('tableValues', softTable); }); }
  function soften(table) {
    try {
      softTable = table;
      var list = document.adoptedStyleSheets.filter(function (s) { return s !== softSheet; });
      if (!table) { document.adoptedStyleSheets = list; if (softSvg) softSvg.remove(); softSvg = null; return; }
      softNode(); softFill();
      if (!softSheet) softSheet = new CSSStyleSheet();
      var own = darkOn ? 'invert(.9) hue-rotate(180deg) ' : softOwn; // a page turned dark by a filter of its own stays so
      softSheet.replaceSync('html{filter:' + own + 'url(#sidearm-soft)!important}dialog:modal,[popover]:popover-open{filter:url(#sidearm-soft)}');
      document.adoptedStyleSheets = list.concat([softSheet]);
    } catch (e) {}
  }
  /** Once the page is there: its own dark filter on the root, and our pieces if its scripts threw them out. */
  function softCheck() {
    if (!softTable) return;
    var t = softTable; soften('');
    try { var f = getComputedStyle(document.documentElement).filter; softOwn = !darkOn && /invert/.test(f) && f.indexOf('sidearm-soft') < 0 ? f + ' ' : ''; } catch (e) {}
    soften(t);
  }
  if (CFG.soft) soften(CFG.soft);
  document.addEventListener('DOMContentLoaded', softCheck);
  window.addEventListener('load', function () { softCheck(); setTimeout(softCheck, 3000); });

  // an HDR video on the whole window: the shell takes its dark sheet away, that light is meant to be there
  function isHdrVideo(v) {
    try { var f = new VideoFrame(v), t = f.colorSpace && f.colorSpace.transfer; f.close(); return t === 'pq' || t === 'hlg'; } catch (e) { return false; } // protected or another site's: unknown
  }
  function hdrFilm() {
    var el = document.fullscreenElement, v = el && (el.tagName === 'VIDEO' ? el : el.querySelector('video'));
    post({ t: 'hdr-film', on: !!v && isHdrVideo(v) });
  }
  document.addEventListener('fullscreenchange', hdrFilm);
  document.addEventListener('playing', function () { if (document.fullscreenElement) hdrFilm(); }, true);


  // ───────────── page language, for translation offers ─────────────

  function guessLang(t) {
    var cyr = (t.match(/[а-яёіїєґ]/gi) || []).length, lat = (t.match(/[a-z]/gi) || []).length;
    if (cyr < 60 || cyr < lat) return ''; // Latin text could be any language: don't guess
    if ((t.match(/[іїєґ]/gi) || []).length >= 3) return 'uk';
    if ((t.match(/[ыэъё]/gi) || []).length >= 3) return 'ru';
    return '';
  }
  if (!OURS && !/\.translate\.goog$/i.test(location.hostname)) {
    var reportLang = function () {
      setTimeout(function () {
        var lang = (document.documentElement.getAttribute('lang') || '').trim();
        if (!lang) { var meta = document.querySelector('meta[http-equiv="content-language" i]'); if (meta) lang = meta.content || ''; }
        if (!lang && document.body) lang = guessLang((document.body.innerText || '').slice(0, 4000));
        post({ t: 'pagelang', lang: lang.toLowerCase().split(/[-_,;\s]/)[0] || '' });
      }, 300);
    };
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', reportLang); else reportLang();
  }

  // ───────────── video: tell the shell once, so it can offer Pop out (Alt+P) ─────────────

  if (!OURS) document.addEventListener('play', function (e) {
    if (e.target && e.target.tagName === 'VIDEO' && !window.__sidearmHasVideo) { window.__sidearmHasVideo = 1; post({ t: 'hasvideo' }); }
  }, true);

  // ───────────── where a link goes (0.8.1) ─────────────
  // Sidearm's own version of the address bubble at the bottom: in your color, and it goes away when the pointer
  // leaves the page for the strip or Sidearm is holstered (the engine's own bubble could stay stuck on screen).

  var tipHost = null, tipBox = null, tipFor = null;
  function linkTip(a) {
    if (!a) {
      tipFor = null;
      if (tipHost) tipHost.style.display = 'none';
      return;
    }
    var href = a.href;
    if (!href || !/^https?:/i.test(href) || OURS && /^https:\/\/sidearm\.example\//.test(href)) { linkTip(null); return; }
    if (!tipHost) {
      tipHost = document.createElement('sidearm-linktip');
      tipHost.style.cssText = 'all:initial;position:fixed;left:0;bottom:0;z-index:2147483646;pointer-events:none;display:none';
      var root = tipHost.attachShadow({ mode: 'closed' });
      // built node by node: YouTube and others enforce Trusted Types, where innerHTML throws and the tip never
      // got its box (1.0: "Cannot read properties of null (reading 'style')" on every link hover there)
      var st = document.createElement('style');
      st.textContent = '.t{max-width:min(620px,70vw);margin:0 0 6px 6px;padding:4px 10px 5px;border-radius:7px;font:12.5px/1.35 "Segoe UI",system-ui,sans-serif;' +
        'white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-shadow:0 2px 10px rgba(0,0,0,.35);border:1px solid}' +
        '.t b{font-weight:600}.r .t{margin:0 6px 6px 0}';
      tipBox = document.createElement('div'); tipBox.className = 't';
      root.appendChild(st); root.appendChild(tipBox);
      (document.documentElement || document).appendChild(tipHost);
    }
    if (tipFor === href && tipHost.style.display !== 'none') return;
    tipFor = href;
    var u; try { u = new URL(href); } catch (e) { linkTip(null); return; }
    var host = u.hostname.replace(/^www\./, ''), rest = '';
    try { rest = decodeURI(u.pathname + u.search + u.hash); } catch (e) { rest = u.pathname + u.search + u.hash; }
    if (rest === '/') rest = '';
    var pal = PAL(), acc = ACC();
    tipBox.style.background = pal.tip;
    tipBox.style.color = pal.tipInk;
    tipBox.style.borderColor = acc;
    tipBox.textContent = '';
    var hb = document.createElement('b'); hb.textContent = host; hb.style.color = acc;
    tipBox.appendChild(hb);
    tipBox.appendChild(document.createTextNode(rest));
    tipHost.style.display = 'block';
  }
  function linkFrom(t) { return t && t.closest ? t.closest('a[href]') : null; }
  window.addEventListener('mouseover', function (e) {
    if (sel && sel.on || shot || joy) return; // busy with the box, the screenshot or the joystick
    var a = linkFrom(e.target);
    if (!a) { if (tipFor) linkTip(null); return; }
    // keep out of the pointer's way: near the bottom-left corner the bubble moves to the right
    if (tipHost) {
      var right = e.clientX < 640 && e.clientY > innerHeight - 60;
      tipHost.style.left = right ? 'auto' : '0'; tipHost.style.right = right ? '0' : 'auto';
    }
    linkTip(a);
  }, true);
  window.addEventListener('mouseout', function (e) { if (!e.relatedTarget || !linkFrom(e.relatedTarget)) linkTip(null); }, true);
  ['scroll', 'mousedown', 'blur', 'pagehide'].forEach(function (ev) { window.addEventListener(ev, function () { linkTip(null); }, true); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) linkTip(null); });

  // ───────────── YouTube ads (0.8): mute, jump to the end, press Skip ─────────────
  // Filter lists can't stop these (they come from the same servers as the video), so with Sidearm's own blocker
  // the page script deals with them in the player instead. uBlock Origin Lite handles them itself, so this is off then.

  // A song at YouTube Music comes with two ads in front, a few seconds each time even when skipped: there they are
  // taken out of the player's answer before it reads it. Should songs stop starting because of that, it's given up.

  if (CFG.ytAds && /(^|\.)youtube\.com$/.test(location.hostname)) (function () {
    var mutedByUs = false, since = 0, watched = null;
    function step() {
      var player = document.querySelector('.html5-video-player');
      if (!player) return;
      if (player !== watched) { watched = player; new MutationObserver(step).observe(player, { attributes: true, attributeFilter: ['class'] }); }
      var video = player.querySelector('video');
      if (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting')) {
        if (!since) since = Date.now();
        if (video) {
          if (!video.muted) { video.muted = true; mutedByUs = true; }
          if (isFinite(video.duration) && video.duration > 0 && video.currentTime < video.duration - 0.2) {
            try { video.currentTime = video.duration - 0.1; } catch (e) {}
          }
        }
        var skip = player.querySelector('.ytp-ad-skip-button, .ytp-ad-skip-button-modern, .ytp-skip-ad-button, button[id^="skip-button"]');
        if (skip) skip.click();
      } else {
        if (since) { post({ t: 'yt-ad', ms: Date.now() - since }); since = 0; }
        if (mutedByUs && video) {
          mutedByUs = false;
          video.muted = false; // your own mute (Alt+M) is the tab's, not the video's, so it stays as it was
        }
      }
    }
    setInterval(step, 400); // also while Sidearm is away: the music goes on then, and so would the ads
    ['loadedmetadata', 'durationchange', 'playing'].forEach(function (ev) { document.addEventListener(ev, function (e) { if (e.target && e.target.tagName === 'VIDEO') step(); }, true); }); // the second ad, at once

    if (location.hostname !== 'music.youtube.com' || window !== top) return;
    var KEYS = ['adPlacements', 'adSlots', 'playerAds', 'adBreakHeartbeatParams'], OFF = 'sidearm.keepads', stuck = 0, checking = 0, told = false;
    function off() { try { return !!sessionStorage.getItem(OFF); } catch (e) { return false; } }
    function without(o) { var n = 0; KEYS.forEach(function (k) { if (o && k in o) { delete o[k]; n++; } }); return n; }
    /** Twice in a row a song that should play has no sound to play after 10 s: leave the answers alone until the tab is new. */
    function check() {
      clearTimeout(checking);
      checking = setTimeout(function () {
        var v = document.querySelector('.html5-video-player video');
        if (!v || v.paused || v.readyState >= 3 || navigator.onLine === false) { stuck = 0; return; }
        if (++stuck < 2) { check(); return; }
        try { sessionStorage.setItem(OFF, '1'); } catch (e) {}
        post({ t: 'yt-ad', gaveUp: true });
      }, 10000);
    }
    window.fetch = new Proxy(window.fetch, { apply: function (real, self, args) {
      var asked = Reflect.apply(real, self, args), url = '';
      try { url = new URL(args[0] && args[0].url || args[0], location.href).pathname; } catch (e) {}
      if (url !== '/youtubei/v1/player' || off()) return asked;
      return asked.then(function (res) {
        if (!res.ok) return res;
        return res.clone().text().then(function (text) {
          if (!/"(adPlacements|adSlots|playerAds)"/.test(text)) return res;
          var o = JSON.parse(text);
          if (!(without(o) + without(o.playerResponse))) return res;
          var clean = new Response(JSON.stringify(o), { status: res.status, statusText: res.statusText, headers: res.headers });
          Object.defineProperty(clean, 'url', { value: res.url });
          if (!told) { told = true; post({ t: 'yt-ad', taken: true }); }
          check();
          return clean;
        }).catch(function () { return res; });
      });
    } });
  })();

  // ───────────── translation in place: the words change, the page stays the real site ─────────────
  // Text goes to the shell in batches (it asks Google Translate); originals are kept so it can switch back.

  var TR = null; // { to, orig: Map(node → text), queue, busy, seq, pending, obs, n, timer }
  var TR_SKIP = 'script,style,noscript,code,pre,kbd,samp,textarea,input,select,svg,math,[contenteditable=""],[contenteditable="true"],.notranslate,[translate="no"]';
  function trWanted(n) {
    var v = n.nodeValue;
    if (!v || v.length < 2 || !/[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF\u0590-\u06FF\u3040-\u30FF\u4E00-\u9FFF\uAC00-\uD7AF]{2}/.test(v)) return false;
    var p = n.parentElement;
    if (!p || (host && (p === host || host.contains(p))) || p.closest(TR_SKIP)) return false;
    return !TR.orig.has(n);
  }
  function trCollect(root, out) {
    if (!root) return;
    if (root.nodeType === 3) { if (trWanted(root)) out.push(root); return; }
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), n;
    while ((n = w.nextNode())) if (trWanted(n)) out.push(n);
  }
  function trStart(to) {
    if (TR) return;
    TR = { to: to, orig: new Map(), queue: [], busy: false, seq: 0, pending: {}, n: 0, failed: false };
    var nodes = [];
    trCollect(document.body, nodes);
    // what you can see goes first
    var vh = innerHeight * 2;
    var near = [], far = [];
    nodes.forEach(function (n) {
      var r = n.parentElement.getBoundingClientRect();
      (r.bottom > -50 && r.top < vh ? near : far).push(n);
    });
    TR.queue = near.concat(far);
    TR.obs = new MutationObserver(function (records) {
      if (!TR) return;
      var add = [];
      records.forEach(function (r) {
        if (r.type === 'characterData') { if (!TR.self && r.target.nodeType === 3 && !TR.orig.has(r.target) && trWanted(r.target)) add.push(r.target); }
        else r.addedNodes.forEach(function (n) { trCollect(n, add); });
      });
      if (add.length) { TR.queue = TR.queue.concat(add); trPump(); }
    });
    TR.obs.observe(document.body, { childList: true, subtree: true, characterData: true });
    post({ t: 'tr-state', on: true, n: 0 });
    trPump();
  }
  function trPump() {
    if (!TR || TR.busy) return;
    var batch = [], texts = [], chars = 0;
    while (TR.queue.length && batch.length < 40 && chars < 2500) {
      var n = TR.queue.shift();
      if (!n.isConnected || TR.orig.has(n)) continue;
      var core = n.nodeValue.trim();
      if (!core) continue;
      batch.push(n); texts.push(core); chars += core.length;
    }
    if (!batch.length) return;
    TR.busy = true;
    var id = ++TR.seq;
    TR.pending[id] = batch;
    post({ t: 'tr-batch', id: id, texts: texts });
    TR.timer = setTimeout(function () { if (TR && TR.pending[id]) trResult(id, null); }, 20000);
  }
  function trResult(id, texts) {
    if (!TR || !TR.pending[id]) return;
    clearTimeout(TR.timer);
    var batch = TR.pending[id];
    delete TR.pending[id];
    TR.busy = false;
    if (!texts) {
      if (!TR.failed) { TR.failed = true; post({ t: 'tr-state', on: true, n: TR.n, failed: true }); }
      return;
    }
    TR.self = true;
    batch.forEach(function (n, i) {
      var tr = texts[i];
      if (!tr || !n.isConnected) return;
      var v = n.nodeValue, lead = v.match(/^\s*/)[0], trail = v.match(/\s*$/)[0];
      TR.orig.set(n, v);
      n.nodeValue = lead + tr + trail;
      TR.n++;
    });
    TR.self = false;
    setTimeout(trPump, 60); // gently: Google rate-limits busy clients
  }
  function trStop() {
    if (!TR) return;
    if (TR.obs) TR.obs.disconnect();
    clearTimeout(TR.timer);
    TR.orig.forEach(function (v, n) { if (n.isConnected) n.nodeValue = v; });
    TR = null;
    post({ t: 'tr-state', on: false });
  }

  // ───────────── mouse gestures: hold the right button and flick ─────────────
  // Measured as a short stroke from where you pressed, so they work the same in a small window.
  // A plain right-click (under 40 px of travel) still opens the normal menu.

  var GEST = CFG.gestures || null, MINE = CFG.myGestures || [], gs = null, eatMenu = 0, gHost = null, gTrail = null, gLbl = null, gHideTimer = 0;
  var GNAME = { back: L('Back'), forward: L('Forward'), close: L('Close / holster'), top: L('Top of page'), bottom: L('Bottom of page'),
    reload: L('Reload'), zen: L('Open in {1}', CFG.browserName || 'Zen'), zenPrivate: L('{1} private window', CFG.browserName || 'Zen'),
    closeTab: L('Close tab'), newTab: L('New tab'), reopen: L('Reopen closed tab'), home: L('Start page'),
    popPage: L('Pop out page'), shot: L('Screenshot'), draw: L('Draw'), clips: L('Clipboard history'), send: L('Send to a friend'),
    raven: CFG.ravenTitle || 'Raven', ghost: L('Ghost mode'), joystick: L('Scroll joystick'), mute: L('Sound on / off'),
    reader: L('Reader view'), translate: L('Translate the page') };
  var ARROW = { L: '←', R: '→', U: '↑', D: '↓' };
  var SHAPE = { circle: '↻', circleBack: '↺', square: '□', triangle: '△', check: '✓', z: 'Z', zigzag: '〰' };
  function gestureAction(dirs) { var a = GEST && GEST[dirs]; return a && GNAME[a] ? a : null; }

  /**
   * 0.9.5: what a stroke means. A short flick in one or two directions is a direction gesture (as before); a drawn
   * shape (circle, square, triangle, ✓, Z, a wave, or one of your own) wins when it's clearly a shape.
   */
  function classify(g) {
    var dirA = gestureAction(g.dirs), shape = null, shapeA = null;
    try { shape = SidearmShapes.recognize(g.raw, MINE); } catch (e) {}
    if (shape && shape.score >= 0.8) {
      if (shape.custom) MINE.forEach(function (m) { if (m.name === shape.name && GNAME[m.action]) shapeA = m.action; });
      else shapeA = GEST && GNAME[GEST['@' + shape.name]] ? GEST['@' + shape.name] : null;
    }
    var arrows = g.dirs.split('').map(function (d) { return ARROW[d]; }).join('');
    if (dirA && g.dirs.length <= 2 && (!shapeA || shape.score < 0.86)) return { a: dirA, sign: arrows };
    if (shapeA) return { a: shapeA, sign: shape.custom ? '✦ ' + shape.name : SHAPE[shape.name] || '✦', shape: shape.custom ? '' : shape.name };
    if (dirA) return { a: dirA, sign: arrows };
    return { a: null, sign: shape && shape.score >= 0.8 ? (shape.custom ? '✦ ' + shape.name : SHAPE[shape.name]) : arrows };
  }

  (function () {
    onButton('down', function (e) {
      if (!GEST || e.button !== 2 || viewer || joy) { gs = null; return; }
      gs = { x: e.clientX, y: e.clientY, ax: e.clientX, ay: e.clientY, dirs: '', raw: [[e.clientX, e.clientY]], on: false, at: 0 };
    });
    onMouseMove(function (e) {
      if (!gs) return;
      if (!(e.buttons & 2)) { gs = null; trailEnd(0); return; }
      var x = e.clientX, y = e.clientY, dx = x - gs.ax, dy = y - gs.ay;
      if (dx * dx + dy * dy >= 900) { // every 30 px of travel counts as one direction
        var d = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U');
        if (gs.dirs.slice(-1) !== d && gs.dirs.length < 8) gs.dirs += d;
        gs.ax = x; gs.ay = y;
      }
      if (gs.raw.length < 600) gs.raw.push([x, y]);
      if (!gs.on && Math.abs(x - gs.x) + Math.abs(y - gs.y) >= 40) gs.on = true;
      if (gs.on) trailDraw(x, y);
    });
    onButton('up', function (e, eat) {
      if (e.button !== 2 || !gs) return;
      var g = gs;
      gs = null;
      if (!g.on) return; // a plain right-click: the menu opens as usual
      eat();
      eatMenu = Date.now() + 800;
      var c = classify(g);
      trailEnd(c.a ? 420 : 300, c.a, c.shape);
      if (c.a) runGesture(c.a, g.x, g.y);
    });
    window.addEventListener('contextmenu', function (e) {
      if (eatMenu > Date.now() || (gs && gs.on)) { e.preventDefault(); e.stopPropagation(); eatMenu = 0; }
    }, true);
    window.addEventListener('blur', function () { gs = null; trailEnd(0); });
  })();

  function runGesture(a, x, y) {
    if (a === 'joystick') { joyStart(x, y, 'toggle'); return; }
    if (a === 'top' || a === 'bottom') {
      var inner = scrollableAt(x, y), top = a === 'top';
      [inner, document.scrollingElement || document.documentElement].forEach(function (n) {
        if (n) try { n.scrollTo({ top: top ? 0 : n.scrollHeight, behavior: 'smooth' }); } catch (err) {}
      });
      return;
    }
    post({ t: 'gesture', a: a });
  }
  function scrollableAt(x, y) {
    var n = document.elementFromPoint(x, y);
    while (n && n !== document.body && n !== document.documentElement) {
      var cs = getComputedStyle(n);
      if (/(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 10) return n;
      n = n.parentElement;
    }
    return null;
  }

  /** Is the page bright where the line starts? The first solid background under it; a big picture counts as dark, a bare page as white. */
  function brightUnder(x, y) {
    try {
      for (var n = document.elementFromPoint(x, y); n; n = n.parentElement) {
        if (/^(img|video|canvas)$/i.test(n.tagName) && n.offsetWidth * n.offsetHeight > innerWidth * innerHeight / 2) return false; // it covers most of the window
        var c = (getComputedStyle(n).backgroundColor.match(/^rgba?\(([^)]+)\)/) || ['', ''])[1].split(/[ ,\/]+/).map(Number);
        if (c.length >= 3 && (c.length < 4 || c[3] > 0.5)) return c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11 > 140;
      }
      return !/dark/.test(getComputedStyle(document.documentElement).colorScheme) || !matchMedia('(prefers-color-scheme: dark)').matches;
    } catch (e) { return false; }
  }
  /** Takes the line and its label away at once. */
  function trailDrop() {
    clearTimeout(gHideTimer); gHideTimer = 0;
    var t = gTrail, h = gHost;
    gTrail = gHost = gLbl = null;
    if (t) t.stop();
    if (h) h.remove();
  }

  // The line itself is ui/gesture-trail.js; it gets the same points, but only to draw them: gs.raw stays as the hand made it.
  function trailDraw(x, y) {
    if (!gs.drawn || !gHost || !gHost.isConnected) {
      trailDrop(); // the last gesture may still be fading
      gs.drawn = true;
      loadFonts();
      gHost = document.createElement('sidearm-gesture');
      gHost.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;pointer-events:none;display:block;';
      var r = gHost.attachShadow({ mode: 'closed' });
      var pal = PAL();
      r.innerHTML = '<style>' +
        '.l{position:fixed;z-index:1;padding:7px 11px 6px;border-radius:6px;white-space:nowrap;' +
        'background:' + pal.bg + ';color:' + pal.fg + ';border:1px solid ' + pal.ln + ';' +
        'box-shadow:0 8px 24px rgba(0,0,0,.35);font:700 12px/1 SidearmLabel,"Segoe UI",sans-serif;letter-spacing:.12em;text-transform:uppercase}' +
        '.l b{color:' + ACC() + ';font:700 15px/1 "Segoe UI",sans-serif;letter-spacing:.1em;margin-right:8px}' +
        '.l.none{opacity:.6}.l.done{transition:opacity .25s .15s;opacity:0}' +
        '</style><div class="l"></div>';
      gLbl = r.querySelector('.l');
      (document.documentElement || document.body).appendChild(gHost);
      var T = CFG.trail || {};
      gTrail = SidearmTrail.start(r, { look: T.look, color: ACC(), color2: T.color2, light: brightUnder(gs.x, gs.y), motion: T.motion, gone: trailGone.bind(null, gHost) });
      gs.raw.slice(0, -1).forEach(function (p) { gTrail.move(p[0], p[1]); });
    }
    gTrail.move(x, y);
    // recognizing a shape on every move is wasted work: a few times a second is plenty for the label
    var now = Date.now();
    if (!gs.c || now - gs.at > 90) { gs.c = classify(gs); gs.at = now; }
    var a = gs.c.a;
    gLbl.className = 'l' + (a ? '' : ' none');
    gLbl.innerHTML = '';
    var arrows = document.createElement('b');
    arrows.textContent = gs.c.sign;
    gLbl.appendChild(arrows);
    gLbl.appendChild(document.createTextNode(a ? GNAME[a] : L('No gesture')));
    var lx = Math.min(x + 18, innerWidth - gLbl.offsetWidth - 8), ly = Math.min(y + 18, innerHeight - 36);
    gLbl.style.left = Math.max(8, lx) + 'px'; gLbl.style.top = Math.max(8, ly) + 'px';
  }
  function trailGone(h) { if (h === gHost && gLbl && getComputedStyle(gLbl).opacity === '0') trailDrop(); } // the finish has played and the label is gone
  function trailEnd(delay, done, shape) {
    if (!gHost) return;
    if (!delay) { trailDrop(); return; }
    if (gLbl && done) gLbl.className = 'l done';
    else if (gLbl) gLbl.className = 'l none done';
    clearTimeout(gHideTimer);
    gHideTimer = setTimeout(function () { gHideTimer = 0; if (!gTrail || gTrail.state().gone) trailDrop(); else gHideTimer = setTimeout(trailDrop, 1500); }, delay); // a hidden tab draws no frames, so the finish may never play
    if (gTrail) gTrail.end(!!done, shape);
  }


  // ───────────── 0.9.5: the scroll joystick (middle button) ─────────────
  // Hold the middle button and move away from where you pressed: the further, the faster (both ways at once).
  // A short click leaves it on until the next click or Esc. The wheel changes the speed while it's on.

  var joy = null, joyEat = 0;
  function joyCfg() { return CFG.joy || null; }
  onButton('down', function (e, eat) {
    if (joy) {
      // any button ends it; the click itself goes nowhere
      eat();
      if (e.button === 1) joyEat = Date.now() + 600;
      if (joy.mode === 'toggle' || e.button !== 1) { joyStop(); eatNextClick(e.button); }
      return;
    }
    var J = joyCfg();
    if (e.button !== 1 || !J || !J.on || viewer || typing(e.target)) return;
    if (linkOf(e.target) && CFG.middleGlance) return; // a link: the Glance, as always
    if (e.target && e.target.closest && e.target.closest('video, iframe, embed, object')) return;
    if (e.target && e.target.closest && e.target.closest('canvas') && !mapAt(e.target, e.clientX, e.clientY)) return; // a game or a drawing app
    eat(); // the engine's own autoscroll doesn't start, and the page doesn't pan
    joyStart(e.clientX, e.clientY, 'hold');
  });
  onButton('up', function (e, eat) {
    if (!joy || e.button !== 1) return;
    eat();
    joyEat = Date.now() + 600;
    if (joy.mode === 'hold') {
      var moved = Math.abs(joy.mx - joy.x) + Math.abs(joy.my - joy.y);
      if (Date.now() - joy.t0 < 350 && moved < 10) joy.mode = 'toggle'; // a click: stays on
      else joyStop();
    }
  });
  function eatNextClick(button) {
    var ev = button === 0 ? 'click' : button === 2 ? 'contextmenu' : 'auxclick';
    var eat = function (e) { e.preventDefault(); e.stopPropagation(); window.removeEventListener(ev, eat, true); };
    window.addEventListener(ev, eat, true);
    setTimeout(function () { window.removeEventListener(ev, eat, true); }, 700);
  }
  window.addEventListener('keydown', function (e) {
    if (joy && e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); joyStop(); return; }
    var J = joyCfg();
    if (!J || !J.on || !J.key || e.repeat || typing(e.target)) return;
    var k = J.key, hit = k === 'CapsLock' ? e.key === 'CapsLock' : k === 'F2' ? e.key === 'F2'
      : k === 'Alt+J' ? e.altKey && !e.ctrlKey && e.code === 'KeyJ' : k === 'Alt+Q' ? e.altKey && !e.ctrlKey && e.code === 'KeyQ' : false;
    if (!hit) return;
    e.preventDefault(); e.stopPropagation();
    if (joy) joyStop();
    else joyStart(mouse.x >= 0 ? mouse.x : innerWidth / 2, mouse.y >= 0 ? mouse.y : innerHeight / 2, 'toggle');
  }, true);
  window.addEventListener('blur', function () { if (joy && joy.mode === 'hold') joyStop(); });

  // 0.9.8: a web map doesn't scroll, it pans by dragging. There the joystick drags the map instead: a left-button
  // drag that it makes itself on the map, moving by what it would have scrolled. The real mouse stays with the
  // joystick (its moves don't reach the page until it ends).
  var MAPS = '.leaflet-container, .ol-viewport, .mapboxgl-map, .maplibregl-map, .gm-style, .esri-view, .cesium-widget, [class*="map-container" i], [id="map" i]';
  function mapAt(t, x, y) {
    var m = t && t.closest ? t.closest(MAPS) : null;
    if (m) return m;
    // no known map: a canvas that covers most of a page that doesn't scroll (a game map, a viewer)
    if (!t || !t.closest || !t.closest('canvas') || pageScrolls()) return null;
    var r = t.getBoundingClientRect();
    return r.width * r.height > innerWidth * innerHeight * 0.5 ? t : null;
  }
  function pageScrolls() {
    var d = document.scrollingElement || document.documentElement, b = document.body;
    var hidden = function (el) { var cs = el && getComputedStyle(el); return !cs || cs.overflowY === 'hidden' || cs.overflowY === 'clip'; };
    return d.scrollHeight > d.clientHeight + 4 && !(hidden(d) || hidden(b)) || d.scrollWidth > d.clientWidth + 4 && !hidden(d);
  }
  function synthDrag(p, kind, x, y) {
    var o = { bubbles: true, cancelable: true, composed: true, view: window, clientX: x, clientY: y,
      screenX: x + (window.screenX || 0), screenY: y + (window.screenY || 0), button: 0, buttons: kind === 'up' ? 0 : 1 };
    var pe = { pointerId: 1, pointerType: 'mouse', isPrimary: true, width: 1, height: 1, pressure: kind === 'up' ? 0 : 0.5 };
    for (var k in o) pe[k] = o[k];
    var el = p.el.isConnected ? p.el : document.elementFromPoint(p.x0, p.y0) || document.body;
    try {
      el.dispatchEvent(new PointerEvent('pointer' + kind, pe));
      el.dispatchEvent(new MouseEvent('mouse' + kind, o));
    } catch (e) {}
  }
  function panBy(sx, sy) {
    var p = joy.pan;
    if (!p.down) { synthDrag(p, 'down', p.px, p.py); p.down = true; }
    p.px -= sx; p.py -= sy; // dragging the map up shows what's below
    synthDrag(p, 'move', p.px, p.py);
  }
  function panEnd() {
    var p = joy && joy.pan;
    if (!p || !p.down) return;
    p.down = false;
    synthDrag(p, 'up', p.px, p.py); // a made-up press and release make no click
  }
  // while the joystick drags a map, the real mouse is the joystick's alone
  ['pointermove', 'mousemove'].forEach(function (ev) {
    window.addEventListener(ev, function (e) {
      if (!joy || !joy.pan || !e.isTrusted) return;
      joy.mx = e.clientX; joy.my = e.clientY;
      e.stopImmediatePropagation();
    }, true);
  });

  function scrollTargets(x, y) {
    var ys = null, xs = null, n = document.elementFromPoint(x, y);
    while (n && n !== document.body && n !== document.documentElement) {
      var cs = getComputedStyle(n);
      if (!ys && /(auto|scroll)/.test(cs.overflowY) && n.scrollHeight > n.clientHeight + 4) ys = n;
      if (!xs && /(auto|scroll)/.test(cs.overflowX) && n.scrollWidth > n.clientWidth + 4) xs = n;
      if (ys && xs) break;
      n = n.parentElement;
    }
    var doc = document.scrollingElement || document.documentElement;
    return { y: ys || doc, x: xs || doc };
  }

  function joyStart(x, y, mode) {
    if (joy) joyStop();
    var J = joyCfg() || { speed: 5 };
    var under = document.elementFromPoint(x, y), map = mapAt(under, x, y);
    if (!map && under && !pageScrolls()) { // nothing scrolls here at all: a full-page map without a known name
      var ts = scrollTargets(x, y), d = document.scrollingElement || document.documentElement;
      if (ts.y === d && ts.x === d) map = under;
    }
    joy = { x: x, y: y, mx: x, my: y, mode: mode, t0: Date.now(), last: 0, speed: J.speed || 5, tgt: scrollTargets(x, y), fx: 0, fy: 0, raf: 0, shown: 0,
      pan: map ? { el: under, x0: x, y0: y, px: x, py: y, down: false } : null };
    loadFonts();
    var host = document.createElement('sidearm-joystick');
    host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;display:block;cursor:all-scroll;';
    var r = host.attachShadow({ mode: 'closed' });
    var acc = ACC(), pal = PAL();
    r.innerHTML = '<style>' +
      '.j{position:fixed;width:46px;height:46px;margin:-23px 0 0 -23px;pointer-events:none;filter:drop-shadow(0 2px 6px rgba(0,0,0,.45))}' +
      '.j svg{width:46px;height:46px;overflow:visible}' +
      '.ring{fill:' + pal.ring + ';stroke:' + acc + ';stroke-width:2}' +
      '.tick{stroke:' + acc + ';stroke-width:2.2;stroke-linecap:round}.dot{fill:' + acc + '}' +
      '.arrow{fill:' + acc + ';transition:opacity .12s}' +
      '.sp{position:fixed;padding:4px 8px 3px;margin:30px 0 0 -18px;border-radius:5px;pointer-events:none;opacity:0;transition:opacity .2s;' +
      'background:' + pal.bg + ';color:' + acc + ';border:1px solid ' + acc + ';font:700 12px/1 SidearmLabel,"Segoe UI",sans-serif;letter-spacing:.1em}' +
      '.sp.on{opacity:1}.toggle .ring{stroke-dasharray:4 3}' +
      '</style><div class="j"><svg viewBox="-23 -23 46 46">' +
      '<circle class="ring" r="15"/><line class="tick" x1="0" y1="-21" x2="0" y2="-11"/><line class="tick" x1="0" y1="11" x2="0" y2="21"/>' +
      '<line class="tick" x1="-21" y1="0" x2="-11" y2="0"/><line class="tick" x1="11" y1="0" x2="21" y2="0"/><circle class="dot" r="2.5"/>' +
      '<path class="arrow" d="M0 -8 L5 -2 L-5 -2 Z" opacity="0"/></svg></div><div class="sp"></div>';
    joy.host = host; joy.j = r.querySelector('.j'); joy.arrow = r.querySelector('.arrow'); joy.sp = r.querySelector('.sp');
    joy.j.style.left = x + 'px'; joy.j.style.top = y + 'px';
    joy.sp.style.left = x + 'px'; joy.sp.style.top = y + 'px';
    host.addEventListener('wheel', function (e) {
      e.preventDefault(); e.stopPropagation();
      if (!joy) return;
      joy.speed = Math.max(1, Math.min(10, joy.speed + (e.deltaY < 0 ? 1 : -1)));
      joy.sp.textContent = L('Speed {1}', joy.speed);
      joy.sp.classList.add('on');
      clearTimeout(joy.spTimer);
      joy.spTimer = setTimeout(function () { if (joy) joy.sp.classList.remove('on'); }, 900);
      if (CFG.joy) CFG.joy.speed = joy.speed;
      clearTimeout(joySaveTimer);
      joySaveTimer = setTimeout(function () { post({ t: 'joy-speed', v: CFG.joy ? CFG.joy.speed : 5 }); }, 800);
    }, { passive: false });
    host.addEventListener('mousemove', function (e) { if (joy) { joy.mx = e.clientX; joy.my = e.clientY; } });
    (document.documentElement || document.body).appendChild(host);
    joy.raf = requestAnimationFrame(joyTick);
  }
  var joySaveTimer = 0;
  window.addEventListener('mousemove', function (e) { if (joy && e.isTrusted) { joy.mx = e.clientX; joy.my = e.clientY; } }, true);
  onMouseMove(function (e) { if (joy) { joy.mx = e.clientX; joy.my = e.clientY; } }); // 0.9.8: also when the page cancelled the press

  function joyTick(t) {
    if (!joy) return;
    var dt = joy.last ? Math.min(50, t - joy.last) / 1000 : 0;
    joy.last = t;
    var dx = joy.mx - joy.x, dy = joy.my - joy.y, DEAD = 12, k = joy.speed * 0.17;
    var vx = Math.abs(dx) > DEAD ? Math.sign(dx) * Math.min(12000, Math.pow(Math.abs(dx) - DEAD, 1.5) * k) : 0;
    var vy = Math.abs(dy) > DEAD ? Math.sign(dy) * Math.min(12000, Math.pow(Math.abs(dy) - DEAD, 1.5) * k) : 0;
    joy.fx += vx * dt; joy.fy += vy * dt;
    var sx = Math.trunc(joy.fx), sy = Math.trunc(joy.fy);
    if (sx || sy) {
      joy.fx -= sx; joy.fy -= sy;
      if (joy.pan) panBy(sx, sy);
      else try {
        if (joy.tgt.y === joy.tgt.x) joy.tgt.y.scrollBy(sx, sy);
        else { if (sy) joy.tgt.y.scrollBy(0, sy); if (sx) joy.tgt.x.scrollBy(sx, 0); }
      } catch (e) {}
    }
    // the arrow points where it's going; the cursor says so too
    if (vx || vy) {
      var ang = Math.atan2(dy, dx) * 180 / Math.PI + 90;
      joy.arrow.setAttribute('transform', 'rotate(' + ang.toFixed(0) + ') translate(0 -9)');
      joy.arrow.setAttribute('opacity', '1');
      var c = Math.abs(dy) > Math.abs(dx) * 2 ? (dy < 0 ? 'n-resize' : 's-resize') : Math.abs(dx) > Math.abs(dy) * 2 ? (dx < 0 ? 'w-resize' : 'e-resize')
        : (dy < 0 ? (dx < 0 ? 'nw-resize' : 'ne-resize') : (dx < 0 ? 'sw-resize' : 'se-resize'));
      if (joy.cur !== c) { joy.cur = c; joy.host.style.cursor = c; }
    } else if (joy.cur !== 'all-scroll') { joy.cur = 'all-scroll'; joy.host.style.cursor = 'all-scroll'; joy.arrow.setAttribute('opacity', '0'); }
    joy.j.classList.toggle('toggle', joy.mode === 'toggle');
    joy.raf = requestAnimationFrame(joyTick);
  }

  function joyStop() {
    if (!joy) return;
    cancelAnimationFrame(joy.raf);
    clearTimeout(joy.spTimer);
    panEnd();
    if (joy.host) joy.host.remove();
    joy = null;
  }

  // ───────────── 0.9.5: the selection box (Alt + drag): download everything in it ─────────────

  var sel = null, selEat = 0;
  function selColor() { return CFG.selColor || ACC(); }
  function hexA(hex, a) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '');
    return m ? 'rgba(' + parseInt(m[1], 16) + ',' + parseInt(m[2], 16) + ',' + parseInt(m[3], 16) + ',' + a + ')' : 'rgba(212,162,76,' + a + ')';
  }
  /** The box from the design sketch: a light fill and four thick corner brackets. */
  function cornerBox(color) {
    var host = document.createElement('sidearm-select');
    host.style.cssText = 'all:initial;position:fixed;left:0;top:0;width:0;height:0;z-index:2147483646;pointer-events:none;display:block;';
    var r = host.attachShadow({ mode: 'closed' });
    r.innerHTML = '<style>.b{position:fixed;background:' + hexA(color, 0.2) + ';box-sizing:border-box}' +
      '.c{position:absolute;width:var(--l);height:var(--l);border:0 solid ' + color + '}' +
      '.tl{left:-2px;top:-2px;border-left-width:4px;border-top-width:4px}.tr{right:-2px;top:-2px;border-right-width:4px;border-top-width:4px}' +
      '.bl{left:-2px;bottom:-2px;border-left-width:4px;border-bottom-width:4px}.br{right:-2px;bottom:-2px;border-right-width:4px;border-bottom-width:4px}' +
      '.n{position:absolute;right:0;bottom:-26px;padding:3px 7px 2px;border-radius:4px;background:' + color + ';color:#111;font:700 11.5px/1.2 SidearmLabel,"Segoe UI",sans-serif;letter-spacing:.08em;white-space:nowrap}' +
      '.n:empty{display:none}</style><div class="b"><i class="c tl"></i><i class="c tr"></i><i class="c bl"></i><i class="c br"></i><span class="n"></span></div>';
    var b = r.querySelector('.b'), n = r.querySelector('.n');
    (document.documentElement || document.body).appendChild(host);
    return {
      host: host,
      set: function (x, y, w, h) {
        b.style.left = x + 'px'; b.style.top = y + 'px'; b.style.width = w + 'px'; b.style.height = h + 'px';
        b.style.setProperty('--l', Math.max(8, Math.min(24, Math.min(w, h) * 0.3)) + 'px');
      },
      label: function (t) { n.textContent = t || ''; },
      remove: function () { host.remove(); }
    };
  }

  onButton('down', function (e) {
    if (e.button !== 0 || !e.altKey || OURS || viewer || joy || shot || typing(e.target)) { sel = null; return; }
    sel = { x0: e.clientX, y0: e.clientY, on: false };
  });
  window.addEventListener('dragstart', function (e) { if (sel) { e.preventDefault(); } }, true); // Alt + drag on a link or picture: the box, not a drag
  onMouseMove(function (e) {
    if (!sel) return;
    if (!(e.buttons & 1)) { selEnd(null); return; }
    var x = e.clientX, y = e.clientY;
    if (!sel.on) {
      if (Math.abs(x - sel.x0) + Math.abs(y - sel.y0) < 8) return;
      sel.on = true;
      altDown = false; clearTimeout(hoverTimer); hide(); linkTip(null);
      sel.box = cornerBox(selColor());
      if (dlPanel) dlClose();
    }
    e.preventDefault();
    try { window.getSelection().removeAllRanges(); } catch (err) {}
    sel.x1 = x; sel.y1 = y;
    var r = selRect();
    sel.box.set(r.left, r.top, r.width, r.height);
    var now = Date.now();
    if (!sel.at || now - sel.at > 150) { sel.at = now; sel.found = collectIn(r); sel.box.label(sel.found.length ? '\u2193 ' + sel.found.length : ''); }
  });
  // the pointer's own move doesn't stop a text selection; the mouse event, when the page didn't cancel the press, does
  window.addEventListener('mousemove', function (e) { if (sel && sel.on) e.preventDefault(); }, true);
  onButton('up', function (e, eat) {
    if (!sel || e.button !== 0) return;
    if (!sel.on) { sel = null; return; }
    eat();
    selEat = Date.now() + 500;
    selEnd(selRect());
  });
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sel && sel.on) { e.preventDefault(); selEnd(null); } }, true);

  function selRect() {
    var x = Math.min(sel.x0, sel.x1), y = Math.min(sel.y0, sel.y1);
    return { left: x, top: y, width: Math.abs(sel.x1 - sel.x0), height: Math.abs(sel.y1 - sel.y0), right: Math.max(sel.x0, sel.x1), bottom: Math.max(sel.y0, sel.y1) };
  }
  function selEnd(r) {
    var s = sel;
    sel = null;
    if (!s) return;
    if (s.box) s.box.remove();
    if (!r || r.width < 6 || r.height < 6) return;
    var items = collectIn(r);
    if (!items.length) { toastIn(L('Nothing to download in that box')); return; }
    dlItems = items; dlRect = r;
    post({ t: 'dl-select', n: items.length }); // the shell answers with a one-time token (you really held Alt) and the folder
  }

  var FILE_EXT = /\.(zip|rar|7z|tar|gz|tgz|bz2|xz|zst|jar|mcpack|mcaddon|mcworld|mrpack|pak|vpk|unitypackage|esp|esm|esl|bsa|ba2|exe|msi|apk|dll|iso|torrent|pdf|epub|mobi|djvu|docx?|xlsx?|pptx?|odt|ods|txt|md|csv|json|xml|ini|cfg|lua|mp3|wav|ogg|opus|flac|m4a|mp4|webm|mkv|avi|mov|png|jpe?g|gif|webp|avif|bmp|tiff?|svg|ico|psd|kra|blend|fbx|obj|stl|glb|gltf|ttf|otf|woff2?)(\?|#|$)/i;
  function looksLikeFile(a) {
    var h = a.href;
    if (!/^https?:/i.test(h)) return false;
    if (a.hasAttribute('download')) return true;
    try {
      var u = new URL(h);
      if (/\/releases\/download\//.test(u.pathname) || /\/archive\/refs\//.test(u.pathname) || u.hostname === 'raw.githubusercontent.com' || /\/raw\//.test(u.pathname) && /github|gitlab/.test(u.hostname)) return true;
      return FILE_EXT.test(u.pathname);
    } catch (e) { return false; }
  }
  function nameOf(url, fallback) {
    try {
      var u = new URL(url);
      var q = u.searchParams.get('imgurl');
      if (q) return nameOf(q, fallback);
      var n = decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || '');
      return n && n.length < 120 ? n : fallback;
    } catch (e) { return fallback; }
  }
  /** Google Images and friends: the full picture behind a thumbnail, when the link says where it is. */
  function originalOf(img) {
    var a = img.closest && img.closest('a[href]');
    if (a) try { var q = new URL(a.href).searchParams.get('imgurl'); if (q && /^https?:/i.test(q)) return q; } catch (e) {}
    return null;
  }
  function visibleIn(el, r) {
    var b = el.getBoundingClientRect();
    if (b.width < 2 || b.height < 2) return false;
    var cx = b.left + b.width / 2, cy = b.top + b.height / 2;
    if (cx >= r.left && cx <= r.right && cy >= r.top && cy <= r.bottom) return true;
    var ix = Math.max(0, Math.min(b.right, r.right) - Math.max(b.left, r.left)), iy = Math.max(0, Math.min(b.bottom, r.bottom) - Math.max(b.top, r.top));
    return ix * iy > b.width * b.height * 0.5;
  }
  function collectIn(r) {
    var out = [], seen = {};
    function add(url, kind, name, thumb) {
      if (!url || seen[url] || out.length >= 300) return;
      if (/^data:image\/svg/i.test(url) || /^blob:/i.test(url)) return;
      if (/^data:/i.test(url) && url.length > 3000000) return;
      seen[url] = 1;
      out.push({ url: url, kind: kind, name: name, thumb: thumb || '' });
    }
    var imgs = document.images;
    for (var i = 0; i < imgs.length; i++) {
      var im = imgs[i];
      if (inCard(im) || !visibleIn(im, r)) continue;
      var b = im.getBoundingClientRect();
      if (b.width < 24 && b.height < 24 && (im.naturalWidth || 0) < 64) continue; // icons and spacers
      var src = im.currentSrc || im.src;
      if (!src) continue;
      var url = originalOf(im) || bestUrl(im);
      add(url, 'image', nameOf(url, 'image'), src);
    }
    var vids = document.querySelectorAll('video[src], video source[src]');
    for (var v = 0; v < vids.length; v++) {
      var ve = vids[v].tagName === 'SOURCE' ? vids[v].parentElement : vids[v];
      if (ve && visibleIn(ve, r) && /^https?:/i.test(vids[v].src)) add(vids[v].src, 'video', nameOf(vids[v].src, 'video'), '');
    }
    var links = document.querySelectorAll('a[href]');
    for (var j = 0; j < links.length && j < 5000; j++) {
      var a = links[j];
      if (!looksLikeFile(a) || !visibleIn(a, r)) continue;
      var isImg = /\.(png|jpe?g|gif|webp|avif|bmp)(\?|#|$)/i.test(a.href);
      add(a.href, isImg ? 'image' : 'file', nameOf(a.href, 'file'), isImg ? a.href : '');
    }
    return out;
  }

  // the list to tick off, beside the box
  var dlItems = null, dlRect = null, dlPanel = null, dlRoot = null, dlTok = null, dlFolderText = '';
  function dlToken(token, folder) {
    if (!dlItems || !token) return;
    dlTok = token; dlFolderText = folder || '';
    dlOpen();
  }
  function dlFolder(folder) { dlFolderText = folder || dlFolderText; if (dlRoot) dlRoot.querySelector('.fold b').textContent = dlFolderText; }
  function dlClose() { if (dlPanel) dlPanel.remove(); dlPanel = dlRoot = null; dlItems = null; dlTok = null; window.removeEventListener('keydown', dlKey, true); }
  function dlKey(e) { if (e.key === 'Escape' && dlPanel) { e.preventDefault(); e.stopPropagation(); dlClose(); } }

  function dlOpen() {
    if (dlPanel) dlPanel.remove();
    loadFonts();
    var pal = PAL(), acc = selColor();
    dlPanel = document.createElement('sidearm-downloads');
    dlPanel.style.cssText = 'all:initial;position:fixed;inset:0 auto auto 0;z-index:2147483647;display:block;';
    dlRoot = dlPanel.attachShadow({ mode: 'closed' });
    var bg = pal.bg, fg = pal.fg, ln = pal.ln, dim = pal.dim, rs = pal.rs;
    dlRoot.innerHTML = '<style>' +
      '.p{position:fixed;width:340px;max-height:min(520px,calc(100vh - 20px));display:flex;flex-direction:column;background:' + bg + ';color:' + fg + ';border:1px solid ' + ln + ';border-radius:10px;' +
      'box-shadow:0 18px 44px rgba(0,0,0,.5);font:14px/1.35 SidearmText,"Segoe UI",sans-serif;overflow:hidden;animation:in .14s ease-out}' +
      '@keyframes in{from{opacity:0;transform:translateY(4px)}}' +
      '.p::before{content:"";position:absolute;left:-1px;top:-1px;width:12px;height:12px;border-left:3px solid ' + acc + ';border-top:3px solid ' + acc + ';border-top-left-radius:10px}' +
      '.h{display:flex;align-items:center;gap:8px;padding:12px 12px 8px 14px}' +
      '.t{flex:1;font:700 12px/1 SidearmLabel,"Segoe UI",sans-serif;letter-spacing:.16em;text-transform:uppercase}' +
      'button{all:unset;cursor:pointer;border-radius:6px;font:600 12.5px/1 SidearmText,"Segoe UI",sans-serif;color:' + dim + ';padding:6px 8px}' +
      'button:hover{background:' + rs + ';color:' + fg + '}' +
      '.chips{display:flex;gap:6px;padding:0 12px 8px 14px;flex-wrap:wrap}' +
      '.chip{border:1px solid ' + ln + ';padding:5px 9px}.chip.on{border-color:' + acc + ';color:' + fg + '}' +
      '.list{overflow:auto;flex:1;padding:2px 6px;border-top:1px solid ' + ln + ';border-bottom:1px solid ' + ln + '}' +
      'label{display:flex;align-items:center;gap:9px;padding:5px 8px;border-radius:6px;cursor:pointer}label:hover{background:' + rs + '}' +
      'input{accent-color:' + acc + ';width:15px;height:15px;margin:0;flex:none}' +
      '.th{width:38px;height:30px;flex:none;border-radius:4px;background:' + rs + ' center/cover no-repeat;display:grid;place-items:center;font:700 9.5px/1 SidearmLabel,"Segoe UI",sans-serif;letter-spacing:.06em;color:' + dim + ';text-transform:uppercase}' +
      '.nm{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:13px}' +
      '.f{padding:10px 12px 12px 14px;display:grid;gap:8px}' +
      '.fold{display:flex;align-items:center;gap:6px;color:' + dim + ';font-size:12.5px;min-width:0}.fold b{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600;color:' + fg + '}' +
      '.go{background:' + acc + ';color:#111;padding:9px 12px;text-align:center;font:700 12px/1 SidearmLabel,"Segoe UI",sans-serif;letter-spacing:.14em;text-transform:uppercase}' +
      '.go:hover{background:' + acc + ';color:#000;filter:brightness(1.08)}.go[disabled]{opacity:.5;pointer-events:none}' +
      '.bar{height:4px;border-radius:2px;background:' + rs + ';overflow:hidden;display:none}.bar i{display:block;height:100%;width:0;background:' + acc + ';transition:width .2s}' +
      '.st{font-size:12.5px;color:' + dim + ';display:none}' +
      '</style><div class="p"><div class="h"><span class="t"></span><button class="all"></button><button class="x" title="Esc">×</button></div>' +
      '<div class="chips"></div><div class="list"></div><div class="f"><div class="fold"><span></span><b></b><button class="ch"></button></div>' +
      '<div class="bar"><i></i></div><div class="st"></div><button class="go"></button></div></div>';
    var p = dlRoot.querySelector('.p'), list = dlRoot.querySelector('.list'), go = dlRoot.querySelector('.go'), t = dlRoot.querySelector('.t');
    var all = dlRoot.querySelector('.all'), chips = dlRoot.querySelector('.chips');
    dlRoot.querySelector('.x').addEventListener('click', dlClose);
    dlRoot.querySelector('.fold span').textContent = L('Into');
    dlRoot.querySelector('.fold b').textContent = dlFolderText;
    var ch = dlRoot.querySelector('.ch'); ch.textContent = L('Change'); ch.addEventListener('click', function () { post({ t: 'dl-folder', token: dlTok }); });
    var kinds = {}, items = dlItems;
    items.forEach(function (it) { kinds[it.kind] = (kinds[it.kind] || 0) + 1; });
    var KN = { image: L('Pictures'), file: L('Files'), video: L('Videos') };
    Object.keys(kinds).forEach(function (k) {
      if (Object.keys(kinds).length < 2) return;
      var c = document.createElement('button'); c.className = 'chip on'; c.textContent = KN[k] + ' · ' + kinds[k];
      c.addEventListener('click', function () {
        var on = !c.classList.contains('on'); c.classList.toggle('on', on);
        rows.forEach(function (r) { if (r.it.kind === k) r.box.checked = on; });
        count();
      });
      chips.appendChild(c);
    });
    var rows = items.map(function (it) {
      var lab = document.createElement('label'), box = document.createElement('input'), th = document.createElement('span'), nm = document.createElement('span');
      box.type = 'checkbox'; box.checked = true; box.addEventListener('change', count);
      th.className = 'th';
      if (it.thumb) th.style.backgroundImage = 'url("' + it.thumb.replace(/"/g, '%22') + '")';
      else th.textContent = (/\.([a-z0-9]{1,5})(\?|#|$)/i.exec(it.name) || [, it.kind])[1].slice(0, 4);
      nm.className = 'nm'; nm.textContent = it.name; nm.title = it.url.slice(0, 300);
      lab.appendChild(box); lab.appendChild(th); lab.appendChild(nm);
      list.appendChild(lab);
      return { it: it, box: box };
    });
    function picked() { return rows.filter(function (r) { return r.box.checked; }).map(function (r) { return r.it; }); }
    function count() {
      var n = picked().length;
      t.textContent = L('{1} found', String(items.length));
      go.textContent = L('Download {1}', String(n));
      go.disabled = n === 0;
      all.textContent = n === rows.length ? L('None') : L('All');
    }
    all.addEventListener('click', function () { var on = picked().length !== rows.length; rows.forEach(function (r) { r.box.checked = on; }); count(); });
    go.addEventListener('click', function () {
      var list2 = picked().map(function (it) { return { url: it.url, name: it.name }; });
      if (!list2.length) return;
      post({ t: 'dl', token: dlTok, items: list2, page: location.href });
      go.disabled = true; go.textContent = L('Downloading…');
      dlRoot.querySelector('.bar').style.display = 'block';
    });
    count();
    // beside the box: on its right if there's room, else on its left, else over it
    var r = dlRect, W = 340, x = r.right + 12;
    if (x + W > innerWidth - 8) x = r.left - W - 12;
    if (x < 8) x = Math.max(8, Math.min(innerWidth - W - 8, r.left));
    p.style.left = x + 'px';
    p.style.top = Math.max(10, Math.min(r.top, innerHeight - 330)) + 'px';
    window.addEventListener('keydown', dlKey, true);
    (document.documentElement || document.body).appendChild(dlPanel);
  }
  function dlProgress(m) {
    if (!dlRoot) { if (m.finished) dlItems = null; return; }
    var bar = dlRoot.querySelector('.bar'), st = dlRoot.querySelector('.st'), go = dlRoot.querySelector('.go');
    bar.style.display = 'block';
    bar.firstChild.style.width = Math.round(100 * (m.done + m.failed) / Math.max(1, m.total)) + '%';
    st.style.display = 'block';
    st.textContent = L('{1} of {2}', String(m.done), String(m.total)) + (m.failed ? ' · ' + L('{1} failed', String(m.failed)) : '');
    if (m.finished) { go.textContent = L('Done'); setTimeout(dlClose, m.failed ? 4000 : 1600); }
  }

  /** A small note at the bottom of the page (the strip may be far away). */
  function toastIn(text) {
    var h = document.createElement('sidearm-note');
    h.style.cssText = 'all:initial;position:fixed;left:50%;bottom:18px;transform:translateX(-50%);z-index:2147483647;pointer-events:none;display:block;' +
      'padding:8px 14px 7px;border-radius:8px;background:' + PAL().bg + ';color:' + PAL().fg + ';' +
      'border:1px solid ' + ACC() + ';box-shadow:0 8px 24px rgba(0,0,0,.4);font:13.5px/1.3 "Segoe UI",sans-serif;transition:opacity .3s';
    h.textContent = text;
    (document.documentElement || document.body).appendChild(h);
    setTimeout(function () { h.style.opacity = '0'; }, 1800);
    setTimeout(function () { h.remove(); }, 2200);
  }

  // ───────────── 0.9.5: screenshots (Alt + S): pick the part, then what to do with it ─────────────

  var shot = null;
  function shotPick(token, ravenOn) {
    if (shot) shotClose();
    joyStop(); hide(); linkTip(null);
    loadFonts();
    var pal = PAL(), acc = ACC();
    var host = document.createElement('sidearm-shot');
    host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483647;display:block;cursor:crosshair;';
    var r = host.attachShadow({ mode: 'closed' });
    var bg = pal.bg, fg = pal.fg, ln = pal.ln, dim = pal.dim, rs = pal.rs;
    r.innerHTML = '<style>' +
      '.dim{position:fixed;inset:0;background:rgba(0,0,0,.18)}' +
      '.top{position:fixed;left:50%;top:12px;transform:translateX(-50%);display:flex;align-items:center;gap:4px;padding:5px;border-radius:10px;cursor:default;' +
      'background:' + bg + ';border:1px solid ' + ln + ';box-shadow:0 10px 30px rgba(0,0,0,.45);font:13px/1 SidearmText,"Segoe UI",sans-serif;color:' + dim + ';white-space:nowrap}' +
      '.hint{padding:0 10px 0 8px}' +
      'button{all:unset;cursor:pointer;height:30px;padding:0 11px;border-radius:7px;color:' + fg + ';font:600 13px/30px SidearmText,"Segoe UI",sans-serif;white-space:nowrap}' +
      'button:hover{background:' + rs + '}button.main{background:' + acc + ';color:#111}button.main:hover{filter:brightness(1.08)}' +
      'button kbd{font:600 10.5px/1 Consolas,monospace;color:' + dim + ';margin-left:6px}' +
      '.sep{width:1px;align-self:stretch;margin:4px 2px;background:' + ln + '}' +
      '.box{position:fixed;box-sizing:border-box;outline:9999px solid rgba(0,0,0,.28);display:none}' +
      '.box i{position:absolute;width:var(--l,18px);height:var(--l,18px);border:0 solid ' + acc + '}' +
      '.box .a{left:-2px;top:-2px;border-left-width:4px;border-top-width:4px}.box .b{right:-2px;top:-2px;border-right-width:4px;border-top-width:4px}' +
      '.box .c{left:-2px;bottom:-2px;border-left-width:4px;border-bottom-width:4px}.box .d{right:-2px;bottom:-2px;border-right-width:4px;border-bottom-width:4px}' +
      '.size{position:absolute;left:0;top:-24px;padding:3px 6px 2px;border-radius:4px;background:' + acc + ';color:#111;font:700 11px/1.2 Consolas,monospace}' +
      '.acts{position:fixed;display:none;gap:4px;padding:5px;border-radius:10px;cursor:default;background:' + bg + ';border:1px solid ' + ln + ';box-shadow:0 10px 30px rgba(0,0,0,.45)}' +
      '</style><div class="dim"></div><div class="box"><i class="a"></i><i class="b"></i><i class="c"></i><i class="d"></i><span class="size"></span></div>' +
      '<div class="top"><span class="hint"></span><span class="sep"></span><button class="vis"></button><button class="full"></button><span class="sep"></span><button class="x" title="Esc">×</button></div>' +
      '<div class="acts"><button class="main draw"></button><button class="copy"></button><button class="save"></button>' + (ravenOn ? '<button class="send"></button>' : '') + '</div>';
    var dimEl = r.querySelector('.dim'), box = r.querySelector('.box'), size = r.querySelector('.size'), acts = r.querySelector('.acts'), top = r.querySelector('.top');
    r.querySelector('.hint').textContent = L('Drag over a part of the page');
    r.querySelector('.vis').innerHTML = ''; r.querySelector('.vis').append(L('What you see')); kbdIn(r.querySelector('.vis'), 'Enter');
    r.querySelector('.full').textContent = L('Whole page');
    r.querySelector('.draw').append('✎ ' + L('Draw')); kbdIn(r.querySelector('.draw'), 'Enter');
    r.querySelector('.copy').append(L('Copy')); kbdIn(r.querySelector('.copy'), 'C');
    r.querySelector('.save').append(L('Save')); kbdIn(r.querySelector('.save'), 'S');
    if (ravenOn) r.querySelector('.send').textContent = L('To a friend');
    shot = { host: host, token: token, kind: null, rect: null, drag: null };
    function kbdIn(b, k) { var e = document.createElement('kbd'); e.textContent = k; b.appendChild(e); }
    function showRect(x, y, w, h) {
      dimEl.style.display = 'none';
      box.style.display = 'block';
      box.style.left = x + 'px'; box.style.top = y + 'px'; box.style.width = w + 'px'; box.style.height = h + 'px';
      box.style.setProperty('--l', Math.max(8, Math.min(22, Math.min(w, h) * 0.3)) + 'px');
      var dpr = window.devicePixelRatio || 1;
      size.textContent = Math.round(w * dpr) + ' × ' + Math.round(h * dpr);
    }
    function choose(kind, rect) {
      shot.kind = kind; shot.rect = rect;
      if (kind === 'full') { box.style.display = 'none'; dimEl.style.display = 'block'; }
      else showRect(rect.x, rect.y, rect.w, rect.h);
      acts.style.display = 'flex';
      var aw = acts.offsetWidth, ah = acts.offsetHeight;
      var ax, ay;
      if (kind === 'area') {
        ax = Math.max(8, Math.min(rect.x + rect.w - aw, innerWidth - aw - 8));
        ay = rect.y + rect.h + 10;
        if (ay + ah > innerHeight - 8) ay = Math.max(8, rect.y - ah - 10);
        if (ay < 8 || (ay > rect.y && ay < rect.y + rect.h)) ay = innerHeight - ah - 14;
      } else { ax = (innerWidth - aw) / 2; ay = innerHeight - ah - 18; }
      acts.style.left = ax + 'px'; acts.style.top = ay + 'px';
    }
    function go(op) {
      if (!shot || !shot.kind) return;
      var s = shot, msg = { t: 'shot', token: s.token, kind: s.kind, op: op, dpr: window.devicePixelRatio || 1,
        x: s.rect ? s.rect.x : 0, y: s.rect ? s.rect.y : 0, w: s.rect ? s.rect.w : innerWidth, h: s.rect ? s.rect.h : innerHeight,
        sx: window.scrollX, sy: window.scrollY, title: document.title };
      shotClose();
      // two frames: the picker is gone from the screen before the shell takes the picture
      requestAnimationFrame(function () { requestAnimationFrame(function () { post(msg); }); });
    }
    r.querySelector('.vis').addEventListener('click', function (e) { e.stopPropagation(); choose('visible', { x: 0, y: 0, w: innerWidth, h: innerHeight }); });
    r.querySelector('.full').addEventListener('click', function (e) { e.stopPropagation(); choose('full', null); });
    r.querySelector('.x').addEventListener('click', function (e) { e.stopPropagation(); shotClose(); });
    r.querySelector('.draw').addEventListener('click', function () { go('draw'); });
    r.querySelector('.copy').addEventListener('click', function () { go('copy'); });
    r.querySelector('.save').addEventListener('click', function () { go('save'); });
    if (ravenOn) r.querySelector('.send').addEventListener('click', function () { go('send'); });
    [top, acts].forEach(function (el) { el.addEventListener('mousedown', function (e) { e.stopPropagation(); }); });
    host.addEventListener('mousedown', function (e) {
      if (e.button !== 0) { if (e.button === 2) { e.preventDefault(); shotClose(); } return; }
      e.preventDefault();
      acts.style.display = 'none';
      shot.drag = { x: e.clientX, y: e.clientY };
    });
    host.addEventListener('mousemove', function (e) {
      if (!shot || !shot.drag) return;
      var d = shot.drag, x = Math.min(d.x, e.clientX), y = Math.min(d.y, e.clientY), w = Math.abs(e.clientX - d.x), h = Math.abs(e.clientY - d.y);
      if (w + h > 4) showRect(x, y, w, h);
      d.r = { x: x, y: y, w: w, h: h };
    });
    host.addEventListener('mouseup', function (e) {
      if (!shot || !shot.drag) return;
      var d = shot.drag; shot.drag = null;
      if (d.r && d.r.w >= 8 && d.r.h >= 8) choose('area', d.r);
      else if (!shot.kind) { box.style.display = 'none'; dimEl.style.display = 'block'; }
    });
    host.addEventListener('contextmenu', function (e) { e.preventDefault(); });
    shot.key = function (e) {
      if (!shot) return;
      var k = e.key.toLowerCase();
      if (k === 'escape') { e.preventDefault(); e.stopPropagation(); if (shot.kind) { shot.kind = null; acts.style.display = 'none'; box.style.display = 'none'; dimEl.style.display = 'block'; } else shotClose(); return; }
      if (e.ctrlKey || e.altKey || e.metaKey) return;
      if (k === 'enter') { e.preventDefault(); e.stopPropagation(); if (!shot.kind) choose('visible', { x: 0, y: 0, w: innerWidth, h: innerHeight }); else go('draw'); }
      else if (shot.kind && (k === 'c' || k === 's')) { e.preventDefault(); e.stopPropagation(); go(k === 'c' ? 'copy' : 'save'); }
    };
    window.addEventListener('keydown', shot.key, true);
    (document.documentElement || document.body).appendChild(host);
    post({ t: 'shot-open', token: token });
  }
  function shotClose() {
    if (!shot) return;
    window.removeEventListener('keydown', shot.key, true);
    shot.host.remove();
    shot = null;
  }

  // ───────────── image viewer: hover an image, tap Ctrl twice ─────────────

  var lastCtrl = 0, ctrlClean = false, viewer = null;
  window.addEventListener('keydown', function (e) {
    if (viewer) return;
    if (e.key === 'Control' && !e.repeat) {
      var now = Date.now();
      if (ctrlClean && now - lastCtrl < 400 && !typing(e.target)) {
        lastCtrl = 0;
        var src = imageAt(mouse.x, mouse.y);
        if (src) { e.preventDefault(); openViewer(src.url, src.alt); }
        return;
      }
      lastCtrl = now; ctrlClean = true;
    } else { ctrlClean = false; lastCtrl = 0; }
  }, true);
  window.addEventListener('mousedown', function () { ctrlClean = false; }, true);

  /** The best version of the image under the pointer: the linked original, the largest srcset entry, Wikimedia's full file. */
  function imageAt(x, y) {
    if (x < 0 || !document.elementsFromPoint) return null;
    var els = document.elementsFromPoint(x, y);
    for (var i = 0; i < els.length && i < 12; i++) {
      var el = els[i];
      if (el === dimHost || inCard(el)) continue;
      if (el.tagName === 'IMG' && (el.currentSrc || el.src)) return { url: bestUrl(el), alt: el.alt || '' };
      if (el.tagName === 'PICTURE') { var pi = el.querySelector('img'); if (pi) return { url: bestUrl(pi), alt: pi.alt || '' }; }
      var bg = getComputedStyle(el).backgroundImage;
      var m = bg && /url\(["']?(.*?)["']?\)/.exec(bg);
      if (m && m[1] && !/^data:image\/svg/.test(m[1])) {
        var r = el.getBoundingClientRect();
        if (r.width > 40 && r.height > 40) return { url: new URL(m[1], location.href).href, alt: '' };
      }
    }
    return null;
  }
  function bestUrl(img) {
    var a = img.closest('a[href]');
    if (a && /\.(jpe?g|png|webp|gif|avif|bmp)(\?|#|$)/i.test(a.href)) return a.href;
    var url = img.currentSrc || img.src, best = 0;
    if (img.srcset) img.srcset.split(',').forEach(function (part) {
      var bits = part.trim().split(/\s+/), w = parseFloat(bits[1]) || 1;
      if (/x$/.test(bits[1] || '')) w *= 1000;
      if (bits[0] && w > best) { best = w; url = new URL(bits[0], location.href).href; }
    });
    var wm = /^(https?:\/\/upload\.wikimedia\.org\/.+?)\/thumb\/(.+)\/[^\/]+$/.exec(url);
    if (wm) url = wm[1] + '/' + wm[2];
    // Fandom wikis: drop the thumbnail sizing and ask for the original format (not WebP)
    var fd = /^(https?:\/\/static\.wikia\.nocookie\.net\/.+?\/revision\/latest)(?:\/[^?]*)?(\?.*)?$/.exec(url);
    if (fd) url = fd[1] + (fd[2] ? fd[2] + '&' : '?') + 'format=original';
    return url;
  }

  function openViewer(url, alt) {
    if (viewer) return;
    loadFonts();
    var vh = document.createElement('sidearm-viewer');
    vh.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483646;display:block;';
    var r = vh.attachShadow({ mode: 'closed' });
    var pal = PAL();
    r.innerHTML = '<style>' +
      '.bd{position:fixed;inset:0;background:' + pal.veil + ';overflow:hidden;cursor:grab;user-select:none;animation:f .12s ease-out}' +
      '.bd.drag{cursor:grabbing}@keyframes f{from{opacity:0}}' +
      'img{position:absolute;left:0;top:0;transform-origin:center;max-width:none;box-shadow:0 10px 40px rgba(0,0,0,.45);image-rendering:auto}' +
      'img.px{image-rendering:pixelated}' +
      '.tb{position:fixed;left:50%;bottom:14px;transform:translateX(-50%);display:flex;flex-wrap:wrap;justify-content:center;gap:4px;max-width:calc(100vw - 24px);' +
      'padding:6px;border-radius:10px;background:' + pal.bg + ';border:1px solid ' + pal.ln + ';box-shadow:0 8px 28px rgba(0,0,0,.4)}' +
      'button{all:unset;cursor:pointer;height:28px;padding:0 9px;border-radius:6px;color:' + pal.tx2 + ';font:600 12.5px/28px SidearmText,"Segoe UI",sans-serif;white-space:nowrap}' +
      'button:hover{background:' + pal.rs + ';color:' + ACC() + '}' +
      '.z{min-width:52px;text-align:center;font:600 12.5px/28px Consolas,monospace;color:' + pal.fg + '}' +
      '.sep{width:1px;margin:4px 3px;background:' + pal.sep + '}' +
      '.err{position:fixed;inset:0;display:grid;place-items:center;color:#979e98;font:15px SidearmText,sans-serif}' +
      '</style><div class="bd"><img alt=""></div><div class="tb"></div>';
    var bd = r.querySelector('.bd'), img = r.querySelector('img'), tb = r.querySelector('.tb');
    var s = 1, cx = innerWidth / 2, cy = (innerHeight - 50) / 2, rot = 0, fitS = 1, nw = 0, nh = 0, zl;
    function apply() {
      img.style.transform = 'translate(' + (cx - nw / 2) + 'px,' + (cy - nh / 2) + 'px) rotate(' + rot + 'deg) scale(' + s + ')';
      img.classList.toggle('px', s >= 3);
      if (zl) zl.textContent = Math.round(s * 100) + '%';
    }
    function fit() {
      var w = rot % 180 ? nh : nw, h = rot % 180 ? nw : nh;
      fitS = Math.min(1, (innerWidth * 0.94) / w, (innerHeight - 70) * 0.94 / h);
      s = fitS; cx = innerWidth / 2; cy = (innerHeight - 50) / 2; apply();
    }
    function zoomAt(f, x, y) {
      var n = Math.max(0.05, Math.min(16, s * f));
      cx = x - (x - cx) * n / s; cy = y - (y - cy) * n / s; s = n; apply();
    }
    function act(op) {
      var src = img.currentSrc || url, out = src;
      if (op === 'copy' || op === 'save' || op === 'popout') {
        try { // same-origin images can be handed over directly
          if (new URL(src).origin === location.origin) {
            var c = document.createElement('canvas'); c.width = nw; c.height = nh;
            c.getContext('2d').drawImage(img, 0, 0); out = c.toDataURL('image/png');
          }
        } catch (e) { out = src; }
      }
      post({ t: 'img', op: op, url: out, title: alt || document.title });
    }
    function btn(label, title, fn) { var b = document.createElement('button'); b.textContent = L(label); b.title = L(title); b.addEventListener('click', fn); tb.appendChild(b); return b; }
    function sep() { var d = document.createElement('span'); d.className = 'sep'; tb.appendChild(d); }
    btn('−', 'Zoom out (-)', function () { zoomAt(1 / 1.25, innerWidth / 2, innerHeight / 2); });
    zl = document.createElement('span'); zl.className = 'z'; tb.appendChild(zl);
    btn('+', 'Zoom in (+)', function () { zoomAt(1.25, innerWidth / 2, innerHeight / 2); });
    btn('Fit', 'Fit to window (0)', fit);
    btn('1:1', 'Actual size', function () { zoomAt(1 / s, cx, cy); });
    btn('↻', 'Rotate (R)', function () { rot = (rot + 90) % 360; fit(); });
    sep();
    btn('Copy', 'Copy image (C)', function () { act('copy'); });
    btn('Save', 'Save to Downloads (S)', function () { act('save'); });
    btn('Pop out', 'Own always-on-top window (P)', function () { act('popout'); close(); });
    sep();
    btn('Lens', 'Search with Google Lens', function () { act('lens'); });
    btn('TinEye', 'Search with TinEye', function () { act('tineye'); });
    btn('Bing', 'Search with Bing Visual Search', function () { act('bing'); });
    sep();
    btn('×', 'Close (Esc)', close);

    img.onload = function () { nw = img.naturalWidth; nh = img.naturalHeight; img.style.width = nw + 'px'; img.style.height = nh + 'px'; fit(); };
    img.onerror = function () { var e = document.createElement('div'); e.className = 'err'; e.textContent = L("Couldn't load this image"); bd.appendChild(e); };
    img.src = url;

    var drag = null, moved = false;
    bd.addEventListener('wheel', function (e) { e.preventDefault(); zoomAt(e.deltaY < 0 ? 1.18 : 1 / 1.18, e.clientX, e.clientY); }, { passive: false });
    bd.addEventListener('pointerdown', function (e) { drag = { x: e.clientX, y: e.clientY, cx: cx, cy: cy }; moved = false; bd.classList.add('drag'); bd.setPointerCapture(e.pointerId); });
    bd.addEventListener('pointermove', function (e) {
      if (!drag) return;
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 3) moved = true;
      cx = drag.cx + e.clientX - drag.x; cy = drag.cy + e.clientY - drag.y; apply();
    });
    bd.addEventListener('pointerup', function (e) {
      bd.classList.remove('drag');
      var wasDrag = moved; drag = null;
      if (!wasDrag && e.target === bd) close(); // a click on the backdrop closes
    });
    bd.addEventListener('dblclick', function (e) { if (Math.abs(s - fitS) < 0.01) zoomAt(1 / s, e.clientX, e.clientY); else fit(); });
    function onKey(e) {
      var k = e.key.toLowerCase();
      var map = { escape: close, r: function () { rot = (rot + 90) % 360; fit(); }, c: function () { act('copy'); }, s: function () { act('save'); },
        p: function () { act('popout'); close(); }, '0': fit, '+': function () { zoomAt(1.25, innerWidth / 2, innerHeight / 2); },
        '=': function () { zoomAt(1.25, innerWidth / 2, innerHeight / 2); }, '-': function () { zoomAt(1 / 1.25, innerWidth / 2, innerHeight / 2); } };
      if (e.ctrlKey || e.altKey || !map[k]) return;
      e.preventDefault(); e.stopPropagation(); map[k]();
    }
    function close() {
      window.removeEventListener('keydown', onKey, true);
      vh.remove(); viewer = null;
    }
    window.addEventListener('keydown', onKey, true);
    (document.documentElement || document.body).appendChild(vh);
    viewer = vh;
  }
  // ───────────── now playing (1.0) ─────────────
  // Tells the shell what this tab plays: the site's media session (title, artist, cover) and the main audio or
  // video element's state. The shell keeps one "now playing" for the island and the mini-player, and may send
  // back play/pause, next, previous and seek. Nothing runs while nothing plays: no timers, only media events.

  var mediaHandlers = {}, origSet = null;
  try {
    var ms0 = navigator.mediaSession;
    if (ms0 && ms0.setActionHandler) {
      origSet = ms0.setActionHandler.bind(ms0);
      // the site's own next/previous buttons, so the island's skip does what the site's would
      // (and Play on the keyboard goes through keyPlay, below)
      ms0.setActionHandler = function (action, fn) { mediaHandlers[action] = fn || null; return origSet(action, action === 'play' && fn ? keyPlay : fn); };
    }
  } catch (e) {}

  var mediaLast = '', mediaTimer = 0, mediaWatch = 0;
  // "Playing" is only what the element was told to do. After a long pause (or a sleep) its stream may be gone: it isn't
  // paused, yet its time stands still, and the mini-player's line ran on in silence (Knight, 24 Dec). So the time itself is
  // watched: standing still is reported as waiting, and a player that slept too long is nudged to fetch the sound again.
  var mediaStuck = false, stuckTimer = 0, pausedAt = 0, nudges = 0, sleptLong = false;
  function mediaCheck(el, ms) {
    clearTimeout(stuckTimer);
    if (!el) return;
    var from = el.currentTime;
    stuckTimer = setTimeout(function () {
      var still = !el.paused && !el.ended && el.isConnected && el === mainMedia() && Math.abs(el.currentTime - from) < 0.02 && !inAd();
      if (still !== mediaStuck) { mediaStuck = still; mediaReport(true); }
      if (!still) { nudges = 0; sleptLong = false; return; }
      if (sleptLong && nudges < 2) { nudges++; mediaNudge(el, nudges); }
      mediaCheck(el, 3000);
    }, ms);
  }
  function mediaNudge(el, n) {
    try {
      var yt = /(^|\.)youtube\.com$/.test(location.hostname) && document.getElementById('movie_player'), at = el.currentTime;
      if (yt && n > 1 && yt.getVideoData && yt.loadVideoById) yt.loadVideoById(yt.getVideoData().video_id, at); // the whole song anew, from the same moment
      else if (yt && yt.seekTo) { yt.seekTo(at + 0.05, true); if (yt.playVideo) yt.playVideo(); }
      else el.currentTime = at + 0.05;
    } catch (e) {}
  }
  /** The element that matters: the playing one with the longest duration, else the last one that played. */
  var mediaEl = null;
  function mainMedia() {
    var best = null, list = document.querySelectorAll('video, audio');
    for (var i = 0; i < list.length; i++) {
      var el = list[i];
      if (el.paused || el.ended || el.muted && el.tagName === 'VIDEO' && el.duration < 40) continue; // muted previews
      if (!best || (el.duration || 0) > (best.duration || 0)) best = el;
    }
    if (best) mediaEl = best;
    else if (mediaEl && !mediaEl.isConnected) mediaEl = null;
    return mediaEl;
  }
  function clip(v, n) { v = v == null ? '' : String(v); return v.length > n ? v.slice(0, n) : v; }
  function mediaArt(md) {
    var art = md && md.artwork, best = '', bestW = -1;
    if (!art) return '';
    for (var i = 0; i < art.length; i++) {
      var a = art[i], w = parseInt(String(a.sizes || '0').split(/[x ]/)[0], 10) || 0;
      if (!/^https?:/i.test(a.src || '')) continue;
      if (w > bestW && (bestW < 256 || w <= 512)) { best = a.src; bestW = w; }
    }
    return clip(best, 600);
  }
  function mediaState() {
    var el = mainMedia(), md = null;
    try { md = navigator.mediaSession && navigator.mediaSession.metadata; } catch (e) {}
    if (!el && !md) return null;
    var playing = !!(el && !el.paused && !el.ended);
    var dur = el && isFinite(el.duration) ? Math.round(el.duration * 10) / 10 : 0;
    return {
      t: 'media', playing: playing, vid: mediaVid(),
      title: clip(md && md.title || (el ? document.title : ''), 200),
      artist: clip(md && md.artist, 120), album: clip(md && md.album, 120), art: mediaArt(md),
      wait: playing && mediaStuck, video: !!(el && el.tagName === 'VIDEO'), pos: el ? Math.round(el.currentTime * 10) / 10 : 0, dur: dur,
      rate: el ? el.playbackRate : 1, vol: YTM ? YTM.vol() : el ? Math.round((el.muted ? 0 : siteVol(el)) * 100) : -1, next: !!(mediaHandlers.nexttrack || document.querySelector('.ytp-next-button')),
      prev: !!mediaHandlers.previoustrack
    };
  }
  /** YouTube's own id of what plays (both sites have the same player): how a song is shared and opened at a friend's. */
  function ytPlayer() { return /(^|\.)youtube\.com$/.test(location.hostname) && document.getElementById('movie_player'); }
  function mediaVid() {
    try { var p = ytPlayer(), d = p && p.getVideoData && p.getVideoData(); return d && /^[\w-]{11}$/.test(d.video_id || '') ? d.video_id : ''; } catch (e) { return ''; }
  }
  /** Listening together: the friend's next song, in the page that is already open. */
  function mediaLoad(vid, at) {
    if (!ytPlayer() && !YTM || !/^[\w-]{11}$/.test(vid || '')) return;
    at = typeof at === 'number' && at > 0 ? at : 0;
    try { if (YTM && YTM.load) YTM.load(vid, at); else ytPlayer().loadVideoById(vid, at); } catch (e) { location.href = '/watch?v=' + vid + '&t=' + Math.floor(at); }
  }
  /** A YouTube ad is on: its video swaps in and out (and Sidearm skips it), so say nothing until it's over. */
  function inAd() { return !!document.querySelector('.html5-video-player.ad-showing, .html5-video-player.ad-interrupting'); }
  function mediaReport(now) {
    clearTimeout(mediaTimer);
    mediaTimer = setTimeout(function () {
      if (inAd()) { mediaTimer = setTimeout(function () { mediaReport(true); }, 250); return; }
      var st = mediaState();
      if (!st) { if (mediaLast) { mediaLast = ''; post({ t: 'media', gone: true }); } return; }
      // position moves by itself (the shell counts it on); only a jump (seeked) or a change of track or state is news
      var key = [st.playing, st.wait, st.vid, st.title, st.artist, st.art, st.dur, st.rate, st.vol, st.next, st.prev].join('|');
      if (key === mediaLast && !now) return;
      mediaLast = key;
      post(st);
    }, now ? 0 : 250);
    // the site changes the title without a media event (a playlist's next song): look again every 3 s while playing
    clearInterval(mediaWatch);
    if (mediaEl && !mediaEl.paused) mediaWatch = setInterval(function () { mediaReport(false); if (!mediaStuck) mediaCheck(mediaEl, 900); }, 3000);
  }
  ['play', 'pause', 'ended', 'loadedmetadata', 'seeked', 'ratechange', 'volumechange', 'emptied'].forEach(function (ev) {
    document.addEventListener(ev, function (e) {
      var t = e.target;
      if (!t || t.tagName !== 'VIDEO' && t.tagName !== 'AUDIO') return;
      mediaReport(ev === 'play' || ev === 'pause' || ev === 'seeked');
      if (t !== mainMedia()) return;
      if (ev === 'pause') { pausedAt = Date.now(); if (!mediaHandlers.play && origSet) try { origSet('play', keyPlay); } catch (e2) {} clearTimeout(stuckTimer); mediaStuck = false; }
      else if (ev === 'play') { if (pausedAt && Date.now() - pausedAt > 60000) sleptLong = true; nudges = 0; mediaCheck(t, 900); }
    }, true);
  });
  document.addEventListener('waiting', function (e) { if (e.target === mediaEl) mediaCheck(e.target, 900); }, true);
  document.addEventListener('timeupdate', function (e) {
    if (!mediaStuck || e.target !== mediaEl || e.target.readyState < 3) return;
    mediaCheck(e.target, 250); // moving again: said within a quarter of a second
  }, true);
  window.addEventListener('pagehide', function () { if (mediaLast) post({ t: 'media', gone: true }); });

  // ── 1.0: a softer play and pause ──
  // How loud the element should be is the site's volume × how far ASMR stepped aside for the game × the fade. The site's own
  // number (base) is kept apart, reported as the volume and put back, so nothing of this ever sticks.
  var loudEl = null, base = -1, duckK = 1, fadeK = 1, ownVol = -1, fadeTimer = 0;
  function loud(el) {
    if (loudEl !== el) { if (loudEl && base >= 0) loudEl.volume = base; loudEl = el; base = -1; }
    if (!el) return;
    var k = duckK * fadeK;
    if (PLAYER && PLAYER.gain(el, k)) k = 1; // the player's own gain does it, without touching the site's volume
    if (base < 0) { if (k === 1) return; base = el.volume; }
    ownVol = Math.min(1, base * k); el.volume = ownVol; if (k === 1) base = -1;
  }
  function siteVol(el) { return el === loudEl && base >= 0 ? base : el.volume; }
  function setSiteVol(el, v) { if (el === loudEl && base >= 0) { base = v; loud(el); } else el.volume = v; }
  document.addEventListener('volumechange', function (e) { // you (or the site) moved the slider meanwhile: that's the new number
    var el = e.target; if (el !== loudEl || base < 0 || Math.abs(el.volume - ownVol) < 0.006) return;
    base = Math.min(1, el.volume / Math.max(0.05, Math.min(1, duckK * fadeK)));
  }, true);
  window.addEventListener('pagehide', function () { duckK = fadeK = 1; loud(loudEl); });
  function fade(el, from, to, ms, done) {
    clearInterval(fadeTimer); var t0 = Date.now();
    function step() { var p = Math.min(1, (Date.now() - t0) / ms); fadeK = from + (to - from) * p; loud(el); if (p === 1) { clearInterval(fadeTimer); if (done) done(); } }
    fadeTimer = setInterval(step, 30); step();
  }
  /** After a pause a video goes on from a little earlier, the more the longer it stood: 3 s after five seconds, 10 s after half an hour. */
  function mediaBack(sec) { return sec < 5 ? 0 : Math.min(10, Math.round(3 + 7 * Math.log(sec / 5) / Math.log(360))); }
  /** Not for music (a song goes on where it stopped), live streams and clips. */
  function smooth(el) { return !!(CFG.media && CFG.media.smooth && el && el.tagName === 'VIDEO' && !YTM && isFinite(el.duration) && el.duration > 60); }
  function mediaPlay(el, site) {
    if (smooth(el) && el.paused) {
      var back = pausedAt ? mediaBack((Date.now() - pausedAt) / 1000) : 0;
      if (back && el.currentTime < el.duration - 1) el.currentTime = Math.max(0, el.currentTime - back);
      fade(el, 0, 1, 600);
    } else if (fadeK !== 1) { clearInterval(fadeTimer); fadeK = 1; loud(el); }
    if (site) site({ action: 'play' }); else { var p = el.play(); if (p && p.catch) p.catch(function () { clearInterval(fadeTimer); fadeK = 1; loud(el); }); }
  }
  function mediaPause(el) { if (!smooth(el) || el.paused) { el.pause(); return; } fade(el, fadeK, 0, 220, function () { el.pause(); fadeK = 1; loud(el); }); }
  /** Play on the keyboard. A video that stood for half an hour isn't what you meant: it asks first, and the second press within
      four seconds is a yes (Knight, November). The clock is read when the key comes, so nothing runs meanwhile. */
  var staleAsked = 0;
  function keyPlay() {
    var el = mediaEl, site = mediaHandlers.play;
    if (!el || !el.paused) { if (site) site({ action: 'play' }); return; }
    if (CFG.media && CFG.media.guard && pausedAt && Date.now() - pausedAt > 18e5 && Date.now() - staleAsked > 4000) {
      staleAsked = Date.now(); var st = mediaState() || {}; post({ t: 'media-stale', title: st.title || '', mins: Math.round((Date.now() - pausedAt) / 6e4) }); return;
    }
    staleAsked = 0; mediaPlay(el, site); setTimeout(function () { mediaReport(true); }, 120);
  }

  function mediaCmd(a, v) {
    var el = mainMedia() || mediaEl;
    try {
      if (a === 'toggle') {
        if (!el) { var h = mediaHandlers.play || mediaHandlers.pause; if (h) h({ action: 'play' }); }
        else if (el.paused) mediaPlay(el); else mediaPause(el);
      } else if (a === 'play' && el) { if (el.paused) mediaPlay(el); }
      else if (a === 'pause' && el) mediaPause(el);
      else if (a === 'next' || a === 'prev') {
        var fn = mediaHandlers[a === 'next' ? 'nexttrack' : 'previoustrack'];
        if (fn) fn({ action: a === 'next' ? 'nexttrack' : 'previoustrack' });
        else if (a === 'next') { var b = document.querySelector('.ytp-next-button'); if (b) b.click(); }
        // back: past the first 3 seconds it starts the video again; pressed again right away (or at the very start)
        // it goes to the previous one: the player's own button in a playlist, otherwise the page before (Knight, 22 Dec)
        else if (el && el.currentTime > 3) el.currentTime = 0;
        else {
          var pb = document.querySelector('.ytp-prev-button');
          if (pb && pb.offsetParent && getComputedStyle(pb).display !== 'none') pb.click();
          else if (history.length > 1) history.back();
          else if (el) el.currentTime = 0;
        }
      } else if (a === 'seek' && el && typeof v === 'number' && isFinite(v)) el.currentTime = Math.max(0, Math.min(v, el.duration || v));
      else if (a === 'rate' && el && v >= 0.25 && v <= 4) { if (Math.abs(el.playbackRate - v) > 0.01) el.playbackRate = v; }
      else if (a === 'volume' && el && typeof v === 'number' && isFinite(v)) { v = Math.max(0, Math.min(100, v)); setSiteVol(el, v / 100); if (v > 0) el.muted = false; }
      else if (a === 'skip' && el && typeof v === 'number' && isFinite(v)) el.currentTime = Math.max(0, el.currentTime + v);
    } catch (e) {}
    setTimeout(function () { mediaReport(true); }, 120);
  }

  // 1.0: YouTube Music's looks, its lyrics and queue for the mini-player (ui/ytm.js, put in by the shell above)
  var YTM = typeof ytmSkin === 'function' ? ytmSkin() : null;
  // 1.0: Sidearm's own controls and the shutter over any page's video (ui/player.js, put in the same way)
  var PLAYER = typeof videoPlayer === 'function' ? videoPlayer() : null;
})();
