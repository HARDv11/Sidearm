/* 1.0, the Workshop: every block the start page can hold. To add one, call B.add(type, {...}) below: the page
   (home.js) and the editor (workshop.js) find it by themselves.

     name, about, icon    what the editor calls it and draws for it (icon = SVG paths in a 24 px box)
     styles               [[id, name], …]; the first is the default unless the theme says otherwise
     opts                 [[key, name, default, choices, only], …]: a switch, or one of `choices` ([[id, name], …]);
                          `only` = the styles it means something for (all of them when it's left out)
     on                   the kinds of data it redraws for (see `data` in home.js)
     solo, many           always a row of its own; may stand on the page more than once
     from(style, opt)     the kinds of data that can be missing, for the samples in the editor; left out: the one named
                          like the block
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
  function dateLine(d) { var s = d.toLocaleDateString(uk() ? 'uk-UA' : 'en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/\u02bc/g, '\u2019'); return s.charAt(0).toUpperCase() + s.slice(1); }
  function hash(s) { var h = 7; s = String(s); for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function lively() { return (document.documentElement.dataset.motion || 'full') === 'full'; }
  function flag(cls, on) { return on ? ' ' + cls : ''; }
  function head(title) { var h = el('div', 'b-head'); h.appendChild(el('h2', null, title)); return h; }

  var B = { all: {}, order: [], el: el, raw: raw, button: button, art: art, T: T };
  B.add = function (type, def) { def.type = type; def.opts = def.opts || []; def.on = def.on || []; B.all[type] = def; B.order.push(type); };

  // ───────────── samples ─────────────
  /* While you edit the page, a block that has nothing of yours yet shows made-up things, so its look can be judged. home.js
     hands them out in the editor only and never sends or saves them; the pictures in the sheet use the same ones. */
  function sketch(n) { var c = ['#8a5a2b', '#33566b', '#4d6b3a'][n]; return 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="240" height="160"><rect width="240" height="160" fill="#efe9da"/><g fill="none" stroke="' + c + '" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">' + ['<path d="M14 128L78 48l36 44 34-60 78 96"/><circle cx="54" cy="34" r="13"/>', '<path d="M22 134c40-10 26-52 66-52s34-44 72-40 30-16 50-24"/><path d="M196 12l16 6-9 15M112 62l12 14M124 62l-12 14"/>', '<path d="M30 26h180v108H30zM126 26v52M30 78h60M126 78h30M186 78h24"/><path d="M158 112l14 0"/>'][n] + '</g></svg>'); }
  var LINES = ['We walked on through the fog', 'And the town slept along the river', 'And the lamps were leading us home'];
  B.samples = function () {
    var now = Date.now(), lines = [];
    for (var i = 0; i < 60; i++) lines.push([i * 7000, T(LINES[i % 3])]);
    return {
      pins: [{ title: 'Wikipedia', url: 'https://wikipedia.org/' }, { title: 'YouTube', url: 'https://youtube.com/' }, { title: 'Steam', url: 'https://steampowered.com/' }, { title: 'Discord', url: 'https://discord.com/' }],
      notes: T('Swap the ring before the boss\nCode for the crate: 4471'),
      raven: { on: true, total: 4, requests: 0, list: [{ key: 'a', name: T('Fox'), av: 1, unread: 2, at: now - 6e5, text: T('Raid at nine?') }, { key: 'b', name: T('Owl'), av: 3, unread: 1, at: now - 4e6, text: T('Sent you the map') }, { key: 'c', name: T('Badger'), av: 2, unread: 1, at: now - 3e7, text: T('Look what I dug up') }] },
      drawings: { total: 3, list: ['Mountains', 'The way to the crate', 'Plan of the room'].map(function (n, i) { return { id: 's' + i, title: T(n), updated: now - 4e6 * (i + 1), thumb: sketch(i), shot: i === 1 }; }) },
      now: { on: true, playing: true, title: T('Night patrol'), artist: T('Cobalt'), dur: 414, pos: 92, at: now, next: true, prev: true, rate: 1 },
      timers: [{ id: 's1', label: T('Boss'), ends: now + 754e3, secs: 1200 }, { id: 's2', label: T('Tea'), ends: now + 1.71e6, secs: 1800 }],
      words: { off: 0, lines: lines },
      rates: { date: '', source: 'NBU', currency: 'UAH', uah: { USD: 41.5, EUR: 48.2, PLN: 11.4, GBP: 55.6 } }
    };
  };
  function some(l) { return !!(l && l.length); }
  /** Is there nothing of yours of this kind yet? */
  B.none = function (kind, d) {
    var v = d[kind];
    return kind === 'pins' || kind === 'timers' ? !some(v) : kind === 'notes' ? !String(v || '').trim() : kind === 'now' ? !(v && v.on) : kind === 'words' ? !(v && some(v.lines)) :
      kind === 'raven' || kind === 'drawings' ? !(v && some(v.list)) && !(v && v.requests) : kind === 'rates' ? !(v && v.uah) : false;
  };
  /** When the real thing comes: said about a block that shows a sample. */
  B.waits = { raven: 'Letters come here when somebody writes', timers: 'Your timers will run here', now: 'The song from any tab will be here', words: 'Lyrics come with YouTube Music', notes: 'Your notes will be here', pins: 'Your sites will be here', drawings: 'Your drawings will be here', rates: 'The rates come with the internet' };

  // ───────────── the emblem ─────────────
  var SCOPE = '<svg class="scope" viewBox="0 0 100 100" aria-hidden="true"><circle class="ring2" cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="1"/>' +
    '<circle cx="50" cy="50" r="28" fill="none" stroke="currentColor" stroke-width="3"/><path d="M50 6v26M50 68v26M6 50h26M68 50h26" stroke="currentColor" stroke-width="3"/>' +
    '<circle cx="50" cy="50" r="3" fill="currentColor"/><path class="sweep" d="M50 50L50 4A46 46 0 0 1 82.5 17.5z" fill="currentColor" opacity=".08"/></svg>';
  // Knight's crosshair, the same shapes as the program's icon (src/ThemeIcon.cs)
  var AIM = '<path d="M128.2 100.8L155.5 128.2 128.2 155.5 100.8 128.2zM84.4 117.2V136.4H35.2L16 117.2zM170.6 117.2H219.8L239 136.4H170.6zM118.6 80.3V31L137.8 11.9V80.3zM118.6 174.7H137.8V224L118.6 243.1z' +
    'M66.5 100.8V70L73.5 63H104.2V77H80.5V100.8zM188.5 100.8V70L181.5 63H150.8V77H174.5V100.8zM66.5 152.8V183.6L73.5 190.6H104.2V176.6H80.5V152.8zM188.5 152.8V183.6L181.5 190.6H150.8V176.6H174.5V152.8z"/>';
  var CROSS = '<svg class="scope aim" viewBox="4 4 247 247" fill="currentColor" aria-hidden="true"><g transform="translate(5 6)" opacity=".3">' + AIM + '</g>' + AIM + '</svg>';
  // the dagger as a reticle: its guard is the level line, its blade the vertical one
  var DAGGER = '<svg class="scope dagger" viewBox="0 0 100 100" aria-hidden="true"><circle class="ring2" cx="50" cy="50" r="46" fill="none" stroke="currentColor" stroke-width="1"/>' +
    '<circle cx="50" cy="50" r="30" fill="none" stroke="currentColor" stroke-width="2.6"/><circle cx="50" cy="50" r="25.5" fill="none" stroke="currentColor" stroke-width=".8"/><path d="M4 50H20M80 50H96" stroke="currentColor" stroke-width="2.6"/>' +
    '<g transform="translate(35.2 3) scale(.69)"><path class="halo" d="M15.6 10H24.4L26.5 48Q36 47 41 47M0 60Q8 60 13 54L15 65.5 10 82.5 15 103 12 120.5 18.5 137.5 20.5 120.5 27 104 24.5 86.7 29.9 63.3 27 51"/>' +
    '<path d="M15 65.5C15.4 60.3 13.1667 53.6667 12 51H27C28.7325 56.8472 29.5661 60.8087 29.9134 63.3446C30.2455 65.7697 29.8071 68.2225 29.298 70.6167C27.9876 76.78 26.8588 78.8063 25.5807 81.5303C24.8241 83.1427 24.4842 84.9225 24.5418 86.7026C24.8943 97.6011 27.3475 98.4397 27 104C26.5 112 23.1723 114.71 20.5 120.5C17.5 127 17.5 131 18.5 137.5C13 131.5 12 129.5 12 120.5C12 112.5 16 109.5 15 103C14 96.5 10 88.5 10 82.5C10 76.5 14.5 72 15 65.5Z" fill="#9D9D9D"/><path d="M15.6 10H24.4L26.5 50H13.5L15.6 10Z" fill="#735332"/>' +
    '<path d="M18.5 137.5C17.8934 136.113 17.325 134.728 16.8228 133.319C12.7831 125.269 18.199 117.51 20.4959 109.629C22.2357 104.685 22.1723 98.8567 19.7831 94.1539C18.4293 91.0553 17.5216 87.8574 17.5496 84.5C18.2112 78.5366 20.7149 72.5701 22.3558 66.5868C23.7037 62.8096 22.7424 58.6953 21.29 55.1661C20.7463 53.7649 20.1657 52.3885 19.5751 51C20.1037 52.4131 20.6255 53.813 21.1115 55.2312C22.4217 58.8433 23.201 62.7841 21.7944 66.4132C19.9827 72.3923 17.3856 78.053 16.6007 84.5C16.5281 87.9753 17.4961 91.4327 18.8587 94.5353C21.1919 99.2161 21.2593 104.437 19.6544 109.371C17.5422 117.046 12.2211 125.472 16.6451 133.386C17.2057 134.78 17.8329 136.141 18.5 137.5Z" fill="#C6C6C6"/>' +
    '<path d="M0 60C8 60 6.32401 51.9999 20.5 51.9999C34.676 51.9999 33.9641 47 40.9641 47" stroke-width="6" stroke="#E09142" fill="none"/><path d="M15.638 0.233577C15.818 0.0826919 16.0454 0 16.2803 0H23.7197C23.9546 0 24.182 0.082692 24.362 0.233577L26.5432 2.06158C26.8246 2.29746 26.9541 2.66863 26.8806 3.0284L25.4136 10.2004C25.3184 10.6658 24.9089 11 24.4338 11H15.5662C15.0911 11 14.6816 10.6658 14.5864 10.2004L13.1194 3.0284C13.0459 2.66863 13.1754 2.29746 13.4568 2.06158L15.638 0.233577Z" fill="#E09142"/></g></svg>';
  B.add('emblem', {
    name: 'Emblem', about: 'The scope and the name', icon: '<circle cx="12" cy="12" r="6"/><path d="M12 2v6M12 16v6M2 12h6M16 12h6"/>',
    styles: [['hero', 'Whole'], ['line', 'In a line'], ['name', 'Name only']],
    opts: [['mark', 'Picture', 'scope', [['scope', 'Scope'], ['dagger', 'Dagger'], ['cross', 'Angular crosshair']], ['hero', 'line']], ['tag', 'Motto', true]],
    make: function (box) {
      return { draw: function (style, opt) {
        box.className = 'blk b-emblem is-' + style + (style === 'hero' ? ' nt-hero' : '');
        box.textContent = '';
        if (style !== 'name') box.appendChild(art(opt.mark === 'dagger' ? DAGGER : opt.mark === 'cross' ? CROSS : SCOPE, 'b-scope'));
        var t = el('div', 'b-names');
        t.appendChild(el('h1', null, 'Sidearm'));
        if (opt.tag) t.appendChild(el('p', 'tag', 'Switching to your sidearm is faster than opening a browser.'));
        box.appendChild(t);
      } };
    }
  });

  // ───────────── the clock ─────────────
  var ROMAN = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  function round(n, r, draw) { var s = ''; for (var i = 0; i < n; i++) { var a = i / n * 2 * Math.PI; s += draw(i, (100 + Math.sin(a) * r).toFixed(2), (100 - Math.cos(a) * r).toFixed(2)); } return s; }
  function ticks(nums) {
    return round(60, 0, function (i) { var big = i % 5 === 0, q = i % 15 === 0 && !nums; return '<path d="M100 ' + (big ? 10 : 13) + 'V' + (nums ? 16 : q ? 26 : big ? 21 : 16) + '" class="' + (q ? 'q' : big ? 'h' : 'm') + '" transform="rotate(' + i * 6 + ' 100 100)"/>'; }) +
      (nums ? round(12, 71, function (i, x, y) { return '<text x="' + x + '" y="' + y + '" class="num' + (i % 3 ? '' : ' big') + '">' + (nums === 'roman' ? ROMAN[i] : i || 12) + '</text>'; }) : '');
  }
  var FRAMES = {
    tower: '<circle cx="100" cy="100" r="97" class="rim"/><circle cx="100" cy="100" r="89" class="stone"/>' + round(24, 0, function (i) { return '<path d="M100 3V19" class="joint" transform="rotate(' + (i * 15 + 7.5) + ' 100 100)"/>'; }) + '<circle cx="100" cy="100" r="81" class="rim2"/>',
    porthole: '<circle cx="100" cy="100" r="97" class="rim"/><circle cx="100" cy="100" r="89" class="brass"/>' + round(8, 89, function (i, x, y) { return '<circle cx="' + x + '" cy="' + y + '" r="4" class="bolt"/><path d="M' + (x - 2.4) + ' ' + y + 'h4.8" class="slot" transform="rotate(' + i * 53 + ' ' + x + ' ' + y + ')"/>'; }) + '<circle cx="100" cy="100" r="80.5" class="rim2"/>'
  };
  function dial(nums, frame) {
    return '<svg viewBox="0 0 200 200" class="ck-dial" aria-hidden="true">' + (FRAMES[frame] || '<circle cx="100" cy="100" r="96" class="rim"/>') + '<g' + (FRAMES[frame] ? ' transform="translate(17 17) scale(.83)"' : '') + '><g class="tk">' + ticks(nums) + '</g>' +
      '<g data-hand="h"><path d="M100 112V52" class="hh"/></g><g data-hand="m"><path d="M100 116V26" class="mh"/></g><g data-hand="s"><path d="M100 122V18" class="sh"/></g><circle cx="100" cy="100" r="4.5" class="pin0"/></g></svg>';
  }
  /** A tower of its own: the dial in stone, and a window under it where the sun or the moon goes by. */
  function tower(nums) {
    var rows = '', x, y, i;
    for (i = 0; i < 8; i++) { y = 88 + i * 21; rows += 'M38 ' + y + 'H162'; for (x = i % 2 ? 52 : 66; x < 160; x += 28) if (y > 200 || Math.abs(x - 100) > 54) rows += 'M' + x + ' ' + y + 'v21'; }
    return '<svg viewBox="16 -6 168 270" class="ck-dial ck-tower" aria-hidden="true"><path d="M100 14V-4" class="pole"/><path d="M100.5 -4C108 -7 112 0 121 -3L117 2 121 7C112 10 108 3 100.5 6z" class="flag"/>' +
      '<path d="M100 10C107 38 134 60 168 74H32C66 60 93 38 100 10z" class="roof"/><path d="M87 40Q100 45 113 40M71 54Q100 62 129 54M52 66Q100 76 148 66" class="tiles"/>' +
      '<path d="M38 84H162V254H38z" class="wall"/><path d="' + rows + '" class="mortar"/><path d="M38 84H50V254H38z" class="lit"/><path d="M146 84H162V254H146z" class="dusk"/>' +
      '<path d="M28 74H172V84H28z" class="ledge"/><path d="M34 84h9v6h-9zM52 84h9v6h-9zM70 84h9v6h-9zM121 84h9v6h-9zM139 84h9v6h-9zM157 84h9v6h-9z" class="ledge"/><path d="M28 252H172V262H28z" class="ledge"/>' +
      '<svg x="43" y="93" width="114" height="114" viewBox="0 0 200 200"><circle cx="100" cy="100" r="98" class="stone2"/><circle cx="100" cy="100" r="91" class="rim2"/><g transform="translate(5 5) scale(.95)"><g class="tk">' + ticks(nums) + '</g><g data-hand="h"><path d="M100 114L93.5 100 100 46 106.5 100z" class="ph"/></g><g data-hand="m"><path d="M100 118L95.5 100 100 20 104.5 100z" class="ph"/></g><g data-hand="s"><path d="M100 122V18" class="sh"/></g><circle cx="100" cy="100" r="6" class="pin0"/></g></svg>' +
      '<svg x="78" y="213" width="44" height="35" viewBox="0 0 44 35"><path d="M2 35V20A20 18 0 0 1 42 20V35z" class="sky"/><g data-sky><circle cx="22" cy="14" r="6" class="sun"/><path d="M24.5 8.5A6 6 0 1 0 28 17A5 5 0 0 1 24.5 8.5z" class="moon"/></g><path d="M1.5 35V20A20.5 18.5 0 0 1 42.5 20V35M22 1.5V35M2 24H42" class="frame"/></svg></svg>';
  }
  /** A field watch on its strap: twelve large numerals, the other twelve hours inside them, the day in a window. */
  function watch() {
    var strap = function (y) { return '<path d="M64 ' + y + 'H136V' + (y + 62) + 'H64z" class="strap"/><path d="M80 ' + y + 'V' + (y + 62) + 'M120 ' + y + 'V' + (y + 62) + '" class="seam"/><path d="M95 ' + y + 'H105V' + (y + 62) + 'H95z" class="stripe"/>'; };
    return '<svg viewBox="12 0 176 256" class="ck-dial ck-watch" aria-hidden="true">' + strap(0) + strap(194) +
      '<path d="M54 46H146L156 72H44zM54 210H146L156 184H44z" class="lug"/><path d="M178 118H187V138H178z" class="crown"/><circle cx="100" cy="128" r="82" class="case"/>' +
      '<svg x="22" y="50" width="156" height="156" viewBox="0 0 200 200"><circle cx="100" cy="100" r="99" class="bezel"/><g class="bz">' + round(60, 0, function (i) { return i ? '<path d="M100 ' + (i % 5 ? 6 : 4) + 'V' + (i % 5 ? 10 : 14) + '" transform="rotate(' + i * 6 + ' 100 100)"/>' : ''; }) + '</g><path d="M100 15L92 3H108z" class="mark0"/>' +
      '<circle cx="100" cy="100" r="82" class="plate"/><g class="tk">' + round(60, 0, function (i) { return '<path d="M100 21V' + (i % 5 ? 25 : 29) + '" class="' + (i % 5 ? 'm' : 'h') + '" transform="rotate(' + i * 6 + ' 100 100)"/>'; }) + '</g>' +
      round(12, 60, function (i, x, y) { return i === 3 ? '' : '<text x="' + x + '" y="' + y + '" class="num">' + (i || 12) + '</text>'; }) + round(12, 40, function (i, x, y) { return '<text x="' + x + '" y="' + y + '" class="num in">' + (i ? i + 12 : 24) + '</text>'; }) +
      '<path d="M148 90H172V110H148z" class="win"/><text x="160" y="100.5" class="day" data-day></text>' +
      '<g data-hand="h"><path d="M97 100V84L94 78 100 50 106 78 103 84V100z" class="lume"/></g><g data-hand="m"><path d="M97.5 100V78L95.5 72 100 24 104.5 72 102.5 78V100z" class="lume"/></g><g data-hand="s"><path d="M100 124V22" class="sh"/><circle cx="100" cy="40" r="3.5" class="dot"/></g><circle cx="100" cy="100" r="5" class="pin0"/></svg></svg>';
  }
  var DAY = '<svg viewBox="0 0 200 200" class="ck-ring" aria-hidden="true"><circle cx="100" cy="100" r="88" class="track"/><circle cx="100" cy="100" r="88" class="arc" pathLength="1440" transform="rotate(-90 100 100)"/>' +
    '<g class="marks"><path d="M100 2V8M198 100H192M100 198V192M2 100H8"/></g><g data-hand="d"><circle cx="100" cy="12" r="7" class="knob"/></g></svg>';
  // the planet goes round the sun once in 12 hours, its moon round it once an hour, and the comet once a minute
  var ORBIT = '<svg viewBox="0 0 200 200" class="ck-orbit" aria-hidden="true"><g class="stars">' + round(22, 1, function (i) { var h = hash('star' + i * 7919); return '<circle cx="' + (8 + h % 184) + '" cy="' + (8 + (h >>> 9) % 184) + '" r="' + (.5 + (h >>> 5) % 3 * .3).toFixed(1) + '"/>'; }) + '</g>' +
    '<circle cx="100" cy="100" r="95" class="path far"/><circle cx="100" cy="100" r="58" class="path"/><g class="hours">' + round(12, 84, function (i, x, y) { return '<circle cx="' + x + '" cy="' + y + '" r="' + (i % 3 ? 1.3 : 2.6) + '"/>'; }) + '</g>' +
    '<circle cx="100" cy="100" r="24" class="shine"/><circle cx="100" cy="100" r="11" class="sun"/>' +
    '<g data-hand="h"><g transform="translate(100 42)"><g data-up><circle r="21" class="path near"/><circle r="8.5" class="planet"/><path d="M-8.5 0A8.5 8.5 0 0 0 8.5 0A11 5 0 0 1 -8.5 0z" class="shade"/><g data-moon><circle cy="-21" r="4" class="moon"/></g></g></g></g>' +
    '<g data-hand="s"><path d="M100 5A95 95 0 0 0 76 8" class="tail"/><circle cx="100" cy="5" r="2.6" class="comet"/></g></svg>';
  var WORDS = {
    en: { h: ['twelve', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven'], m: { 5: 'five', 10: 'ten', 15: 'quarter', 20: 'twenty', 25: 'twenty-five', 30: 'half' } },
    uk: { h: ['дванадцята', 'перша', 'друга', 'третя', 'четверта', 'пʼята', 'шоста', 'сьома', 'восьма', 'девʼята', 'десята', 'одинадцята'], to: ['дванадцяту', 'першу', 'другу', 'третю', 'четверту', 'пʼяту', 'шосту', 'сьому', 'восьму', 'девʼяту', 'десяту', 'одинадцяту'], m: { 5: 'пʼять', 10: 'десять', 15: 'чверть', 20: 'двадцять', 25: 'двадцять пʼять', 30: 'пів' } }
  };
  /** The time as people say it, to five minutes: "Quarter to ten", «За чверть десята». */
  function inWords(h, m) {
    var ua = uk(), w = ua ? WORDS.uk : WORDS.en, r = Math.round(m / 5) * 5, H = h % 12, N = (H + 1) % 12, s;
    if (r === 60) { r = 0; H = N; }
    if (!r) s = ua ? (m ? 'десь ' : 'рівно ') + w.h[H] : m ? 'about ' + w.h[H] : w.h[H] + ' o\u2019clock';
    else if (r <= 30) s = ua ? w.m[r] + ' на ' + w.to[N] : w.m[r] + ' past ' + w.h[H];
    else s = ua ? 'за ' + w.m[60 - r] + ' ' + w.h[N] : w.m[60 - r] + ' to ' + w.h[N];
    return s.charAt(0).toUpperCase() + s.slice(1);
  }
  B.inWords = inWords;
  /** One card of a station board. Set it with card.say('21'); it turns over when the text changes. */
  function flipCard() {
    var n = raw('span', 'fl'), half = function (cls, v) { var h = el('span', cls); h.appendChild(el('b', null, v)); return h; }, now = null;
    n.say = function (v) {
      if (v === now) return;
      var old = now; now = v; n.textContent = '';
      n.appendChild(half('fl-a', v)); n.appendChild(half('fl-b', v));
      if (old === null || !lively() || !n.isConnected || document.hidden) return;
      var top = half('fl-a', old), under = half('fl-b', old), leaf = half('fl-b', v);
      n.appendChild(under); n.appendChild(leaf); n.appendChild(top);
      top.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }], { duration: 130, easing: 'ease-in', fill: 'forwards' });
      leaf.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0)' }], { duration: 150, delay: 130, easing: 'cubic-bezier(.2,.9,.3,1.25)', fill: 'both' }).onfinish = function () { top.remove(); under.remove(); leaf.remove(); };
    };
    return n;
  }
  B.add('clock', {
    name: 'Clock', about: 'The time and the date', icon: '<circle cx="12" cy="12" r="9"/><path d="M12 6.5V12l3.5 2.5"/>',
    styles: [['digits', 'Digits'], ['dial', 'Hands'], ['ring', 'Day ring'], ['flip', 'Station board'], ['orbit', 'Orbit'], ['band', 'Day band'], ['words', 'In words'], ['tower', 'Clock tower'], ['watch', 'Field watch']],
    opts: [['date', 'Date', true], ['seconds', 'Seconds', false, null, ['digits', 'dial', 'ring', 'flip', 'orbit', 'band', 'tower', 'watch']], ['h12', '12 hours', false, null, ['digits', 'dial', 'ring', 'flip', 'orbit', 'band', 'tower']],
      ['nums', 'Numerals', 'none', [['none', 'None'], ['arabic', '1 2 3'], ['roman', 'I II III']], ['dial', 'tower']], ['frame', 'Frame', 'thin', [['thin', 'Slim'], ['tower', 'Tower'], ['porthole', 'Porthole']], ['dial']],
      ['digits', 'Digits too', false, null, ['dial', 'tower', 'watch']], ['time', 'Digits too', true, null, ['orbit']]],
    make: function (box, ctx) {
      var style, opt, time, sec, date, hands = {}, arc, half, up, moon, mark, share, flips, sky, dayNo, me = {
        wants: 'min',
        draw: function (st, o) {
          style = st; opt = o; me.wants = o.seconds && st !== 'words' ? 'sec' : 'min';
          box.className = 'blk b-clock is-' + st + flag('framed', st === 'dial' && o.frame !== 'thin'); box.textContent = ''; hands = {}; arc = up = moon = mark = share = flips = sky = dayNo = null;
          time = raw('time', 'ck-time'); sec = raw('small', 'ck-sec'); half = raw('small', 'ck-half'); date = raw('div', 'ck-date');
          var round = st === 'dial' || st === 'ring' || st === 'orbit' || st === 'tower' || st === 'watch', t = el('div', 'ck-t');
          if (round) {
            var face = art(st === 'dial' ? dial(o.nums === 'none' ? '' : o.nums, o.frame) : st === 'ring' ? DAY : st === 'tower' ? tower(o.nums === 'none' ? '' : o.nums) : st === 'watch' ? watch() : ORBIT, 'ck-face');
            face.querySelectorAll('[data-hand]').forEach(function (g) { hands[g.dataset.hand] = g; });
            arc = face.querySelector('.arc'); up = face.querySelector('[data-up]'); moon = face.querySelector('[data-moon]'); sky = face.querySelector('[data-sky]'); dayNo = face.querySelector('[data-day]');
            if (hands.s && !o.seconds) hands.s.remove();
            box.appendChild(face);
          }
          if (st === 'flip') {
            flips = [flipCard(), flipCard()]; if (o.seconds) flips.push(flipCard());
            var board = el('div', 'ck-board'); flips.forEach(function (f) { board.appendChild(f); });
            if (o.h12) board.appendChild(half);
            t.appendChild(board);
          } else if (st === 'digits' || st === 'ring' || st === 'band' || (st === 'dial' || st === 'tower' || st === 'watch') && o.digits || st === 'orbit' && o.time) {
            var line = el('div', 'ck-line'); line.appendChild(time); if (o.seconds) line.appendChild(sec); if (o.h12) line.appendChild(half);
            (st === 'ring' ? box.querySelector('.ck-face') : t).appendChild(line);
          } else if (st === 'words') t.appendChild(time);
          if (o.date) t.appendChild(date);
          if (t.childNodes.length) box.appendChild(t);
          if (st === 'band') {
            var b = el('div', 'ck-band'); mark = b.appendChild(el('i')); box.appendChild(b);
            var hrs = raw('div', 'ck-hours'); (o.h12 ? ['12', '6', '12', '6', '12'] : ['0', '6', '12', '18', '24']).forEach(function (x) { hrs.appendChild(el('span', null, x)); }); box.appendChild(hrs);
            share = raw('div', 'ck-share'); t.appendChild(share);
          }
          me.tick();
        },
        tick: function () {
          var d = ctx.mini ? new Date(2026, 11, 25, 21, 47, 8) : new Date(), h = d.getHours(), m = d.getMinutes(), s = d.getSeconds(), hh = opt.h12 ? String(h % 12 || 12) : two(h);
          time.textContent = style === 'words' ? inWords(h, m) : hh + ':' + two(m);
          sec.textContent = two(s); half.textContent = h < 12 ? 'AM' : 'PM';
          date.textContent = dateLine(d); if (dayNo) dayNo.textContent = d.getDate();
          if (flips) { flips[0].say(hh); flips[1].say(two(m)); if (flips[2]) flips[2].say(two(s)); }
          var turn = function (g, a) { if (g) g.setAttribute('transform', 'rotate(' + a.toFixed(2) + ' 100 100)'); };
          turn(hands.h, (h % 12) * 30 + m / 2); turn(hands.m, m * 6 + (opt.seconds ? s / 10 : 0)); turn(hands.s, s * 6);
          turn(hands.d, (h * 60 + m) / 4); if (arc) arc.setAttribute('stroke-dasharray', (h * 60 + m) + ' 1440');
          if (up) up.setAttribute('transform', 'rotate(' + (-(h % 12) * 30 - m / 2).toFixed(2) + ')'); // the moon's hour starts at the top, wherever the planet is
          if (moon) moon.setAttribute('transform', 'rotate(' + m * 6 + ')');
          if (sky) { // from six to six the sun crosses the window, then the moon does
            var day = h >= 6 && h < 18, way = ((h + 18) % 12 * 60 + m) / 720; sky.setAttribute('class', day ? 'day' : 'night'); sky.parentNode.setAttribute('class', day ? 'day' : 'night');
            sky.setAttribute('transform', 'translate(' + (way * 26 - 13).toFixed(1) + ' ' + (Math.pow(way * 2 - 1, 2) * 9).toFixed(1) + ')');
          }
          if (mark) { var p = (h * 60 + m) / 14.4; mark.style.left = p.toFixed(2) + '%'; share.textContent = T(Math.round(p) + ' % of the day'); }
        }
      };
      return me;
    }
  });

  // ───────────── search: the command bar, on the page ─────────────
  /** Your own prefixes from Settings → Search, a few of them, then what the bar can do besides searching. */
  function quickCommands() {
    var b = {}, out = [];
    try { b = JSON.parse(localStorage.getItem('sidearm.bangs') || '{}') || {}; } catch (e) {}
    ['y', uk() ? 'wu' : 'w', 'i', 't', 'a'].concat(Object.keys(b)).forEach(function (k) { if (b[k] && out.length < 4 && !out.some(function (x) { return x[0] === k; })) out.push([k, b[k].name || k, k + ' ']); });
    return out.concat([['timer 5m', '', 'timer 5m'], ['n', 'A note', 'n '], ['100 usd', '', '100 usd']]);
  }
  B.add('search', {
    name: 'Search bar', about: 'The command bar, on the page', icon: '<circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/>',
    styles: [['bar', 'Bar'], ['pill', 'Pill'], ['line', 'Command line'], ['big', 'Large, with commands'], ['under', 'Underlined']],
    opts: [['mark', 'Magnifier', true, null, ['bar', 'pill', 'big', 'under']], ['quick', 'Quick commands', false, null, ['bar', 'pill', 'line', 'under']]],
    make: function (box, ctx) {
      var inp = el('input', 'se-in'), mark = el('span', 'se-mark'), row = el('div', 'se-quick'), field = el('label', 'se-field');
      inp.type = 'text'; inp.spellcheck = false; inp.autocomplete = 'off';
      inp.placeholder = T('Search, an address or a prefix'); inp.setAttribute('aria-label', T('Search, an address or a prefix'));
      // Tab search, as in the command bar: the start of a site's name, Tab, and the search is on that site
      var Q = window.SidearmQuery, site = null, from = '', chip = el('span', 'se-site'), tab = el('span', 'se-tab'); chip.hidden = tab.hidden = true; chip.dataset.raw = tab.dataset.raw = '';
      function near() {
        var b = {}; try { b = JSON.parse(localStorage.getItem('sidearm.bangs') || '{}') || {}; } catch (e) {}
        var kind = Q && !site ? Q.resolve(inp.value, { bangs: b }).kind : '';
        return kind === 'search' || kind === 'url' ? Q.siteMatches(inp.value, { bangs: b })[0] : null;
      }
      function hint() { var s = near(); tab.hidden = !s; tab.textContent = ''; if (s) { tab.appendChild(raw('kbd', null, 'Tab')); tab.appendChild(document.createTextNode(' ' + s.name)); } }
      function pick(s) { site = s; chip.hidden = !s; chip.textContent = s ? s.name : ''; inp.placeholder = T(s ? 'type your search' : 'Search, an address or a prefix'); hint(); }
      inp.addEventListener('input', hint);
      inp.addEventListener('keydown', function (e) {
        if (e.key === 'Escape') { e.stopPropagation(); if (inp.value || site) { inp.value = ''; pick(null); } else inp.blur(); return; }
        if (e.key === 'Tab' && !e.shiftKey) { var s = near(); if (s) { e.preventDefault(); from = inp.value; inp.value = ''; pick(s); } return; }
        if (e.key === 'Backspace' && site && !inp.selectionStart && !inp.selectionEnd) { e.preventDefault(); if (!inp.value) inp.value = from; pick(null); return; }
        if (e.key !== 'Enter' || e.isComposing || !inp.value.trim()) return;
        e.preventDefault();
        ctx.post({ t: 'home-run', text: site ? Q.onSite(inp.value, site).typed : inp.value.trim(), newTab: e.shiftKey });
        inp.value = ''; pick(null);
      });
      field.appendChild(mark); field.appendChild(chip); field.appendChild(inp); field.appendChild(tab); box.appendChild(field); box.appendChild(row);
      return { draw: function (style, opt) {
        var quick = style === 'big' || opt.quick;
        box.className = 'blk b-search is-' + style; field.className = 'se-field card';
        mark.innerHTML = style === 'line' ? '<b>›</b>' : '<svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="M20 20l-4.3-4.3"/></svg>';
        mark.hidden = style !== 'line' && !opt.mark;
        row.hidden = !quick; row.textContent = '';
        if (quick) quickCommands().forEach(function (x) { // a tap writes it into the bar; the rest is yours
          var b = button('chip', null, null, function () { pick(null); inp.value = x[2]; hint(); inp.focus(); inp.setSelectionRange(x[2].length, x[2].length); });
          b.appendChild(raw('b', null, x[0])); if (x[1]) b.appendChild(el('span', null, x[1])); row.appendChild(b);
        });
      } };
    }
  });

  // ───────────── pinned sites ─────────────
  var MAX_PINS = 12;
  var COMPASS = '<svg viewBox="0 0 200 104" aria-hidden="true"><path d="M4 100A96 96 0 0 1 196 100" class="edge"/><path d="M40 100A60 60 0 0 1 160 100" class="edge in"/>' +
    (function () { var s = ''; for (var i = 0; i <= 36; i++) s += '<path d="M100 ' + (i % 6 ? 44 : 48) + 'V40" class="' + (i % 6 ? 'm' : 'q') + '" transform="rotate(' + (i * 5 - 90) + ' 100 100)"/>'; return s; })() +
    '<g class="needle"><path d="M100 46L104.5 100H95.5z"/></g></svg>';
  // a coat of arms for every site: the tinctures and the division come from its address, so they never change
  var TINCTURES = [['#8c2323', '#d9a441'], ['#2b4c7e', '#eee4cb'], ['#3f6330', '#d9a441'], ['#5d3266', '#eee4cb'], ['#2f2822', '#d9a441'], ['#8c2323', '#eee4cb'], ['#2b4c7e', '#d9a441'], ['#a9691c', '#eee4cb']];
  var FIELDS = ['M32 0H64V74H32z', 'M0 0H64L0 64z', 'M0 74V56L32 30 64 56V74z', 'M32 0H64V34H32zM0 34H32V74H0z', 'M0 0H64V20H0z', 'M0 14L50 74H28L0 40z', 'M22 0H42V74H22z'], shields = 0;
  function shield(key) {
    var h = hash(key), t = TINCTURES[h % TINCTURES.length], id = 'sh' + ++shields, d = 'M32 2C40 6 52 7 61 5V36C61 54 49 65 32 72C15 65 3 54 3 36V5C12 7 24 6 32 2z';
    return '<svg viewBox="0 0 64 74" aria-hidden="true"><clipPath id="' + id + '"><path d="' + d + '"/></clipPath><path d="' + d + '" fill="' + t[0] + '"/><g clip-path="url(#' + id + ')"><path d="' + FIELDS[(h >>> 7) % FIELDS.length] + '" fill="' + t[1] + '"/><path d="M0 0H32V74H0z" fill="#fff" opacity=".1"/></g><path d="' + d + '" class="edge"/></svg>';
  }
  // an ammunition box for every site: its paint comes from the address, as the shields' colors do
  var PAINTS = [['#4d5a38', '#3a4529'], ['#6d6442', '#544c30'], ['#3c4b42', '#2b3730'], ['#5a4a38', '#443729'], ['#4a5252', '#363d3d']];
  function crate(key) {
    var c = PAINTS[hash(key) % PAINTS.length];
    return '<svg viewBox="0 0 76 64" aria-hidden="true"><path d="M26 9V3H50V9" class="grip"/><path d="M5 17H71V60a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" fill="' + c[0] + '"/><path d="M2 9H74V19H2z" fill="' + c[1] + '"/><path d="M2 9H74V11.5H2z" fill="#fff" opacity=".16"/>' +
      '<path d="M10 24H66V57H10z" fill="none" stroke="#000" stroke-opacity=".28" stroke-width="1.5"/><path d="M11.5 25.5H67.5V58.5H11.5z" fill="none" stroke="#fff" stroke-opacity=".08"/><path d="M5 52L71 34V60a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2z" fill="#000" opacity=".1"/><path d="M33 14H43V27H33z" class="latch"/><path d="M36 18H40V23H36z" fill="#000" opacity=".4"/></svg>';
  }
  B.add('pins', {
    name: 'Pinned sites', about: 'Up to 12 sites, one click away', icon: '<rect x="4" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.8"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.8"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.8"/>',
    styles: [['icons', 'Icons'], ['chips', 'Chips'], ['list', 'List'], ['tiles', 'Tiles'], ['covers', 'Covers'], ['circles', 'Circles'], ['dock', 'Dock'], ['dial', 'Compass'], ['shields', 'Shields'], ['crates', 'Ammo boxes']],
    opts: [['names', 'Names', true, null, ['icons', 'tiles', 'covers', 'circles', 'dial', 'shields', 'crates']], ['mark', 'Mark', 'icon', [['icon', 'Site icon'], ['letter', 'Letter'], ['key', 'With keys 1–9']]]],
    on: ['pins'],
    shows: function (d) { return !!d.pins; },
    make: function (box, ctx) {
      var from = -1, style = 'icons', opt = {};
      function list() { return ctx.data.pins || []; }
      function save(l) { ctx.data.pins = l; ctx.post({ t: 'pins-set', list: l }); draw(); }
      function draw() {
        if (box.querySelector('.pin-form input:focus')) return; // you're typing an address
        var all = list(), n = all.length;
        box.className = 'blk b-pins pins is-' + style + flag('card', style === 'list' || style === 'dock') + flag('no-names', opt.names === false && /^(icons|tiles|covers|circles|dial|shields|crates)$/.test(style));
        box.textContent = ''; box.style.setProperty('--n', Math.max(1, n)); box.style.setProperty('--most', (n < 6 ? 158 : n < 9 ? 190 : 222) + 'px');
        if (style === 'dial') { box.appendChild(art(COMPASS, 'pn-rose')); say = box.appendChild(raw('span', 'pn-say')); }
        all.forEach(function (p, i) {
          var a = el('a', 'pin');
          a.href = p.url; a.title = p.title + '\n' + host(p.url); a.draggable = !ctx.mini;
          var ico = el('span', 'ico'); if (style === 'shields') ico.appendChild(art(shield(host(p.url)), 'pn-shield')); if (style === 'crates') ico.appendChild(art(crate(host(p.url)), 'pn-crate'));
          a.style.setProperty('--h', hash(host(p.url)) % 360); a.style.setProperty('--k', i);
          ico.appendChild(raw('b', null, (p.title || host(p.url)).trim().charAt(0).toUpperCase()));
          if (p.icon && opt.mark !== 'letter') {
            var pic = function (cls, done) {
              var img = new Image(); img.className = cls;
              img.alt = ''; img.referrerPolicy = 'no-referrer';
              img.onload = function () { if (img.naturalWidth > 1) done(); };
              img.onerror = function () { img.remove(); };
              img.src = p.icon; return img;
            };
            ico.appendChild(pic('', function () { ico.classList.add('has-img'); }));
            if (style === 'covers') a.appendChild(pic('blur', function () { a.classList.add('has-blur'); })); // the site's own colors, from its icon
          }
          if (opt.mark === 'key' && i < 9) ico.appendChild(raw('i', 'pn-key', i + 1));
          a.appendChild(ico);
          a.appendChild(raw('span', 'nm', p.title));
          if (style === 'list' || style === 'covers') a.appendChild(raw('span', 'at', host(p.url)));
          if (style === 'dial') { a.addEventListener('pointerenter', function () { point(p, i, n); }); a.addEventListener('focus', function () { point(p, i, n); }); }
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
        if (n < MAX_PINS) box.appendChild(add());
        if (style === 'dial' && n) point(all[0], 0, n);
      }
      var say = null;
      function point(p, i, n) { box.style.setProperty('--to', (((i + .5) / n - .5) * 180).toFixed(1) + 'deg'); if (say) say.textContent = p.title || host(p.url); } // the compass needle
      // the dock: icons near the pointer come up, and their neighbours make room
      function wave(x) {
        box.querySelectorAll('.pin').forEach(function (n) {
          var r = n.offsetLeft + n.offsetWidth / 2, d = x == null ? 1e3 : r - x, k = Math.max(0, 1 - Math.abs(d) / 150);
          n.style.setProperty('--s', (1 + .42 * k * k).toFixed(3)); n.style.setProperty('--dx', (Math.sign(d) * Math.min(1, Math.abs(d) / 60) * k * 15).toFixed(1) + 'px');
        });
      }
      if (!ctx.mini) {
        box.addEventListener('pointermove', function (e) { if (style === 'dock' && e.pointerType === 'mouse' && from < 0 && lively()) wave(e.clientX - box.getBoundingClientRect().left); });
        box.addEventListener('pointerleave', function () { if (style === 'dock') wave(null); });
        window.addEventListener('keydown', function (e) { // 1–9 open the sites, when their numbers are shown
          var k = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
          if (!k || opt.mark !== 'key' || !box.isConnected || e.defaultPrevented || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || box.closest('.editing') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
          var a = box.querySelectorAll('a.pin')[k[1] - 1]; if (a) { e.preventDefault(); a.click(); }
        });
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
  var RADAR = '<svg viewBox="0 0 200 200" aria-hidden="true"><circle cx="100" cy="100" r="96"/><circle cx="100" cy="100" r="66"/><circle cx="100" cy="100" r="36"/><path d="M100 4V196M4 100H196"/><path d="M100 100L100 4A96 96 0 0 1 172 36z" class="sweep"/><circle cx="100" cy="100" r="3" class="me"/></svg>';
  B.add('raven', {
    name: 'Raven', about: 'Who wrote to you', icon: '<g transform="translate(2.5 2) scale(.385)"><path d="' + WING + '" fill="currentColor" stroke="none"/></g>',
    styles: [['list', 'Letters'], ['faces', 'Faces'], ['stack', 'A stack of letters'], ['radar', 'Radar'], ['ticker', 'One line'], ['sealed', 'Sealed letter'], ['radio', 'Field radio']],
    opts: [['count', 'Letters', '5', [['1', '1'], ['3', '3'], ['5', '5']], ['list', 'stack']]],
    on: ['raven'],
    shows: function (d) { var r = d.raven; return !!(r && r.on && (r.list.length || r.requests)); },
    make: function (box, ctx) {
      var top = 0, turn = null, since = 0, me;
      function open(key) { return function () { ctx.post({ t: 'raven-open', key: key }); }; }
      function words(f) { var t = raw('span', 'rvh-text', f.text || ''); if (f.url) t.appendChild(el('span', 'host', (f.text ? ' · ' : '') + host(f.url))); return t; }
      function row(f) {
        var r = button('rvh-row', null, null, open(f.key)), t = el('span', 'rvh-t'), n = el('span', 'rvh-n');
        r.appendChild(avatar(f.av, 40));
        n.appendChild(raw('strong', null, f.name)); n.appendChild(raw('span', 'rvh-at', hm(f.at)));
        t.appendChild(n); t.appendChild(words(f)); r.appendChild(t); r.appendChild(el('span', 'rvh-dot'));
        return r;
      }
      function face(f, size) {
        var b = button('rv-face', null, null, open(f.key)); b.title = f.name;
        b.appendChild(avatar(f.av, size)); if (f.unread) b.appendChild(raw('i', 'rv-n', f.unread > 9 ? '9+' : f.unread));
        b.appendChild(raw('span', 'nm', f.name)); return b;
      }
      function last(f) { var p = el('p', 'rv-last'); p.appendChild(raw('strong', null, f.name + ': ')); p.appendChild(words(f)); return p; }
      function stack(list) {
        var f = list[top %= list.length], s = el('div', 'rv-stack'), l = button('rv-letter', null, null, open(f.key)), t = el('span', 'rvh-n');
        s.style.setProperty('--under', Math.min(2, list.length - 1));
        t.appendChild(avatar(f.av, 36)); t.appendChild(raw('strong', null, f.name)); t.appendChild(raw('span', 'rvh-at', hm(f.at)));
        l.appendChild(t); l.appendChild(words(f)); s.appendChild(l); box.appendChild(s);
        if (list.length > 1) {
          var k = el('div', 'rv-turn'); k.appendChild(raw('span', null, top + 1 + ' / ' + list.length));
          k.appendChild(button('chip', 'Next letter', null, function () { top++; me.draw(me.style, me.opt); if (lively()) box.querySelector('.rv-letter').animate([{ transform: 'translate(10px, -8px) rotate(1.4deg)', opacity: .4 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' }); }));
          box.appendChild(k);
        }
      }
      /** Wax with a friend's initial, in a color of theirs. */
      function seal(f, big) { var s = art('<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 2C29 1 31 5 35 6S43 9 43 14S47 20 46 25S43 32 41 36S35 43 30 43S21 47 17 45S9 42 7 37S1 29 3 24S3 14 8 11S18 3 24 2z"/><circle cx="24" cy="24" r="15.5"/></svg>', 'rv-seal' + (big ? ' big' : '')); s.dataset.wax = hash(f.key) % 4; s.appendChild(raw('b', null, (f.name || '?').trim().charAt(0).toUpperCase())); return s; }
      function sealed(list) { // the letter opens the chat, the other seals bring their letters up
        var f = list[top %= list.length], l = button('rv-sheet', null, null, open(f.key)), t = el('span', 'rv-from');
        t.appendChild(avatar(f.av, 34)); t.appendChild(raw('strong', null, f.name)); t.appendChild(raw('span', 'rvh-at', hm(f.at)));
        l.appendChild(t); l.appendChild(words(f)); l.appendChild(seal(f, true)); box.appendChild(l);
        if (list.length < 2) return;
        var row = el('div', 'rv-seals');
        list.forEach(function (x, i) {
          var b = button('rv-one', null, null, function () { top = i; me.draw(me.style, me.opt); if (lively()) box.querySelector('.rv-sheet').animate([{ transform: 'translateY(6px)', opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 180, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
          b.title = x.name; b.setAttribute('aria-label', x.name); b.setAttribute('aria-pressed', i === top ? 'true' : 'false'); b.appendChild(seal(x)); if (x.unread > 1) b.appendChild(raw('i', 'rv-n', x.unread > 9 ? '9+' : x.unread)); row.appendChild(b);
        });
        box.appendChild(row);
      }
      /** A field radio: a channel for every friend, the last letter on the screen. The screen opens the chat. */
      function radio(list) {
        var f = list[top %= list.length], l = button('rd-lcd', null, null, open(f.key)), t = el('span', 'rd-top'), row = el('div', 'rd-row'), knob = art('<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="22" class="k0"/><circle cx="24" cy="24" r="16" class="k1"/><path d="M24 5V18" class="k2"/></svg>', 'rd-knob'), chs = el('div', 'rd-chs');
        t.appendChild(raw('b', null, 'CH ' + (top + 1))); t.appendChild(raw('strong', null, f.name)); t.appendChild(raw('span', 'rvh-at', hm(f.at)));
        l.appendChild(t); l.appendChild(words(f)); box.appendChild(l);
        knob.style.rotate = (list.length > 1 ? -60 + 120 * top / (list.length - 1) : 0).toFixed(0) + 'deg'; row.appendChild(knob);
        list.forEach(function (x, i) {
          var b = button('rd-ch', null, null, function () { top = i; me.draw(me.style, me.opt); if (lively()) box.querySelector('.rd-lcd').animate([{ opacity: .35 }, { opacity: 1 }, { opacity: .6 }, { opacity: 1 }], { duration: 170 }); });
          b.appendChild(el('i', x.unread ? 'led on' : 'led')); b.appendChild(raw('span', null, x.name)); b.setAttribute('aria-pressed', i === top ? 'true' : 'false'); chs.appendChild(b);
        });
        row.appendChild(chs); row.appendChild(el('i', 'rd-grill')); box.appendChild(row);
      }
      /** The closer to the middle, the more recent the letter: from a few minutes to a couple of days. */
      function radar(list) {
        var r = el('div', 'rv-radar'); r.appendChild(art(RADAR, 'rv-scope'));
        list.forEach(function (f, i) {
          var age = Math.max(1, (Date.now() - f.at) / 6e4), far = 17 + 25 * Math.min(1, Math.log(age) / Math.log(2880)), a = (i / list.length * 360 + hash(f.key) % 40 - 60) * Math.PI / 180, b = face(f, 38);
          b.style.left = (50 + Math.cos(a) * far).toFixed(1) + '%'; b.style.top = (50 + Math.sin(a) * far).toFixed(1) + '%'; r.appendChild(b);
        });
        box.appendChild(r);
      }
      function ticker(list) {
        var f = list[top %= list.length], b = button('rv-tick', null, null, open(f.key));
        b.appendChild(avatar(f.av, 30)); b.appendChild(raw('strong', null, f.name)); b.appendChild(words(f)); b.appendChild(raw('span', 'rvh-at', hm(f.at)));
        if (list.length > 1) b.appendChild(raw('span', 'rv-n still', top + 1 + '/' + list.length));
        turn = b; box.appendChild(b);
      }
      return me = { wants: '', draw: function (style, opt) {
        me.style = style; me.opt = opt; me.wants = ''; turn = null;
        var r = ctx.data.raven || {}, list = r.list || [];
        if (style === 'list' || style === 'stack') list = list.slice(0, +opt.count);
        box.className = 'blk b-raven rvh card is-' + style; box.textContent = '';
        if (style === 'ticker' && list.length) { ticker(list); me.wants = list.length > 1 && !ctx.mini ? 'sec' : ''; since = Date.now(); return; }
        var h = el('div', 'rvh-head'), h2 = el('h2');
        h2.innerHTML = '<svg viewBox="0 0 49 52" aria-hidden="true"><path fill="currentColor" d="' + WING + '"/></svg>';
        h2.appendChild(el('span', null, r.title || 'Raven')); h.appendChild(h2);
        if (r.total) h.appendChild(el('span', 'rvh-count', T(r.total === 1 ? '1 unread' : r.total + ' unread')));
        if (r.requests) h.appendChild(el('span', 'rvh-count', T(r.requests === 1 ? '1 friend request' : r.requests + ' friend requests')));
        h.appendChild(button('rvh-all', 'All chats', null, open('*')));
        box.appendChild(h);
        if (!list.length) { if (!r.requests) box.appendChild(el('p', 'rvh-empty', r.on ? 'No new letters. The block shows up here when somebody writes' : 'Raven is off: Settings → Raven')); return; }
        if (style === 'list') list.forEach(function (f) { box.appendChild(row(f)); });
        else if (style === 'stack') stack(list);
        else if (style === 'sealed') sealed(list);
        else if (style === 'radio') radio(list);
        else {
          if (style === 'radar') radar(list);
          else { var faces = box.appendChild(el('div', 'rv-faces')); list.forEach(function (f) { faces.appendChild(face(f, 48)); }); }
          box.appendChild(last(list[0]));
        }
      }, tick: function () { // one line: the next letter every six seconds, unless you're reading it
        if (!turn || Date.now() - since < 5900 || box.matches(':hover, :focus-within') || box.closest('.editing')) return;
        top++; me.draw(me.style, me.opt);
        if (lively() && turn) turn.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' });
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
  /* All looks share one text, data\\notes.txt, so changing the look never loses a line. A line "# Name" starts a folder,
     "[x] " at the start of a line is a task that's done, "[25.12 21:47] " is when a line came from the bar. */
  function folders(text) {
    var out = [{ name: '', body: [] }];
    String(text || '').split('\n').forEach(function (l) { var m = /^#\s+(\S.*?)\s*$/.exec(l); if (m) out.push({ name: m[1], body: [] }); else out[out.length - 1].body.push(l); });
    return out.map(function (f) { return { name: f.name, body: f.body.join('\n') }; });
  }
  function unfold(list) { return list.map(function (f, i) { return i ? '# ' + f.name + (f.body ? '\n' + f.body : '') : f.body; }).filter(function (x, i) { return i || x; }).join('\n'); }
  function noteLine(l) { var m = /^(\[[x ]\] )?(?:\[(\d\d\.\d\d \d\d:\d\d)\] )?(.*)$/i.exec(l); return { done: !!m[1] && m[1].charAt(1) !== ' ', box: !!m[1], at: m[2] || '', text: m[3] }; } // "[ ] " comes from the notes page
  function noteText(x) { return (x.done ? '[x] ' : x.box ? '[ ] ' : '') + (x.at ? '[' + x.at + '] ' : '') + x.text; }
  B.folders = folders; B.unfold = unfold; B.noteLine = noteLine; B.noteText = noteText;
  B.add('notes', {
    name: 'Notes', about: 'One sheet that saves itself', icon: '<path d="M5 4h14v11l-5 5H5z"/><path d="M8.5 9h7M8.5 13h4M14 20v-5h5"/>',
    styles: [['box', 'Plain sheet'], ['ruled', 'Ruled paper'], ['folders', 'Folders'], ['tasks', 'Tasks'], ['sticky', 'Sticky note'], ['line', 'One line'], ['scroll', 'Scroll'], ['pad', 'Field notebook']],
    opts: [['paper', 'Paper', 'yellow', [['yellow', 'Yellow'], ['pink', 'Pink'], ['green', 'Green'], ['blue', 'Blue']], ['sticky']], ['hand', 'Handwriting', true, null, ['sticky', 'scroll', 'pad']]],
    on: ['notes', 'drawings', 'layout'],
    shows: function (d) { return d.notes != null; },
    make: function (box, ctx) {
      var area = el('textarea'), state = el('span', 'notes-state'), h = el('div', 'notes-head'), hint = el('span', 'notes-hint'), under = el('div', 'drawings'), tabs = el('div', 'nf-tabs'), own = el('div', 'nt-own');
      var paint = null, dirty = false, timer = 0, room = 420, style = '', at = 0;
      hint.innerHTML = '<kbd>n</kbd> '; hint.appendChild(document.createTextNode('+ text in the bar adds a line'));
      var name = el('h2', null, 'Notes'); name.title = 'Open the notes on a page of their own'; if (!ctx.mini) { name.style.cursor = 'pointer'; name.addEventListener('click', function () { if (!box.closest('.editing')) { flushNow(); ctx.post({ t: 'notes-open' }); } }); }
      h.appendChild(name); h.appendChild(hint); h.appendChild(state);
      area.spellcheck = true; area.rows = 4; area.placeholder = 'Builds, codes, what to buy next… It saves by itself.';
      if (!ctx.mini) { area.id = 'notes'; under.id = 'drawings'; }
      [h, tabs, area, own, under].forEach(function (n) { box.appendChild(n); });
      function fit() { if (!area.isConnected || area.hidden) return; area.style.height = 'auto'; if (area.scrollHeight) area.style.height = Math.min(area.scrollHeight + 2, room) + 'px'; }
      function text() { return ctx.data.notes || ''; }
      function put(t) {
        dirty = false; ctx.data.notes = t;
        ctx.post({ t: 'notes-set', text: t });
        state.textContent = T('Saved'); state.classList.add('on');
        setTimeout(function () { state.classList.remove('on'); }, 1400);
      }
      function save() { // what's in the box: the whole text, or the open folder
        if (style !== 'folders') { put(area.value); return; }
        var f = folders(text()); if (!f[at]) at = 0;
        f[at].body = area.value; put(unfold(f));
      }
      function flushNow() { if (dirty) { clearTimeout(timer); save(); } }
      area.addEventListener('input', function () { dirty = true; fit(); state.textContent = ''; state.classList.remove('on'); clearTimeout(timer); timer = setTimeout(save, 600); });
      area.addEventListener('blur', flushNow);
      box.addEventListener('keydown', function (e) { if (e.key === 'Escape' && /^(INPUT|TEXTAREA)$/.test(e.target.tagName)) e.stopPropagation(); }, true);
      if (!ctx.mini) window.addEventListener('beforeunload', flushNow);

      function drawTabs() {
        tabs.textContent = '';
        var f = folders(text()); if (at >= f.length) at = 0;
        f.forEach(function (x, i) {
          var b = button('nf-tab', null, i && i === at ? 'Click to rename it' : null, function () { if (i === at && i) rename(i); else { flushNow(); at = i; fill(true); } });
          b.appendChild(i ? raw('span', null, x.name) : el('span', null, 'General')); b.setAttribute('aria-pressed', i === at ? 'true' : 'false'); tabs.appendChild(b);
        });
        tabs.appendChild(button('nf-tab plus', '+', 'A new folder', function () { flushNow(); rename(-1); }));
      }
      function rename(i) { // the name in place; an empty one takes the folder away and leaves its text in General
        var f = folders(text()), inp = el('input', 'nf-name'), done = false; inp.type = 'text'; inp.maxLength = 40; inp.value = i > 0 ? f[i].name : ''; inp.placeholder = T('Name of the folder'); inp.setAttribute('aria-label', T('Name of the folder'));
        var end = function (keep) {
          if (done) return; done = true;
          var v = inp.value.replace(/\s+/g, ' ').trim();
          flushNow(); f = folders(text());
          if (keep && i < 0 && v) { f.push({ name: v, body: '' }); at = f.length - 1; put(unfold(f)); }
          else if (keep && i > 0 && f[i] && v) { f[i].name = v; put(unfold(f)); }
          else if (keep && i > 0 && f[i]) { if (f[i].body.trim()) f[0].body = (f[0].body ? f[0].body.replace(/\n+$/, '') + '\n' : '') + f[i].body; f.splice(i, 1); at = 0; put(unfold(f)); }
          fill(true); if (keep && i < 0 && v) area.focus();
        };
        inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') end(true); else if (e.key === 'Escape') end(false); });
        inp.addEventListener('blur', function () { end(true); });
        var old = i < 0 ? tabs.lastChild : tabs.children[i]; tabs.replaceChild(inp, old); inp.focus(); inp.select();
      }

      function lines() { return text().split('\n'); }
      function adder(place) {
        var f = el('form', 'nt-add'), inp = el('input'); inp.type = 'text'; inp.maxLength = 1000; inp.placeholder = T(place); inp.setAttribute('aria-label', T(place)); inp.autocomplete = 'off';
        f.appendChild(el('span', null, '+')); f.appendChild(inp);
        f.addEventListener('submit', function (e) { e.preventDefault(); var v = inp.value.trim(); if (!v) return; var t = text().replace(/\n+$/, ''); inp.value = ''; put(t ? t + '\n' + v : v); fill(true); own.querySelector('.nt-add input').focus(); });
        return f;
      }
      function drawTasks() {
        var l = lines(), list = el('div', 'nt-tasks'), done = 0;
        var change = function (i, was, v) { var now = lines(); if (now[i] !== was) { fill(true); return; } if (v === null) now.splice(i, 1); else now[i] = v; put(now.join('\n')); fill(true); };
        l.forEach(function (line, i) {
          if (!line.trim()) return;
          var head = /^#\s+(\S.*)$/.exec(line);
          if (head) { list.appendChild(raw('h3', null, head[1])); return; }
          var x = noteLine(line), r = el('div', 'nt-task' + (x.done ? ' done' : '')), c = button('nt-check', null, x.done ? 'Not done yet' : 'Done', function () { change(i, line, noteText({ done: !x.done, box: x.box && x.done, at: x.at, text: x.text })); });
          if (x.done) done++;
          c.setAttribute('role', 'checkbox'); c.setAttribute('aria-checked', x.done ? 'true' : 'false'); c.setAttribute('aria-label', x.text); c.dataset.raw = ''; c.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5.5 12.5l4.2 4.2L18.5 8"/></svg>';
          var t = raw('span', 'nt-text', x.text); t.addEventListener('click', function () { // the words can be changed where they stand
            var inp = el('input', 'nt-fix'), over = false, end = function (ok) { if (over) return; over = true; var v = inp.value.trim(); if (!ok || v === x.text) fill(true); else change(i, line, v ? noteText({ done: x.done, box: x.box, at: x.at, text: v }) : null); };
            inp.type = 'text'; inp.value = x.text; inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') end(true); else if (e.key === 'Escape') end(false); }); inp.addEventListener('blur', function () { end(true); });
            r.replaceChild(inp, t); inp.focus();
          });
          r.appendChild(c); r.appendChild(t); if (x.at) r.appendChild(raw('small', null, x.at));
          r.appendChild(button('x', '\u00d7', 'Remove this line', function () { change(i, line, null); })); list.appendChild(r);
        });
        own.appendChild(list); own.appendChild(adder('Add a task'));
        if (done) own.appendChild(button('chip nt-clear', 'Clear what is done', null, function () { put(lines().filter(function (x) { return !/^\[x\] /i.test(x); }).join('\n')); fill(true); }));
      }
      function drawLine() {
        var l = lines().filter(function (x) { return x.trim() && !/^#\s/.test(x) && !/^\[x\] /i.test(x); }), x = l.length ? noteLine(l[l.length - 1]) : null, p = el('p', 'nt-last');
        if (x) { p.appendChild(raw('span', null, x.text)); if (x.at) p.appendChild(raw('small', null, x.at)); } else p.appendChild(el('span', null, 'No notes yet'));
        own.appendChild(p); own.appendChild(adder('Add a line'));
      }

      /** Shows the text in the current look. force: even if something in the block has the focus. */
      function fill(force) {
        var typing = box.contains(document.activeElement) && /^(INPUT|TEXTAREA)$/.test(document.activeElement.tagName) && document.activeElement !== area;
        if (typing && !force) return;
        if (style === 'tasks' || style === 'line') { own.textContent = ''; if (style === 'tasks') drawTasks(); else drawLine(); return; }
        if (style === 'folders') drawTabs();
        var now = style === 'folders' ? folders(text())[at].body : text();
        // a line added from the bar: take it, unless you're typing here right now
        if (!(dirty && document.activeElement === area) && area.value !== now) { area.value = now; dirty = false; }
        requestAnimationFrame(fit);
      }
      return { draw: function (st, opt) {
        if (st !== style) { flushNow(); style = st; }
        box.className = 'blk b-notes notes card is-' + st + (st === 'sticky' ? ' paper-' + opt.paper : '') + flag('hand', opt.hand && (st === 'sticky' || st === 'scroll' || st === 'pad'));
        area.hidden = st === 'tasks' || st === 'line'; own.hidden = !area.hidden; tabs.hidden = st !== 'folders'; h.hidden = st === 'line';
        under.hidden = !!ctx.data.ownDrawings || ctx.mini || st === 'line'; // the drawings stand on the page by themselves
        if (!under.hidden) { if (!paint) paint = drawings(under, ctx); paint(); }
        fill();
      } };
    }
  });
  B.add('drawings', {
    name: 'Drawings', about: 'Sheets and marked-up screenshots. Without this block they stay under the notes', icon: '<path d="M4 20l1.2-4.6L16.4 4.2a1.9 1.9 0 0 1 2.7 0l.7.7a1.9 1.9 0 0 1 0 2.7L8.6 18.8z"/><path d="M14 6.6l3.4 3.4"/>',
    styles: [['row', 'Small sheets'], ['wall', 'Large sheets'], ['pad', 'A blank sheet'], ['fan', 'Scattered']],
    on: ['drawings'],
    shows: function (d) { return !!d.drawings; },
    make: function (box, ctx) {
      var inner = el('div', 'drawings alone'), paint; box.appendChild(inner); paint = drawings(inner, ctx);
      var pad = button('dr-pad', null, null, function () { ctx.post({ t: 'drawings-open', id: null }); }), row = inner.querySelector('.dr-row');
      pad.innerHTML = '<svg viewBox="0 0 120 40" aria-hidden="true"><path d="M6 30C18 8 27 8 31 20S42 34 50 18 64 6 69 18 82 34 90 22 104 12 114 16"/></svg>'; pad.appendChild(el('span', null, 'Draw something'));
      return { draw: function (style) {
        box.className = 'blk b-drawings card is-' + style; paint();
        if (style === 'pad') inner.insertBefore(pad, row); else pad.remove();
        var few = !(ctx.data.drawings && ctx.data.drawings.list.length); row.classList.toggle('few', few);
        if (style === 'fan') row.querySelectorAll('.dr-tile').forEach(function (n, i) { n.style.setProperty('--turn', [-3, 2.2, -1.4, 3.1, -2.3][i % 5] + 'deg'); n.style.setProperty('--drop', [0, 7, 2, 9, 4][i % 5] + 'px'); });
      } };
    }
  });

  // ───────────── what's playing ─────────────
  var PLAY = '<svg viewBox="0 0 24 24"><path d="M7 4.5v15l12.5-7.5z" fill="currentColor"/></svg>', PAUSE = '<svg viewBox="0 0 24 24"><path d="M7 5h3.6v14H7zM13.4 5H17v14h-3.6z" fill="currentColor"/></svg>',
    NEXT = '<svg viewBox="0 0 24 24"><path d="M5 5.5v13l9.5-6.5zM16 5.5h2.6v13H16z" fill="currentColor"/></svg>',
    TEN = '<svg viewBox="0 0 24 24"><path d="M7.2 6.2A8 8 0 1 1 4 12.6" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><path d="M8.6 2.6L6.6 6.6l4 1.9" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/><text x="12.2" y="16" text-anchor="middle" font-size="8.4" font-weight="700" fill="currentColor">10</text></svg>';
  B.add('now', {
    name: 'Now playing', about: 'The song from any tab, with its buttons', icon: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
    styles: [['cover', 'Cover'], ['line', 'In a line'], ['vinyl', 'Record'], ['poster', 'Poster'], ['bars', 'Bars'], ['lyrics', 'Lyrics']],
    opts: [['bar', 'Progress', true], ['ten', '10 s back', true], ['shape', 'Cover', 'square', [['square', 'A square'], ['round', 'A circle']], ['cover', 'line', 'lyrics']]],
    on: ['now', 'words'], from: function (style) { return style === 'lyrics' ? ['now', 'words'] : ['now']; },
    shows: function (d) { return !!(d.now && d.now.on); },
    make: function (box, ctx) {
      var bar = null, left = null, sung = null, lineNow = -2, soon = 0, asked = false, me = {
        wants: '',
        draw: function (style, opt) {
          var n = ctx.data.now || {}, on = !!n.on, wide = style === 'cover' || style === 'poster' || style === 'vinyl' || style === 'lyrics';
          me.wants = on && n.playing && (opt.bar || style === 'lyrics') && !ctx.mini ? 'sec' : '';
          if (!ctx.mini && asked !== (style === 'lyrics')) { asked = style === 'lyrics'; ctx.post({ t: 'home-words', on: asked }); } // the shell gets them only while somebody shows them
          box.className = 'blk b-now card is-' + style + flag('idle', !on) + flag('playing', on && n.playing) + flag('round', opt.shape === 'round' && /^(cover|line|lyrics)$/.test(style)) + flag('pic', !!n.art); box.textContent = '';
          var cover = el('span', 'nw-art');
          if (n.art) {
            box.style.setProperty('--art', 'url("' + n.art.replace(/["\\\n]/g, encodeURIComponent) + '")');
            box.appendChild(el('span', 'nw-back')); cover.classList.add('has');
          }
          if (style === 'vinyl') { var deck = el('span', 'nw-deck'), disc = el('span', 'nw-disc'); disc.appendChild(cover); deck.appendChild(disc); deck.appendChild(art('<svg viewBox="0 0 40 100" aria-hidden="true"><circle cx="28" cy="12" r="9"/><path d="M28 12L26 66L13 86"/><path d="M16 81L8 92" class="hd"/></svg>', 'nw-arm')); box.appendChild(deck); }
          else if (style === 'bars') { var eq = el('span', 'nw-eq'); for (var i = 0; i < 28; i++) { var b = el('i'), k = hash('bar' + i * 131); b.style.setProperty('--b', (.25 + k % 70 / 100).toFixed(2)); b.style.setProperty('--d', (.7 + (k >>> 8) % 80 / 100).toFixed(2) + 's'); b.style.setProperty('--o', -(k >>> 4) % 90 / 60 + 's'); eq.appendChild(b); } box.appendChild(eq); }
          else if (style !== 'poster') box.appendChild(cover);
          var t = el('div', 'nw-t'); sung = null; lineNow = -2;
          t.appendChild(on ? raw('strong', 'nw-title', n.title || n.site) : el('strong', 'nw-title', 'Nothing is playing'));
          t.appendChild(on ? raw('span', 'nw-by', n.artist || n.site || '') : el('span', 'nw-by', 'The block shows up when a tab plays something'));
          bar = left = null;
          if (style === 'lyrics') { sung = el('div', 'nw-words'); sung.setAttribute('aria-live', 'off'); }
          if (opt.bar && on && n.dur > 0) {
            var p = button('nw-bar', null, 'Click to jump there', function (e) { var r = p.getBoundingClientRect(); if (e.detail) ctx.post({ t: 'home-media', a: 'seek', v: Math.round((e.clientX - r.left) / r.width * n.dur) }); });
            p.tabIndex = -1; bar = p.appendChild(el('i')); t.appendChild(p); if (wide) left = t.appendChild(raw('span', 'nw-left'));
          }
          box.appendChild(t);
          if (on) {
            var k = el('div', 'nw-keys'), key = function (cls, svg, name, a) { var b = button(cls, null, name, function () { ctx.post(a === 'ten' ? { t: 'home-media', a: 'seek', v: Math.max(0, Math.round(where() - 10)) } : { t: 'home-media', a: a }); }); b.setAttribute('aria-label', T(name)); b.innerHTML = svg; k.appendChild(b); };
            if (opt.ten && n.dur > 0) key('ten', TEN, '10 seconds back', 'ten');
            if (n.prev) key('flip', NEXT, 'Previous', 'prev');
            key('main', n.playing ? PAUSE : PLAY, n.playing ? 'Pause' : 'Play', 'toggle');
            if (n.next) key('', NEXT, 'Next', 'next');
            box.appendChild(k);
          }
          if (sung) box.appendChild(sung);
          me.tick();
        },
        tick: function () {
          var n = ctx.data.now; clearTimeout(soon);
          if (!n) { if (sung) sing(null); return; }
          var at = where();
          if (bar) bar.style.transform = 'scaleX(' + (at / n.dur).toFixed(4) + ')';
          if (left) left.textContent = clock(at) + ' / ' + clock(n.dur);
          if (sung) sing(at);
        }
      };
      function where() { var n = ctx.data.now || {}; return Math.min(n.dur || 1e9, (n.pos || 0) + (n.playing ? (Date.now() - (n.at || Date.now())) / 1000 * (n.rate == null ? 1 : n.rate) : 0)); }
      function sing(at) { // the line sung now, with its neighbours; between the seconds it wakes up exactly for the next one
        var w = ctx.data.words, l = w && w.lines && w.lines.length ? w.lines : null, i = -1, n = ctx.data.now || {};
        if (!l || at === null) { if (lineNow !== -3) { lineNow = -3; sung.textContent = ''; sung.appendChild(el('p', 'none', n.on ? 'No timed lyrics for this one. They come from YouTube Music' : 'Lyrics from YouTube Music, line by line')); } return; }
        var ms = (at + (w.off || 0)) * 1000; while (i + 1 < l.length && l[i + 1][0] <= ms + 40) i++;
        if (i !== lineNow) {
          lineNow = i; sung.textContent = '';
          [i - 1, i, i + 1].forEach(function (k) { var p = raw('p', k === i ? 'on' : null, l[k] ? l[k][1] || '♪' : k === i ? '♪' : ''); sung.appendChild(p); });
          if (lively() && !ctx.mini) sung.animate([{ transform: 'translateY(14px)', opacity: .5 }, { transform: 'none', opacity: 1 }], { duration: 200, easing: 'cubic-bezier(.2,.8,.2,1)' });
        }
        var next = l[i + 1] ? (l[i + 1][0] - ms) / (n.rate || 1) : 1e9;
        if (n.playing && next < 1000 && !ctx.mini && !document.hidden) soon = setTimeout(function () { if (sung && sung.isConnected) sing(where()); }, Math.max(20, next));
      }
      return me;
    }
  });

  // ───────────── timers ─────────────
  // a magazine: eight rounds, one leaves for every eighth of the time, and the spring comes up from below
  var MAG = '<svg viewBox="0 0 72 112" aria-hidden="true"><path d="M13 8H57L61 100H9z" class="body"/><path d="M13 8H18L15 100H9z" class="lit"/><path d="M19 13H53L55.5 94H16.5z" class="gap"/><path d="M24 92L48 87 24 82 48 77 24 72 48 67 24 62 48 57 24 52 48 47 24 42 48 37 24 32 48 27 24 22" class="coil"/><g class="stack">' +
    [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { var y = 14.5 + i * 9.6; return '<g class="rnd"><path d="M20 ' + y + 'h2.5v8.5h-2.5z" class="rim"/><path d="M22.5 ' + y + 'H40v8.5H22.5z" class="brass"/><path d="M22.5 ' + (y + 1.4) + 'H40v1.6H22.5z" class="hi"/><path d="M40 ' + (y + .4) + 'h3.5c5 .4 8 2.2 8.6 3.9c-.6 1.7-3.6 3.5-8.6 3.9H40z" class="tip"/></g>'; }).join('') +
    '</g><path d="M19 91H53V95H19z" class="foll"/><path d="M6 99H64V107a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" class="base"/><path d="M11 5L18 9H52L59 5V11H11z" class="lips"/></svg>';
  B.add('timers', {
    name: 'Timers', about: 'What is running, and three to start with one click', icon: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.5 1.5M9.5 2.5h5M12 2.5V6"/>',
    styles: [['list', 'List'], ['rings', 'Rings'], ['cards', 'Cards'], ['next', 'The nearest, large'], ['line', 'One line'], ['candles', 'Candles'], ['mags', 'Magazines']],
    opts: [['show', 'Shows', 'left', [['left', 'Time left'], ['end', 'When it ends']]], ['quick', 'Quick start', true]],
    on: ['timers'],
    shows: function (d) { return !!d.timers; },
    make: function (box, ctx) {
      var live = [], ends = false, me = {
        wants: '',
        draw: function (style, opt) {
          var list = (ctx.data.timers || []).slice().sort(function (a, b) { return a.ends - b.ends; });
          me.wants = list.length && !ctx.mini ? 'sec' : ''; live = []; ends = opt.show === 'end';
          box.className = 'blk b-timers card is-' + style; box.textContent = '';
          if (style !== 'line') box.appendChild(head('Timers'));
          var l = el('div', 'tm-list');
          list.forEach(function (t, i) {
            var big = style === 'next' && !i, row = el('div', 'tm' + (big ? ' first' : '')), v = raw('b', 'tm-v'), name = t.label ? raw('span', 'tm-n', t.label) : el('span', 'tm-n', 'Timer'), arc = null, fill = null, wax = null, mag = null;
            if (style === 'rings') {
              var r = art('<svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="35" class="track"/><circle cx="40" cy="40" r="35" class="arc" pathLength="100" transform="rotate(-90 40 40)"/></svg>', 'tm-ring');
              arc = r.querySelector('.arc'); r.appendChild(v); row.appendChild(r); row.appendChild(name);
            } else if (style === 'candles') { // it burns down as the time goes
              var c = art('<i class="cd-body"><i class="cd-flame"></i><i class="cd-wax"></i></i><i class="cd-dish"></i>', 'cd'); wax = c.firstChild; row.appendChild(c); row.appendChild(v); row.appendChild(name);
            } else if (style === 'mags') { mag = art(MAG, 'mg'); row.appendChild(mag); row.appendChild(v); row.appendChild(name);
            } else { row.appendChild(name); row.appendChild(v); }
            if (style === 'cards' || big) { var b = el('span', 'tm-bar'); fill = b.appendChild(el('i')); row.appendChild(b); }
            row.appendChild(button('x', '\u00d7', 'Stop this timer', function () { ctx.post({ t: 'home-timer', op: 'cancel', id: t.id }); }));
            l.appendChild(row); live.push({ t: t, v: v, arc: arc, fill: fill, wax: wax, mag: mag });
          });
          if (list.length) box.appendChild(l);
          if (list.length < 3 && opt.quick || !list.length) {
            var q = el('div', 'tm-new');
            [5, 10, 30].forEach(function (m) { q.appendChild(button('chip', m + ' min', 'Start a timer', function () { ctx.post({ t: 'home-timer', op: 'start', seconds: m * 60, label: '' }); })); });
            box.appendChild(q);
          }
          me.tick();
        },
        tick: function () {
          live.forEach(function (x) {
            var s = Math.max(0, (x.t.ends - Date.now()) / 1000), part = x.t.secs ? Math.min(1, s / x.t.secs) : 1, d = new Date(x.t.ends);
            x.v.textContent = ends ? two(d.getHours()) + ':' + two(d.getMinutes()) : clock(s);
            if (x.arc) x.arc.setAttribute('stroke-dasharray', (part * 100).toFixed(1) + ' 200');
            if (x.wax) { x.wax.style.transform = 'translateY(' + ((1 - part) * 62).toFixed(1) + 'px)'; x.wax.style.setProperty('--fl', lively() ? (.9 + Math.random() * .2).toFixed(2) : 1); }
            if (x.mag) { var n = Math.ceil(part * 8 - .001); x.mag.querySelectorAll('.rnd').forEach(function (r, i) { r.classList.toggle('out', i >= n); }); x.mag.querySelector('.foll').style.transform = 'translateY(' + ((n - 8) * 9.6).toFixed(1) + 'px)'; }
            if (x.fill) x.fill.style.transform = 'scaleX(' + part.toFixed(4) + ')';
          });
        }
      };
      return me;
    }
  });

  // ───────────── money: the same rates as "100 usd" in the bar ─────────────
  var SIGN = { UAH: '₴', USD: '$', EUR: '€', GBP: '£', PLN: 'zł', CZK: 'Kč', CHF: '₣', JPY: '¥', TRY: '₺' }, MONEY = [['USD', '$'], ['EUR', '€'], ['PLN', 'zł'], ['GBP', '£']];
  function money(v) { return v.toLocaleString(uk() ? 'uk-UA' : 'en-GB', { minimumFractionDigits: 2, maximumFractionDigits: v < .1 ? 4 : 2 }); }
  B.add('rates', {
    name: 'Exchange rates', about: 'The same rates the bar counts with, and a small converter', icon: '<circle cx="9" cy="9" r="6"/><path d="M14.5 9.6A6 6 0 1 1 9.6 14.5"/><path d="M9 6v6M7 7.6h3a1.1 1.1 0 0 1 0 2.2H8a1.1 1.1 0 0 0 0 2.2h3"/>',
    styles: [['card', 'Card'], ['table', 'Table'], ['line', 'In a line'], ['conv', 'Converter']],
    opts: [['main', 'First', 'USD', MONEY, ['card', 'conv', 'line', 'table']], ['source', 'Source', true, null, ['card', 'table', 'conv']]],
    on: ['rates'],
    shows: function (d) { return !!(d.rates && d.rates.uah); },
    make: function (box, ctx) {
      var amount = '100', back = false, from = null, me;
      function val(map, a, b) { var x = a === 'UAH' ? 1 : map[a], y = b === 'UAH' ? 1 : map[b]; return x && y ? x / y : 0; }
      return me = { draw: function (style, opt) {
        if (box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT') return; // you're typing a sum
        var r = ctx.data.rates || {}, map = r.uah || {}, to = r.currency || 'UAH', all = [opt.main].concat(MONEY.map(function (x) { return x[0]; })).filter(function (c, i, l) { return c !== to && l.indexOf(c) === i && val(map, c, to); });
        box.className = 'blk b-rates is-' + style + (style === 'line' ? '' : ' card'); box.textContent = '';
        if (!all.length) { box.appendChild(el('p', 'mo-none', 'The rates are not here yet')); return; }
        var change = function (c) { // against the rate before this one, once there is one
          var d = r.prev ? val(map, c, to) - val(r.prev, c, to) : 0, n = raw('span', 'mo-d ' + (d > 0 ? 'up' : 'down'), (d > 0 ? '▲ ' : '▼ ') + money(Math.abs(d))); return r.prev && Math.abs(d) >= .005 ? n : null;
        };
        var price = function (c, cls) { var p = raw('span', cls || 'mo-v', money(val(map, c, to)) + ' '); p.appendChild(el('small', null, SIGN[to] || to)); return p; };
        var put = function (n, x) { if (x) n.appendChild(x); return n; };
        if (style === 'line') { all.slice(0, 3).forEach(function (c) { var i = el('span', 'mo-i'); i.appendChild(raw('b', null, SIGN[c] || c)); put(i, price(c)); put(i, change(c)); box.appendChild(i); }); return; }
        box.appendChild(head('Exchange rates'));
        if (style === 'card') {
          var big = el('div', 'mo-big'); big.appendChild(raw('b', null, all[0])); put(big, price(all[0], 'mo-v')); put(big, change(all[0])); box.appendChild(big);
          var rest = el('div', 'mo-rest'); all.slice(1, 4).forEach(function (c) { var i = el('span', 'mo-i'); i.appendChild(raw('b', null, c)); put(i, price(c)); rest.appendChild(i); }); box.appendChild(rest);
        } else if (style === 'table') {
          all.slice(0, 4).forEach(function (c) { var i = el('div', 'mo-row'); i.appendChild(raw('b', null, SIGN[c] || c)); i.appendChild(raw('span', 'mo-c', c)); put(i, change(c)); put(i, price(c)); box.appendChild(i); });
        } else {
          if (!from || all.indexOf(from) < 0) from = all[0];
          var f = el('div', 'mo-conv'), inp = el('input'), out = raw('output', 'mo-out'), sum = raw('span', 'mo-from'), res = raw('span', 'mo-to');
          var count = function () { var v = parseFloat(inp.value.replace(/\s/g, '').replace(',', '.')); out.textContent = isFinite(v) ? money(v * (back ? val(map, to, from) : val(map, from, to))) : '…'; };
          inp.type = 'text'; inp.inputMode = 'decimal'; inp.maxLength = 12; inp.value = amount; inp.setAttribute('aria-label', T('How much'));
          inp.addEventListener('input', function () { amount = inp.value; count(); }); inp.addEventListener('focus', function () { inp.select(); }); inp.addEventListener('keydown', function (e) { if (e.key === 'Escape' || e.key === 'Enter') { e.stopPropagation(); inp.blur(); } });
          var again = function () { inp.blur(); box.firstChild && me.draw(style, opt); };
          sum.textContent = back ? SIGN[to] || to : SIGN[from] || from; res.textContent = back ? SIGN[from] || from : SIGN[to] || to;
          var a = el('label', 'mo-side'), b = el('span', 'mo-side'), swap = button('mo-swap', null, 'The other way round', function () { back = !back; again(); }); swap.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7h12M15.5 3.5L19 7l-3.5 3.5M17 17H5M8.5 13.5L5 17l3.5 3.5"/></svg>'; swap.setAttribute('aria-label', T('The other way round'));
          a.appendChild(inp); a.appendChild(sum); b.appendChild(out); b.appendChild(res); f.appendChild(a); f.appendChild(swap); f.appendChild(b); box.appendChild(f);
          var k = el('div', 'mo-pick'); all.slice(0, 4).forEach(function (c) { var x = button('chip', null, null, function () { from = c; again(); }); x.appendChild(raw('span', null, c)); x.setAttribute('aria-pressed', c === from ? 'true' : 'false'); k.appendChild(x); }); box.appendChild(k);
          count();
        }
        if (opt.source) { var s = el('p', 'mo-src'); s.appendChild(el('span', null, r.source === 'NBU' ? 'National Bank of Ukraine' : 'International rate')); s.appendChild(raw('span', null, ' · ' + (r.date || ''))); box.appendChild(s); }
      } };
    }
  });

  // ───────────── the state of things ─────────────
  B.add('status', {
    name: 'At a glance', about: 'Letters, the nearest timer, notes, music and memory in one place', icon: '<path d="M3 12.5h4l2.5-6 4.5 11 2.5-5H21"/>',
    styles: [['caps', 'Quiet line'], ['chips', 'Chips'], ['tiles', 'Tiles']],
    opts: [['letters', 'Letters', true], ['timer', 'Timer', true], ['notes', 'Notes', true], ['song', 'Music', false], ['memory', 'Memory', true]],
    on: ['raven', 'timers', 'notes', 'now', 'mem'], from: function (style, opt) { return [].concat(opt.letters ? 'raven' : [], opt.timer ? 'timers' : [], opt.notes ? 'notes' : [], opt.song ? 'now' : []); },
    make: function (box, ctx) {
      var due = null, me = { wants: '', draw: function (style, opt) {
        var d = ctx.data, items = [], next = (d.timers || []).slice().sort(function (a, b) { return a.ends - b.ends; })[0];
        due = null; me.wants = '';
        box.className = 'blk b-status is-' + style; box.textContent = '';
        var item = function (name, value, click, cls) {
          var n = click ? button('st-i', null, null, click) : el('span', 'st-i'), v = raw('b', null, value); if (cls) n.classList.add(cls);
          n.appendChild(name.raw ? raw('span', null, name.raw) : el('span', null, name)); n.appendChild(v); items.push(n); return v;
        };
        if (opt.letters && d.raven && d.raven.on) item('Letters', String(d.raven.total || 0), function () { ctx.post({ t: 'raven-open', key: '*' }); }, d.raven.total ? 'hot' : '');
        if (opt.timer && next) { due = { t: next, v: item(next.label ? { raw: next.label } : 'Timer', '', null, 'hot') }; me.wants = ctx.mini ? '' : 'sec'; }
        if (opt.notes && d.notes != null) item('Notes', String(String(d.notes).split('\n').filter(function (l) { return l.trim() && !/^#\s/.test(l) && !/^\[x\] /i.test(l); }).length));
        if (opt.song && d.now && d.now.on) item(d.now.playing ? 'Playing' : 'Paused', d.now.title || d.now.site || '', function () { ctx.post({ t: 'home-media', a: 'toggle' }); }, 'long');
        if (opt.memory && d.mem) item('Memory', d.mem + (uk() ? ' МБ' : ' MB'));
        if (!items.length) items.push(el('span', 'st-i', 'All quiet'));
        items.forEach(function (n) { box.appendChild(n); });
        me.tick();
      }, tick: function () { if (due) due.v.textContent = clock((due.t.ends - Date.now()) / 1000); } };
      return me;
    }
  });

  // ───────────── keys and tips, from the field manual ─────────────
  function keycaps(keys) {
    var w = el('span', 'ky-k');
    T(String(keys).split('|')[0]).split(' + ').forEach(function (k, i) { if (i) w.appendChild(raw('i', null, '+')); w.appendChild(el('kbd', null, k)); });
    return w;
  }
  B.add('keys', {
    name: 'Keys and tips', about: 'Your main keys, or one thing Sidearm can do, from the field manual', icon: '<rect x="2.5" y="6" width="19" height="12" rx="2.5"/><path d="M6 10h.01M9.5 10h.01M13 10h.01M16.5 10h.01M7.5 14h9"/>',
    styles: [['row', 'Main keys'], ['tip', 'A tip'], ['list', 'List']],
    on: ['manual'],
    shows: function (d) { return !!d.manual; },
    make: function (box, ctx) {
      var n = Math.floor(Date.now() / 6e5), me; // another one every ten minutes
      return me = { draw: function (style) {
        var m = ctx.data.manual || { keys: [], tips: [] };
        box.className = 'blk b-keys is-' + style + (style === 'row' ? '' : ' card'); box.textContent = '';
        if (style === 'tip') {
          var t = m.tips[n % m.tips.length]; if (!t) return;
          box.appendChild(head('Did you know?')); box.appendChild(keycaps(t[0])); box.appendChild(el('p', null, t[1]));
          box.appendChild(button('chip', 'Another one', null, function () { n += 1 + Math.floor(Math.random() * (m.tips.length - 1)); me.draw(style); }));
          return;
        }
        if (style === 'list') { var h = head('Keys'), n1 = h.querySelector('h2') || h; if (!ctx.mini) { n1.title = 'Every key on a page of its own'; n1.style.cursor = 'pointer'; n1.addEventListener('click', function () { if (!box.closest('.editing')) ctx.post({ t: 'home-open', page: 'keys' }); }); } box.appendChild(h); }
        m.keys.slice(0, style === 'row' ? 4 : 7).forEach(function (k) { var r = el('div', 'ky'); r.appendChild(keycaps(k[0])); r.appendChild(el('span', 'ky-t', k[1])); box.appendChild(r); });
      } };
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
     the options that differ. Its colors, fonts and
     ornaments are themes/<name>.css (look.js loads it, and the rest of the program wears it too). fx = what may drift over
     the backdrop. Alpha is today's look, day and night, so it changes nothing. */
  B.themes = {
    alpha: { name: 'Alpha', icon: 'cross', about: 'Sidearm as it is today. Day and night follow Settings → General → Theme', backs: [['grid', 'Grid'], ['glow', 'Glow'], ['dots', 'Dots'], ['plain', 'Plain color'], ['topo', 'Contours'], ['flow', 'Gradient'], ['aurora', 'Aurora'], ['stars', 'Stars'], ['hex', 'Honeycomb'], ['lines', 'Diagonals']], styles: {}, opts: {} },
    medieval: { name: 'Medieval', icon: 'dagger', about: 'Parchment, wax and stone under a summer sky. Always day, and the whole program wears it', fx: 'Falling leaves', air: 'leaves', backs: [['hills', 'Hills'], ['vellum', 'Parchment'], ['wall', 'Stone wall'], ['lozenge', 'Lozenges'], ['plain', 'Plain color']],
      styles: { clock: 'tower', pins: 'shields', raven: 'sealed', timers: 'candles', notes: 'scroll' }, opts: { clock: { nums: 'roman', frame: 'tower' }, emblem: { mark: 'dagger' } } },
    military: { name: 'Military', icon: 'cross', about: 'A night forest through binoculars, canvas, stencil and steel. Always night, and the whole program wears it', fx: 'Scan lines', air: 'scan', backs: [['forest', 'Night forest'], ['camo', 'Camouflage'], ['webbing', 'Webbing'], ['topo', 'Contours'], ['plain', 'Plain color']],
      styles: { clock: 'watch', pins: 'crates', raven: 'radio', timers: 'mags', notes: 'pad' }, opts: { clock: { seconds: true }, emblem: { mark: 'cross' } } }
  };
  // backdrops that move with the pointer or draw themselves (live.js), for every theme and in its colors
  B.live = [['relief', 'Living contours'], ['light', 'Light and shadow'], ['waves', 'Waves'], ['net', 'Gravity'], ['retro', 'Retro shapes']];
  B.fonts = [['', 'From the theme', ''], ['jost', 'Jost', '"SA Jost", "SA Bitter", sans-serif'], ['bitter', 'Bitter', '"SA Bitter", serif'], ['sourcerer', 'Sourcerer', '"SA Sourcerer", Georgia, serif'],
    ['segoe', 'Segoe UI', '"Segoe UI", system-ui, sans-serif'], ['mono', 'Cascadia', '"Cascadia Mono", "Cascadia Code", Consolas, monospace'],
    ['cormorant', 'Cormorant', '"SA Cormorant", Georgia, serif'], ['alegreya', 'Alegreya', '"SA Alegreya", Georgia, serif'], ['playfair', 'Playfair', '"SA Playfair", Georgia, serif'],
    ['oswald', 'Oswald', '"SA Oswald", "Arial Narrow", sans-serif'], ['fira', 'Fira Condensed', '"SA Fira", "Arial Narrow", sans-serif'], ['exo', 'Exo 2', '"SA Exo", "Segoe UI", sans-serif'], ['jetbrains', 'JetBrains Mono', '"SA JetBrains", Consolas, monospace'], ['caveat', 'Caveat', '"SA Caveat", cursive']];
  /* The program's icon (window, taskbar, tray). A theme brings its own; any of them can be picked. The files are in icons/,
     the crosshair is drawn, so it takes any color. src/MainForm.Theme.cs has the same list. */
  B.icons = [['cross', 'Angular crosshair'], ['reticle', 'Round scope'], ['dagger', 'Dagger'], ['dagger-blue', 'Blue dagger']];
  B.cross = CROSS; B.marks = { scope: SCOPE, cross: CROSS, dagger: DAGGER };
  // a color of its own for one block; look.js makes it readable by day and by night, the same as your main color
  B.accents = ['#d4a24c', '#d94a3d', '#e07a3f', '#7fc48a', '#38d6c9', '#8fd0ff', '#9a7cf0', '#e06aa8', '#b9bdb6'];
  B.tint = function (node, color) {
    var ok = typeof color === 'string' && /^#[0-9a-f]{6}$/i.test(color) && window.SidearmLook, v = ok ? window.SidearmLook.compute({ accent: color }, document.documentElement.dataset.theme) : {};
    ['--accent', '--accent-rgb', '--accent-soft', '--on-accent'].forEach(function (p) { if (v[p]) node.style.setProperty(p, v[p]); else node.style.removeProperty(p); });
  };
  B.styleOf = function (type, theme, own) {
    var d = B.all[type], has = function (s) { return d.styles.some(function (x) { return x[0] === s; }); }, t = (B.themes[theme] || B.themes.alpha).styles[type];
    return has(own) ? own : has(t) ? t : d.styles[0][0];
  };
  B.stylesOf = function () { var s = {}; Object.keys(B.themes).forEach(function (t) { s[t] = B.themes[t].styles; }); return s; };
  /** What an option is when you didn't touch it: the theme's word, else the block's own. */
  B.usual = function (x, type, theme) { var t = ((B.themes[theme] || B.themes.alpha).opts[type] || {})[x[0]]; return t === undefined ? x[2] : t; };
  B.optsOf = function (type, own, theme) {
    var o = {};
    B.all[type].opts.forEach(function (x) {
      var v = own ? own[x[0]] : undefined;
      o[x[0]] = (x[3] ? x[3].some(function (c) { return c[0] === v; }) : typeof v === 'boolean') ? v : B.usual(x, type, theme);
    });
    return o;
  };
  window.SidearmBlocks = B;
})();
