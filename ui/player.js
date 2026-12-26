/* Sidearm 1.0: our own controls over a page's video. The shell puts this file inside inject.js's closure (at
   SIDEARM_PLAYER) and ui/player.css into CSS below, so it shares post, L, CFG, typing, inAd and mainMedia.
   - it only ever drives the <video> element itself: when a site redraws its player, ours keeps working, and the worst
     that can happen is that the site's own buttons show again
   - five looks: clean, deck, hall, hud, scroll. Each brings its own shutter (a blind, a steel roller, a curtain, blast
     doors, a banner) that hides the picture while the sound goes on
   - volume up to 300 % through Web Audio, and only where that can't silence the page (see canBoost)
   Nothing runs while the controls are hidden, except a slow repaint of the pixels when the picture is covered by them.
   Built node by node: YouTube enforces Trusted Types, where innerHTML throws. */
function videoPlayer() {
  if (OURS || location.hostname === 'music.youtube.com') return null;
  var CSS = /*SIDEARM_PLAYER_CSS*/'';
  var LOOKS = [['clean', 'Clean'], ['deck', 'Control desk'], ['hall', 'Movie theater'], ['hud', 'HUD'], ['scroll', 'Scroll']], USUAL = { medieval: 'scroll', military: 'hud' };
  var COVERS = [['cloth', 'Shutter'], ['black', 'Black'], ['blur', 'Blur'], ['pixels', 'Pixels']];
  // sites whose own buttons we know how to put away; a plain <video controls> is the third kind, anything else gets a small button only
  var KNOWN = [
    { host: /(^|\.)youtube(-nocookie)?\.com$/, box: '.html5-video-player', hide: '.ytp-chrome-bottom,.ytp-chrome-top,.ytp-gradient-bottom,.ytp-gradient-top,.ytp-bezel-text-wrapper,.ytp-bezel,.ytp-doubletap-ui-legacy' },
    { host: /(^|\.)twitch\.tv$/, box: '.video-player__container', hide: '.player-controls,[data-a-target="player-controls"],.top-bar' }
  ];
  var cfg = { on: true, look: '', cover: 'cloth', even: false, off: [], asmr: false }, motion = CFG.motion || 'full';
  var video = null, box = null, kind = '', host = null, root = null, w = null, view = null, pop = null, siteCss = null;
  var P = null, scrub = null, idle = 0, raf = 0, seekAt = 0, chaps = null, chapsFor = '', drop = 0, hidden = false, soundOnly = false, tiny = null, tinyTimer = 0, dead = false;
  var au = null, boost = 1, aside = 1, own = 0, last = 1.25, glow = null, held = false, native = false;

  function take(c) { for (var k in cfg) if (c && typeof c[k] === typeof cfg[k]) cfg[k] = c[k]; }
  take(CFG.player);

  // ───────────── small helpers ─────────────
  function el(tag, cls, kids, props) {
    var n = document.createElement(tag); if (cls) n.className = cls;
    if (props) for (var k in props) { if (k === 'text') n.textContent = props.text; else n.setAttribute(k, props[k]); }
    (Array.isArray(kids) ? kids : kids != null ? [kids] : []).forEach(function (c) { if (c) n.append(c); });
    return n;
  }
  function sv(tag, a, kids) { var n = document.createElementNS('http://www.w3.org/2000/svg', tag); for (var k in a) n.setAttribute(k, a[k]); (kids || []).forEach(function (c) { n.append(c); }); return n; }
  var I = { // a leading minus = drawn with a line
    play: 'M8 5v14l11-7z', pause: 'M7 5h3.500v14H7zM13.500 5H17v14h-3.500z',
    vol: '-M4 9.500v5h3.500l4.500 4v-13l-4.500 4zM15.500 9a4 4 0 0 1 0 6M18 6.500a7.500 7.500 0 0 1 0 11', mute: '-M4 9.500v5h3.500l4.500 4v-13l-4.500 4zM16 9.500l5 5M21 9.500l-5 5',
    shut: '-M4 4h16M5.500 4v9h13V4M5.500 7h13M5.500 10h13M12 13v4M12 17a1.600 1.600 0 1 0 0 3.200a1.600 1.600 0 0 0 0-3.200', ear: '-M7 10a5 5 0 0 1 10 0c0 3.500-3 4-3.500 6.500c-.4 2-1.500 3-3 3a3 3 0 0 1-3-2.500M9.800 10.500a2.300 2.300 0 1 1 3.600 1.900c-.8.5-1.200 1-1.200 1.800M19.500 5.500a7 7 0 0 1 0 8',
    gear: '-M4 7h9M17 7h3M4 17h3M11 17h9M15 4.800v4.400M9 14.800v4.400', full: '-M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5', small: '-M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5', float: '-M3.500 5h17v14h-17zM12 12h6v4.500h-6z', next: 'M15 5h2v14h-2zM4 5v14l10-7z', x: '-M6 6l12 12M18 6L6 18'
  };
  function icon(n, size) { var d = I[n], line = d.charAt(0) === '-', p = sv('path', { d: line ? d.slice(1) : d }), s = sv('svg', { viewBox: '0 0 24 24', width: size || 20, height: size || 20, 'aria-hidden': 'true', 'class': line ? 'ln' : 'fl' }, [p]); s.to = function (n) { p.setAttribute('d', I[n].replace(/^-/, '')); }; return s; }
  function btn(cls, label, kids, run) { var b = el('button', 'b ' + cls, kids, { type: 'button', title: L(label), 'aria-label': L(label) }); b.addEventListener('click', function (e) { run(e, b); }); return b; }
  function put(n, s) { if (n.textContent !== s) n.textContent = s; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function time(s) { s = Math.max(0, Math.floor(s || 0)); var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60; return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x; }
  function rateText(r) { return String(Math.round(r * 100) / 100).replace('.', ',') + '×'; }

  // ───────────── the video itself ─────────────
  function live() { return !isFinite(video.duration); }
  function dur() { return live() ? (video.seekable.length ? video.seekable.end(video.seekable.length - 1) : 0) : video.duration || 0; }
  function pos() { return scrub != null ? scrub : video.currentTime; }
  function yt() { var p = kind === 'known' && document.getElementById('movie_player'); return p && p.setVolume ? p : null; }
  function toggle() { if (video.paused) { var p = video.play(); if (p && p.catch) p.catch(function () {}); } else video.pause(); }
  function seek(t, soft) {
    t = clamp(t, 0, Math.max(0, dur() - 0.15));
    var now = Date.now(); if (soft && now - seekAt < 130) return; seekAt = now;
    try { video.currentTime = t; } catch (e) {}
  }
  var ten = 0, tenAt = 0;
  function jump(s) { var now = Date.now(); ten = now - tenAt < 900 && ten * s > 0 ? ten + s : s; tenAt = now; seek(video.currentTime + s); note((ten > 0 ? '+' : '−') + Math.abs(ten) + ' ' + L('s')); draw(); }
  function speed(r) { r = clamp(Math.round(r * 20) / 20, 0.25, 4); if (r !== 1) last = r; video.playbackRate = r; note(rateText(r)); draw(); }

  // Web Audio takes the sound over for good, and gives silence for a file from another site (no CORS) and for protected
  // video. So it's only asked for past 100 %, for even sound and for the wave, and only where it's safe.
  function canBoost() {
    if (au) return true;
    if (!window.AudioContext || video.mediaKeys) return false;
    var s = video.currentSrc || '';
    if (/^(blob|data):/.test(s) || video.srcObject || video.crossOrigin != null) return true;
    try { return new URL(s).origin === location.origin; } catch (e) { return false; }
  }
  function graph() {
    if (au && au.of === video) return au;
    if (!canBoost()) return null;
    try {
      var c = au ? au.c : new AudioContext(), src = c.createMediaElementSource(video), even = c.createDynamicsCompressor(), gain = c.createGain(), lim = c.createDynamicsCompressor(), an = c.createAnalyser();
      lim.threshold.value = -2; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.002; lim.release.value = 0.12; an.fftSize = 512; an.smoothingTimeConstant = 0.72;
      src.connect(even); even.connect(gain); gain.connect(lim); lim.connect(an); an.connect(c.destination);
      au = { of: video, c: c, even: even, gain: gain, an: an, bins: new Uint8Array(an.frequencyBinCount) };
      c.resume(); evenOut(); return au;
    } catch (e) { return null; }
  }
  /** Whispers louder, bangs softer: 6:1 above -42 dB, with what that takes off given back. */
  function evenOut() { if (!au) return; var n = au.even, on = cfg.even; n.threshold.value = on ? -42 : 0; n.knee.value = on ? 12 : 0; n.ratio.value = on ? 6 : 1; n.attack.value = 0.004; n.release.value = 0.25; au.gain.gain.value = boost * (on ? 1.8 : 1) * aside; }
  function vol() { return video.muted ? 0 : boost > 1 ? Math.round(boost * 100) : Math.round((yt() ? yt().getVolume() / 100 : siteVol(video)) * 100); }
  function setVol(v, quiet) {
    v = clamp(Math.round(v), 0, 300);
    if (Math.abs(v - 100) < 5) v = 100;
    if (v > 100 && !graph()) { v = 100; note(L('This site’s sound can’t go over 100 %')); quiet = true; }
    own = Date.now(); boost = Math.max(1, v / 100); if (au) evenOut();
    var p = yt(), x = Math.min(100, v); if (p) { p.setVolume(x); if (v) p.unMute(); }
    setSiteVol(video, x / 100); video.muted = v === 0;
    if (!quiet) note(v + ' %'); draw();
  }
  // the slider: 0–100 % on its first 60 %, the rest up to 300 %
  function volAt(x) { return x <= 0.6 ? x / 0.6 * 100 : 100 + (x - 0.6) / 0.4 * 200; }
  function volTo(v) { return v <= 100 ? v / 100 * 0.6 : 0.6 + (v - 100) / 200 * 0.4; }

  /** Chapters: a chapters track, or the times written in a YouTube video's description. */
  function chapters() {
    var p = yt(), d = p && p.getPlayerResponse && p.getPlayerResponse(), v = d && d.videoDetails, id = (v && v.videoId || video.currentSrc) + '|' + Math.round(dur());
    if (chaps && chapsFor === id && (chaps.length || chaps.sure)) return chaps;
    chapsFor = id; chaps = [];
    if (live() || !dur()) return chaps;
    for (var i = 0; i < video.textTracks.length; i++) {
      var tt = video.textTracks[i]; if (tt.kind !== 'chapters') continue;
      if (tt.mode === 'disabled') tt.mode = 'hidden';
      if (tt.cues) for (var j = 0; j < tt.cues.length; j++) chaps.push({ t: tt.cues[j].startTime, name: tt.cues[j].text });
    }
    if (!chaps.length && v) { chaps = fromText(v.shortDescription || ''); chaps.sure = true; }
    chaps = chaps.filter(function (c) { return c.t < dur() - 1; });
    if (chaps.length < 2) { var sure = chaps.sure; chaps = []; chaps.sure = sure; return chaps; }
    chaps[0].t = 0; chaps.forEach(function (c, i) { c.end = i + 1 < chaps.length ? chaps[i + 1].t : dur(); });
    return chaps;
  }
  function fromText(s) {
    var out = [];
    s.split('\n').forEach(function (l) { var m = /^[^\d]{0,4}((?:\d{1,2}:)?\d{1,2}:\d{2})\s*[-–—:|)]*\s*(.{2,80})/.exec(l.trim()); if (m) out.push({ t: m[1].split(':').reduce(function (a, b) { return a * 60 + +b; }, 0), name: m[2].trim() }); });
    return out.length >= 3 && out[0].t === 0 && out.every(function (c, i) { return !i || c.t > out[i - 1].t; }) ? out : []; // YouTube's own rule
  }
  function chapterAt(t) { var c = chapters(); for (var i = c.length - 1; i >= 0; i--) if (t >= c[i].t) return i; return -1; }

  // ───────────── the parts the looks are made of ─────────────
  function playB(cls, size) { var i = icon('play', size), b = btn('play ' + (cls || ''), 'Play or pause', i, toggle); P.play.push(function () { i.to(video.paused ? 'play' : 'pause'); }); return b; }
  /** 10 s back or on; held down it goes on winding. */
  function tenB(s, text) {
    var t = 0, b = btn('ten', s < 0 ? '10 seconds back' : '10 seconds on', el('span', '', null, { text: text || (s < 0 ? '−10' : '+10') }), function (e) { if (!e.detail || !b.was) jump(s); b.was = false; });
    b.addEventListener('pointerdown', function () { b.was = false; t = setTimeout(function go() { b.was = true; jump(s); t = setTimeout(go, 280); }, 480); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) { b.addEventListener(ev, function () { clearTimeout(t); }); });
    return b;
  }
  function clock() { var a = el('b'), z = el('span'), n = el('span', 'clock', [a, z]); P.tick.push(function (p) { put(a, time(p)); put(z, live() ? ' ' + L('live') : ' / ' + time(dur())); }); return n; }
  function chapterName(cls) { var n = el('span', 'chap ' + (cls || '')); P.tick.push(function (p) { var i = chapterAt(p); put(n, i < 0 ? '' : chapters()[i].name); }); return n; }
  function slider(n, label, get, set, step, page) {
    n.setAttribute('role', 'slider'); n.setAttribute('aria-label', L(label)); n.tabIndex = 0;
    n.addEventListener('keydown', function (e) { delete n.dataset.ptr; var d = { ArrowLeft: -step, ArrowDown: -step, ArrowRight: step, ArrowUp: step, PageDown: -page, PageUp: page }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); set(get() + d); });
    n.addEventListener('wheel', function (e) { e.preventDefault(); set(get() + (e.deltaY < 0 ? step : -step)); }, { passive: false });
    return n;
  }
  function aria(n, v, a, b, text) { n.setAttribute('aria-valuemin', a); n.setAttribute('aria-valuemax', b); n.setAttribute('aria-valuenow', Math.round(v * 100) / 100); n.setAttribute('aria-valuetext', text); }
  /** Follows a press until it's let go. */
  function drag(n, move, end) {
    n.addEventListener('pointerdown', function (e) {
      if (e.button) return; e.preventDefault(); held = true; n.classList.add('held'); try { n.setPointerCapture(e.pointerId); } catch (x) {}
      n.dataset.ptr = ''; n.focus({ preventScroll: true }); move(e, true); // no ring for a mouse
      function mv(e) { move(e, false); }
      function up(e) { held = false; n.classList.remove('held'); n.removeEventListener('pointermove', mv); n.removeEventListener('pointerup', up); n.removeEventListener('pointercancel', up); if (end) end(e); wake(); }
      n.addEventListener('pointermove', mv); n.addEventListener('pointerup', up); n.addEventListener('pointercancel', up);
    });
  }
  /** The time line: one piece per chapter, a bubble that says where you'd land. */
  function line(cls) {
    var segs = el('div', 'segs'), dot = el('i', 'dot'), tip = el('div', 'tip', [el('b'), el('span')]), n = slider(el('div', 'line ' + (cls || ''), [segs, dot, tip]), 'Time', function () { return pos(); }, function (t) { seek(t); draw(); }, 5, 30), key = '', bars = [];
    function at(e) { var r = segs.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); }
    function bubble(x) { var t = x * dur(), i = chapterAt(t); put(tip.firstChild, time(t)); put(tip.lastChild, i < 0 ? '' : chapters()[i].name); var half = tip.offsetWidth / 2, wide = n.clientWidth; tip.style.left = clamp(x * wide, half, Math.max(half, wide - half)) + 'px'; }
    n.addEventListener('pointermove', function (e) { bubble(at(e)); });
    drag(n, function (e) { scrub = at(e) * dur(); bubble(scrub / dur()); seek(scrub, true); draw(); }, function () { var t = scrub; scrub = null; if (t != null) seek(t); draw(); });
    P.tick.push(function (p) {
      var c = chapters(), d = dur(), k = chapsFor + c.length; n.hidden = !d;
      if (k !== key) { key = k; segs.textContent = ''; bars = (c.length ? c : [{ t: 0, end: 0, name: '' }]).map(function (x, i) { var f = el('i'), b = el('i', 'buf'), s = el('span', 'seg', [b, f]); if (x.name) s.dataset.cap = x.name.charAt(0); s.f = f; s.b = b; s.x = x; segs.append(s); return s; }); }
      var buf = 0; for (var i = 0; i < video.buffered.length; i++) if (video.buffered.start(i) <= p + 0.5) buf = Math.max(buf, video.buffered.end(i));
      bars.forEach(function (s) { var a = s.x.t, z = s.x.end || d, len = Math.max(0.01, z - a); s.style.flexGrow = Math.max(0.004, len / Math.max(1, d)); s.f.style.width = clamp((p - a) / len, 0, 1) * 100 + '%'; s.b.style.width = clamp((buf - a) / len, 0, 1) * 100 + '%'; s.classList.toggle('now', p >= a && p < z); });
      dot.style.left = (d ? p / d * 100 : 0) + '%'; aria(n, p, 0, d, time(p));
    });
    return n;
  }
  function volume(cls) {
    var i = icon('vol'), was = 100, m = btn('vb', 'Sound on or off', i, function () { if (vol()) { was = vol(); setVol(0); } else setVol(was); }), f = el('i'), t = el('u'), n = slider(el('div', 'vs', [el('s'), f, t]), 'Volume', vol, setVol, 5, 25);
    drag(n, function (e) { var r = n.getBoundingClientRect(); setVol(volAt(clamp((e.clientX - r.left) / r.width, 0, 1))); });
    P.vol.push(function (v) { i.to(v ? 'vol' : 'mute'); f.style.width = volTo(v) * 100 + '%'; t.style.left = volTo(v) * 100 + '%'; n.classList.toggle('hot', v > 100); aria(n, v, 0, 300, v + ' %'); });
    return el('div', 'vol ' + (cls || ''), [m, n]);
  }
  function speedB(cls) { var t = el('span'), b = btn('spd ' + (cls || ''), 'Speed', t, function () { popup('speed', b); }); b.addEventListener('wheel', function (e) { e.preventDefault(); speed(video.playbackRate + (e.deltaY < 0 ? 0.05 : -0.05)); }, { passive: false }); P.rate.push(function (r) { put(t, rateText(r)); b.classList.toggle('on', r !== 1); }); return b; }
  function coverB(text) { var b = btn('cov', 'Shutter: hide the picture, keep the sound (H)', [icon('shut'), text === false ? null : el('span', 'say', null, { text: L('Shutter') })], function () { cover(!hidden); }); P.cover.push(function () { b.classList.toggle('on', hidden); b.setAttribute('aria-pressed', hidden); }); return b; }
  function asmrB() { var b = btn('asmr', 'ASMR', icon('ear'), function () { popup('asmr', b); }); P.cover.push(function () { b.classList.toggle('on', cfg.asmr); }); return b; }
  function moreB() { var b = btn('more', 'Look, sound, shutter', icon('gear'), function () { popup('more', b); }); return b; }
  function fullB() {
    var i = icon('full'), b = btn('full', 'Full screen', i, full); P.play.push(function () { i.to(document.fullscreenElement ? 'small' : 'full'); }); return b;
  }
  function full() { if (document.fullscreenElement) document.exitFullscreen(); else { var p = box.requestFullscreen && box.requestFullscreen(); if (p && p.catch) p.catch(function () {}); } }
  /** A knob turned by its edge, by the wheel or by the arrows. a0..a1 = the angles of its ends. */
  function knob(cls, label, get, set, step, to, at, say) {
    var cap = el('i', 'cap'), v = el('b'), n = slider(el('div', 'knob ' + cls, [el('i', 'ring'), cap]), label, get, set, step, step * 5), a0 = 0, x0 = 0;
    function angle(e) { var r = n.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; }
    drag(n, function (e, first) { var a = angle(e); if (first) { a0 = a; x0 = to(get()); return; } var d = ((a - a0 + 540) % 360) - 180; a0 = a; x0 = clamp(x0 + d / 270, 0, 1); set(at(x0)); });
    n.addEventListener('dblclick', function () { set(cls === 'k-vol' ? 100 : 1); });
    var box = el('div', 'knb', [n, el('span', 'kn', [el('em', '', null, { text: L(label) }), v])]);
    box.show = function (x) { cap.style.transform = 'rotate(' + (to(x) * 270 - 135) + 'deg)'; n.style.setProperty('--v', to(x)); put(v, say(x)); aria(n, x, 0, cls === 'k-vol' ? 300 : 4, say(x)); n.classList.toggle('hot', cls === 'k-vol' && x > 100); };
    return box;
  }
  var RATE0 = 0.25, RATE1 = 3;
  function rateTo(r) { return clamp(r <= 1 ? (r - RATE0) / 0.75 * 0.4 : 0.4 + (r - 1) / (RATE1 - 1) * 0.6, 0, 1); }
  function rateAt(x) { var r = x <= 0.4 ? RATE0 + x / 0.4 * 0.75 : 1 + (x - 0.4) / 0.6 * (RATE1 - 1); return Math.abs(r - 1) < 0.04 ? 1 : r; }

  // ───────────── the looks ─────────────
  var VIEW = {
    clean: function () { return el('div', 'ui', [line(), el('div', 'row', [playB('', 24), tenB(-10), tenB(10), volume(), clock(), chapterName(), el('span', 'gap'), speedB(), asmrB(), moreB(), fullB(), coverB()])]); },
    deck: function () {
      var kv = knob('k-vol', 'Volume', vol, function (v) { setVol(v, true); }, 5, volTo, volAt, function (v) { return v + ' %'; }), kr = knob('k-rate', 'Speed', function () { return video.playbackRate; }, function (r) { speed(r); }, 0.05, rateTo, rateAt, rateText);
      P.vol.push(kv.show); P.rate.push(kr.show);
      // the jog wheel: a whole turn is 20 seconds
      var disc = el('i', 'disc', el('i', 'dent')), jog = slider(el('div', 'jog', disc), 'Wind by turning', function () { return pos(); }, function (t) { seek(t); draw(); }, 1, 10), a0 = 0, turn = 0;
      function angle(e) { var r = jog.getBoundingClientRect(); return Math.atan2(e.clientY - r.top - r.height / 2, e.clientX - r.left - r.width / 2) * 180 / Math.PI; }
      drag(jog, function (e, first) { var a = angle(e); if (first) { a0 = a; scrub = video.currentTime; return; } var d = ((a - a0 + 540) % 360) - 180; a0 = a; turn += d; scrub = clamp(scrub + d / 18, 0, dur()); seek(scrub, true); draw(); }, function () { var t = scrub; scrub = null; if (t != null) seek(t); draw(); });
      P.tick.push(function (p) { disc.style.transform = 'rotate(' + (held && scrub != null ? turn : turn = p * 18) + 'deg)'; });
      return el('div', 'ui', [el('div', 'scr', [clock(), chapterName(), line()]), el('div', 'keys', [kv, el('div', 'tr', [tenB(-10), playB('', 26), tenB(10)]), jog, kr, el('div', 'sw', [coverB(), asmrB(), moreB(), fullB()])])]);
    },
    hall: function () { return el('div', 'ui', [el('div', 'cap', [playB('', 24), tenB(-10), tenB(10), el('div', 'mid', [chapterName(), line(), clock()]), volume(), speedB(), coverB(false), asmrB(), moreB(), fullB()])]); },
    hud: function () {
      function tape(cls, label, get, set, step, marks, to, say) {
        var run = el('div', 'run', marks.map(function (m) { return el('span', m === 1 || m === 100 ? 'one' : '', null, { text: String(m).replace('.', ',') }); })), v = el('b'), n = slider(el('div', 'tape ' + cls, [run, v]), label, get, set, step, step * 4), y0 = 0, x0 = 0;
        drag(n, function (e, first) { if (first) { y0 = e.clientY; x0 = to(get()); return; } set(tape.at(marks, clamp(x0 + (e.clientY - y0) / 26, 0, marks.length - 1))); });
        n.show = function (x) { run.style.transform = 'translateY(' + (to(x) * 26) + 'px)'; put(v, say(x)); aria(n, x, marks[0], marks[marks.length - 1], say(x)); n.classList.toggle('hot', cls === 't-vol' && x > 100); };
        return n;
      }
      tape.at = function (m, i) { var a = Math.floor(i), b = Math.min(m.length - 1, a + 1); return m[a] + (m[b] - m[a]) * (i - a); };
      function idx(m) { return function (v) { for (var i = 0; i < m.length - 1; i++) if (v <= m[i + 1]) return i + (v - m[i]) / (m[i + 1] - m[i]); return m.length - 1; }; }
      var RS = [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.5, 3], VS = [0, 25, 50, 75, 100, 150, 200, 250, 300];
      var tr = tape('t-rate', 'Speed', function () { return video.playbackRate; }, function (r) { speed(r); }, 0.05, RS, idx(RS), rateText), tv = tape('t-vol', 'Volume', vol, function (v) { setVol(v, true); }, 5, VS, idx(VS), function (v) { return v + '%'; });
      P.rate.push(tr.show); P.vol.push(tv.show);
      var n = el('span'), st = el('span', 'st'); P.tick.push(function (p) { var i = chapterAt(p), c = chapters(); put(n, i < 0 ? '' : (i + 1) + '/' + c.length + '  ' + c[i].name); }); P.play.push(function () { put(st, video.paused ? L('hold') : L('on air')); st.classList.toggle('off', video.paused); });
      var pb = playB('', 20), pt = el('span', 'say'); pb.append(pt); P.play.push(function () { put(pt, video.paused ? L('Go on') : L('Pause')); });
      return el('div', 'ui', [el('div', 'co', [el('i'), el('i'), el('i'), el('i')]), el('div', 'hd', [st, clock(), el('span', 'gap'), n]), tr, tv, el('div', 'ft', [line('ruler'), el('div', 'row', [tenB(-10, '« 10'), pb, tenB(10, '10 »'), coverB(), asmrB(), moreB(), fullB()])])]);
    },
    scroll: function () { return el('div', 'ui', [el('div', 'sheet', [el('i', 'rod'), el('div', 'in', [playB('seal', 24), el('div', 'mid', [el('div', 'top', [chapterName(), clock()]), line('ink')]), el('div', 'row', [tenB(-10), tenB(10), volume(), speedB(), asmrB(), moreB(), fullB(), coverB(false)])]), el('i', 'rod')])]); }
  };

  // ───────────── the shutter ─────────────
  /** What hides the picture: cloth (each look's own, pulled by hand too), black with the sound's wave, a blur, pixels. */
  function coverNode() {
    var a = el('i', 'a'), b = el('i', 'z'), cloth = el('div', 'cloth', [a, b]), pic = el('canvas', 'pic'), wave = el('canvas', 'wave'), dark = el('div', 'dark', wave), n = el('div', 'cover', [pic, dark, cloth]);
    n.wave = wave; n.pic = pic; return n;
  }
  function cordNode() {
    var n = slider(el('div', 'cord', [el('i'), el('span', '', null, { text: L('Pull down') })]), 'Shutter', function () { return drop * 100; }, function (v) { setDrop(v / 100); }, 10, 50), y0 = 0, d0 = 0, moved = false;
    drag(n, function (e, first) {
      if (first) { y0 = e.clientY; d0 = drop; moved = false; w.classList.add('pull'); return; }
      var d = (e.clientY - y0) / Math.max(120, w.clientHeight - 60); if (Math.abs(e.clientY - y0) > 4) moved = true;
      if (moved) setDrop(d0 + d);
    }, function () { w.classList.remove('pull'); if (!moved) cover(!hidden); else if (drop < 0.06) cover(false); else if (drop > 0.94) cover(true); });
    return n;
  }
  function setDrop(d) { drop = clamp(d, 0, 1); hidden = drop > 0; if (cfg.cover !== 'cloth') { cfg.cover = 'cloth'; save('cover', 'cloth'); } paintCover(); draw(); }
  function cover(on) { hidden = on; if (cfg.cover === 'cloth' || !on) drop = on ? 1 : 0; paintCover(); draw(); }
  function paintCover() {
    if (!w) return;
    w.dataset.cover = hidden ? cfg.cover : ''; w.style.setProperty('--d', drop); w.classList.toggle('whole', hidden && (cfg.cover !== 'cloth' || drop > 0.97));
    video.style.visibility = soundOnly && hidden && (cfg.cover === 'black' || drop === 1) ? 'hidden' : '';
    if (hidden && cfg.cover === 'black') graph();
    var small = hidden && (cfg.cover === 'pixels' || cfg.cover === 'blur');
    clearInterval(tinyTimer); tinyTimer = 0;
    if (small) { tinyFrame(); tinyTimer = setInterval(tinyFrame, cfg.cover === 'blur' ? 100 : 160); }
    frame();
  }
  /** The picture in a couple of hundred pixels, blown up by CSS. Drawing isn't reading, so any site's video will do; a protected one comes out black. */
  function tinyFrame() {
    if (!w || !w.isConnected || document.hidden) return;
    var c = w.cover.pic, k = cfg.cover === 'blur' ? 40 : 26; if (c.width !== k) { c.width = k; c.height = Math.max(8, Math.round(k * 0.5625)); }
    try { c.getContext('2d').drawImage(video, 0, 0, c.width, c.height); } catch (e) {}
  }
  function drawWave() {
    var c = w.cover.wave, g = c.getContext('2d'), W = c.width = c.clientWidth, H = c.height = c.clientHeight, n = 48, step = W / n;
    g.clearRect(0, 0, W, H); g.fillStyle = getComputedStyle(w).getPropertyValue('--acc') || '#d4a24c';
    if (au) au.an.getByteFrequencyData(au.bins);
    for (var i = 0; i < n; i++) { var k = Math.abs(i - n / 2 + 0.5), v = au ? au.bins[Math.floor(2 + k * 2.6)] / 255 : 0, h = Math.max(3, v * v * H * 0.95), x = i * step + step * 0.25; g.globalAlpha = 0.45 + 0.55 * v; g.beginPath(); g.roundRect(x, (H - h) / 2, step * 0.5, h, step * 0.25); g.fill(); }
  }

  // ───────────── the small panels ─────────────
  function chips(list, now, run) { var n = el('div', 'chips'); list.forEach(function (x) { var b = el('button', 'chip', null, { type: 'button', text: L(x[1]), 'aria-pressed': x[0] === now() }); b.addEventListener('click', function () { run(x[0]); n.querySelectorAll('.chip').forEach(function (c, i) { c.setAttribute('aria-pressed', list[i][0] === now()); }); }); n.append(b); }); return n; }
  function tick(label, sub, get, set) { var b = el('button', 'tick', [el('span', '', [el('b', '', null, { text: L(label) }), sub ? el('small', '', null, { text: L(sub) }) : null]), el('i')], { type: 'button', role: 'switch', 'aria-checked': get() }); b.addEventListener('click', function () { set(!get()); b.setAttribute('aria-checked', get()); }); return b; }
  function row(label, node) { return el('div', 'pr', [el('h4', '', null, { text: L(label) }), node]); }
  function act(label, run) { var b = el('button', 'act', null, { type: 'button', text: L(label) }); b.addEventListener('click', run); return b; }
  function popup(what, by) {
    var was = pop && pop.what; shut(); if (was === what) return;
    var keep = P; P = { tick: [], play: [], vol: [], rate: [], cover: [] };
    var kids = what === 'speed' ? [rateRow()] : what === 'asmr' ? [
      tick('ASMR mode', 'Quiet around: no pop-ups or sounds of Sidearm, other tabs muted, this one never sleeps', function () { return cfg.asmr; }, function (v) { cfg.asmr = v; post({ t: 'asmr', op: 'mode', on: v }); draw(); }),
      act('Add to the station’s queue', function (e) { post({ t: 'asmr', op: 'add', url: location.href, title: document.title, at: Math.round(video.currentTime), dur: Math.round(dur()) }); e.target.textContent = L('In the queue'); e.target.disabled = true; }),
      act('Open the station', function () { post({ t: 'asmr', op: 'open' }); shut(); })
    ] : [
      row('Look', chips(LOOKS, function () { return lookNow(); }, function (v) { cfg.look = v === usual() ? '' : v; save('look', cfg.look); build(); popup('more'); })),
      row('Shutter', chips(COVERS, function () { return cfg.cover; }, function (v) { cfg.cover = v; save('cover', v); cover(true); })),
      row('Speed', rateRow()), row('Volume', volume('wide')),
      tick('Even sound', 'Whispers louder, bangs softer', function () { return cfg.even; }, function (v) { cfg.even = v; if (v && !graph()) { cfg.even = false; note(L('This site won’t let its sound be changed')); } evenOut(); save('even', cfg.even); }),
      tick('Sound only', 'While the shutter is down the video isn’t drawn at all', function () { return soundOnly; }, function (v) { soundOnly = v; if (v) cover(true); lowQuality(v); paintCover(); }),
      act('Show the site’s own buttons', function () { cfg.off = cfg.off.concat(SITE); post({ t: 'player-off', on: true }); leave(); })
    ];
    pop = el('div', 'pop p-' + what, kids); pop.what = what; pop.parts = P; pop.by = by; P = keep; pop.style.setProperty('--acc', ACC()); if (!CFG.accent) pop.style.setProperty('--ink', PAL().ink); w.append(pop); draw(); wake();
  }
  function rateRow() {
    var f = el('i'), t = el('u'), v = el('b'), n = slider(el('div', 'vs rs', [el('s'), f, t]), 'Speed', function () { return video.playbackRate; }, speed, 0.05, 0.25);
    drag(n, function (e) { var r = n.getBoundingClientRect(); speed(rateAt(clamp((e.clientX - r.left) / r.width, 0, 1))); });
    P.rate.push(function (r) { f.style.width = t.style.left = rateTo(r) * 100 + '%'; put(v, rateText(r)); aria(n, r, 0.25, 4, rateText(r)); });
    return el('div', 'rr', [el('div', 'rl', [n, v]), el('div', 'chips', [1, 1.25, 1.5, 1.75, 2].map(function (r) { var b = el('button', 'chip', null, { type: 'button', text: rateText(r) }); b.addEventListener('click', function () { speed(r); }); P.rate.push(function (x) { b.setAttribute('aria-pressed', Math.abs(x - r) < 0.01); }); return b; }))]);
  }
  function shut() { if (!pop) return; pop.remove(); pop = null; }
  function lowQuality(on) { var p = yt(); try { if (p && p.setPlaybackQualityRange) p.setPlaybackQualityRange(on ? 'tiny' : 'auto', on ? 'tiny' : 'auto'); } catch (e) {} }
  var noteTimer = 0;
  function note(s) { if (!w) return; put(w.note, s); w.note.classList.add('on'); clearTimeout(noteTimer); noteTimer = setTimeout(function () { w.note.classList.remove('on'); }, 900); }
  function save(k, v) { post({ t: 'player-set', k: k, v: v }); }

  // ───────────── drawing ─────────────
  function each(name, x) { P[name].forEach(function (f) { f(x); }); if (pop) pop.parts[name].forEach(function (f) { f(x); }); }
  function draw() { if (!w) return; each('tick', pos()); each('play'); each('vol', vol()); each('rate', video.playbackRate); each('cover'); w.classList.toggle('paused', video.paused); }
  /** Frames are asked for only while something on screen moves: the controls are up, or the wave shows. */
  function frame() { if (!raf && w) raf = requestAnimationFrame(function f() { raf = 0; if (!w || !w.isConnected || document.hidden) return; var wave = hidden && cfg.cover === 'black', up = w.classList.contains('on'); if (up) each('tick', pos()); if (wave) drawWave(); if (!video.paused && (up || wave)) raf = requestAnimationFrame(f); }); }
  function wake() {
    if (!w) return;
    clearTimeout(idle); if (!w.classList.contains('on')) { w.classList.add('on'); draw(); } frame();
    idle = setTimeout(function rest() { if (video.paused || held || pop || w.querySelector('.ui:hover') || root.activeElement && root.activeElement.matches(':focus-visible')) { idle = setTimeout(rest, 1200); return; } w.classList.remove('on'); }, 2600);
  }
  function usual() { return USUAL[CFG.skin] || 'clean'; }
  function lookNow() { return cfg.look && VIEW[cfg.look] ? cfg.look : usual(); }
  /** The buttons lie on the picture, so they take the night's accent even by day; the panels are the theme's own. */
  function colors() { var p = PAL(), v = CFG.skin === 'military' ? PALS.military : PALS.dark, s = host.style; s.setProperty('--acc', CFG.accent || v.acc); s.setProperty('--ink', CFG.accent ? CFG.onAccent || '#17120a' : v.ink); ['bg', 'fg', 'ln', 'dim', 'rs'].forEach(function (k) { s.setProperty('--' + k, p[k]); }); }
  function fonts() {
    if (fonts.done || !window.FontFace || !CFG.fontBase) return; fonts.done = true;
    var cy = 'U+0301,U+0400-045F,U+0490-0491,U+2116';
    [['SP Text', 'NV_Jost-Regular.ttf', '400'], ['SP Text', 'NV_Jost-Bold.ttf', '700'], ['SP Hud', 'Oswald-400-latin.woff2', '400'], ['SP Hud', 'Oswald-400-cyrillic.woff2', '400', cy], ['SP Ink', 'Cormorant-700-latin.woff2', '700'], ['SP Ink', 'Cormorant-700-cyrillic.woff2', '700', cy], ['SP Num', 'JetBrainsMono-400-latin.woff2', '400']].forEach(function (f) {
      try { document.fonts.add(new FontFace(f[0], 'url(' + CFG.fontBase + f[1] + ')', f[3] ? { weight: f[2], unicodeRange: f[3] } : { weight: f[2] })); } catch (e) {}
    });
  }

  // ───────────── over the page ─────────────
  function build() {
    shut(); fonts(); P = { tick: [], play: [], vol: [], rate: [], cover: [] };
    var on = w && w.classList.contains('on'), corner = kind === 'other';
    if (w) w.remove();
    w = el('div', 'w' + (on ? ' on' : '')); w.dataset.look = corner ? 'corner' : lookNow(); w.dataset.motion = motion;
    w.cover = coverNode(); w.note = el('div', 'note'); view = corner ? el('div', 'ui', [coverB(), speedB(), asmrB(), moreB()]) : VIEW[lookNow()]();
    var pass = el('div', 'pass'); if (native) { pass.addEventListener('click', function () { if (pop) shut(); else toggle(); }); pass.addEventListener('dblclick', full); }
    w.append(w.cover, pass, cordNode(), view, w.note); root.append(w);
    house(); paintCover(); draw(); wake();
  }
  /** The cinema puts the lights down around the video: a dark sheet over the page with a hole in it, and the picture's own light at its edge. */
  function house() {
    var on = w && w.dataset.look === 'hall' && !video.paused && !document.fullscreenElement;
    if (!on) { if (glow) { var g = glow; glow = null; clearInterval(g.timer); g.style.opacity = 0; setTimeout(function () { g.remove(); }, motion === 'off' ? 0 : 700); } return; }
    if (glow) return;
    var c = el('canvas'); c.width = 32; c.height = 18;
    glow = el('sidearm-hall', '', c); glow.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483600;pointer-events:none;background:rgba(6,5,6,.93);opacity:0;transition:opacity ' + (motion === 'off' ? 0 : 0.9) + 's';
    c.style.cssText = 'position:absolute;filter:blur(34px) saturate(1.5);opacity:.6;transform:translateZ(0)';
    document.documentElement.append(glow);
    var me = glow; function put() {
      if (!video || !video.isConnected) { house(); return; }
      var r = video.getBoundingClientRect(), a = 'M0 0H' + innerWidth + 'V' + innerHeight + 'H0ZM' + r.left + ' ' + r.top + 'V' + r.bottom + 'H' + r.right + 'V' + r.top + 'Z';
      me.style.clipPath = 'path(evenodd,"' + a + '")'; c.style.left = r.left - 26 + 'px'; c.style.top = r.top - 26 + 'px'; c.style.width = r.width + 52 + 'px'; c.style.height = r.height + 52 + 'px';
    }
    function light() { if (document.hidden) return; put(); try { c.getContext('2d').drawImage(video, 0, 0, 32, 18); } catch (e) {} if (hidden) { var g = c.getContext('2d'); g.fillStyle = 'rgba(60,8,12,.8)'; g.fillRect(0, 0, 32, 18); } }
    glow.place = put; glow.timer = setInterval(light, 250); light(); requestAnimationFrame(function () { me.style.opacity = 1; });
  }
  function place() {
    if (!host || !video) return;
    if (!host.isConnected) box.append(host);
    var a = video.getBoundingClientRect(), o = host.offsetParent || box, b = o.getBoundingClientRect(), s = host.style;
    if (a.width < 40) return;
    s.left = a.left - b.left - o.clientLeft + 'px'; s.top = a.top - b.top - o.clientTop + 'px'; s.width = a.width + 'px'; s.height = a.height + 'px';
    if (glow) glow.place();
  }
  var ro = window.ResizeObserver ? new ResizeObserver(place) : null;
  function fits(v) { var r = v.getBoundingClientRect(); return r.width >= 260 && r.height >= 140 && !(v.muted && v.loop && !v.controls) && (v.duration >= 20 || !isFinite(v.duration)); }
  function enter(v) {
    if (dead || !cfg.on || cfg.off.indexOf(SITE) >= 0 || v === video && host && host.isConnected || !fits(v)) return;
    leave(); video = v; var h = location.hostname, site = KNOWN.filter(function (k) { return k.host.test(h); })[0], b = site && v.closest(site.box);
    kind = b ? 'known' : v.controls ? 'native' : 'other'; native = kind === 'native'; box = b || v.parentElement; if (!box) { video = null; return; }
    if (native) { v.controls = false; if (getComputedStyle(box).position === 'static') box.style.position = 'relative'; }
    if (b) { siteCss = el('style', '', null, { text: site.hide + '{opacity:0!important;pointer-events:none!important}' }); document.documentElement.append(siteCss); }
    host = el('sidearm-video'); host.style.cssText = 'all:initial;position:absolute;z-index:' + (b ? 58 : 20) + ';pointer-events:none;contain:layout size;';
    root = host.attachShadow({ mode: 'closed' }); root.append(el('style', '', null, { text: CSS })); colors();
    // what happens on our buttons is ours: the site under them must not pause, seek or open a menu for it
    ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'wheel', 'contextmenu', 'keydown'].forEach(function (ev) { host.addEventListener(ev, function (e) { e.stopPropagation(); }, { passive: true }); });
    host.addEventListener('click', function (e) { var t = e.composedPath()[0]; if (pop && t.closest && !t.closest('.pop,.b')) shut(); wake(); });
    host.addEventListener('focusin', wake); box.addEventListener('pointermove', wake, { passive: true }); box.append(host);
    if (ro) { ro.observe(v); ro.observe(box); }
    boost = 1; hidden = false; drop = 0; soundOnly = false; build(); place(); post({ t: 'player-on', kind: kind });
  }
  function leave() {
    if (!video) return;
    var v = video; hidden = false; soundOnly = false; v.style.visibility = ''; if (native) v.controls = true;
    if (ro) ro.disconnect(); box.removeEventListener('pointermove', wake); clearInterval(tinyTimer); clearTimeout(idle); shut();
    video = null; w = null; if (glow) { clearInterval(glow.timer); glow.remove(); glow = null; }
    if (siteCss) siteCss.remove(); siteCss = null; if (host) host.remove(); host = root = box = null; if (au && (boost > 1 || aside !== 1)) { boost = aside = 1; evenOut(); }
  }
  function guard(f) { return function (e) { if (dead) return; try { f(e); } catch (x) { dead = true; try { leave(); } catch (y) {} post({ t: 'player-err', e: clip(x && (x.stack || x), 400) }); } }; } // never leave a page without its buttons
  ['play', 'playing', 'pause', 'loadedmetadata', 'seeked', 'ratechange', 'volumechange', 'timeupdate', 'ended'].forEach(function (ev) {
    document.addEventListener(ev, guard(function (e) {
      var t = e.target; if (!t || t.tagName !== 'VIDEO') return;
      if (ev === 'play' || ev === 'playing' || ev === 'loadedmetadata' && t.controls) { if (!video || !video.isConnected || t !== video && !t.paused) enter(t); }
      if (t !== video) return;
      if (host) host.style.display = inAd() ? 'none' : ''; // an ad has a button to skip it
      if (!host.isConnected || ev === 'loadedmetadata') place();
      if (ev === 'timeupdate') { if (w.classList.contains('on') && !raf) each('tick', pos()); return; }
      if (ev === 'volumechange' && boost > 1 && Date.now() - own > 400) { boost = 1; evenOut(); } // the site's own slider was used
      if (ev === 'pause' || ev === 'play') { house(); wake(); }
      draw();
    }), true);
  });
  document.addEventListener('fullscreenchange', guard(function () { if (video) { house(); setTimeout(place, 60); draw(); } }));
  window.addEventListener('scroll', function () { if (glow) glow.place(); }, { capture: true, passive: true });
  // H: the shutter; [ and ]: slower, faster; \: 1× and back
  window.addEventListener('keydown', guard(function (e) {
    if (!video || !host || e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
    var t = e.composedPath()[0]; if (typing(t)) return;
    var c = e.code, done = true;
    if (c === 'KeyH') cover(!hidden); else if (c === 'BracketLeft') speed(video.playbackRate - 0.05); else if (c === 'BracketRight') speed(video.playbackRate + 0.05);
    else if (c === 'Backslash') speed(video.playbackRate === 1 ? last : 1); else if (c === 'Escape' && pop) shut();
    else if (native && (t === document.body || t === video) && (c === 'Space' || c === 'KeyK')) toggle(); else if (native && t === document.body && c === 'ArrowLeft') jump(-5); else if (native && t === document.body && c === 'ArrowRight') jump(5); else if (native && c === 'KeyF') full(); else done = false;
    if (done) { e.preventDefault(); e.stopImmediatePropagation(); wake(); }
  }), true);

  return {
    set: function (c) { take(c); if (!cfg.on || cfg.off.indexOf(SITE) >= 0) { leave(); return; } if (video) { evenOut(); build(); } else { var v = mainMedia(); if (v && v.tagName === 'VIDEO') enter(v); } },
    /** The page script fades and steps aside through the player's gain once there is one; it's never made for that alone. */
    gain: function (el, k) { if (!au || au.of !== el || !video) return false; aside = k; evenOut(); return true; },
    theme: function () { if (host) { colors(); build(); } }, motion: function (m) { motion = m; if (w) w.dataset.motion = m; },
    cover: function (on) { if (video) cover(on == null ? !hidden : !!on); }, get covered() { return hidden; }, get video() { return video; }
  };
}
