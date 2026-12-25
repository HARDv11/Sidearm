/* 1.0, the Workshop: every block the start page can hold. To add one, call B.add(type, {...}) below: the page
   (home.js) and the editor (workshop.js) find it by themselves.

     name, about, icon    what the editor calls it and draws for it (icon = SVG paths in a 24 px box)
     styles               [[id, name], …]; the first is the default unless the theme says otherwise
     opts                 [[key, name, default], …]: switches
     on                   the kinds of data it redraws for (see `data` in home.js)
     solo, many           always a row of its own; may stand on the page more than once
     shows(data)          false = nothing to show, the block steps aside (the editor always shows it)
     make(box, ctx)       builds one block in `box`. Returns { draw(style, opt), tick(), wants } where wants is
                          'sec', 'min' or '' : how often tick() is needed. ctx: { data, post, mini }; mini = a
                          picture of the block in the editor, drawn with sample data and never clicked. */
(function () {
  'use strict';
  function T(x) { return window.SidearmI18n ? window.SidearmI18n.T(x) : x; }
  function uk() { return !!(window.SidearmI18n && window.SidearmI18n.lang === 'uk'); }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function raw(tag, cls, text) { var n = el(tag, cls, text); n.dataset.raw = ''; return n; } // the user's words: never translated
  function button(cls, text, title, click) { var b = el('button', cls, text); b.type = 'button'; if (title) b.title = T(title); if (click) b.addEventListener('click', click); return b; }
  function art(html, cls) { var s = el('span', cls); s.innerHTML = html; return s; } // our own drawings only
  function host(u) { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return u; } }
  function two(n) { return (n < 10 ? '0' : '') + n; }
  function hm(ms) { var d = new Date(ms); return d.toDateString() === new Date().toDateString() ? two(d.getHours()) + ':' + two(d.getMinutes()) : two(d.getDate()) + '.' + two(d.getMonth() + 1); }
  function clock(s) { s = Math.max(0, Math.round(s)); var h = Math.floor(s / 3600), m = Math.floor(s % 3600 / 60); return (h ? h + ':' + two(m) : m) + ':' + two(s % 60); }
  function dateLine(d) { var s = d.toLocaleDateString(uk() ? 'uk-UA' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }); return s.charAt(0).toUpperCase() + s.slice(1); }
  function head(title) { var h = el('div', 'b-head'); h.appendChild(el('h2', null, title)); return h; }

  var B = { all: {}, order: [], el: el, raw: raw, button: button, art: art, T: T };
  B.add = function (type, def) { def.type = type; def.opts = def.opts || []; def.on = def.on || []; B.all[type] = def; B.order.push(type); };

  // ───────────── the emblem ─────────────
  var SCOPE = '<svg class="scope" viewBox="0 0 100 100" aria-hidden="true"><circle class="ring2" cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="1"/>' +
    '<circle cx="50" cy="50" r="28" fill="none" stroke="currentColor" stroke-width="3"/><path d="M50 6v26M50 68v26M6 50h26M68 50h26" stroke="currentColor" stroke-width="3"/>' +
    '<circle cx="50" cy="50" r="3" fill="currentColor"/><path class="sweep" d="M50 50L50 4A46 46 0 0 1 82.5 17.5z" fill="currentColor" opacity=".08"/></svg>';
  B.add('emblem', {
    name: 'Emblem', about: 'The scope and the name', icon: '<circle cx="12" cy="12" r="6"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>',
    styles: [['hero', 'Whole'], ['line', 'In a line'], ['name', 'Name only']],
    opts: [['tag', 'Motto', true]],
    make: function (box) {
      return { draw: function (style, opt) {
        box.className = 'blk b-emblem is-' + style + (style === 'hero' ? ' nt-hero' : '');
        box.textContent = '';
        if (style !== 'name') box.appendChild(art(SCOPE, 'b-scope'));
        var t = el('div', 'b-names');
        t.appendChild(el('h1', null, 'Sidearm'));
        if (opt.tag) t.appendChild(el('p', 'tag', 'Switching to your sidearm is faster than opening a browser.'));
        box.appendChild(t);
      } };
    }
  });

  // ───────────── the clock ─────────────
  function ticks() {
    var s = '';
    for (var i = 0; i < 60; i++) { var big = i % 5 === 0; s += '<path d="M100 ' + (big ? 10 : 13) + 'V' + (i % 15 === 0 ? 26 : big ? 21 : 16) + '" class="' + (i % 15 === 0 ? 'q' : big ? 'h' : 'm') + '" transform="rotate(' + i * 6 + ' 100 100)"/>'; }
    return s;
  }
  var DIAL = '<svg viewBox="0 0 200 200" class="ck-dial" aria-hidden="true"><circle cx="100" cy="100" r="96" class="rim"/><g class="tk">' + ticks() + '</g>' +
    '<g data-hand="h"><path d="M100 112V52" class="hh"/></g><g data-hand="m"><path d="M100 116V26" class="mh"/></g><g data-hand="s"><path d="M100 122V18" class="sh"/></g><circle cx="100" cy="100" r="4.5" class="pin0"/></svg>';
  var DAY = '<svg viewBox="0 0 200 200" class="ck-ring" aria-hidden="true"><circle cx="100" cy="100" r="88" class="track"/><circle cx="100" cy="100" r="88" class="arc" pathLength="1440" transform="rotate(-90 100 100)"/>' +
    '<g class="marks"><path d="M100 2V8M198 100H192M100 198V192M2 100H8"/></g><g data-hand="d"><circle cx="100" cy="12" r="7" class="knob"/></g></svg>';
  B.add('clock', {
    name: 'Clock', about: 'The time and the date', icon: '<circle cx="12" cy="12" r="9"/><path d="M12 6.5V12l3.5 2.5"/>',
    styles: [['digits', 'Digits'], ['dial', 'Hands'], ['ring', 'Day ring']],
    opts: [['date', 'Date', true], ['seconds', 'Seconds', false], ['h12', '12 hours', false]],
    make: function (box, ctx) {
      var style, opt, time, sec, date, hands = {}, arc, half, me = {
        wants: 'min',
        draw: function (st, o) {
          style = st; opt = o; me.wants = o.seconds ? 'sec' : 'min';
          box.className = 'blk b-clock is-' + st; box.textContent = ''; hands = {}; arc = null;
          if (st !== 'digits') {
            var face = art(st === 'dial' ? DIAL : DAY, 'ck-face');
            face.querySelectorAll('[data-hand]').forEach(function (g) { hands[g.dataset.hand] = g; });
            arc = face.querySelector('.arc');
            if (hands.s && !o.seconds) hands.s.remove();
            box.appendChild(face);
          }
          var t = el('div', 'ck-t');
          time = raw('time', 'ck-time'); sec = raw('small', 'ck-sec'); half = raw('small', 'ck-half');
          if (st !== 'dial') { var line = el('div', 'ck-line'); line.appendChild(time); if (o.seconds) line.appendChild(sec); if (o.h12) line.appendChild(half); (st === 'ring' ? box.querySelector('.ck-face') : t).appendChild(line); }
          date = raw('div', 'ck-date'); if (o.date) t.appendChild(date);
          if (t.childNodes.length) box.appendChild(t);
          me.tick();
        },
        tick: function () {
          var d = ctx.mini ? new Date(2026, 11, 25, 21, 47, 8) : new Date(), h = d.getHours(), m = d.getMinutes(), s = d.getSeconds();
          time.textContent = opt.h12 ? (h % 12 || 12) + ':' + two(m) : two(h) + ':' + two(m);
          sec.textContent = two(s); half.textContent = h < 12 ? 'AM' : 'PM';
          date.textContent = dateLine(d);
          var turn = function (g, a) { if (g) g.setAttribute('transform', 'rotate(' + a.toFixed(2) + ' 100 100)'); };
          turn(hands.h, (h % 12) * 30 + m / 2); turn(hands.m, m * 6 + (opt.seconds ? s / 10 : 0)); turn(hands.s, s * 6);
          turn(hands.d, (h * 60 + m) / 4); if (arc) arc.setAttribute('stroke-dasharray', (h * 60 + m) + ' 1440');
        }
      };
      return me;
    }
  });

  // ───────────── search: the command bar, on the page ─────────────
  B.add('search', {
    name: 'Search bar', about: 'The command bar, on the page', icon: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>',
    styles: [['bar', 'Bar'], ['pill', 'Pill'], ['line', 'Command line']],
    make: function (box, ctx) {
      var inp = el('input', 'se-in'), mark = el('span', 'se-mark'), built = false;
      inp.type = 'text'; inp.spellcheck = false; inp.autocomplete = 'off';
      inp.placeholder = T('Search, an address or a prefix'); inp.setAttribute('aria-label', T('Search, an address or a prefix'));
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.stopPropagation(); if (inp.value) inp.value = ''; else inp.blur(); return; }
        if (e.key !== 'Enter' || e.isComposing || !inp.value.trim()) return;
        e.preventDefault();
        ctx.post({ t: 'home-run', text: inp.value.trim(), newTab: e.shiftKey });
        inp.value = '';
      });
      return { draw: function (style) {
        box.className = 'blk b-search card is-' + style;
        mark.innerHTML = style === 'line' ? '<b>›</b>' : '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/></svg>';
        if (!built) { built = true; var l = el('label'); l.appendChild(mark); l.appendChild(inp); box.appendChild(l); }
      } };
    }
  });

  // ───────────── pinned sites ─────────────
  var MAX_PINS = 12;
  B.add('pins', {
    name: 'Pinned sites', about: 'Up to 12 sites, one click away', icon: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>',
    styles: [['icons', 'Icons'], ['chips', 'Chips'], ['list', 'List']],
    opts: [['names', 'Names', true]],
    on: ['pins'],
    shows: function (d) { return !!d.pins; },
    make: function (box, ctx) {
      var from = -1, style = 'icons', opt = {};
      function list() { return ctx.data.pins || []; }
      function save(l) { ctx.data.pins = l; ctx.post({ t: 'pins-set', list: l }); draw(); }
      function draw() {
        if (box.querySelector('.pin-form input:focus')) return; // you're typing an address
        box.className = 'blk b-pins pins is-' + style + (style === 'list' ? ' card' : '') + (opt.names === false && style === 'icons' ? ' no-names' : '');
        box.textContent = '';
        list().forEach(function (p, i) {
          var a = el('a', 'pin');
          a.href = p.url; a.title = p.title + '\n' + host(p.url); a.draggable = !ctx.mini;
          var ico = el('span', 'ico');
          ico.appendChild(raw('b', null, (p.title || host(p.url)).trim().charAt(0).toUpperCase()));
          if (p.icon) {
            var img = new Image();
            img.alt = ''; img.referrerPolicy = 'no-referrer';
            img.onload = function () { if (img.naturalWidth > 1) ico.classList.add('has-img'); };
            img.onerror = function () { img.remove(); };
            img.src = p.icon;
            ico.appendChild(img);
          }
          a.appendChild(ico);
          a.appendChild(raw('span', 'nm', p.title));
          if (style === 'list') a.appendChild(raw('span', 'at', host(p.url)));
          a.appendChild(button('x', '\u00d7', 'Remove from the start page', function (e) { e.preventDefault(); e.stopPropagation(); save(list().filter(function (_, k) { return k !== i; })); }));
          a.addEventListener('dragstart', function (e) { from = i; a.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', p.url); });
          a.addEventListener('dragend', function () { from = -1; a.classList.remove('dragging'); box.querySelectorAll('.over').forEach(function (n) { n.classList.remove('over'); }); });
          a.addEventListener('dragover', function (e) { if (from < 0) return; e.preventDefault(); a.classList.add('over'); });
          a.addEventListener('dragleave', function () { a.classList.remove('over'); });
          a.addEventListener('drop', function (e) {
            e.preventDefault();
            if (from < 0 || from === i) return;
            var l = list().slice(); l.splice(i, 0, l.splice(from, 1)[0]); from = -1; save(l);
          });
          box.appendChild(a);
        });
        if (list().length < MAX_PINS) box.appendChild(add());
      }
      function add() {
        var tile = el('div', 'pin add'), b = button('plus', null, 'Pin a site');
        b.appendChild(el('span', 'ico', '+')); b.appendChild(el('span', 'nm', 'Add')); tile.appendChild(b);
        b.addEventListener('click', function () {
          tile.classList.add('editing');
          var f = el('form', 'pin-form'), inp = el('input'), close = function () { inp.blur(); draw(); };
          inp.type = 'text'; inp.placeholder = 'Address, e.g. wikipedia.org'; inp.spellcheck = false; inp.autocomplete = 'off';
          f.appendChild(inp);
          f.addEventListener('submit', function (e) {
            e.preventDefault();
            var v = inp.value.trim();
            if (!v) { close(); return; }
            var url = /^https?:\/\//i.test(v) ? v : 'https://' + v, origin;
            try { origin = new URL(url).origin; } catch (x) { inp.classList.add('bad'); return; }
            inp.blur();
            save(list().concat([{ title: '', url: url, icon: origin + '/favicon.ico' }]));
          });
          inp.addEventListener('keydown', function (e) { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
          inp.addEventListener('blur', function () { setTimeout(function () { if (tile.isConnected && !inp.value.trim()) draw(); }, 150); });
          tile.textContent = ''; tile.appendChild(f); inp.focus();
        });
        return tile;
      }
      return { draw: function (st, o) { style = st; opt = o; draw(); } };
    }
  });

  // ───────────── Raven: who wrote ─────────────
  function avatar(n, size) {
    var w = el('span', 'rv-av'); w.style.width = w.style.height = size + 'px';
    var img = new Image(); img.alt = ''; img.src = 'avatars/' + (n >= 0 && n <= 4 ? n : 0) + '.webp';
    var big = Math.round(size / 0.68); img.style.width = img.style.height = big + 'px'; img.style.left = img.style.top = Math.round((size - big) / 2) + 'px';
    w.appendChild(img); return w;
  }
  var WING = 'M19.9767 50.9765C30.1062 51.7595 43.0724 46.3271 48.0343 26.689C37.8531 23.9082 12.6427 12.0489 0.270828 0C-0.0203096 2.40424 -0.0492685 4.48545 0.0552561 6.22643C0.315037 10.5534 3.00547 14.1405 6.54663 16.6405C11.2753 19.9788 18.945 24.757 28.4015 28.3571C11.6717 24.1886 9.99749 23.6146 2.27084 18.9995C2.27084 19.4432 2.28943 19.88 2.32342 20.3077C2.76514 25.8675 7.18006 30.0705 12.4631 31.8582C17.657 33.6158 23.5875 34.8544 27.6436 35.4756C19.7708 37.4995 10.8353 34.644 6.83533 34.144C6.93729 34.6847 7.061 35.1997 7.20135 35.6891C8.67099 40.8134 14.173 43.1603 19.5037 43.1984C22.7664 43.2218 26.217 42.8508 30.2707 41.4996C23.7708 46.9994 17.7305 46.3334 13.2708 45.9994C13.8242 49.0819 16.8543 50.7352 19.9767 50.9765Z';
  B.add('raven', {
    name: 'Raven', about: 'Who wrote to you', icon: '<g transform="translate(2.5 2) scale(.385)"><path d="' + WING + '" fill="currentColor" stroke="none"/></g>',
    styles: [['list', 'Letters'], ['faces', 'Faces']],
    on: ['raven'],
    shows: function (d) { var r = d.raven; return !!(r && r.on && (r.list.length || r.requests)); },
    make: function (box, ctx) {
      function open(key) { return function () { ctx.post({ t: 'raven-open', key: key }); }; }
      return { draw: function (style) {
        var r = ctx.data.raven || {}, list = r.list || [];
        box.className = 'blk b-raven rvh card is-' + style; box.textContent = '';
        var h = el('div', 'rvh-head'), h2 = el('h2');
        h2.innerHTML = '<svg viewBox="0 0 49 52" aria-hidden="true"><path fill="currentColor" d="' + WING + '"/></svg>';
        h2.appendChild(el('span', null, r.title || 'Raven')); h.appendChild(h2);
        if (r.total) h.appendChild(el('span', 'rvh-count', T(r.total === 1 ? '1 unread' : r.total + ' unread')));
        if (r.requests) h.appendChild(el('span', 'rvh-count', T(r.requests === 1 ? '1 friend request' : r.requests + ' friend requests')));
        h.appendChild(button('rvh-all', 'All chats', null, open('*')));
        box.appendChild(h);
        if (!list.length && !r.requests) { box.appendChild(el('p', 'rvh-empty', r.on ? 'No new letters. The block shows up here when somebody writes' : 'Raven is off: Settings → Raven')); return; }
        var faces = style === 'faces' ? box.appendChild(el('div', 'rv-faces')) : null;
        list.forEach(function (f, i) {
          var text = raw('span', 'rvh-text', f.text || '');
          if (f.url) text.appendChild(el('span', 'host', (f.text ? ' · ' : '') + host(f.url)));
          if (faces) {
            var b = button('rv-face', null, null, open(f.key)); b.title = f.name;
            b.appendChild(avatar(f.av, 48)); if (f.unread) b.appendChild(raw('i', 'rv-n', f.unread > 9 ? '9+' : f.unread));
            b.appendChild(raw('span', 'nm', f.name)); faces.appendChild(b);
            if (!i) { var last = el('p', 'rv-last'); last.appendChild(raw('strong', null, f.name + ': ')); last.appendChild(text); box.appendChild(last); }
            return;
          }
          var row = button('rvh-row', null, null, open(f.key)), t = el('span', 'rvh-t'), n = el('span', 'rvh-n');
          row.appendChild(avatar(f.av, 40));
          n.appendChild(raw('strong', null, f.name)); n.appendChild(raw('span', 'rvh-at', hm(f.at)));
          t.appendChild(n); t.appendChild(text); row.appendChild(t); row.appendChild(el('span', 'rvh-dot'));
          box.appendChild(row);
        });
      } };
    }
  });

  // ───────────── drawings: a block of their own, or under the notes ─────────────
  function drawings(box, ctx) {
    var all = button('dr-all', null, null, function () { ctx.data.allDrawings = !ctx.data.allDrawings; ctx.post({ t: 'drawings-get', all: ctx.data.allDrawings }); });
    var h = el('div', 'dr-head'), row = el('div', 'dr-row'), hint = el('span', 'notes-hint');
    hint.innerHTML = '<kbd>Alt + S</kbd> '; hint.appendChild(document.createTextNode('a screenshot to mark up'));
    h.appendChild(el('h3', null, 'Drawings')); h.appendChild(hint); h.appendChild(all);
    box.appendChild(h); box.appendChild(row);
    return function () {
      var d = ctx.data.drawings || { list: [], total: 0 }, more = ctx.data.allDrawings;
      row.textContent = '';
      var add = button('dr-tile dr-new', null, 'A blank sheet', function () { ctx.post({ t: 'drawings-open', id: null }); });
      add.appendChild(el('span', null, '+')); add.appendChild(el('small', null, 'New drawing')); row.appendChild(add);
      (d.list || []).forEach(function (x) {
        var b = button('dr-tile', null, null, function () { ctx.post({ t: 'drawings-open', id: x.id }); });
        if (x.thumb) b.style.backgroundImage = 'url("' + x.thumb + '")';
        b.title = (x.title ? x.title + ' · ' : '') + new Date(x.updated).toLocaleString();
        b.appendChild(raw('span', 'dr-cap', x.title || hm(x.updated)));
        if (x.shot) b.appendChild(el('i', 'dr-shot'));
        row.appendChild(b);
      });
      all.hidden = !(d.total > (d.list || []).length) && !more;
      all.textContent = more ? T('Fewer') : T('All') + ' · ' + d.total;
    };
  }

  // ───────────── notes ─────────────
  B.add('notes', {
    name: 'Notes', about: 'One sheet that saves itself', icon: '<path d="M5 4h14v11l-5 5H5z"/><path d="M8.5 9h7M8.5 13h4M14 20v-5h5"/>',
    styles: [['box', 'Plain sheet'], ['ruled', 'Ruled paper']],
    on: ['notes', 'drawings', 'layout'],
    shows: function (d) { return d.notes != null; },
    make: function (box, ctx) {
      var area = el('textarea'), state = el('span', 'notes-state'), h = el('div', 'notes-head'), hint = el('span', 'notes-hint'), under = el('div', 'drawings');
      var paint = null, dirty = false, timer = 0, room = 420;
      hint.innerHTML = '<kbd>n</kbd> '; hint.appendChild(document.createTextNode('+ text in the bar adds a line'));
      h.appendChild(el('h2', null, 'Notes')); h.appendChild(hint); h.appendChild(state);
      area.spellcheck = true; area.rows = 4; area.placeholder = 'Builds, codes, what to buy next… It saves by itself.';
      if (!ctx.mini) { area.id = 'notes'; under.id = 'drawings'; }
      box.appendChild(h); box.appendChild(area); box.appendChild(under);
      function fit() { if (!area.isConnected) return; area.style.height = 'auto'; if (area.scrollHeight) area.style.height = Math.min(area.scrollHeight + 2, room) + 'px'; }
      function save() {
        dirty = false; ctx.data.notes = area.value;
        ctx.post({ t: 'notes-set', text: area.value });
        state.textContent = T('Saved'); state.classList.add('on');
        setTimeout(function () { state.classList.remove('on'); }, 1400);
      }
      area.addEventListener('input', function () { dirty = true; fit(); state.textContent = ''; state.classList.remove('on'); clearTimeout(timer); timer = setTimeout(save, 600); });
      area.addEventListener('blur', function () { if (dirty) { clearTimeout(timer); save(); } });
      area.addEventListener('keydown', function (e) { if (e.key === 'Escape') e.stopPropagation(); }, true);
      if (!ctx.mini) window.addEventListener('beforeunload', function () { if (dirty) save(); });
      return { draw: function (style) {
        box.className = 'blk b-notes notes card is-' + style;
        under.hidden = !!ctx.data.ownDrawings || ctx.mini; // the drawings stand on the page by themselves
        if (!under.hidden) { if (!paint) paint = drawings(under, ctx); paint(); }
        // a line added from the bar: take it, unless you're typing here right now
        if (!(dirty && document.activeElement === area) && area.value !== (ctx.data.notes || '')) { area.value = ctx.data.notes || ''; dirty = false; }
        requestAnimationFrame(fit);
      } };
    }
  });
  B.add('drawings', {
    name: 'Drawings', about: 'Sheets and marked-up screenshots. Without this block they stay under the notes', icon: '<path d="M4 20l1.2-4.6L16.4 4.2a1.9 1.9 0 0 1 2.7 0l.7.7a1.9 1.9 0 0 1 0 2.7L8.6 18.8z"/><path d="M14 6.6l3.4 3.4"/>',
    styles: [['row', 'Small sheets'], ['wall', 'Large sheets']],
    on: ['drawings'],
    shows: function (d) { return !!d.drawings; },
    make: function (box, ctx) {
      var inner = el('div', 'drawings alone'), paint; box.appendChild(inner); paint = drawings(inner, ctx);
      return { draw: function (style) { box.className = 'blk b-drawings card is-' + style; paint(); } };
    }
  });

  // ───────────── what's playing ─────────────
  var PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>', PAUSE = '<svg viewBox="0 0 24 24"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor"/></svg>',
    NEXT = '<svg viewBox="0 0 24 24"><path d="M5 5.5v13l9.5-6.5zM16 5.5h2.6v13H16z" fill="currentColor"/></svg>';
  B.add('now', {
    name: 'Now playing', about: 'The song from any tab, with its buttons', icon: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    styles: [['cover', 'Cover'], ['line', 'In a line']],
    opts: [['bar', 'Progress', true]],
    on: ['now'],
    shows: function (d) { return !!(d.now && d.now.on); },
    make: function (box, ctx) {
      var bar = null, left = null, me = {
        wants: '',
        draw: function (style, opt) {
          var n = ctx.data.now || {}, on = !!n.on;
          me.wants = on && n.playing && opt.bar && !ctx.mini ? 'sec' : '';
          box.className = 'blk b-now card is-' + style + (on ? '' : ' idle'); box.textContent = '';
          var cover = el('span', 'nw-art');
          if (n.art) {
            box.style.setProperty('--art', 'url("' + n.art.replace(/["\\\n]/g, encodeURIComponent) + '")');
            box.appendChild(el('span', 'nw-back')); cover.classList.add('has');
          }
          box.appendChild(cover);
          var t = el('div', 'nw-t');
          t.appendChild(on ? raw('strong', 'nw-title', n.title || n.site) : el('strong', 'nw-title', 'Nothing is playing'));
          t.appendChild(on ? raw('span', 'nw-by', n.artist || n.site || '') : el('span', 'nw-by', 'The block shows up when a tab plays something'));
          bar = left = null;
          if (opt.bar && on && n.dur > 0) { var p = el('span', 'nw-bar'); bar = p.appendChild(el('i')); t.appendChild(p); if (style === 'cover') left = t.appendChild(raw('span', 'nw-left')); }
          box.appendChild(t);
          if (on) {
            var k = el('div', 'nw-keys'), key = function (cls, svg, name, a) { var b = button(cls, null, name, function () { ctx.post({ t: 'home-media', a: a }); }); b.setAttribute('aria-label', T(name)); b.innerHTML = svg; k.appendChild(b); };
            if (n.prev) key('flip', NEXT, 'Previous', 'prev');
            key('main', n.playing ? PAUSE : PLAY, n.playing ? 'Pause' : 'Play', 'toggle');
            if (n.next) key('', NEXT, 'Next', 'next');
            box.appendChild(k);
          }
          me.tick();
        },
        tick: function () {
          var n = ctx.data.now;
          if (!bar || !n) return;
          var at = Math.min(n.dur, n.pos + (n.playing ? (Date.now() - (n.at || Date.now())) / 1000 * (n.rate == null ? 1 : n.rate) : 0));
          bar.style.transform = 'scaleX(' + (at / n.dur).toFixed(4) + ')';
          if (left) left.textContent = clock(at) + ' / ' + clock(n.dur);
        }
      };
      return me;
    }
  });

  // ───────────── timers ─────────────
  B.add('timers', {
    name: 'Timers', about: 'What is running, and three to start with one click', icon: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5M12 2.5V6"/>',
    styles: [['list', 'List'], ['rings', 'Rings']],
    on: ['timers'],
    shows: function (d) { return !!d.timers; },
    make: function (box, ctx) {
      var live = [], me = {
        wants: '',
        draw: function (style) {
          var list = (ctx.data.timers || []).slice().sort(function (a, b) { return a.ends - b.ends; });
          me.wants = list.length && !ctx.mini ? 'sec' : ''; live = [];
          box.className = 'blk b-timers card is-' + style; box.textContent = '';
          box.appendChild(head('Timers'));
          var l = el('div', 'tm-list');
          list.forEach(function (t) {
            var row = el('div', 'tm'), v = raw('b', 'tm-v'), name = t.label ? raw('span', 'tm-n', t.label) : el('span', 'tm-n', 'Timer'), arc = null;
            if (style === 'rings') {
              var r = art('<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="35" class="track"/><circle cx="40" cy="40" r="35" class="arc" pathLength="100" transform="rotate(-90 40 40)"/></svg>', 'tm-ring');
              arc = r.querySelector('.arc'); r.appendChild(v); row.appendChild(r); row.appendChild(name);
            } else { row.appendChild(name); row.appendChild(v); }
            row.appendChild(button('x', '\u00d7', 'Stop this timer', function () { ctx.post({ t: 'home-timer', op: 'cancel', id: t.id }); }));
            l.appendChild(row); live.push({ t: t, v: v, arc: arc });
          });
          if (list.length) box.appendChild(l);
          if (list.length < 3) {
            var q = el('div', 'tm-new');
            [5, 10, 30].forEach(function (m) { q.appendChild(button('chip', m + ' min', 'Start a timer', function () { ctx.post({ t: 'home-timer', op: 'start', seconds: m * 60, label: '' }); })); });
            box.appendChild(q);
          }
          me.tick();
        },
        tick: function () {
          live.forEach(function (x) {
            var s = Math.max(0, (x.t.ends - Date.now()) / 1000);
            x.v.textContent = clock(s);
            if (x.arc) x.arc.setAttribute('stroke-dasharray', (x.t.secs ? Math.min(100, s / x.t.secs * 100) : 100).toFixed(1) + ' 200');
          });
        }
      };
      return me;
    }
  });

  // ───────────── air: room between the blocks ─────────────
  B.add('air', {
    name: 'Air', about: 'Room between the blocks: the rest of the window, or a set height', icon: '<path d="M4 4h16M4 20h16M12 7v10M9.5 9.5L12 7l2.5 2.5M9.5 14.5L12 17l2.5-2.5"/>',
    styles: [['fill', 'All that is left'], ['small', 'A little'], ['medium', 'Some'], ['large', 'A lot']],
    solo: true, many: true,
    make: function (box) { return { draw: function (style) { box.className = 'blk b-air is-' + style; } }; }
  });

  // ───────────── themes ─────────────
  /* A theme is data: its backgrounds (classes in home.css, the first is its own), the style each block starts with, and
     CSS values for the page. Alpha is today's look, day and night, so it changes nothing. */
  B.themes = {
    alpha: { name: 'Alpha', about: 'Sidearm as it is today. Day and night follow Settings → General → Theme', backs: [['grid', 'Grid'], ['glow', 'Glow'], ['dots', 'Dots'], ['plain', 'Plain color']], styles: {}, vars: {} }
  };
  B.fonts = [['', 'From the theme', ''], ['jost', 'Jost', '"SA Jost", "SA Bitter", sans-serif'], ['bitter', 'Bitter', '"SA Bitter", serif'], ['sourcerer', 'Sourcerer', '"SA Sourcerer", Georgia, serif'],
    ['segoe', 'Segoe UI', '"Segoe UI", system-ui, sans-serif'], ['mono', 'Cascadia', '"Cascadia Mono", "Cascadia Code", Consolas, monospace']];
  B.styleOf = function (type, theme, own) {
    var d = B.all[type], has = function (s) { return d.styles.some(function (x) { return x[0] === s; }); }, t = (B.themes[theme] || B.themes.alpha).styles[type];
    return has(own) ? own : has(t) ? t : d.styles[0][0];
  };
  B.optsOf = function (type, own) {
    var o = {};
    B.all[type].opts.forEach(function (x) { o[x[0]] = own && typeof own[x[0]] === 'boolean' ? own[x[0]] : x[2]; });
    return o;
  };
  window.SidearmBlocks = B;
})();
