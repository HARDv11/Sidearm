// 1.0, the Workshop: the start page's layout (ui/home-layout.js), without a browser.
const L = require('../ui/home-layout.js');
const K = { emblem: {}, clock: {}, search: {}, pins: {}, raven: {}, notes: {}, drawings: {}, now: {}, timers: {}, rates: {}, status: {}, keys: {}, air: { many: true, solo: true } };
let pass = 0, fail = 0;
const rows = l => l.rows.map(r => r.b.join('+') + (r.b.length === 2 && r.r !== 50 ? '@' + r.r : '')).join(' ');
function eq(got, want, what) { if (JSON.stringify(got) === JSON.stringify(want)) pass++; else { fail++; console.log('FAIL ' + what + '\n  got  ' + JSON.stringify(got) + '\n  want ' + JSON.stringify(want)); } }

const c = L.preset('classic');
eq(rows(c), 'emblem pins raven notes', 'classic: the page as it always was');
eq(L.presetOf(c), 'classic', 'presetOf classic');
for (const n of Object.keys(L.PRESETS)) { eq(L.clean(L.preset(n), K), L.preset(n), 'preset ' + n + ' is clean already'); eq(L.presetOf(L.preset(n)), n, 'presetOf ' + n); }

// moving
eq(rows(L.put(c, 'notes', { before: 'pins' }, K)), 'emblem notes pins raven', 'a row above');
eq(rows(L.put(c, 'emblem', { after: 'raven' }, K)), 'pins raven emblem notes', 'a row below');
const two = L.put(c, 'raven', { right: 'pins' }, K);
eq(rows(two), 'emblem pins+raven notes', 'beside, to the right');
eq(rows(L.put(c, 'raven', { left: 'pins' }, K)), 'emblem raven+pins notes', 'beside, to the left');
eq(L.put(two, 'notes', { left: 'pins' }, K), two, 'a full row takes no third block');
eq(rows(L.put(two, 'pins', { right: 'raven' }, K)), 'emblem raven+pins notes', 'the sides swap');
eq(rows(L.put(L.share(two, 'pins', 67), 'pins', { right: 'raven' }, K)), 'emblem raven+pins@33 notes', 'swapped sides keep their widths');
eq(L.put(L.share(two, 'pins', 67), 'pins', { left: 'raven' }, K), L.share(two, 'pins', 67), 'the same side again changes nothing');
eq(rows(L.put(two, 'pins', { before: 'raven' }, K)), 'emblem pins raven notes', 'out of the pair, above its mate');
eq(L.put(L.put(c, 'air', { end: true }, K), 'air', { left: 'notes' }, K), L.put(c, 'air', { end: true }, K), 'air always has a row of its own');
eq(L.put(c, 'pins', { left: 'nobody' }, K), c, 'an unknown neighbour changes nothing');
eq(rows(L.take(two, 'pins')), 'emblem raven notes', 'put away: the mate gets the whole row');
eq(c, L.preset('classic'), 'the layout given in is never changed');

// steps with the keyboard
eq(rows(L.step(c, 'pins', 'up', K)), 'pins emblem raven notes', 'up');
eq(rows(L.step(c, 'pins', 'down', K)), 'emblem raven pins notes', 'down');
eq(L.step(c, 'emblem', 'up', K), c, 'up at the top');
eq(L.step(c, 'notes', 'down', K), c, 'down at the bottom');
eq(rows(L.step(two, 'raven', 'left', K)), 'emblem raven+pins notes', 'left in a pair');
eq(L.step(two, 'raven', 'right', K), two, 'already on the right');
eq(rows(L.step(two, 'raven', 'down', K)), 'emblem pins raven notes', 'down out of a pair');
eq(L.neighbour(c, 'raven', K), { right: 'pins' }, 'beside the row above');
eq(L.neighbour(c, 'emblem', K), { left: 'pins' }, 'the first: beside the row below');
eq(L.neighbour(two, 'raven', K), null, 'already beside somebody');
eq(L.neighbour(L.preset('quiet'), 'air', K), null, 'air stands beside nobody');

