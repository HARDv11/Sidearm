/* Sidearm 1.0: YouTube Music, made for a narrow window. The shell puts this file inside inject.js's closure (at
   SIDEARM_YTM), so it shares post, L, CFG and mediaCmd, and it only ever runs on music.youtube.com.
   - the player page gets one of four looks over it: shell (the cover's colors), scope, cinema, radio
   - the other pages (search, library) stay YouTube Music's own, recolored, with a dock at the bottom
   - lyrics (timed when YouTube Music has them), the queue and like/repeat also go to the shell for the mini-player
   The page's own player does all the work: this only draws and presses its buttons. Built node by node: the site
   enforces Trusted Types, where innerHTML throws. */
function ytmSkin() {
  if (location.hostname !== 'music.youtube.com') return null;

  var LOOKS = ['shell', 'scope', 'cinema', 'radio', 'off'];
  var look = LOOKS.indexOf(CFG.ytmLook) >= 0 ? CFG.ytmLook : 'shell', motion = CFG.motion || 'full', miniOn = !!CFG.miniOn, levelsOn = false, queueOn = false, queueSent = '';
  var host = null, root = null, stage = null, dock = null, menu = null, view = null, shownAs = '';
  var app = null, layout = null, bar = null, player = null, errors = 0, dead = false, started = false;
  var backB = null, adChip = null, tk = { id: '', title: '', artist: '', album: '', art: '' }, tickTimer = 0, raf = 0;
  var lyr = { id: '', state: 'none', timed: false, lines: [] }, lyrSent = '', offset = 0, loop = null;
  var tr = { on: false, id: '', lines: null, seq: 0, busy: 0 };
  var rel = { id: '', browse: '', items: null }, tab = 'lyrics';
  var col = { c1: '#d9b36a', c2: '#3a3f55', c3: '#e8d9a8' }, colFor = '';
  var stateSent = '';

  // ───────────── small helpers ─────────────

  function el(tag, cls, kids, props) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (props) for (var k in props) {
      if (k === 'on') for (var ev in props.on) n.addEventListener(ev, props.on[ev]);
      else if (k === 'text') n.textContent = props.text;
      else n.setAttribute(k, props[k]);
    }
    (Array.isArray(kids) ? kids : kids != null ? [kids] : []).forEach(function (c) { if (c) n.append(c); });
    return n;
  }
  var NS = 'http://www.w3.org/2000/svg';
  function sv(tag, attrs, kids) {
    var n = document.createElementNS(NS, tag);
    for (var k in attrs || {}) n.setAttribute(k, attrs[k]);
    (kids || []).forEach(function (c) { if (c) n.appendChild(c); });
    return n;
  }
  var ICONS = {
    vol: '-M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11', mute: '-M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM16 9.5l5 5M21 9.5l-5 5',
    film: '-M3.5 6h12v12h-12zM15.5 10.5l5-3v9l-5-3', list: '-M4 6h16M4 12h10M4 18h8M17 12v7M13.8 15.8L17 19l3.2-3.2', grip: '-M8 7h8M8 12h8M8 17h8', close: '-M6 6l12 12M18 6L6 18',
    prev: 'M7 5h2v14H7zM20 5v14L10 12z', next: 'M15 5h2v14h-2zM4 5v14l10-7z', pause: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z', play: 'M8 5v14l11-7z',
    heart: 'M12 20s-7-4.4-9.2-8.6C1.3 8.5 3 5 6.4 5c2.1 0 3.6 1.2 4.6 2.6l1 1.3 1-1.3C14 6.2 15.5 5 17.6 5 21 5 22.7 8.5 21.2 11.4 19 15.6 12 20 12 20z',
    eject: 'M5 15h14l-7-9zM5 17h14v3H5z',
    // drawn with a line
    shuffle: '-M4 7h3c5 0 5 10 10 10h3M17 4l3 3-3 3M4 17h3c1.5 0 2.5-1 3.3-2.2M13.7 9.2C14.5 8 15.5 7 17 7h3M17 14l3 3-3 3',
    repeat: '-M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3', again: '-M4.5 12a7.5 7.5 0 1 0 2.4-5.5M7 2.8v4h4',
    search: '-M20 20l-4-4M17.5 11a6.5 6.5 0 1 1-13 0a6.5 6.5 0 0 1 13 0', library: '-M5 4v16M10 4v16M15 5l4 15', home: '-M4 11l8-7 8 7v9h-5v-6H9v6H4z',
    explore: '-M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 0 0 0-17zM15.5 8.5l-2 5-5 2 2-5z', down: '-M5 9l7 7 7-7', mini: '-M3.5 5h17v13h-17zM11.5 11h7v5h-7z',
    looks: '-M4 6h10M18 6h2M4 12h3M11 12h9M4 18h8M16 18h4M16 4v4M9 10v4M14 16v4'
  };
  function icon(name, size) {
    var d = ICONS[name] || '', line = d.charAt(0) === '-';
    var p = sv('path', { d: line ? d.slice(1) : d });
    var s = sv('svg', { viewBox: '0 0 24 24', width: size || 18, height: size || 18, 'aria-hidden': 'true', class: line ? 'ln' : 'fl' }, [p]);
    s.setIcon = function (n) { p.setAttribute('d', ICONS[n].replace(/^-/, '')); };
    return s;
  }
  function btn(name, label, run, cls, size) {
    var i = icon(name, size), b = el('button', 'b ' + (cls || ''), i, { 'aria-label': L(label), title: L(label), type: 'button', on: { click: function (e) { e.stopPropagation(); run(e); } } });
    b.icon = i;
    return b;
  }
  function time(s) {
    s = Math.max(0, Math.floor(s || 0));
    var h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
    return (h ? h + ':' + (m < 10 ? '0' : '') : '') + m + ':' + (x < 10 ? '0' : '') + x;
  }
  function runs(o) { return o ? o.simpleText || (o.runs || []).map(function (r) { return r.text; }).join('') : ''; }
  function put(n, text) { if (n && n.textContent !== text) n.textContent = text; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rgba(hex, a) { var n = parseInt(hex.slice(1), 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')'; }

  // ───────────── the page's player ─────────────

  function video() { return document.querySelector('ytmusic-player video, #movie_player video') || document.querySelector('video'); }
  // a seek shows at once: until the site has caught up (it may load for a second or two), the target counts as the position
  var want = null, scrub = null;
  function pos() {
    if (ad()) return 0; // the ad's own clock isn't the song's
    var v = video(), t = v && isFinite(v.currentTime) ? v.currentTime : 0;
    if (want) {
      if (Date.now() > want.until || !want.held && !v.seeking && Math.abs(t - want.t) < 1.5) want = null;
      else return want.t;
    }
    return t;
  }
  /** What the clocks and sliders show: where you're dragging to, or the song. */
  function shown() { return scrub != null ? scrub : pos(); }
  function dur() { if (ad()) return tk.len || 0; var v = video(); return v && isFinite(v.duration) ? v.duration : 0; }
  function playing() { var v = video(); return !!(v && !v.paused && !v.ended); }
  function ad() { return !!(player && (player.classList.contains('ad-showing') || player.classList.contains('ad-interrupting')) || bar && bar.hasAttribute('is-advertisement')); }
  function volume() { try { return player && player.getVolume ? (player.isMuted() ? 0 : Math.round(player.getVolume())) : 100; } catch (e) { return 100; } }
  function setVolume(v) {
    v = Math.round(clamp(v, 0, 100));
    try { player.setVolume(v); if (v > 0 && player.isMuted()) player.unMute(); } catch (e) {}
    tick();
  }
  function seek(s) {
    if (ad()) return;
    s = clamp(s, 0, Math.max(0, dur() - 0.5));
    want = { t: s, until: Date.now() + 6000 };
    try { if (player && player.seekTo) player.seekTo(s, true); else video().currentTime = s; } catch (e) {}
    loop = null;
    tick();
  }
  function press(sel) { var b = bar && bar.querySelector(sel); if (b) b.click(); return !!b; }
  function toggle() { mediaCmd('toggle'); setTimeout(tick, 60); }
  function next() { want = null; if (!press('.next-button')) mediaCmd('next'); soon(); }
  function prev() { want = null; if (!press('.previous-button')) mediaCmd('prev'); soon(); }
  /** After a press: look again quickly, so the new song isn't half a second late. */
  function soon() { [80, 200, 350, 700, 1200].forEach(function (ms) { setTimeout(tick, ms); }); }
  /** A deck key, a switch: the shell makes the sound, at Sidearm's own volume and only with sounds on. */
  function snd(name) { post({ t: 'ytm-sound', v: name }); }
  function liked() { var r = bar && bar.querySelector('ytmusic-like-button-renderer'); return !!r && r.getAttribute('like-status') === 'LIKE'; }
  function like() {
    if (window.ytcfg && ytcfg.get && ytcfg.get('LOGGED_IN') === false) { note(L('Sign in to YouTube Music to like songs')); return; }
    press('ytmusic-like-button-renderer .like button'); setTimeout(tick, 250);
  }
  function repeatMode() { return (bar && bar.getAttribute('repeat-mode')) || 'NONE'; }
  function repeat() { press('.repeat'); setTimeout(tick, 80); }
  function shuffle() { if (press('.shuffle')) note(L('Shuffled')); setTimeout(tick, 400); }
  /** Goes to one of YouTube Music's own pages without a reload, the way its own links do. */
  function go(endpoint, url) {
    if (app) { try { app.dispatchEvent(new CustomEvent('yt-navigate', { bubbles: true, composed: true, detail: { endpoint: endpoint } })); return; } catch (e) {} }
    if (url) location.href = url;
  }
  function openPage() { return !!(layout && layout.hasAttribute('player-page-open')); }
  function togglePage(open) { if (openPage() !== open) press('.toggle-player-page-button'); }

  /** The queue as the page holds it: { title, by, len, sel, art, play() }. */
  function queue() {
    var out = [], seen = {}, list = document.querySelectorAll('ytmusic-player-queue ytmusic-player-queue-item');
    for (var i = 0; i < list.length; i++) {
      var q = list[i];
      if (q.closest('#counterpart-renderer')) continue; // the same song's video twin
      var d = q.data || {}, auto = !!q.closest('#automix-contents');
      if (auto && d.videoId && seen[d.videoId]) continue; // taken over into the queue when it was sorted
      if (d.videoId && !auto) seen[d.videoId] = 1;
      var t = runs(d.title) || (q.querySelector('.song-title') || {}).textContent || '';
      if (!t) continue;
      var th = d.thumbnail && d.thumbnail.thumbnails || [];
      out.push({ node: q, id: d.videoId || '', title: t, by: runs(d.shortBylineText) || (q.querySelector('.byline') || {}).textContent || '', long: runs(d.longBylineText),
        len: runs(d.lengthText), sel: q.hasAttribute('selected'), art: (th[Math.min(2, th.length - 1)] || {}).url || '', big: (th[th.length - 1] || {}).url || '' });
    }
    return out;
  }
  function playItem(q) { var b = q.node.querySelector('ytmusic-play-button-renderer'); want = null; if (b) b.click(); soon(); }
  // sorting the queue goes through the site's own store, the way its own drag does
  function qState() { try { var n = document.querySelector('ytmusic-player-queue'); return n && n.getState && n.dispatch ? { n: n, q: n.getState().queue } : null; } catch (e) { return null; } }
  function vid(i) { var r = i.playlistPanelVideoRenderer; if (!r && i.playlistPanelVideoWrapperRenderer) r = (i.playlistPanelVideoWrapperRenderer.primaryRenderer || {}).playlistPanelVideoRenderer; return r && r.videoId || ''; }
  /** YouTube Music keeps what it adds by itself in a second list; sorting needs one, so those are copied into the queue first. */
  function oneList() {
    var st = qState(), have = {};
    if (!st) return null;
    st.q.items.forEach(function (i) { have[vid(i)] = 1; });
    var add = (st.q.automixItems || []).filter(function (i) { var v = vid(i); return v && !have[v]; });
    if (add.length) st.n.dispatch({ type: 'ADD_ITEMS', payload: { nextQueueItemId: st.q.nextQueueItemId, index: st.q.items.length, items: add, shuffleEnabled: false, shouldAssignIds: true } });
    return qState();
  }
  function moveItem(from, to) {
    if (from === to) return;
    try { var st = oneList(); if (st && from < st.q.items.length && to < st.q.items.length) st.n.dispatch({ type: 'MOVE_ITEM', payload: { fromIndex: from, toIndex: to } }); } catch (e) { fail(e); }
    soon();
  }
  function dropItem(at) {
    try { var st = oneList(); if (st && at < st.q.items.length && at !== st.q.selectedItemIndex) st.n.dispatch({ type: 'REMOVE_ITEM', payload: at }); } catch (e) { fail(e); }
    soon();
  }

  // ───────────── the video in place of the cover ─────────────

  // The site's own player stays where it is; its picture is shown here through a second, silent <video> fed by the first.
  var film = { on: false, node: null, src: '', song: '', busy: false };
  function hasFilm() { var v = video(); var t = document.querySelector('ytmusic-av-toggle'); return !!(v && v.videoWidth > 0) && !(t && /^ATV/.test(t.getAttribute('playback-mode') || '')); }
  function filmTick() {
    var box = shownAs === 'player' && view && view.node.querySelector('.cover.big'), want = film.on && box && hasFilm() && !ad();
    if (box) box.classList.toggle('wait', film.on && !want); // the cover breathes while the video is on its way
    if (!want) { if (film.node) filmOut(film.node, box); return; }
    var v = video();
    if (film.node && film.src === v.currentSrc && film.node.parentNode === box && film.node.srcObject && film.node.srcObject.getVideoTracks().some(function (t) { return t.readyState === 'live'; })) return;
    var tracks = v.captureStream ? v.captureStream().getVideoTracks() : [];
    if (!tracks.length) return;
    var old = film.node, n = document.createElement('video');
    n.muted = true; n.autoplay = true; n.playsInline = true;
    film.node = n; film.src = v.currentSrc;
    n.srcObject = new MediaStream(tracks);
    box.append(n);
    // whatever was there (the cover, or the last picture of another video) stays until this one has a picture to show
    var shownYet = false, show = function () {
      if (shownYet || film.node !== n) return;
      shownYet = true;
      box.style.setProperty('--ar', v.videoWidth + '/' + v.videoHeight);
      box.classList.add('film');
      n.classList.add('in');
      if (old) setTimeout(function () { old.remove(); old.srcObject = null; }, 380);
    };
    if (n.requestVideoFrameCallback) n.requestVideoFrameCallback(show);
    n.addEventListener('playing', function () { setTimeout(show, 120); });
    n.addEventListener('loadeddata', function () { setTimeout(show, 200); });
    var p = n.play(); if (p && p.catch) p.catch(function () {});
  }
  /** Back to the cover: the picture dissolves while the frame returns to a square. */
  function filmOut(n, box) {
    film.node = null; film.src = '';
    n.classList.remove('in');
    if (box) box.classList.remove('film');
    setTimeout(function () { n.remove(); n.srcObject = null; }, 380);
  }
  /** Video or song. The site's own switch when this song has one; otherwise its video is looked up. */
  function toggleFilm() {
    if (film.busy) return;
    var sw = document.querySelector('ytmusic-av-toggle'), can = sw && !sw.hasAttribute('toggle-disabled');
    if (film.on) {
      film.on = false;
      if (can) { var sb = sw.querySelector('.song-button'); if (sb) sb.click(); }
      else if (film.song && film.song !== tk.id) playId(film.song, pos());
      film.song = ''; tick(); return;
    }
    film.on = true;
    if (hasFilm()) { tick(); return; }
    if (can) { var b = sw.querySelector('.video-button'); if (b) b.click(); soon(); return; }
    var id = tk.id; film.busy = true;
    note(L('Looking for the video…'));
    api('search', { query: tk.artist + ' ' + tk.title, params: 'EgWKAQIQAWoKEAkQChAFEAMQBA%3D%3D' }).then(function (r) {
      film.busy = false;
      if (tk.id !== id) return;
      var x = all(r, 'playlistItemData', []).filter(function (d) { return d.videoId; })[0];
      if (!x) throw new Error('none');
      film.song = id; playId(x.videoId, pos());
    }).catch(function () { film.busy = false; film.on = false; note(L('No video for this song')); tick(); });
  }
  /** at: where to begin, so the switch between a song and its video goes on from the same moment. */
  function playId(id, at) {
    want = null; at = Math.floor(at || 0);
    var e = { videoId: id, playlistId: 'RDAMVM' + id };
    if (at > 5) e.startTimeSeconds = at;
    go({ watchEndpoint: e }, '/watch?v=' + id + (at > 5 ? '&t=' + at : '')); soon();
  }
  function upNext(q, n) {
    var at = -1;
    for (var i = 0; i < q.length; i++) if (q[i].sel) { at = i; break; }
    return q.slice(at + 1, at + 1 + n);
  }
  function secs(len) { return String(len || '').split(':').reduce(function (a, x) { return a * 60 + (parseInt(x, 10) || 0); }, 0); }

  // ───────────── what's playing ─────────────

  function thumb(id) { return id ? 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg' : ''; }
  /** Before the first song has begun (an ad comes first, or the page was only just opened): the queue's chosen song, or the address's. */
  function comingUp() {
    var q = queue().filter(function (x) { return x.sel; })[0], id = q && q.id || new URLSearchParams(location.search).get('v') || '';
    if (!id || !q && !/^[\w-]{6,20}$/.test(id)) return null;
    return { id: id, title: q ? q.title : '', artist: q ? q.by : '', album: '', art: bigger(q && q.big || '') || thumb(id), len: q ? secs(q.len) : 0 };
  }
  function readTrack() {
    if (ad()) { var c = !tk.id || !tk.title ? comingUp() : null; return c ? take(c) : false; }
    var vd = null, md = null;
    try { vd = player && player.getVideoData ? player.getVideoData() : null; } catch (e) {}
    try { md = navigator.mediaSession && navigator.mediaSession.metadata; } catch (e) {}
    var id = vd && vd.video_id || '';
    if (!id) { var u = tk.id ? null : comingUp(); return u ? take(u) : false; }
    var q = queue().filter(function (x) { return x.sel; })[0] || null;
    if (q && q.id && q.id !== id) q = null; // the queue is a moment behind
    var long = q ? q.long.split(' \u2022 ') : [];
    var t = { id: id, title: q ? q.title : md && md.title || vd.title || '', artist: q ? q.by : md && md.artist || vd.author || '',
      album: md && md.album || (long.length > 2 ? long[1] : ''), art: bigger(q && q.big || mediaArt(md) || '') || (tk.id === id && tk.art) || thumb(id), len: q ? secs(q.len) : 0 };
    return take(t);
  }
  function take(t) {
    if (t.id === tk.id && t.title === tk.title && t.artist === tk.artist && t.art === tk.art && t.album === tk.album) return false;
    var other = t.id !== tk.id;
    if (other) want = null;
    tk = t;
    if (other) { offset = 0; loop = null; tr.lines = null; tr.id = ''; rel = { id: '', browse: '', items: null }; }
    return true;
  }
  /** Google's picture servers scale: ask for a cover that's sharp at the size we draw it. */
  function bigger(url) { return url.replace(/=w\d+-h\d+(-[^?]*)?$/, '=w544-h544-l90-rj'); }

  // ───────────── colors from the cover ─────────────

  var bigArt = null; // the cover at its full size, fetched while the pages show, so the opening doesn't wait for it
  function pickColors(url) {
    if (!url || url === colFor) return;
    colFor = url;
    bigArt = new Image(); bigArt.src = url;
    var im = new Image();
    im.crossOrigin = 'anonymous';
    im.onload = function () {
      if (colFor !== url) return;
      try {
        var c = document.createElement('canvas'), n = 28;
        c.width = c.height = n;
        var g = c.getContext('2d', { willReadFrequently: true });
        g.drawImage(im, 0, 0, n, n);
        col = palette(g.getImageData(0, 0, n, n).data);
        paint();
      } catch (e) {}
    };
    im.src = url.replace(/=w\d+-h\d+/, '=w120-h120');
  }
  /** Three colors out of the picture: the liveliest, a deep one and a light one, each kept readable on dark. */
  function palette(px) {
    var bins = [], i, all = 0;
    for (i = 0; i < 12; i++) bins.push({ w: 0, h: 0, s: 0, i: i });
    for (i = 0; i < px.length; i += 4) {
      var h = hsl(px[i], px[i + 1], px[i + 2]), w = h[1] * (1 - Math.abs(2 * h[2] - 1));
      if (w < 0.08) continue;
      var b = bins[Math.floor(h[0] / 30) % 12];
      b.w += w; b.h += h[0] * w; b.s += h[1] * w; all += w;
    }
    bins.sort(function (a, b) { return b.w - a.w; });
    if (all < 12) return { c1: '#d6d8d2', c2: '#3b4046', c3: '#f0ece2' }; // a black and white cover stays that way
    function of(b, l, d) { var hue = b.h / b.w, s = clamp(b.s / b.w, 0.45, 0.85); return hex(hue + (d || 0), s, l); }
    var a = bins[0], b2 = bins[1].w > a.w * 0.12 ? bins[1] : null, b3 = bins[2].w > a.w * 0.1 ? bins[2] : null;
    return { c1: of(a, 0.64), c2: b2 ? of(b2, 0.33) : of(a, 0.3, -35), c3: b3 ? of(b3, 0.72) : of(a, 0.74, 28) };
  }
  function hsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h = 0;
    if (!d) return [0, 0, l];
    if (mx === r) h = (g - b) / d % 6; else if (mx === g) h = (b - r) / d + 2; else h = (r - g) / d + 4;
    return [(h * 60 + 360) % 360, d / (1 - Math.abs(2 * l - 1)), l];
  }
  function hex(h, s, l) {
    h = (h + 720) % 360;
    var a = s * Math.min(l, 1 - l);
    function f(n) { var k = (n + h / 30) % 12, v = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return ('0' + Math.round(v * 255).toString(16)).slice(-2); }
    return '#' + f(0) + f(8) + f(4);
  }
  function paint() {
    [host, document.documentElement].forEach(function (n) {
      if (!n) return;
      var v = { c1: col.c1, c2: col.c2, c3: col.c3, c1a: rgba(col.c1, 0.22), c1b: rgba(col.c1, 0.5), c1c: rgba(col.c1, 0.35), c2a: rgba(col.c2, 0.6), c3a: rgba(col.c3, 0.28) };
      for (var k in v) n.style.setProperty('--sm-' + k, v[k]);
    });
    if (host) host.style.setProperty('--sm-cover', tk.art ? 'url("' + tk.art.replace(/["\\\n]/g, '') + '")' : 'none');
  }

  // ───────────── lyrics and related, from YouTube Music itself ─────────────

  function api(ep, body, client) {
    var ctx = window.ytcfg && ytcfg.get ? ytcfg.get('INNERTUBE_CONTEXT') : null;
    if (!ctx) return Promise.reject(new Error('no context'));
    var c = client ? { client: { clientName: client[0], clientVersion: client[1], hl: ctx.client.hl, gl: ctx.client.gl } } : ctx;
    var b = { context: c };
    for (var k in body) b[k] = body[k];
    return fetch('/youtubei/v1/' + ep + '?prettyPrint=false', { method: 'POST', credentials: client ? 'omit' : 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })
      .then(function (r) { if (!r.ok) throw new Error(ep + ' ' + r.status); return r.json(); });
  }
  function find(o, key) {
    if (!o || typeof o !== 'object') return null;
    if (o[key]) return o[key];
    for (var k in o) { var r = find(o[k], key); if (r) return r; }
    return null;
  }
  function all(o, key, out) {
    if (o && typeof o === 'object') { if (o[key]) out.push(o[key]); for (var k in o) all(o[k], key, out); }
    return out;
  }
  function wantLyrics() { return miniOn || shownAs === 'player'; }
  function loadLyrics() {
    if (!tk.id || lyr.id === tk.id || !wantLyrics()) { sendLyrics(); return; }
    var id = tk.id;
    lyr = { id: id, state: 'loading', timed: false, lines: [] };
    api('next', { videoId: id, isAudioOnly: true }).then(function (n) {
      if (tk.id !== id) return;
      var s = JSON.stringify(n), ly = /"browseId":"(MPLYt[^"]+)"/.exec(s), re = /"browseId":"(MPTR[^"]+)"/.exec(s);
      if (re) { rel.id = id; rel.browse = re[1]; if (tab === 'related') loadRelated(); }
      if (!ly) { done('none', false, []); return; }
      // the phone app's answer has the times; the web's has only the words
      return api('browse', { browseId: ly[1] }, ['ANDROID_MUSIC', '7.21.50']).then(function (r) { return find(r, 'timedLyricsData'); }, function () { return null; }).then(function (td) {
        if (tk.id !== id) return;
        // music videos come with the same list but no times in it: plain words then, not the last line for the whole song
        if (td && td.length && !td.some(function (x) { return x.cueRange && +x.cueRange.startTimeMilliseconds > 0; })) { done('ok', false, td.map(function (x) { return { t: -1, e: -1, s: String(x.lyricLine || '').trim() }; })); return; }
        if (td && td.length) {
          done('ok', true, td.map(function (x) { return { t: (+(x.cueRange && x.cueRange.startTimeMilliseconds) || 0) / 1000, e: (+(x.cueRange && x.cueRange.endTimeMilliseconds) || 0) / 1000, s: String(x.lyricLine || '').trim() }; }));
          return;
        }
        return api('browse', { browseId: ly[1] }).then(function (w) {
          if (tk.id !== id) return;
          var shelf = find(w, 'musicDescriptionShelfRenderer'), text = shelf ? runs(shelf.description) : '';
          done(text ? 'ok' : 'none', false, text ? text.split(/\r?\n/).map(function (s) { return { t: -1, e: -1, s: s.trim() }; }) : []);
        });
      });
    }).catch(function () { if (tk.id === id) done('none', false, []); });
    function done(state, timed, lines) { lyr = { id: id, state: state, timed: timed, lines: lines.slice(0, 400) }; sendLyrics(); if (view && view.lyrics) view.lyrics(); tick(); }
    if (view && view.lyrics) view.lyrics();
  }
  function sendLyrics() {
    if (!miniOn || lyr.state === 'loading') return;
    var key = tk.id + (lyr.id === tk.id && lyr.timed ? 'T' : '') + offset;
    if (key === lyrSent) return;
    lyrSent = key;
    post({ t: 'ytm-lyrics', id: tk.id, off: offset, lines: lyr.id === tk.id && lyr.timed ? lyr.lines.map(function (x) { return [Math.round(x.t * 1000), clip(x.s, 200)]; }) : [] });
  }
  /** Which line is sung now; -1 before the first or without times. */
  function lineAt(p) {
    if (!lyr.timed || lyr.id !== tk.id || ad()) return -1;
    p += offset;
    var at = -1;
    for (var i = 0; i < lyr.lines.length && lyr.lines[i].t <= p + 0.05; i++) at = i;
    return at;
  }
  function lineEnd(i) { var x = lyr.lines[i], n = lyr.lines[i + 1]; return n ? Math.min(n.t, x.e > x.t ? x.e : n.t) : x.e > x.t ? x.e : x.t + 5; }

  function loadRelated() {
    if (!rel.browse || rel.items) { if (view && view.related) view.related(); return; }
    var id = rel.id;
    api('browse', { browseId: rel.browse }).then(function (r) {
      if (rel.id !== id) return;
      rel.items = all(r, 'musicResponsiveListItemRenderer', []).slice(0, 24).map(function (x) {
        var c = (x.flexColumns || []).map(function (f) { return runs(f.musicResponsiveListItemFlexColumnRenderer && f.musicResponsiveListItemFlexColumnRenderer.text); });
        var th = find(x, 'thumbnails') || [];
        return { id: x.playlistItemData && x.playlistItemData.videoId || '', title: c[0] || '', by: c[1] || '', art: (th[th.length - 1] || {}).url || '' };
      }).filter(function (x) { return x.id && x.title; });
      if (view && view.related) view.related();
    }).catch(function () { if (rel.id === id) { rel.items = []; if (view && view.related) view.related(); } });
  }

  // translation of the lyrics (the shell asks Google Translate, as for a page)
  function translate() {
    if (!tr.on || tr.id === lyr.id || lyr.state !== 'ok' || tr.busy) return;
    var id = lyr.id, lines = lyr.lines.map(function (x) { return x.s; }), out = [], at = 0;
    tr.id = id; tr.lines = out;
    (function more() {
      if (tr.id !== id || at >= lines.length) { tr.busy = 0; return; }
      var from = at, part = lines.slice(at, at + 50);
      at += 50;
      tr.busy = ++tr.seq;
      tr.got = function (texts) {
        for (var i = 0; i < part.length; i++) out[from + i] = texts && texts[i] && texts[i] !== part[i] ? texts[i] : '';
        tr.busy = 0;
        if (view && view.lyrics) view.lyrics();
        if (texts) more();
      };
      post({ t: 'ytm-tr', id: tr.busy, texts: part });
    })();
  }

  // ───────────── how loud it is right now (the meter, the pulse, the island's bars) ─────────────

  var ac = null, an = null, anSrc = null, anFor = null, levelTimer = 0, buf = null, lv = [0, 0];
  function hearing(on) {
    if (!on) {
      if (anSrc) { try { anSrc.disconnect(); } catch (e) {} }
      anSrc = null; anFor = null;
      if (ac && ac.state === 'running' && !hiss.on) ac.suspend();
      return;
    }
    var v = video();
    if (!v || !v.captureStream) return;
    try {
      if (!ac) ac = new AudioContext();
      if (ac.state === 'suspended') ac.resume();
      if (anFor === v.currentSrc && anSrc) return;
      // a copy of the sound to measure; what you hear isn't touched
      var t = v.captureStream().getAudioTracks()[0];
      if (!t) return;
      if (anSrc) anSrc.disconnect();
      var split = ac.createChannelSplitter(2);
      an = [ac.createAnalyser(), ac.createAnalyser()];
      an.forEach(function (a, i) { a.fftSize = 512; split.connect(a, i); });
      anSrc = ac.createMediaStreamSource(new MediaStream([t]));
      anSrc.channelInterpretation = 'speakers';
      anSrc.connect(split);
      anFor = v.currentSrc;
      buf = new Uint8Array(512);
    } catch (e) { anFor = v.currentSrc; }
  }
  function levels() {
    if (!anSrc || !an || !playing()) { lv[0] *= 0.8; lv[1] *= 0.8; return lv; }
    for (var i = 0; i < 2; i++) {
      an[i].getByteTimeDomainData(buf);
      var sum = 0;
      for (var k = 0; k < buf.length; k++) { var x = (buf[k] - 128) / 128; sum += x * x; }
      var v = clamp(Math.sqrt(sum / buf.length) * 2.2, 0, 1);
      lv[i] = v > lv[i] ? v : lv[i] * 0.86 + v * 0.14; // up at once, down slowly, like a real needle
    }
    if (lv[1] < 0.01 && lv[0] > 0.05) lv[1] = lv[0]; // mono
    return lv;
  }
  function shellLevels() {
    clearInterval(levelTimer);
    if (!(miniOn && levelsOn)) { if (shownAs !== 'player' || look !== 'radio') hearing(false); return; }
    levelTimer = setInterval(function () { if (!playing()) return; hearing(true); var l = levels(); post({ t: 'ytm-level', v: Math.round((l[0] + l[1]) * 50) }); }, 80);
  }

  // the tape's hiss: filtered noise, very quiet, only while the cassette turns
  var hiss = { on: false, node: null, gain: null };
  function setHiss(on) {
    hiss.on = on;
    try {
      if (on && !hiss.node) {
        if (!ac) ac = new AudioContext();
        var n = ac.sampleRate * 2, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
        for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
        hiss.node = ac.createBufferSource(); hiss.node.buffer = b; hiss.node.loop = true;
        var f = ac.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500;
        hiss.gain = ac.createGain(); hiss.gain.gain.value = 0;
        hiss.node.connect(f); f.connect(hiss.gain); hiss.gain.connect(ac.destination);
        hiss.node.start();
      }
      if (on && ac.state === 'suspended') ac.resume();
    } catch (e) {}
    hissLevel();
  }
  function hissLevel() {
    if (!hiss.gain) return;
    var want = hiss.on && look === 'radio' && playing() ? 0.012 * volume() / 100 : 0;
    try { hiss.gain.gain.setTargetAtTime(want, ac.currentTime, 0.08); } catch (e) {}
  }

  // ───────────── parts the looks share ─────────────

  /** A line to seek along. frac 0-1. */
  function slider(label, cls, get, set, move) {
    var fill = el('i'), knob = el('b'), n = el('div', 'sl ' + (cls || ''), [fill, knob], { role: 'slider', tabindex: '0', 'aria-label': L(label), 'aria-valuemin': 0, 'aria-valuemax': 100 }), held = null;
    function at(e) { var r = n.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); }
    function show(f) { fill.style.width = f * 100 + '%'; knob.style.left = f * 100 + '%'; n.setAttribute('aria-valuenow', Math.round(f * 100)); }
    n.addEventListener('pointerdown', function (e) { if (e.button) return; e.preventDefault(); n.focus({ preventScroll: true }); held = at(e); try { n.setPointerCapture(e.pointerId); } catch (x) {} n.classList.add('held'); show(held); if (move) move(held); });
    n.addEventListener('pointermove', function (e) { if (held != null) { held = at(e); show(held); if (move) move(held); } });
    function drop(ok) { if (held == null) return; var f = held; held = null; n.classList.remove('held'); if (move) move(null); if (ok) set(f); }
    n.addEventListener('pointerup', function () { drop(true); });
    n.addEventListener('pointercancel', function () { drop(false); });
    n.addEventListener('keydown', function (e) {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault(); e.stopPropagation();
      set(clamp(get() + (e.key === 'ArrowRight' ? 0.03 : -0.03), 0, 1));
    });
    n.update = function () { if (held == null) show(get()); };
    return n;
  }
  /** Volume: a speaker that mutes and a line to drag; the wheel works anywhere on it. */
  function volBar() {
    var was = 60, b = btn('vol', 'Volume', function () { var v = volume(); if (v > 0) { was = v; setVolume(0); } else setVolume(was); }, 'dim', 18);
    var line = slider('Volume', 'thin', function () { return volume() / 100; }, function (f) { setVolume(f * 100); }, function (f) { if (f != null) setVolume(f * 100); }), n = el('span', 'n');
    var box = el('div', 'volume', [b, line, n]);
    wheelVolume(box);
    box.update = function () { var v = volume(); line.update(); put(n, String(v)); b.icon.setIcon(v ? 'vol' : 'mute'); };
    return box;
  }
  /** The buttons every look has: video, lyrics and queue. */
  function filmBtn(cls) { var b = btn('film', 'Show the video', toggleFilm, 'dim ' + (cls || ''), 19); b.update = function () { b.classList.toggle('on', film.on); }; return b; }
  function songSlider(cls) { return slider('Position', cls, function () { var d = dur(); return d ? clamp(pos() / d, 0, 1) : 0; }, function (f) { seek(f * dur()); }, scrubTo); }
  function scrubTo(f) { scrub = f == null ? null : f * dur(); if (view) view.tick(); }
  function wheelVolume(n) { n.addEventListener('wheel', function (e) { if (e.ctrlKey) return; e.preventDefault(); setVolume(volume() + (e.deltaY < 0 ? 5 : -5)); if (!n.classList.contains('volume')) note(L('Volume {1}', volume() + '%')); e.stopPropagation(); }, { passive: false }); }

  function songRow(x, run, extra) {
    var pic = el('span', 'pic');
    if (x.art) pic.style.backgroundImage = 'url("' + x.art.replace(/["\\\n]/g, '') + '")';
    return el('button', 'row' + (x.sel ? ' sel' : ''), [pic, el('span', 'two', [el('b', '', null, { text: x.title }), el('small', '', null, { text: x.by })]), extra ? el('em', '', null, { text: extra }) : null], { type: 'button', on: { click: run } });
  }

  /** The scrolling words: tap a line to go there. */
  function lyricsBox(cls) {
    var box = el('div', 'ly ' + (cls || '')), nodes = [], now = -2, touched = 0;
    box.addEventListener('wheel', function () { touched = Date.now(); }, { passive: true });
    box.addEventListener('pointerdown', function () { touched = Date.now(); });
    function build() {
      box.textContent = ''; nodes = []; now = -2;
      if (lyr.state === 'loading') { box.append(el('p', 'mute', null, { text: L('Looking for the words…') })); return; }
      if (lyr.state !== 'ok' || lyr.id !== tk.id) { box.append(el('p', 'mute', null, { text: L('YouTube Music has no lyrics for this one') })); return; }
      box.classList.toggle('timed', lyr.timed);
      lyr.lines.forEach(function (x, i) {
        var sub = tr.on && tr.lines && tr.lines[i] ? el('small', '', null, { text: tr.lines[i] }) : null;
        var p = el('p', '', [document.createTextNode(x.s || '\u266A'), sub]);
        if (lyr.timed) p.addEventListener('click', function () { seek(x.t - offset); });
        nodes.push(p); box.append(p);
      });
    }
    box.build = function () { build(); box.update(); };
    box.update = function () {
      if (!lyr.timed || !nodes.length) return;
      var at = lineAt(pos());
      if (at === now) return;
      if (nodes[now]) nodes[now].classList.remove('now');
      now = at;
      var n = nodes[at];
      if (!n) return;
      n.classList.add('now');
      if (Date.now() - touched > 4000) box.scrollTo({ top: n.offsetTop - box.clientHeight * 0.38, behavior: motion === 'full' ? 'smooth' : 'auto' });
    };
    return box;
  }

  /** Lyrics, the queue (drag to sort, × to drop) and similar songs: in the shell beside the player, in the others a drawer. */
  function sidePanel() {
    var ly = lyricsBox(), list = el('div', 'list'), sims = el('div', 'list'), tabs = {}, pages = { lyrics: ly, queue: list, related: sims }, qKey = '', drag = null;
    function pick(k) {
      tab = k;
      for (var x in tabs) { tabs[x].setAttribute('aria-selected', x === k); pages[x].hidden = x !== k; }
      if (k === 'queue') fillQueue(); else if (k === 'related') loadRelated(); else ly.build();
    }
    function tabBtn(k, label) { return tabs[k] = el('button', 'tab', null, { role: 'tab', type: 'button', text: L(label), on: { click: function () { pick(k); } } }); }
    function fillQueue(soft) {
      if (drag) return;
      var q = queue(), key = q.map(function (x) { return x.id + (x.sel ? '*' : ''); }).join(), can = !!qState();
      if (soft && key === qKey) return;
      var first = !qKey || !soft, top = list.scrollTop;
      qKey = key; list.textContent = '';
      q.forEach(function (x, i) {
        var row = songRow(x, function () { playItem(x); }, x.len), box = el('div', 'qrow', [row]);
        if (can) {
          var grip = el('button', 'b grip', icon('grip', 16), { type: 'button', 'aria-label': L('Drag to sort (or the up and down arrows)'), title: L('Drag to sort (or the up and down arrows)') });
          sortable(grip, box, i, q.length);
          box.prepend(grip);
          if (!x.sel) box.append(btn('close', 'Take out of the queue', function () { dropItem(i); }, 'drop', 14));
        }
        list.append(box);
      });
      var s = list.querySelector('.sel');
      if (first && s) list.scrollTop = s.parentNode.offsetTop - 8; else list.scrollTop = top;
    }
    function sortable(grip, box, from, n) {
      grip.addEventListener('keydown', function (e) {
        var d = e.key === 'ArrowUp' ? -1 : e.key === 'ArrowDown' ? 1 : 0;
        if (!d) return;
        e.preventDefault(); e.stopPropagation();
        if (from + d >= 0 && from + d < n) moveItem(from, from + d);
      });
      grip.addEventListener('pointerdown', function (e) {
        if (e.button) return;
        e.preventDefault();
        try { grip.setPointerCapture(e.pointerId); } catch (x) {}
        var h = box.offsetHeight + 2;
        drag = { y: e.clientY, top: list.scrollTop, to: from, h: h, last: e.clientY };
        box.classList.add('lift');
        drag.timer = setInterval(function () { // near the edge the list scrolls along
          var r = list.getBoundingClientRect(), v = drag.last < r.top + 40 ? -10 : drag.last > r.bottom - 40 ? 10 : 0;
          if (v) { list.scrollTop += v; place(); }
        }, 16);
      });
      function place() {
        var dy = drag.last - drag.y + list.scrollTop - drag.top;
        drag.to = clamp(Math.round(from + dy / drag.h), 0, n - 1);
        box.style.transform = 'translateY(' + dy + 'px)';
        for (var i = 0; i < list.children.length; i++) {
          var c = list.children[i];
          if (c !== box) c.style.transform = i > from && i <= drag.to ? 'translateY(' + -drag.h + 'px)' : i < from && i >= drag.to ? 'translateY(' + drag.h + 'px)' : '';
        }
      }
      grip.addEventListener('pointermove', function (e) { if (drag) { drag.last = e.clientY; place(); } });
      function drop(ok) {
        if (!drag) return;
        var to = drag.to; clearInterval(drag.timer); drag = null; box.classList.remove('lift');
        if (ok && to !== from) { list.insertBefore(box, list.children[to > from ? to + 1 : to] || null); qKey = '-'; moveItem(from, to); }
        for (var i = 0; i < list.children.length; i++) list.children[i].style.transform = '';
      }
      grip.addEventListener('pointerup', function () { drop(true); });
      grip.addEventListener('pointercancel', function () { drop(false); });
    }
    var node = el('div', 'right', [el('div', 'tabs', [tabBtn('lyrics', 'Lyrics'), tabBtn('queue', 'Up next'), tabBtn('related', 'Related')], { role: 'tablist' }), ly, list, sims]);
    return {
      node: node, pick: pick,
      track: function () { pick(tab); },
      lyrics: function () { if (tab === 'lyrics') ly.build(); },
      related: function () {
        if (tab !== 'related') return;
        sims.textContent = '';
        if (rel.items && !rel.items.length || !rel.browse && lyr.state !== 'loading') sims.append(el('p', 'mute', null, { text: L('Nothing similar found') }));
        (rel.items || []).forEach(function (x) { sims.append(songRow(x, function () { playId(x.id); })); });
      },
      tick: function () { ly.update(); if (tab === 'queue') fillQueue(true); }
    };
  }
  /** The same panel for the looks without room for it: slides up over them. */
  function drawer() {
    var side = sidePanel(), node = el('div', 'drawer glass', [side.node, btn('close', 'Close', function () { d.open(false); }, 'shut', 16)]), d;
    node.hidden = true;
    node.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); d.open(false); } });
    return d = {
      node: node, btn: btn('list', 'Lyrics and queue', function () { d.open(node.hidden); }, 'dim', 19),
      open: function (on) { node.hidden = !on; d.btn.classList.toggle('on', on); if (on) { if (tab === 'lyrics') tab = 'queue'; side.track(); } },
      track: function () { if (!node.hidden) side.track(); }, lyrics: function () { if (!node.hidden) side.lyrics(); },
      related: function () { if (!node.hidden) side.related(); }, tick: function () { if (!node.hidden) side.tick(); }
    };
  }
  /** Shuffle, repeat, like and video, kept in step with the site. */
  function extras(like0) {
    var rep = btn('repeat', 'Repeat', repeat, 'dim', 19), sh = btn('shuffle', 'Shuffle', shuffle, 'dim', 19), heart = like0 ? btn('heart', 'Like', like, 'dim', 18) : null, fb = filmBtn();
    return { repeat: rep, shuffle: sh, heart: heart, film: fb, tick: function () {
      rep.classList.toggle('on', repeatMode() !== 'NONE'); rep.classList.toggle('one', repeatMode() === 'ONE');
      if (heart) heart.classList.toggle('on', liked());
      fb.update();
    } };
  }

  // ───────────── A · the shell ─────────────

  function lookShell() {
    var input = el('input', '', null, { placeholder: L('Song, album, artist'), 'aria-label': L('Search'), type: 'text', spellcheck: 'false', autocomplete: 'off', on: { input: function () { ask(); }, focus: function () { ask(); }, blur: function () { setTimeout(function () { hints.hidden = true; }, 150); },
      keydown: function (e) {
        if (e.key !== 'Escape') e.stopPropagation(); else if (!hints.hidden) { e.stopPropagation(); hints.hidden = true; return; }
        var d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        if (d && !hints.hidden) { e.preventDefault(); var c = hints.children, at = Array.prototype.indexOf.call(c, hints.querySelector('.hot')); if (c[at]) c[at].classList.remove('hot'); at = (at + d + c.length + (at < 0 && d < 0 ? 1 : 0)) % c.length; c[at].classList.add('hot'); input.value = c[at].textContent; }
        if (e.key === 'Enter') search(input.value);
      } } });
    var hints = el('div', 'hints glass'), askTimer = 0, askSeq = 0;
    hints.hidden = true;
    function search(q) { q = q.trim(); if (!q) return; hints.hidden = true; askSeq++; input.blur(); go({ searchEndpoint: { query: q } }, '/search?q=' + encodeURIComponent(q)); }
    function ask() {
      clearTimeout(askTimer);
      var q = input.value.trim(), n = ++askSeq;
      if (!q) { hints.hidden = true; return; }
      askTimer = setTimeout(function () {
        api('music/get_search_suggestions', { input: q }).then(function (r) {
          if (n !== askSeq || root.activeElement !== input) return;
          hints.textContent = '';
          all(r, 'searchSuggestionRenderer', []).slice(0, 7).forEach(function (x) {
            var t = runs(x.suggestion);
            if (t) hints.append(el('button', '', [icon('search', 14), el('span', '', null, { text: t })], { type: 'button', on: { pointerdown: function (e) { e.preventDefault(); search(t); } } }));
          });
          hints.hidden = !hints.children.length;
        }).catch(function () {});
      }, 140);
    }
    var cover = el('div', 'cover big'), title = el('div', 't'), sub = el('div', 's'), heart = btn('heart', 'Like', like, 'heart'), ex = extras();
    var line = songSlider(), a = el('span'), b = el('span'), play = btn('play', 'Play or pause', toggle, 'play', 28), vol = volBar(), side = sidePanel();
    wheelVolume(cover);
    var node = el('div', 'shell', [
      el('div', 'top', [el('div', 'find', [el('label', '', [icon('search', 16), input]), hints]), btn('library', 'Library', function () { go({ browseEndpoint: { browseId: 'FEmusic_library_landing' } }, '/library'); }, 'round', 17)]),
      el('div', 'left', [cover, el('div', 'name', [el('div', 'two', [title, sub]), ex.film, heart]), line, el('div', 'times', [a, b]),
        el('div', 'keys', [ex.shuffle, btn('prev', 'Previous', prev, '', 26), play, btn('next', 'Next', next, '', 26), ex.repeat]), vol]),
      side.node
    ]);
    return {
      node: node,
      track: function () { put(title, tk.title || L('Loading…')); put(sub, tk.artist + (tk.album && tk.album !== tk.title ? ' \u00B7 ' + tk.album : '')); side.track(); },
      lyrics: side.lyrics, related: side.related,
      tick: function () {
        line.update(); put(a, time(shown())); put(b, time(dur())); vol.update(); ex.tick();
        play.icon.setIcon(playing() ? 'pause' : 'play');
        heart.classList.toggle('on', liked());
        side.tick();
      }
    };
  }

  // ───────────── C · the scope ─────────────

  function lookScope() {
    var R = 152, LEN = 2 * Math.PI * R, ticks = [];
    for (var i = 0; i < 72; i++) {
      var an0 = i * 5 * Math.PI / 180, big = i % 6 === 0, r1 = big ? 164 : 172, r2 = 178, cs = Math.sin(an0), sn = -Math.cos(an0);
      ticks.push('M' + (180 + r1 * cs).toFixed(1) + ' ' + (180 + r1 * sn).toFixed(1) + 'L' + (180 + r2 * cs).toFixed(1) + ' ' + (180 + r2 * sn).toFixed(1));
    }
    var arc = sv('circle', { cx: 180, cy: 180, r: R, class: 'arc', transform: 'rotate(-90 180 180)', 'stroke-dasharray': '0 ' + LEN }), dot = sv('circle', { r: 8, class: 'dot', cx: 180, cy: 28 });
    var hit = sv('circle', { cx: 180, cy: 180, r: R, class: 'hit' });
    var ring = sv('svg', { viewBox: '0 0 360 360', class: 'ring' }, [sv('path', { d: ticks.join(''), class: 'ticks' }), sv('circle', { cx: 180, cy: 180, r: R, class: 'rail' }), arc, dot, hit]);
    var held = null;
    function at(e) { var r = ring.getBoundingClientRect(), x = e.clientX - r.left - r.width / 2, y = e.clientY - r.top - r.height / 2; return ((Math.atan2(x, -y) / (2 * Math.PI)) + 1) % 1; }
    function show(f) { arc.setAttribute('stroke-dasharray', f * LEN + ' ' + LEN); dot.setAttribute('cx', 180 + R * Math.sin(f * 2 * Math.PI)); dot.setAttribute('cy', 180 - R * Math.cos(f * 2 * Math.PI)); }
    [hit, dot].forEach(function (n) {
      n.addEventListener('pointerdown', function (e) { if (e.button) return; e.preventDefault(); held = at(e); show(held); scrubTo(held); try { hit.setPointerCapture(e.pointerId); } catch (x) {} });
    });
    hit.addEventListener('pointermove', function (e) {
      if (held == null) return;
      var f = at(e);
      if (Math.abs(f - held) > 0.5) f = held > 0.5 ? 1 : 0; // dragging past 12 o'clock stops there instead of jumping to the other end
      held = f; show(held); scrubTo(held);
    });
    function drop(ok) { if (held == null) return; var f = held; held = null; scrubTo(null); if (ok) seek(f * dur()); }
    hit.addEventListener('pointerup', function () { drop(true); });
    hit.addEventListener('pointercancel', function () { drop(false); });

    var target = el('span'), dist = el('span'), live = el('span', 'live'), title = el('div', 't'), sub = el('div', 's'), l1 = el('div', 'l1'), l2 = el('div', 'l2');
    var play = btn('play', 'Play or pause', toggle, 'play', 24), heart = btn('heart', 'Like', like, 'heart');
    var vol = slider('Volume', 'dial', function () { return volume() / 100; }, function (f) { setVolume(f * 100); }, function (f) { if (f != null) setVolume(f * 100); }), volN = el('span', 'n');
    var ex = extras(), dr = drawer(), zoomB = btn('vol', 'Volume', function () { setVolume(volume() ? 0 : 60); }, 'dim', 18);
    var radar = el('div', 'radar', el('i')), list = el('div', 'aims'), qKey = '';
    var scope = el('div', 'scope', [ring, el('div', 'cover big'), el('i', 'arm n'), el('i', 'arm s'), el('i', 'arm w'), el('i', 'arm e'), el('i', 'mid'),
      el('div', 'at top', heart), el('div', 'at lft', btn('prev', 'Previous', prev)), el('div', 'at rgt', btn('next', 'Next', next)), el('div', 'at bot', play)]);
    var node = el('div', 'sc', [el('div', 'hud', [target, dist, live]), scope, el('div', 'mid-text', [title, sub, l1, l2]),
      el('div', 'more', [ex.shuffle, ex.repeat, ex.film, dr.btn]),
      el('div', 'zoom', [zoomB, vol, volN]),
      el('div', 'panel glass', [radar, el('div', 'two', [el('div', 'cap', null, { text: L('Next targets') }), list])]), dr.node]);
    wheelVolume(node);
    function fillQueue() {
      var q = queue(), up = upNext(q, 3), n = q.findIndex(function (x) { return x.sel; }) + 1;
      put(target, L('TARGET {1}', (n < 10 ? '0' : '') + n + ' / ' + q.length));
      var left = Math.max(0, dur() - shown()), key = up.map(function (x) { return x.id; }).join();
      if (key !== qKey) {
        qKey = key; list.textContent = '';
        radar.querySelectorAll('b').forEach(function (x) { x.remove(); });
        up.forEach(function (x, i) {
          list.append(el('button', 'aim', [el('span', '', null, { text: x.title }), el('em')], { type: 'button', title: x.title + ' \u00B7 ' + x.by, on: { click: function () { playItem(x); } } }));
          var a = (x.title.length * 47 + i * 130) % 360 * Math.PI / 180, r = 16 + i * 10, d = el('b'); // further out = later
          d.style.left = 48 + r * Math.cos(a) - 3 + 'px'; d.style.top = 48 + r * Math.sin(a) - 3 + 'px';
          radar.append(d);
        });
      }
      up.forEach(function (x, i) { var e = list.children[i]; if (e) put(e.lastChild, '+' + time(left)); left += secs(x.len); });
    }
    return {
      node: node, track: function () { put(title, tk.title || L('Loading…')); put(sub, tk.artist); dr.track(); },
      lyrics: dr.lyrics, related: dr.related,
      tick: function () {
        var d = dur(); ex.tick(); dr.tick();
        if (held == null) show(d ? clamp(pos() / d, 0, 1) : 0);
        put(dist, L('DIST {1}', time(d - shown()))); put(live, playing() ? '\u25CF ' + L('LIVE') : '\u25CB ' + L('HOLD'));
        var at = lineAt(pos());
        put(l1, at >= 0 ? lyr.lines[at].s || '\u266A' : ''); put(l2, lyr.timed && lyr.lines[at + 1] ? lyr.lines[at + 1].s : '');
        play.icon.setIcon(playing() ? 'pause' : 'play'); heart.classList.toggle('on', liked());
        vol.update(); put(volN, String(volume()));
        fillQueue();
      }
    };
  }

  // ───────────── D · the cinema ─────────────

  function lookCinema() {
    var title = el('div', 't'), sub = el('div', 's'), words = el('div', 'words'), a = el('span'), b = el('span'), now = -2, fill = null, free = lyricsBox('big');
    var play = btn('play', 'Play or pause', toggle, 'play', 24), heart = btn('heart', 'Like', like, 'heart ring', 16);
    var again = btn('again', 'Repeat this line', function () {
      var at = lineAt(pos());
      loop = loop || at < 0 ? null : { from: lyr.lines[at].t - offset, to: lineEnd(at) - offset };
      tick();
    }, 'ring', 16);
    var trb = el('button', 'chip', null, { type: 'button', text: L('TRANSLATE'), on: { click: function () { tr.on = !tr.on; trb.setAttribute('aria-pressed', tr.on); translate(); build(); } } });
    // words early or late: a button that says so, and two plain ones behind it
    var off = el('span', 'n'), sync = el('div', 'sync glass', [el('button', '', null, { type: 'button', text: L('Words later'), on: { click: function () { shift(-0.3); } } }), off, el('button', '', null, { type: 'button', text: L('Words sooner'), on: { click: function () { shift(0.3); } } })]);
    var syncB = el('button', 'chip', null, { type: 'button', text: L('Words out of step?'), 'aria-expanded': 'false', on: { click: function () { sync.hidden = !sync.hidden; syncB.setAttribute('aria-expanded', !sync.hidden); } } });
    sync.hidden = true;
    sync.addEventListener('wheel', function (e) { e.preventDefault(); shift(e.deltaY < 0 ? 0.1 : -0.1); }, { passive: false });
    function shift(d) { offset = Math.round(clamp(offset + d, -8, 8) * 10) / 10; now = -2; tick(); sendLyrics(); }
    var bars = [], wave = songSlider('wave'), ex = extras(), dr = drawer(), vol = volBar(), pic = el('div', 'cover big');
    for (var i = 0; i < 72; i++) { var x = el('i'); bars.push(x); }
    wave.prepend(el('div', 'bars', bars));
    var node = el('div', 'cin', [el('div', 'head', [el('div', 'cover'), el('div', 'two', [title, sub]), trb, syncB]), sync, pic, words, free,
      el('div', 'foot', [wave, el('div', 'times', [a, b]), el('div', 'keys', [again, btn('prev', 'Previous', prev, 'ring'), play, btn('next', 'Next', next, 'ring'), heart]),
        el('div', 'under', [vol, ex.shuffle, ex.repeat, ex.film, dr.btn])]), dr.node]);
    function build() { now = -2; words.hidden = !(lyr.timed && lyr.id === tk.id); free.hidden = !words.hidden; if (!free.hidden) free.build(); tickLine(); }
    function tickLine() {
      if (words.hidden) return;
      var at = lineAt(pos());
      if (at !== now) {
        now = at; words.textContent = ''; fill = null;
        for (var i = at - 2; i <= at + 2; i++) {
          var x = lyr.lines[i];
          if (!x) { if (i < at) words.append(el('p', 'gone', '\u00A0')); continue; }
          var p = el('p', i === at ? 'now' : i < at ? 'past' : i > at + 1 ? 'far' : 'soon');
          if (i === at) { fill = el('span', 'fill', null, { text: x.s || '\u266A' }); p.append(fill); if (tr.on && tr.lines && tr.lines[i]) p.append(el('small', '', null, { text: tr.lines[i] })); }
          else p.textContent = x.s || '\u266A';
          p.addEventListener('click', (function (t) { return function () { seek(t - offset); }; })(x.t));
          words.append(p);
        }
        // a long line may not push its neighbours out of the frame
        words.classList.toggle('tight', words.scrollHeight > words.clientHeight + 2);
      }
      // YouTube Music times whole lines, so inside one the light moves evenly
      if (fill) { var s = lyr.lines[now].t, e = lineEnd(now); fill.style.setProperty('--f', (clamp((pos() + offset - s) / Math.max(0.3, (e - s) * 0.92), 0, 1) * 100).toFixed(1) + '%'); }
    }
    return {
      node: node, live: true,
      track: function () {
        put(title, tk.title || L('Loading…')); put(sub, tk.artist);
        var h = 7;
        for (var i = 0; i < tk.id.length; i++) h = (h * 31 + tk.id.charCodeAt(i)) >>> 0;
        bars.forEach(function (x, i) { h = (h * 1103515245 + 12345) >>> 0; x.style.height = 34 + (h >>> 16) % 60 * (0.6 + 0.4 * Math.sin(i / 72 * Math.PI)) + '%'; }); // a drawing, the same for the same song
        build(); translate(); dr.track();
      },
      lyrics: function () { translate(); build(); dr.lyrics(); }, related: dr.related,
      frame: tickLine,
      tick: function () {
        var d = dur(), n = d ? Math.round(shown() / d * 72) : 0;
        wave.update(); vol.update(); ex.tick(); dr.tick(); node.classList.toggle('filmed', film.on);
        bars.forEach(function (x, i) { x.className = i < n ? 'on' : ''; });
        put(a, time(shown())); put(b, time(d)); put(off, (offset > 0 ? '+' : offset < 0 ? '\u2212' : '') + Math.abs(offset).toFixed(1) + ' ' + L('s'));
        play.icon.setIcon(playing() ? 'pause' : 'play'); heart.classList.toggle('on', liked()); again.classList.toggle('on', !!loop);
        trb.setAttribute('aria-pressed', tr.on);
        syncB.hidden = words.hidden; if (words.hidden) { sync.hidden = true; free.update(); } else tickLine();
      }
    };
  }

  // ───────────── E · the cassette deck ('radio' in the settings) ─────────────

  var CHANNELS = [['MIX', 'RDTMAK5uy_kset8DisdE7LSD4TNjEVvrKRTmG7a56sY'], ['LIKED', 'LM'], ['NEW', ''], ['CHILL', 'RDCLAK5uy_mPolD_J22gS1SKxufARWcTZd1UrAH_0ZI'], ['BATTLE', 'RDCLAK5uy_mkE6r615BalCSEv66e0vFgWKbTe8nbq00'], ['RADIO', '']];
  function lookRadio() {
    var ch = 5;
    try { ch = clamp(parseInt(localStorage.getItem('sidearm.channel'), 10) || 0, 0, 5); if (localStorage.getItem('sidearm.channel') == null) ch = 5; } catch (e) {}
    var title = el('span', 'hand'), by = el('span', 'by'), word = el('div', 'word'), clock = el('div', 'clock'), ex = extras(true), dr = drawer(), vol = volBar(), line = songSlider('wind');
    var rl = sv('circle', { cx: 70, cy: 46, r: 40, class: 'tape' }), rr = sv('circle', { cx: 230, cy: 46, r: 20, class: 'tape' });
    function reel(x) {
      var teeth = [];
      for (var i = 0; i < 6; i++) { var a = i * Math.PI / 3; teeth.push('M' + (x + 9 * Math.cos(a)).toFixed(1) + ' ' + (46 + 9 * Math.sin(a)).toFixed(1) + 'L' + (x + 17 * Math.cos(a)).toFixed(1) + ' ' + (46 + 17 * Math.sin(a)).toFixed(1)); }
      return sv('g', { class: 'reel' }, [sv('circle', { cx: x, cy: 46, r: 20, class: 'hub' }), sv('path', { d: teeth.join(''), class: 'teeth' }), sv('circle', { cx: x, cy: 46, r: 6, class: 'hole' })]);
    }
    var cassette = el('div', 'tape-box', [
      el('div', 'label cover big', [el('div', 'strip', [title, by, el('b', '', null, { text: 'A' })]),
        el('div', 'win', sv('svg', { viewBox: '0 0 300 92' }, [sv('path', { d: 'M70 84L120 88L180 88L230 84', class: 'band' }), rl, rr, reel(70), reel(230), sv('rect', { x: 122, y: 30, width: 56, height: 32, rx: 3, class: 'gate' })]))]),
      word, clock, line, el('div', 'holes', [el('i'), el('i'), el('i'), el('i')])]);
    var rows = ['L', 'R'].map(function (n) {
      var cells = [], row = el('div', 'vu', el('span', '', null, { text: n }));
      for (var i = 0; i < 22; i++) { var c = el('i', i > 11 ? 'hot' : ''); cells.push(c); row.append(c); }
      row.cells = cells; row.last = -1;
      return row;
    });
    var knob = el('div', 'knob', el('i'), { role: 'slider', tabindex: '0', 'aria-label': L('Channel'), 'aria-valuemin': 1, 'aria-valuemax': 6 }), name = el('span', 'cname'), chips = el('div', 'chs'), wait = 0;
    CHANNELS.forEach(function (c, i) { chips.append(el('button', '', null, { type: 'button', text: (i + 1) + '\u00B7' + L(c[0]), on: { click: function () { turn(i, true); } } })); });
    function showCh() {
      knob.style.transform = 'rotate(' + (-125 + ch * 50) + 'deg)'; knob.setAttribute('aria-valuenow', ch + 1);
      put(name, '0' + (ch + 1) + ' \u00B7 ' + L(CHANNELS[ch][0]));
      for (var i = 0; i < 6; i++) chips.children[i].setAttribute('aria-pressed', i === ch);
    }
    function turn(to, now) {
      var old = ch; ch = clamp(to, 0, 5); showCh(); if (ch !== old) snd('deckKnob');
      clearTimeout(wait);
      wait = setTimeout(tune, now ? 0 : 900); // the knob settles first
    }
    function tune() {
      try { localStorage.setItem('sidearm.channel', ch); } catch (e) {}
      var id = CHANNELS[ch][1];
      if (ch === 1 && window.ytcfg && ytcfg.get('LOGGED_IN') === false) { note(L('Sign in to YouTube Music to play your liked songs')); return; }
      if (ch === 2) go({ browseEndpoint: { browseId: 'FEmusic_new_releases' } }, '/new_releases');
      else if (ch === 5) { if (tk.id) go({ watchEndpoint: { videoId: tk.id, playlistId: 'RDAMVM' + tk.id } }, '/watch?v=' + tk.id + '&list=RDAMVM' + tk.id); }
      else go({ watchEndpoint: { playlistId: id } }, '/watch?list=' + id);
    }
    knob.addEventListener('wheel', function (e) { e.preventDefault(); e.stopPropagation(); turn(ch + (e.deltaY < 0 ? -1 : 1)); }, { passive: false });
    knob.addEventListener('click', function () { turn((ch + 1) % 6); });
    knob.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); turn(ch + (e.key === 'ArrowRight' ? 1 : -1)); } });
    function sw(label, hint, get, run) {
      var n = el('button', 'sw', [el('span', 'slot', el('i')), el('span', 'lamp'), el('span', 'nm', null, { text: L(label) })], { type: 'button', role: 'switch', title: L(hint), on: { click: function () { snd('deckSwitch'); run(); n.update(); } } });
      n.update = function () { n.setAttribute('aria-checked', !!get()); };
      n.update();
      return n;
    }
    var flick = 0, sws = [sw('REPEAT', 'Repeat', function () { return repeatMode() !== 'NONE'; }, repeat),
      sw('SHUFFLE', 'Shuffle', function () { return Date.now() < flick; }, function () { flick = Date.now() + 700; shuffle(); setTimeout(function () { sws[1].update(); }, 750); }), // one push, and it springs back
      sw('TAPE NOISE', 'The quiet hiss of an old tape under the music', function () { return hiss.on; }, function () { setHiss(!hiss.on); })];
    /** A deck's key: it clacks down and up, and prev / next held down wind the tape. */
    function key(name, label, run, cls, wind) {
      var b = btn(name, label, function () { if (!b.wound) run(); }, 'key ' + (cls || '')), t = 0, go1 = 0;
      function stop(ok) { clearTimeout(t); clearInterval(go1); if (go1) { go1 = 0; var to = scrub; scrub = null; node.classList.remove('winding', 'back'); if (ok && to != null) seek(to); tick(); } }
      b.addEventListener('pointerdown', function (e) {
        if (e.button) return;
        snd('deckKey'); b.wound = false;
        if (!wind || !dur()) return;
        try { b.setPointerCapture(e.pointerId); } catch (x) {}
        t = setTimeout(function () {
          b.wound = true; scrub = pos(); var v = 1; node.classList.add('winding'); node.classList.toggle('back', wind < 0);
          go1 = setInterval(function () { v = Math.min(5, v + 0.08); scrub = clamp(scrub + wind * v, 0, dur() - 1); if (view) view.tick(); }, 60);
        }, 380);
      });
      b.addEventListener('pointerup', function () { snd('deckUp'); stop(true); });
      b.addEventListener('pointercancel', function () { stop(false); });
      return b;
    }
    var play = key('play', 'Play or pause', toggle, 'wide'), card = el('div', 'lines'), more = el('button', '', null, { type: 'button', on: { click: function () { dr.open(true); } } }), qKey = '';
    var node = el('div', 'rad', [cassette, el('div', 'vus', rows),
      el('div', 'chan', [knob, el('div', 'two', [el('div', 'ch', [el('span', 'cap', null, { text: L('CHANNEL') }), name]), chips])]),
      el('div', 'deck', [el('div', 'sws', sws), el('div', 'piano', [key('prev', 'Previous; hold to rewind', prev, '', -1), play, key('next', 'Next; hold to wind on', next, '', 1), key('eject', 'Eject: back to YouTube Music', function () { togglePage(false); })])]),
      el('div', 'jcard', [el('div', 'jh', [el('span', '', null, { text: L('SIDE B · UP NEXT') }), more]), card]), dr.node]);
    node.querySelector('.vus').after(el('div', 'under', [vol, ex.heart, ex.film, dr.btn]));
    wheelVolume(cassette);
    showCh();
    return {
      node: node, live: true, loud: true,
      track: function () { put(title, tk.title); put(by, '\u2014 ' + tk.artist); dr.track(); },
      lyrics: dr.lyrics, related: dr.related,
      frame: function () {
        var l = levels();
        rows.forEach(function (r, k) { var n = Math.round(l[k] * 22); if (n === r.last) return; r.last = n; r.cells.forEach(function (c, i) { c.classList.toggle('on', i < n); }); });
      },
      tick: function () {
        var d = dur(), f = d ? clamp(shown() / d, 0, 1) : 0, at = lineAt(shown());
        line.update(); vol.update(); ex.tick(); dr.tick();
        rl.setAttribute('r', (40 - 18 * f).toFixed(1)); rr.setAttribute('r', (22 + 18 * f).toFixed(1));
        node.classList.toggle('turning', playing());
        play.classList.toggle('down', playing()); play.icon.setIcon(playing() ? 'pause' : 'play');
        put(clock, time(shown()) + ' / ' + time(d)); put(word, at >= 0 ? lyr.lines[at].s || '\u266A' : '');
        sws[0].update(); hissLevel();
        var q = queue(), up = upNext(q, 3), key = up.map(function (x) { return x.id; }).join();
        if (key !== qKey) {
          qKey = key; card.textContent = '';
          up.forEach(function (x, i) { card.append(el('button', '', [document.createTextNode(i + 1 + '. ' + x.title + ' '), el('span', '', null, { text: '\u2014 ' + x.by })], { type: 'button', on: { click: function () { playItem(x); } } })); });
          put(more, L('{1} more', Math.max(0, upNext(q, 999).length - 3)));
        }
      }
    };
  }

  // ───────────── the dock under search and library ─────────────

  function makeDock() {
    var pic = el('button', 'cover', null, { type: 'button', 'aria-label': L('Open the player'), title: L('Open the player'), on: { click: function () { togglePage(true); } } });
    var title = el('b'), sub = el('small'), line = songSlider('prog'), vol = volBar(), play = btn('play', 'Play or pause', toggle, 'play', 22);
    function nav(name, label, id, url) { return el('button', 'nv', [icon(name, 17), el('span', '', null, { text: L(label) })], { type: 'button', on: { click: function () { go({ browseEndpoint: { browseId: id } }, url); } } }); }
    var song = el('div', 'song', [pic, el('button', 'two', [title, sub], { type: 'button', on: { click: function () { togglePage(true); } } }), btn('prev', 'Previous', prev, '', 22), play, btn('next', 'Next', next, '', 22), vol]);
    var node = el('div', 'dock glass', [line, song,
      el('div', 'nav', [nav('home', 'Home', 'FEmusic_home', '/'), nav('explore', 'Explore', 'FEmusic_explore', '/explore'), nav('library', 'Library', 'FEmusic_library_landing', '/library'), btn('mini', 'Mini-player over the game', mini, 'nv', 17), btn('looks', 'Looks', openMenu, 'nv', 17)])]);
    wheelVolume(song);
    return { node: node, tick: function () {
      song.hidden = !tk.id;
      put(title, tk.title || L('Loading…')); put(sub, tk.artist + ' \u00B7 ' + time(shown()) + ' / ' + time(dur()));
      line.hidden = !tk.id; line.update(); vol.update();
      play.icon.setIcon(playing() ? 'pause' : 'play');
    } };
  }

  // ───────────── the frame around the looks ─────────────

  function mini() { post({ t: 'mini', on: !miniOn }); }
  var noteTimer = 0;
  function note(text) {
    if (!root) return;
    var n = root.querySelector('.note');
    if (!n) { n = el('div', 'note', null, { role: 'status' }); root.append(n); }
    n.textContent = text; n.hidden = false;
    clearTimeout(noteTimer);
    noteTimer = setTimeout(function () { n.hidden = true; }, 1800);
  }
  function openMenu() {
    if (menu) { menu.remove(); menu = null; return; }
    menu = el('div', 'menu glass', [['shell', 'Shell'], ['scope', 'Scope'], ['cinema', 'Cinema'], ['radio', 'Cassette deck'], ['off', 'Plain YouTube Music']].map(function (x) {
      return el('button', '', null, { type: 'button', role: 'menuitemradio', 'aria-checked': look === x[0], text: L(x[1]), on: { click: function () { menu.remove(); menu = null; if (x[0] !== look) post({ t: 'ytm-look', v: x[0] }); setLook(x[0]); if (x[0] !== 'off') togglePage(true); } } });
    }), { role: 'menu' });
    root.append(menu);
  }
  function setLook(v) {
    if (LOOKS.indexOf(v) < 0 || v === look) return;
    look = v;
    if (view) { view.node.remove(); view = null; }
    shownAs = '';
    arrange();
  }

  function build() {
    if (host && host.isConnected) return;
    loadFonts();
    try { [['SidearmLabel', 'NV_Jost-Regular.ttf', '400', 'normal'], ['SidearmText', 'NV_Bitter-Italic.ttf', '400', 'italic']].forEach(function (f) { if (CFG.fontBase) document.fonts.add(new FontFace(f[0], 'url(' + CFG.fontBase + f[1] + ')', { weight: f[2], style: f[3] })); }); } catch (e) {}
    host = document.createElement('sidearm-music');
    host.style.cssText = 'all:initial;position:fixed;inset:0;z-index:2147483000;pointer-events:none;display:block;contain:layout style;';
    root = host.attachShadow({ mode: 'closed' });
    root.append(el('style', '', null, { text: CSS }));
    stage = el('div', 'stage');
    stage.hidden = true;
    root.append(stage);
    root.addEventListener('pointerdown', function (e) { if (menu && !menu.contains(e.target) && !(e.target.closest && e.target.closest('[title="' + L('Looks') + '"],.backb'))) { menu.remove(); menu = null; } });
    dock = makeDock();
    dock.node.hidden = true;
    root.append(dock.node);
    document.documentElement.append(host);
    var st = document.createElement('style');
    st.textContent = PAGE_CSS;
    (document.head || document.documentElement).append(st);
    backB = el('button', 'backb glass', [icon('looks', 16), el('span', '', null, { text: L('Sidearm looks') })], { type: 'button', title: L('Sidearm looks'), on: { click: openMenu } });
    backB.hidden = true;
    root.append(backB);
    paint();
  }

  /** Decides what's on screen: a look over the player page, the dock over the others, or nothing. */
  var leaving = 0;
  function arrange() {
    if (dead) return;
    var want = look === 'off' ? '' : openPage() && tk.id ? 'player' : 'pages';
    build();
    document.documentElement.classList.toggle('sidearm-music', !!want);
    document.documentElement.classList.toggle('sidearm-music-player', want === 'player');
    if (!host) { shownAs = ''; return; }
    host.classList.toggle('still', motion !== 'full');
    if (backB) backB.hidden = look !== 'off';
    var was = shownAs;
    shownAs = want;
    // the site's own page waits behind, clear: ours comes up over it by itself, and goes the same way
    clearTimeout(leaving);
    if (want === 'player') { stage.hidden = false; stage.classList.remove('going'); }
    else if (was === 'player' && motion === 'full' && want === 'pages') { stage.classList.add('going'); leaving = setTimeout(function () { stage.hidden = true; stage.classList.remove('going'); }, 220); }
    else stage.hidden = true;
    dock.node.hidden = want !== 'pages';
    if (want === 'player') {
      if (!view) {
        view = { shell: lookShell, scope: lookScope, cinema: lookCinema, radio: lookRadio }[look]();
        stage.textContent = '';
        stage.append(el('div', 'back'), view.node, el('div', 'tools', [btn('looks', 'Looks', openMenu, '', 16), btn('mini', 'Mini-player over the game', mini, '', 16), btn('down', 'Back to the pages', function () { togglePage(false); }, '', 16)]));
        stage.append(adChip = el('div', 'adchip', null, { text: L('An ad is on, the music comes right after') }));
        adChip.hidden = true;
        view.track(); view.lyrics();
      }
      if (was !== want) loadLyrics();
      hearing(!!view.loud);
      frame();
    } else if (!(miniOn && levelsOn)) hearing(false);
    if (menu && was !== want) { menu.remove(); menu = null; }
    tick();
  }

  // the parts that move between ticks (the word being sung, the meter): only while they're on screen and playing
  function frame() {
    cancelAnimationFrame(raf);
    if (shownAs !== 'player' || !view || !view.live || document.hidden || motion === 'off') return;
    try { view.frame(); } catch (e) { fail(e); return; }
    if (playing() || view.loud && lv[0] > 0.02) raf = requestAnimationFrame(frame);
  }

  function tick() {
    if (dead || !started) return;
    try {
      if (!player || !player.isConnected) player = document.getElementById('movie_player');
      if (!bar || !bar.isConnected) bar = document.querySelector('ytmusic-player-bar');
      if (loop && playing() && pos() >= loop.to) { var l = loop; try { video().currentTime = l.from; } catch (e) {} loop = l; }
      if (readTrack()) {
        pickColors(tk.art); paint();
        if (shownAs === 'player' && view) view.track();
        else if (openPage()) { arrange(); return; }
        loadLyrics();
      }
      sendState();
      if (document.hidden) return;
      if (adChip) adChip.hidden = !(ad() && playing());
      filmTick();
      if (shownAs === 'player' && view) view.tick();
      else if (shownAs === 'pages') dock.tick();
    } catch (e) { fail(e); }
  }
  /** The site changed under us: after a few errors the look steps aside and YouTube Music shows as it is. */
  function fail(e) {
    if (++errors < 6 || dead) return;
    dead = true;
    clearInterval(tickTimer); cancelAnimationFrame(raf);
    if (host) host.remove();
    document.documentElement.classList.remove('sidearm-music', 'sidearm-music-player');
    post({ t: 'ytm-log', text: 'the look stepped aside: ' + clip(e && e.message, 160) });
  }
  /** Like, repeat and the next song, for the mini-player. */
  function sendState() {
    if (!miniOn || ad()) return;
    var up = upNext(queue(), 1)[0], m = { t: 'ytm-state', id: tk.id, like: liked(), repeat: repeatMode(), next: up ? clip(up.title, 120) : '' }, key = JSON.stringify(m);
    if (key !== stateSent) { stateSent = key; post(m); }
    sendQueue();
  }
  /** The queue for the pill: title, artist, a small cover, and which one plays. */
  function sendQueue() {
    if (!queueOn) return;
    var q = queue().slice(0, 100).map(function (x) { return [clip(x.title, 160), clip(x.by, 120), clip(x.art, 600), !!x.sel]; }), k = JSON.stringify(q);
    if (k === queueSent) return;
    queueSent = k;
    post({ t: 'ytm-queue', items: q });
  }

  function start() {
    app = document.querySelector('ytmusic-app');
    layout = document.querySelector('ytmusic-app-layout');
    if (!app || !layout) return false;
    started = true;
    new MutationObserver(function () { arrange(); }).observe(layout, { attributes: true, attributeFilter: ['player-page-open'] });
    ['play', 'pause', 'seeked', 'loadedmetadata', 'volumechange', 'ended'].forEach(function (ev) {
      document.addEventListener(ev, function (e) { if (e.target && e.target.tagName === 'VIDEO') { if (ev === 'loadedmetadata' && view && view.loud) hearing(true); setTimeout(function () { tick(); frame(); }, 0); } }, true);
    });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) { tick(); frame(); } });
    tickTimer = setInterval(function () { if (playing() || !document.hidden) tick(); }, 300);
    arrange();
    post({ t: 'ytm-hello' });
    return true;
  }
  var tries = 0, boot = setInterval(function () { if (start() || ++tries > 60) clearInterval(boot); }, 250);

  // ───────────── styles ─────────────

  var CSS = [
    '*{box-sizing:border-box;margin:0}[hidden]{display:none!important}',
    'button{font:inherit;color:inherit;border:0;background:none;padding:0;cursor:pointer;text-align:left}',
    'button:focus-visible,[role=slider]:focus-visible,input:focus-visible{outline:2px solid var(--sm-c1);outline-offset:2px}',
    'svg.fl{fill:currentColor}svg.ln{fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}',
    '.stage,.dock,.menu,.note{pointer-events:auto;font:14px SidearmText,Bitter,"Segoe UI",sans-serif;color:#fff}',
    '.stage{position:absolute;inset:0;overflow:hidden;background:linear-gradient(140deg,var(--sm-c2a),transparent 70%),#1a1b22;animation:open .34s cubic-bezier(.2,.8,.2,1);--num:500 12px "JetBrains Mono",Consolas,monospace;--lab:SidearmLabel,Jost,"Segoe UI",sans-serif}',
    '.stage.going{animation:shut .22s ease-in forwards;pointer-events:none}@keyframes open{from{opacity:0;transform:translateY(36px)}}@keyframes shut{to{opacity:0;transform:translateY(36px)}}',
    // the room: the cover itself, blurred wide once (it doesn't move), the way Mica takes your wallpaper
    '.back{position:absolute;inset:-90px;background:var(--sm-cover) center/cover,linear-gradient(140deg,var(--sm-c1),var(--sm-c2));filter:blur(60px) saturate(1.35) brightness(.62);will-change:transform;transition:background-image .4s}.stage>.back+*{position:relative}.stage:before{content:"";position:absolute;inset:0;z-index:0;background:rgba(14,15,20,.46);z-index:1}.stage>.back+*{z-index:2}',
    // frosted panes; without the blur (no GPU) they stay dark enough to read
    '.glass{background:rgba(22,23,30,.66);-webkit-backdrop-filter:blur(26px) saturate(1.5);backdrop-filter:blur(26px) saturate(1.5);border:1px solid rgba(255,255,255,.13);box-shadow:0 14px 44px rgba(0,0,0,.4)}',
    '.b{display:grid;place-items:center;width:40px;height:40px;border-radius:50%;flex-shrink:0;color:#fff;transition:background .12s,transform .12s}.b:hover{background:rgba(255,255,255,.12)}.b:active{transform:scale(.93)}',
    '.b.play{width:64px;height:64px;background:#fff;color:#111416;box-shadow:0 10px 28px rgba(0,0,0,.35)}.b.play:hover{background:#f1f1f1}',
    '.b.dim{color:rgba(255,255,255,.72)}.b.on{color:var(--sm-c1)}.b.heart{background:rgba(255,255,255,.1)}.b.one{position:relative}.b.one:after{content:"1";position:absolute;right:7px;top:6px;font:700 10px var(--lab)}',
    '.b.ring{width:44px;height:44px;border:1px solid rgba(255,255,255,.14);background:rgba(0,0,0,.3)}.b.round{width:38px;height:38px;border:1px solid rgba(255,255,255,.12);background:rgba(0,0,0,.28)}',
    '.cover{background:var(--sm-cover) center/cover,linear-gradient(140deg,var(--sm-c2),#12141a)}',
    '.two{flex:1;min-width:0}.t,.s,.two b,.two small{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.times{display:flex;justify-content:space-between;font:var(--num);color:rgba(255,255,255,.72)}',
    '.tools{position:absolute;right:10px;top:12px;display:flex;gap:2px;z-index:3}.tools .b{width:32px;height:32px;color:rgba(255,255,255,.8)}',
    '.sl{position:relative;height:22px;cursor:pointer;touch-action:none}.sl:before,.sl>i{content:"";position:absolute;left:0;top:9px;height:4px;border-radius:2px;background:rgba(255,255,255,.18);width:100%}.sl>i{background:var(--sm-c1);width:0}',
    '.sl>b{position:absolute;top:4px;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:#fff;box-shadow:0 2px 6px rgba(0,0,0,.4);transition:transform .1s}.sl:hover>b,.sl.held>b{transform:scale(1.25)}.sl:hover:before,.sl:hover>i{height:6px;top:8px}.sl.held{cursor:grabbing}',
    '.volume{display:flex;align-items:center;gap:6px}.volume .b{width:34px;height:34px}.volume .sl{flex:1;min-width:60px}.volume .n{width:26px;text-align:right;font:var(--num,500 12px Consolas,monospace);color:rgba(255,255,255,.72)}.sl.thin>i{background:#fff}',
    '.cover{transition:background-image .35s}.cover video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;opacity:0;transition:opacity .35s}.cover video.in{opacity:1}.cover.wait{animation:breathe 1.1s ease-in-out infinite alternate}@keyframes breathe{to{filter:brightness(.72)}}.cover.big{position:relative;overflow:hidden}',
    '.ly{flex:1;min-height:0;overflow-y:auto;padding:18px 24px 40vh;display:flex;flex-direction:column;gap:13px;scrollbar-width:none;position:relative}.ly p{font-size:18px;line-height:1.35;color:rgba(255,255,255,.88)}.ly small{display:block;font:italic 14.5px SidearmText,serif;color:var(--sm-c3)}',
    '.ly.timed p{color:rgba(255,255,255,.58);cursor:pointer;transition:color .15s}.ly.timed p:hover{color:rgba(255,255,255,.85)}.ly.timed p.now{color:#fff;font-size:25px;font-weight:700}.ly .mute,.list .mute{color:rgba(255,255,255,.7);font-size:15px;padding:8px}',
    '.list{flex:1;min-height:0;overflow-y:auto;padding:8px;scrollbar-width:thin;scrollbar-color:rgba(255,255,255,.25) transparent;position:relative}.row{display:flex;align-items:center;gap:12px;width:100%;min-height:54px;padding:4px 10px;border-radius:9px}.row:hover{background:rgba(255,255,255,.07)}.row.sel{background:var(--sm-c1a)}',
    '.row .pic{width:48px;height:48px;border-radius:6px;background:#2b2f3a center/cover;flex-shrink:0}.row b,.row small{display:block}.row b{font-weight:400;font-size:15.5px}.row small{font-size:13.5px;color:rgba(255,255,255,.72)}.row em{font:var(--num);color:rgba(255,255,255,.68)}',
    '.qrow{position:relative;display:flex;align-items:center;margin-bottom:2px;border-radius:9px;transition:transform .14s}.qrow .row{flex:1;min-width:0;padding-left:4px}.qrow .b{width:30px;height:44px;border-radius:7px;color:rgba(255,255,255,.5)}.qrow .grip{cursor:grab;touch-action:none}.qrow .b:hover{color:#fff}.qrow .drop{opacity:0}.qrow:hover .drop,.qrow .drop:focus-visible{opacity:1}.qrow.lift{z-index:3;transition:none;background:rgba(40,42,52,.96);box-shadow:0 10px 30px rgba(0,0,0,.5)}.qrow.lift .grip{cursor:grabbing}',
    '.drawer{position:absolute;left:10px;right:10px;bottom:10px;top:max(70px,24%);z-index:7;border-radius:18px;display:flex;flex-direction:column;animation:up .2s ease-out;overflow:hidden}.drawer .tabs{padding:6px 50px 0 12px}.drawer .shut{position:absolute;right:8px;top:7px;width:34px;height:34px}',
    // A
    '.shell{height:100%;display:flex;flex-direction:column}.shell .top{display:flex;gap:8px;padding:9px 116px 0 14px;position:relative;z-index:4}.find{position:relative;flex:1;min-width:0;height:40px}.find label{height:40px;display:flex;align-items:center;gap:8px;padding:0 13px;background:rgba(0,0,0,.36);border:1px solid rgba(255,255,255,.14);border-radius:20px}',
    '.find input{width:100%;min-width:0;border:0;background:none;outline:none;color:#fff;font:15px SidearmText,"Segoe UI",sans-serif}.find input::placeholder{color:rgba(255,255,255,.68)}.find:focus-within label{border-color:var(--sm-c1)}.hints{position:absolute;left:0;right:0;top:46px;padding:6px;border-radius:16px;background:rgba(22,23,30,.88)}.hints button{display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border-radius:10px;font-size:15px}.hints button:hover,.hints .hot{background:rgba(255,255,255,.12)}.hints svg{opacity:.6;flex-shrink:0}',
    '.shell .cover.big{--side:min(100%,40vh);width:var(--side);aspect-ratio:1/1;transition:width .35s cubic-bezier(.2,.8,.2,1),aspect-ratio .35s cubic-bezier(.2,.8,.2,1),background-image .35s;margin:14px auto;border-radius:16px;box-shadow:0 20px 60px rgba(0,0,0,.45),0 0 0 1px rgba(255,255,255,.1)}.shell .cover.film{width:min(100%,71vh);aspect-ratio:var(--ar,16/9)}.shell .name{display:flex;align-items:center;gap:8px}.shell .t{font-size:24px;line-height:1.25;font-weight:700}.shell .s{color:rgba(255,255,255,.8);font-size:15.5px;margin-top:2px}',
    '.shell .left{padding:0 22px}.shell .left>.sl{margin-top:8px}.keys{display:flex;align-items:center;justify-content:center;gap:16px}.shell .keys{padding:0}.shell .keys .b:not(.play){width:46px;height:46px}.shell .volume{max-width:300px;margin:2px auto 6px}',
    '.right{flex:1;min-height:0;display:flex;flex-direction:column}.tabs{display:flex;gap:6px;padding:0 18px;border-bottom:1px solid rgba(255,255,255,.14)}.tab{height:40px;padding:0 12px;border-bottom:2px solid transparent;color:rgba(255,255,255,.76);font:700 13px var(--lab);letter-spacing:.12em;text-transform:uppercase}.tab[aria-selected=true]{color:#fff;border-color:#fff}',
    '@media(max-height:700px){.shell .cover.big{--side:min(100%,30vh);margin:10px auto}.b.play{width:54px;height:54px}}@media(max-height:560px) and (max-width:859px){.shell .cover.big{--side:72px;margin:8px 0}.shell .left{display:grid;grid-template-columns:84px 1fr;align-items:center}.shell .left>*{grid-column:1/-1}.shell .left>.cover{grid-column:1}.shell .left>.name{grid-column:2;grid-row:1}}',
    '@media(min-width:860px){.shell{display:grid;grid-template:auto 1fr/minmax(360px,48%) 1fr}.shell .top{grid-column:1/-1}.shell .left{align-self:center;padding:0 40px}.shell .cover.big{--side:min(100%,calc(100vh - 350px),620px)}.shell .right{padding-top:8px}.ly p{font-size:20px}.ly.timed p.now{font-size:29px}}',
    // C
    '.sc{height:100%;max-width:760px;margin:0 auto;display:flex;flex-direction:column;justify-content:space-between;gap:8px;padding:0 18px 14px;overflow-y:auto;scrollbar-width:none}.hud{display:flex;gap:18px;padding:20px 100px 0 0;font:var(--num);font-size:13px;letter-spacing:.04em;color:rgba(255,255,255,.82);white-space:nowrap}.live{color:var(--sm-c3)}',
    '.scope{position:relative;width:min(100%,56vh,600px);aspect-ratio:1;margin:0 auto;flex-shrink:0}.scope .ring{position:absolute;inset:0;width:100%;height:100%;fill:none;z-index:1}.ticks{stroke:rgba(255,255,255,.32);stroke-width:1.4}.rail{stroke:rgba(255,255,255,.12);stroke-width:5}.arc{stroke:var(--sm-c1);stroke-width:5;stroke-linecap:round}.dot{fill:#fff;stroke:var(--sm-c1);stroke-width:3;cursor:grab;pointer-events:all}.hit{stroke:transparent;stroke-width:26;pointer-events:stroke;cursor:pointer;touch-action:none}',
    '.scope .cover{position:absolute!important;inset:10.5%;border-radius:50%;box-shadow:0 0 60px var(--sm-c1c)}.scope .cover:after{content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,transparent 55%,rgba(0,0,0,.45))}',
    '.arm{position:absolute;background:rgba(255,255,255,.4)}.arm.n,.arm.s{left:calc(50% - 1px);width:2px;height:22%}.arm.w,.arm.e{top:calc(50% - 1px);height:2px;width:22%}.arm.n{top:13%}.arm.s{bottom:13%}.arm.w{left:13%}.arm.e{right:13%}.scope:has(.film) :is(.arm,.mid){opacity:.35}.scope .cover.film video{object-fit:cover}.mid{position:absolute;left:calc(50% - 4px);top:calc(50% - 4px);width:8px;height:8px;border-radius:50%;background:var(--sm-c1)}',
    '.at{position:absolute;z-index:2}.at .b{border:1px solid rgba(255,255,255,.14);background:rgba(0,0,0,.6)}.at .b.play{width:60px;height:60px;background:#fff;border:0}.at.top{left:calc(50% - 20px);top:-3px}.at.lft{left:-3px;top:calc(50% - 20px)}.at.rgt{right:-3px;top:calc(50% - 20px)}.at.bot{left:calc(50% - 30px);bottom:-9px}',
    '.mid-text{text-align:center;padding-top:8px}.mid-text .t{white-space:normal;font:400 26px/1.15 var(--lab);letter-spacing:.06em;text-transform:uppercase}.mid-text .s{font-size:16px;color:rgba(255,255,255,.82)}.l1{font-style:italic;font-size:19px;line-height:1.3;margin-top:8px;min-height:25px}.l2{font-style:italic;font-size:15px;color:rgba(255,255,255,.68);min-height:20px;margin-top:2px}.more{display:flex;justify-content:center;gap:14px}',
    '.zoom{display:flex;align-items:center;gap:10px;padding:0 16px;font:var(--num);color:rgba(255,255,255,.75)}.zoom .n{color:#fff;width:24px;text-align:right}.dial{flex:1}.dial:before{height:8px;top:7px;border-radius:0;background:repeating-linear-gradient(90deg,rgba(255,255,255,.35) 0 1px,transparent 1px 10px)}.dial>i{top:10px;height:2px}.dial>b{width:2px;height:16px;top:3px;margin-left:-1px;border-radius:0}',
    '.panel{display:flex;gap:14px;align-items:center;padding:12px;border-radius:14px}.cap{font:700 10px var(--lab);letter-spacing:.2em;color:rgba(255,255,255,.7);text-transform:uppercase}.radar{position:relative;width:96px;height:96px;flex-shrink:0;border-radius:50%;border:1px solid var(--sm-c1b);overflow:hidden;background:radial-gradient(circle,transparent 0 30%,rgba(255,255,255,.1) 31% 32%,transparent 33% 63%,rgba(255,255,255,.1) 64% 65%,transparent 66%)}',
    '.radar>i{position:absolute;inset:0;background:conic-gradient(transparent 0 300deg,var(--sm-c1b));animation:turn 4s linear infinite}.radar>b{position:absolute;width:7px;height:7px;border-radius:50%;background:var(--sm-c3);box-shadow:0 0 8px var(--sm-c3)}.aims{display:grid;gap:5px;margin-top:6px}.aim{display:flex;gap:8px;align-items:baseline;font-size:15px;width:100%}.aim span{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.aim:hover span{text-decoration:underline}.aim em{font:var(--num);color:var(--sm-c3)}',
    '.aims>*{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}','@media(max-height:760px){.sc .panel{display:none}}@media(max-height:600px){.sc .l2{display:none}.scope{width:min(100%,46vh)}}',
    // D
    '.cin{position:relative;height:100%;display:flex;flex-direction:column}.cin>.cover.big{display:none}.cin.filmed>.cover.big{display:block;flex-shrink:0;width:min(100%,62vh);max-height:34vh;aspect-ratio:var(--ar,16/9);margin:12px auto 0;border-radius:12px}.sync{position:absolute!important;left:16px;top:66px;z-index:5;display:flex;align-items:center;gap:4px;padding:6px;border-radius:14px}.sync button{height:36px;padding:0 13px;border-radius:9px;background:rgba(255,255,255,.1);font-size:14px}.sync button:hover{background:rgba(255,255,255,.2)}.sync .n{min-width:64px;text-align:center;font:var(--num)}',
    '.cin>.head,.cin>.words,.cin>.ly,.cin>.foot{position:relative}.cin .ly{z-index:0}.head{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:12px 116px 0 16px}.head .cover{width:52px;height:52px;border-radius:8px;flex-shrink:0}.head .t{font-weight:700;font-size:18px}.head .s{font-size:14px;color:rgba(255,255,255,.82)}.head .two{min-width:120px}',
    '.chip{height:32px;padding:0 13px;border-radius:16px;border:1px solid rgba(255,255,255,.25);background:rgba(0,0,0,.25);font:700 13px var(--lab);letter-spacing:.02em}.chip[aria-pressed=true]{background:#fff;color:#111416}.chip.num{font:var(--num)}',
    '.words{flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column;justify-content:center;gap:14px;padding:0 28px;max-width:900px;width:100%;margin:0 auto}.words p{font:700 clamp(19px,5vw,30px)/1.22 var(--lab);color:rgba(255,255,255,.6);cursor:pointer}.words .past{color:rgba(255,255,255,.38)}.words .far{color:rgba(255,255,255,.42)}.words .now{font-size:clamp(30px,8vw,58px);line-height:1.12;animation:rise .22s ease-out}',
    '.fill{background:linear-gradient(90deg,#fff var(--f,0%),rgba(255,255,255,.55) var(--f,0%));-webkit-background-clip:text;background-clip:text;color:transparent;-webkit-box-decoration-break:slice}.words.tight{justify-content:flex-start;padding-top:12px}.words.tight .past,.words.tight .gone,.filmed .words :is(.past,.gone,.far){display:none}.words small{display:block;margin-top:6px;font:italic 21px/1.3 SidearmText,serif;color:var(--sm-c3)}.ly.big p{font:700 20px/1.35 var(--lab)}.ly.big{padding:24px 28px}',
    '.foot{padding:0 18px 12px;max-width:900px;width:100%;margin:0 auto}.wave.sl{height:46px}.wave.sl:before,.wave.sl>i{display:none}.bars{display:flex;align-items:center;justify-content:space-between;height:100%;pointer-events:none}.bars i{width:max(3px,.8%);border-radius:2px;background:rgba(255,255,255,.32)}.bars i.on{background:var(--sm-c1)}.wave.sl>b{top:0;width:3px;height:46px;margin-left:-1px;border-radius:2px}.wave.sl:hover>b,.wave.sl.held>b{transform:none}.foot .times{margin-top:2px}.foot .keys{margin-top:0}.foot .play{width:64px;height:64px}.under{display:flex;align-items:center;gap:6px}.under .volume{flex:1;min-width:0;max-width:320px;margin-right:auto}',
    // E
    '.rad{height:100%;max-width:680px;margin:0 auto;display:flex;flex-direction:column;justify-content:space-evenly;gap:14px;padding:50px 18px 16px;overflow-y:auto;scrollbar-width:none}.tape-box{position:relative;flex-shrink:0;height:clamp(262px,40vh,380px);border-radius:14px;background:linear-gradient(180deg,#2b2d31,#1b1c1f);box-shadow:0 20px 50px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.08)}',
    '.label{position:absolute!important;left:18px;right:18px;top:16px;bottom:88px;border-radius:8px;overflow:hidden}.strip{position:relative;z-index:1;display:flex;align-items:center;gap:8px;height:40px;padding:0 12px;background:rgba(250,246,238,.94);color:#2a2724}.hand{font:italic 20px SidearmText,serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.by{font-size:15px;color:#5f594f;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.strip b{margin-left:auto;font:700 12px var(--lab)}',
    '.win{position:absolute;left:50%;bottom:max(10px,8%);width:min(92%,44vh,420px);margin:0;transform:translateX(-50%);border-radius:46px;background:rgba(12,12,14,.84);box-shadow:inset 0 0 0 2px rgba(255,255,255,.12)}.win svg{display:block;width:100%}.band{stroke:#3a2c22;stroke-width:2;fill:none}.tape{fill:#2a2420;stroke:rgba(255,255,255,.07);stroke-width:1}.hub{fill:#e9e3d6}.teeth{stroke:#8b8478;stroke-width:3.2;stroke-linecap:round}.hole{fill:#151618}.gate{fill:rgba(255,255,255,.05)}',
    '.reel{transform-box:fill-box;transform-origin:center;animation:turn 3.2s linear infinite;animation-play-state:paused}.turning .reel{animation-play-state:running}.winding .reel{animation-play-state:running;animation-duration:.5s}.winding.back .reel{animation-direction:reverse}.wind.sl{position:absolute;left:22px;right:22px;bottom:36px}.word{position:absolute;left:22px;right:120px;bottom:60px;font:italic 16px SidearmText,serif;color:rgba(255,255,255,.92);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.clock{position:absolute;right:22px;bottom:62px;font:var(--num);color:rgba(255,255,255,.72)}',
    '.holes{position:absolute;left:0;right:0;bottom:13px;display:flex;justify-content:center;align-items:center;gap:46px}.holes i{width:10px;height:10px;border-radius:50%;background:#0d0e10}.holes i:nth-child(2),.holes i:nth-child(3){width:14px;height:14px;border-radius:3px}',
    '.vus{display:grid;gap:5px}.vu{display:flex;align-items:center;gap:3px}.vu span{width:12px;font:var(--num);font-size:10px;color:rgba(255,255,255,.7)}.vu i{flex:1;height:10px;border-radius:1px;background:rgba(255,255,255,.08)}.vu i.on{background:var(--sm-c3);box-shadow:0 0 6px var(--sm-c3)}.vu i.hot.on{background:var(--sm-c1);box-shadow:0 0 6px var(--sm-c1)}',
    '.chan{display:flex;align-items:center;gap:16px;padding:10px 14px;border-radius:12px;background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.08)}.knob{position:relative;width:58px;height:58px;flex-shrink:0;border-radius:50%;background:radial-gradient(circle at 40% 35%,#4a4d52,#1d1f22 70%);box-shadow:0 6px 14px rgba(0,0,0,.6),inset 0 0 0 1px rgba(255,255,255,.12);cursor:pointer;transition:transform .14s ease-out}.knob i{position:absolute;left:27px;top:5px;width:4px;height:14px;border-radius:2px;background:var(--sm-c1)}',
    '.ch{display:flex;justify-content:space-between;align-items:baseline}.cname{font:var(--num);color:var(--sm-c1)}.chs{display:flex;flex-wrap:wrap;gap:4px 12px;margin-top:6px}.chs button{font:400 13.5px var(--lab);letter-spacing:.03em;color:rgba(255,255,255,.8);padding:2px 0}.chs button[aria-pressed=true]{color:var(--sm-c1);font-weight:700}',
    '.deck{display:flex;flex-wrap:wrap;align-items:flex-end;gap:14px 18px}.sws{display:flex;gap:12px}.sw{display:flex;flex-direction:column;align-items:center;gap:6px}.slot{position:relative;width:22px;height:40px;border-radius:5px;background:#1a1c1f;box-shadow:inset 0 2px 4px rgba(0,0,0,.7),0 0 0 1px rgba(255,255,255,.1)}.slot i{position:absolute;left:3px;top:19px;width:16px;height:18px;border-radius:3px;background:linear-gradient(180deg,#f1ece2,#b9b2a5);transition:top .1s}.sw[aria-checked=true] .slot i{top:3px}.lamp{width:6px;height:6px;border-radius:50%;background:rgba(255,255,255,.15)}.sw[aria-checked=true] .lamp{background:var(--sm-c1);box-shadow:0 0 6px var(--sm-c1)}.nm{font:700 11.5px var(--lab);letter-spacing:.05em;color:rgba(255,255,255,.75)}',
    '.piano{flex:1;min-width:190px;display:flex;gap:6px;height:56px}.b.key{flex:1;width:auto;height:44px;border-radius:6px 6px 8px 8px;color:#2a2724;background:linear-gradient(180deg,#ece6da,#c7c0b2);box-shadow:0 8px 0 #7d776c,0 10px 12px rgba(0,0,0,.5);transition:transform .07s,box-shadow .07s}.b.key.wide{flex:2}.b.key:active,.b.key.down{transform:translateY(6px);box-shadow:0 2px 0 #7d776c,0 4px 12px rgba(0,0,0,.5)}',
    '.jcard{flex-shrink:0;padding:12px 16px 14px;border-radius:6px;background:repeating-linear-gradient(180deg,transparent 0 25px,rgba(60,80,140,.18) 25px 26px),#f3eee4;color:#2a2724;box-shadow:0 10px 30px rgba(0,0,0,.4);transform:rotate(-.6deg)}.jh{display:flex;justify-content:space-between;font:700 12.5px var(--lab);letter-spacing:.12em;color:#8b2f2f}.jh button{font:inherit;text-transform:none;letter-spacing:.02em;text-decoration:underline;text-underline-offset:3px}.lines button{display:block;width:100%;font:italic 16.5px/26px SidearmText,serif;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.lines button:hover{text-decoration:underline}.lines span{color:#5f594f}',
    // the dock
    '.dock{position:absolute;left:8px;right:8px;bottom:8px;border-radius:16px;background:linear-gradient(100deg,var(--sm-c1a),var(--sm-c2a)),rgba(20,21,27,.72)}.dock .prog{position:absolute;left:14px;right:14px;top:-11px;z-index:1}',
    '.song{display:flex;align-items:center;gap:8px;padding:12px 12px 9px}.song .volume{width:150px}@media(max-width:600px){.song .volume{display:none}}.song .cover{width:54px;height:54px;border-radius:8px;flex-shrink:0}.song b,.song small{display:block}.song b{font-size:16px}.song small{font-size:13.5px;color:rgba(255,255,255,.8)}.song .two{padding:0 4px}.song .play{width:44px;height:44px;box-shadow:none}',
    '.nav{display:flex;background:rgba(0,0,0,.28);border-radius:0 0 15px 15px;overflow:hidden}.nav .nv{flex:1;height:38px;width:auto;border-radius:0;display:flex;align-items:center;justify-content:center;gap:7px;font:700 13px SidearmLabel,Jost,sans-serif;letter-spacing:.02em;color:rgba(255,255,255,.85)}.nav .nv:hover{background:rgba(255,255,255,.1)}@media(max-width:430px){.nav .nv span{display:none}}',
    '.menu{position:absolute;right:12px;top:50px;z-index:5;padding:6px;border-radius:14px;background:rgba(22,23,30,.82);display:grid;font:15px SidearmText,Bitter,"Segoe UI",sans-serif}.menu button{padding:10px 16px 10px 32px;border-radius:9px;font-size:15px;position:relative}.menu button:hover{background:rgba(255,255,255,.1)}.menu [aria-checked=true]:before{content:"";position:absolute;left:12px;top:14px;width:8px;height:8px;border-radius:50%;background:var(--sm-c1)}.dock:not([hidden])~.menu,.backb:not([hidden])~.menu{top:auto;bottom:150px}.backb{position:absolute;right:16px;bottom:88px;pointer-events:auto;display:flex;align-items:center;gap:8px;height:38px;padding:0 15px;border-radius:19px;color:#fff;font:700 13px SidearmLabel,Jost,"Segoe UI",sans-serif}.backb:hover{background:rgba(50,52,64,.85)}',
    '.adchip{position:absolute;left:50%;bottom:12px;transform:translateX(-50%);z-index:4;padding:7px 14px;border-radius:10px;background:rgba(17,20,22,.94);font-size:13px;white-space:nowrap}',
    '.note{position:absolute;left:50%;top:56px;transform:translateX(-50%);z-index:6;max-width:88%;padding:8px 14px;border-radius:10px;background:rgba(17,20,22,.94);border:1px solid var(--sm-c1);font-size:13px;pointer-events:none}',
    '@keyframes up{from{opacity:0;transform:translateY(24px)}}@keyframes turn{to{transform:rotate(360deg)}}@keyframes rise{from{opacity:.4;transform:translateY(8px)}}',
    ':host(.still) *{animation:none!important;transition:none!important}'
  ].join('\n');

  // YouTube Music's own pages, recolored: the cover's colors behind them, no side rail in a narrow window, room for the dock
  var PAGE_CSS = [
    'html.sidearm-music body{background:radial-gradient(120% 40% at 50% 0%,var(--sm-c2a),transparent 65%) fixed,radial-gradient(90% 40% at 100% 100%,var(--sm-c1c),transparent 70%) fixed,#121318!important}',
    'html.sidearm-music ytmusic-app{--ytmusic-general-background-c:transparent;--ytmusic-background:transparent;background:transparent!important}',
    'html.sidearm-music :is(#nav-bar-background,#player-bar-background,#mini-guide-background){background:transparent!important;border:0!important;box-shadow:none!important}',
    'html.sidearm-music ytmusic-nav-bar{background:linear-gradient(180deg,rgba(18,19,24,.94) 60%,transparent)!important}',
    // search: one frosted pane, the list hanging under the box with its own round corners
    'html.sidearm-music ytmusic-search-box .search-box{background:#15161c!important;border-radius:21px!important;border:1px solid rgba(255,255,255,.16)!important}html.sidearm-music ytmusic-search-box #suggestion-list{margin-top:6px;padding:6px;border-radius:18px!important;overflow:hidden auto}',
    // (on the live site the engine leaves the blur out under this list, so it's nearly solid)
    'html.sidearm-music :is(ytmusic-search-suggestions-section,ytmusic-search-suggestion){background:transparent!important}html.sidearm-music ytmusic-search-box #suggestion-list#suggestion-list{background:rgba(24,25,32,.97)!important}html.sidearm-music ytmusic-search-suggestion{border-radius:12px;overflow:hidden}html.sidearm-music ytmusic-search-suggestion:is(:hover,[selected],:focus){background:rgba(255,255,255,.1)!important}',
    // every pane that opens over a page: menus, dialogs, drop-downs. The page's own background is clear, theirs may not be
    'html.sidearm-music :is(ytmusic-search-box #suggestion-list,ytmusic-menu-popup-renderer,tp-yt-paper-dialog,ytmusic-dialog,ytmusic-multi-page-menu-renderer,ytmusic-dropdown-renderer tp-yt-paper-listbox,ytmusic-notification-action-renderer){background:rgba(24,25,32,.94)!important;-webkit-backdrop-filter:blur(26px) saturate(1.5);backdrop-filter:blur(26px) saturate(1.5);border:1px solid rgba(255,255,255,.13)!important;box-shadow:0 18px 50px rgba(0,0,0,.55)!important}html.sidearm-music :is(ytmusic-menu-popup-renderer,tp-yt-paper-dialog){border-radius:14px!important}html.sidearm-music ytmusic-menu-popup-renderer tp-yt-paper-listbox{background:transparent!important}',
    'html.sidearm-music ytmusic-player-bar{opacity:0!important;pointer-events:none!important}',
    // our look comes up over it: seen through the opening, it was a black panel
    'html.sidearm-music ytmusic-player-page{opacity:0!important}',
    'html.sidearm-music tp-yt-app-drawer:not([persistent]) #guide-wrapper{background:#17181f!important;box-shadow:12px 0 40px rgba(0,0,0,.5)}html.sidearm-music ytmusic-search-box #suggestion-list#suggestion-list:not(:has(ytmusic-search-suggestion,ytmusic-responsive-list-item-renderer)){display:none!important}',
    'html.sidearm-music #movie_player.ytp-small-mode,html.sidearm-music:not(.sidearm-music-player) ytmusic-player[player-ui-state="MINIPLAYER"]{opacity:0!important;pointer-events:none!important}',
    'html.sidearm-music #content.ytmusic-app{padding-bottom:160px!important}html.sidearm-music ytmusic-mealbar-promo-renderer{bottom:150px!important}',
    'html.sidearm-music ytmusic-chip-cloud-renderer #chips{flex-wrap:wrap!important;row-gap:6px}',
    '@media(max-width:935px){html.sidearm-music :is(#mini-guide,#mini-guide-background,ytmusic-app #mini-guide-renderer){display:none!important}',
    'html.sidearm-music ytmusic-app{--ytmusic-mini-guide-width:0px;--ytmusic-guide-width:0px}html.sidearm-music :is(ytmusic-browse-response,ytmusic-tabbed-search-results-renderer,ytmusic-search-page ytmusic-section-list-renderer){margin-left:0!important;padding-left:0!important}}'
  ].join('\n');

  return {
    cfg: function (m) {
      if ('motion' in m) motion = m.motion;
      if ('queue' in m && queueOn !== !!m.queue) { queueOn = !!m.queue; queueSent = ''; }
      if ('mini' in m && miniOn !== !!m.mini) { miniOn = !!m.mini; lyrSent = stateSent = ''; loadLyrics(); }
      if ('levels' in m) levelsOn = !!m.levels;
      shellLevels();
      if (m.look && m.look !== look) setLook(m.look); else arrange();
    },
    /** true when it was ours to do. Next, previous and volume too: the site's own buttons and its own volume scale. */
    cmd: function (a, v) {
      if (a === 'like') like(); else if (a === 'shuffle') shuffle(); else if (a === 'repeat') repeat();
      else if (a === 'qplay') { var qi = queue()[v]; if (qi) playItem(qi); } else if (a === 'qmove') { queueSent = ''; moveItem(Math.floor(v / 1000), v % 1000); }
      else if (a === 'lyrshift' && typeof v === 'number') { offset = Math.round(clamp(offset + v, -8, 8) * 10) / 10; sendLyrics(); if (view && view.lyrics) view.lyrics(); tick(); }
      else if (a === 'next' && bar) next(); else if (a === 'prev' && bar) prev();
      else if (a === 'volume' && player && typeof v === 'number') { setVolume(v); mediaReport(true); }
      else return false;
      return true;
    },
    vol: volume,
    tr: function (id, texts) { if (id === tr.busy && tr.got) tr.got(texts); }
  };
}
