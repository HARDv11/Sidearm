// 1.0: "Pages take the color": look.js keeps the themes' own colors as numbers, so they have to be the ones in the stylesheets,
// and a repainted color has to be as light as it was. Node, no browser.
const fs = require('fs'), path = require('path'), ui = f => fs.readFileSync(path.join(__dirname, '../ui', f), 'utf8');
let good = 0, bad = 0; const ok = (c, what) => { if (c) good++; else { bad++; console.log('FAIL ' + what); } };
const root = { dataset: {}, classList: { toggle() {} }, style: { setProperty() {}, removeProperty() {} } }, kept = {};
global.window = { addEventListener() {} }; global.document = { documentElement: root, getElementById: () => ({}), head: { appendChild() {} } };
global.localStorage = { getItem: k => kept[k] || null, setItem(k, v) { kept[k] = v; } };
const src = ui('look.js'); new Function(src)();
const PLAIN = new Function('return ' + /var PLAIN = (\{[\s\S]*?\n  \});/.exec(src)[1])(), NAMES = ['--page', '--chrome', '--panel', '--raise', '--line', '--line-2', '--text', '--dim', '--faint', '--accent'];
const css = (file, from) => { const s = ui(file), b = s.slice(s.indexOf(from)); return NAMES.map(n => new RegExp(n + ':\\s*(#[0-9a-f]{6})').exec(b)[1]); };
ok(css('sidearm.css', ':root, .skin-alpha {').join() === PLAIN.dark.join(), 'night'); ok(css('sidearm.css', ':root[data-theme="light"]:not([data-skin])').join() === PLAIN.light.join(), 'day');
for (const t of ['medieval', 'military']) ok(css('themes/' + t + '.css', ':root[data-skin="' + t + '"][data-theme], .skin-').join() === PLAIN[t].join(), t);
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.substr(i, 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; }, ratio = (a, b) => (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
for (const t of Object.keys(PLAIN)) for (const accent of ['#d94a3d', '#0057b7', '#ffd700', '#808080', '']) {
  if (PLAIN[t] && !/dark|light/.test(t)) root.dataset.skin = t; else delete root.dataset.skin;
  const v = window.SidearmLook.compute({ accent, tone: 100 }, t === 'light' || t === 'medieval' ? 'light' : 'dark');
  NAMES.slice(0, 9).forEach((n, i) => ok(ratio(lum(v[n]), lum(PLAIN[t][i])) < 1.04, t + ' ' + accent + ' ' + n + ' as light as it was: ' + PLAIN[t][i] + ' ' + v[n]));
}
delete root.dataset.skin; ok(!Object.keys(window.SidearmLook.compute({}, 'dark')).length, 'nothing chosen, nothing changed');
console.log(good + ' passed, ' + bad + ' failed (the color of the program)' + (process.argv[2] ? ' ' + JSON.stringify(window.SidearmLook.compute({ accent: '#0057b7', tone: 60 }, 'dark')) : '')); process.exit(bad ? 1 : 0);