// widths, settings, look
eq([20, 40, 45, 60, 90].map(r => L.share(two, 'pins', r).rows[1].r), [33, 33, 50, 67, 67], 'widths snap to a third, a half, two thirds');
eq(L.set(c, 'clock', 'style', 'dial').blocks, { clock: { style: 'dial' } }, 'a style');
eq(L.set(L.set(c, 'clock', 'style', 'dial'), 'clock', 'style').blocks, {}, 'back to the theme leaves nothing behind');
eq(L.look(c, 'round', 20).look.round, 20, 'corners');
eq(L.look(L.look(c, 'round', 20), 'round').look.round, -1, 'corners back to the theme');
eq(L.freeId(c, 'air'), 'air', 'the first air'); eq(L.freeId(L.preset('quiet'), 'air'), 'air-3', 'the third');

// a preset keeps what is yours
const mine = L.look(L.set(L.set(c, 'clock', 'seconds', true), 'clock', 'style', 'ring'), 'round', 4), sc = L.preset('scene', mine);
eq([sc.blocks.clock, sc.look.round, sc.look.frame], [{ seconds: true, style: 'digits' }, 4, 'glass'], 'a preset brings its styles and frame, your details and corners stay');

// themes: the looks a preset brought give way to the theme's own and come back, yours stay
const S = { alpha: {}, medieval: { clock: 'tower', pins: 'shields' } }, scn = L.preset('scene'), med = L.wear(scn, 'medieval', S);
eq([med.look.theme, med.look.back, (med.blocks.clock || {}).style], ['medieval', '', undefined], 'Medieval: its own clock and its own background');
const back = L.wear(med, 'alpha', S); eq([back.look, back.blocks.clock, back.blocks.pins], [scn.look, scn.blocks.clock, scn.blocks.pins], 'back to Alpha: as it was');
eq(L.wear(L.set(scn, 'clock', 'style', 'ring'), 'medieval', S).blocks.clock.style, 'ring', 'a style you picked yourself stays');
eq(['cross', 'dagger-blue', 'x', 5].map(i => L.clean({ rows: [], look: { icon: i, ink: i === 'cross' ? '#CF3F3F' : 'red' } }, K).look).map(k => k.icon + k.ink), ['cross#CF3F3F', 'dagger-blue', '', ''], 'the icon and its color');
eq(L.look(c, 'fx', false).look.fx, false, 'no leaves'); eq(L.clean({ rows: [], look: { fx: 'yes' } }, K).look.fx, true, 'on or off only');

// files edited by hand, other versions
eq(L.clean(null, K), c, 'nothing: classic'); eq(L.clean({ rows: 'x' }, K), c, 'nonsense: classic');
eq(rows(L.clean({ rows: [{ b: ['pins', 'pins'] }, { b: ['pins'] }, { b: ['wormhole'] }, null, { b: ['notes', 'raven', 'clock'], r: 41 }, { b: ['clock-2'] }] }, K)), 'pins notes+raven', 'doubles, unknown blocks, a third in a row');
eq(rows(L.clean({ rows: [{ b: ['air', 'notes'] }] }, K)), 'air notes', 'air out of a pair');
eq(L.clean({ rows: [], blocks: { clock: { style: 'dial', evil: { a: 1 } }, x: { y: 1 } }, look: { frame: 'neon', round: 900, head: 5, other: 1 } }, K),
  { v: 1, rows: [], blocks: { clock: { style: 'dial' } }, look: Object.assign({}, L.LOOK, { round: 28 }) }, 'settings: only plain values, only known ones, in range');
eq(L.clean({ rows: Array.from({ length: 60 }, (_, i) => ({ b: ['air' + (i ? '-' + (i + 1) : '')] })) }, K).rows.length, 24, 'at most 24 rows');

console.log((fail ? fail + ' failed, ' : '') + pass + ' start page layout checks passed');
process.exit(fail ? 1 : 0);
