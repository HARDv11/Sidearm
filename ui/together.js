/* 1.0: what Raven draws for two of its letters that do something for both friends (raven.js calls these):
     song(R, m, key)    a letter with a song: its cover, and "Listen together"
     ping(R, m, pic)    a picture brought close to the spot a friend points at; under the pointer it shows whole
     chips(R, key)      over the message box: "Ping" and the song that plays now, one click each
     bar(R)             who you listen with, over a chat and over the list
     update(R)          what plays has changed: only these pieces are drawn again, so nothing you type is lost
   S.tg comes from the shell (src/MainForm.Together.cs): { now, page, guest, host }. R is raven.js's own toolbox. */
(function () {
  'use strict';
  var NS = 'http://www.w3.org/2000/svg', bar = null, chips = null, timer = 0, seen = {};
  var NOTE = 'M9 18V6l10-2v12M9 18a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0zM19 16a2.500 2.500 0 1 1-5 0 2.500 2.500 0 0 1 5 0z', AIM = 'M12 5v3M12 16v3M5 12h3M16 12h3M12 20a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', X = 'M6 6l12 12M18 6L6 18';
  function ico(d) { var s = document.createElementNS(NS, 'svg'), p = document.createElementNS(NS, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'tg-ic'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', d); s.appendChild(p); return s; }
  function tg(R) { return R.state().tg || {}; }
  function clock(s) { s = Math.max(0, Math.floor(s || 0)); return Math.floor(s / 60) + ':' + ('0' + s % 60).slice(-2); }
  function fill(R, s, a) { return R.T(s).split('{1}').join(a); }
  function name(R, key) { var f = R.friend(key); return f ? f.name : '?'; }

  /** The cover, from YouTube by the song's id; without one (offline), a record in a color of the song's own. */
  function cover(R, s, cls) {
    var c = R.el('span', 'tg-cover' + (cls ? ' ' + cls : '')), h = 0, t = (s.title || '') + (s.vid || ''); for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) >>> 0;
    c.style.setProperty('--hue', h % 360); c.appendChild(R.el('i'));
    if (/^[\w-]{11}$/.test(s.vid || '')) { var img = new Image(); img.alt = ''; img.referrerPolicy = 'no-referrer'; img.draggable = false; img.onload = function () { if (img.naturalWidth > 120) c.classList.add('has'); else img.remove(); }; img.onerror = function () { img.remove(); }; img.src = 'https://i.ytimg.com/vi/' + s.vid + '/mqdefault.jpg'; c.appendChild(img); }
    return c;
  }
  function beats(R, on) { var b = R.el('span', 'tg-beat' + (on ? ' on' : '')); for (var i = 0; i < 3; i++) b.appendChild(R.el('i')); b.setAttribute('aria-hidden', 'true'); return b; }
  function where(g) { return Math.min(g.dur || 1e9, g.pos + (g.playing ? (Date.now() - g.at) / 1000 : 0)); }
  function state(R, g) {
    var n = name(R, g.key);
    return g.st === 'asking' ? fill(R, 'Asking {1}…', n) : g.st === 'opening' ? R.T('Opening the song…') : g.st === 'mine' ? R.T('Paused by you. Play goes on from the same moment') : g.st === 'cant' ? R.T('This song doesn’t play here') : !g.playing ? fill(R, '{1} paused it', n) : '';
  }

  // ───────────── a song in a letter ─────────────
  function song(R, m, key) {
    var s = m.song, box = R.el('div', 'tg-song'), top = R.button('tg-top', null, function () { R.send({ t: 'link', url: m.url }); }, R.T('Open the song, on your own')), t = R.el('span', 'tg-t');
    top.appendChild(cover(R, s)); t.appendChild(R.raw('b', null, s.title || R.T('A song'))); if (s.artist) t.appendChild(R.raw('small', null, s.artist)); top.appendChild(t); box.appendChild(top);
    var foot = R.el('div', 'tg-foot'); foot._m = m; foot._key = key; box.appendChild(foot); songFoot(R, foot); return box;
  }
  function songFoot(R, foot) {
    var m = foot._m, key = foot._key, g = tg(R).guest, h = tg(R).host, n = name(R, key); foot.textContent = '';
    if (m.mine) {
      var who = h && h.sid === m.song.sid ? h.who.filter(function (x) { return x.key === key; }) : [];
      foot.appendChild(beats(R, !!who.length && h.playing)); foot.appendChild(R.raw('span', 'tg-say', who.length ? fill(R, '{1} is listening with you', n) : fill(R, '{1} can join while it plays', n))); return;
    }
    if (g && g.key === key && g.sid === m.song.sid) {
      foot.appendChild(beats(R, g.st === 'on' && g.playing)); foot.appendChild(R.raw('span', 'tg-say', state(R, g) || fill(R, 'Together with {1}', n))); foot.appendChild(R.button('tg-stop', 'Stop', function () { R.send({ t: 'tgStop' }); })); return;
    }
    var b = R.button('tg-join', null, function () { b.disabled = true; R.send({ t: 'tgJoin', key: key, id: m.id }); }, fill(R, 'The same song at the same moment as at {1}’s', n)); b.appendChild(ico(NOTE)); b.appendChild(R.el('span', null, 'Listen together')); foot.appendChild(b);
  }

  // ───────────── a ping ─────────────
  var NEAR = 0.46; // how much of the picture's width is in sight up close
  function ping(R, m, pic) {
    var w = m.w || 4, h = m.h || 3, W = 236, H = Math.round(Math.max(120, Math.min(170, W * h / w))), box = pic, img = pic.querySelector('img'), lay = R.el('span', 'tg-lay');
    box.classList.add('tg-ping'); box.style.width = W + 'px'; box.style.aspectRatio = W + ' / ' + H;
    // the layer is the picture itself, in the box's pixels: whole (fit) and close, with the spot as near the middle as the edges let it
    var fit = Math.min(W / w, H / h), k = Math.max(W / (w * NEAR), W / w, H / h), x = m.ping.x * w * k, y = m.ping.y * h * k, l = Math.min(0, Math.max(W - w * k, W / 2 - x)), t = Math.min(0, Math.max(H - h * k, H / 2 - y));
    lay.style.width = w * k + 'px'; lay.style.height = h * k + 'px'; lay.style.transform = 'translate(' + l + 'px,' + t + 'px)';
    lay.style.setProperty('--whole', 'translate(' + (W - w * fit) / 2 + 'px,' + (H - h * fit) / 2 + 'px) scale(' + fit / k + ')');
    var at = R.el('i', 'tg-spot'), r = window.SidearmPingRing(w, h) * k; at.style.left = x + 'px'; at.style.top = y + 'px'; at.style.width = at.style.height = r * 2 + 'px'; at.style.margin = -r + 'px 0 0 ' + -r + 'px';
    if (!seen[m.id]) { seen[m.id] = 1; box.classList.add('drop'); } // it lands once
    lay.appendChild(img); lay.appendChild(at); box.appendChild(lay); var tag = R.el('span', 'tg-tag'); tag.appendChild(ico(AIM)); tag.appendChild(R.el('span', null, 'Ping')); box.appendChild(tag); return box;
  }

  // ───────────── over the message box ─────────────
  function chipsNew(R, key) { chips = R.el('div', 'tg-chips'); chips._key = key; chipsFill(R); return chips; }
  function chipsFill(R) {
    var x = tg(R), key = chips._key; chips.textContent = ''; chips.hidden = !x.page && !x.now;
    if (x.page) { var p = R.button('tg-chip', null, function () { R.send({ t: 'ping', key: key }); }, R.T('Point at a spot on the page you’re on: “here!”')); p.appendChild(ico(AIM)); p.appendChild(R.el('span', null, 'Ping')); chips.appendChild(p); }
    if (x.now) {
      var b = R.button('tg-chip tg-now', null, function () { var i = R.input(), t = i ? i.value.trim() : ''; R.send({ t: 'tgSong', key: key, text: t }); if (i) { i.value = ''; R.draft(key, ''); } }, R.T('Send the song that plays: your friend can listen along') + '\n' + x.now.title + (x.now.artist ? ' · ' + x.now.artist : ''));
      b.appendChild(ico(NOTE)); b.appendChild(R.raw('span', null, x.now.title)); chips.appendChild(b);
    }
  }

  // ───────────── who you listen with ─────────────
  function barNew(R) { bar = R.el('div', 'tg-bar'); barFill(R); return bar; }
  function barFill(R) {
    var x = tg(R), g = x.guest, h = x.host && x.host.who.length ? x.host : null; bar.textContent = ''; bar.hidden = !g && !h; clearInterval(timer); timer = 0; if (bar.hidden) return;
    var s = g || h, t = R.el('span', 'tg-t'), who = g ? fill(R, 'Together with {1}', name(R, g.key)) : fill(R, h.who.length > 1 ? 'Listening with you: {1}' : '{1} is listening with you', h.who.map(function (w) { return w.name; }).join(', '));
    bar.appendChild(cover(R, s, 'small')); t.appendChild(R.raw('b', null, s.title || R.T('A song'))); var say = R.raw('small', null, g && state(R, g) || who); t.appendChild(say); bar.appendChild(t); bar.appendChild(beats(R, s.playing && (!g || g.st === 'on')));
    if (g && g.st === 'mine') bar.appendChild(R.button('tg-stop main', 'Catch up', function () { R.send({ t: 'tgBack' }); }));
    var stop = R.button('rv-icon', null, function () { R.send({ t: 'tgStop' }); }, g ? R.T('Stop listening together') : R.T('Stop sharing what plays')); stop.appendChild(ico(X)); bar.appendChild(stop);
    if (g && g.dur) { var line = R.el('i', 'tg-line'), run = function () { if (!bar.isConnected && line._in) { clearInterval(timer); return; } line._in = bar.isConnected; line.style.transform = 'scaleX(' + Math.min(1, where(g) / g.dur).toFixed(4) + ')'; line.title = clock(where(g)) + ' / ' + clock(g.dur); }; bar.appendChild(line); run(); if (g.playing && g.st === 'on') timer = setInterval(function () { if (!document.hidden) run(); }, 1000); }
  }

  function update(R) {
    var th = document.querySelector('.rv-thread'), low = th && th.scrollHeight - th.scrollTop - th.clientHeight < 8; // the bar takes room: the last letter stays in sight
    if (bar && bar.isConnected) barFill(R); if (chips && chips.isConnected) chipsFill(R);
    document.querySelectorAll('.tg-foot').forEach(function (f) { songFoot(R, f); });
    if (low) { // its font may load only now and make the bar or a letter taller: watch them for a moment
      var end = function () { th.scrollTop = th.scrollHeight; }, ro = new ResizeObserver(end); end(); [th].concat([].slice.call(th.children)).forEach(function (n) { ro.observe(n); }); setTimeout(function () { ro.disconnect(); }, 1500);
    }
  }
  window.SidearmTogether = { cover: cover, song: song, ping: ping, chips: chipsNew, bar: barNew, update: update };
})();
