/* 1.0, the Workshop: every screen of Sidearm has looks to choose from. Each theme brings its own; one you pick stays.
   A page that has looks loads this right after look.js:  <script src="screens.js" data-screen="settings"></script>
   The look is on the root as data-look before the first paint, and SidearmScreens.on() tells the page's own code.
   What you picked is one setting ("screens" in settings.json: "settings:lock,raven:radar"); the shell hands it to the
   strip, which keeps it in localStorage, and every open page follows. A new look: a line here, and the screen draws it. */
(function () {
  'use strict';
  var KEY = 'sidearm.screens', root = document.documentElement, tag = document.currentScript, here = (tag && tag.getAttribute('data-screen')) || '';
  var wv = window.chrome && window.chrome.webview ? window.chrome.webview : null;
  // usual: the look a theme brings. looks: [id, name, what it's like]
  var ALL = {
    settings: { name: 'Settings', usual: { alpha: 'list', medieval: 'list', military: 'console' }, looks: [
      ['list', 'List', 'Every section one under another'], ['console', 'Console', 'Levers, knobs and a small screen that explains them'],
      ['inventory', 'Inventory', 'Sections as items in a bag'], ['ring', 'Ring', 'A dial with the sections around it: turn it'],
      ['lock', 'Lock', 'Three drums: the section, the setting, its value']] },
    raven: { name: 'Raven', usual: { alpha: 'chat', medieval: 'letter', military: 'radar' }, looks: [
      ['chat', 'Chat', 'Bubbles, friends along the top'], ['letter', 'Letters', 'Envelopes with seals, words on paper'],
      ['radar', 'Radar', 'The closer to the middle, the more recently they wrote'], ['orbit', 'Orbit', 'Friends go round the one you talk to: turn them'],
      ['cards', 'Stack', 'One letter at a time, the older ones under it'], ['duel', 'Duel', 'Letters as cards on a table, quick replies in your hand']] },
    search: { name: 'Search bar', usual: { alpha: 'list', medieval: 'list', military: 'cmd' }, looks: [
      ['list', 'List', 'Answers in a list under the bar'], ['card', 'Card', 'A floating card with the answer in big'],
      ['fan', 'Fan', 'The answer in a card, what you do most as a fan in the corner'], ['cmd', 'Command line', 'A console at the bottom; ":" and a word is a command']] },
    notes: { name: 'Notes', usual: { alpha: 'tabs', medieval: 'board', military: 'folders' }, looks: [
      ['tabs', 'Folder tabs', 'Folders along the top, notes as cards'], ['folders', 'Folders at the side', 'Folders, a list and the open note'],
      ['board', 'Board', 'Stickers with pins: move them about']] },
    draw: { name: 'Drawing page', usual: { alpha: 'side', medieval: 'below', military: 'side' }, looks: [
      ['side', 'Bar at the side', 'The tools in a column on the left'], ['below', 'Pencil case', 'The tools stand in a tray under the sheet'],
      ['float', 'Capsule', 'The sheet on the whole window, the tools in a capsule you can move']] },
    keys: { name: 'Keys', usual: { alpha: 'list', medieval: 'moments', military: 'board' }, looks: [
      ['list', 'List', 'Everything there is, by sections'], ['board', 'Keyboard', 'The lit keys do something: press one'],
      ['moments', 'By the moment', 'What helps in a game, with a guide, on a page of files']] },
    cards: { name: 'Raven’s cards', usual: { alpha: 'album', medieval: 'album', military: 'table' }, looks: [
      ['album', 'Album', 'A binder with pockets, cards by their number'], ['table', 'Card table', 'A deck for each friend, unread letters in your hand']] },
    // no page of its own: it lies over the video on any site (player.js), and the shell passes the pick on
    player: { name: 'Video player', over: true, usual: { alpha: 'clean', medieval: 'scroll', military: 'hud' }, looks: [
      ['clean', 'Clean', 'One line over the picture, chapters on it'], ['deck', 'Control desk', 'Knobs and a wheel to wind by; a steel roller for a shutter'],
      ['hall', 'Movie theater', 'The page goes dark around the video; a red curtain'], ['hud', 'HUD', 'A ruler for the time, tapes for speed and volume; blast doors'],
      ['scroll', 'Scroll', 'Parchment, a wax seal, a quill on the line; a banner']] },
    asmr: { name: 'ASMR station', usual: { alpha: 'list', medieval: 'candles', military: 'radio' }, looks: [
      ['list', 'List', 'The picture, the queue beside it'], ['radio', 'Old radio', 'Videos are stations: turn the knob to another one'],
      ['candles', 'Candles', 'Every video is a candle as tall as what’s left of it']] }
  };
  // small drawings of the looks, 96 × 68; a = the accent, l = lines, f = a filled part
  var PICS = {
    'settings.list': '<path class="l" d="M10 12h30M10 26h46M10 38h38M10 50h42"/><path class="a" d="M74 26h12M74 38h12M74 50h12"/>',
    'settings.console': '<rect class="f" x="8" y="7" width="80" height="16" rx="2"/><path class="a" d="M14 15h34"/><circle class="l" cx="24" cy="44" r="12"/><path class="a" d="M24 44l-6-7"/><rect class="l" x="46" y="32" width="12" height="25" rx="6"/><rect class="b" x="48.5" y="34" width="7" height="10" rx="3.5"/><rect class="l" x="68" y="32" width="12" height="25" rx="6"/><rect class="f" x="70.5" y="45" width="7" height="10" rx="3.5"/>',
    'settings.inventory': [0, 1, 2, 3, 4].map(function (i) { return '<rect class="' + (i === 2 ? 'on' : 'f') + '" x="' + (9 + i * 16) + '" y="8" width="13" height="13" rx="2"/><rect class="f" x="' + (9 + i * 16) + '" y="24" width="13" height="13" rx="2"/>'; }).join('') + '<rect class="l" x="9" y="42" width="77" height="18" rx="2"/><path class="a" d="M15 48h22"/><path class="l" d="M15 54h40"/>',
    'settings.ring': '<path class="l" d="M12 50a36 36 0 0 1 72 0M28 50a20 20 0 0 1 40 0M20.6 26.200l11.5 11M48 14v16M75.4 26.200l-11.5 11"/><path class="on" d="M35 16.500a36 36 0 0 1 26 0l-5.8 14.900a20 20 0 0 0-14.4 0z"/><path class="l" d="M14 60h68"/>',
    'settings.lock': '<path class="l" d="M34 24V17a14 14 0 0 1 28 0v7"/><rect class="l" x="12" y="24" width="72" height="36" rx="5"/><path class="l" d="M36 24v36M60 24v36"/><rect class="on" x="12" y="36" width="72" height="12"/><path class="a" d="M18 42h12M42 42h12M66 42h12"/>',
    'raven.chat': '<circle class="b" cx="17" cy="13" r="6"/><circle class="f" cx="33" cy="13" r="4"/><circle class="f" cx="44" cy="13" r="4"/><rect class="f" x="10" y="26" width="42" height="11" rx="4"/><rect class="on" x="40" y="41" width="46" height="11" rx="4"/><path class="l" d="M10 60h76"/>',
    'raven.letter': '<rect class="f" x="8" y="6" width="20" height="13" rx="1.5"/><path class="l" d="M8 7l10 7 10-7"/><rect class="f" x="33" y="6" width="20" height="13" rx="1.5"/><path class="l" d="M33 7l10 7 10-7M16 26h64v36H16zM24 35h34M24 43h44M24 51h26"/><circle class="b" cx="70" cy="53" r="6.500"/>',
    'raven.radar': '<circle class="l" cx="36" cy="34" r="27"/><circle class="l" cx="36" cy="34" r="14"/><path class="on" d="M36 34V7a27 27 0 0 1 23 13z"/><circle class="b" cx="28" cy="42" r="3"/><circle class="b" cx="48" cy="44" r="3"/><path class="l" d="M72 18h16M72 30h12M72 42h16"/>',
    'raven.orbit': '<ellipse class="l" cx="48" cy="34" rx="38" ry="20"/><circle class="on" cx="48" cy="32" r="13"/><circle class="b" cx="14" cy="42" r="5"/><circle class="f" cx="80" cy="24" r="4"/><circle class="f" cx="66" cy="52" r="6"/>',
    'raven.cards': '<rect class="f" x="18" y="8" width="58" height="30" rx="4" transform="rotate(-5 47 23)"/><rect class="f" x="20" y="14" width="58" height="30" rx="4" transform="rotate(4 49 29)"/><rect class="on" x="18" y="24" width="60" height="36" rx="4"/><path class="a" d="M26 34h22M26 43h42M26 51h32"/>',
    'raven.duel': '<rect class="f" x="26" y="6" width="17" height="24" rx="2.500"/><rect class="f" x="48" y="6" width="17" height="24" rx="2.500"/><rect class="on" x="37" y="33" width="17" height="24" rx="2.500"/><path class="l" d="M10 31.500h76"/><path class="a" d="M22 66l6-8M48 66v-5M74 66l-6-8"/>',
    'search.list': '<rect class="l" x="10" y="8" width="76" height="12" rx="3"/><path class="a" d="M16 14h20"/><rect class="on" x="10" y="26" width="76" height="11" rx="2"/><path class="l" d="M16 45h44M16 55h52"/>',
    'search.card': '<path class="l" d="M10 9h76"/><rect class="on" x="17" y="17" width="62" height="40" rx="8"/><path class="a" d="M26 29h30"/><path class="l" d="M26 40h42M26 48h28"/>',
    'search.fan': '<rect class="f" x="10" y="8" width="52" height="20" rx="5"/><path class="a" d="M17 18h22"/><circle class="b" cx="80" cy="56" r="7"/><circle class="on" cx="48" cy="56" r="5"/><circle class="on" cx="53" cy="40" r="5"/><circle class="on" cx="65" cy="28" r="5"/><circle class="on" cx="80" cy="24" r="5"/>',
    'search.cmd': '<path class="l" d="M10 9h76"/><path class="l" d="M12 28h30M12 37h42"/><path class="a" d="M12 47l5 0M22 47h28"/><rect class="on" x="6" y="54" width="84" height="8"/><rect class="b" x="6" y="54" width="22" height="8"/>',
    'notes.tabs': '<path class="on" d="M10 20V9h22v11"/><path class="f" d="M35 20v-8h18v8zM56 20v-8h18v8z"/><rect class="l" x="8" y="20" width="80" height="42" rx="3"/><rect class="f" x="15" y="27" width="20" height="28" rx="2"/><rect class="f" x="38" y="27" width="20" height="28" rx="2"/><rect class="f" x="61" y="27" width="20" height="28" rx="2"/>',
    'notes.folders': '<rect class="f" x="8" y="7" width="22" height="55" rx="3"/><path class="a" d="M13 16h12"/><path class="l" d="M13 25h12M13 34h12M38 11h48M38 20h36"/><rect class="on" x="36" y="28" width="52" height="34" rx="3"/><path class="a" d="M43 37h22"/><path class="l" d="M43 46h36M43 54h28"/>',
    'notes.board': '<rect class="l" x="8" y="7" width="80" height="55" rx="3"/><g transform="rotate(-6 27 28)"><rect class="on" x="17" y="17" width="21" height="22"/><circle class="b" cx="27" cy="18" r="2.500"/></g><g transform="rotate(5 55 30)"><rect class="f" x="45" y="18" width="21" height="22"/><circle class="b" cx="55" cy="19" r="2.500"/></g><g transform="rotate(-3 70 48)"><rect class="f" x="60" y="37" width="21" height="20"/><circle class="b" cx="70" cy="38" r="2.500"/></g>',
    'draw.side': '<rect class="f" x="8" y="7" width="14" height="55" rx="3"/><circle class="b" cx="15" cy="15" r="3.500"/><path class="l" d="M12 26h6M12 34h6M12 42h6M12 50h6"/><rect class="l" x="28" y="12" width="60" height="44" rx="2"/><path class="a" d="M36 44c10-24 18 8 26-8s10-10 18-14"/>',
    'draw.below': '<rect class="l" x="12" y="7" width="72" height="34" rx="2"/><path class="a" d="M22 32c12-22 22 8 32-8s12-8 20-10"/><path class="f" d="M22 62V52l3-5 3 5v10zM34 62V52l3-5 3 5v10zM58 62V52l3-5 3 5v10zM70 62V52l3-5 3 5v10z"/><path class="on" d="M45 62V49l4-6 4 6v13z"/><path class="l" d="M8 62h80"/>',
    'draw.float': '<rect class="l" x="6" y="6" width="84" height="56" rx="2"/><path class="a" d="M16 36c14-28 26 10 38-8s14-10 24-12"/><rect class="on" x="24" y="46" width="48" height="12" rx="6"/><circle class="b" cx="34" cy="52" r="2.500"/><circle class="f" cx="44" cy="52" r="2.500"/><circle class="f" cx="53" cy="52" r="2.500"/><circle class="f" cx="62" cy="52" r="2.500"/>',
    'keys.list': '<path class="l" d="M10 12h14M10 24h14M10 36h14M10 48h14"/><rect class="on" x="34" y="8" width="14" height="10" rx="2.500"/><rect class="f" x="34" y="24" width="20" height="10" rx="2.500"/><rect class="f" x="34" y="40" width="11" height="10" rx="2.500"/><path class="l" d="M56 13h30M62 29h24M54 45h32"/>',
    'keys.board': '<rect class="l" x="6" y="14" width="84" height="42" rx="4"/>' + [0, 1, 2].map(function (r) { return [0, 1, 2, 3, 4, 5, 6].map(function (i) { return '<rect class="' + (r === 1 && i === 3 || r === 0 && i === 5 || r === 2 && i === 1 ? 'b' : 'f') + '" x="' + (12 + i * 10.500) + '" y="' + (20 + r * 10.500) + '" width="8" height="8" rx="1.500"/>'; }).join(''); }).join(''),
    'keys.moments': '<rect class="on" x="8" y="8" width="37" height="30" rx="4"/><circle class="b" cx="16" cy="16" r="3.500"/><path class="l" d="M14 25h24M14 31h16M57 25h24M57 31h12"/><rect class="l" x="51" y="8" width="37" height="30" rx="4"/><circle class="f" cx="59" cy="16" r="3.500"/><rect class="l" x="8" y="44" width="37" height="18" rx="4"/><rect class="l" x="51" y="44" width="37" height="18" rx="4"/>',
    'cards.album': '<rect class="l" x="14" y="5" width="68" height="58" rx="5"/><path class="a" d="M20 16v.01M20 34v.01M20 52v.01"/>' + [0, 1, 2, 3, 4, 5].map(function (i) { return '<rect class="' + (i === 1 ? 'on' : 'f') + '" x="' + (28 + i % 3 * 17) + '" y="' + (11 + (i > 2 ? 25 : 0)) + '" width="14" height="21" rx="2"/>'; }).join(''),
    'cards.table': '<rect class="l" x="5" y="5" width="86" height="58" rx="8"/><rect class="f" x="20" y="12" width="14" height="20" rx="2"/><rect class="b" x="17" y="10" width="14" height="20" rx="2"/><rect class="f" x="44" y="10" width="14" height="20" rx="2"/><rect class="f" x="68" y="10" width="14" height="20" rx="2"/><g transform="rotate(-10 38 62)"><rect class="on" x="30" y="40" width="14" height="21" rx="2"/></g><rect class="on" x="42" y="38" width="14" height="23" rx="2"/><g transform="rotate(10 60 62)"><rect class="on" x="54" y="40" width="14" height="21" rx="2"/></g>',
    'player.clean': '<rect class="f" x="8" y="7" width="80" height="54" rx="4"/><path class="l" d="M15 46h66"/><path class="a" d="M15 46h28"/><circle class="b" cx="43" cy="46" r="3.500"/><path class="l" d="M15 54h10M31 54h6"/><path class="a" d="M70 54h11"/>',
    'player.deck': '<rect class="f" x="8" y="7" width="80" height="54" rx="4"/><rect class="l" x="8" y="34" width="80" height="27"/><circle class="l" cx="20" cy="47.500" r="6.500"/><path class="a" d="M20 47.500l3-4"/><circle class="on" cx="48" cy="47.500" r="10"/><circle class="b" cx="52" cy="42" r="2"/><circle class="l" cx="76" cy="47.500" r="6.500"/><path class="a" d="M76 47.500l-3-4"/>',
    'player.hall': '<rect class="f" x="26" y="12" width="44" height="40"/><path class="on" d="M8 7h22c0 20-4 36-14 46H8zM88 7H66c0 20 4 36 14 46h8z"/><path class="l" d="M8 7h80"/><rect class="l" x="28" y="56" width="40" height="7" rx="3.500"/>',
    'player.hud': '<path class="a" d="M10 17V8h9M86 17V8h-9M10 51v9h9M86 51v9h-9"/><path class="l" d="M20 25v18M20 28h-5M20 34h-5M20 40h-5M76 25v18M76 28h5M76 34h5M76 40h5M26 54h44M30 54v-4M38 54v-4M46 54v-4M54 54v-4M62 54v-4"/><path class="b" d="M46 43l4 5 4-5z"/>',
    'player.scroll': '<rect class="f" x="8" y="7" width="80" height="54" rx="4"/><rect class="on" x="14" y="36" width="68" height="20"/><path class="l" d="M14 33v26M82 33v26"/><circle class="b" cx="25" cy="46" r="5.500"/><path class="l" d="M36 46h40"/><path class="a" d="M36 46h17l5-8"/>',
    'asmr.list': '<rect class="on" x="8" y="8" width="42" height="25" rx="2"/><path class="a" d="M8 41h28"/><path class="l" d="M36 41h14M8 51h42M58 12h30M58 24h30M58 36h30M58 48h30"/>',
    'asmr.radio': '<path class="l" d="M34 14V7h28v7"/><rect class="l" x="8" y="14" width="80" height="47" rx="7"/><rect class="f" x="14" y="20" width="24" height="20" rx="3"/><rect class="on" x="43" y="20" width="39" height="13" rx="2"/><path class="a" d="M57 20v13"/><circle class="l" cx="22" cy="51" r="6"/><circle class="b" cx="74" cy="48" r="7"/><path class="l" d="M36 51h24"/>',
    'asmr.candles': '<path class="l" d="M6 58h84"/><rect class="f" x="15" y="28" width="12" height="29" rx="2"/><rect class="on" x="42" y="22" width="12" height="35" rx="2"/><rect class="f" x="69" y="42" width="12" height="15" rx="2"/><path class="b" d="M48 6c5 6 5 13 0 13s-5-7 0-13z"/><path class="l" d="M21 28v-4M75 42v-4"/>'
  };

  function read() {
    var o = {};
    try { (localStorage.getItem(KEY) || '').split(',').forEach(function (p) { var x = p.split(':'); if (ALL[x[0]] && has(x[0], x[1])) o[x[0]] = x[1]; }); } catch (e) {}
    return o;
  }
  function has(screen, look) { return ALL[screen].looks.some(function (l) { return l[0] === look; }); }
  function usual(screen) { return ALL[screen].usual[root.dataset.skin || 'alpha'] || ALL[screen].usual.alpha; }
  function own(screen) { return read()[screen] || ''; }
  function now(screen) { return own(screen) || usual(screen); }

  var told = [], trying = '';
  function tell() {
    if (!here) return;
    var l = trying || now(here), was = root.dataset.look;
    if (was === l) return;
    root.dataset.look = l;
    told.forEach(function (f) { f(l, was); });
  }
  /** look '' = the theme's own again. */
  function pick(screen, look) {
    var o = read(), all; trying = '';
    if (look && look !== usual(screen)) o[screen] = look; else delete o[screen];
    all = Object.keys(o).map(function (k) { return k + ':' + o[k]; }).join(',');
    try { localStorage.setItem(KEY, all); } catch (e) {}
    if (wv) wv.postMessage(here === 'settings' ? { t: 'settings-set', key: 'screens', value: all } : { t: 'home-screens-set', value: all });
    tell();
  }
  function save(all) { try { if (localStorage.getItem(KEY) !== (all || '')) localStorage.setItem(KEY, all || ''); } catch (e) {} tell(); } // the strip, from the shell's "init"
  function pic(screen, look) {
    var s = document.createElement('span'); s.className = 'scr-pic'; s.setAttribute('aria-hidden', 'true');
    s.innerHTML = '<svg viewBox="0 0 96 68">' + (PICS[screen + '.' + look] || '') + '</svg>'; return s;
  }

  // ───────────── the button on the page itself ─────────────
  var ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.5 4.500l5 5L10 19l-5.5 .5L5 14z"/><path d="M12 7l5 5"/></svg>';
  /** A button that opens the looks of this page. The pointer on one tries it on; a click keeps it. */
  function button() {
    var b = document.createElement('button'), box = null; b.type = 'button'; b.className = 'scr-btn'; b.innerHTML = ICON; b.title = 'The look of this page'; b.setAttribute('aria-label', b.title); b.setAttribute('aria-expanded', 'false');
    function shut(back) { if (!box) return; box.remove(); box = null; trying = ''; tell(); b.setAttribute('aria-expanded', 'false'); removeEventListener('pointerdown', out, true); removeEventListener('keydown', esc, true); if (back) b.focus(); }
    function out(e) { if (!box.contains(e.target) && !b.contains(e.target)) shut(); }
    function esc(e) { if (e.key === 'Escape') { e.stopPropagation(); e.preventDefault(); shut(true); } }
    function mark() { var l = now(here); box.querySelectorAll('button').forEach(function (n) { n.setAttribute('aria-pressed', n.dataset.look === l ? 'true' : 'false'); }); }
    b.addEventListener('click', function () {
      if (box) { shut(); return; }
      box = document.createElement('div'); box.className = 'scr-box'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', b.title);
      ALL[here].looks.forEach(function (l) {
        var c = document.createElement('button'), t = document.createElement('span'), n = document.createElement('b'), d = document.createElement('small'); c.type = 'button'; c.dataset.look = l[0];
        n.textContent = l[1]; d.textContent = l[2]; t.appendChild(n); t.appendChild(d); c.appendChild(pic(here, l[0])); c.appendChild(t);
        c.addEventListener('pointerenter', function (e) { if (e.pointerType === 'mouse') { trying = l[0]; tell(); } });
        c.addEventListener('click', function () { pick(here, l[0]); mark(); });
        box.appendChild(c);
      });
      box.addEventListener('pointerleave', function () { trying = ''; tell(); });
      document.body.appendChild(box); mark(); b.setAttribute('aria-expanded', 'true');
      var r = b.getBoundingClientRect(); box.style.top = r.bottom + 8 + 'px'; box.style.right = Math.max(10, Math.min(root.clientWidth - r.right, root.clientWidth - box.offsetWidth - 10)) + 'px';
      addEventListener('pointerdown', out, true); addEventListener('keydown', esc, true);
      (box.querySelector('[aria-pressed="true"]') || box.firstChild).focus({ preventScroll: true });
    });
    return b;
  }

  tell();
  addEventListener('storage', function (e) { if (e.key === KEY || e.key === null) tell(); });
  new MutationObserver(tell).observe(root, { attributes: true, attributeFilter: ['data-skin'] }); // another theme: maybe another look
  window.SidearmScreens = { all: ALL, now: now, own: own, usual: usual, pick: pick, save: save, pic: pic, button: button, on: function (f) { told.push(f); f(root.dataset.look); } };
})();
