/* Sidearm look: your accent color, an optional gradient on the strip and over the start page, and grain.
   Loaded by the strip, the start page and settings. The strip saves the look here (localStorage)
   so the other pages can paint it before they show anything. */
(function () {
  'use strict';
  var KEY = 'sidearm.look', root = document.documentElement;
  /* A theme from the Workshop that repaints the whole program: which of the two bases it stands on and its own strip
     color for the tint. Its colors, fonts and ornaments are themes/<name>.css. "alpha" is no theme at all: day and night
     as they always were. */
  var SKINS = { medieval: { base: 'light', chrome: '#e8d7ae' }, military: { base: 'dark', chrome: '#161d17' } };
  var BASE = { dark: { chrome: '#111416', rgb: '212,162,76' }, light: { chrome: '#ebe8e0', rgb: '162,108,20' } };
  /* What "tone" repaints: the surfaces, lines and words of every look, the same values as in sidearm.css and themes/*.css
     (tests/look.test.js compares them), then its own accent. The window's frame does it too: Toned in src/MainForm.Extras.cs. */
  var TONED = ['--page', '--chrome', '--panel', '--raise', '--line', '--line-2', '--text', '--dim', '--faint'];
  var PLAIN = {
    dark: ['#0d0f10', '#111416', '#171b1d', '#1f2427', '#262c2f', '#343c3f', '#e2e4de', '#979e98', '#687069', '#d4a24c'],
    light: ['#f4f2ec', '#ebe8e0', '#fbfaf6', '#e2ded3', '#d8d2c4', '#c4bdae', '#1d2023', '#5b605c', '#878a83', '#a26c14'],
    medieval: ['#efe2c2', '#e8d7ae', '#f8efd6', '#ecdcb2', '#d2bb86', '#a88a55', '#3a2414', '#6b4a2a', '#7d5f38', '#7a1f1f'],
    military: ['#0f1511', '#161d17', '#1c251d', '#26322a', '#2f3b2e', '#46543f', '#e3e8d8', '#a5b097', '#87937b', '#e2574e']
  };
  var PROPS = ['--accent', '--accent-rgb', '--accent-soft', '--on-accent', '--accent-2', '--chrome-fill', '--grain-op', '--tone', '--paper', '--wash'].concat(TONED);

  /* Ready colors, the same in Settings → Look and in the Workshop. With a second color: the two flow into each other. */
  var PRESETS = [['Brass', '', ''], ['Olive', '#8fb35a', ''], ['Steel', '#6f9bd1', ''], ['Teal', '#3fb7a5', ''], ['Violet', '#9b7be0', ''],
    ['Crimson', '#d0505a', ''], ['Rose', '#e07aa6', ''], ['Sand', '#d9b98c', ''], ['Ukraine', '#0057b7', '#ffd700'], ['Sunset', '#e8743b', '#8e5bd0'],
    ['Lagoon', '#2f8fd6', '#3fc7a5'], ['Meadow', '#6fa04a', '#d9b24c'], ['Neon', '#e0559f', '#46c8e8'], ['Ember', '#d0453a', '#e8a13a'], ['Berry', '#7a4fd0', '#e0559f'], ['Frost', '#6fa3e8', '#c9a8e8']];

  function hexToRgb(h) {
    var m = /^#?([0-9a-f]{6})$/i.exec(h || '');
    if (!m) return null;
    var n = parseInt(m[1], 16);
    return [n >> 16 & 255, n >> 8 & 255, n & 255];
  }
  function rgbToHex(c) { return '#' + c.map(function (v) { var s = Math.round(Math.max(0, Math.min(255, v))).toString(16); return s.length < 2 ? '0' + s : s; }).join(''); }
  function rgbToHsl(c) {
    var r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, max = Math.max(r, g, b), min = Math.min(r, g, b);
    var h = 0, s = 0, l = (max + min) / 2, d = max - min;
    if (d) {
      s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
      h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
      h /= 6;
    }
    return [h, s, l];
  }
  function hslToRgb(h, s, l) {
    function f(p, q, t) { if (t < 0) t += 1; if (t > 1) t -= 1; if (t < 1 / 6) return p + (q - p) * 6 * t; if (t < 1 / 2) return q; if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6; return p; }
    if (!s) return [l * 255, l * 255, l * 255];
    var q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
    return [f(p, q, h + 1 / 3) * 255, f(p, q, h) * 255, f(p, q, h - 1 / 3) * 255];
  }
  function luminance(c) {
    var a = c.map(function (v) { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
    return 0.2126 * a[0] + 0.7152 * a[1] + 0.0722 * a[2];
  }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  /** Your color, nudged so it stays readable on this theme (light on dark, deep on light). */
  function readable(rgb, theme) {
    var hsl = rgbToHsl(rgb);
    var l = theme === 'light' ? Math.max(0.24, Math.min(0.42, hsl[2])) : Math.max(0.55, Math.min(0.74, hsl[2]));
    return hslToRgb(hsl[0], Math.min(hsl[1], 0.85), l);
  }

  /** A surface or a word in the hue of your color, exactly as light as it was, so everything stays as readable. k: 0-1. */
  function toned(hex, rgb, k, theme) {
    var c = hexToRgb(hex), h = rgbToHsl(rgb), s = Math.min(h[1], theme === 'light' ? .5 : .34), want = luminance(c), lo = 0, hi = 1, l, t;
    for (var i = 0; i < 14; i++) { l = (lo + hi) / 2; t = hslToRgb(h[0], s, l); if (luminance(t) < want) lo = l; else hi = l; }
    return rgbToHex(mix(c, t, k));
  }

  /** The CSS values for a look: {accent, accent2, tint 0-100, grain 0-100, tone 0-100, paper, wash 0-100}. Empty object = the default theme. */
  function compute(look, theme) {
    look = look || {};
    theme = theme === 'light' ? 'light' : 'dark';
    var out = {};
    var raw = hexToRgb(look.accent), raw2 = hexToRgb(look.accent2);
    if (raw) {
      var acc = readable(raw, theme);
      out['--accent'] = rgbToHex(acc);
      out['--accent-rgb'] = acc.map(Math.round).join(',');
      out['--accent-soft'] = 'rgba(' + out['--accent-rgb'] + ',' + (theme === 'light' ? .13 : .16) + ')';
      out['--on-accent'] = luminance(acc) > 0.42 ? '#17120a' : '#fff8ea';
    }
    if (raw2) out['--accent-2'] = rgbToHex(readable(raw2, theme)); // the second color: small marks, and the headings of Military
    var skin = SKINS[root.dataset.skin] ? root.dataset.skin : theme, tone = Math.max(0, Math.min(100, +look.tone || 0)) / 100;
    if (tone) {
      var own = hexToRgb(look.paper), ink = own || raw || hexToRgb(PLAIN[skin][9]); // the pages' own color, or the main one
      if (own) out['--paper'] = look.paper;
      TONED.forEach(function (p, i) { out[p] = toned(PLAIN[skin][i], ink, tone, theme); });
      out['--tone'] = String(tone);
    }
    var tint = Math.max(0, Math.min(100, +look.tint || 0)) / 100;
    if (tint && (raw || raw2)) {
      var base = hexToRgb(out['--chrome'] || (SKINS[root.dataset.skin] || BASE[theme]).chrome), k = tint * (theme === 'light' ? 0.32 : 0.38);
      var c1 = rgbToHex(mix(base, raw || raw2, k));
      out['--chrome-fill'] = raw2 ? 'linear-gradient(100deg in oklab, ' + c1 + ', ' + rgbToHex(mix(base, raw2, k)) + ')' : c1;
    }
    var grain = Math.max(0, Math.min(100, +look.grain || 0)) / 100;
    if (grain) out['--grain-op'] = String(Math.round(grain * (theme === 'light' ? 34 : 30)) / 100);
    var wash = Math.max(0, Math.min(100, +look.wash || 0)) / 100;
    if (wash) out['--wash'] = String(wash);
    return out;
  }

  function apply(look, theme) {
    theme = theme || root.dataset.theme || 'dark';
    var vars = compute(look, theme);
    PROPS.forEach(function (p) { if (vars[p] == null) root.style.removeProperty(p); else root.style.setProperty(p, vars[p]); });
    root.classList.toggle('grain', !!vars['--grain-op']);
    root.classList.toggle('toned', !!vars['--tone']);
    root.classList.toggle('washed', !!vars['--wash']);
    return vars;
  }

  function save(look) { try { localStorage.setItem(KEY, JSON.stringify(look || {})); } catch (e) {} }
  function load() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }

  function fetchSkin(skin) { // its stylesheet, once it's needed; a page that opens with it waits for it before the first paint
    if (!SKINS[skin] || document.getElementById('skin-' + skin)) return;
    var css = document.createElement('link'); css.id = 'skin-' + skin; css.rel = 'stylesheet'; css.href = 'themes/' + skin + '.css'; css.setAttribute('blocking', 'render');
    document.head.appendChild(css);
  }
  /** Puts a theme on this page. own: day or night from the settings, for themes that have both (left out = as before). */
  var own = root.dataset.theme || 'dark';
  function wear(skin, day) {
    var s = SKINS[skin], base;
    if (day) own = day === 'light' ? 'light' : 'dark';
    base = s ? s.base : own;
    if ((root.dataset.skin || 'alpha') === (s ? skin : 'alpha') && root.dataset.theme === base) return false;
    if (s) fetchSkin(skin);
    if (s) root.dataset.skin = skin; else delete root.dataset.skin;
    if (root.dataset.theme !== base) root.dataset.theme = base;
    apply(load());
    return true;
  }
  function saveSkin(skin) { try { if (SKINS[skin]) localStorage.setItem('sidearm.skin', skin); else localStorage.removeItem('sidearm.skin'); } catch (e) {} }

  window.SidearmLook = { presets: PRESETS, compute: compute, apply: apply, save: save, load: load, skins: SKINS, wear: wear, fetchSkin: fetchSkin, saveSkin: saveSkin, own: function () { return own; } };
  try { wear(localStorage.getItem('sidearm.skin')); } catch (e) {}
  apply(load()); // paint the saved look before anything shows
  // 1.0: how much moves (full, calm, off), saved by the strip from Settings → Feel → Motion
  try { root.dataset.motion = localStorage.getItem('sidearm.motion') || 'full'; } catch (e) {}
  // the strip saves a new look or theme the moment it changes: open start pages and settings follow along
  window.addEventListener('storage', function (e) {
    if (e.key === 'sidearm.theme' && e.newValue) wear(root.dataset.skin, e.newValue);
    if (e.key === 'sidearm.skin') wear(e.newValue);
    if (e.key === 'sidearm.motion' && e.newValue) root.dataset.motion = e.newValue;
    if (e.key === 'sidearm.look' || e.key === 'sidearm.theme') apply(load());
  });
})();
