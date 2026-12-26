/* 1.0: pointing at a spot for a friend ("ping"), on the drawing page (draw.js) over a picture of the page you were on.
   One click puts the circle, a word goes with it, Enter sends. The circle is drawn into the picture, so a friend with
   an older Sidearm sees it as well; a newer one also gets the spot (x, y from 0 to 1) and shows it up close. */
(function (root) {
  'use strict';
  /** The circle's radius in the picture's own pixels: the same here and in the friend's chat (together.js). */
  root.SidearmPingRing = function (w, h) { return Math.max(18, Math.min(w, h) * 0.05); };
  function ring(g, w, h, x, y) {
    var r = root.SidearmPingRing(w, h), l = r * 0.17; g.save(); g.translate(x * w, y * h);
    [[l * 2.4, 'rgba(255,255,255,.95)'], [l, '#e5342b']].forEach(function (p) { g.lineWidth = p[0]; g.strokeStyle = p[1]; g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); });
    g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, l * 1.5, 0, 7); g.fill(); g.fillStyle = '#e5342b'; g.beginPath(); g.arc(0, 0, l * 0.9, 0, 7); g.fill(); g.restore();
  }
  /** D: { T, friends, key, at (the spot, when it's known), url, toDoc, fromDoc, size, flatten, send, toast, zoom, draw } from draw.js. */
  function start(D) {
    var T = D.T, spot = null, chosen = D.key || (D.friends.length === 1 ? D.friends[0].key : ''), busy = false, card = null, link = false;
    try { link = localStorage.getItem('sidearm.pingLink') === '1'; } catch (e) {}
    function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
    function btn(cls, text, run) { var b = el('button', cls, text); b.type = 'button'; b.addEventListener('click', run); return b; }
    var lay = el('div', 'pg-lay'), say = el('div', 'pg-say'), mark = el('i', 'pg-mark'), aim = el('i', 'pg-aim'); document.documentElement.classList.add('pinging');
    say.appendChild(el('span', null, T('Click the spot you want to show'))); say.appendChild(btn('dw-btn', T('Draw instead'), function () { end(); if (D.draw) D.draw(); })); say.appendChild(btn('dw-btn', T('Cancel'), cancel));
    mark.hidden = true; aim.hidden = true; lay.appendChild(aim); lay.appendChild(mark); lay.appendChild(say); document.body.appendChild(lay);
    function place() {
      var s = D.size(), r = root.SidearmPingRing(s.w, s.h) * D.zoom(); aim.style.setProperty('--r', r + 'px'); mark.style.setProperty('--r', r + 'px'); if (!spot) return;
      var p = D.fromDoc(spot.x * s.w, spot.y * s.h); mark.style.left = p[0] + 'px'; mark.style.top = p[1] + 'px';
      if (card) { var w = card.offsetWidth, h = card.offsetHeight, x = p[0] + r + 16, y = p[1] - 40; if (x + w > innerWidth - 10) x = p[0] - r - 16 - w; if (x < 10) { x = Math.max(10, Math.min(innerWidth - w - 10, p[0] - w / 2)); y = p[1] + r + 14; if (y + h > innerHeight - 10) y = p[1] - r - 14 - h; } card.style.left = x + 'px'; card.style.top = Math.max(10, Math.min(innerHeight - h - 10, y)) + 'px'; }
    }
    function put(x, y) { spot = { x: x, y: y }; mark.hidden = false; aim.hidden = true; mark.classList.remove('in'); void mark.offsetWidth; mark.classList.add('in'); lay.classList.add('set'); say.firstChild.textContent = T('Another spot? Click there'); if (!card) ask(); place(); card.querySelector('input').focus(); }
    lay.addEventListener('pointermove', function (e) { if (card && card.contains(e.target) || say.contains(e.target)) { aim.hidden = true; return; } aim.hidden = false; aim.style.left = e.clientX + 'px'; aim.style.top = e.clientY + 'px'; });
    lay.addEventListener('click', function (e) { if (busy || card && card.contains(e.target) || say.contains(e.target)) return; var s = D.size(), d = D.toDoc(e.clientX, e.clientY), x = d[0] / s.w, y = d[1] / s.h; if (x >= 0 && x <= 1 && y >= 0 && y <= 1) put(x, y); });
    function ask() {
      card = el('div', 'pg-card'); var inp = el('input'), go = btn('dw-btn main', T('Send'), fire), words = el('div', 'pg-words'), row = el('div', 'pg-row');
      if (D.friends.length > 1) { var fs = el('div', 'pg-who'); D.friends.slice(0, 12).forEach(function (f) { var b = btn('pg-f' + (f.key === chosen ? ' on' : ''), null, function () { chosen = f.key; fs.querySelectorAll('.pg-f').forEach(function (n) { n.classList.toggle('on', n === b); n.setAttribute('aria-pressed', n === b); }); go.disabled = false; inp.focus(); }), i = el('img'), n = el('span', null, f.name); i.src = 'avatars/' + (f.av || 0) + '.webp'; i.alt = ''; n.setAttribute('data-raw', ''); b.setAttribute('aria-pressed', f.key === chosen); b.appendChild(i); b.appendChild(n); fs.appendChild(b); }); card.appendChild(fs); }
      ['Here!', 'Go there', 'Careful!', 'Look'].forEach(function (w) { words.appendChild(btn('pg-w', T(w), function () { inp.value = T(w); inp.focus(); })); }); card.appendChild(words);
      inp.maxLength = 300; inp.value = T('Here!'); inp.setAttribute('aria-label', T('A word with it')); inp.setAttribute('data-raw', ''); inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); if (!go.disabled) fire(); } }); row.appendChild(inp); go.disabled = !chosen; row.appendChild(go); card.appendChild(row);
      if (/^https?:/.test(D.url || '')) { var l = el('label', 'pg-link'), c = el('input'); c.type = 'checkbox'; c.checked = link; c.addEventListener('change', function () { link = c.checked; try { localStorage.setItem('sidearm.pingLink', link ? '1' : '0'); } catch (e) {} }); l.appendChild(c); l.appendChild(el('span', null, T('With the page’s address'))); card.appendChild(l); }
      function fire() {
        if (busy || !chosen || !spot) return; var full = D.flatten(), g = full.getContext('2d'); ring(g, full.width, full.height, spot.x, spot.y); var sq = root.SidearmPicture.squeeze(full, full.width, full.height); if (!sq) { D.toast(T('This picture is too big to send')); return; }
        busy = true; go.disabled = true; go.textContent = T('Sending…'); D.send({ t: 'draw-send', key: chosen, data: sq.data, w: sq.w, h: sq.h, text: inp.value.trim(), ping: { x: spot.x, y: spot.y }, url: link ? D.url : '', title: link ? D.title || '' : '' });
      }
      lay.appendChild(card); setTimeout(function () { inp.select(); }, 0);
    }
    function end() { removeEventListener('resize', place); removeEventListener('keydown', key, true); lay.remove(); document.documentElement.classList.remove('pinging'); }
    function cancel() { end(); D.send({ t: 'draw-close' }); }
    function key(e) { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); cancel(); } else if (!/^(INPUT|BUTTON)$/.test(e.target.tagName)) e.stopImmediatePropagation(); }
    addEventListener('resize', place); addEventListener('keydown', key, true); place(); if (D.at) put(D.at.x, D.at.y);
    return { sent: function (ok) { busy = false; if (ok) { lay.classList.add('gone'); return; } var b = card && card.querySelector('.main'); if (b) { b.disabled = false; b.textContent = T('Send'); } } };
  }
  root.SidearmPing = { start: start, ring: ring };
})(window);
