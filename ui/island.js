/* Sidearm 1.0: the island. A black capsule in the middle of the strip for what's going on: music in any tab,
   downloads, timers, screenshots, copied links, Raven letters, the strip's own messages, and the pocket.
   - something happens: the capsule bursts open for a few seconds with that event's animation, then shrinks back
   - a click opens the panel (it grows out of the capsule); Esc, a click elsewhere or the capsule again closes it
   - the mouse wheel over it changes the playing page's volume; swipe sideways for the next or previous track,
     up to hide it, down for the panel; hold it for the action wheel
   - the pocket: drop links, pictures, text or files on it; drag them out into Discord or anywhere (Windows does
     the drag, so other apps take files as files)
   The strip (app.js) lends it send/state/layout through window.SidearmStrip. Nothing ticks while nothing changes,
   apart from a running timer's countdown and an open panel's progress bar. */
(function () {
  'use strict';
  var S = window.SidearmStrip;
  if (!S || document.body.classList.contains('tabs-only') || /[?&]view=tabs/.test(location.search)) return;
  var slot = document.getElementById('islandSlot'), root = document.getElementById('root'), strip = document.getElementById('strip');
  var ticker = document.getElementById('ticker');
  if (!slot) return;

  var ANIMS = ['morph', 'holster', 'seal', 'scroll', 'shell', 'ink', 'lock', 'crt'];
  var cfg = { on: true, anim: 'morph', anims: { raven: 'seal', request: 'seal', shot: 'shell', download: 'scroll', copied: 'ink', timerdone: 'lock' } };
  var np = null, npAt = 0, tg = null, tgAt = 0, timers = [], pocket = loadPocket(), events = [], downloads = {};
  var burst = null, burstQueue = [], burstTimer = 0, volUntil = 0, hiddenKey = null, dragDepth = 0, flash = null, flashTimer = 0;
  var open = false, mode = '', panelMode = 'full', progTimer = 0, tickTimer = 0, cleanTimer = 0;
  var press = null, wheelOn = false, draggingOut = false, hoverPanel = false, seq = 0;

  var pill = document.createElement('button');
  pill.id = 'island'; pill.className = 'island'; pill.hidden = true; pill.type = 'button';
  pill.setAttribute('aria-label', 'Island');
  var pillIn = document.createElement('span'); pillIn.className = 'is-in';
  pill.appendChild(pillIn);
  slot.appendChild(pill);
  var panel = document.createElement('div');
  panel.id = 'islandPanel'; panel.className = 'island-panel'; panel.hidden = true; panel.tabIndex = -1;
  root.appendChild(panel);
  var fx = document.createElement('div'); // effects over the capsule (target lock's reticle)
  fx.className = 'island-fx'; root.appendChild(fx);

  function T(s) { return window.SidearmI18n ? window.SidearmI18n.T(s) : s; }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function raw(n) { n.setAttribute('data-raw', ''); return n; }
  function motion() { return document.documentElement.dataset.motion || 'full'; }
  function clock(s) {
    s = Math.max(0, Math.round(s));
    var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60), x = s % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x;
  }
  function size(b) {
    if (!b) return '';
    return b < 1024 ? b + ' B' : b < 1048576 ? Math.round(b / 1024) + ' KB' : (b / 1048576).toFixed(b < 10485760 ? 1 : 0) + ' MB';
  }
  function skew() { return S.state.clockSkew || 0; }
  function sound(name) { S.send({ type: 'sound', name: name }); }
  var SVGNS = 'http://www.w3.org/2000/svg';
  function svgEl(tag, attrs) { var n = document.createElementNS(SVGNS, tag); for (var k in attrs) n.setAttribute(k, attrs[k]); return n; }
  function svgIcon(d) {
    var s = el('span', 'is-svg'), svg = svgEl('svg', { viewBox: '0 0 24 24' });
    svg.appendChild(svgEl('path', { d: d })); s.appendChild(svg);
    return s;
  }
  var ICON = {
    down: 'M12 4v11M7 10l5 5 5-5M5 20h14',
    shot: 'M4 8V6a2 2 0 0 1 2-2h2M16 4h2a2 2 0 0 1 2 2v2M20 16v2a2 2 0 0 1-2 2h-2M8 20H6a2 2 0 0 1-2-2v-2M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5',
    link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
    timer: 'M12 8v5l3 2M9 2h6M12 22a8 8 0 1 0 0-16 8 8 0 0 0 0 16',
    note: 'M12 8v5M12 16.5v.5M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20',
    pocket: 'M4 5h16v6a8 8 0 0 1-16 0zM8 9l4 3 4-3',
    friend: 'M15 19a6 6 0 0 0-12 0M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M19 8v6M16 11h6',
    file: 'M14 3H6v18h12V7zM14 3v4h4',
    vol: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9a4 4 0 0 1 0 6',
    ghost: 'M6 20V11a6 6 0 0 1 12 0v9l-2-1.5-2 1.5-2-1.5-2 1.5-2-1.5zM10 11h.01M14 11h.01',
    globe: 'M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17M3.5 12h17M12 3.5c2.6 2.4 3.8 5.2 3.8 8.5s-1.2 6.1-3.8 8.5M12 3.5C9.4 5.9 8.2 8.7 8.2 12s1.2 6.1 3.8 8.5',
    update: 'M12 3v12M7 10l5 5 5-5M4 21h16M5 17v4M19 17v4',
    muted: 'M4 9.5h3.5L12 5.5v13l-4.5-4H4zM15.5 9.5l5 5M20.5 9.5l-5 5',
    gesture: 'M5 19c3-6 5-12 7-12s1 7 3 7 3-4 4-6'
  };
  // the strip's messages each get their own look (Knight, 22 Dec): ghost, translate, update, sound, gestures
  var GESTURES = { back: ['\u2190', 'Back'], forward: ['\u2192', 'Forward'], top: ['\u2912', 'Top of page'], bottom: ['\u2913', 'Bottom of page'],
    reload: ['\u21BB', 'Reload'], closeTab: ['\u00D7', 'Close tab'], newTab: ['+', 'New tab'], reopen: ['\u21BA', 'Reopen closed tab'],
    home: ['\u2302', 'Start page'], popPage: ['\u29C9', 'Pop out page'], draw: ['\u270E', 'Blank sheet to draw on'], clips: ['\u2398', 'Clipboard history'],
    send: ['\u27A4', 'Send the page to a friend'], reader: ['\u00B6', 'Reader view'], joystick: ['\u2725', 'Scroll joystick'] };
  var LOOKS = { download: 'down', ghost: 'ghost', translate: 'globe', update: 'update', sound: 'muted', gesture: 'gesture' };

  // ───────────── what the capsule shows ─────────────

  function npKey() { return np ? np.tab + '|' + np.title : ''; }
  function pos() { return np ? Math.min(np.dur || 1e9, np.pos + (np.playing && !np.wait ? (Date.now() - npAt) / 1000 * (np.rate || 1) : 0)) : 0; }
  function soonest() { return timers.slice().sort(function (a, b) { return a.ends - b.ends; })[0] || null; }
  function leftOf(t) { return (t.ends - (Date.now() + skew())) / 1000; }
  function running() { var r = []; for (var k in downloads) if (downloads[k].state === 'going') r.push(downloads[k]); return r; }
  function pct(d) { return d.total > 0 ? Math.min(100, Math.floor(d.got / d.total * 100)) : -1; }
  function vol() { return np && np.vol >= 0 ? np.vol : 100; }
  // 1.0: listening together. "who" are the friends; "here" says the song that plays is the shared one
  function duo() {
    var g = tg && tg.guest, h = tg && tg.host && tg.host.who.length ? tg.host : null; if (!g && !h) return null;
    return { guest: g, host: h, who: g ? [{ key: g.key, name: g.name, av: g.av }] : h.who, here: !!np && np.tab === (g || h).tab && (!g || g.st === 'on' || g.st === 'mine') };
  }
  function fill(s, a, b) { return T(s).split('{1}').join(a).split('{2}').join(b == null ? '' : b); }
  function duoSays(d) {
    var g = d.guest, n = d.who.map(function (w) { return w.name; }).join(', ');
    if (!g) return fill(d.who.length > 1 ? 'Listening with you: {1}' : '{1} is listening with you', n);
    if (g.st === 'asking') return fill('Asking {1}…', n);
    if (g.st === 'opening') return T('Opening the song…');
    if (g.st === 'cant') return T('This song doesn’t play here');
    if (g.st === 'mine') return np && g.title && np.title !== g.title ? fill('{1} is already at “{2}”', n, g.title) : T('Paused by you. Play goes on from the same moment');
    return g.playing ? fill('Together with {1}', n) : fill('{1} paused it', n);
  }
  function faces(d, px, bare) { // the friends' pictures, one over another; the fourth and on are a number
    var f = el('span', 'duo-faces' + (d.guest && d.guest.st !== 'on' ? ' away' : ''));
    d.who.slice(0, d.who.length > 3 ? 2 : 3).forEach(function (w) { var c = cover(px, 'avatars/' + w.av + '.webp'); c.classList.add('is-face'); f.appendChild(c); });
    if (d.who.length > 3 && !bare) f.appendChild(raw(el('b', 'is-num', '+' + (d.who.length - 2))));
    return f;
  }

  /** The capsule's main thing, and an optional second one on its right (two at once). */
  function pickModes() {
    if (dragDepth > 0) return ['drop'];
    if (flash) return ['flash'];
    if (burst) return ['event'];
    var t = soonest(), dl = running(), music = np && hiddenKey !== npKey(), list = [], d = duo();
    if (t && leftOf(t) <= 60) list.push('timer');
    if (d && !d.here) list.push('duo');
    if (music) list.push('music');
    if (dl.length) list.push('download');
    if (t && list.indexOf('timer') < 0) list.push('timer');
    if (!list.length && pocket.length && hiddenKey !== 'pocket') list.push('pocket');
    // hidden with a swipe or the wheel: a small dot stays, a click brings it back (Knight, 22 Dec)
    if (!list.length && hiddenKey && (np || pocket.length)) list.push('dot');
    return list.slice(0, 2);
  }

  function cover(px, src) {
    var c = el('span', 'is-cover');
    c.style.width = c.style.height = px + 'px';
    src = src || (np && np.art);
    if (src) {
      var img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer'; img.src = src; img.draggable = false;
      img.onerror = function () { img.remove(); };
      c.appendChild(img);
    }
    return c;
  }
  /** A ping's picture, close to its spot. */
  function near(box, p, px) {
    var img = box.querySelector('img'), k = Math.max(px / (p.w * 0.3), px / p.h); if (!img || !(p.w > 0 && p.h > 0)) return;
    var w = p.w * k, h = p.h * k, at = function (v, all) { return Math.min(0, Math.max(px - all, px / 2 - v * all)); };
    img.style.cssText = 'width:' + w + 'px;height:' + h + 'px;max-width:none;object-fit:fill;transform:translate(' + at(p.x, w) + 'px,' + at(p.y, h) + 'px)';
  }
  /** A small ring that fills with a download's progress (spins while the size isn't known). */
  function ring(p) {
    var s = el('span', 'is-ring'), svg = svgEl('svg', { viewBox: '0 0 20 20' });
    var c = 2 * Math.PI * 8, off = p < 0 ? c * 0.75 : c * (1 - p / 100);
    svg.appendChild(svgEl('circle', { cx: 10, cy: 10, r: 8, 'class': 'bg' }));
    svg.appendChild(svgEl('circle', { cx: 10, cy: 10, r: 8, 'class': 'fg' + (p < 0 ? ' spin' : ''), 'stroke-dasharray': c.toFixed(1), 'stroke-dashoffset': off.toFixed(1) }));
    s.appendChild(svg);
    return s;
  }
  function eq() { var e = el('span', 'is-eq'); e.appendChild(el('i')); e.appendChild(el('i')); e.appendChild(el('i')); return e; }

  function capsulePart(m, main) {
    var f = document.createDocumentFragment(), t = soonest();
    if (m === 'dot') return f;
    if (m === 'drop') { f.appendChild(svgIcon(ICON.pocket)); f.appendChild(el('span', 'is-lbl', 'Drop into the pocket')); }
    else if (m === 'flash') f.appendChild(el('span', 'is-lbl', flash.text));
    else if (m === 'event') {
      var ev = burst, dd = ev.state === 'going' && downloads[ev.dlId];
      if (dd) return capsulePart('download', true);
      if (ev.thumb) f.appendChild(cover(20, ev.thumb));
      else if (ev.av != null) f.appendChild(cover(20, 'avatars/' + ev.av + '.webp'));
      else if (ev.glyph) f.appendChild(el('b', 'is-glyph', ev.glyph));
      else f.appendChild(svgIcon(ICON[ev.icon] || ICON.note));
      // its card says the same words right below: then the picture is enough here (Knight, 24 Dec)
      var twice = !plainNote(ev) && (!open || panelMode === 'event') && (!ev.short || ev.short === ev.title);
      if (!twice) f.appendChild(raw(el('span', 'is-lbl', ev.short || ev.title)));
    }
    else if (m === 'pocket') { f.appendChild(svgIcon(ICON.pocket)); f.appendChild(el('span', 'is-lbl', 'Pocket')); f.appendChild(el('b', 'is-num', String(pocket.length))); }
    else if (m === 'duo') { var dd2 = duo(); f.appendChild(faces(dd2, 20)); if (main) f.appendChild(raw(el('span', 'is-lbl', duoSays(dd2)))); }
    else if (m === 'music') {
      f.appendChild(cover(20));
      var du = duo(); if (du && du.here) f.appendChild(faces(du, 20));
      if (main) f.appendChild(raw(el('span', 'is-title', np.title || np.site || '')));
      if (Date.now() < volUntil) {
        // the volume beside the title; the number has a fixed width, so 95 % and 100 % take the same room
        var vb = el('span', 'is-pvol'); var vf = el('i'); vf.style.width = vol() + '%'; vb.appendChild(vf);
        f.appendChild(vb); f.appendChild(el('b', 'is-num is-pct', vol() + '%'));
      } else if (np.playing) f.appendChild(eq());
    }
    else if (m === 'download') {
      var dl = running(), d = dl[0], p = pct(d);
      f.appendChild(ring(p));
      if (main) f.appendChild(raw(el('span', 'is-title', d.name)));
      f.appendChild(el('b', 'is-num is-pct', p < 0 ? size(d.got) : p + '%'));
      if (dl.length > 1) f.appendChild(el('b', 'is-num', '+' + (dl.length - 1)));
    }
    else if (m === 'timer' && t) {
      var left = leftOf(t);
      var tb = el('span', 'is-timer' + (left <= 10 ? ' soon' : ''));
      tb.appendChild(svgIcon(ICON.timer));
      if (t.label && main) tb.appendChild(raw(el('span', 'is-tlabel', t.label)));
      tb.appendChild(el('b', 'is-num', clock(Math.ceil(left))));
      f.appendChild(tb);
    }
    return f;
  }

  function renderPill() {
    var modes = cfg.on ? pickModes() : (dragDepth > 0 ? ['drop'] : []);
    strip.classList.toggle('has-island', cfg.on);
    if (!modes.length) {
      mode = '';
      if (!pill.hidden) { pill.hidden = true; if (open && panelMode !== 'event') close(); S.queueLayout(); }
      fitTicker();
      return;
    }
    mode = modes[0];
    var wasHidden = pill.hidden;
    pill.hidden = false;
    var before = wasHidden ? 0 : pill.offsetWidth;
    pill.className = 'island is-' + mode + (mode === 'event' && burst.look ? ' look-' + burst.look : '') + (modes[1] ? ' two' : '') + (np && np.playing ? ' playing' : '') + (open ? ' open' : '') + (pill.classList.contains('over') ? ' over' : '');
    pillIn.textContent = '';
    pillIn.appendChild(capsulePart(modes[0], true));
    if (modes[1]) { pillIn.appendChild(el('span', 'is-sep')); pillIn.appendChild(capsulePart(modes[1], false)); }
    pill.title = mode === 'music' ? (np.title || '') + (np.artist ? ' \u00B7 ' + np.artist : '') + (duo() && duo().here ? ' \u00B7 ' + duoSays(duo()) : '') : mode === 'dot' ? T('Show the island') : '';
    morphWidth(before, wasHidden);
    fitTicker();
    scheduleTick();
    if (open) renderPanel(false);
  }

  /** The capsule glides to its new width instead of jumping; it pops in from a dot when it appears. */
  function morphWidth(before, appeared) {
    if (motion() !== 'full') return;
    pill.getAnimations().forEach(function (a) { if (a.id === 'w') a.cancel(); });
    if (appeared) { var a0 = pill.animate([{ transform: 'scale(.3, .6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 260, easing: 'cubic-bezier(.2,.9,.3,1.2)' }); a0.id = 'w'; return; }
    if (Date.now() < volUntil) return; // the wheel: the width doesn't change, the digits are fixed
    var after = pill.offsetWidth;
    if (Math.abs(after - before) < 2) return;
    var a = pill.animate([{ width: before + 'px' }, { width: after + 'px' }], { duration: 300, easing: 'cubic-bezier(.2,.9,.3,1.12)' });
    a.id = 'w';
  }

  /** The tagline on the left runs up to the capsule, never under it. */
  function fitTicker() {
    if (!ticker) return;
    if (pill.hidden) { ticker.style.maxWidth = ''; return; }
    ticker.style.maxWidth = '';
    var tr = ticker.getBoundingClientRect(), pr = pill.getBoundingClientRect();
    if (tr.right > pr.left - 12) ticker.style.maxWidth = Math.max(0, Math.floor(pr.left - tr.left - 12)) + 'px';
  }

  function scheduleTick() {
    clearTimeout(tickTimer);
    if (pillIn.querySelector('.is-timer')) tickTimer = setTimeout(renderPill, 1000 - (Date.now() % 1000) + 5);
  }

  function showFlash(text, ms) {
    flash = { text: text };
    clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { flash = null; renderPill(); }, ms || 1800);
    renderPill();
  }

  // ───────────── events: each bursts the island open for a moment ─────────────

  /**
   * kind: download, shot, copied, raven, request, timerdone, note. The newest few stay in the panel's "Just now"
   * list. Notes are the strip's own messages that used to run along the ticker.
   */
  function addEvent(ev) {
    ev.id = ++seq; ev.at = Date.now();
    events = events.filter(function (e) { return !(ev.key && e.key === ev.key); });
    events.unshift(ev);
    if (events.length > 6) events.length = 6;
    if (!cfg.on) return;
    if (burst && ev.key && burst.key === ev.key) {
      // the same thing again (a download finishing, a second letter): the open card updates in place
      burst = ev;
      renderPill();
      if (open && panelMode === 'event') renderPanel(true);
      holdBurst();
      if (ev.sound) sound(ev.sound);
      return;
    }
    burstQueue = burstQueue.filter(function (e) { return !(ev.key && e.key === ev.key); });
    burstQueue.push(ev);
    if (!burst) nextBurst();
  }

  function plainNote(ev) { return (ev.kind === 'note' || ev.kind === 'gesture') && !(ev.actions && ev.actions.length); }
  function nextBurst() {
    clearTimeout(burstTimer);
    burst = burstQueue.shift() || null;
    if (!burst) {
      if (open && panelMode === 'event') close();
      else { renderPill(); if (open) renderPanel(true); }
      return;
    }
    if (burst.sound) sound(burst.sound);
    renderPill();
    if (open && panelMode === 'full') { renderPanel(true); holdBurst(); return; }
    // a plain message only widens the capsule; anything with a picture, a reply or a button opens a card
    if (plainNote(burst)) {
      if (open) { open = false; panel.hidden = true; panelMode = 'full'; pill.classList.remove('open'); S.queueLayout(); }
      holdBurst();
      return;
    }
    var anim = cfg.anims[burst.kind] || 'morph';
    if (open) { open = false; panel.hidden = true; }
    panelMode = 'event';
    openPanel(false, anim);
    holdBurst();
  }

  /** How long an event stays open: longer for a letter; never ends while the pointer is on it or you type a reply. */
  function holdBurst() {
    clearTimeout(burstTimer);
    var ms = burst.kind === 'raven' || burst.kind === 'request' ? 7000 : burst.kind === 'gesture' ? 1400 : burst.kind === 'note' ? 3500 : 4500;
    burstTimer = setTimeout(function check() {
      if (hoverPanel || (document.activeElement && panel.contains(document.activeElement))) { burstTimer = setTimeout(check, 800); return; }
      nextBurst();
    }, ms);
  }

  function dismissBurst() { if (burst) nextBurst(); }

  // ───────────── the panel ─────────────

  function btn(cls, label, title, fn) {
    var b = el('button', 'is-btn ' + (cls || ''), label);
    if (title) b.title = title;
    b.type = 'button';
    b.addEventListener('click', function (e) { e.stopPropagation(); fn(e); });
    return b;
  }
  function media(a, v) { if (np) S.send({ type: 'media', a: a, tab: np.tab, v: v }); }

  var refs = {};
  function duoKey() { var d = duo(); return d ? [d.here, d.guest && d.guest.st, d.guest && d.guest.playing, d.guest && d.guest.title, d.who.map(function (w) { return w.key; }).join()].join() : ''; }
  function panelKey() {
    return panelMode + '|' + (burst ? burst.id : '') + '|' + mode + '|' + npKey() + '|' + timers.length + '|' + pocket.map(function (p) { return p.v + (p.pending ? '…' : ''); }).join() + '|' +
      events.map(function (e) { return e.id; }).join() + '|' + (np && np.playing) + '|' + (np && np.vol >= 0) + '|' + wheelOn + '|' + duoKey() + '|' + running().map(function (d) { return d.id; }).join();
  }
  function renderPanel(fresh) {
    if (!open) return;
    var key = panelKey();
    // the volume, progress bars and countdowns are patched in place: rebuilding replays the content's fade, and
    // the panel looked black while the wheel turned (Knight, 18 Dec)
    if (!fresh && panel._key === key) { patchVolume(); patchProgress(); patchDownloads(); patchTimers(); return; }
    panel._key = key;
    panel.classList.toggle('compact', document.documentElement.clientWidth < 640 && !wheelOn);
    var scroll = panel.scrollTop;
    panel.textContent = '';
    refs = {};
    var body = el('div', 'is-body');
    panel.appendChild(body);
    // the capsule stays on top of the panel's first row: the panel looks like the capsule grown bigger
    if (wheelOn) renderWheel(body);
    else if (panelMode === 'event' && burst) { body.appendChild(el('div', 'is-top')); body.appendChild(eventCard(burst, true)); }
    else {
      var head = el('div', 'is-top');
      head.appendChild(el('span')); // the capsule itself sits in the middle of this row
      head.appendChild(btn('x', '\u00D7', 'Close', close));
      body.appendChild(head);
      var dls = running();
      if (dls.length) body.appendChild(downloadCard(dls));
      var du = duo();
      if (du && !du.here) { var dc = el('section', 'is-card'); dc.appendChild(duoRow(du)); body.appendChild(dc); }
      if (np) body.appendChild(musicCard(du && du.here ? du : null));
      if (timers.length) body.appendChild(timerCard());
      var recent = events.filter(function (e) { return !(e.kind === 'download' && e.state === 'going') && !stale(e); }).slice(0, 2);
      if (recent.length) {
        var rc = el('section', 'is-card is-recent');
        var rh = el('div', 'is-phead'); rh.appendChild(el('span', 'is-plbl', 'Just now'));
        rh.appendChild(btn('link', 'Clear', 'Clear these messages', function () { events = []; renderPanel(true); }));
        rc.appendChild(rh);
        recent.forEach(function (e) { rc.appendChild(eventCard(e, false)); });
        body.appendChild(rc);
      }
      body.appendChild(pocketCard());
    }
    panel.scrollTop = scroll;
    patchProgress();
    S.queueLayout();
  }

  /** A QR code of a link, drawn as SVG squares (vendor/qrcode.js does the encoding). */
  function qrBox(text) {
    var box = el('div', 'is-qr');
    try {
      var q = window.qrcode(0, 'M'); q.addData(unescape(encodeURIComponent(text))); q.make();
      var n = q.getModuleCount(), d = '';
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (q.isDark(y, x)) d += 'M' + x + ' ' + y + 'h1v1h-1z';
      var svg = svgEl('svg', { viewBox: '-2 -2 ' + (n + 4) + ' ' + (n + 4), 'shape-rendering': 'crispEdges', role: 'img', 'aria-label': 'QR' });
      svg.appendChild(svgEl('rect', { x: -2, y: -2, width: n + 4, height: n + 4, fill: '#fff' }));
      svg.appendChild(svgEl('path', { d: d, fill: '#000' }));
      box.appendChild(svg);
      box.appendChild(el('span', 'is-hint', 'Point your phone\'s camera at it'));
    } catch (e) { box.appendChild(el('span', 'is-hint', 'Too long for a QR code')); }
    return box;
  }

  /** One event as a card: its picture or icon, what happened, and what you can do about it. */
  function eventCard(ev, big) {
    var c = el(big ? 'section' : 'div', (big ? 'is-card ' : '') + 'is-ev is-ev-' + ev.kind + (ev.look ? ' look-' + ev.look : '') + (big ? ' big' : ''));
    var head = el('div', 'is-head');
    if (ev.thumb) {
      var th = cover(big ? 64 : 36, ev.thumb); th.classList.add('is-thumb');
      if (ev.spot) near(th, ev.spot, big ? 64 : 36);
      if (ev.file) { dragOut(th, [{ k: 'file', v: ev.file }]); th.title = T('Drag it anywhere'); }
      head.appendChild(th);
    } else if (ev.av != null) head.appendChild(cover(big ? 44 : 32, 'avatars/' + ev.av + '.webp'));
    else { var ic = svgIcon(ICON[ev.icon] || ICON.note); ic.classList.add('is-bigico'); head.appendChild(ic); }
    var txt = el('div', 'is-txt');
    txt.appendChild(ev.rawTitle ? raw(el('div', 'is-t1', ev.title)) : el('div', 'is-t1', ev.title));
    if (ev.sub) txt.appendChild(raw(el('div', 'is-t2' + (ev.kind === 'raven' ? ' msg' : ''), ev.sub)));
    head.appendChild(txt);
    if (big) head.appendChild(btn('x', '\u00D7', 'Close', dismissBurst));
    else head.appendChild(btn('x is-evx', '\u00D7', 'Remove', function () { forget(ev); renderPanel(true); }));
    c.appendChild(head);
    if (ev.kind === 'download' && ev.state === 'going') {
      var bar = el('div', 'is-prog'); var fill = el('i'); bar.appendChild(fill); c.appendChild(bar);
      (refs.dl = refs.dl || []).push({ id: ev.dlId, fill: fill });
    }
    if (ev.kind === 'raven' && big) {
      var row = el('form', 'is-reply');
      var input = el('input'); input.placeholder = T('Reply…'); input.maxLength = 2000; input.setAttribute('aria-label', T('Reply'));
      var go = el('button', 'is-btn main', 'Send'); go.type = 'submit';
      row.appendChild(input); row.appendChild(go);
      row.addEventListener('submit', function (e) {
        e.preventDefault(); e.stopPropagation();
        var t = input.value.trim();
        if (!t) return;
        S.send({ type: 'ravenSend', key: ev.key.slice(2), text: t, withPage: false });
        input.value = '';
        input.blur();
        dismissBurst();
        showFlash(T('Sent'), 1400);
      });
      input.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.key === 'Escape') { input.blur(); dismissBurst(); } });
      c.appendChild(row);
    }
    if (ev.qr && ev.showQr) c.appendChild(qrBox(ev.qr));
    var acts = (ev.actions || []).filter(function (a) { return big || !a.bigOnly; });
    if (acts.length) {
      var ar = el('div', 'is-acts');
      acts.forEach(function (a) {
        ar.appendChild(btn(a.main ? 'main' : '', a.label, a.title, function () {
          a.run();
          if (a.toggle) return; // shows more in place (the QR code)
          if (ev.kind === 'note') forget(ev); // done: "Unmute" doesn't hang around
          if (big) dismissBurst(); else if (open) renderPanel(true);
        }));
      });
      c.appendChild(ar);
    }
    return c;
  }

  function downloadCard(list) {
    var c = el('section', 'is-card is-dls');
    c.appendChild(el('div', 'is-plbl', 'Downloading'));
    list.forEach(function (d) {
      var r = el('div', 'is-dl');
      r.appendChild(ring(pct(d)));
      r.appendChild(raw(el('span', 'is-iv', d.name)));
      var n = el('b', 'is-num is-pct', pct(d) < 0 ? size(d.got) : pct(d) + '%');
      r.appendChild(n);
      (refs.dlRows = refs.dlRows || []).push({ id: d.id, row: r, num: n });
      c.appendChild(r);
    });
    return c;
  }
  function patchDownloads() {
    (refs.dlRows || []).forEach(function (x) {
      var d = downloads[x.id]; if (!d) return;
      var p = pct(d);
      x.num.textContent = p < 0 ? size(d.got) : p + '%';
      var old = x.row.querySelector('.is-ring'); if (old) old.replaceWith(ring(p));
    });
    (refs.dl || []).forEach(function (x) { var d = downloads[x.id]; if (d) x.fill.style.width = Math.max(2, pct(d)) + '%'; });
  }

  /** Who you listen with: a click on the friend opens the chat. */
  function duoRow(d) {
    var g = d.guest, r = el('div', 'is-duo'), b = btn('is-duo-who', '', 'Open the chat', function () { S.send({ type: 'cmd', name: 'ravenChat', key: d.who[0].key }); close(); });
    b.textContent = ''; b.appendChild(faces(d, 28)); b.appendChild(raw(el('span', '', duoSays(d)))); r.appendChild(b);
    if (g && g.st === 'mine') r.appendChild(btn('main', 'Catch up', '', function () { S.send({ type: 'cmd', name: 'tgBack' }); }));
    r.appendChild(btn('', g ? 'Leave the song' : 'Stop', g ? 'Stop listening together' : 'Stop sharing what plays', function () { S.send({ type: 'cmd', name: 'tgStop' }); }));
    return r;
  }
  function musicCard(d) {
    var c = el('section', 'is-card is-music');
    var head = el('div', 'is-head');
    var cv = cover(panel.classList.contains('compact') ? 40 : 48);
    cv.classList.add('is-go'); cv.title = T('Go to the tab');
    cv.addEventListener('click', function (e) { e.stopPropagation(); S.send({ type: 'tab', op: 'activate', id: np.tab }); close(); });
    head.appendChild(cv);
    var txt = el('div', 'is-txt');
    var t1 = raw(el('div', 'is-t1', np.title || np.site || '')); t1.title = np.title || '';
    txt.appendChild(t1);
    txt.appendChild(raw(el('div', 'is-t2', [np.artist, np.site].filter(Boolean).join(' \u00B7 '))));
    head.appendChild(txt);
    if (np.playing) head.appendChild(eq());
    c.appendChild(head);
    if (np.dur > 0) {
      var bar = el('div', 'is-prog seek'); var fill = el('i'); bar.appendChild(fill);
      var times = el('div', 'is-times'); var a = el('span', 'is-num'), b = el('span', 'is-num', clock(np.dur));
      times.appendChild(a); times.appendChild(b);
      if (d) { // the friends ride on the song; stop for a moment and they go on ahead of you
        bar.classList.add('duo'); refs.ride = el('span', 'is-ride'); refs.ride.appendChild(faces(d, 20, true)); bar.appendChild(refs.ride);
      }
      if (d && d.guest) bar.classList.remove('seek'); // whoever leads winds the song
      else { bar.title = 'Click to jump'; bar.addEventListener('click', function (e) { var r = bar.getBoundingClientRect(); media('seek', Math.round((e.clientX - r.left) / r.width * np.dur)); }); }
      c.appendChild(bar); c.appendChild(times);
      refs.fill = fill; refs.now = a;
    }
    var row = el('div', 'is-row');
    var ctl = el('div', 'is-ctl');
    var led = d && d.guest; // the friend picks the songs: the arrows would only take you out of it
    if (!led) ctl.appendChild(btn('round', '\u23EE\uFE0E', 'Previous', function () { media('prev'); }));
    ctl.appendChild(btn('main round', np.playing ? '\u23F8\uFE0E' : '\u25B6\uFE0E', np.playing ? 'Pause' : 'Play', function () { media('toggle'); }));
    if (!led) ctl.appendChild(btn('round', '\u23ED\uFE0E', 'Next', function () { media('next'); }));
    row.appendChild(ctl);
    if (np.vol >= 0) {
      var v = el('div', 'is-vol'); v.title = 'The wheel changes it';
      v.appendChild(svgIcon(ICON.vol));
      var vb = el('span', 'is-vbar'); var vf = el('i'); vf.style.width = np.vol + '%'; vb.appendChild(vf);
      vb.addEventListener('click', function (e) { var r = vb.getBoundingClientRect(); setVolume(Math.round((e.clientX - r.left) / r.width * 20) * 5); });
      var vn = el('b', 'is-num is-pct', np.vol + '%');
      v.appendChild(vb); v.appendChild(vn);
      refs.vfill = vf; refs.vnum = vn;
      row.appendChild(v);
    }
    c.appendChild(row);
    if (d) c.appendChild(duoRow(d));
    return c;
  }

  function patchVolume() {
    if (!refs.vfill || !np || np.vol < 0) return;
    refs.vfill.style.width = np.vol + '%';
    refs.vnum.textContent = np.vol + '%';
  }
  function patchProgress() {
    clearTimeout(progTimer);
    if (!refs.fill || !np) return;
    var p = pos();
    refs.fill.style.width = Math.min(100, p / np.dur * 100) + '%';
    refs.now.textContent = clock(p);
    var d = refs.ride && duo(), g = d && d.guest, ahead = g && g.st === 'mine', q = ahead ? Math.min(np.dur, g.pos + (g.playing ? (Date.now() - tgAt) / 1000 : 0)) : p;
    if (refs.ride) { refs.ride.hidden = !d || !!ahead && g.title !== np.title; refs.ride.style.left = Math.min(100, q / np.dur * 100) + '%'; }
    if (ahead && g.playing && open) { progTimer = setTimeout(patchProgress, 1000); return; }
    if (np.playing && open) progTimer = setTimeout(patchProgress, 1000 - (p * 1000 % 1000) + 10);
  }

  function timerCard() {
    var c = el('section', 'is-card is-timers');
    c.appendChild(el('div', 'is-plbl', 'Timers'));
    refs.timers = [];
    timers.slice().sort(function (a, b) { return a.ends - b.ends; }).forEach(function (t) {
      var r = el('div', 'is-trow' + (leftOf(t) <= 10 ? ' soon' : ''));
      r.appendChild(svgIcon(ICON.timer));
      r.appendChild(t.label ? raw(el('span', 'is-tname', t.label)) : el('span', 'is-tname', 'Timer'));
      var n = el('b', 'is-num', clock(Math.ceil(leftOf(t))));
      r.appendChild(n);
      r.appendChild(btn('x', '\u00D7', 'Stop it', function () { S.send({ type: 'timer', op: 'cancel', id: t.id }); }));
      refs.timers.push({ t: t, n: n, r: r });
      c.appendChild(r);
    });
    return c;
  }
  function patchTimers() {
    (refs.timers || []).forEach(function (x) { var l = leftOf(x.t); x.n.textContent = clock(Math.ceil(l)); x.r.classList.toggle('soon', l <= 10); });
  }

  // ───────────── pocket ─────────────

  function loadPocket() {
    try {
      var p = JSON.parse(localStorage.getItem('sidearm.pocket') || '[]');
      return Array.isArray(p) ? p.filter(function (i) { return i && i.k && i.v; }).slice(0, 16) : [];
    } catch (e) { return []; }
  }
  function savePocket() { try { localStorage.setItem('sidearm.pocket', JSON.stringify(pocket)); } catch (e) {} }
  function isWeb(u) { return /^https?:\/\/[^\s]+$/i.test(u || ''); }
  function putInPocket(it, silent) {
    it.at = Date.now();
    pocket = pocket.filter(function (p) { return p.v !== it.v; });
    pocket.unshift(it);
    while (pocket.length > 16) { var gone = pocket.pop(); if (gone.k === 'file') S.send({ type: 'pocketForget', v: gone.v }); }
    savePocket();
    if (hiddenKey === 'pocket') hiddenKey = null;
    if (!silent) { sound('tick'); showFlash(T('In the pocket') + ' \u00B7 ' + pocket.length, 1500); }
    else renderPill();
    if (open) renderPanel(true);
  }
  function takeOut(it) {
    pocket = pocket.filter(function (p) { return p !== it; });
    savePocket();
    if (it.k === 'file') S.send({ type: 'pocketForget', v: it.v });
    renderPill(); if (open) renderPanel(true);
  }

  /** Drags go through Windows (the shell), so Discord and Explorer take files as files and links as links. */
  function dragOut(node, items) {
    node.draggable = true;
    node.addEventListener('dragstart', function (e) {
      e.preventDefault();
      e.stopPropagation();
      draggingOut = true;
      S.send({ type: 'pocketDrag', items: items.map(function (i) { return { k: i.k, v: i.v }; }) });
      setTimeout(function () { draggingOut = false; }, 30000);
    });
  }

  function pocketCard() {
    var c = el('section', 'is-card is-pocket');
    var h = el('div', 'is-phead'); h.appendChild(el('span', 'is-plbl', 'Pocket'));
    if (pocket.length) h.appendChild(btn('link', 'Empty', 'Take everything out', function () {
      pocket.forEach(function (it) { if (it.k === 'file') S.send({ type: 'pocketForget', v: it.v }); });
      pocket = []; savePocket(); renderPill(); renderPanel(true);
    }));
    c.appendChild(h);
    var grid = el('div', 'is-items');
    pocket.forEach(function (it) {
      var r = el('div', 'is-item is-' + it.k + (it.pending ? ' pending' : ''));
      if (it.thumb) { var im = new Image(); im.alt = ''; im.src = it.thumb; im.draggable = false; r.appendChild(im); }
      else if (it.k === 'image' && isWeb(it.v)) { var im2 = new Image(); im2.alt = ''; im2.referrerPolicy = 'no-referrer'; im2.src = it.v; im2.draggable = false; r.appendChild(im2); }
      else r.appendChild(svgIcon(ICON[it.k === 'link' ? 'link' : it.k === 'file' ? 'file' : 'note']));
      var tx = el('span', 'is-itx');
      tx.appendChild(raw(el('span', 'is-iv', it.t || it.v)));
      if (it.k === 'link') tx.appendChild(raw(el('span', 'is-ik', it.v.replace(/^https?:\/\/(www\.)?/, '').split('/')[0])));
      else tx.appendChild(el('span', 'is-ik', it.k === 'file' ? (size(it.size) || 'File') : it.k === 'image' ? 'Picture' : 'Text'));
      r.appendChild(tx);
      if (it.k === 'file') r.appendChild(btn('x ico', '\u2197', 'Show in its folder', function () { S.send({ type: 'pocketOpen', op: 'show', path: it.v }); }));
      // a link: copy it for Discord (Discord doesn't take links dragged in from other apps)
      if (it.k === 'link') r.appendChild(btn('x ico is-copy', '\u29C9', 'Copy the link', function () { S.send({ type: 'pocketCopy', k: 'link', v: it.v }); sound('tick'); showFlash(T('Copied: paste it with Ctrl+V'), 1800); }));
      r.appendChild(btn('x', '\u00D7', 'Take it out', function () { takeOut(it); }));
      r.title = T(it.k === 'link' ? 'Click to open in a tab · drag it anywhere' : 'Click to copy · drag it anywhere');
      r.addEventListener('click', function () {
        if (it.k === 'link') { S.send({ type: 'navigate', url: it.v, newTab: true }); close(); }
        else { S.send({ type: 'pocketCopy', k: it.k, v: it.v }); sound('tick'); showFlash(T(it.k === 'text' ? 'Copied' : 'Copied: paste it with Ctrl+V'), 1800); }
      });
      dragOut(r, [it]);
      grid.appendChild(r);
    });
    c.appendChild(grid);
    if (!pocket.length) c.appendChild(el('div', 'is-hint', 'Drop links, pictures, text or files on the island to keep them here'));
    return c;
  }

  /** What was dropped: a picture, a link (with its own words as the title), or text. Files go to the shell. */
  function fromDrop(dt) {
    var html = dt.getData('text/html') || '';
    var uri = (dt.getData('text/uri-list') || '').split(/\r?\n/).filter(function (l) { return l && l[0] !== '#'; })[0] || '';
    var text = dt.getData('text/plain') || '';
    var a = null, img = null;
    if (html) {
      try { var doc = new DOMParser().parseFromString(html, 'text/html'); a = doc.querySelector('a[href]'); img = doc.querySelector('img[src]'); } catch (e) {}
    }
    var href = a ? a.getAttribute('href') : '';
    if (!uri && isWeb(text.trim())) uri = text.trim();
    if (!uri && isWeb(href)) uri = href;
    var src0 = img ? img.getAttribute('src') || '' : '', imgSrc = isWeb(src0) || /^data:image\/(png|jpe?g|gif|webp|bmp);base64,/.test(src0) ? src0 : '';
    // a picture on its own (not a link that happens to have a picture in it)
    if (imgSrc && (!a || href === imgSrc || !uri || uri === imgSrc || /^data:/.test(imgSrc))) return { k: 'image', v: imgSrc, t: (img.getAttribute('alt') || '').trim().slice(0, 80) || (/^data:/.test(imgSrc) ? 'picture' : imgSrc.split('/').pop().split('?')[0]) || 'picture' };
    if (uri && isWeb(uri)) {
      if (/\.(png|jpe?g|gif|webp|avif|bmp)(\?|#|$)/i.test(uri)) return { k: 'image', v: uri, t: uri.split('/').pop().split('?')[0] };
      // the link's own words when there are any, else its address without the scheme
      var title = (a && a.textContent || '').replace(/\s+/g, ' ').trim();
      if (!title && text.trim() && text.trim() !== uri) title = text.trim();
      if (!title && img && img.getAttribute('alt')) title = img.getAttribute('alt');
      return { k: 'link', v: uri, t: (title || uri.replace(/^https?:\/\/(www\.)?/, '')).slice(0, 140) };
    }
    if (text.trim()) return { k: 'text', v: text.slice(0, 20000), t: '\u00AB' + text.trim().replace(/\s+/g, ' ').slice(0, 70) + '\u00BB' };
    return null;
  }
  function hasType(dt, t) { var ty = dt && dt.types; if (!ty) return false; for (var i = 0; i < ty.length; i++) if (ty[i] === t) return true; return false; }
  /** A picture's bytes to the shell (data\pocket); it answers with pocketAdd. */
  function saveBytes(file, name, about) {
    var r = new FileReader();
    r.onload = function () { S.send({ type: 'pocketSave', name: (about && about.k === 'image' && about.t) || name || 'picture', data: r.result }); };
    r.readAsDataURL(file);
  }
  function wantsDrop(e) {
    var ty = e.dataTransfer && e.dataTransfer.types;
    if (!ty || draggingOut) return false;
    for (var i = 0; i < ty.length; i++) if (ty[i] === 'Files' || ty[i] === 'text/plain' || ty[i] === 'text/uri-list') return true;
    return false;
  }
  function onDrop(e) {
    if (!wantsDrop(e)) return;
    e.preventDefault(); e.stopPropagation();
    dragDepth = 0; pill.classList.remove('over');
    var dt = e.dataTransfer;
    var fromPage = hasType(dt, 'text/html') || hasType(dt, 'text/uri-list');
    // a picture dragged out of a page arrives as a file with no path (and often a data: address): its bytes are read
    // here and saved by the shell, so it goes out again as a real file (22 Dec: Discord got only text before)
    if (dt.files && dt.files.length && fromPage) {
      var pic = Array.prototype.filter.call(dt.files, function (f) { return /^image\//.test(f.type) && f.size > 0 && f.size <= 25 * 1048576; })[0];
      if (pic) { saveBytes(pic, pic.name, fromDrop(dt)); renderPill(); return; }
    }
    if (dt.files && dt.files.length) {
      // the page can't see a file's path; the shell can, from the same File objects
      var wv = window.chrome && window.chrome.webview;
      if (wv && wv.postMessageWithAdditionalObjects) wv.postMessageWithAdditionalObjects({ type: 'pocketFiles' }, dt.files);
      renderPill();
      return;
    }
    var it = fromDrop(dt);
    if (!it) { renderPill(); return; }
    if (it.k === 'image' && /^data:image\//.test(it.v)) { S.send({ type: 'pocketSave', name: it.t, data: it.v }); renderPill(); return; }
    // a picture is saved as a file right away, so it still drags into Discord when the site's link stops working
    if (it.k === 'image') { it.pending = true; S.send({ type: 'pocketFetch', url: it.v, referer: '' }); }
    putInPocket(it);
  }
  document.addEventListener('dragenter', function (e) { if (!wantsDrop(e)) return; dragDepth++; if (dragDepth === 1) renderPill(); });
  document.addEventListener('dragleave', function (e) { if (!wantsDrop(e)) return; dragDepth = Math.max(0, dragDepth - 1); if (!dragDepth) renderPill(); });
  [pill, panel].forEach(function (n) {
    n.addEventListener('dragover', function (e) { if (wantsDrop(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; pill.classList.add('over'); } });
    n.addEventListener('dragleave', function () { pill.classList.remove('over'); });
    n.addEventListener('drop', onDrop);
  });
  document.addEventListener('drop', function (e) { if (dragDepth) { dragDepth = 0; renderPill(); } if (wantsDrop(e)) e.preventDefault(); });
  document.addEventListener('dragover', function (e) { if (wantsDrop(e)) e.preventDefault(); }); // a stray drop mustn't navigate the strip
  document.addEventListener('dragend', function () { draggingOut = false; if (dragDepth) { dragDepth = 0; renderPill(); } });

  // ───────────── action wheel ─────────────

  function wheelActions() {
    var a = [];
    var led = duo(); led = led && led.guest && led.here;
    if (np) {
      if (!led) a.push({ id: 'prev', icon: '\u23EE\uFE0E', label: 'Previous', run: function () { media('prev'); } });
      a.push({ id: 'toggle', icon: np.playing ? '\u23F8\uFE0E' : '\u25B6\uFE0E', label: np.playing ? 'Pause' : 'Play', run: function () { media('toggle'); } });
      if (!led) a.push({ id: 'next', icon: '\u23ED\uFE0E', label: 'Next', run: function () { media('next'); } });
      a.push({ id: 'mute', icon: np.muted ? '\uD83D\uDD07\uFE0E' : '\uD83D\uDD0A\uFE0E', label: np.muted ? 'Unmute the tab' : 'Mute the tab', run: function () { S.send({ type: 'mute', id: np.tab }); } });
      a.push({ id: 'tab', icon: '\u2197', label: 'Go to the tab', run: function () { S.send({ type: 'tab', op: 'activate', id: np.tab }); } });
    }
    a.push({ id: 'shot', icon: '\u25A3', label: 'Screenshot', run: function () { S.send({ type: 'cmd', name: 'shot' }); } });
    a.push({ id: 'pocket', icon: '\u25A4', label: 'Pocket', run: function () { openPanel(true); } });
    a.push({ id: 'hide', icon: '\u2715', label: 'Hide', run: hideIsland });
    return a;
  }
  function renderWheel(body) {
    body.classList.add('is-wheelbox');
    var acts = wheelActions(), n = acts.length, R = 118, CX = 150 - 24; // box 300 wide, spokes 48
    var w = el('div', 'is-wheel');
    acts.forEach(function (a, i) {
      var ang = Math.PI * (n === 1 ? 0.5 : i / (n - 1));
      var b = el('div', 'is-spoke');
      b.dataset.act = a.id;
      b.style.left = Math.round(CX - Math.cos(ang) * R) + 'px';
      b.style.top = Math.round(Math.sin(ang) * R * 0.85) + 'px';
      b.style.setProperty('--i', i);
      b.appendChild(el('span', 'is-sico', a.icon));
      w.appendChild(b);
      a.node = b;
    });
    w._acts = acts;
    refs.wheel = w;
    var lbl = el('div', 'is-wlbl', 'Release over an action');
    refs.wlbl = lbl;
    body.appendChild(w); body.appendChild(lbl);
  }
  function wheelHit(x, y) {
    if (!refs.wheel) return null;
    var hit = null;
    refs.wheel._acts.forEach(function (a) {
      var r = a.node.getBoundingClientRect();
      var on = x >= r.left - 6 && x <= r.right + 6 && y >= r.top - 6 && y <= r.bottom + 6;
      a.node.classList.toggle('on', on);
      if (on) hit = a;
    });
    var t = hit ? T(hit.label) : T('Release over an action');
    if (refs.wlbl && refs.wlbl.textContent !== t) { refs.wlbl.textContent = t; S.queueLayout(); }
    return hit;
  }

  // ───────────── opening and closing ─────────────

  function place() {
    var pr = pill.getBoundingClientRect();
    var vw = document.documentElement.clientWidth;
    // never narrower than the capsule (Knight, 18 Dec), never wider than the window
    var compact = vw < 640;
    var want = wheelOn ? 300 : compact ? Math.min(340, vw - 12) : panelMode === 'event' ? 360 : 380;
    var w = Math.min(vw - 12, Math.max(Math.ceil(pr.width) + (wheelOn ? 0 : 16), want));
    var cx = pr.left + pr.width / 2;
    var left = Math.round(Math.max(6, Math.min(vw - 6 - w, cx - w / 2)));
    panel.style.width = w + 'px';
    panel.style.left = left + 'px';
    // the panel starts where the capsule is and grows out of it (the action wheel hangs under it instead)
    var top = wheelOn ? Math.round(pr.bottom + 4) : Math.round(pr.top);
    panel.style.top = top + 'px';
    panel.style.setProperty('--ox', Math.round(cx - left) + 'px');
    var max = S.state.room ? Math.max(160, Math.floor(S.state.room / (window.devicePixelRatio || 1)) - top - 8) : 560;
    // in a small window it takes at most about two thirds of the height, not the whole page
    if (S.state.room) max = Math.min(max, Math.max(220, Math.round(S.state.room / (window.devicePixelRatio || 1) * 0.68)));
    panel.style.maxHeight = max + 'px';
    return { pill: pr, left: left, top: top, w: w };
  }

  function openPanel(byClick, anim) {
    if (byClick) {
      if (panelMode === 'event') { clearTimeout(burstTimer); burst = null; burstQueue = []; }
      panelMode = 'full';
    }
    if (open) { panel.classList.toggle('is-wheelmode', wheelOn); panel.classList.toggle('is-burst', panelMode === 'event'); renderPanel(true); place(); S.queueLayout(); return; }
    if (pill.hidden && !wheelOn) renderPill();
    if (pill.hidden && !wheelOn) return;
    if (panelMode === 'full') { S.closePanel(); S.closePalette(); }
    open = true;
    panel.hidden = false;
    panel.className = 'island-panel' + (wheelOn ? ' is-wheelmode' : '') + (panelMode === 'event' ? ' is-burst' : '');
    pill.classList.add('open');
    renderPanel(true);
    var g = place();
    if (!wheelOn) askBack(g);
    if (!wheelOn) animateOpen(anim || cfg.anim, g); // first: it starts the room small, at the capsule
    S.reportLayout();
    settle();
  }

  // Frosted glass (Knight, 24 Dec). The strip and the page are separate engine windows, so a CSS blur can't see the page:
  // the shell sends the piece under the panel once, already blurred down to a few pixels, and it stays put like Mica.
  var backSeq = 0;
  function askBack(g) {
    panel.classList.remove('mica'); pill.classList.remove('mica'); panel.style.removeProperty('--back');
    var k = window.devicePixelRatio || 1;
    S.send({ type: 'islandBack', id: ++backSeq, x: Math.round(g.left * k), y: Math.round(g.top * k), w: Math.round(g.w * k), h: Math.round((panel.offsetHeight || 260) * k) });
  }
  function onBack(m) {
    if (!open || wheelOn || m.id !== backSeq || !/^data:image\/png;base64,[\w+/=]+$/.test(m.img || '')) return;
    panel.style.setProperty('--back', 'url(' + m.img + ')');
    panel.classList.add('mica'); pill.classList.add('mica');
  }

  /** Every opening animation is over after ~0.7 s, whatever happened meanwhile (the window hidden, the strip asleep):
   *  the panel was once left black and empty, its content stuck on the first frame of its fade (Knight, 22 Dec). */
  // While the panel grows out of the capsule, the room the strip asks Windows for grows with it, frame by frame:
  // cut at the final size at once, the empty rest showed as a dark box under the growing panel (Knight, 22 Dec).
  var grow = null, growRaf = 0;
  function growRoom(g, h, down) {
    cancelAnimationFrame(growRaf);
    var from = down ? { x: g.left, y: g.top, w: g.w, h: Math.min(h, g.pill.height) } : { x: g.pill.left, y: g.pill.top, w: g.pill.width, h: g.pill.height };
    var to = { x: g.left, y: g.top, w: g.w, h: h }, t0 = performance.now(), dur = 340;
    (function step(now) {
      var p = Math.min(1, (now - t0) / dur), e = 1 - Math.pow(1 - p, 3);
      if (!open || p >= 1) { grow = null; S.queueLayout(); return; }
      grow = { x: from.x + (to.x - from.x) * e, y: from.y + (to.y - from.y) * e, w: from.w + (to.w - from.w) * e, h: from.h + (to.h - from.h) * e, r: 22 };
      S.reportLayout();
      growRaf = requestAnimationFrame(step);
    })(t0);
  }
  var settleTimer = 0;
  function settle() {
    clearTimeout(settleTimer);
    settleTimer = setTimeout(function () {
      if (!open) return;
      panel.getAnimations({ subtree: true }).forEach(function (a) { if (a.effect && a.effect.getTiming().iterations !== Infinity) try { a.finish(); } catch (e) {} });
      S.queueLayout();
    }, 700);
  }
  document.addEventListener('visibilitychange', function () { if (!document.hidden && open) settle(); });
  window.addEventListener('focus', function () { if (open) settle(); });
  if (window.ResizeObserver) new ResizeObserver(function () { if (open) S.queueLayout(); }).observe(panel);

  /** Closes the panel; true when there was one to close (Esc uses it). */
  function close() {
    clearTimeout(progTimer);
    if (!open) return false;
    open = false; wheelOn = false;
    if (panelMode === 'event') { clearTimeout(burstTimer); burst = null; burstQueue = []; }
    panelMode = 'full';
    hoverPanel = false;
    panel.hidden = true;
    panel.className = 'island-panel'; panel.style.removeProperty('--back'); pill.classList.remove('mica'); backSeq++;
    panel.getAnimations().forEach(function (a) { a.cancel(); });
    fx.textContent = '';
    pill.classList.remove('open');
    renderPill();
    S.queueLayout();
    return true;
  }

  function hideIsland() {
    hiddenKey = mode === 'pocket' ? 'pocket' : npKey();
    close();
    renderPill();
  }

  // ───────────── opening animations ─────────────
  // The panel opens out of the capsule: Morph grows its clip from the capsule's own shape; Holster slides it down
  // from under the capsule. The six extras (Wax seal, Scroll, Shell casing, Ink, Target lock, Old monitor) belong to
  // events, one each, picked in Settings → Feel. Everything stays inside the panel and is cleaned up after a second.

  function spawn(cls, parent) { var s = el('span', 'ifx ' + cls); (parent || panel).appendChild(s); return s; }
  function animateOpen(a, g) {
    var mo = motion();
    clearTimeout(cleanTimer);
    fx.textContent = '';
    if (mo === 'off') return;
    var h = panel.offsetHeight, w = g.w;
    panel.style.setProperty('--h', h + 'px');
    // the capsule's box inside the panel
    var l = Math.max(0, g.pill.left - g.left), r = Math.max(0, g.left + w - g.pill.right), b = Math.max(0, h - g.pill.height);
    var fromCapsule = 'inset(0px ' + r + 'px ' + b + 'px ' + l + 'px round ' + (g.pill.height / 2) + 'px)';
    var whole = 'inset(0px 0px 0px 0px round 22px)';
    if (mo === 'calm') { panel.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 140 }); return; }
    growRoom(g, h, a === 'holster');
    var body = panel.querySelector('.is-body');
    if (a === 'morph' || a === 'holster' || ANIMS.indexOf(a) < 0) {
      if (a === 'holster') panel.animate([{ clipPath: 'inset(0px 0px ' + b + 'px 0px round 22px)', transform: 'translateY(-4px)' }, { clipPath: whole, transform: 'none' }], { duration: 240, easing: 'cubic-bezier(.2,.9,.3,1.05)' });
      else panel.animate([{ clipPath: fromCapsule }, { clipPath: whole }], { duration: 340, easing: 'cubic-bezier(.2,.9,.25,1.08)' });
      if (body) body.animate([{ opacity: 0, transform: 'translateY(-4px)' }, { opacity: 1, transform: 'none' }], { duration: 180, delay: 110, fill: 'backwards', easing: 'ease-out' });
      return;
    }
    // the extras: the capsule opens first, then the event's own effect plays over it
    // (Scroll, Ink and Target lock reveal the panel with their own clip, so the capsule's is left out for them)
    if (a !== 'scroll' && a !== 'ink' && a !== 'lock') panel.animate([{ clipPath: fromCapsule }, { clipPath: whole }], { duration: 280, easing: 'cubic-bezier(.2,.9,.25,1.05)' });
    void panel.offsetWidth;
    panel.classList.add('ia-' + a);
    if (a === 'seal') { spawn('seal-l'); spawn('seal-r'); }
    else if (a === 'scroll') { spawn('rod rod-top'); spawn('rod rod-bot'); }
    else if (a === 'shell') {
      spawn('flash'); spawn('casing');
      pill.classList.remove('recoil'); void pill.offsetWidth; pill.classList.add('recoil');
    }
    else if (a === 'ink') { spawn('blot'); spawn('drop d1'); spawn('drop d2'); spawn('drop d3'); }
    else if (a === 'lock') {
      var ret = spawn('reticle', fx);
      ret.style.left = (g.pill.left + g.pill.width / 2 - 14) + 'px'; ret.style.top = (g.pill.top + g.pill.height / 2 - 14) + 'px';
      var ox = parseFloat(panel.style.getPropertyValue('--ox')) || w / 2;
      [['tl', 0, 0], ['tr', w, 0], ['bl', 0, h], ['br', w, h]].forEach(function (c) {
        var bk = spawn('bracket ' + c[0]);
        bk.style.setProperty('--dx', (ox - c[1]) + 'px'); bk.style.setProperty('--dy', (-c[2] - 10) + 'px');
      });
      spawn('scanline');
    }
    else if (a === 'crt') { spawn('crt-dot'); spawn('crt-line'); spawn('crt-lines'); }
    cleanTimer = setTimeout(function () {
      Array.prototype.forEach.call(panel.querySelectorAll('.ifx'), function (n) { n.remove(); });
      fx.textContent = ''; pill.classList.remove('recoil');
      ANIMS.forEach(function (x) { panel.classList.remove('ia-' + x); }); // over: later re-renders mustn't replay it
    }, 1100);
  }

  // ───────────── pointer: click, swipes, hold, wheel ─────────────

  [pill, panel].forEach(function (n) {
    n.addEventListener('pointerenter', function () { hoverPanel = true; });
    n.addEventListener('pointerleave', function () { hoverPanel = false; });
  });

  pill.addEventListener('mousedown', function (e) { e.stopPropagation(); }); // not a window drag
  pill.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    press = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, hold: 0 };
    try { pill.setPointerCapture(e.pointerId); } catch (x) {}
    press.hold = setTimeout(function () {
      if (!press || press.moved) return;
      press.wheel = true;
      if (open) { if (panelMode === 'event') { clearTimeout(burstTimer); burst = null; burstQueue = []; } open = false; panel.hidden = true; panelMode = 'full'; }
      wheelOn = true;
      openPanel(false);
    }, 450);
  });
  pill.addEventListener('pointermove', function (e) {
    if (!press || e.pointerId !== press.id) return;
    if (press.wheel) { wheelHit(e.clientX, e.clientY); return; }
    if (Math.abs(e.clientX - press.x) + Math.abs(e.clientY - press.y) > 10) { press.moved = true; clearTimeout(press.hold); }
  });
  function endPress(e, cancelled) {
    if (!press || e.pointerId !== press.id) return;
    var p = press; press = null;
    clearTimeout(p.hold);
    try { pill.releasePointerCapture(e.pointerId); } catch (x) {}
    if (p.wheel) {
      var hit = cancelled ? null : wheelHit(e.clientX, e.clientY);
      close();
      if (hit) hit.run();
      return;
    }
    if (cancelled) return;
    var dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) {
      if (p.moved) return;
      if (mode === 'dot') { hiddenKey = null; renderPill(); return; }
      // a click: an event that's showing opens into the full panel; the full panel closes
      if (open && panelMode === 'full') close();
      else { if (open) { open = false; panel.hidden = true; } openPanel(true); }
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) {
      var led = duo(); if (led && led.guest && led.here) showFlash(fill('{1} picks the songs', led.who[0].name), 1800);
      else if (np) { media(dx > 0 ? 'next' : 'prev'); showFlash(T(dx > 0 ? 'Next track' : 'Previous track'), 1200); }
    } else if (dy < 0) { if (burst) dismissBurst(); else hideIsland(); }
    else if (np) { S.send({ type: 'cmd', name: 'mini' }); showFlash(T('Mini-player'), 1200); } // down: the music goes over the game
    else openPanel(true); // nothing playing: the full panel
  }
  pill.addEventListener('pointerup', function (e) { endPress(e, false); });
  pill.addEventListener('pointercancel', function (e) { endPress(e, true); });
  pill.addEventListener('click', function (e) { e.preventDefault(); });
  pill.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (open && panelMode === 'full') close(); else openPanel(true); }
  });

  function setVolume(v) {
    if (!np) return;
    v = Math.max(0, Math.min(100, v));
    var first = Date.now() >= volUntil;
    np.vol = v;
    volUntil = Date.now() + 1200;
    media('volume', v);
    if (first || mode !== 'music') renderPill();
    else {
      // only the bar and the number change: the capsule keeps its width
      var f = pillIn.querySelector('.is-pvol i'), n = pillIn.querySelector('.is-pct');
      if (f && n) { f.style.width = v + '%'; n.textContent = v + '%'; } else renderPill();
    }
    clearTimeout(setVolume.t);
    setVolume.t = setTimeout(renderPill, 1250);
    if (open) renderPanel(false);
  }
  function onWheel(e) {
    if (e.ctrlKey || !np) return;
    e.preventDefault(); e.stopPropagation();
    setVolume(vol() + (e.deltaY < 0 ? 5 : -5));
  }
  pill.addEventListener('wheel', onWheel, { passive: false });
  panel.addEventListener('wheel', function (e) { if (e.target.closest && e.target.closest('.is-music')) onWheel(e); }, { passive: false });

  document.addEventListener('pointerdown', function (e) {
    if (open && panelMode === 'full' && !pill.contains(e.target) && !panel.contains(e.target)) close();
  }, true);
  window.addEventListener('blur', function () { if (!draggingOut && open && panelMode === 'full' && !wheelOn) close(); });

  // ───────────── from the shell ─────────────

  function onIsland(m) {
    var k = m.kind;
    if (k === 'download') {
      var d = downloads[m.id] = downloads[m.id] || { id: m.id };
      d.name = m.name || d.name || 'file'; d.state = m.state; d.got = m.got || 0; d.total = m.total || d.total || 0;
      if (m.state === 'going') {
        if (!d.told) {
          d.told = true;
          addEvent({ kind: 'download', key: 'dl' + m.id, dlId: m.id, state: 'going', icon: 'down', title: T('Downloading'), sub: d.name, rawTitle: false, short: d.name });
        } else { renderPill(); if (open) renderPanel(false); }
        return;
      }
      delete downloads[m.id];
      if (m.state === 'done') {
        var item = { k: 'file', v: m.path, t: d.name, size: d.total || d.got };
        putInPocket(item, true);
        addEvent({ kind: 'download', key: 'dl' + m.id, state: 'done', icon: 'down', file: m.path, title: T('Downloaded'), sub: d.name + (item.size ? ' \u00B7 ' + size(item.size) : ''), short: d.name, sound: 'done',
          actions: [{ label: 'Open', main: true, run: function () { S.send({ type: 'download', op: 'open', path: m.path }); } },
                    { label: 'Show in folder', run: function () { S.send({ type: 'download', op: 'show', path: m.path }); } }] });
      } else addEvent({ kind: 'note', key: 'dl' + m.id, icon: 'note', title: T('Download failed'), sub: d.name, short: T('Download failed') });
      renderPill();
      return;
    }
    if (k === 'shot') {
      putInPocket({ k: 'file', v: m.path, t: m.name, size: m.size, thumb: m.thumb }, true);
      addEvent({ kind: 'shot', icon: 'shot', thumb: m.thumb, file: m.path, title: T('Screenshot saved'), sub: m.name, short: T('Screenshot saved'), sound: 'shutter',
        actions: [{ label: 'Copy', main: true, run: function () { S.send({ type: 'pocketCopy', k: 'file', v: m.path }); showFlash(T('Copied: paste it with Ctrl+V'), 1800); } },
                  { label: 'Show in folder', run: function () { S.send({ type: 'download', op: 'show', path: m.path }); } }] });
      return;
    }
    if (k === 'copied') {
      addEvent({ kind: 'copied', icon: 'link', title: T(m.cleaned ? 'Link copied, tracking removed' : 'Link copied'), sub: m.text, short: T(m.cleaned ? 'Copied, tracking removed' : 'Link copied'),
        qr: m.text,
        actions: [{ label: 'QR code', title: 'Show it as a QR code for your phone', toggle: true, run: function () { var ev = burst && burst.qr === m.text ? burst : events.filter(function (e) { return e.qr === m.text; })[0]; if (ev) { ev.showQr = !ev.showQr; clearTimeout(burstTimer); if (open) renderPanel(true); } } },
                  { label: 'Into the pocket', run: function () { putInPocket({ k: 'link', v: m.text, t: m.title || m.text.replace(/^https?:\/\/(www\.)?/, '') }); } }] });
      return;
    }
    if (k === 'gesture') {
      // a stroke on a page: the capsule says what it did, with an arrow for it (no card)
      var g = GESTURES[m.a];
      if (!g) return;
      addEvent({ kind: 'gesture', look: 'gesture', key: 'gesture', icon: 'gesture', glyph: g[0], title: T(g[1]), short: T(g[1]) });
      return;
    }
    if (k === 'raven') {
      // 1.0: a song can be joined from here; a ping comes with its spot, close up
      var join = m.song ? [{ label: 'Listen together', main: true, bigOnly: true, run: function () { S.send({ type: 'cmd', name: 'tgJoin', key: m.key, id: m.song }); } }] : [];
      addEvent({ kind: 'raven', key: 'rv' + m.key, av: m.av, title: m.name, rawTitle: true, sub: m.text, short: m.name + ': ' + m.text, sound: 'letter', thumb: m.thumb || '', spot: m.thumb ? { x: m.x, y: m.y, w: m.w, h: m.h } : null,
        actions: join.concat([{ label: 'Open the chat', bigOnly: true, run: function () { S.send({ type: 'cmd', name: 'ravenChat', key: m.key }); } }]) });
      return;
    }
    if (k === 'request') {
      addEvent({ kind: 'request', key: 'rq' + m.key, av: m.av, icon: 'friend', title: m.name || T('Someone'), rawTitle: !!m.name, sub: T('wants to be friends'), short: (m.name || T('Someone')) + ' \u00B7 ' + T('wants to be friends'), sound: 'letter',
        actions: [{ label: 'Show', main: true, run: function () { S.send({ type: 'cmd', name: 'ravenRequests' }); } }] });
      return;
    }
    if (k === 'timerdone') {
      addEvent({ kind: 'timerdone', icon: 'timer', title: T("Time's up"), sub: m.text, short: m.text ? T("Time's up") + ': ' + m.text : T("Time's up") });
      return;
    }
  }

  /** An old message that no longer holds: "playing sound, muted" once no tab is muted; any message after 3 minutes. */
  function stale(e) {
    if (e.kind !== 'note' && e.kind !== 'gesture') return false;
    if (Date.now() - e.at > 180000) return true;
    if (e.cmd === 'unmute') return !(S.state.tabs || []).some(function (t) { return t.muted; });
    return false;
  }
  function forget(ev) { events = events.filter(function (e) { return e !== ev; }); }

  /** The strip's own messages (they used to run along the ticker). False when the island is off. */
  function note(text, action, look) {
    if (!cfg.on || !text) return false;
    text = T(text);
    look = LOOKS[look] ? look : '';
    addEvent({ kind: 'note', look: look, sound: look === 'download' ? 'done' : undefined, key: 'note:' + text, icon: look ? LOOKS[look] : 'note', title: text, rawTitle: true, short: text, cmd: action && action.cmd,
      actions: action && action.label ? [{ label: action.label, main: true, run: function () { S.send({ type: 'cmd', name: action.cmd }); } }] : [] });
    return true;
  }

  document.addEventListener('sidearm-init', function (e) {
    var m = e.detail || {};
    cfg.on = m.island !== false;
    cfg.anim = m.islandAnim === 'holster' ? 'holster' : 'morph';
    if (m.islandAnims) for (var k in m.islandAnims) if (ANIMS.indexOf(m.islandAnims[k]) >= 0) cfg.anims[k] = m.islandAnims[k];
    // files in the pocket from last time: the shell checks they're still there and lets them be dragged again
    var files = pocket.filter(function (i) { return i.k === 'file'; }).map(function (i) { return i.v; });
    if (files.length) S.send({ type: 'pocketKnown', paths: files });
    pocket.forEach(function (i) {
      i.pending = false;
      // a picture kept only as its address (an older pocket, or the fetch failed): try to save it as a file again
      if (i.k === 'image' && isWeb(i.v) && !i.tried) { i.tried = true; i.pending = true; S.send({ type: 'pocketFetch', url: i.v, referer: '' }); }
    });
    if (!cfg.on && open) close();
    renderPill();
  });
  document.addEventListener('sidearm-nowplaying', function (e) {
    var before = npKey();
    np = e.detail || null; npAt = Date.now();
    if (npKey() !== before && hiddenKey !== 'pocket') hiddenKey = null;
    renderPill();
  });
  document.addEventListener('sidearm-timers', function (e) { timers = (e.detail || []).slice(); renderPill(); });
  document.addEventListener('sidearm-island', function (e) {
    var m = e.detail || {};
    if (m.type === 'island') onIsland(m);
    else if (m.type === 'islandBack') onBack(m);
    else if (m.type === 'islandTg') { tg = m.tg || null; tgAt = Date.now(); renderPill(); }
    else if (m.type === 'pocketAdd') {
      (m.items || []).forEach(function (it) { putInPocket(it, true); });
      if ((m.items || []).length) { sound('tick'); showFlash(T('In the pocket') + ' \u00B7 ' + pocket.length, 1500); }
    }
    else if (m.type === 'pocketFetched') {
      var it = pocket.filter(function (p) { return p.v === m.url; })[0];
      if (it) {
        if (m.item) { m.item.t = it.t || m.item.t; m.item.src = m.url; pocket[pocket.indexOf(it)] = m.item; }
        else it.pending = false; // kept as the picture's address
        savePocket(); if (open) renderPanel(true);
      }
    }
    else if (m.type === 'pocketGone') { pocket = pocket.filter(function (p) { return !(p.k === 'file' && (m.paths || []).indexOf(p.v) >= 0); }); savePocket(); renderPill(); }
    else if (m.type === 'pocketDragEnd') draggingOut = false;
  });
  window.addEventListener('resize', function () { fitTicker(); if (open) { place(); S.queueLayout(); } });

  function spots() {
    if (open && grow) return [grow];
    // the room is exactly the panel: a few spare pixels under it showed as a black strip (Knight, 24 Dec)
    if (open && !wheelOn) return [{ x: panel.offsetLeft, y: panel.offsetTop, w: panel.offsetWidth, h: panel.offsetHeight, r: panel.classList.contains('compact') ? 18 : 22, exact: true }];
    if (!open || !wheelOn || !refs.wheel) return null;
    var out = [], pl = panel.offsetLeft, pt = panel.offsetTop;
    function add(n, pad) {
      var x = pl, y = pt, p = n;
      while (p && p !== panel) { x += p.offsetLeft; y += p.offsetTop; p = p.offsetParent; }
      out.push({ x: x - pad, y: y - pad, w: n.offsetWidth + 2 * pad, h: n.offsetHeight + 2 * pad, r: Math.min(n.offsetWidth, n.offsetHeight) / 2 + pad });
    }
    Array.prototype.forEach.call(refs.wheel.querySelectorAll('.is-spoke'), function (s) { add(s, 6); });
    if (refs.wlbl) add(refs.wlbl, 2);
    return out;
  }

  window.SidearmIsland = {
    spots: spots, close: close, note: note, on: function () { return cfg.on; },
    open: function () { openPanel(true); }, render: renderPill, _pocket: function () { return pocket; }, _events: function () { return events; }
  };
  renderPill();
})();
