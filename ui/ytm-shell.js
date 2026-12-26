  // ───────────── A · the shell, in five forms ─────────────
  // Part of ui/ytm.js: the app pastes this file into it at SIDEARM_YTM_SHELL, so it shares everything there.

  var SH_KEYS = ['prev', 'back10', 'play', 'next', 'like', 'shuffle', 'repeat', 'timer', 'link', 'ghost'];
  var SH0 = { form: 'cover', back: 'cover', shape: 'round', side: 'words', center: false, ink: 'dark', paper: 'cream', disc: 'peek', vinyl: 'tint', seek: 'line', hide: true, size: 100, keys: 'shuffle,prev,back10,play,next,like' };
  var SH_FORMS = [['cover', 'Cover'], ['words', 'Lyrics'], ['shelf', 'Shelf'], ['poster', 'Poster'], ['gate', 'Gatefold']];
  var sh = {}, sleepMin = 0;
  function shellCfg(c) {
    var was = JSON.stringify([sh, rcfg]);
    for (var r in ROOM0) for (var o in ROOM0[r]) if (c && c[r] && typeof c[r][o] === typeof ROOM0[r][o]) rcfg[r][o] = c[r][o];
    for (var k in SH0) sh[k] = c && typeof c[k] === typeof SH0[k] ? c[k] : k in sh ? sh[k] : SH0[k]; 
    return was !== JSON.stringify([sh, rcfg]);
  }
  function roomSet(r, k, v) { if (rcfg[r][k] === v) return; rcfg[r][k] = v; post({ t: 'ytm-shell', of: r, k: k, v: v }); if (view && view.render) view.render(); }
  shellCfg(CFG.ytmShell);
  /** A pick made on the page itself: shown at once, and Settings keeps it. */
  function shellSet(k, v) { if (sh[k] === v) return; sh[k] = v; post({ t: 'ytm-shell', k: k, v: v }); if (view && view.render) view.render(); }

  // the blurred cover: a small picture made once for each song, so nothing has to be blurred while it moves
  var soft = '', softFor = '';
  function softCover(im) {
    try {
      var a = document.createElement('canvas'), g = a.getContext('2d');
      a.width = a.height = 64;
      g.filter = 'blur(6px) saturate(1.35) brightness(.6)';
      g.drawImage(im, -10, -10, 84, 84); var was = soft;
      soft = 'url(' + a.toDataURL('image/jpeg', 0.9) + ')'; softFor = tk.art;
      if (!host) return;
      // the old one dissolves over the new: a layer that only fades costs nothing, a changing background repaints the whole window each time
      var bg = was && motion === 'full' && look === 'shell' && shownAs === 'player' && root.querySelector('.sh:not(.g-one,.g-black,.v-poster)>.bg');
      host.style.setProperty('--sm-soft', soft);
      if (bg) { var o = el('s'); o.style.backgroundImage = was; bg.append(o); o.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, easing: 'ease-in-out', fill: 'forwards' }).onfinish = function () { o.remove(); }; }
    } catch (e) {}
  }

  /** The words: drag them up or down to wind the song line by line; tap a line to go there. Without times they're a page to scroll. */
  function wordsBox(cls) {
    var plain = lyricsBox(), run = el('div', 'run'), box = el('div', 'lw ' + (cls || ''), [plain, run]), nodes = [], now = -2, lit = -1, held = null;
    function timed() { return lyr.timed && lyr.id === tk.id && lyr.state === 'ok'; }
    function wordsOf(p, s) { s.split(' ').forEach(function (w, i) { if (i) p.append(' '); p.append(el('span', '', null, { text: w })); }); }
    box.build = function () {
      run.textContent = ''; nodes = []; now = -2; lit = -1;
      var on = timed();
      plain.hidden = on; run.hidden = !on; box.classList.toggle('timed', on);
      if (!on) { plain.build(); return; }
      lyr.lines.forEach(function (x, i) { var b = el('button', '', null, { type: 'button' }); b.at = i; wordsOf(b, x.s || '\u266A'); if (tr.on && tr.lines && tr.lines[i]) b.setAttribute('data-tr', tr.lines[i]); nodes.push(b); run.append(b); });
      box.update();
    };
    box.update = function () {
      if (run.hidden) { plain.update(); return; }
      var p = shown(), at = lineAt(p), n = nodes[Math.max(0, at)];
      if (!n) return;
      if (at !== now) { if (nodes[now]) nodes[now].classList.remove('now'); if (nodes[at]) nodes[at].classList.add('now'); now = at; lit = -1; }
      if (box.clientHeight) { var y = 'translateY(' + Math.round(box.clientHeight * 0.42 - n.offsetTop - n.offsetHeight / 2) + 'px)'; if (run.style.transform !== y) run.style.transform = y; }
      if (at < 0) return;
      // YouTube Music times whole lines; inside one the words light up evenly
      var s = lyr.lines[at].t, e = lineEnd(at), kids = nodes[at].children, w = Math.floor((p + offset - s) / Math.max(0.4, (e - s) * 0.85) * kids.length);
      if (w !== lit) { lit = w; for (var i = 0; i < kids.length; i++) kids[i].classList.toggle('on', i <= w); }
    };
    box.addEventListener('pointerdown', function (e) { if (e.button || run.hidden || !dur()) return; held = { y: e.clientY, at: Math.max(0, lineAt(pos())), hit: e.target.closest('button'), on: false }; });
    box.addEventListener('pointermove', function (e) {
      if (!held) return;
      var dy = e.clientY - held.y;
      if (!held.on) { if (Math.abs(dy) < 7) return; held.on = true; box.classList.add('held'); try { box.setPointerCapture(e.pointerId); } catch (x) {} }
      var h = nodes[held.at] ? nodes[held.at].offsetHeight || 40 : 40, i = clamp(Math.round(held.at - dy / h), 0, lyr.lines.length - 1);
      scrub = clamp(lyr.lines[i].t - offset + 0.06, 0, dur() - 0.5);
      if (view) view.tick();
      note(time(scrub) + ' / ' + time(dur()));
    });
    function drop(ok) {
      if (!held) return;
      var h = held, to = scrub; held = null; box.classList.remove('held');
      if (h.on) { scrub = null; if (ok && to != null) seek(to); } else if (ok && h.hit) seek(lyr.lines[h.hit.at].t - offset + 0.02);
      if (view) view.tick();
    }
    box.addEventListener('pointerup', function () { drop(true); });
    box.addEventListener('pointercancel', function () { drop(false); });
    // a press from the keyboard has no pointer in front of it
    box.addEventListener('click', function (e) { var b = e.detail === 0 && e.target.closest('.run button'); if (b) seek(lyr.lines[b.at].t - offset + 0.02); });
    return box;
  }

  /** A song title set as a poster: a few lines, each as wide as the sheet lets it. */
  function posterLines(s, most) {
    var short = s.replace(/\s*[([][^)\]]*[)\]]/g, '').trim(), words = (short || s).split(/\s+/), n = words.join(' ').length, long = Math.max.apply(0, words.map(function (w) { return w.length; }));
    var room = Math.max(long, Math.ceil(n / Math.min(most, words.length)), 4), out = [''];
    words.forEach(function (w) { var l = out[out.length - 1]; if (l && (l + ' ' + w).length > room + 1) out.push(w); else out[out.length - 1] = (l + ' ' + w).trim(); });
    return out;
  }

  /** kind: '' for the shell itself, or one of ROOMS (ui/ytm-rooms.js), which brings its own scene. */
  function lookShell(kind) {
    var node = el('div', 'sh'), P = {}, side = null, dr = null, nar = null, edit = false, idle = 0, shut = [], cf = 0, cp = 0, cv = 0, moving = 0, last = 0, cards = {}, items = [], itemsKey = '', ten = 0, room = null, roomIs = '';
    var api0 = { node: node, own: true, render: render, get live() { return lyr.timed && !!P.words; }, loud: kind === 'radio', frame: function () { if (P.words) P.words.update(); } };

    // ── the parts the forms share
    function button(k) {
      var b;
      if (k === 'play') b = btn('play', 'Play or pause', function () { act(k); }, 'play', 26);
      else if (k === 'prev') b = btn('prev', 'Previous', function () { act(k); }); else if (k === 'next') b = btn('next', 'Next', function () { act(k); });
      else if (k === 'back10') { b = btn('back10', '10 seconds back', function () { act(k, b); }); b.append(el('u', '', null, { text: '10' })); }
      else if (k === 'like') b = btn('heart', 'Like', function () { act(k); }); else if (k === 'shuffle') b = btn('shuffle', 'Shuffle', function () { act(k); }); else if (k === 'repeat') b = btn('repeat', 'Repeat', function () { act(k); });
      else if (k === 'timer') b = btn('timer', 'Sleep timer', function () { act(k); }); else if (k === 'link') b = btn('link', 'Copy the link', function () { act(k); }); else b = btn('mini', 'Mini-player over the game', function () { act(k); });
      b.key = k; b.classList.add('k-' + k);
      return b;
    }
    function act(k) {
      if (edit) return;
      if (k === 'play') toggle(); else if (k === 'prev') { if (pos() > 4) seek(0); else prev(); } else if (k === 'next') next();
      else if (k === 'back10') { seek(pos() - 10); ten = Date.now() - (act.at || 0) < 1200 ? ten + 10 : 10; act.at = Date.now(); note(L('\u2212{1} s', ten)); }
      else if (k === 'like') like(); else if (k === 'shuffle') shuffle(); else if (k === 'repeat') repeat(); else if (k === 'ghost') mini(); else post({ t: 'ytm-do', v: k, id: tk.id });
    }
    function keyList() {
      var a = sh.keys.split(',').filter(function (k, i, x) { return SH_KEYS.indexOf(k) >= 0 && x.indexOf(k) === i; }).slice(0, 7);
      return a.indexOf('play') < 0 ? SH0.keys.split(',') : a;
    }
    /** The main buttons. Hold one, or right-click, to move it: they trade places, and the spare ones wait on a shelf above. */
    function keysRow() {
      var on = keyList(), row = el('div', 'kr', on.map(button)), hold = 0, up = null;
      if (edit) {
        var spare = el('div', 'spare glass', SH_KEYS.filter(function (k) { return on.indexOf(k) < 0; }).map(button));
        spare.append(el('button', 'done', null, { type: 'button', text: L('Done'), on: { click: function () { editing(false); } } }));
        row.append(spare);
      }
      function over(e) { var n = root.elementFromPoint(e.clientX, e.clientY), b = n && n.closest('.b'); return b && b.key && b !== up.b && row.contains(b) ? b : null; }
      function lift(b, e) {
        up = { b: b, x: e.clientX, y: e.clientY, to: null }; b.classList.add('up');
        try { row.setPointerCapture(e.pointerId); } catch (x) {}
      }
      row.addEventListener('pointerdown', function (e) {
        var b = e.target.closest('.b'); if (e.button || !b || !b.key) return;
        if (edit) { e.preventDefault(); lift(b, e); return; }
        var k = b.key; clearTimeout(hold);
        hold = setTimeout(function () { hold = 0; editing(true); }, 450);
      });
      row.addEventListener('pointermove', function (e) {
        if (!up) return;
        up.b.style.transform = 'translate(' + (e.clientX - up.x) + 'px,' + (e.clientY - up.y) + 'px) scale(1.1)';
        var t = over(e); if (t !== up.to) { if (up.to) up.to.classList.remove('to'); if (t) t.classList.add('to'); up.to = t; }
      });
      function drop(ok) {
        clearTimeout(hold); if (!up) return;
        var a = up.b.key, b = up.to && up.to.key; up.b.classList.remove('up'); up.b.style.transform = ''; if (up.to) up.to.classList.remove('to'); up = null;
        if (!ok || !b) return;
        var all = on.concat(SH_KEYS.filter(function (k) { return on.indexOf(k) < 0; })), i = all.indexOf(a), j = all.indexOf(b); all[i] = b; all[j] = a;
        var now = all.slice(0, on.length); if (now.indexOf('play') < 0) { note(L('Pause always stays among the main buttons')); return; }
        shellSet('keys', now.join());
      }
      row.addEventListener('pointerup', function () { drop(true); }); row.addEventListener('pointercancel', function () { drop(false); });
      row.addEventListener('pointerleave', function () { if (!up) clearTimeout(hold); });
      row.addEventListener('contextmenu', function (e) { e.preventDefault(); if (!edit) editing(true); });
      return row;
    }
    function editing(v) { if (edit === v) return; edit = v; render(); if (v) note(L('Drag a button onto another and they trade places')); }
    function seekRow() {
      var a = el('span', 'tm'), b = el('span', 'tm'), line = songSlider(sh.seek === 'wave' ? 'wave' : sh.seek === 'fat' ? 'fat' : ''), bars = [];
      if (sh.seek === 'wave') { for (var i = 0; i < 72; i++) bars.push(el('i')); line.prepend(el('div', 'bars', bars)); }
      if (sh.seek === 'fat') line.append(a, b);
      P.seek = { shape: function () {
        var h = 7; for (var i = 0; i < tk.id.length; i++) h = (h * 31 + tk.id.charCodeAt(i)) >>> 0;
        bars.forEach(function (x, i) { h = (h * 1103515245 + 12345) >>> 0; x.style.height = 26 + (h >>> 16) % 66 * (0.55 + 0.45 * Math.sin(i / 72 * Math.PI)) + '%'; }); // a drawing, the same for the same song
      }, tick: function () { var d = dur(), n = d ? Math.round(shown() / d * 72) : 0; line.update(); put(a, time(shown())); put(b, '-' + time(d - shown())); bars.forEach(function (x, i) { x.className = i < n ? 'on' : ''; }); } };
      return el('div', 'seek', sh.seek === 'fat' ? [line] : [a, line, b]);
    }
    /** The cover: throw it sideways for the next song or the one before. */
    function cover() {
      var c = el('div', 'cover big' + (sh.form === 'cover' && sh.shape === 'disc' || sh.form === 'poster' ? ' disc' : '')), at = null;
      c.addEventListener('pointerdown', function (e) { if (!e.button) { at = { x: e.clientX, on: false }; } });
      c.addEventListener('pointermove', function (e) {
        if (!at) return;
        var dx = e.clientX - at.x;
        if (!at.on) { if (Math.abs(dx) < 7) return; at.on = true; c.classList.add('held'); try { c.setPointerCapture(e.pointerId); } catch (x) {} }
        c.style.translate = dx * 0.8 + 'px 0'; c.style.rotate = dx * 0.02 + 'deg';
      });
      function drop(e, ok) {
        if (!at) return;
        var dx = e.clientX - at.x, go1 = ok && at.on && Math.abs(dx) > 60; at = null; c.classList.remove('held');
        if (go1) { c.style.translate = (dx < 0 ? -70 : 70) + '% 0'; c.style.opacity = 0; setTimeout(function () { c.style.translate = c.style.rotate = c.style.opacity = ''; }, 420); if (dx < 0) next(); else prev(); }
        else c.style.translate = c.style.rotate = '';
      }
      c.addEventListener('pointerup', function (e) { drop(e, true); }); c.addEventListener('pointercancel', function (e) { drop(e, false); });
      return c;
    }
    function name() { P.title = el('b', 'ti1'); P.by = el('span', 'by1'); return el('div', 'nm1', [P.title, P.by]); }
    function vinyl() { return el('div', 'dsc ' + sh.vinyl, el('div', 'dr', [el('i'), el('span', 'cover')])); }
    function sideOf(cls) { side = sidePanel(function () { return wordsBox(); }); side.node.classList.add(cls || 'beside'); return side.node; }

    // ── the five forms
    var FORMS = {
      cover: function () {
        var left = el('div', 'l', [cover(), name(), seekRow(), keysRow()]), kids = [left];
        if (nar) { P.peek = el('b'); left.append(el('button', 'pk', P.peek, { type: 'button', on: { click: function () { openSide('lyrics'); } } })); }
        else if (sh.side === 'both') { P.words = wordsBox(); side = sidePanel(function () { var none = el('div'); none.build = none.update = function () {}; return none; }); side.only = true; kids.push(el('div', 'both', [P.words, side.node])); side.node.classList.add('beside', 'justq'); }
        else if (sh.side !== 'none') { kids.push(sideOf()); if (P.first !== sh.side) { tab = sh.side === 'queue' ? 'queue' : 'lyrics'; P.first = sh.side; } }
        return kids;
      },
      words: function () { P.words = wordsBox('wide' + (sh.center ? ' ctr' : '')); return [el('div', 'tp', [cover(), name()]), P.words, el('div', 'bt', nar ? [seekRow(), keysRow()] : [keysRow(), seekRow()])]; },
      shelf: function () { P.shelf = shelf(); P.shelf.append(el('div', 'cover big flm')); P.line = el('div', 'sung'); return [P.shelf, name(), P.line, seekRow(), keysRow()]; },
      poster: function () {
        P.now = el('span'); P.big = el('div', 'big1', null, { role: 'slider', tabindex: '0', 'aria-label': L('Position'), 'aria-valuemin': 0, 'aria-valuemax': 100 }); P.after = el('span', 'cut'); P.who = el('span', 'cut'); P.line = el('b'); P.by = el('span', 'cut');
        windBy(P.big);
        return [el('div', 'tl', nar ? [P.now] : [P.now, P.who, P.after]), P.big, cover(), el('div', 'ft', [el('div', 'cr', nar ? [P.by, P.line] : [P.line]), keysRow()])];
      },
      gate: function () {
        var page = el('div', 'pp ' + sh.paper, [name(), sideOf('onpaper'), seekRow(), keysRow()]), c = cover(), half = el('div', 'hf', c);
        if (sh.disc === 'lie') half.append(vinyl());
        return el('div', 'gt ' + sh.disc, [sh.disc === 'peek' ? vinyl() : null, half, page]);
      }
    };
    function windBy(n) {
      var held = false, f = function (e) { var r = n.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); };
      n.addEventListener('pointerdown', function (e) { if (e.button || !dur()) return; held = true; try { n.setPointerCapture(e.pointerId); } catch (x) {} scrubTo(f(e)); });
      n.addEventListener('pointermove', function (e) { if (held) { scrubTo(f(e)); note(time(shown()) + ' / ' + time(dur())); } });
      n.addEventListener('pointerup', function (e) { if (held) { held = false; var x = f(e); scrubTo(null); seek(x * dur()); } });
      n.addEventListener('pointercancel', function () { held = false; scrubTo(null); });
      n.addEventListener('keydown', function (e) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); seek(pos() + (e.key === 'ArrowRight' ? 5 : -5)); } });
    }

    // ── the shelf: the queue's covers, the one that plays looks at you. Only places and shades change while it moves, and only the covers in sight exist
    var at0 = null; // what the hand holds
    function shelf() {
      var n = el('div', 'cf'); at0 = null;
      n.addEventListener('pointerdown', function (e) { if (e.button) return; var c = n.querySelector('.cv'); at0 = { x: e.clientX, cf: cp, w: (c ? c.offsetWidth : 200) * 0.62, on: false, hit: e.target.closest('.cv') }; });
      n.addEventListener('pointermove', function (e) {
        if (!at0) return;
        var dx = e.clientX - at0.x;
        if (!at0.on) { if (Math.abs(dx) < 7) return; at0.on = true; try { n.setPointerCapture(e.pointerId); } catch (x) {} }
        cp = cf = clamp(at0.cf - dx / at0.w, -0.4, items.length - 0.6); cv = 0; place();
      });
      function drop(e, ok) {
        if (!at0) return;
        var a = at0, to = Math.round(cf); at0 = null;
        if (!a.on) { if (ok && a.hit) pick(a.hit.at); return; }
        var from = Math.round(a.cf); if (to === from && Math.abs(cf - a.cf) > 0.18) to = from + (cf > a.cf ? 1 : -1);
        pick(clamp(to, 0, items.length - 1));
      }
      n.addEventListener('pointerup', function (e) { drop(e, true); }); n.addEventListener('pointercancel', function (e) { drop(e, false); });
      return n;
    }
    function pick(i) { cf = i; go1(); var q = items[i]; if (q && !q.sel) { P.wait = Date.now() + 2500; playItem(q); } }
    function pic(u) { return u ? 'url("' + u.replace(/["\\\n]/g, '') + '")' : ''; }
    function card(i) {
      var u = pic(bigger(items[i].big || items[i].art)), c = el('div', 'cv', [el('div', 'fc'), el('div', 'rf', el('i')), el('div', 'sd')], { title: items[i].title + ' \u00B7 ' + items[i].by });
      c.at = i; c.id = items[i].id; c.children[0].style.backgroundImage = u; c.children[1].firstChild.style.backgroundImage = u;
      P.shelf.append(c);
      return c;
    }
    function place() {
      if (!P.shelf) return;
      for (var k in cards) if (Math.abs(k - cp) > 4.5) { cards[k].remove(); delete cards[k]; }
      for (var i = Math.max(0, Math.ceil(cp - 4)); i <= Math.min(items.length - 1, cp + 4); i++) {
        var c = cards[i] || (cards[i] = card(i)), d = i - cp, a = Math.abs(d), s = d < 0 ? -1 : 1, n = Math.min(1, a) * s, z = 50 - Math.round(a * 4), st = c.style;
        st.transform = 'translate3d(' + (n * (nar ? 52 : 62) + s * Math.max(0, a - 1) * (nar ? 20 : 26)).toFixed(3) + '%,0,' + (-Math.min(1, a) * 9 - Math.max(0, a - 1) * 2).toFixed(3) + 'em) rotateY(' + (-n * 52).toFixed(2) + 'deg)';
        st.opacity = clamp(3.6 - a, 0, 1).toFixed(3); if (st.zIndex !== '' + z) st.zIndex = z;
        c.lastChild.style.opacity = Math.min(0.5, a * 0.3).toFixed(3);
      }
    }
    function go1() { if (motion !== 'full') { cp = cf; cv = 0; place(); return; } if (!moving) { last = performance.now(); moving = requestAnimationFrame(glide); } }
    function glide(t) {
      moving = 0; if (!P.shelf || !node.isConnected) return;
      var d = Math.min(0.05, (t - last) / 1000), w = 13, x = cp - cf, e = Math.exp(-w * d), c = cv + w * x; last = t;
      cp = cf + (x + c * d) * e; cv = (cv - w * c * d) * e;
      if (Math.abs(cp - cf) < 0.0015 && Math.abs(cv) < 0.02) { cp = cf; cv = 0; } else moving = requestAnimationFrame(glide);
      place();
    }
    function fillShelf() {
      var q = queue(), key = q.map(function (x) { return x.id; }).join(), at = q.findIndex(function (x) { return x.sel; });
      if (key !== itemsKey) {
        // YouTube Music adds songs while one starts: the covers that are still in the queue stay as they are and only learn their new places
        var far = itemsKey === '', mid = items[Math.round(cp)], old = cards, next = {}, by = Math.round(cp); items = q; itemsKey = key; cards = {};
        if (mid && !far) { var to = q.findIndex(function (x) { return x.id === mid.id; }); if (to >= 0 && to !== by) { cp += to - by; cf += to - by; if (at0 && at0.on) at0.cf += to - by; } }
        q.forEach(function (x, i) { (next[x.id] = next[x.id] || []).push(i); });
        for (var k in old) { var c = old[k], w = next[c.id]; if (w && w.length) { w.sort(function (a, b) { return Math.abs(a - k) - Math.abs(b - k); }); c.at = w.shift(); cards[c.at] = c; } else c.remove(); }
        if (far || cp > q.length) cp = cf = Math.max(0, at);
        place();
      } else items = q;
      if (at >= 0 && at !== Math.round(cf) && !(at0 && at0.on) && Date.now() > (P.wait || 0)) { cf = at; go1(); } // not out of a hand that holds it
      if (at === Math.round(cf)) P.wait = 0;
    }

    // ── the head: search, the video, lyrics and queue, volume
    var input = el('input', '', null, { placeholder: L('Song, album, artist'), 'aria-label': L('Search'), type: 'text', spellcheck: 'false', autocomplete: 'off', on: { input: ask, focus: ask, blur: function () { setTimeout(function () { hints.hidden = true; if (!input.value) find.hidden = true; }, 150); },
      keydown: function (e) {
        e.stopPropagation(); if (e.key === 'Escape') { if (!hints.hidden) hints.hidden = true; else find.hidden = true; return; }
        var d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
        if (d && !hints.hidden) { e.preventDefault(); var c = hints.children, at = Array.prototype.indexOf.call(c, hints.querySelector('.hot')); if (c[at]) c[at].classList.remove('hot'); at = (at + d + c.length + (at < 0 && d < 0 ? 1 : 0)) % c.length; c[at].classList.add('hot'); input.value = c[at].textContent; }
        if (e.key === 'Enter') search(input.value);
      } } });
    var hints = el('div', 'hints glass'), find = el('div', 'find', [el('label', '', [icon('search', 16), input]), hints]), askTimer = 0, askSeq = 0;
    hints.hidden = find.hidden = true;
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
    var vol = volBar(), volPop = el('div', 'vp glass', vol), fb = filmBtn(), volB = btn('vol', 'Volume', function () { volPop.hidden = !volPop.hidden; volB.classList.toggle('on', !volPop.hidden); }, '', 19);
    var findB = btn('search', 'Search', function () { find.hidden = !find.hidden; if (!find.hidden) input.focus(); }, '', 18);
    volPop.hidden = true;
    dr = drawer(function () { return wordsBox(); }); dr.btn.classList.remove('dim'); fb.classList.remove('dim');
    var hdr = el('div', 'hdr', [findB, fb, dr.btn, volB]), inn = el('div', 'in'), bg = el('div', 'bg');
    function openSide(k) { dr.open(true); dr.pick(k); }
    node.append(bg, inn, hdr, find, volPop, dr.node);
    wheelVolume(node);
    node.addEventListener('pointerdown', function (e) {
      if (!volPop.hidden && !volPop.contains(e.target) && !volB.contains(e.target)) { volPop.hidden = true; volB.classList.remove('on'); }
      if (!dr.node.hidden && !dr.node.contains(e.target) && !hdr.contains(e.target) && !e.target.closest('.pk')) dr.open(false);
      if (edit && !e.target.closest('.kr')) editing(false);
    }, true);
    // left alone, the buttons fade and the picture stays
    function wake() { idle = Date.now() + 5000; if (stage && stage.classList.contains('idle')) stage.classList.remove('idle'); }
    node.addEventListener('pointermove', wake); node.addEventListener('pointerdown', wake); wake();

    // ── drawing it
    function classes() {
      node.style.setProperty('--fs', sh.size / 100);
      if (room) { node.className = 'sh k-' + kind + ' ' + room.cls() + (nar ? ' nr' : '') + (edit ? ' ed' : ''); return; }
      node.className = 'sh v-' + sh.form + ' g-' + sh.back + (sh.form === 'cover' ? ' r-' + sh.shape : '') + (nar ? ' nr' : '') + (edit ? ' ed' : '') + (sh.form === 'cover' && sh.side === 'none' ? ' alone' : '');
      stage.style.setProperty('--pi', sh.ink === 'two' ? 'color-mix(in srgb,var(--sm-c2),#000 35%)' : '#17141c');
    }
    function render() {
      nar = node.clientWidth < 720 || node.clientWidth / Math.max(1, node.clientHeight) < 1.05;
      if (room) {
        var is = [nar, sh.seek, room.form()].join(), row = inn.querySelector('.kr');
        if (roomIs === is && row) { row.replaceWith(keysRow()); classes(); room.seat(); tickIt(); return; } // the scene stays, only the buttons are new
        roomIs = is;
      }
      var keep = P.first; P = { first: keep }; side = null; cards = {}; itemsKey = ''; classes();
      bg.textContent = ''; if (sh.back === 'live') bg.append(el('i'), el('i'));
      inn.textContent = '';
      var kids = room ? room.build().filter(Boolean) : FORMS[sh.form](); (Array.isArray(kids) ? kids : [kids]).forEach(function (k) { inn.append(k); });
      dr.btn.hidden = !!side; if (side && !dr.node.hidden) dr.open(false);
      fb.hidden = !!room && !inn.querySelector('.cover.big'); // no cover to show the video on
      track(); if (room) room.seat();
    }
    function fitPoster() {
      if (!P.big || !P.big.clientWidth) return;
      var L0 = Array.prototype.slice.call(P.big.children), w = P.big.clientWidth, h = P.big.clientHeight || node.clientHeight * 0.5, top = nar ? 170 : 300;
      L0.forEach(function (x) { x.style.fontSize = '100px'; });
      var z = L0.map(function (x) { return Math.min(w / x.offsetWidth * 100, top); }), sum = z.reduce(function (a, x) { return a + x * 0.98; }, 0);
      if (sum > h) z = z.map(function (x) { return x * h / sum; });
      L0.forEach(function (x, i) { x.style.fontSize = z[i].toFixed(1) + 'px'; });
    }
    function track() {
      if (nar === null) return;
      put(P.title, tk.title || L('Loading…')); put(P.by, tk.artist + (tk.album && tk.album !== tk.title && (room || sh.form !== 'poster') ? ' \u00B7 ' + tk.album : '')); put(P.who, tk.artist);
      if (P.big) { P.big.textContent = ''; posterLines(tk.title || '\u266A', nar ? 5 : 3).forEach(function (x) { P.big.append(el('span', '', null, { text: x })); }); fitPoster(); }
      if (P.seek) P.seek.shape();
      if (P.shelf) fillShelf();
      if (P.words) P.words.build();
      if (side) { if (side.only) side.pick('queue', true); else side.track(); }
      dr.track(); if (room) room.track(); tickIt(); frame();
    }
    function tickIt() {
      if (nar === null) return;
      var on = playing(), at = lineAt(shown()), line = at >= 0 ? lyr.lines[at].s || '\u266A' : '';
      node.classList.toggle('going1', on);
      if (P.seek) P.seek.tick();
      fb.update(); vol.update(); volB.icon.setIcon(volume() ? 'vol' : 'mute');
      inn.querySelectorAll('.kr .b').forEach(function (b) {
        var k = b.key; if (k === 'play') b.icon.setIcon(on ? 'pause' : 'play'); else if (k === 'like') b.classList.toggle('on', liked()); else if (k === 'timer') b.classList.toggle('on', sleepMin > 0); else if (k === 'ghost') b.classList.toggle('on', miniOn);
        else if (k === 'repeat') { b.classList.toggle('on', repeatMode() !== 'NONE'); b.classList.toggle('one', repeatMode() === 'ONE'); }
      });
      if (P.line) { var also = line && tr.on && tr.lines && tr.lines[at]; if (also) P.line.setAttribute('data-tr', also); else P.line.removeAttribute('data-tr'); }
      put(P.line, line); put(P.peek, line || L('Lyrics and queue'));
      if (P.now) put(P.now, time(shown()) + ' / ' + time(dur()));
      if (P.after) { var up = upNext(queue(), 1)[0]; put(P.after, up ? L('Next: {1}', up.title) : ''); }
      if (P.big) { var f = dur() ? clamp(shown() / dur(), 0, 1) : 0, n = P.big.children.length; P.big.setAttribute('aria-valuenow', Math.round(f * 100)); for (var i = 0; i < n; i++) P.big.children[i].style.setProperty('--pf', (clamp(f * n - i, 0, 1) * 100).toFixed(1) + '%'); }
      if (P.shelf) fillShelf();
      if (P.words) P.words.update();
      if (side) side.tick(); dr.tick();
      if (room) room.tick();
      if (sh.hide && on && Date.now() > idle && !edit && volPop.hidden && find.hidden && dr.node.hidden && !menu) stage.classList.add('idle');
    }
    new ResizeObserver(function () {
      if (!node.clientWidth) return;
      var n = node.clientWidth < 720 || node.clientWidth / Math.max(1, node.clientHeight) < 1.05;
      if (n !== nar) render(); else if (room) room.seat(); else { fitPoster(); if (P.words) P.words.update(); }
    }).observe(node);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitPoster(); });

    if (kind) room = ROOMS[kind]({ node: node, inn: inn, cfg: rcfg[kind], nar: function () { return nar; }, fs: function () { return sh.size; }, parts: function () { return P; }, name: name, seek: seekRow, keys: keysRow, words: wordsBox, side: sideOf, classes: classes });
    api0.track = track; api0.tick = tickIt; api0.edit = function () { editing(true); };
    api0.lyrics = function () { if (P.words) P.words.build(); if (side) side.lyrics(); dr.lyrics(); if (nar !== null) frame(); };
    api0.related = function () { if (side) side.related(); dr.related(); };
    return api0;
  }

  var SHELL_CSS = [
    '.stage.own>.back,.stage.own:before{display:none}.stage.idle{cursor:none}.stage.idle :is(.kr,.hdr,.tools){opacity:0}.stage.own :is(.kr,.hdr,.tools){transition:opacity .5s}',
    '.sh{position:absolute!important;inset:0;user-select:none;overflow:hidden;container-type:size;font-size:calc(16px*var(--fs));line-height:1.4;color:#fff}.sh>.bg{position:absolute;inset:0;overflow:hidden;background:var(--sm-soft,none) center/100% 100%,linear-gradient(150deg,var(--sm-c1),var(--sm-c2))}.sh>.bg:after{content:"";position:absolute;inset:0;background:rgba(0,0,0,.3)}',
    '.sh>.bg s{position:absolute;inset:0;background:center/100% 100%;will-change:opacity}',
    '.sh.g-one>.bg{background:linear-gradient(160deg,color-mix(in srgb,var(--sm-c2),#000 30%),color-mix(in srgb,var(--sm-c2),#000 62%))}.sh.g-black>.bg{background:#08070a}.sh:is(.g-one,.g-black)>.bg:after{display:none}',
    '.sh>.bg i{position:absolute;inset:-35%;background:var(--sm-soft,none) center/100% 100%;will-change:transform;animation:dr1 34s ease-in-out infinite alternate}.sh>.bg i+i{opacity:.55;animation:dr2 23s ease-in-out infinite alternate;-webkit-mask:radial-gradient(closest-side,#000,transparent);mask:radial-gradient(closest-side,#000,transparent)}@keyframes dr1{to{transform:rotate(38deg) scale(1.25)}}@keyframes dr2{from{transform:rotate(180deg) translate(12%,-8%)}to{transform:rotate(110deg) translate(-14%,10%) scale(1.3)}}',
    '.sh .in{position:absolute;inset:0}.nm1{min-width:0}.ti1,.by1,.sung,.cut{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ti1{font-weight:700}.by1,.sh .tm{color:rgba(255,255,255,.77)}.sh .tm{font-size:.875em;font-variant-numeric:tabular-nums}',
    '.sh .hdr{position:absolute;right:112px;top:9px;display:flex;gap:2px;z-index:6}.sh .hdr .b{width:38px;height:38px;background:rgba(0,0,0,.25)}.sh .find{position:absolute;left:14px;top:8px;right:290px;max-width:460px;z-index:9}.sh .find label{background:rgba(12,11,16,.92)}@media(max-width:560px){.sh .find{top:54px;right:14px}}.vp{position:absolute;right:112px;top:54px;width:250px;max-width:calc(100% - 126px);padding:8px 12px;border-radius:16px;z-index:8}',
    '.kr{display:flex;align-items:center;justify-content:center;gap:.5em;position:relative}.nr .kr{justify-content:space-between;gap:0}.kr .b{width:2.9em;height:2.9em;position:relative;touch-action:none}.kr .b svg{width:1.45em;height:1.45em}.kr .b.play{width:3.9em;height:3.9em;box-shadow:none}.kr .b.play svg{width:1.9em;height:1.9em}.kr .b.on{color:var(--sm-c3)}.kr u{position:absolute;left:50%;top:57%;transform:translate(-50%,-50%);text-decoration:none;font:700 .5em/1 var(--lab)}',
    '.spare{position:absolute;left:50%;bottom:calc(100% + .6em);transform:translateX(-50%);display:flex;flex-wrap:wrap;gap:.35em;align-items:center;justify-content:center;width:max-content;max-width:min(30em,92cqw);padding:.6em;border-radius:1.1em;background:rgba(12,11,16,.95);color:#fff;z-index:9}.spare .b{background:rgba(255,255,255,.12)!important;color:#fff!important}.done{height:2.6em;padding:0 1.2em;border-radius:1.3em;background:#fff;color:#17141c;font-weight:700}.ed .kr>.b:not(.play){background:rgba(136,136,136,.33)}.ed .kr>.b{animation:jig .36s ease-in-out infinite alternate}.ed .kr>.b:nth-child(2n){animation-delay:-.2s}@keyframes jig{from{rotate:-2deg}to{rotate:2deg}}.kr .b.up{z-index:12;pointer-events:none;background:#fff!important;color:#17141c!important;box-shadow:0 .4em 1em rgba(0,0,0,.65);transition:none;animation:none}.kr .b.to{outline:.16em solid #fff;outline-offset:.1em}',
    '.seek{display:flex;align-items:center;gap:.8em}.seek .sl{flex:1;min-width:0}.seek .sl>i{background:#fff}.seek .wave .bars i{background:rgba(255,255,255,.3)}.seek .wave .bars i.on{background:#fff}.seek .fat{height:2.6em;border-radius:.8em;overflow:hidden;background:rgba(255,255,255,.15);display:flex;align-items:center;justify-content:space-between;padding:0 .9em}.seek .fat:before,.seek .fat>b{display:none}.seek .fat>i,.seek .fat:hover>i{top:0;height:100%;border-radius:0;background:rgba(255,255,255,.32)}.seek .fat .tm{position:relative;color:#fff;pointer-events:none}',
    '.sh .cover.big{flex:none;touch-action:pan-y;cursor:grab;transition:translate .24s,rotate .24s,opacity .2s,background-image .35s,aspect-ratio .35s,border-radius .3s}.sh .cover.held{cursor:grabbing;transition:none}',
    '.lw{flex:1;min-height:0;overflow:hidden;position:relative;display:flex;flex-direction:column}.lw.timed{cursor:ns-resize;touch-action:none;-webkit-mask:linear-gradient(transparent,#000 16% 82%,transparent);mask:linear-gradient(transparent,#000 16% 82%,transparent)}.lw .run{position:absolute;left:0;right:0;top:0;transition:transform .5s cubic-bezier(.3,.8,.3,1)}.lw.held .run{transition:transform .12s}:is(.lw .run button,.sung,.z-su,.z-sung)[data-tr]:after{content:attr(data-tr);display:block;font-size:.62em;font-weight:400;font-style:italic;color:var(--sm-c3);padding-top:.15em}.lw .run button{display:block;width:100%;padding:.34em 0;font-size:1.65em;font-weight:700;line-height:1.2;color:rgba(255,255,255,.46);cursor:inherit}.lw .run .now{color:#fff}.lw .ly{padding:18px 0 40vh}',
    '.sh .beside,.sh .both{min-height:0;min-width:0}.sh .beside{flex:1}.sh .right .tabs{border:0;padding:0;margin-bottom:.4em}.sh .right .tab{height:2.8em;padding:0 1.1em;border:0;border-radius:1.4em;font:inherit;letter-spacing:0;text-transform:none}.sh .right .tab[aria-selected=true]{background:rgba(255,255,255,.15);font-weight:700}.sh .list{padding:0;scrollbar-width:none}.sh .row b{font-weight:700}.justq .tabs{display:none!important}',
    '.sh .drawer{background:color-mix(in srgb,var(--sm-c2),#0c0b10 74%);-webkit-backdrop-filter:none;backdrop-filter:none;border:0;padding:8px 14px}.sh .drawer .tabs{padding:0 44px 0 0}.sh .drawer .right{min-height:0}.sh:not(.nr) .drawer{left:auto;top:0;right:0;bottom:0;width:min(26em,60%);border-radius:0;animation-name:inr}@keyframes inr{from{transform:translateX(40%);opacity:0}}.sh .drawer{z-index:75}.stage:has(.drawer:not([hidden])) .tools{opacity:0;pointer-events:none}',
    // cover
    '.v-cover .in{display:grid;grid-template-columns:min(48cqw,86cqh) 1fr;gap:4cqw;padding:4.5cqh 4cqw}.v-cover .l{display:flex;flex-direction:column;justify-content:center;gap:.7em;align-items:center;min-width:0;min-height:0}.v-cover .l>*{width:100%}.v-cover .cover.big{width:min(100%,calc(91cqh - 13.6em));aspect-ratio:1;border-radius:1.1em;box-shadow:0 1em 3em rgba(0,0,0,.45)}.v-cover .cover.film{aspect-ratio:var(--ar,16/9)}.v-cover .nm1{text-align:center}.v-cover .ti1{font-size:1.55em}.v-cover .beside{padding-top:3em}.v-cover .both{display:flex;flex-direction:column;gap:1em;padding-top:3em}.v-cover.alone .in{grid-template-columns:min(62cqw,100cqh);justify-content:center}.r-sharp .cover.big{border-radius:.15em!important}',
    '.cover.disc:not(.film){border-radius:50%!important;box-shadow:0 1em 3em rgba(0,0,0,.45),0 0 0 .5em #111!important;animation:turn 16s linear infinite paused}.going1 .cover.disc:not(.film){animation-play-state:running}.cover.disc:not(.film):after{content:"";position:absolute;inset:0;border-radius:50%;background:radial-gradient(circle,#0c0b10 0 3.5%,rgba(255,255,255,.2) 3.6% 4.2%,transparent 4.3%),conic-gradient(rgba(255,255,255,0),rgba(255,255,255,.2) 8%,rgba(255,255,255,0) 16% 50%,rgba(255,255,255,.13) 58%,rgba(255,255,255,0) 66%)}',
    '.nr.v-cover .in{display:flex;flex-direction:column;padding:0 1.2em .8em;justify-content:flex-end}.nr.v-cover .l{flex:1;justify-content:flex-end;gap:.35em}.nr.v-cover .cover.big{width:min(100%,calc(100cqh - 20em));margin:auto}.nr.v-cover.r-round .cover.big:not(.film){position:absolute;inset:0 0 auto;width:100%;height:calc(100cqh - 14em);aspect-ratio:auto;border-radius:0;box-shadow:none;-webkit-mask:linear-gradient(#000 72%,transparent);mask:linear-gradient(#000 72%,transparent)}.nr.v-cover .nm1{text-align:left;position:relative}.pk{background:rgba(0,0,0,.33);border-radius:1em;padding:.7em 1em;flex:none;position:relative}.pk b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    // lyrics
    '.v-words .in{display:flex;flex-direction:column;padding:1em 6cqw 1.2em}.v-words .tp{display:flex;align-items:center;gap:1em;padding-right:270px;height:5em;flex:none}.v-words .cover.big{width:4.6em;height:4.6em;border-radius:.7em}.v-words .cover.film{width:auto;height:4.6em;aspect-ratio:var(--ar,16/9)}.lw.wide .run button{font-size:clamp(1.8em,6.4cqw,4.2em);padding:.24em 0;line-height:1.12}.lw.wide .run .now span{color:rgba(255,255,255,.5);transition:color .25s}.lw.wide .run .now span.on{color:#fff}.lw.wide .ly p{font-size:clamp(1.3em,3.6cqw,2.2em)}.lw.ctr .run button,.lw.ctr .ly p{text-align:center}.v-words .bt{display:flex;align-items:center;gap:1.5em;flex:none}.v-words .bt .seek{flex:1}.nr.v-words .bt{display:block}.nr.v-words .tp{margin-top:3.2em;padding-right:0;height:4.6em}.nr.v-words .cover.big{height:4em}.nr.v-words .cover.big:not(.film){width:4em}',
    // shelf
    '.v-shelf{--cs:min(50cqw,calc(82cqh - 15em))}.nr.v-shelf{--cs:min(66cqw,calc(92cqh - 18em))}.v-shelf .in{display:flex;flex-direction:column;padding:2.2em 6cqw 1.2em}.cf{flex:1;position:relative;perspective:60em;cursor:grab;touch-action:none}.cf:active{cursor:grabbing}.cv{position:absolute;left:50%;top:50%;width:var(--cs);height:var(--cs);margin:calc(var(--cs)/-2);will-change:transform,opacity;backface-visibility:hidden}.cv .fc{position:absolute;inset:0;border-radius:.7em;background:#2b2f3a center/cover;box-shadow:0 .8em 2em rgba(0,0,0,.5)}.cv .rf{position:absolute;inset:calc(100% + .3em) 0 -28%;overflow:hidden;opacity:.33;-webkit-mask:linear-gradient(#000,transparent);mask:linear-gradient(#000,transparent)}.cv .rf i{position:absolute;left:0;right:0;top:0;height:var(--cs);border-radius:.7em;background:center/cover;transform:scaleY(-1)}.cv .sd{position:absolute;inset:0;border-radius:.7em;background:#07060a;opacity:0;will-change:opacity}',
    '.v-shelf .flm{position:absolute!important;left:50%;top:50%;transform:translate(-50%,-50%);width:min(92%,calc(var(--cs)*1.5));aspect-ratio:var(--ar,16/9);border-radius:.7em;z-index:60;opacity:0;pointer-events:none}.v-shelf .flm.film{opacity:1}.v-shelf .nm1{text-align:center;position:relative}.v-shelf .ti1{font-size:1.9em;line-height:1.25}.sung{text-align:center;font-style:italic;height:1.6em;color:rgba(255,255,255,.82);position:relative}.v-shelf .seek{width:min(100%,44em);margin:0 auto}',
    // poster
    '.v-poster>.bg{background:var(--sm-c1)!important}.v-poster>.bg i{display:none}.v-poster>.bg:after{display:block!important;opacity:.2;background:url("data:image/svg+xml,%3Csvg xmlns=\'http://www.w3.org/2000/svg\' width=\'180\' height=\'180\'%3E%3Cfilter id=\'n\'%3E%3CfeTurbulence baseFrequency=\'.8\' numOctaves=\'2\'/%3E%3CfeColorMatrix values=\'0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1.1 -.35\'/%3E%3C/filter%3E%3Crect width=\'180\' height=\'180\' filter=\'url(%23n)\'/%3E%3C/svg%3E")}',
    '.v-poster{color:var(--pi)}.v-poster .in{padding:1.1em 3.6cqw;display:grid;grid-template:auto minmax(0,1fr) auto/minmax(0,1fr) min(38cqw,58cqh);gap:.6em 3cqw}.tl{grid-column:1/-1;display:flex;gap:2.4em;font:400 1.05em var(--lab);padding-right:270px;align-items:center;height:2.9em;white-space:nowrap}.tl>*{min-width:0}.tl>:first-child{flex:none}.big1{align-self:stretch;display:flex;flex-direction:column;justify-content:center;cursor:ew-resize;touch-action:none;font:700 100px/.9 var(--lab);text-transform:uppercase;letter-spacing:-.02em}.big1 span{display:block;width:max-content;white-space:nowrap;padding:.1em 0 .06em;margin-top:-.08em;background:linear-gradient(90deg,#fffaf0 var(--pf,0%),var(--pi) 0);-webkit-background-clip:text;background-clip:text;color:transparent}.v-poster .cover.big{align-self:center;width:100%;aspect-ratio:1}.v-poster .cover.disc:not(.film){box-shadow:0 0 0 .5em var(--pi)!important}.v-poster .cover.film{aspect-ratio:var(--ar,16/9)}',
    '.ft{grid-column:1/-1;display:flex;align-items:center;gap:1.4em;border-top:.25em solid var(--pi);padding-top:.7em}.cr{flex:1;min-width:0;font:400 1.1em/1.3 var(--lab)}.cr b{font-size:1.4em;display:block;min-height:1.3em;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.v-poster .b{color:var(--pi)}.v-poster .kr .b.play{background:var(--pi);color:var(--sm-c1)}.v-poster .hdr .b{background:none}.v-poster .kr .b.on{color:#fffaf0}.stage:has(.v-poster) .tools .b{color:var(--pi)}.v-poster :is(.drawer,.vp) .b{color:#fff}.v-poster :is(.drawer,.vp){color:#fff}.v-poster .find{color:#fff}',
    '.nr.v-poster .in{display:flex;flex-direction:column}.nr.v-poster .tl{gap:1em;margin-top:2.8em;padding:0}.nr.v-poster .cover.big{width:min(58cqw,32cqh)}.nr.v-poster .big1{flex:1;min-height:0}.nr.v-poster .ft{display:block}',
    // gatefold
    '.v-gate>.bg:after{background:rgba(27,23,32,.62)}.v-gate .in{display:grid;place-items:center;padding:3.6em 1em 1em}.gt{position:relative;display:grid;grid-template-columns:1fr 1fr;width:min(82cqw,calc((100cqh - 5em)*1.72));aspect-ratio:1.72}.gt.peek{margin-right:7cqw;background:none;padding:0;border-radius:0}.gt>*{min-width:0;min-height:0}.gt .hf{position:relative;z-index:1}.gt .cover.big{height:100%;border-radius:.25em 0 0 .25em}.gt .cover.film{background:#0c0b10}.gt .cover.big:after{content:"";position:absolute;inset:0;pointer-events:none;background:linear-gradient(90deg,transparent 88%,rgba(0,0,0,.45)),linear-gradient(100deg,rgba(255,255,255,.12),transparent 30%)}',
    '.pp{position:relative;z-index:1;background:linear-gradient(90deg,rgba(0,0,0,.33),transparent 9%),var(--pb);color:var(--pt);display:flex;flex-direction:column;padding:1.1em 1.4em .8em 2.2em;border-radius:0 .25em .25em 0;gap:.35em}.pp.cream{--pb:#f4ecdb;--pt:#2a2322}.pp.tint{--pb:color-mix(in srgb,var(--sm-c3),#fff 35%);--pt:color-mix(in srgb,var(--sm-c2),#000 55%)}.pp.dark{--pb:#221d28;--pt:#f3eee6}.pp .by1,.pp .tm{color:inherit;opacity:.75}.pp .ti1{font-size:1.45em}.pp .right .tab{height:2.3em;color:inherit;opacity:.68;border-radius:0;padding:0 .8em}.pp .right .tab[aria-selected=true]{background:none;opacity:1;box-shadow:inset 0 -.14em 0 currentColor}',
    '.pp .lw .run button{font-size:1.2em;font-weight:400;font-style:italic;color:inherit;opacity:.55}.pp .lw .run .now{opacity:1;font-weight:700}.pp :is(.ly p,.ly .mute,.list .mute){color:inherit!important;font-size:1em}.pp .row{min-height:2.9em}.pp .row .pic{width:2.3em;height:2.3em;border-radius:.2em}.pp :is(.row small,.row em,.qrow .b){color:inherit;opacity:.7}.pp .row:hover{background:color-mix(in srgb,var(--pt),transparent 92%)}.pp .row.sel{background:color-mix(in srgb,var(--pt),transparent 88%)}.pp .qrow.lift{background:var(--pb)}',
    '.pp .sl:before{background:color-mix(in srgb,var(--pt),transparent 75%)}.pp .sl>i,.pp .sl>b{background:var(--pt)}.pp .seek .bars i{background:color-mix(in srgb,var(--pt),transparent 74%)}.pp .seek .bars i.on{background:var(--pt)}.pp .seek .fat{background:color-mix(in srgb,var(--pt),transparent 82%)}.pp .seek .fat>i{background:color-mix(in srgb,var(--pt),transparent 60%)}.pp .seek .fat .tm{color:inherit;opacity:1}.pp .kr .b{color:inherit;width:2.6em;height:2.6em}.pp .kr .b.play{background:var(--pt);color:var(--pb);width:3.3em;height:3.3em}.pp .kr .b.on{color:#b3392c}.pp.dark .kr .b.on{color:var(--sm-c3)}.pp .spare .b{width:2.9em;height:2.9em}',
    '.dsc{position:absolute;right:-13.5%;top:3.5%;height:93%;aspect-ratio:1;border-radius:50%;box-shadow:0 .4em 1.4em rgba(0,0,0,.65);overflow:hidden}.lie .dsc{inset:0;margin:auto;height:auto;width:88%;z-index:2;pointer-events:none}.dr{position:absolute;inset:0;border-radius:50%;will-change:transform;animation:turn 4s linear infinite paused;background:conic-gradient(from 20deg,rgba(255,255,255,0),rgba(255,255,255,.17) 4%,rgba(255,255,255,0) 9% 46%,rgba(255,255,255,.11) 51%,rgba(255,255,255,0) 57% 78%,rgba(255,255,255,.07) 82%,rgba(255,255,255,0) 86%),repeating-radial-gradient(circle,#17151a 0 2px,#262229 2px 4px)}.going1 .dr{animation-play-state:running}.dr i{position:absolute;inset:0;border-radius:50%}',
    '.dsc.tint .dr i{background:repeating-radial-gradient(circle,transparent 0 2px,rgba(0,0,0,.2) 2px 4px),conic-gradient(from 10deg,rgba(255,255,255,.19),rgba(255,255,255,0) 7% 48%,rgba(255,255,255,.14) 53%,rgba(255,255,255,0) 60%),conic-gradient(var(--sm-c2) 0 9%,var(--sm-c1) 13% 24%,var(--sm-c2) 29% 41%,var(--sm-c3) 44% 47%,var(--sm-c2) 51% 63%,var(--sm-c1) 68% 80%,var(--sm-c2) 84% 100%)}.dr span{position:absolute;inset:32%;border-radius:50%;box-shadow:0 0 0 .22em #0c0b10}.dr:after{content:"";position:absolute;inset:48.6%;border-radius:50%;background:#e9e4da}',
    '.nr.v-gate .in{padding:3.6em .8em .8em;grid-template:100%/100%}.nr .gt{grid-template:minmax(0,28fr) minmax(0,72fr)/1fr;width:100%;height:100%;aspect-ratio:auto;margin:0}.nr .gt.peek{margin:0;height:calc(100% - 2.6em);align-self:end}.nr .gt .cover.big{border-radius:.25em .25em 0 0}.nr .peek .dsc{height:auto;width:min(56%,26cqh);right:auto;left:22%;top:-3.4em}.nr .lie .dsc{width:auto;height:90%}.nr .pp{padding:.9em 1em .6em;border-radius:0 0 .25em .25em;background:linear-gradient(rgba(0,0,0,.27),transparent 6%),var(--pb)}'
  ].join('\n');
