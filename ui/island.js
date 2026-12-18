/* Sidearm 1.0: the island. A pill in the strip for what's going on (music in any tab, timers, the pocket) that
   opens into a panel growing out of it.
   - hover or click opens it (a click keeps it open); Esc or a click elsewhere closes it
   - the mouse wheel over it changes the playing page's volume
   - swipe it sideways: next / previous track; up: hide it until something changes; down: keep it open
   - hold it: the action wheel (release over an action to pick it)
   - drop links, pictures or text on it: they go into the pocket; drag them out again into any app
   The strip (app.js) gives it send/state/layout through window.SidearmStrip. Nothing ticks while it's closed,
   apart from the timer countdown the strip already had. */
(function () {
  'use strict';
  var S = window.SidearmStrip;
  if (!S || document.body.classList.contains('tabs-only') || /[?&]view=tabs/.test(location.search)) return;
  var slot = document.getElementById('islandSlot'), root = document.getElementById('root'), strip = document.getElementById('strip');
  if (!slot) return;

  var cfg = { on: true, anim: 'morph' };
  var np = null, npAt = 0, timers = [], pocket = loadPocket();
  var flash = null, flashTimer = 0, volUntil = 0, hiddenKey = null, dragDepth = 0;
  var open = false, pinned = false, mode = 'music', hoverTimer = 0, leaveTimer = 0, progTimer = 0, tickTimer = 0;
  var press = null, wheelOn = false, draggingOut = false;

  var pill = document.createElement('button');
  pill.id = 'island'; pill.className = 'island'; pill.hidden = true; pill.type = 'button';
  pill.setAttribute('aria-label', 'Island');
  slot.appendChild(pill);
  var panel = document.createElement('div');
  panel.id = 'islandPanel'; panel.className = 'island-panel'; panel.hidden = true; panel.tabIndex = -1;
  root.appendChild(panel);
  var fx = document.createElement('div'); // effects that sit over the pill (target lock's reticle)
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
  function skew() { return S.state.clockSkew || 0; }

  // ───────────── what the pill shows ─────────────

  function npKey() { return np ? np.tab + '|' + np.title : ''; }
  function pos() { return np ? Math.min(np.dur || 1e9, np.pos + (np.playing ? (Date.now() - npAt) / 1000 * (np.rate || 1) : 0)) : 0; }
  function soonest() {
    var list = timers.slice().sort(function (a, b) { return a.ends - b.ends; });
    return list[0] || null;
  }
  function leftOf(t) { return (t.ends - (Date.now() + skew())) / 1000; }

  /** music, timer, two (music + timer), pocket, drop, flash, or '' (nothing to show). */
  function pickMode() {
    if (dragDepth > 0) return 'drop';
    if (flash) return 'flash';
    var t = soonest(), music = np && hiddenKey !== npKey();
    if (t && leftOf(t) <= 60) return music ? 'two' : 'timer';
    if (music && t) return 'two';
    if (music) return 'music';
    if (t) return 'timer';
    if (pocket.length && hiddenKey !== 'pocket') return 'pocket';
    return '';
  }

  function cover(size) {
    var c = el('span', 'is-cover');
    c.style.width = c.style.height = size + 'px';
    if (np && np.art) {
      var img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer'; img.src = np.art;
      img.onerror = function () { img.remove(); };
      c.appendChild(img);
    }
    return c;
  }

  function renderPill() {
    var m = cfg.on ? pickMode() : (dragDepth > 0 ? 'drop' : '');
    strip.classList.toggle('has-island', cfg.on);
    if (!m) {
      if (!pill.hidden) { pill.hidden = true; close(); S.queueLayout(); }
      return;
    }
    mode = m;
    pill.hidden = false;
    pill.className = 'island is-' + m + (np && np.playing ? ' playing' : '');
    pill.textContent = '';
    var t = soonest();
    if (m === 'drop') pill.appendChild(el('span', 'is-lbl', 'Drop into the pocket'));
    else if (m === 'flash') pill.appendChild(el('span', 'is-lbl', flash.text));
    else if (m === 'pocket') {
      pill.appendChild(el('span', 'is-lbl', 'Pocket'));
      pill.appendChild(el('b', 'is-num', String(pocket.length)));
    } else {
      if (m === 'music' || m === 'two') {
        pill.appendChild(cover(21));
        pill.appendChild(raw(el('span', 'is-title', np.title || np.site || '')));
        if (Date.now() < volUntil) {
          // the volume shows beside the title, so the pill keeps its look while the wheel turns
          var vb = el('span', 'is-pvol'); var vf = el('i'); vf.style.width = (np.vol < 0 ? 100 : np.vol) + '%'; vb.appendChild(vf);
          pill.appendChild(vb);
          pill.appendChild(el('b', 'is-num', (np.vol < 0 ? 100 : np.vol) + '%'));
        } else if (np.playing) { var eq = el('span', 'is-eq'); eq.innerHTML = '<i></i><i></i><i></i>'; pill.appendChild(eq); }
      }
      if (m === 'two') pill.appendChild(el('span', 'is-sep'));
      if ((m === 'timer' || m === 'two') && t) {
        var left = leftOf(t);
        var tb = el('span', 'is-timer' + (left <= 10 ? ' soon' : ''));
        tb.appendChild(el('span', 'is-ico', '\u25F7'));
        if (t.label && m === 'timer') tb.appendChild(raw(el('span', 'is-tlabel', t.label)));
        tb.appendChild(el('b', 'is-num', clock(Math.ceil(left))));
        pill.appendChild(tb);
      }
    }
    pill.title = m === 'music' || m === 'two' ? (np.title || '') + (np.artist ? ' \u00B7 ' + np.artist : '') : '';
    scheduleTick();
    if (open) renderPanel(false);
  }

  /** The pill's countdown ticks once a second, only while a timer is shown. */
  function scheduleTick() {
    clearTimeout(tickTimer);
    if (mode !== 'timer' && mode !== 'two') return;
    tickTimer = setTimeout(renderPill, 1000 - (Date.now() % 1000) + 5);
  }

  function showFlash(text, ms) {
    flash = { text: text };
    clearTimeout(flashTimer);
    flashTimer = setTimeout(function () { flash = null; renderPill(); }, ms || 2200);
    renderPill();
  }

  // ───────────── the panel ─────────────

  function btn(cls, label, title, fn) {
    var b = el('button', 'is-btn ' + (cls || ''), label);
    if (title) b.title = title;
    b.type = 'button';
    b.addEventListener('click', function (e) { e.stopPropagation(); fn(); });
    return b;
  }
  function media(a, v) { if (np) S.send({ type: 'media', a: a, tab: np.tab, v: v }); }

  var refs = {};
  function renderPanel(fresh) {
    if (!open) return;
    var focusKey = mode + '|' + npKey() + '|' + timers.length + '|' + pocket.length + '|' + (np && np.playing) + '|' + (np && np.vol >= 0) + '|' + wheelOn;
    // the volume and the progress are patched in place: rebuilding on every wheel step restarted the opening
    // animation's fade each time, and the panel stayed black while the wheel turned (Knight, 18 Dec)
    if (!fresh && panel._key === focusKey) { patchVolume(); patchProgress(); return; }
    panel._key = focusKey;
    panel.textContent = '';
    refs = {};
    var body = el('div', 'is-body');
    panel.appendChild(body);
    if (wheelOn) { renderWheel(body); return; }
    var order = mode === 'timer' ? ['timer', 'music', 'pocket'] : mode === 'pocket' || mode === 'drop' ? ['pocket', 'music', 'timer'] : ['music', 'timer', 'pocket'];
    order.forEach(function (k) {
      if (k === 'music' && np) body.appendChild(musicCard());
      if (k === 'timer' && timers.length) body.appendChild(timerCard());
      if (k === 'pocket' && (pocket.length || mode === 'pocket' || mode === 'drop')) body.appendChild(pocketCard());
    });
    if (!body.children.length) body.appendChild(pocketCard());
    patchProgress();
    S.queueLayout();
  }

  function musicCard() {
    var c = el('section', 'is-card is-music');
    var head = el('div', 'is-head');
    head.appendChild(cover(60));
    var txt = el('div', 'is-txt');
    txt.appendChild(raw(el('div', 'is-t1', np.title || np.site || '')));
    txt.appendChild(raw(el('div', 'is-t2', [np.artist, np.site].filter(Boolean).join(' \u00B7 '))));
    head.appendChild(txt);
    c.appendChild(head);
    if (np.dur > 0) {
      var bar = el('div', 'is-prog'); var fill = el('i'); bar.appendChild(fill);
      var times = el('div', 'is-times'); var a = el('span'), b = el('span', null, clock(np.dur));
      times.appendChild(a); times.appendChild(b);
      bar.title = 'Click to jump';
      bar.addEventListener('click', function (e) {
        var r = bar.getBoundingClientRect();
        media('seek', Math.round((e.clientX - r.left) / r.width * np.dur));
      });
      c.appendChild(bar); c.appendChild(times);
      refs.fill = fill; refs.now = a;
    }
    var row = el('div', 'is-row');
    var ctl = el('div', 'is-ctl');
    ctl.appendChild(btn('', '\u2039', 'Previous', function () { media('prev'); }));
    ctl.appendChild(btn('main', np.playing ? 'Pause' : 'Play', null, function () { media('toggle'); }));
    ctl.appendChild(btn('', '\u203A', 'Next', function () { media('next'); }));
    row.appendChild(ctl);
    if (np.vol >= 0) {
      var vol = el('div', 'is-vol'); vol.title = 'The wheel changes it';
      vol.appendChild(el('span', 'is-vlbl', 'vol'));
      var vb = el('span', 'is-vbar'); var vf = el('i'); vf.style.width = np.vol + '%'; vb.appendChild(vf);
      vb.addEventListener('click', function (e) { var r = vb.getBoundingClientRect(); setVolume(Math.round((e.clientX - r.left) / r.width * 20) * 5); });
      var vn = el('b', 'is-num', np.vol + '%');
      vol.appendChild(vb); vol.appendChild(vn);
      refs.vfill = vf; refs.vnum = vn;
      row.appendChild(vol);
    }
    c.appendChild(row);
    var foot = el('div', 'is-foot');
    foot.appendChild(btn('link', 'Go to the tab', null, function () { S.send({ type: 'tab', op: 'activate', id: np.tab }); close(); }));
    c.appendChild(foot);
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
    if (np.playing && open) progTimer = setTimeout(patchProgress, 1000 - (p * 1000 % 1000) + 10);
  }

  function timerCard() {
    var c = el('section', 'is-card is-timers');
    timers.slice().sort(function (a, b) { return a.ends - b.ends; }).forEach(function (t) {
      var r = el('div', 'is-trow' + (leftOf(t) <= 10 ? ' soon' : ''));
      r.appendChild(raw(el('span', 'is-tname', t.label || '')));
      if (!t.label) r.firstChild.appendChild(document.createTextNode(T('Timer')));
      r.appendChild(el('b', 'is-num', clock(Math.ceil(leftOf(t)))));
      r.appendChild(btn('x', '\u00D7', 'Stop it', function () { S.send({ type: 'timer', op: 'cancel', id: t.id }); }));
      c.appendChild(r);
    });
    return c;
  }

  function pocketCard() {
    var c = el('section', 'is-card is-pocket');
    var h = el('div', 'is-phead'); h.appendChild(el('span', 'is-plbl', 'Pocket'));
    if (pocket.length) h.appendChild(btn('link', 'Empty', 'Take everything out', function () { pocket = []; savePocket(); renderPill(); renderPanel(true); }));
    c.appendChild(h);
    pocket.forEach(function (it, i) {
      var r = el('div', 'is-item is-' + it.k);
      r.draggable = true;
      if (it.k === 'image') { var im = new Image(); im.alt = ''; im.referrerPolicy = 'no-referrer'; im.src = it.v; r.appendChild(im); }
      r.appendChild(raw(el('span', 'is-iv', it.t || it.v)));
      r.appendChild(el('span', 'is-ik', it.k === 'link' ? 'link' : it.k === 'image' ? 'picture' : 'text'));
      r.appendChild(btn('x', '\u00D7', 'Take it out', function () { pocket.splice(i, 1); savePocket(); renderPill(); renderPanel(true); }));
      r.title = it.k === 'text' ? 'Click to copy · drag it anywhere' : 'Click to open in a tab · drag it anywhere';
      r.addEventListener('click', function () {
        if (it.k === 'text') { S.send({ type: 'copy', text: it.v }); showFlash(T('Copied')); }
        else { S.send({ type: 'navigate', url: it.v, newTab: true }); close(); }
      });
      r.addEventListener('dragstart', function (e) {
        draggingOut = true;
        e.dataTransfer.effectAllowed = 'copy';
        if (it.k !== 'text') e.dataTransfer.setData('text/uri-list', it.v);
        e.dataTransfer.setData('text/plain', it.v);
      });
      r.addEventListener('dragend', function () { draggingOut = false; });
      c.appendChild(r);
    });
    c.appendChild(el('div', 'is-hint', pocket.length ? 'Drag out into Discord, a tab or anywhere' : 'Drop links, pictures or text on the island to keep them here'));
    return c;
  }

  // ───────────── action wheel ─────────────

  function wheelActions() {
    var a = [];
    if (np) {
      a.push({ id: 'prev', icon: '\u2039', label: 'Previous', run: function () { media('prev'); } });
      a.push({ id: 'toggle', icon: np.playing ? '\u2016' : '\u25B6', label: np.playing ? 'Pause' : 'Play', run: function () { media('toggle'); } });
      a.push({ id: 'next', icon: '\u203A', label: 'Next', run: function () { media('next'); } });
      a.push({ id: 'mute', icon: np.muted ? '\u{1F507}' : '\u{1F50A}', label: np.muted ? 'Unmute the tab' : 'Mute the tab', run: function () { S.send({ type: 'mute', id: np.tab }); } });
      a.push({ id: 'tab', icon: '\u2197', label: 'Go to the tab', run: function () { S.send({ type: 'tab', op: 'activate', id: np.tab }); } });
    }
    a.push({ id: 'pocket', icon: '\u25A4', label: 'Pocket', run: function () { mode = 'pocket'; openPanel(true); } });
    a.push({ id: 'hide', icon: '\u2715', label: 'Hide', run: hideIsland });
    return a;
  }
  function renderWheel(body) {
    body.classList.add('is-wheelbox');
    var acts = wheelActions(), n = acts.length, R = 118, CX = 150 - 24; // box 300 wide, spokes 48
    var w = el('div', 'is-wheel');
    acts.forEach(function (a, i) {
      // a half circle under the pill, left to right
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
    var pr = pill.getBoundingClientRect(), sr = strip.getBoundingClientRect();
    var vw = document.documentElement.clientWidth;
    // never narrower than the pill (Knight, 18 Dec), never wider than the window
    var w = Math.min(vw - 12, Math.max(Math.ceil(pr.width) + 8, wheelOn ? 320 : 400));
    var cx = pr.left + pr.width / 2;
    var left = Math.round(Math.max(6, Math.min(vw - 6 - w, cx - w / 2)));
    panel.style.width = w + 'px';
    panel.style.left = left + 'px';
    panel.style.top = Math.round(sr.bottom + 2) + 'px';
    panel.style.setProperty('--ox', Math.round(cx - left) + 'px'); // where the pill sits over the panel: animations grow from there
    var max = S.state.room ? Math.max(140, Math.floor(S.state.room / (window.devicePixelRatio || 1)) - sr.bottom - 8) : 520;
    panel.style.maxHeight = max + 'px';
  }

  function openPanel(pin) {
    if (pin) pinned = true;
    if (open) { renderPanel(true); place(); S.queueLayout(); return; }
    if (pill.hidden && !wheelOn) return;
    S.closePanel(); S.closePalette();
    open = true;
    panel.hidden = false;
    panel.classList.toggle('is-wheelmode', wheelOn);
    pill.classList.add('open');
    renderPanel(true);
    place();
    S.reportLayout();
    animateOpen();
  }

  /** Closes the panel; true when there was one to close (Esc uses it). */
  function close() {
    clearTimeout(hoverTimer); clearTimeout(leaveTimer); clearTimeout(progTimer);
    if (!open) return false;
    open = false; pinned = false; wheelOn = false;
    panel.hidden = true;
    panel.className = 'island-panel';
    fx.textContent = '';
    pill.classList.remove('open');
    S.queueLayout();
    return true;
  }

  function hideIsland() {
    hiddenKey = mode === 'pocket' ? 'pocket' : npKey();
    close();
    renderPill();
  }

  // ───────────── opening animations ─────────────
  // Two plain ones (Morph: the pill stretches into the panel; Holster: it slides out from under the pill) and six
  // extras: Wax seal, Scroll, Shell casing, Ink, Target lock, Old monitor. Each stays inside the panel (the strip
  // is clipped to it), lasts well under a second, and the panel works from the first frame.

  function spawn(cls, parent) { var s = el('span', 'ifx ' + cls); (parent || panel).appendChild(s); return s; }
  function animateOpen() {
    var a = cfg.anim, mo = motion();
    panel.className = 'island-panel' + (wheelOn ? ' is-wheelmode' : '');
    fx.textContent = '';
    if (mo === 'off' || wheelOn) return; // the wheel's spokes fly out on their own
    if (mo === 'calm') { panel.classList.add('ia-fade'); return; }
    void panel.offsetWidth; // restart the animation
    panel.classList.add('ia-' + a);
    var h = panel.offsetHeight;
    panel.style.setProperty('--h', h + 'px');
    if (a === 'seal') { spawn('seal-l'); spawn('seal-r'); }
    else if (a === 'scroll') { spawn('rod rod-top'); spawn('rod rod-bot'); }
    else if (a === 'shell') {
      spawn('flash'); spawn('casing');
      pill.classList.remove('recoil'); void pill.offsetWidth; pill.classList.add('recoil');
    }
    else if (a === 'ink') { spawn('blot'); spawn('drop d1'); spawn('drop d2'); spawn('drop d3'); }
    else if (a === 'lock') {
      var pr = pill.getBoundingClientRect();
      var ret = spawn('reticle', fx);
      ret.style.left = (pr.left + pr.width / 2 - 14) + 'px'; ret.style.top = (pr.top + pr.height / 2 - 14) + 'px';
      var pw = panel.offsetWidth, ox = parseFloat(panel.style.getPropertyValue('--ox')) || pw / 2;
      [['tl', 0, 0], ['tr', pw, 0], ['bl', 0, h], ['br', pw, h]].forEach(function (c) {
        var b = spawn('bracket ' + c[0]);
        b.style.setProperty('--dx', (ox - c[1]) + 'px'); b.style.setProperty('--dy', (-c[2] - 10) + 'px');
      });
      spawn('scanline');
    }
    else if (a === 'crt') { spawn('crt-dot'); spawn('crt-line'); spawn('crt-lines'); }
    // effects clean themselves up
    setTimeout(function () {
      Array.prototype.forEach.call(panel.querySelectorAll('.ifx'), function (n) { n.remove(); });
      fx.textContent = ''; pill.classList.remove('recoil');
      if (open && !wheelOn) panel.className = 'island-panel'; // the opening is over: later re-renders mustn't replay it
    }, 1100);
  }

  // ───────────── pointer: hover, click, swipes, hold ─────────────

  function inside(e) { return e.relatedTarget && (pill.contains(e.relatedTarget) || panel.contains(e.relatedTarget)); }
  // only a click opens it (Knight, 18 Dec: hovering opened it by accident)
  function enter() { clearTimeout(leaveTimer); }
  function leave(e) {
    if (inside(e)) return;
    clearTimeout(hoverTimer);
    if (open && !pinned && !wheelOn && !draggingOut) { clearTimeout(leaveTimer); leaveTimer = setTimeout(close, 380); }
  }
  pill.addEventListener('pointerenter', enter);
  pill.addEventListener('pointerleave', leave);
  panel.addEventListener('pointerenter', function () { clearTimeout(leaveTimer); });
  panel.addEventListener('pointerleave', leave);

  pill.addEventListener('mousedown', function (e) { e.stopPropagation(); }); // not a window drag
  pill.addEventListener('pointerdown', function (e) {
    if (e.button !== 0) return;
    clearTimeout(hoverTimer);
    press = { x: e.clientX, y: e.clientY, id: e.pointerId, moved: false, hold: 0 };
    try { pill.setPointerCapture(e.pointerId); } catch (x) {}
    press.hold = setTimeout(function () {
      if (!press || press.moved) return;
      press.wheel = true;
      wheelOn = true; open = false;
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
      wheelOn = false;
      close();
      if (hit) hit.run();
      return;
    }
    if (cancelled) return;
    var dx = e.clientX - p.x, dy = e.clientY - p.y;
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) {
      if (p.moved) return;
      // a click: open and keep open, or close
      if (open && pinned) close(); else openPanel(true);
      return;
    }
    if (Math.abs(dx) > Math.abs(dy)) {
      if (np) { media(dx > 0 ? 'next' : 'prev'); showFlash(T(dx > 0 ? 'Next track' : 'Previous track'), 1200); }
    } else if (dy < 0) hideIsland();
    else openPanel(true); // down: keep it open (the mini-player over games comes with YT Music)
  }
  pill.addEventListener('pointerup', function (e) { endPress(e, false); });
  pill.addEventListener('pointercancel', function (e) { endPress(e, true); });
  pill.addEventListener('click', function (e) { e.preventDefault(); }); // handled in pointerup
  pill.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); if (open) close(); else openPanel(true); }
  });

  // the wheel: the playing page's volume, 5 at a time (Ctrl + wheel stays the strip's opacity)
  function setVolume(v) {
    if (!np) return;
    v = Math.max(0, Math.min(100, v));
    np.vol = v;
    // the pill keeps its width while it shows the volume, so it doesn't slip out from under the pointer
    if (Date.now() >= volUntil) pill.style.minWidth = pill.offsetWidth + 'px';
    volUntil = Date.now() + 1200;
    media('volume', v);
    renderPill();
    clearTimeout(setVolume.t);
    setVolume.t = setTimeout(function () { pill.style.minWidth = ''; renderPill(); }, 1250);
    if (open) renderPanel(false);
  }
  function onWheel(e) {
    if (e.ctrlKey || !np) return;
    e.preventDefault(); e.stopPropagation();
    var cur = np.vol < 0 ? 100 : np.vol;
    setVolume(cur + (e.deltaY < 0 ? 5 : -5));
  }
  pill.addEventListener('wheel', onWheel, { passive: false });
  panel.addEventListener('wheel', function (e) { if (e.target.closest('.is-music')) onWheel(e); }, { passive: false });

  // a click anywhere else in the strip closes a kept-open panel
  document.addEventListener('pointerdown', function (e) {
    if (open && !pill.contains(e.target) && !panel.contains(e.target)) close();
  }, true);
  window.addEventListener('blur', function () { if (!draggingOut) close(); });

  // ───────────── pocket: drop in, drag out ─────────────

  function loadPocket() {
    try { var p = JSON.parse(localStorage.getItem('sidearm.pocket') || '[]'); return Array.isArray(p) ? p.slice(0, 12) : []; } catch (e) { return []; }
  }
  function savePocket() { try { localStorage.setItem('sidearm.pocket', JSON.stringify(pocket)); } catch (e) {} }
  function isWeb(u) { return /^https?:\/\/[^\s]+$/i.test(u || ''); }

  /** What was dropped: a link, a picture's address, or text. Files need the shell and come later. */
  function fromDrop(dt) {
    var uri = (dt.getData('text/uri-list') || '').split(/\r?\n/).filter(function (l) { return l && l[0] !== '#'; })[0] || '';
    var text = dt.getData('text/plain') || '';
    var html = dt.getData('text/html') || '';
    if (!uri && isWeb(text.trim())) uri = text.trim();
    if (uri && isWeb(uri)) {
      var img = /<img[^>]+src="(https?:[^"]+)"/i.exec(html);
      if (img && !/<a\s/i.test(html)) return { k: 'image', v: img[1].replace(/&amp;/g, '&'), t: img[1].split('/').pop().split('?')[0] };
      if (/\.(png|jpe?g|gif|webp|avif)(\?|$)/i.test(uri)) return { k: 'image', v: uri, t: uri.split('/').pop().split('?')[0] };
      var title = text.trim() && text.trim() !== uri ? text.trim() : uri.replace(/^https?:\/\/(www\.)?/, '');
      return { k: 'link', v: uri, t: title.slice(0, 120) };
    }
    if (text.trim()) return { k: 'text', v: text.slice(0, 2000), t: '\u00AB' + text.trim().replace(/\s+/g, ' ').slice(0, 60) + '\u00BB' };
    return null;
  }
  function wanted(e) {
    var ty = e.dataTransfer && e.dataTransfer.types;
    return ty && !draggingOut && (Array.prototype.indexOf.call(ty, 'text/plain') >= 0 || Array.prototype.indexOf.call(ty, 'text/uri-list') >= 0);
  }
  document.addEventListener('dragenter', function (e) {
    if (!wanted(e)) return;
    dragDepth++;
    if (dragDepth === 1) renderPill();
  });
  document.addEventListener('dragleave', function (e) {
    if (!wanted(e)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (!dragDepth) renderPill();
  });
  [pill, panel].forEach(function (n) {
    n.addEventListener('dragover', function (e) { if (wanted(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; pill.classList.add('over'); } });
    n.addEventListener('dragleave', function () { pill.classList.remove('over'); });
    n.addEventListener('drop', function (e) {
      if (!wanted(e)) return;
      e.preventDefault();
      dragDepth = 0; pill.classList.remove('over');
      var it = fromDrop(e.dataTransfer);
      if (!it) { renderPill(); return; }
      it.at = Date.now();
      pocket = pocket.filter(function (p) { return p.v !== it.v; });
      pocket.unshift(it);
      if (pocket.length > 12) pocket.length = 12;
      savePocket();
      if (hiddenKey === 'pocket') hiddenKey = null;
      showFlash(T('In the pocket') + ' \u00B7 ' + pocket.length, 1600);
      if (open) renderPanel(true);
    });
  });
  document.addEventListener('drop', function () { if (dragDepth) { dragDepth = 0; renderPill(); } });
  document.addEventListener('dragend', function () { if (dragDepth) { dragDepth = 0; renderPill(); } });

  // ───────────── from the shell ─────────────

  document.addEventListener('sidearm-init', function (e) {
    var m = e.detail || {};
    cfg.on = m.island !== false;
    cfg.anim = m.islandAnim || 'morph';
    renderPill();
  });
  document.addEventListener('sidearm-nowplaying', function (e) {
    var before = npKey();
    np = e.detail || null; npAt = Date.now();
    if (npKey() !== before && hiddenKey !== 'pocket') hiddenKey = null; // a new track brings it back
    renderPill();
  });
  document.addEventListener('sidearm-timers', function (e) {
    timers = (e.detail || []).slice();
    renderPill();
  });
  window.addEventListener('resize', function () { if (open) { place(); S.queueLayout(); } });

  /** While the wheel is out: the boxes (CSS px, layout positions) of its spokes and label, for the strip's clip. */
  function spots() {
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

  window.SidearmIsland = { spots: spots, close: close, open: function () { openPanel(true); }, render: renderPill, _pocket: function () { return pocket; } };
  renderPill();
})();
