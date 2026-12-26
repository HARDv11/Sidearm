/* 1.0: Raven's cards (cards.html): every letter your friends sent, as a card (cards-model.js says which). Two looks
   (screens.js): "album", a binder with pockets; "table", a deck for each friend and the unread ones in your hand.
   The shell sends the letters ('cards'), a picture when a card needs it ('cards-pic'); nothing here writes anything. */
(function () {
  'use strict';
  var C = window.SidearmCards, T = window.SidearmI18n ? window.SidearmI18n.T : function (s) { return s; };
  var wv = window.chrome && window.chrome.webview ? window.chrome.webview : null, page = document.getElementById('page'), kindsBtn = document.getElementById('kinds');
  var look = 'album', all = [], friends = [], me = 0, on = true, ready = false, was = '', who = '', leaf = 0, deck = '', showKinds = false, up = null, pics = {}, asked = {};
  var INK = ['#b7a6f2', '#f0c24b', '#7db7ea', '#ec8a6c', '#8fd07c'], RARE = { common: 'Common', rare: 'Rare', epic: 'Epic', legend: 'Legendary' };
  function send(m) { if (wv) wv.postMessage(m); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function raw(tag, cls, text) { var n = el(tag, cls, text); n.setAttribute('data-raw', ''); return n; }
  function btn(cls, label, run) { var b = el('button', cls, label); b.type = 'button'; b.addEventListener('click', run); return b; }
  function lively() { return document.documentElement.dataset.motion === 'full'; }
  function no(n) { return '№ ' + ('00' + n).slice(-3); }
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } }
  function day(at) { return new Date(at).toLocaleDateString(document.documentElement.lang === 'uk' ? 'uk-UA' : undefined, { day: 'numeric', month: 'long', year: 'numeric' }); }
  function words(c) { return c.m.text || c.m.title || host(c.m.url) || ''; }
  function face(av, cls) { var i = el('img', cls); i.alt = ''; i.src = 'avatars/' + (av >= 0 && av < 5 ? av : 0) + '.webp'; i.draggable = false; return i; }

  // ───────────── one card ─────────────
  var ART = {
    thanks: '<path d="M60 74S28 56 28 34a17 17 0 0 1 32-8 17 17 0 0 1 32 8c0 22-32 40-32 40z" fill="#fff" fill-opacity=".9"/>',
    spell: '<g fill="none" stroke="#fff" stroke-linecap="round"><ellipse cx="60" cy="42" rx="34" ry="27" stroke-width="5" stroke-opacity=".28"/><path d="M60 42c4-7 14-3 11 6-3 10-19 11-25 1-7-12 3-28 19-27 17 1 27 17 20 32" stroke-width="3.500"/></g><circle cx="60" cy="42" r="3.500" fill="#fff"/>',
    song: '<circle cx="60" cy="42" r="31" fill="#15151a"/><g fill="none" stroke="#fff" stroke-opacity=".2"><circle cx="60" cy="42" r="26"/><circle cx="60" cy="42" r="21"/><circle cx="60" cy="42" r="16"/></g><circle cx="60" cy="42" r="10" fill="#ff6a5a"/><circle cx="60" cy="42" r="2" fill="#15151a"/><path d="M82 14l12-7M90 18l-8 24" stroke="#fff" stroke-width="3" stroke-linecap="round" fill="none"/>',
    night: '<path d="M70 16a28 28 0 1 0 17 40 24 24 0 0 1-17-40z" fill="#ffe9a8"/><g fill="#fff"><circle cx="24" cy="20" r="1.700"/><circle cx="98" cy="30" r="1.500"/><circle cx="90" cy="14" r="2"/><circle cx="16" cy="52" r="1.300"/><circle cx="106" cy="62" r="1.700"/><circle cx="36" cy="10" r="1.200"/></g>',
    shout: '<path d="M60 4l9 17 17-10-3 19 21 2-15 13 14 14-19 1 4 19-17-9-11 17-10-17-17 9 4-19-20-1 14-14-15-13 21-2-3-19 17 10z" fill="#ffd23f" stroke="#7a1010" stroke-width="2"/><path d="M57 24h7l-1.500 24h-4zM58 53h5v6h-5z" fill="#7a1010"/>',
    saga: '<path d="M60 22C48 13 32 12 18 15v50c14-3 30-2 42 7 12-9 28-10 42-7V15c-14-3-30-2-42 7z" fill="#f7ecd0" stroke="#7b5426" stroke-width="2"/><path d="M60 22v50M27 27c8-1 17 0 25 4M27 37c8-1 17 0 25 4M27 47c8-1 17 0 25 4M93 27c-8-1-17 0-25 4M93 37c-8-1-17 0-25 4M93 47c-8-1-17 0-25 4" fill="none" stroke="#7b5426" stroke-width="1.600" stroke-opacity=".7"/>'
  };
  function art(c) {
    var a = el('span', 'cd-art k-' + c.kind);
    if (c.kind === 'pic' || c.kind === 'ping') { if (c.m.ping) { a.style.setProperty('--px', c.m.ping.x * 100 + '%'); a.style.setProperty('--py', c.m.ping.y * 100 + '%'); } a.dataset.pic = c.m.pic; picture(a); }
    else if (c.kind === 'wanted') { a.appendChild(el('b', null, T('Wanted'))); a.appendChild(face(me)); }
    else if (ART[c.kind]) { a.innerHTML = '<svg viewBox="0 0 120 84" aria-hidden="true">' + ART[c.kind] + '</svg>'; if (c.m.url) a.appendChild(raw('small', null, host(c.m.url))); }
    else a.appendChild(face(c.from.av)); // a letter, a comeback: who it is from
    return a;
  }
  function picture(a) {
    var n = a.dataset.pic, d = pics[n]; if (d == null) { if (!asked[n]) seen.observe(a); return; }
    a.textContent = ''; if (!d) { a.classList.add('lost'); return; } var i = el('img', 'cd-pic'); i.alt = ''; i.draggable = false; i.src = d; a.appendChild(i);
  }
  // a picture is asked for when its card comes into view
  var seen = new IntersectionObserver(function (es) { es.forEach(function (e) { if (!e.isIntersecting) return; seen.unobserve(e.target); var n = e.target.dataset.pic; if (asked[n]) return; asked[n] = 1; send({ t: 'cards-pic', name: n }); }); });
  function card(c, tag) {
    var b = el(tag || 'span', 'cd r-' + c.rare + ' f-' + c.frame.id), k = C.kinds[c.kind], inn = el('span', 'cd-in'); b.style.setProperty('--ink', INK[c.from.av] || INK[0]);
    inn.appendChild(art(c)); inn.appendChild(raw('b', 'cd-name', c.from.name)); inn.appendChild(el('span', 'cd-kind', T(k[0]))); inn.appendChild(raw('span', 'cd-words', words(c)));
    b.appendChild(inn); b.appendChild(raw('i', 'cd-gem', String(c.w.gem))); b.appendChild(raw('i', 'cd-hit', String(c.w.hit))); b.appendChild(raw('i', 'cd-arm', String(c.w.armor))); b.appendChild(raw('span', 'cd-no', no(c.no))); if (c.fresh) b.appendChild(el('span', 'cd-new', T('new'))); b.appendChild(el('span', 'cd-foil'));
    return b;
  }
  function cardBtn(c, cls) { var b = card(c, 'button'); b.type = 'button'; if (cls) b.classList.add(cls); b.setAttribute('aria-label', no(c.no) + ', ' + c.from.name + ', ' + T(C.kinds[c.kind][0]) + ': ' + words(c)); b.setAttribute('data-raw', ''); b.dataset.id = c.id; b.addEventListener('click', function () { take(c, b); }); return b; }
  function back(cls) { var b = el('span', 'cd-back' + (cls ? ' ' + cls : '')); b.innerHTML = '<svg viewBox="0 0 49 52" aria-hidden="true"><path d="M20 51C30.100 51.800 43.100 46.300 48 26.700 37.900 23.900 12.600 12 .3 0-.2 2.400 0 4.500.1 6.200.3 10.600 3 14.100 6.500 16.600 11.300 20 18.900 24.800 28.400 28.400 11.700 24.200 10 23.600 2.300 19c0 .4 0 .9.1 1.300.4 5.600 4.900 9.800 10.100 11.600 5.200 1.700 11.100 3 15.200 3.600-7.900 2-16.800-.9-20.800-1.400C9.500 42.500 12.800 50.400 20 51z" fill="currentColor"/></svg>'; return b; }

  // ───────────── a card taken up: big, it tilts under the pointer, and it has a back ─────────────
  function take(c, from) {
    put(); var o = el('div', 'cu'), box = el('div', 'cu-box'), turn = el('div', 'cu-turn'), front = card(c), rear = el('div', 'cu-rear r-' + c.rare + ' f-' + c.frame.id), acts = el('div', 'cu-acts'), w = c.w, k = C.kinds[c.kind];
    o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true'); o.setAttribute('aria-label', no(c.no));
    var r = el('div', 'cu-in'); r.appendChild(raw('b', null, no(c.no))); r.appendChild(raw('small', null, day(c.m.at))); r.appendChild(raw('p', 'cu-all', words(c)));
    [['gem', w.gem, 'Days of silence'], ['hit', w.hit, 'Feelings'], ['arm', w.armor, 'Length']].forEach(function (x) { var l = el('div', 'cu-stat'); l.appendChild(raw('i', 'cd-' + x[0], String(x[1]))); l.appendChild(el('span', null, x[2])); r.appendChild(l); });
    var kd = el('p', 'cu-why'); kd.appendChild(el('b', null, k[0])); kd.appendChild(el('span', null, k[2])); r.appendChild(kd); rear.appendChild(r);
    turn.appendChild(front); turn.appendChild(rear); box.appendChild(turn); o.appendChild(box);
    var cap = el('p', 'cu-cap'); cap.appendChild(el('span', 'cu-rare r-' + c.rare, RARE[c.rare])); cap.appendChild(raw('span', null, c.from.name)); cap.appendChild(el('span', null, c.frame.name + ' frame')); o.appendChild(cap);
    function flip() { turn.classList.toggle('flip'); }
    if (c.m.song) acts.appendChild(btn('cp-btn main', 'Listen together', function () { send({ t: 'cards-tg', key: c.from.key, id: c.m.id }); }));
    else if (c.m.url) acts.appendChild(btn('cp-btn main', c.kind === 'song' ? 'Listen' : 'Open the page', function () { send({ t: 'cards-link', url: c.m.url }); }));
    acts.appendChild(btn('cp-btn' + (c.m.url ? '' : ' main'), 'Open the chat', function () { send({ t: 'cards-chat', key: c.from.key }); })); acts.appendChild(btn('cp-btn', 'Turn over', flip)); o.appendChild(acts);
    turn.addEventListener('click', flip); o.addEventListener('pointerdown', function (e) { if (e.target === o) put(true); });
    box.addEventListener('pointermove', function (e) { if (e.pointerType !== 'mouse') return; var q = box.getBoundingClientRect(), x = (e.clientX - q.left) / q.width, y = (e.clientY - q.top) / q.height; o.style.setProperty('--x', x.toFixed(3)); o.style.setProperty('--y', y.toFixed(3)); o.classList.add('tilt'); });
    box.addEventListener('pointerleave', function () { o.classList.remove('tilt'); });
    document.body.appendChild(o); up = { c: c, node: o, from: from && from.isConnected ? c.id : '' }; document.documentElement.classList.add('cu-on');
    if (lively() && from) { var a = from.getBoundingClientRect(), z = box.getBoundingClientRect(); box.animate([{ transform: 'translate(' + (a.left + a.width / 2 - z.left - z.width / 2) + 'px,' + (a.top + a.height / 2 - z.top - z.height / 2) + 'px) scale(' + a.width / z.width + ')' }, { transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    acts.firstChild.focus({ preventScroll: true });
  }
  function put(focus) { if (!up) return; up.node.remove(); var id = up.from; up = null; document.documentElement.classList.remove('cu-on'); if (focus && id) { var b = [].filter.call(page.querySelectorAll('.cd[data-id]'), function (n) { return n.dataset.id === id; })[0]; if (b) b.focus({ preventScroll: true }); } }

  // ───────────── the album ─────────────
  function chips() {
    var r = el('div', 'cp-who'); function one(key, name, n, av) { var b = btn('cp-chip', null, function () { who = key; leaf = 0; draw(); }); if (av != null) b.appendChild(face(av)); b.appendChild(key ? raw('span', null, name) : el('span', null, name)); b.appendChild(raw('small', null, String(n))); b.setAttribute('aria-pressed', who === key ? 'true' : 'false'); r.appendChild(b); }
    one('', 'All friends', all.length); friends.forEach(function (f) { var n = all.filter(function (c) { return c.from.key === f.key; }).length; if (n) one(f.key, f.name, n, f.av); }); return r;
  }
  function spread() { return page.clientWidth >= 860 ? 2 : 1; }
  function album() {
    var list = who ? all.filter(function (c) { return c.from.key === who; }) : all, sides = spread(), n = Math.max(1, Math.ceil(list.length / 9 / sides)); leaf = Math.max(0, Math.min(leaf, n - 1));
    page.appendChild(chips()); var bind = el('div', 'al' + (sides === 2 ? ' two' : ''));
    for (var s = 0; s < sides; s++) {
      var p = el('div', 'al-page'), first = (leaf * sides + s) * 9;
      for (var i = first; i < first + 9; i++) { var k = el('div', 'al-pocket'); if (list[i]) k.appendChild(cardBtn(list[i])); else k.appendChild(raw('span', 'al-none', who ? '' : no(i + 1))); p.appendChild(k); }
      bind.appendChild(p);
    }
    page.appendChild(bind);
    var nav = el('div', 'al-nav'), a = btn('cp-btn', '‹', function () { go(-1); }), z = btn('cp-btn', '›', function () { go(1); }); a.title = 'The page before'; z.title = 'The next page'; a.disabled = leaf === 0; z.disabled = leaf >= n - 1;
    nav.appendChild(a); nav.appendChild(raw('span', null, (leaf + 1) + ' / ' + n)); nav.appendChild(z); page.appendChild(nav);
    // a swipe, or the wheel over the binder, turns the page
    var x0 = null; bind.addEventListener('pointerdown', function (e) { x0 = e.pointerType === 'mouse' ? null : e.clientX; }); bind.addEventListener('pointerup', function (e) { if (x0 == null) return; var d = e.clientX - x0; x0 = null; if (Math.abs(d) > 50) go(d < 0 ? 1 : -1); });
  }
  function go(d) {
    if (look !== 'album' || showKinds) return; var was = leaf, y = scrollY; leaf += d; draw(); if (leaf === was) return; scrollTo(0, y);
    if (lively()) page.querySelectorAll('.al-page').forEach(function (p) { p.animate([{ transform: 'perspective(1400px) rotateY(' + (d > 0 ? 26 : -26) + 'deg)', opacity: .35 }, { transform: 'none', opacity: 1 }], { duration: 240, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
  }

  // ───────────── the table ─────────────
  function table() {
    var t = el('div', 'tb'), hand = all.filter(function (c) { return c.fresh; }).slice(-7), f = friends.filter(function (x) { return x.key === deck; })[0];
    if (f) {
      var cs = all.filter(function (c) { return c.from.key === deck; }), head = el('div', 'tb-head'); head.appendChild(btn('cp-btn', '‹ All the decks', function () { deck = ''; draw(); })); head.appendChild(face(f.av)); head.appendChild(raw('b', null, f.name)); head.appendChild(raw('small', null, String(cs.length))); t.appendChild(head);
      var fan = el('div', 'tb-fan'); cs.slice().reverse().forEach(function (c) { fan.appendChild(cardBtn(c)); }); t.appendChild(fan);
    } else {
      var decks = el('div', 'tb-decks'); friends.forEach(function (x) {
        var own = all.filter(function (c) { return c.from.key === x.key; }); if (!own.length) return; var last = own[own.length - 1], b = btn('tb-deck', null, function () { deck = x.key; draw(); scrollTo(0, 0); }), st = el('span', 'tb-stack'); b.setAttribute('aria-label', x.name + ', ' + own.length);
        for (var i = Math.min(3, own.length - 1); i > 0; i--) { var k = back(); k.style.setProperty('--k', i); st.appendChild(k); } st.appendChild(card(last)); b.appendChild(st);
        var cap = el('span', 'tb-cap'); cap.appendChild(raw('b', null, x.name)); cap.appendChild(raw('small', null, own.length + ' · ' + T(last.frame.name + ' frame').toLowerCase())); b.appendChild(cap); decks.appendChild(b);
      }); t.appendChild(decks);
    }
    if (hand.length) {
      var h = el('div', 'tb-hand'); h.appendChild(el('span', 'tb-say', 'In your hand: not read yet'));
      var row = el('div', 'tb-cards'); row.style.setProperty('--n', hand.length); hand.forEach(function (c, i) { var b = cardBtn(c), a = i - (hand.length - 1) / 2; b.style.setProperty('--a', a); b.style.setProperty('--b', Math.abs(a)); row.appendChild(b); }); h.appendChild(row); t.appendChild(h);
    }
    page.appendChild(t);
  }

  // ───────────── the kinds, and what the frames mean ─────────────
  function kinds() {
    var g = el('div', 'ck'); Object.keys(C.kinds).forEach(function (k) {
      var own = all.filter(function (c) { return c.kind === k; }), v = C.kinds[k], x = el('article', 'ck-one' + (own.length ? '' : ' none')), t = el('div');
      x.appendChild(own.length ? cardBtn(own[own.length - 1]) : back()); var h = el('h3', null, v[0]); t.appendChild(h); t.appendChild(el('span', 'cu-rare r-' + v[1], RARE[v[1]])); t.appendChild(el('p', null, v[2])); t.appendChild(raw('small', null, '× ' + own.length)); x.appendChild(t); g.appendChild(x);
    });
    page.appendChild(g); var fr = el('section', 'ck-frames'); fr.appendChild(el('h2', null, 'Frames: how long you have been friends'));
    C.frames.forEach(function (f) { var d = el('div', 'ck-frame'), s = el('span', 'cd f-' + f[0]); s.appendChild(el('span', 'cd-in')); d.appendChild(s); d.appendChild(el('b', null, f[1] + ' frame')); d.appendChild(raw('small', null, f[2] ? f[2] + '+ ' + T('days') : '')); fr.appendChild(d); }); page.appendChild(fr);
  }

  function empty(say, more, label, run) { var e = el('div', 'cp-empty'); e.appendChild(back()); e.appendChild(el('h2', null, say)); e.appendChild(el('p', null, more)); if (label) e.appendChild(btn('cp-btn main', label, run)); page.appendChild(e); }
  function draw() {
    page.textContent = ''; kindsBtn.setAttribute('aria-pressed', showKinds ? 'true' : 'false'); kindsBtn.hidden = !on || !ready; if (!ready) return;
    if (!on) return empty('Raven is off', 'Cards are made of the letters your friends send', 'Settings', function () { send({ t: 'home-open', page: 'settings' }); });
    if (showKinds) return kinds();
    if (!all.length) return empty('No cards yet', 'The first letter from a friend becomes the first card', 'Open Raven', function () { send({ t: 'home-open', page: 'raven' }); });
    (look === 'table' ? table : album)();
  }

  kindsBtn.addEventListener('click', function () { showKinds = !showKinds; draw(); scrollTo(0, 0); });
  addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === 'Escape') { if (document.querySelector('.scr-box')) return; if (up) put(true); else if (showKinds) { showKinds = false; draw(); } else if (deck) { deck = ''; draw(); } else return; e.stopPropagation(); e.preventDefault(); return; }
    if (up) { if (e.key === ' ' && !/^(BUTTON|A)$/.test(e.target.tagName)) { e.preventDefault(); up.node.querySelector('.cu-turn').classList.toggle('flip'); }
      if (e.key === 'Tab') { var b = [].slice.call(up.node.querySelectorAll('button')), i = b.indexOf(document.activeElement); e.preventDefault(); b[(i + (e.shiftKey ? b.length - 1 : 1)) % b.length].focus(); } // the focus stays on the card
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { var list = who && look === 'album' ? all.filter(function (c) { return c.from.key === who; }) : deck && look === 'table' ? all.filter(function (c) { return c.from.key === deck; }) : all, n = list.filter(function (c) { return c.id === up.c.id; })[0], next = list[list.indexOf(n) + (e.key === 'ArrowRight' ? 1 : -1)]; if (next) take(next); } return; }
    if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1);
  }, true);
  var wide = 0; addEventListener('resize', function () { var s = spread(); if (s !== wide && look === 'album' && ready) { if (wide) leaf = Math.floor(leaf * wide / s); wide = s; draw(); } });

  if (wv) wv.addEventListener('message', function (e) {
    var m = e.data; if (!m) return;
    if (m.t === 'cards') { var now = JSON.stringify(m); if (now === was) return; was = now; ready = true; on = m.on !== false; me = m.me || 0; friends = m.friends || []; all = C.deck(friends, Date.now()); if (who && !friends.some(function (f) { return f.key === who; })) who = ''; if (deck && !friends.some(function (f) { return f.key === deck; })) deck = ''; if (!wide) { wide = spread(); leaf = 0; } var y = scrollY; draw(); scrollTo(0, y); }
    else if (m.t === 'cards-pic') { pics[m.name] = m.data || ''; document.querySelectorAll('.cd-art[data-pic]').forEach(function (a) { if (a.dataset.pic === m.name) picture(a); }); }
  });
  if (window.SidearmScreens) { document.querySelector('.cp-top').appendChild(SidearmScreens.button()); SidearmScreens.on(function (l) { look = l; put(); draw(); }); }
  send({ t: 'cards-get' });
})();
