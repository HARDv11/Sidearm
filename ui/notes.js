/* 1.0: the notes on a page of their own: folders, notes as cards, tick boxes, drawings. The text is the same data\notes.txt that the
   start page's block shows (notes-model.js reads it). Looks (screens.js, "notes"): tabs = folder tabs over a grid of cards, folders = a
   list at the side with the open note beside it, board = stickers. The parts are the same in all three; notes.css places them, and
   "folders" keeps the editor on the page while the others open it over the page. */
(function () {
  'use strict';
  var N = window.SidearmNotes, wv = window.chrome && window.chrome.webview ? window.chrome.webview : null, root = document.documentElement;
  var T = function (s) { return window.SidearmI18n ? window.SidearmI18n.T(s) : s; };
  function send(m) { if (wv) wv.postMessage(m); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function raw(tag, cls, text) { var n = el(tag, cls, text); n.dataset.raw = ''; return n; }
  function btn(cls, text, title, run) { var b = el('button', cls, text); b.type = 'button'; if (title) { b.title = title; b.setAttribute('aria-label', title); } b.addEventListener('click', run); return b; }
  function svg(d) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>'; }
  var ICON = { list: svg('<path d="M4 6.500l1.500 1.500L8.500 5M4 16.500l1.500 1.500 3-3M12 7h8M12 17h8"/>'), bin: svg('<path d="M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7M10.500 10.500v6M13.500 10.500v6"/>'), x: svg('<path d="M7 7l10 10M17 7L7 17"/>'), plus: svg('<path d="M12 5v14M5 12h14"/>'), pen: svg('<path d="M14.500 4.500l5 5L10 19l-5.500 .5L5 14z"/>'), tick: svg('<path d="M5.500 12.500l4.200 4.200L18.500 8"/>'), folder: svg('<path d="M3.500 6.500h6l2 2.500h9v9.500h-17z"/>') };
  var HUE = ['var(--accent)', '#5b9bea', '#45b97c', '#e0708f', '#a883ee', '#e59a3c', '#4db6c4']; // a folder's color goes by its place

  var page = document.getElementById('page'), find = document.getElementById('find'), saved = document.getElementById('saved');
  var F = N.fold(''), base = null, at = 0, cur = null, draws = { list: [], total: 0 }, dirty = false, timer = 0, hid = 0, look = root.dataset.look || 'tabs';
  try { at = Math.max(0, parseInt(sessionStorage.getItem('sidearm.notes.at'), 10) || 0); if (sessionStorage.getItem('sidearm.notes.at') === 'draw') at = 'draw'; } catch (e) {}
  function lively() { return root.dataset.motion !== 'off' && root.dataset.motion !== 'calm'; }
  function hue(i) { return HUE[i % HUE.length]; }
  function turn(s) { var h = 7; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return [-2, 1.5, -.9, 2.1, -1.4, .8][Math.abs(h) % 6]; }

  // ───────────── saving ─────────────
  function save() {
    clearTimeout(timer); dirty = false; base = N.unfold(F); send({ t: 'notes-set', text: base });
    saved.classList.add('on'); clearTimeout(hid); hid = setTimeout(function () { saved.classList.remove('on'); }, 1400);
  }
  function soon() { dirty = true; clearTimeout(timer); timer = setTimeout(save, 500); }
  function flush() { if (dirty) save(); }
  addEventListener('beforeunload', flush); addEventListener('blur', flush);
  document.addEventListener('visibilitychange', function () { if (document.hidden) flush(); });

  // ───────────── folders ─────────────
  function folders() {
    var nav = el('nav', 'np-folders'); nav.setAttribute('aria-label', T('Folders'));
    F.forEach(function (f, i) {
      var b = btn('np-f', null, i && i === at ? 'Click to rename it' : null, function () { if (i === at && i) rename(b, i); else go(i); });
      b.dataset.f = i; b.style.setProperty('--fc', hue(i)); b.appendChild(el('i')); b.appendChild(i ? raw('span', null, f.name) : el('span', null, 'General')); b.appendChild(raw('small', null, f.notes.length)); b.setAttribute('aria-pressed', i === at ? 'true' : 'false'); nav.appendChild(b);
    });
    var d = btn('np-f draw', null, 'Drawings', function () { go('draw'); }); d.dataset.f = 'draw'; d.innerHTML = ICON.pen; d.appendChild(el('span', null, 'Drawings')); d.appendChild(raw('small', null, draws.total)); d.setAttribute('aria-pressed', at === 'draw' ? 'true' : 'false'); nav.appendChild(d);
    var add = btn('np-f add', null, 'A new folder', function () { rename(add, -1); }); add.innerHTML = ICON.plus; add.appendChild(el('span', null, 'Folder')); nav.appendChild(add);
    return nav;
  }
  function go(i) { at = i; cur = null; find.value = ''; try { sessionStorage.setItem('sidearm.notes.at', i); } catch (e) {} draw(true); }
  function rename(b, i) { // the name in place; an empty one takes the folder away and leaves its notes in General
    var inp = el('input', 'np-name'), over = false; inp.type = 'text'; inp.maxLength = 40; inp.value = i > 0 ? F[i].name : ''; inp.placeholder = T('Name of the folder'); inp.setAttribute('aria-label', T('Name of the folder'));
    function end(keep) {
      if (over) return; over = true; var v = inp.value.replace(/\s+/g, ' ').trim();
      if (keep && i < 0 && v) { F.push({ name: v, head: null, notes: [], tail: 0 }); if (F[F.length - 2].tail < 1 && F[F.length - 2].notes.length) F[F.length - 2].tail = 1; at = F.length - 1; save(); }
      else if (keep && i > 0 && v && v !== F[i].name) { F[i].name = v; save(); }
      else if (keep && i > 0 && !v) { var gone = F.splice(i, 1)[0]; F[0].notes = F[0].notes.concat(gone.notes); at = 0; save(); }
      draw();
    }
    inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') end(true); else if (e.key === 'Escape') { e.stopPropagation(); end(false); } }); inp.addEventListener('blur', function () { end(true); });
    b.replaceWith(inp); inp.focus(); inp.select();
  }

  // ───────────── notes ─────────────
  /** What the page shows now, the newest first: [{ n, f }] */
  function shown() {
    var q = find.value.trim(), out = [];
    F.forEach(function (f, i) { if (q ? true : i === at) f.notes.forEach(function (n) { if (!q || N.has(n, q)) out.push({ n: n, f: i }); }); });
    return out.reverse();
  }
  function when(n) { var x = N.line(n.lines[0]); return x.at; }
  function box(on, name, run) { var c = btn('np-box', null, null, function (e) { e.stopPropagation(); run(); }); c.innerHTML = ICON.tick; c.setAttribute('role', 'checkbox'); c.setAttribute('aria-checked', on ? 'true' : 'false'); c.setAttribute('aria-label', name || T('Done')); return c; }
  function card(x) {
    var n = x.n, c = el('article', 'np-card'), first = N.line(n.lines[0]), h = raw('b', null, N.title(n) || T('No title')), items = n.lines.slice(1), max = look === 'tabs' ? 4 : 6; c.tabIndex = 0; c._n = n; c.style.setProperty('--fc', hue(x.f)); c.style.setProperty('--turn', turn(n.lines[0]) + 'deg');
    if (first.box) { var row = el('div', 'np-li head' + (first.done ? ' done' : '')); row.appendChild(box(first.done, N.title(n), function () { N.tick(n, 0); save(); draw(); })); row.appendChild(h); c.appendChild(row); } else c.appendChild(h);
    if (N.isList(n)) { var left = 0; items.forEach(function (l, i) { if (!l.trim()) return; var y = N.line(l), r = el('div', 'np-li' + (y.done ? ' done' : '')); if (i >= max) { left++; return; } if (y.box) r.appendChild(box(y.done, y.text, function () { N.tick(n, i + 1); save(); draw(); })); r.appendChild(raw('span', null, y.text)); c.appendChild(r); }); if (left) c.appendChild(raw('small', 'np-more', '+' + left)); }
    else if (items.length) c.appendChild(raw('p', null, N.body(n).join('\n').trim()));
    var foot = el('footer'); if (find.value.trim()) { foot.appendChild(el('i')); foot.appendChild(x.f ? raw('span', null, F[x.f].name) : el('span', null, 'General')); } if (N.isList(n)) { var bx = items.map(N.line).filter(function (y) { return y.box; }); foot.appendChild(raw('span', 'np-cnt', bx.filter(function (y) { return y.done; }).length + ' / ' + bx.length)); } if (when(n)) foot.appendChild(raw('time', null, when(n))); if (foot.firstChild) c.appendChild(foot);
    if (n === cur) c.setAttribute('aria-current', 'true');
    c.addEventListener('click', function () { if (!moved) open(n, c); }); c.addEventListener('keydown', function (e) { if (e.target === c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); open(n, c); } }); drag(c);
    return c;
  }
  function add() { if (at === 'draw') at = 0; var f = F[at], n = N.note(''); if (!f.notes.length) n.gap = 0; else n.gap = 1; f.notes.push(n); find.value = ''; if (!f.tail && at < F.length - 1) f.tail = 1; save(); open(n, null, true); }
  function where(n) { for (var i = 0; i < F.length; i++) if (F[i].notes.indexOf(n) >= 0) return i; return -1; }
  function take(n) { var f = where(n), k = f < 0 ? -1 : F[f].notes.indexOf(n); if (k >= 0) F[f].notes.splice(k, 1); return [f, k]; }
  function drop(n) {
    var from = take(n); if (from[0] < 0) return; save(); if (cur === n) cur = null; shut(); draw();
    say('The note is gone', 'Bring it back', function () { var f = F[from[0]] || F[0]; f.notes.splice(Math.min(from[1], f.notes.length), 0, n); save(); draw(); });
  }
  function move(n, i) { if (where(n) === i) return; take(n); if (!n.gap) n.gap = 1; F[i].notes.push(n); if (!F[i].tail && i < F.length - 1) F[i].tail = 1; save(); }

  // ───────────── one note, open ─────────────
  function grow(a) { a.style.height = 'auto'; a.style.height = a.scrollHeight + 2 + 'px'; }
  function editor(n) {
    var ed = el('section', 'np-ed'), bar = el('div', 'np-bar'), f = where(n), title = raw('textarea', 'np-title', N.title(n)), body; ed.style.setProperty('--fc', hue(f)); ed.setAttribute('aria-label', T('Note'));
    var pick = btn('np-in', null, 'Move to another folder', function () { menu(pick, n); }); pick.appendChild(el('i')); pick.appendChild(f ? raw('span', null, F[f].name) : el('span', null, 'General')); bar.appendChild(pick); if (when(n)) bar.appendChild(raw('time', null, when(n)));
    var tools = el('span', 'np-tools'), li = btn('np-t', null, 'A list to tick off', function () { N.toList(n, !N.isList(n)); save(); redo(); }), bin = btn('np-t', null, 'Delete the note', function () { drop(n); }), x = btn('np-t shut', null, 'Close', function () { shut(); });
    li.innerHTML = ICON.list; li.setAttribute('aria-pressed', N.isList(n) ? 'true' : 'false'); bin.innerHTML = ICON.bin; x.innerHTML = ICON.x; tools.appendChild(li); tools.appendChild(bin); tools.appendChild(x); bar.appendChild(tools); ed.appendChild(bar);
    title.rows = 1; title.placeholder = T('Title'); title.setAttribute('aria-label', T('Title')); title.addEventListener('input', function () { N.setTitle(n, title.value); grow(title); soon(); again(); });
    title.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); var b = ed.querySelector('.np-body, .np-li input'); if (b) b.focus(); } }); ed.appendChild(title);
    if (N.isList(n)) list(); else {
      body = raw('textarea', 'np-body', N.body(n).join('\n')); body.placeholder = T('Builds, codes, what to buy next… It saves by itself.'); body.setAttribute('aria-label', T('Text')); body.spellcheck = true; body.addEventListener('input', function () { N.setBody(n, body.value); grow(body); soon(); again(); }); ed.appendChild(body);
    }
    function redo() { var e = editor(n); ed.replaceWith(e); fit(e); again(); var i = e.querySelector('.np-li:last-of-type input, .np-body'); if (i) i.focus(); }
    function list() {
      n.lines.forEach(function (l, i) {
        if (!i || !l.trim()) return; var y = N.line(l), r = el('div', 'np-li' + (y.done ? ' done' : '')), inp = raw('input'); inp.type = 'text'; inp.value = y.text; inp.setAttribute('aria-label', T('Item'));
        r.appendChild(box(y.done, y.text, function () { N.tick(n, i); save(); redo(); }));
        inp.addEventListener('input', function () { y = N.line(n.lines[i]); y.text = inp.value; y.box = true; n.lines[i] = N.unline(y); soon(); again(); });
        inp.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); if (!inp.value.trim()) return; n.lines.splice(i + 1, 0, '[ ] '); soon(); step(i + 1); }
          else if (e.key === 'Backspace' && !inp.value) { e.preventDefault(); n.lines.splice(i, 1); soon(); step(i - 1); }
          else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); var all = [].slice.call(ed.querySelectorAll('.np-li input')), k = all.indexOf(inp) + (e.key === 'ArrowDown' ? 1 : -1); if (all[k]) all[k].focus(); }
        }); r.appendChild(inp); ed.appendChild(r);
      });
      var more = btn('np-plus', null, null, function () { n.lines.push('[ ] '); soon(); step(n.lines.length - 1); }); more.innerHTML = ICON.plus; more.appendChild(el('span', null, 'Item')); ed.appendChild(more);
      function step(i) { var e = editor(n), all; ed.replaceWith(e); fit(e); again(); all = e.querySelectorAll('.np-li input'); var k = n.lines.slice(1, i + 1).filter(function (l) { return l.trim(); }).length - 1; if (all[Math.max(0, k)]) all[Math.max(0, k)].focus(); }
    }
    return ed;
  }
  function fit(e) { e.querySelectorAll('textarea').forEach(grow); }
  function menu(b, n) {
    var m = el('div', 'np-menu'); m.setAttribute('role', 'menu');
    F.forEach(function (f, i) { var o = btn('np-in', null, null, function () { m.remove(); move(n, i); if (look === 'folders' && !find.value) at = i; else if (!find.value) at = i; draw(); reopen(n); }); o.setAttribute('role', 'menuitem'); o.style.setProperty('--fc', hue(i)); o.appendChild(el('i')); o.appendChild(i ? raw('span', null, f.name) : el('span', null, 'General')); o.setAttribute('aria-current', where(n) === i ? 'true' : 'false'); m.appendChild(o); });
    function out(e) { if (m.contains(e.target)) return; m.remove(); removeEventListener('pointerdown', out, true); } addEventListener('pointerdown', out, true);
    m.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); m.remove(); b.focus(); } }); b.parentNode.appendChild(m); m.firstChild.focus();
  }
  var over = null;
  function open(n, from, fresh) {
    flush(); cur = n; if (look === 'folders') { draw(); var here = page.querySelector('.np-ed'); if (fresh && here) here.querySelector('.np-title').focus(); return; }
    var r = from && from.getBoundingClientRect(); shut(true); over = el('div', 'np-over'); var ed = editor(n); over.appendChild(ed); over.addEventListener('pointerdown', function (e) { if (e.target === over) shut(); }); document.body.appendChild(over); fit(ed); draw();
    if (r && lively()) { var q = ed.getBoundingClientRect(); ed.animate([{ transform: 'translate(' + (r.left + r.width / 2 - q.left - q.width / 2) + 'px,' + (r.top + r.height / 2 - q.top - q.height / 2) + 'px) scale(' + Math.max(.3, r.width / q.width) + ')', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
    var t = ed.querySelector(fresh || !N.title(n) ? '.np-title' : '.np-body, .np-li input'); if (t && (fresh || !matchMedia('(pointer: coarse)').matches)) { t.focus({ preventScroll: true }); if (t.setSelectionRange && t.value) t.setSelectionRange(t.value.length, t.value.length); }
  }
  function reopen(n) { cur = n; if (!over) { draw(); return; } var ed = editor(n); over.replaceChildren(ed); fit(ed); }
  function shut(quiet) { if (over) { over.remove(); over = null; } if (quiet) return; flush(); if (cur && !N.title(cur) && !N.body(cur).join('').trim()) { take(cur); save(); } if (look !== 'folders') cur = null; draw(); } // an empty note isn't kept

  // ───────────── drawings ─────────────
  function drawings() {
    var g = el('div', 'np-grid np-draws'), n = btn('np-card np-new', null, null, function () { send({ t: 'drawings-open', id: null }); }); n.innerHTML = ICON.pen; n.appendChild(el('span', null, 'New drawing')); g.appendChild(n);
    (draws.list || []).forEach(function (d) { var b = btn('np-card np-pic', null, null, function () { send({ t: 'drawings-open', id: d.id }); }), im = el('span'); b.style.setProperty('--turn', turn(d.id) + 'deg'); if (d.thumb) im.style.backgroundImage = 'url("' + d.thumb + '")'; b.appendChild(im); b.appendChild(raw('b', null, d.title || new Date(d.updated).toLocaleDateString())); g.appendChild(b); });
    return g;
  }

  // ───────────── the page ─────────────
  function cards() {
    if (at === 'draw' && !find.value.trim()) return drawings();
    var g = el('div', 'np-grid'), all = shown(); g.appendChild(newOne());
    all.slice(0, 400).forEach(function (x) { g.appendChild(card(x)); });
    if (!all.length) g.appendChild(el('p', 'np-none', find.value.trim() ? 'Nothing here with these words' : 'Empty so far. “n” and a text in the bar adds a note too'));
    return g;
  }
  function newOne() { var b = btn('np-card np-new', null, null, add); b.innerHTML = ICON.plus; b.appendChild(el('span', null, 'New note')); return b; }
  /** Only the cards, while the open note is being typed in. */
  function again() { var old = page.querySelector('.np-grid'); if (!old) return; var y = old.scrollTop, g = cards(); old.replaceWith(g); g.scrollTop = y; var f = page.querySelector('.np-f[aria-pressed="true"] small'); if (f && at !== 'draw') f.textContent = F[at].notes.length; }
  function draw(fresh) {
    if (at !== 'draw' && !F[at]) at = 0;
    var old = page.querySelector('.np-grid'), y = old && !fresh ? old.scrollTop : 0, win = fresh ? 0 : scrollY;
    page.textContent = ''; page.style.setProperty('--fc', at === 'draw' ? 'var(--accent)' : hue(at)); page.classList.toggle('drawing', at === 'draw' && !find.value.trim()); page.classList.toggle('finding', !!find.value.trim()); page.appendChild(folders());
    var g = cards(); page.appendChild(g);
    if (look === 'folders' && !(at === 'draw' && !find.value.trim())) {
      if (!cur || where(cur) < 0) { cur = (shown()[0] || {}).n || null; var c = g.querySelectorAll('.np-card:not(.np-new)')[0]; if (c && cur) c.setAttribute('aria-current', 'true'); }
      if (cur) { var ed = editor(cur); page.appendChild(ed); fit(ed); } else page.appendChild(el('section', 'np-ed none'));
    }
    g.scrollTop = y; if (!fresh) scrollTo(0, win);
    if (fresh && lively()) g.animate([{ opacity: .3, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 160, easing: 'cubic-bezier(.2,.8,.2,1)' });
    var on = page.querySelector('.np-f[aria-pressed="true"]'); if (on && on.parentNode.scrollWidth > on.parentNode.clientWidth) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  // ───────────── a card can be taken to another place, or to another folder ─────────────
  var moved = false;
  function drag(c) {
    c.addEventListener('pointerdown', function (e) {
      if (e.button || e.target.closest('.np-box')) return; moved = false; if (find.value.trim()) return;
      var x0 = e.clientX, y0 = e.clientY, ghost = null, hot = null, hold = 0, ready = e.pointerType === 'mouse', id = e.pointerId;
      if (!ready) hold = setTimeout(function () { ready = true; start(x0, y0); }, 350);
      function start(x, y) {
        moved = true; var r = c.getBoundingClientRect(); ghost = c.cloneNode(true); ghost.className += ' np-ghost'; ghost.style.width = r.width + 'px'; ghost.style.height = r.height + 'px'; ghost.style.left = r.left + 'px'; ghost.style.top = r.top + 'px'; ghost._dx = x; ghost._dy = y; document.body.appendChild(ghost); c.classList.add('np-hole'); document.body.classList.add('np-moving'); try { c.setPointerCapture(id); } catch (x) {}
      }
      function go(e) {
        if (!ghost) { var far = Math.abs(e.clientX - x0) + Math.abs(e.clientY - y0); if (!ready) { if (far > 10) stop(); return; } if (far < 7) return; start(x0, y0); }
        e.preventDefault(); ghost.style.transform = 'translate(' + (e.clientX - ghost._dx) + 'px,' + (e.clientY - ghost._dy) + 'px) rotate(1.500deg)';
        var under = document.elementFromPoint(e.clientX, e.clientY), f = under && under.closest('.np-f[data-f]'), k = under && under.closest('.np-card'); if (f && f.dataset.f === 'draw') f = null;
        if (hot !== f) { if (hot) hot.classList.remove('hot'); hot = f; if (f) f.classList.add('hot'); }
        if (k && k !== c && k._n && k.parentNode === c.parentNode) { var all = [].slice.call(c.parentNode.children); if (all.indexOf(k) > all.indexOf(c)) k.after(c); else k.before(c); }
      }
      function stop(e) {
        clearTimeout(hold); removeEventListener('pointermove', go); removeEventListener('pointerup', stop); removeEventListener('pointercancel', stop); if (!ghost) return;
        ghost.remove(); ghost = null; c.classList.remove('np-hole'); document.body.classList.remove('np-moving'); if (hot) hot.classList.remove('hot');
        if (e && e.type === 'pointerup') { if (hot && +hot.dataset.f !== at) move(c._n, +hot.dataset.f); else { var order = [].map.call(c.parentNode.querySelectorAll('.np-card'), function (n) { return n._n; }).filter(Boolean).reverse(); if (order.length === F[at].notes.length) { F[at].notes = order; save(); } } }
        draw(); setTimeout(function () { moved = false; }, 0);
      }
      addEventListener('pointermove', go, { passive: false }); addEventListener('pointerup', stop); addEventListener('pointercancel', stop);
    });
    c.addEventListener('touchmove', function (e) { if (moved) e.preventDefault(); }, { passive: false }); c.addEventListener('contextmenu', function (e) { if (moved) e.preventDefault(); });
  }

  var note = null, noteT = 0;
  function say(text, label, run) { if (note) note.remove(); clearTimeout(noteT); note = el('div', 'np-say'); note.setAttribute('role', 'status'); note.appendChild(el('span', null, text)); if (label) note.appendChild(btn(null, label, null, function () { note.remove(); run(); })); document.body.appendChild(note); noteT = setTimeout(function () { note.remove(); }, 6000); }

  // ───────────── keys and messages ─────────────
  find.addEventListener('input', function () { if (look === 'folders') cur = null; draw(); });
  find.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var c = page.querySelector('.np-card:not(.np-new)'); if (c) c.click(); } });
  document.addEventListener('keydown', function (e) {
    var typing = /^(INPUT|TEXTAREA)$/.test(e.target.tagName);
    if (e.key === 'Escape' && over) { e.stopPropagation(); e.preventDefault(); shut(); return; }
    if (e.key === 'Escape' && typing) { e.stopPropagation(); e.preventDefault(); if (e.target === find && find.value) { find.value = ''; draw(); } else e.target.blur(); return; }
    if (typing || e.ctrlKey || e.altKey || e.metaKey) return;
    if (e.key === '/') { e.preventDefault(); find.focus(); } else if (e.code === 'KeyN') { e.preventDefault(); add(); }
  }, true);
  function take2(text) { // the file changed somewhere else: the start page, or a line from the bar
    text = String(text || '').replace(/\r\n?/g, '\n'); if (text === base) return;
    if (dirty) { N.arrived(base, text).forEach(function (l) { F[0].notes.push({ gap: F[0].notes.length ? 1 : 0, lines: [l] }); }); save(); draw(); return; }
    var i = cur ? where(cur) : -1, k = i >= 0 ? F[i].notes.indexOf(cur) : -1, was = cur ? cur.lines.join('\n') : ''; base = text; F = N.fold(text); cur = null;
    if (k >= 0) { var f = F[i], n = f && f.notes[k]; if (n && n.lines.join('\n') === was) cur = n; else F.some(function (f) { return f.notes.some(function (n) { if (n.lines.join('\n') === was) { cur = n; return true; } }); }); }
    if (over) { if (cur) reopen(cur); else { over.remove(); over = null; } } draw();
  }
  if (wv) wv.addEventListener('message', function (e) { var m = e.data; if (!m) return; if (m.t === 'notes') take2(m.text); else if (m.t === 'drawings') { draws = { list: m.list || [], total: m.total || 0 }; if (at === 'draw') draw(); else { var s = page.querySelector('.np-f.draw small'); if (s) s.textContent = draws.total; } } });

  if (window.SidearmScreens) { document.querySelector('.np-top').appendChild(SidearmScreens.button()); SidearmScreens.on(function (l) { look = l; if (over) { over.remove(); over = null; } if (base !== null) { flush(); draw(true); } }); }
  document.title = T('Notes'); send({ t: 'notes-get' });
  if (!wv) take2('');
})();
