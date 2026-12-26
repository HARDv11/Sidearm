// 1.0: the field manual (manual.js): which keys a line speaks of.   node tests/manual.test.js
const fs = require('fs'), path = require('path');
global.window = global; const kept = {}; global.localStorage = { getItem: k => (k in kept ? kept[k] : null) };
const load = () => { (0, eval)(fs.readFileSync(path.join(__dirname, '..', 'ui', 'manual.js'), 'utf8')); return global.SidearmManual; };
let good = 0, bad = 0; const ok = (c, what) => { if (c) good++; else { bad++; console.log('FAIL ' + what); } };
let M = load(); const is = (t, want) => { const c = M.combo(t), got = c ? c.mods.concat('>', c.keys).join(' ') : 'null'; ok(got === want, t + ': ' + got + ', not ' + want); };
is('Alt + `', 'Alt > `'); is('Ctrl + Shift + T', 'Ctrl Shift > T'); is('Alt + \u2190', 'Alt > Left'); is('Ctrl + 1 \u2026 8', 'Ctrl > 1 2 3 4 5 6 7 8'); is('Ctrl + +', 'Ctrl > ='); is('Ctrl + \u2212', 'Ctrl > -'); is('Esc', '> Esc'); is('F12', '> F12');
is('\u2191 \u2193 then Enter', '> Up Down Enter'); is('Alt + click a link', 'Alt > MouseL'); is('middle-click a link', '> MouseM'); is('Ctrl + scroll on the strip', 'Ctrl > Wheel'); is('Hold Alt over a word', 'Alt > Point'); is('Hover an image, Ctrl Ctrl', '> Ctrl'); is('Alt + drag over a page', 'Alt > MouseL');
is('Alt + ` twice', 'Alt > `'); is('Text (T)', '> T'); is('Hold right button, flick', '> MouseR'); is('timer 5m', 'null'); is('Settings \u2192 Feel', 'null'); is('example.com', 'null'); is('a your question', 'null'); is('120*3.5', 'null'); is('Pin button', 'null'); is('n \u2026', 'null'); is('A box', 'null');
ok(M.uses().length > 60, 'lines with keys: ' + M.uses().length); ok(M.groups.every(g => Array.isArray(g[1]) && g[1].length), 'every group has lines');
Object.assign(kept, { 'sidearm.hotkey': 'Ctrl+Shift+Q', 'sidearm.quickkey': '', 'sidearm.gestures': 'null', 'sidearm.bangs': '{"zz":{"name":"Zed"}}' }); M = load();
ok(M.uses().some(u => u.group === 'Draw & holster' && u.ways[0].keys[0] === 'Q' && u.ways[0].mods.length === 2), 'your own key'); ok(M.groups.find(g => g[0] === 'Quick bar')[1].length === 1, 'the quick bar off'); ok(M.groups.find(g => g[0] === 'Prefixes')[1][0][1] === 'Zed', 'your own prefixes'); ok(/off/.test(M.groups.find(g => g[0] === 'Gestures')[1][0][1]), 'gestures off');
console.log(good + ' passed, ' + bad + ' failed (manual)'); process.exit(bad ? 1 : 0);
