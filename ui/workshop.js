/* 1.0, the Workshop (Майстерня): the start page's editor, on the page itself. Loaded by home.js when you press Edit.
   Blocks are dragged where they stand; a sheet at the bottom has the layouts, the blocks, the look, the fonts and the
   themes, or the styles of the block you picked. Everything changes at once and is kept at once; Ctrl + Z takes it back.
   The pictures in the sheet are the real blocks, drawn small. */
(function () {
  'use strict';
  var H = window.SidearmHome, L = window.SidearmLayout, B = window.SidearmBlocks, T = B.T, el = B.el, home = H.el, root = document.documentElement;
  var open = false, picked = null, tab = 'layout', past = [], next = [], sheet, pane, tabs, title, drag = null, folded = false;
  var TABS = [['layout', 'Layout'], ['blocks', 'Blocks'], ['look', 'Look'], ['color', 'Color'], ['fonts', 'Fonts'], ['theme', 'Theme'], ['icon', 'Icon'], ['screens', 'Screens']];
  var LAYOUTS = [['classic', 'Classic'], ['scene', 'Scene'], ['cockpit', 'Cockpit'], ['quiet', 'Quiet'], ['desk', 'Desk'], ['observatory', 'Observatory']];
  var ICON = {
    undo: '<path d="M9 7L4.5 11.5 9 16"/><path d="M5 11.5h9a5 5 0 0 1 0 10h-3" transform="translate(0 -2.5)"/>', redo: '<path d="M15 7l4.5 4.5L15 16"/><path d="M19 11.5h-9a5 5 0 0 0 0 10h3" transform="translate(0 -2.5)"/>',
    fold: '<path d="M6 9.5l6 6 6-6"/>', back: '<path d="M14.5 5.5L8 12l6.5 6.5"/>', up: '<path d="M12 19V6M6.5 11L12 5.5 17.5 11"/>', down: '<path d="M12 5v13M6.5 13l5.5 5.5 5.5-5.5"/>',
    beside: '<rect x="3.5" y="6" width="7.5" height="12" rx="1.5"/><rect x="13" y="6" width="7.5" height="12" rx="1.5"/>', apart: '<rect x="4" y="4.5" width="16" height="6" rx="1.5"/><rect x="4" y="13.5" width="16" height="6" rx="1.5"/>',
    away: '<path d="M6 6l12 12M18 6L6 18"/>', plus: '<path d="M12 5v14M5 12h14"/>', check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>'
  };
  function icon(paths) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + paths + '</svg>'; }
  function tool(name, text, click, cls) { var b = B.button('ws-tool ' + (cls || ''), null, text, click); b.innerHTML = icon(ICON[name]); b.setAttribute('aria-label', T(text)); return b; }
  function def(id) { return B.all[L.typeOf(id)]; }

  // ───────────── changes and their way back ─────────────
  // one step back is the page and the program's color together: whichever of them the step changed
  var Look = window.SidearmLook, tried = ''; // tried: night or day as it was, while the other one is only looked at
  function color() { var c = Look.load(); return { accent: c.accent || '', accent2: c.accent2 || '', tint: +c.tint || 0, grain: +c.grain || 0, tone: +c.tone || 0, paper: c.paper || '', wash: +c.wash || 0, day: tried || Look.own() }; } // day: Alpha's night or day
  function sameColor(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
  function now() { return { l: H.layout(), c: color() }; }
  function step(was) { past.push(was); if (past.length > 100) past.shift(); next = []; }
  function change(l) {
    if (L.same(l, H.layout())) { H.show(null); return false; }
    step(now()); H.commit(l); marks(); return true;
  }
  function tryColor(c) { var was = root.dataset.theme; Look.wear(root.dataset.skin, c.day); Look.apply(c); if (root.dataset.theme !== was) H.show(null); }
  function keepColor(c) {
    var was = color(), own = JSON.parse(JSON.stringify(c)), m; delete own.day; tried = '';
    if (sameColor(c, was)) { tryColor(c); return; }
    m = { t: 'home-look-set', look: own }; if (c.day !== was.day) { m.theme = c.day; try { localStorage.setItem('sidearm.theme', c.day); } catch (e) {} }
    Look.save(own); tryColor(c); H.post(m);
  }
  function paint(c) { var was = now(); if (sameColor(c, was.c)) { tried = ''; tryColor(c); return; } step(was); keepColor(c); marks(); }
  function undo(redo) {
    var a = redo ? next : past, b = redo ? past : next, to;
    if (!a.length) return;
    b.push(now()); to = a.pop(); keepColor(to.c); if (!L.same(to.l, H.layout())) H.commit(to.l);
    if (picked && !L.where(H.layout(), picked)) picked = null;
    marks(); fill();
  }
  function pick(id) { if (picked === id) { if (folded) fold(false); return; } picked = id; marks(); if (folded && id) fold(false); fill(); if (id) inSight(id); }

  // ───────────── what the editor puts on each block ─────────────
  function marks() {
    if (!open) return;
    home.querySelectorAll('.hrow').forEach(function (r) {
      var c = r.children, seam = r.querySelector('.ws-seam');
      var n = r.querySelectorAll('.cell').length;
      if (n === 2 && !seam) { seam = el('div', 'ws-seam'); seam.title = T('Drag to change the widths'); seam.appendChild(el('i')); r.insertBefore(seam, c[1]); }
      else if (n !== 2 && seam) seam.remove();
    });
    home.querySelectorAll('.cell').forEach(function (n) {
      var id = n.dataset.id, d = def(id);
      n.firstElementChild.inert = true;
      if (!n.querySelector('.ws-over')) {
        var o = el('div', 'ws-over'); o.tabIndex = 0; o.setAttribute('role', 'button');
        var g = el('span', 'ws-grip'); g.innerHTML = '<svg viewBox="0 0 24 10" aria-hidden="true"><circle cx="7" cy="2.5" r="1.4"/><circle cx="12" cy="2.5" r="1.4"/><circle cx="17" cy="2.5" r="1.4"/><circle cx="7" cy="7.5" r="1.4"/><circle cx="12" cy="7.5" r="1.4"/><circle cx="17" cy="7.5" r="1.4"/></svg>';
        o.appendChild(g); o.appendChild(el('span', 'ws-name', d.name)); o.appendChild(el('span', 'ws-sample', 'Sample'));
        n.appendChild(o);
        var x = tool('away', 'Put away', function () { away(id); }, 'ws-x'); n.appendChild(x);
      }
      n.querySelector('.ws-over').setAttribute('aria-label', T(d.name) + '. ' + T('Arrows move it, Enter opens its styles, Delete puts it away'));
      n.classList.toggle('picked', id === picked);
    });
    if (sheet) { sheet.querySelector('.ws-undo').disabled = !past.length; sheet.querySelector('.ws-redo').disabled = !next.length; }
  }
  function unmark() {
    home.querySelectorAll('.ws-over, .ws-x, .ws-seam').forEach(function (n) { n.remove(); });
    home.querySelectorAll('.cell').forEach(function (n) { n.classList.remove('picked', 'lifted'); });
    Object.keys(H.cells).forEach(function (id) { var c = H.cells[id].el; c.firstElementChild.inert = false; c.querySelectorAll('.ws-over, .ws-x').forEach(function (n) { n.remove(); }); });
  }
  function away(id) { if (picked === id) picked = null; change(L.take(H.layout(), id)); fill(); }
  function add(type) {
    var l = H.layout(), id = def(type).many ? L.freeId(l, type) : type;
    if (picked && L.where(l, picked)) l = L.put(l, id, { after: picked }, B.all); else l = L.put(l, id, { end: true }, B.all);
    picked = id; change(l); marks(); fill(); inSight(id, true);
  }
  function inSight(id, flash) {
    var c = H.cells[id]; if (!c) return;
    var r = c.el.getBoundingClientRect(), bottom = innerHeight - sheet.offsetHeight - 16, by = 0;
    if (r.top < 40) by = r.top - 40; else if (r.bottom > bottom) by = Math.min(r.bottom - bottom, r.top - 40);
    if (by) scrollBy({ top: by, behavior: H.moves() ? 'smooth' : 'auto' });
    if (flash && H.moves()) c.el.querySelector('.ws-over').animate([{ boxShadow: '0 0 0 6px rgba(var(--accent-rgb), .5)' }, { boxShadow: '0 0 0 14px rgba(var(--accent-rgb), 0)' }], { duration: 500 });
  }

  // ───────────── dragging ─────────────
  /* A mouse lifts a block as soon as it moves. A finger drags the grip at once, or anywhere on the block after a short
     hold, so a quick swipe still scrolls the page. While a block is in the hand the others make room for it: the page
     shows the layout as it would be, and letting go keeps it. */
  var press = null, let0 = 0; // let0: when something was last let go (the click that follows isn't one)
  function down(e) {
    if (e.button || press || drag) return;
    var t = e.target.closest('.ws-over, .ws-seam, .ws-card[data-type]');
    if (!t) return;
    if (t.classList.contains('ws-seam')) { seamDown(e, t); return; }
    var fromSheet = t.classList.contains('ws-card'), id = fromSheet ? null : t.parentElement.dataset.id;
    press = { x: e.clientX, y: e.clientY, id: id, type: fromSheet ? t.dataset.type : null, from: fromSheet ? t : t.parentElement, pointer: e.pointerId, touch: e.pointerType === 'touch', grip: !!e.target.closest('.ws-grip') };
    if (press.touch && !press.grip) press.hold = setTimeout(function () { if (press && !drag) lift(press.x, press.y); }, 260);
  }
  function move(e) {
    if (seam) { seamMove(e); return; }
    if (drag) { if (e.pointerId === drag.pointer) carry(e.clientX, e.clientY); return; }
    if (!press || e.pointerId !== press.pointer) return;
    var dx = e.clientX - press.x, dy = e.clientY - press.y;
    if (Math.abs(dx) + Math.abs(dy) < 6) return;
    if (press.touch && !press.grip) { drop0(); return; } // the finger went before the hold was over: that's a scroll
    if (press.type && Math.abs(dx) > Math.abs(dy) * 1.2) { drop0(); return; } // along the row of cards: that's a scroll too
    lift(e.clientX, e.clientY);
  }
  function drop0() { if (press) clearTimeout(press.hold); press = null; }
  function up(e) {
    if (seam) { seamUp(); return; }
    if (drag) { if (e.pointerId === drag.pointer) letGo(); return; }
    if (!press) return;
    var p = press; drop0();
    if (p.id && e.type === 'pointerup') pick(p.id);
  }
  function lift(x, y) {
    var p = press; clearTimeout(p.hold); press = null;
    var l = H.layout(), id = p.id || (def(p.type).many ? L.freeId(l, p.type) : p.type), r = p.from.getBoundingClientRect(), ghost;
    if (p.type) { ghost = p.from.querySelector('.ws-pic').cloneNode(true); r = p.from.querySelector('.ws-pic').getBoundingClientRect(); }
    else { ghost = p.from.cloneNode(true); ghost.querySelectorAll('.ws-x').forEach(function (n) { n.remove(); }); ghost.querySelectorAll('[id]').forEach(function (n) { n.removeAttribute('id'); }); }
    var hold = el('div', 'ws-ghost'); // a small copy of .home around the block, so it looks the same outside it
    hold.appendChild(p.type ? ghost : dress(ghost));
    hold.style.width = r.width + 'px'; hold.style.height = r.height + 'px'; hold.style.left = r.left + 'px'; hold.style.top = r.top + 'px';
    var k = p.type ? 1 : Math.min(1.02, 260 / r.height, 340 / r.width); // a large block gets smaller in the hand, or it hides where it goes
    hold.style.setProperty('--small', k.toFixed(3));
    hold.style.transformOrigin = (x - r.left) + 'px ' + (y - r.top) + 'px';
    document.body.appendChild(hold);
    drag = { id: id, isNew: !!p.type, pointer: p.pointer, x: x, y: y, sx: x, sy: y, ghost: hold, now: L.take(l, id), spec: null, raf: 0 };
    root.classList.add('ws-dragging');
    sheet.classList.add('drop'); sheet.querySelector('.ws-bin span').textContent = T(p.type ? 'Let go here to leave it out' : 'Let go here to put it away');
    if (!p.type) { p.from.classList.add('lifted'); drag.now = l; }
    try { document.body.setPointerCapture(p.pointer); } catch (e) {}
    if (navigator.vibrate && p.touch) try { navigator.vibrate(8); } catch (e) {}
    loop();
  }
  function carry(x, y) { drag.x = x; drag.y = y; }
  function loop() {
    if (!drag) return;
    drag.ghost.style.translate = (drag.x - drag.sx) + 'px ' + (drag.y - drag.sy) + 'px';
    var top = sheet.getBoundingClientRect().top, over = drag.y > top; // over the sheet: put it away
    if (!over) { var by = drag.y < 56 ? drag.y - 56 : drag.y > top - 56 ? drag.y - top + 56 : 0; if (by) scrollBy(0, by / 5); }
    sheet.classList.toggle('over', over);
    aim(over);
    drag.raf = requestAnimationFrame(loop);
  }
  /** Where the block would go: beside a block near its left or right side, else above or below it. */
  function aim(over) {
    var base = H.layout(), l = drag.now;
    if (over) l = L.take(base, drag.id);
    else {
      var o = home.getBoundingClientRect(), x = drag.x - o.left, y = drag.y - o.top, spec = null, best = 1e9;
      var cells = [].slice.call(home.querySelectorAll('.cell'));
      for (var i = 0; i < cells.length; i++) {
        var n = cells[i], p = H.spot(n), w = n.offsetWidth, h = n.offsetHeight, id = n.dataset.id;
        var inside = y >= p.y - 1 && y <= p.y + h + 1 && x >= p.x - 12 && x <= p.x + w + 12;
        if (id === drag.id) { if (inside) return; continue; } // over its own place: nothing to change
        if (inside) {
          var rel = (x - p.x) / w, pair = L.where(drag.now, id).of === 2, solo = def(id).solo || def(drag.id).solo;
          var mate = pair && L.where(drag.now, drag.id) && L.where(drag.now, drag.id).row === L.where(drag.now, id).row;
          var edge = Math.min(24, h * .2);
          if (!solo && mate && y > p.y + edge && y < p.y + h - edge) spec = rel < .5 ? { left: id } : { right: id };
          else if (!solo && !pair && rel < .3 && w > 200) spec = { left: id };
          else if (!solo && !pair && rel > .7 && w > 200) spec = { right: id };
          else spec = y < p.y + h / 2 ? { before: id } : { after: id };
          break;
        }
        var far = y < p.y ? p.y - y : y > p.y + h ? y - p.y - h : 0; // between the rows, or beside the page
        if (far < best) { best = far; drag.near = y < p.y + h / 2 ? { before: id } : { after: id }; }
      }
      if (!cells.length) spec = { end: true };
      if (!spec) { if (L.where(drag.now, drag.id) && best < 40) return; spec = drag.near; }
      if (!spec) return;
      l = L.put(L.where(drag.now, drag.id) ? drag.now : base, drag.id, spec, B.all);
    }
    if (L.same(l, drag.now)) return;
    drag.now = l; H.show(l); marks();
    var c = H.cells[drag.id]; if (c) c.el.classList.toggle('lifted', !!L.where(l, drag.id));
  }
  function letGo(cancel) {
    var d = drag; drag = null; let0 = Date.now(); cancelAnimationFrame(d.raf);
    root.classList.remove('ws-dragging'); sheet.classList.remove('drop', 'over');
    var end = function () { d.ghost.remove(); var c = H.cells[d.id]; if (c) c.el.classList.remove('lifted'); };
    if (cancel) { H.show(null); marks(); end(); fill(); return; }
    var there = !!L.where(d.now, d.id);
    if (there) picked = d.id; else if (picked === d.id) picked = null;
    if (!change(d.now)) marks();
    fill();
    var c = there && H.cells[d.id];
    if (!H.moves()) { end(); return; }
    var g = d.ghost.getBoundingClientRect(), t = c ? c.el.getBoundingClientRect() : { left: g.left, top: g.top + 60, width: g.width };
    var a = d.ghost.animate([{ opacity: 1 }, { translate: (d.x - d.sx + t.left - g.left) + 'px ' + (d.y - d.sy + t.top - g.top) + 'px', scale: '1', rotate: '0deg', opacity: c ? .6 : 0 }], { duration: 170, easing: 'cubic-bezier(.2,.8,.2,1)' });
    a.onfinish = a.oncancel = end;
  }

  // the seam between two blocks: a third, a half, two thirds
  var seam = null;
  function seamDown(e, t) {
    var r = t.parentElement; seam = { row: r, id: r.querySelector('.cell').dataset.id, now: H.layout() };
    root.classList.add('ws-seaming'); t.classList.add('on'); e.preventDefault();
    try { document.body.setPointerCapture(e.pointerId); } catch (x) {}
  }
  function seamMove(e) {
    var b = seam.row.getBoundingClientRect(), l = L.share(seam.now, seam.id, (e.clientX - b.left) / b.width * 100);
    if (!L.same(l, seam.now)) { seam.now = l; H.show(l); }
  }
  function seamUp() { var s = seam; seam = null; let0 = Date.now(); root.classList.remove('ws-seaming'); home.querySelectorAll('.ws-seam.on').forEach(function (n) { n.classList.remove('on'); }); change(s.now); fill(); }

  // ───────────── pictures: the real blocks, drawn small ─────────────
  function sample() { // yours where there is something, made up where there isn't
    var d = H.data, o = B.samples();
    Object.keys(o).forEach(function (k) { if (!B.none(k, d)) o[k] = d[k]; });
    if (!o.raven.title) o.raven = Object.assign({}, o.raven, { title: d.raven && d.raven.title });
    if (o.pins === d.pins) o.pins = d.pins.slice(0, 6);
    if (o.notes === d.notes) o.notes = d.notes.slice(0, 400);
    if (o.drawings === d.drawings) o.drawings = { list: d.drawings.list.slice(0, 5), total: d.drawings.total };
    o.mem = d.mem || 412; o.manual = d.manual; o.ownDrawings = true;
    return o;
  }
  var pics = null; // one set of sample data per filling of the sheet
  function dress(node, l) { // a copy of .home around something, with the page's look
    var h = home.cloneNode(false), k = (l || H.layout()).look; h.removeAttribute('id'); h.className = 'home'; h.style.minHeight = '';
    h.dataset.frame = k.frame; h.dataset.gap = k.gap; h.appendChild(node); return h;
  }
  function small(id, l, w) {
    var s = H.settings(l, id), d = def(id), c = el('div', 'cell'), box = el('section'); c.appendChild(box); c.style.width = w ? w + 'px' : ''; B.tint(c, s.accent);
    d.make(box, { data: pics || (pics = sample()), post: function () {}, mini: true }).draw(s.style, s.opt);
    c.querySelectorAll('[id]').forEach(function (n) { n.removeAttribute('id'); });
    return c;
  }
  function picture(node, w, cls) { // node, drawn w px wide, made to fit its frame by scale (after it's on the page)
    var f = el('span', 'ws-pic ' + (cls || '')), i = el('span', 'ws-in nt'); i.style.width = w + 'px'; i.inert = true; i.appendChild(node); f.appendChild(i); f.setAttribute('aria-hidden', 'true');
    return f;
  }
  function fitPictures() {
    pane.querySelectorAll('.ws-pic').forEach(function (f) {
      var i = f.firstChild; if (!i.classList.contains('ws-in')) return;
      var w = i.offsetWidth, h = i.offsetHeight, k = f.classList.contains('page') ? f.clientWidth / w : Math.min((f.clientWidth - 14) / w, (f.clientHeight - 14) / Math.max(1, h), .8);
      i.style.transform = 'translate(-50%, -50%) scale(' + k.toFixed(4) + ')';
      if (f.classList.contains('page')) { i.style.transform = 'scale(' + k.toFixed(4) + ')'; i.style.height = f.clientHeight / k + 'px'; }
    });
  }
  function pageOf(l) { // a whole page in small
    var h = dress(el('i'), l); h.textContent = '';
    l.rows.forEach(function (r) {
      var row = el('div', 'hrow');
      r.b.forEach(function (id, i) { var c = small(id, l); c.style.flexGrow = r.b.length === 2 ? (i ? 100 - r.r : r.r) : 1; row.appendChild(c); if (L.typeOf(id) === 'air' && H.settings(l, id).style === 'fill') { row.classList.add('fill'); h.classList.add('has-fill'); } });
      h.appendChild(row);
    });
    if (!(l.rows[0] && l.rows[0].b[0] === 'emblem')) h.classList.add('lead');
    return h;
  }

  // ───────────── the sheet ─────────────
  function card(name, pic, on, click, look) {
    var b = B.button('ws-card', null, null, click); if (pic) b.appendChild(pic); b.appendChild(el('span', 'ws-cap', name));
    b.setAttribute('aria-pressed', on ? 'true' : 'false');
    if (look) preview(b, look);
    return b;
  }
  /** With a mouse, what a card would do shows on the page while the pointer is on it. */
  var peek = 0, px = -1, py = -1;
  window.addEventListener('pointermove', function (e) { px = e.clientX; py = e.clientY; }, true);
  function preview(node, make, show) { // show: how, when it isn't the layout that changes (null = back to what is kept)
    show = show || function (x) { H.show(x); marks(); };
    node.addEventListener('pointerenter', function (e) { if (e.clientX === px && e.clientY === py) return; /* the sheet was filled again under a still pointer */ if (e.pointerType === 'mouse' && !drag && !press) { clearTimeout(peek); peek = setTimeout(function () { if (!drag) show(make()); }, 120); } });
    node.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse' && !drag) { clearTimeout(peek); peek = setTimeout(function () { if (!drag && open) show(null); }, 60); } });
  }
  function apply(l) { clearTimeout(peek); change(l); marks(); fill(true); }
  function rail() { var r = el('div', 'ws-rail'); slideWith(r); return r; }
  function slideWith(r) { r.addEventListener('wheel', function (e) { if (r.scrollWidth > r.clientWidth && Math.abs(e.deltaY) > Math.abs(e.deltaX)) { r.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false }); }
  function seg(name, list, value, click, look) {
    var w = el('div', 'ws-field'), s = el('div', 'ws-seg'); w.appendChild(el('span', 'ws-lab', name));
    s.setAttribute('role', 'group'); s.setAttribute('aria-label', T(name));
    list.forEach(function (x) { var b = B.button('', x[1], null, function () { click(x[0]); }); b.setAttribute('aria-pressed', x[0] === value ? 'true' : 'false'); if (look) preview(b, function () { return look(x[0]); }); s.appendChild(b); });
    w.appendChild(s); return w;
  }

  /** Swatches: the first gives back what it was without a color, the last is any color. set(color or '') makes the layout. */
  function swatches(now, usual, any0, set, done, show, list) {
    show = show || function (x) { H.show(x); marks(); };
    var inks = el('span', 'ws-inks'), any = el('label', 'ws-ink any'), pick = el('input');
    list = list || B.accents;
    [''].concat(list).forEach(function (c) {
      var b = B.button('ws-ink' + (c ? '' : ' auto'), null, c ? null : usual, function () { done(set(c)); }); if (c) { b.style.setProperty('--ink', c); b.setAttribute('aria-label', T('Color') + ' ' + c); }
      b.setAttribute('aria-pressed', now === c ? 'true' : 'false'); preview(b, function () { return set(c); }, show); inks.appendChild(b);
    });
    any.title = T('Any color'); pick.type = 'color'; pick.value = now || any0; pick.setAttribute('aria-label', T('Any color')); any.classList.toggle('on', !!now && list.indexOf(now) < 0);
    pick.addEventListener('input', function () { show(set(pick.value)); }); pick.addEventListener('change', function () { done(set(pick.value)); });
    any.appendChild(pick); inks.appendChild(any); return inks;
  }
  /** The accent as the icon wears it: a deep one is lifted, as in src/ThemeIcon.cs. */
  function brighter(hex) {
    var n = parseInt(hex.slice(1), 16), c = [n >> 16, n >> 8 & 255, n & 255], l = (Math.max.apply(null, c) + Math.min.apply(null, c)) / 510, k = l > 0 && l < .5 ? .5 / l : 1;
    return 'rgb(' + c.map(function (v) { return Math.min(255, Math.round(v * k)); }).join() + ')';
  }
  /** The program's icon: the theme's own, or any of them, and where Windows shows it. The crosshair takes a color. */
  function icons(theme, box) {
    var k = H.layout().look, r = rail(), set = function (key, v) { return L.look(H.layout(), key, v); }, bar = el('div', 'ws-taskbar');
    var accent = getComputedStyle(root).getPropertyValue('--accent').trim();
    var face = function (id, ink) {
      var n = el('span', 'ws-ic'), i; if (id === 'cross') { n.innerHTML = B.cross; n.style.color = ink || (/^#[0-9a-f]{6}$/i.test(accent) ? brighter(accent) : accent); }
      else { i = el('img'); i.src = 'icons/' + id + '.webp'; i.alt = ''; n.appendChild(i); } return n;
    };
    var windows = function (l) { // a piece of the taskbar with the icon as it would be
      var g = (l || H.layout()).look, id = g.icon || theme.icon, d = new Date(), tm = B.raw('span', 'ws-clock', ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2)), app = el('span', 'ws-app'), tray = el('span', 'ws-tray');
      bar.textContent = ''; bar.setAttribute('aria-hidden', 'true'); app.appendChild(face(id, g.ink)); app.appendChild(B.raw('span', null, 'Sidearm')); tray.appendChild(el('i')); tray.appendChild(el('i')); tray.appendChild(face(id, g.ink)); bar.appendChild(app); bar.appendChild(tray); bar.appendChild(tm);
    };
    var now = k.icon || theme.icon;
    B.icons.forEach(function (x) {
      var make = function () { return set('icon', x[0] === theme.icon ? '' : x[0]); }, b = B.button('ws-face', null, x[1], function () { apply(make()); });
      b.appendChild(face(x[0], k.ink)); b.setAttribute('aria-label', T(x[1])); b.setAttribute('aria-pressed', x[0] === now ? 'true' : 'false'); preview(b, make, windows); r.appendChild(b);
    });
    if (now === 'cross') r.appendChild(swatches(k.ink, 'The main color', '#cf3f3f', function (c) { return set('ink', c); }, apply, windows));
    windows(); box.appendChild(r); box.appendChild(bar);
  }

  var FILL = {
    layout: function () {
      var r = rail(), l = H.layout(), on = L.presetOf(l);
      LAYOUTS.forEach(function (x) {
        var make = function () { var p = L.preset(x[0], H.layout()); return L.wear(p, p.look.theme, B.stylesOf()); };
        r.appendChild(card(x[1], picture(pageOf(make()), 520, 'page'), on === x[0], function () { picked = null; apply(make()); scrollTo({ top: 0 }); }, make));
      });
      var own = el('div', 'ws-note'); own.appendChild(el('b', null, on ? 'Make it yours' : 'This one is yours'));
      own.appendChild(el('span', null, 'Drag a block to move it. Hold it at the left or right side of another one, and they stand side by side.'));
      r.appendChild(own); pane.appendChild(r);
    },
    blocks: function () {
      var r = rail(), l = H.layout(), have = L.ids(l);
      var here = function (t) { return have.indexOf(t) >= 0 && !B.all[t].many; };
      B.order.slice().sort(function (a, b) { return here(a) - here(b); }).forEach(function (t) {
        var d = B.all[t], b = card(d.name, picture(t === 'air' ? art('air', 'big') : dress(small(t, l)), t === 'air' ? 60 : 320), false, function () { if (here(t)) pick(t); else add(t); });
        b.dataset.type = t; b.title = T(d.about); b.removeAttribute('aria-pressed');
        if (here(t)) { b.classList.add('here'); delete b.dataset.type; }
        var m = el('i', 'ws-badge'); m.innerHTML = icon(here(t) ? ICON.check : ICON.plus); b.querySelector('.ws-pic').appendChild(m);
        r.appendChild(b);
      });
      pane.appendChild(r);
    },
    look: function () {
      var l = H.layout(), k = l.look, theme = B.themes[k.theme] || B.themes.alpha, f = el('div', 'ws-form');
      var one = function (key) { return function (v) { apply(L.look(H.layout(), key, v)); }; }, see = function (key) { return function (v) { return L.look(H.layout(), key, v); }; };
      f.appendChild(seg('Blocks', [['solid', 'Solid'], ['glass', 'Glass'], ['outline', 'Outline'], ['corners', 'Brackets'], ['none', 'None']], k.frame, one('frame'), see('frame')));
      var bw = el('div', 'ws-field'), br = rail(), now = k.back || theme.backs[0][0]; bw.appendChild(el('span', 'ws-lab', 'Backdrop'));
      theme.backs.forEach(function (x) { var b = B.button('ws-auto', x[1], null, function () { one('back')(x[0]); }); b.setAttribute('aria-pressed', x[0] === now ? 'true' : 'false'); preview(b, function () { return see('back')(x[0]); }); br.appendChild(b); });
      bw.appendChild(br); f.appendChild(bw);
      var lw = el('div', 'ws-field'), lr = rail(); lw.appendChild(el('span', 'ws-lab', 'Live backdrop'));
      B.live.forEach(function (x) { var b = B.button('ws-auto', x[1], null, function () { if (H.layout().look.back === x[0]) window.SidearmLive.again(); else one('back')(x[0]); }); b.dataset.live = x[0]; b.setAttribute('aria-pressed', x[0] === now ? 'true' : 'false'); preview(b, function () { return see('back')(x[0]); }); lr.appendChild(b); });
      lw.appendChild(lr); f.appendChild(lw);
      if (theme.fx) f.appendChild(seg(theme.fx, [[true, 'On'], [false, 'Off']], k.fx, one('fx'), see('fx')));
      f.appendChild(seg('Spacing', [['tight', 'Tight'], ['normal', 'Usual'], ['roomy', 'Roomy']], k.gap, one('gap'), see('gap')));
      var w = el('div', 'ws-field'), s = el('input'), v = B.raw('span', 'ws-val'), auto = B.button('ws-auto', 'From the theme', null, function () { apply(L.look(H.layout(), 'round')); });
      w.appendChild(el('span', 'ws-lab', 'Corners')); s.type = 'range'; s.min = 0; s.max = 28; s.value = k.round < 0 ? 12 : k.round; s.setAttribute('aria-label', T('Corners')); v.textContent = s.value; s.id = 'wsRound';
      s.addEventListener('input', function () { v.textContent = s.value; H.show(L.look(H.layout(), 'round', +s.value), false); marks(); });
      s.addEventListener('change', function () { change(L.look(H.layout(), 'round', +s.value)); auto.setAttribute('aria-pressed', 'false'); });
      auto.setAttribute('aria-pressed', k.round < 0 ? 'true' : 'false');
      w.appendChild(s); w.appendChild(v); w.appendChild(auto); f.appendChild(w);
      pane.appendChild(f);
    },
    fonts: function () {
      var f = el('div', 'ws-form'), k = H.layout().look;
      [['head', 'Headings'], ['text', 'Text'], ['digits', 'Clock digits']].forEach(function (role) {
        var w = el('div', 'ws-field'), r = rail(); w.appendChild(el('span', 'ws-lab', role[1]));
        B.fonts.forEach(function (x) {
          var set = function () { return L.look(H.layout(), role[0], x[0]); }, b = B.button('ws-font', x[0] ? null : x[1], null, function () { apply(set()); });
          if (x[0]) b.appendChild(B.raw('span', null, role[0] === 'digits' ? '21:47' : x[1]));
          b.style.fontFamily = x[2]; b.title = T(x[1]); b.setAttribute('aria-pressed', k[role[0]] === x[0] ? 'true' : 'false'); preview(b, set); r.appendChild(b);
        });
        w.appendChild(r); f.appendChild(w);
      });
      pane.appendChild(f);
    },
    theme: function () {
      var r = rail(), k = H.layout().look;
      Object.keys(B.themes).forEach(function (id) {
        var t = B.themes[id], set = function () { return L.wear(H.layout(), id, B.stylesOf()); };
        Look.fetchSkin(id);
        (id === 'alpha' ? ['dark', 'light'] : ['']).forEach(function (day) { // Alpha has a night and a day
          var pic = picture(pageOf(set()), 520, 'page'), on = k.theme === id && (!day || day === Look.own()), c; pic.classList.add('skin-' + id); pic.dataset.back = t.backs[0][0]; if (day === 'light') pic.classList.add('day');
          c = card(day ? (day === 'light' ? 'Alpha, day' : 'Alpha, night') : t.name, pic, on, function () {
            if (!day || day === Look.own()) { apply(set()); return; }
            var was = now(), n = color(), l = set(); n.day = day; clearTimeout(peek); step(was); if (!L.same(l, H.layout())) H.commit(l); keepColor(n); marks(); fill(true);
          }, set); if (day) c.dataset.day = day; r.appendChild(c);
        });
      });
      var t = B.themes[k.theme] || B.themes.alpha, n = el('div', 'ws-note'); n.appendChild(el('b', null, t.name)); n.appendChild(el('span', null, t.about)); r.appendChild(n); // about the one that's on
      pane.appendChild(r);
    },
    // the color of the whole program: the same settings as in Settings → Look, on top of any theme
    color: function () {
      var f = el('div', 'ws-form ws-colors'), c = color(), l = H.layout(), own = Object.keys(l.blocks).filter(function (id) { return l.blocks[id].accent && L.where(l, id); });
      var set = function (key, v) { var n = color(); n[key] = v; return n; }, show = function (x) { if (x && !tried) tried = Look.own(); if (!x) { x = color(); tried = ''; } tryColor(x); }, done = function (x) { clearTimeout(peek); paint(x); fill(true); };
      var row = function (name, about, body) { var w = el('div', 'ws-field'), n = el('span', 'ws-lab', name); n.title = T(about); w.appendChild(n); body.forEach(function (x) { w.appendChild(x); }); f.appendChild(w); return w; };
      var inks = function (key, usual, any0) { var r = rail(); r.dataset.key = key; r.appendChild(swatches(c[key], usual, any0, function (v) { return set(key, v); }, done, show)); return r; };
      var slide = function (key, name) {
        var s = el('input'), v = B.raw('span', 'ws-val', String(c[key])); s.type = 'range'; s.min = 0; s.max = 100; s.step = 5; s.value = c[key]; s.setAttribute('aria-label', T(name));
        s.addEventListener('input', function () { v.textContent = s.value; show(set(key, +s.value)); }); s.addEventListener('change', function () { paint(set(key, +s.value)); }); return [s, v];
      };
      // two colors that go well together, one click; the slope is seen at once, so the choice is too
      var both = function (n) { if (n.accent2) { if (!n.tint) n.tint = 45; if (!n.wash) n.wash = 45; } return n; }, ready = rail(), base = el('div', 'ws-seg'), alpha = l.look.theme === 'alpha', bars = el('div', 'ws-bars'), strip = el('div', 'ws-strip');
      Look.presets.forEach(function (p) {
        if (!p[2]) return; var set2 = function () { var n = color(); n.accent = p[1]; n.accent2 = p[2]; return both(n); }, b = B.button('ws-pair', null, p[0], function () { done(set2()); });
        b.style.background = 'linear-gradient(135deg in oklab, ' + p[1] + ' 18%, ' + p[2] + ' 82%)'; b.setAttribute('aria-label', T(p[0])); b.setAttribute('aria-pressed', c.accent === p[1] && c.accent2 === p[2] ? 'true' : 'false'); preview(b, set2, show); ready.appendChild(b);
      });
      if (alpha) {
        [['dark', 'Night'], ['light', 'Day']].forEach(function (x) { var b = B.button('', x[1], null, function () { done(set('day', x[0])); }); b.dataset.day = x[0]; b.setAttribute('aria-pressed', c.day === x[0] ? 'true' : 'false'); preview(b, function () { return set('day', x[0]); }, show); base.appendChild(b); });
        base.title = T('Light or dark, for Alpha');
      }
      var papers = rail(); papers.dataset.key = 'paper'; papers.appendChild(swatches(c.paper, 'The main color', '#3a5f8a', function (v) { var n = set('paper', v); if (v && !n.tone) n.tone = 70; return n; }, done, show, ['#8a8a8a', '#3f6fb0', '#2f8f86', '#4f8a4a', '#b0823f', '#b0563f', '#a8486e', '#7a58b8']));
      row('Page', 'The backdrop, the cards and the lines. Words stay as easy to read', alpha ? [base, papers] : [papers]);
      row('Pairs', 'Two colors that flow into each other', [ready]);
      row('Main', 'Buttons, marks and everything chosen, in all of Sidearm, and the edge of the window', [inks('accent', 'The color of the theme', '#d4a24c')]);
      row('Second', 'Small marks, the headings of Military, and the other end of the gradient', [function () { var r = rail(); r.appendChild(swatches(c.accent2, 'The color of the theme', '#8fb35a', function (v) { return both(set('accent2', v)); }, done, show)); return r; }()]);
      row('Page color', 'How much of its color the page takes: the backdrop, the cards and the lines', slide('tone', 'Page color'));
      row('Gradient', 'How strongly both colors flow over the start page', slide('wash', 'Gradient'));
      row('Strip', 'How much of your colors the strip at the top takes', slide('tint', 'Strip'));
      row('Grain', 'Fine film grain over the pages of Sidearm', slide('grain', 'Grain'));
      [].slice.call(f.children, -4).forEach(function (x) { bars.appendChild(x); }); f.appendChild(bars);
      strip.setAttribute('aria-hidden', 'true'); strip.appendChild(el('i')); strip.appendChild(B.raw('b', null, 'Sidearm')); strip.appendChild(el('span', null, 'The strip at the top')); f.appendChild(strip); // the page has no strip of its own to look at
      var note = el('div', 'ws-tell');
      note.appendChild(el('span', null, 'For the whole program, over any theme.'));
      if (own.length) { note.appendChild(el('span', null, own.length === 1 ? 'One block has a color of its own.' : 'Some blocks have colors of their own.')); note.appendChild(B.button('ws-link', 'Take them off', null, function () { var n = H.layout(); own.forEach(function (id) { n = L.set(n, id, 'accent', null); }); apply(n); })); }
      f.appendChild(note); pane.appendChild(f);
    },
    // two different things, side by side, so it's clear which is which: the picture on this page, and the program's icon in Windows
    icon: function () {
      var l = H.layout(), there = !!L.where(l, 'emblem'), s = H.settings(l, 'emblem'), t = B.themes[l.look.theme] || B.themes.alpha, two = el('div', 'ws-two'), a = el('section'), b = el('section'), r = rail();
      a.appendChild(el('b', null, 'On this page')); a.appendChild(el('small', null, 'The large picture of the emblem. Nothing changes in Windows'));
      if (there) def('emblem').opts[0][3].forEach(function (x) {
        var put = function () { var n = H.layout(); return L.set(n, 'emblem', 'mark', x[0] === B.usual(def('emblem').opts[0], 'emblem', n.look.theme) ? null : x[0]); }, n = B.button('ws-face', null, x[1], function () { apply(put()); });
        n.innerHTML = B.marks[x[0]]; n.setAttribute('aria-label', T(x[1])); n.setAttribute('aria-pressed', s.opt.mark === x[0] ? 'true' : 'false'); preview(n, put); r.appendChild(n);
      });
      if (there && def('emblem').opts[0][4].indexOf(s.style) < 0) r.appendChild(el('span', 'ws-none', 'This style of the emblem has no picture'));
      if (!there) r.appendChild(B.button('ws-auto', 'Put the emblem on the page', null, function () { tab = 'icon'; apply(L.put(H.layout(), 'emblem', { before: H.layout().rows.length ? H.layout().rows[0].b[0] : '' }, B.all)); }));
      a.appendChild(r);
      b.appendChild(el('b', null, 'The program in Windows')); b.appendChild(el('small', null, 'The taskbar, the tray by the clock, the window')); icons(t, b);
      two.appendChild(a); two.appendChild(b); pane.appendChild(two);
    },
    block: function () {
      var id = picked, l = H.layout(), d = def(id), s = H.settings(l, id), w = L.where(l, id), bar = el('div', 'ws-acts'), near = L.neighbour(l, id, B.all);
      var go = function (n) { change(n); marks(); fill(true); inSight(id); };
      bar.appendChild(tool('up', 'Up', function () { go(L.step(H.layout(), id, 'up', B.all)); })); bar.appendChild(tool('down', 'Down', function () { go(L.step(H.layout(), id, 'down', B.all)); }));
      if (w.of === 1 && !w.row) bar.children[0].disabled = true;
      if (w.of === 1 && w.row === l.rows.length - 1) bar.children[1].disabled = true;
      var side = B.button('ws-act', null, null, function () { var a = H.layout(), n = L.neighbour(a, id, B.all); go(w.of === 2 ? L.step(a, id, 'down', B.all) : n ? L.put(a, id, n, B.all) : a); });
      side.innerHTML = icon(w.of === 2 ? ICON.apart : ICON.beside); side.appendChild(el('span', null, w.of === 2 ? 'Own row' : 'Side by side')); side.disabled = w.of === 1 && !near; if (!d.solo) bar.appendChild(side);
      // its own color: the first swatch gives the page's color back, the last one is any color you like
      if (d.type !== 'air') bar.appendChild(swatches(s.accent, 'The color of the page', '#d4a24c', function (c) { return L.set(H.layout(), id, 'accent', c || null); }, go));
      // its options: switches, and choices as a small row; only those that mean something for this style
      var rest = el('div', 'ws-opts');
      d.opts.forEach(function (o) {
        if (o[4] && o[4].indexOf(s.style) < 0) return;
        var put = function (v) { return L.set(H.layout(), id, o[0], v === B.usual(o, d.type, H.layout().look.theme) ? null : v); };
        if (o[3]) {
          var g = el('span', 'ws-pick'), seg = el('span', 'ws-seg'); g.appendChild(el('span', 'ws-lab', o[1])); seg.setAttribute('role', 'group'); seg.setAttribute('aria-label', T(o[1]));
          o[3].forEach(function (c) { var b = B.button('', c[1], null, function () { go(put(c[0])); }); b.setAttribute('aria-pressed', s.opt[o[0]] === c[0] ? 'true' : 'false'); preview(b, function () { return put(c[0]); }); seg.appendChild(b); });
          g.appendChild(seg); rest.appendChild(g); return;
        }
        var b = B.button('ws-opt', o[1], null, function () { go(put(!s.opt[o[0]])); });
        b.setAttribute('aria-pressed', s.opt[o[0]] ? 'true' : 'false'); preview(b, function () { return put(!s.opt[o[0]]); }); rest.appendChild(b);
      });
      if (id === 'emblem') rest.appendChild(B.button('ws-link', 'The icon in Windows is in another place →', null, function () { picked = null; tab = 'icon'; marks(); fill(); }));
      if (!rest.childNodes.length) rest.appendChild(el('span', 'ws-none', 'This look has no options'));
      slideWith(rest); slideWith(bar);
      var r = rail(), wide = id === 'emblem' ? 460 : 330;
      d.styles.forEach(function (x) {
        var set = function () { return L.set(H.layout(), id, 'style', x[0] === B.styleOf(d.type, H.layout().look.theme) ? null : x[0]); };
        var pic = d.type === 'air' ? picture(art('air', x[0]), 60) : picture(dress(small(id, L.set(l, id, 'style', x[0]))), wide);
        r.appendChild(card(x[1], pic, s.style === x[0], function () { go(set()); }, set));
      });
      pane.appendChild(r); pane.appendChild(rest); pane.appendChild(bar);
    }
  };
  // the looks of Sidearm's other screens. The same choice is on each of them, behind the brush in its corner
  var screen = 'settings';
  FILL.screens = function () {
    var S = window.SidearmScreens, all = Object.keys(S.all), x = S.all[screen], now = S.now(screen), r = rail(), bar = el('div', 'ws-acts');
    if (all.length > 1) { var w = seg('Screen', all.map(function (k) { return [k, S.all[k].name]; }), screen, function (k) { screen = k; fill(); }); w.classList.add('ws-which'); pane.appendChild(w); }
    else r.appendChild(el('b', 'ws-of', x.name));
    x.looks.forEach(function (l) {
      var c = card(l[1], S.pic(screen, l[0]), l[0] === now, function () { S.pick(screen, l[0]); fill(true); }); c.title = T(l[2]); r.appendChild(c);
    });
    pane.appendChild(r);
    var open = B.button('ws-act', 'Open it', null, function () { H.post({ t: 'home-open', page: screen }); }); if (!x.over) bar.appendChild(open);
    bar.appendChild(el('span', 'ws-none', S.own(screen) ? 'Yours, in every theme' : 'From the theme. Pick another and it stays in every theme')); if (x.over) bar.appendChild(el('span', 'ws-none', 'It shows on the next video you play, on any site')); pane.appendChild(bar);
  };
  function art(what, style) { var h = { fill: 60, small: 14, medium: 28, large: 44 }[style] || 44, s = el('span', 'ws-air'); s.innerHTML = '<svg viewBox="0 0 60 64" width="60" height="64"><g fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M8 ' + (32 - h / 2) + 'H52M8 ' + (32 + h / 2) + 'H52"/><path d="M30 ' + (36 - h / 2) + 'V' + (28 + h / 2) + '" stroke-dasharray="' + (style === 'fill' ? '3 4' : 'none') + '" opacity=".6"/></g></svg>'; return s; }

  var SIDE = '.ws-rail, .ws-opts, .ws-acts'; // what scrolls sideways
  function inView() { // the chosen look is never out of sight
    pane.querySelectorAll('.ws-rail').forEach(function (r) { var b = r.querySelector('[aria-pressed="true"]'); if (!b) return; var x = b.getBoundingClientRect().left - r.getBoundingClientRect().left; if (x < 10 && r.scrollLeft || x + b.offsetWidth > r.clientWidth) r.scrollLeft += x - (r.clientWidth - b.offsetWidth) / 2; });
  }
  function fill(still) {
    if (!sheet) return;
    var was = still ? [].map.call(pane.querySelectorAll(SIDE), function (r) { return r.scrollLeft; }) : [], active = still && document.activeElement && pane.contains(document.activeElement) ? [].indexOf.call(pane.querySelectorAll('button, input'), document.activeElement) : -1;
    pics = null; pane.textContent = '';
    sheet.classList.toggle('on-block', !!picked);
    pane.dataset.of = picked ? 'block' : tab;
    title.textContent = ''; title.appendChild(el('span', null, picked ? def(picked).name : 'Workshop'));
    var waits = picked && H.cells[picked] && H.cells[picked].el.dataset.sample; if (waits || picked === 'emblem') title.appendChild(el('small', null, waits ? B.waits[waits] : 'Only on this page'));
    tabs.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-selected', !picked && b.dataset.tab === tab ? 'true' : 'false'); });
    if (!folded) { FILL[picked ? 'block' : tab](); fitPictures(); pane.querySelectorAll(SIDE).forEach(function (r, i) { if (was[i]) r.scrollLeft = was[i]; }); inView(); }
    room();
    if (active >= 0) { var n = pane.querySelectorAll('button, input')[active]; if (n) n.focus({ preventScroll: true }); }
  }
  function fold(on) { folded = on; sheet.classList.toggle('folded', on); var b = sheet.querySelector('.ws-fold'); b.title = T(on ? 'Open the sheet' : 'Fold the sheet'); b.setAttribute('aria-label', b.title); room(); if (!on) fill(); }
  function room() { document.body.style.setProperty('--ws-room', open ? sheet.offsetHeight + 'px' : '0px'); }
  function build() {
    sheet = el('aside', 'ws'); sheet.setAttribute('aria-label', T('Workshop'));
    var h = el('div', 'ws-top');
    h.appendChild(tool('back', 'All blocks', function () { pick(null); }, 'ws-back'));
    title = el('b', 'ws-title'); h.appendChild(title);
    h.appendChild(tool('undo', 'Undo (Ctrl + Z)', function () { undo(); }, 'ws-undo')); h.appendChild(tool('redo', 'Redo (Ctrl + Y)', function () { undo(true); }, 'ws-redo'));
    h.appendChild(tool('fold', 'Fold the sheet', function () { fold(!folded); }, 'ws-fold'));
    h.appendChild(B.button('ws-done', 'Done', null, close));
    tabs = el('div', 'ws-tabs'); tabs.setAttribute('role', 'tablist');
    TABS.forEach(function (x) { var b = B.button('', x[1], null, function () { picked = null; tab = x[0]; if (folded) fold(false); marks(); fill(); }); b.dataset.tab = x[0]; b.setAttribute('role', 'tab'); tabs.appendChild(b); });
    pane = el('div', 'ws-pane');
    var bin = el('div', 'ws-bin'); bin.innerHTML = icon(ICON.away); bin.appendChild(el('span', null, 'Let go here to put it away'));
    sheet.appendChild(h); sheet.appendChild(tabs); sheet.appendChild(pane); sheet.appendChild(bin);
  }

  // ───────────── keys ─────────────
  function keys(e) {
    var c = e.target.closest && e.target.closest('.cell'), id = c && home.contains(c) ? c.dataset.id : null, ctrl = e.ctrlKey || e.metaKey, field = e.target.tagName === 'INPUT' && e.target.type !== 'range';
    var stop = function () { e.preventDefault(); e.stopPropagation(); };
    if (e.key === 'Escape') { stop(); if (e.repeat) return; if (drag) letGo(true); else if (seam) { seam = null; root.classList.remove('ws-seaming'); H.show(null); marks(); } else if (picked) pick(null); else close(); return; }
    if (field || drag) return;
    if (ctrl && e.code === 'KeyZ') { stop(); undo(e.shiftKey); return; }
    if (ctrl && e.code === 'KeyY') { stop(); undo(true); return; }
    if (!id || ctrl || e.altKey) return;
    var dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
    if (dir) { stop(); change(L.step(H.layout(), id, dir, B.all)); if (picked) fill(true); inSight(id); var o = H.cells[id].el.querySelector('.ws-over'); if (o) o.focus({ preventScroll: true }); }
    else if (e.key === 'Enter' || e.key === ' ') { if (e.target.classList.contains('ws-over')) { stop(); pick(id); } }
    else if (e.key === 'Delete' || e.key === 'Backspace') { stop(); away(id); }
  }
  function outside(e) { if (Date.now() - let0 < 60) return; if (picked && !e.composedPath().some(function (n) { return n.matches && n.matches('.cell, .ws, .ws-ghost'); })) pick(null); } // the path, not closest(): a card that was clicked may be drawn anew by now
  function noScroll(e) { if (drag || seam) e.preventDefault(); }
  function size() { if (open) { room(); fitPictures(); } }
  function lost() { if (drag) letGo(true); if (seam) seamUp(); drop0(); }
  function menu(e) { if (press || drag) e.preventDefault(); } // a long press on a phone opens one

  function start(first) {
    if (open) return;
    open = true; past = []; next = []; picked = null; tab = first && FILL[first] ? first : 'layout';
    if (!sheet) build();
    document.body.appendChild(sheet); document.body.classList.add('ws-on');
    var pencil = document.getElementById('edit'); if (pencil) pencil.hidden = true;
    if (scrollY > home.offsetHeight) scrollTo(0, 0);
    H.mode(true); marks(); fold(innerHeight < 420);
    document.addEventListener('pointerdown', down); document.addEventListener('pointermove', move); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', lost);
    document.addEventListener('touchmove', noScroll, { passive: false }); document.addEventListener('click', outside); document.addEventListener('contextmenu', menu);
    window.addEventListener('keydown', keys, true); window.addEventListener('resize', size); window.addEventListener('blur', lost);
  }
  function close() {
    if (!open) return;
    if (drag) letGo(true);
    clearTimeout(peek); tryColor(color()); tried = ''; open = false; picked = null; unmark(); sheet.remove(); document.body.classList.remove('ws-on'); room();
    document.removeEventListener('pointerdown', down); document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', lost);
    document.removeEventListener('touchmove', noScroll); document.removeEventListener('click', outside); document.removeEventListener('contextmenu', menu);
    window.removeEventListener('keydown', keys, true); window.removeEventListener('resize', size); window.removeEventListener('blur', lost);
    H.mode(false);
    var pencil = document.getElementById('edit'); if (pencil) { pencil.hidden = false; pencil.focus({ preventScroll: true }); }
  }
  window.addEventListener('storage', function (e) { if (open && e.key === 'sidearm.look' && !picked && tab === 'color') fill(true); }); // changed in Settings meanwhile
  window.SidearmWorkshop = {
    open: start, close: close,
    outside: function () { past = []; next = []; if (drag) letGo(true); if (picked && !L.where(H.layout(), picked)) picked = null; H.show(null); marks(); fill(); } // changed in another start page
  };
})();
