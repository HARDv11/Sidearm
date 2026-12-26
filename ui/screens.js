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
      ['lock', 'Lock', 'Three drums: the section, the setting, its value']] }
  };
  // small drawings of the looks, 96 × 68; a = the accent, l = lines, f = a filled part
  var PICS = {
    'settings.list': '<path class="l" d="M10 12h30M10 26h46M10 38h38M10 50h42"/><path class="a" d="M74 26h12M74 38h12M74 50h12"/>',
    'settings.console': '<rect class="f" x="8" y="7" width="80" height="16" rx="2"/><path class="a" d="M14 15h34"/><circle class="l" cx="24" cy="44" r="12"/><path class="a" d="M24 44l-6-7"/><rect class="l" x="46" y="32" width="12" height="25" rx="6"/><rect class="b" x="48.5" y="34" width="7" height="10" rx="3.5"/><rect class="l" x="68" y="32" width="12" height="25" rx="6"/><rect class="f" x="70.5" y="45" width="7" height="10" rx="3.5"/>',
    'settings.inventory': [0, 1, 2, 3, 4].map(function (i) { return '<rect class="' + (i === 2 ? 'on' : 'f') + '" x="' + (9 + i * 16) + '" y="8" width="13" height="13" rx="2"/><rect class="f" x="' + (9 + i * 16) + '" y="24" width="13" height="13" rx="2"/>'; }).join('') + '<rect class="l" x="9" y="42" width="77" height="18" rx="2"/><path class="a" d="M15 48h22"/><path class="l" d="M15 54h40"/>',
    'settings.ring': '<path class="l" d="M12 50a36 36 0 0 1 72 0M28 50a20 20 0 0 1 40 0M20.6 26.200l11.5 11M48 14v16M75.4 26.200l-11.5 11"/><path class="on" d="M35 16.500a36 36 0 0 1 26 0l-5.8 14.900a20 20 0 0 0-14.4 0z"/><path class="l" d="M14 60h68"/>',
    'settings.lock': '<path class="l" d="M34 24V17a14 14 0 0 1 28 0v7"/><rect class="l" x="12" y="24" width="72" height="36" rx="5"/><path class="l" d="M36 24v36M60 24v36"/><rect class="on" x="12" y="36" width="72" height="12"/><path class="a" d="M18 42h12M42 42h12M66 42h12"/>'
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
      var r = b.getBoundingClientRect(); box.style.top = r.bottom + 8 + 'px'; box.style.right = Math.max(10, root.clientWidth - r.right) + 'px';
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
