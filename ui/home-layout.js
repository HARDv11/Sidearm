/* The start page's layout as plain data: rows of one or two blocks, a style and options for each block, and the look
   of the whole page. No DOM here, so tests/home-layout.test.js runs it in Node. Every change returns a new layout.

   { v: 1,
     rows:   [ { b: ['emblem'] }, { b: ['clock', 'now'], r: 50 }, { b: ['air'] } ],   r = the left block's share, %
     blocks: { clock: { style: 'dial', seconds: true } },                             only what differs from the theme
     look:   { theme: 'alpha', frame: 'solid', back: '', gap: 'normal', round: -1, head: '', text: '', digits: '', fx: true, icon: '', ink: '' } }   icon = the program's own icon, '' = the theme's; ink = the crosshair's color, '' = the accent

   A block that can stand on the page more than once has a number after its name (air, air-2). A block that was put
   away keeps its settings in `blocks`, so it comes back as it was. */
(function (root) {
  'use strict';
  var MAX_ROWS = 24, SHARES = [33, 50, 67];
  var LOOK = { theme: 'alpha', frame: 'solid', back: '', gap: 'normal', round: -1, head: '', text: '', digits: '', fx: true, icon: '', ink: '' };

  // the start page as it was before the Workshop: this is what everyone has until they change something
  var PRESETS = {
    classic: { rows: [['emblem'], ['pins'], ['raven'], ['notes']], blocks: {}, look: { frame: 'solid', gap: 'normal' } },
    scene: { rows: [['clock'], ['search'], ['pins'], ['air'], ['raven'], ['now', 'timers']],
      blocks: { clock: { style: 'digits' }, search: { style: 'pill' }, pins: { style: 'icons' }, now: { style: 'line' }, timers: { style: 'list' }, air: { style: 'fill' } }, look: { frame: 'glass', gap: 'normal' } },
    cockpit: { rows: [['search'], ['clock', 'now'], ['pins'], ['timers', 'raven'], ['notes', 'drawings']],
      blocks: { search: { style: 'line' }, clock: { style: 'dial' }, now: { style: 'cover' }, pins: { style: 'chips' }, timers: { style: 'rings' }, raven: { style: 'faces' } }, look: { frame: 'solid', gap: 'tight' } },
    quiet: { rows: [['air'], ['clock'], ['search'], ['air-2']],
      blocks: { air: { style: 'fill' }, 'air-2': { style: 'fill' }, clock: { style: 'digits' }, search: { style: 'pill' } }, look: { frame: 'none', gap: 'roomy' } },
    desk: { rows: [['clock', 'notes'], ['search'], ['pins'], ['now', 'drawings'], ['rates', 'timers']],
      blocks: { clock: { style: 'flip' }, notes: { style: 'sticky' }, search: { style: 'bar' }, pins: { style: 'covers' }, now: { style: 'vinyl' }, drawings: { style: 'fan' }, rates: { style: 'card' }, timers: { style: 'cards' } }, look: { frame: 'solid', gap: 'normal' } },
    observatory: { rows: [['clock'], ['pins'], ['search'], ['raven', 'notes'], ['status']],
      blocks: { clock: { style: 'orbit' }, pins: { style: 'dial' }, search: { style: 'under' }, raven: { style: 'radar' }, notes: { style: 'tasks' }, status: { style: 'caps' } }, look: { frame: 'outline', gap: 'normal', back: 'stars' } }
  };

  function copy(x) { return JSON.parse(JSON.stringify(x)); }
  function typeOf(id) { return String(id).replace(/-\d+$/, ''); }
  function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

  function preset(name, from) {
    var p = PRESETS[name] || PRESETS.classic, l = { v: 1, rows: p.rows.map(function (b) { return row(b.slice()); }), blocks: {}, look: copy(LOOK) };
    if (from) { // your fonts, corners and block details stay; the preset brings the order, its styles and the frame
      l.blocks = copy(from.blocks || {}); l.look = Object.assign(copy(LOOK), copy(from.look || {}));
      Object.keys(l.blocks).forEach(function (id) { delete l.blocks[id].style; if (!Object.keys(l.blocks[id]).length) delete l.blocks[id]; });
    }
    Object.keys(p.blocks).forEach(function (id) { l.blocks[id] = Object.assign(l.blocks[id] || {}, p.blocks[id]); });
    Object.assign(l.look, p.look);
    return l;
  }
  /** Which preset the rows are, or '' once you moved something. */
  function presetOf(l) {
    return Object.keys(PRESETS).filter(function (n) {
      return same(PRESETS[n].rows, l.rows.map(function (r) { return r.b; }));
    })[0] || '';
  }

  function row(ids, share) { var r = { b: ids }; if (ids.length === 2) r.r = SHARES.indexOf(share) >= 0 ? share : 50; return r; }

  /** Anything (a file edited by hand, a layout from another version) made safe. known: { clock: {}, air: { many: true, solo: true } } */
  function clean(raw, known) {
    if (!raw || typeof raw !== 'object' || !Array.isArray(raw.rows)) return preset('classic');
    var seen = {}, l = { v: 1, rows: [], blocks: {}, look: copy(LOOK) };
    raw.rows.forEach(function (r) {
      var ids = (r && Array.isArray(r.b) ? r.b : []).filter(function (id) {
        if (typeof id !== 'string' || !/^[a-z]{1,16}(-\d{1,2})?$/.test(id) || seen[id]) return false;
        var k = known[typeOf(id)];
        if (!k || (!k.many && id !== typeOf(id))) return false;
        seen[id] = true;
        return true;
      }).slice(0, 2);
      var solo = ids.filter(function (id) { return known[typeOf(id)].solo; });
      if (ids.length === 2 && solo.length) ids.forEach(function (id) { l.rows.push(row([id])); });
      else if (ids.length) l.rows.push(row(ids, r.r));
    });
    l.rows = l.rows.slice(0, MAX_ROWS);
    if (raw.blocks && typeof raw.blocks === 'object') Object.keys(raw.blocks).forEach(function (id) {
      var b = raw.blocks[id], k = known[typeOf(id)];
      if (!k || !b || typeof b !== 'object') return;
      var o = {};
      Object.keys(b).forEach(function (n) { if (/^(string|number|boolean)$/.test(typeof b[n])) o[n] = b[n]; });
      if (Object.keys(o).length) l.blocks[id] = o;
    });
    if (raw.look && typeof raw.look === 'object') Object.keys(LOOK).forEach(function (n) { if (typeof raw.look[n] === typeof LOOK[n]) l.look[n] = raw.look[n]; });
    if (['solid', 'glass', 'outline', 'corners', 'none'].indexOf(l.look.frame) < 0) l.look.frame = 'solid';
    if (!/^(reticle|cross|dagger|dagger-blue)?$/.test(l.look.icon)) l.look.icon = '';
    if (!/^(#[0-9a-f]{6})?$/i.test(l.look.ink)) l.look.ink = '';
    if (['tight', 'normal', 'roomy'].indexOf(l.look.gap) < 0) l.look.gap = 'normal';
    l.look.round = l.look.round < 0 ? -1 : Math.min(28, Math.round(l.look.round));
    return l;
  }

  function where(l, id) {
    for (var i = 0; i < l.rows.length; i++) { var k = l.rows[i].b.indexOf(id); if (k >= 0) return { row: i, col: k, of: l.rows[i].b.length }; }
    return null;
  }
  function ids(l) { return l.rows.reduce(function (a, r) { return a.concat(r.b); }, []); }

  function take(l, id) {
    var n = copy(l);
    n.rows = n.rows.map(function (r) { return r.b.indexOf(id) < 0 ? r : row(r.b.filter(function (x) { return x !== id; })); }).filter(function (r) { return r.b.length; });
    return n;
  }
  /** spec: { before: id } | { after: id } (a row of its own above or below that block's row), { left: id } | { right: id } (beside it),
      { end: true }. What can't be done leaves the layout as it was. */
  function put(l, id, spec, known) {
    var solo = function (x) { return !!(known && known[typeOf(x)] && known[typeOf(x)].solo); };
    var n = take(l, id), ref = spec.before || spec.after || spec.left || spec.right, w = ref ? where(n, ref) : null;
    if (spec.end || !ref) n.rows.push(row([id]));
    else if (!w) return l;
    else if (spec.before) n.rows.splice(w.row, 0, row([id]));
    else if (spec.after) n.rows.splice(w.row + 1, 0, row([id]));
    else {
      if (w.of > 1 || solo(id) || solo(ref)) return l;
      var old = where(l, id), keep = old && old.of === 2 && where(l, ref).row === old.row ? l.rows[old.row] : null; // only the sides swap: the shares go along
      var share = keep ? (keep.b[0] === id === !!spec.left ? keep.r : 100 - keep.r) : 50;
      n.rows[w.row] = row(spec.left ? [id, ref] : [ref, id], share);
    }
    return n.rows.length > MAX_ROWS ? l : n;
  }
  /** One step with the keyboard or the arrows. In a pair, up and down take the block out into a row of its own. */
  function step(l, id, dir, known) {
    var w = where(l, id);
    if (!w) return l;
    if (w.of === 2) {
      var mate = l.rows[w.row].b[1 - w.col];
      if (dir === 'up') return put(l, id, { before: mate }, known);
      if (dir === 'down') return put(l, id, { after: mate }, known);
      if ((dir === 'left') === (w.col === 0)) return l;
      return put(l, id, dir === 'left' ? { left: mate } : { right: mate }, known);
    }
    if (dir === 'up') return w.row ? put(l, id, { before: l.rows[w.row - 1].b[0] }, known) : l;
    if (dir === 'down') return w.row < l.rows.length - 1 ? put(l, id, { after: l.rows[w.row + 1].b[0] }, known) : l;
    return l;
  }
  /** Who could stand beside this block: the row above if it holds one block, else the row below. */
  function neighbour(l, id, known) {
    var w = where(l, id), solo = function (x) { return !!(known && known[typeOf(x)] && known[typeOf(x)].solo); };
    if (!w || w.of === 2 || solo(id)) return null;
    var up = l.rows[w.row - 1], down = l.rows[w.row + 1];
    if (up && up.b.length === 1 && !solo(up.b[0])) return { right: up.b[0] };
    if (down && down.b.length === 1 && !solo(down.b[0])) return { left: down.b[0] };
    return null;
  }
  function share(l, id, r) {
    var n = copy(l), w = where(n, id);
    if (!w || w.of < 2) return l;
    n.rows[w.row].r = SHARES.reduce(function (a, b) { return Math.abs(b - r) < Math.abs(a - r) ? b : a; });
    return n;
  }
  function set(l, id, key, value) {
    var n = copy(l), b = n.blocks[id] || (n.blocks[id] = {});
    if (value === undefined || value === null) delete b[key]; else b[key] = value;
    if (!Object.keys(b).length) delete n.blocks[id];
    return n;
  }
  function look(l, key, value) { var n = copy(l); n.look[key] = value === undefined ? LOOK[key] : value; return n; }
  /** Another theme. styles: { alpha: {}, medieval: { clock: 'tower' } }, the block looks each theme brings. A look that came
      with a ready layout makes room for the theme's own and is back when that theme goes; one you picked yourself stays. */
  function wear(l, theme, styles) {
    var n = copy(l), p = (PRESETS[presetOf(l)] || { blocks: {} }).blocks, was = styles[l.look.theme] || {}, now = styles[theme] || {};
    Object.keys(p).forEach(function (id) {
      var t = typeOf(id), own = (n.blocks[id] || {}).style, his = p[id].style;
      if (!own && was[t] && !now[t]) n.blocks[id] = Object.assign(n.blocks[id] || {}, { style: his });
      else if (own === his && now[t]) { delete n.blocks[id].style; if (!Object.keys(n.blocks[id]).length) delete n.blocks[id]; }
    });
    if (n.look.theme !== theme) { n.look.theme = theme; n.look.back = theme === 'alpha' ? (PRESETS[presetOf(l)] || { look: {} }).look.back || '' : ''; }
    return n;
  }
  /** A free name for one more block of a kind: air, then air-2, air-3… */
  function freeId(l, type) {
    var have = ids(l);
    if (have.indexOf(type) < 0) return type;
    for (var i = 2; i < 100; i++) if (have.indexOf(type + '-' + i) < 0) return type + '-' + i;
    return null;
  }

  var api = { LOOK: LOOK, PRESETS: PRESETS, SHARES: SHARES, preset: preset, presetOf: presetOf, clean: clean, where: where, ids: ids, take: take, put: put,
    step: step, neighbour: neighbour, share: share, set: set, look: look, wear: wear, freeId: freeId, typeOf: typeOf, same: same };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SidearmLayout = api;
})(typeof window !== 'undefined' ? window : this);
