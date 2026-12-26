// 1.0: the secret on the arrow keys. What counts as the code (ui/strike-code.js), and that the picture (ui/strike.js) and
// its sound (src/Sounds.Strike.cs) keep the same time.
const fs = require('fs'), path = require('path'), R = path.join(__dirname, '..');
const { strikeMatcher } = require('../ui/strike-code.js'), T = require('../ui/strike.js');
let fails = 0; const ok = (c, what) => { if (!c) { fails++; console.log('FAIL ' + what); } };
const K = { u: 'ArrowUp', r: 'ArrowRight', d: 'ArrowDown', l: 'ArrowLeft', x: 'x' };
const run = (s, step = 200) => { const m = strikeMatcher(); let at = 0; return [...s].map(c => m.press(K[c], at += step)).join(''); };
ok(run('urddd') === '12345', 'the code, got ' + run('urddd'));
ok(run('uurddd') === '112345', 'one ↑ too many in front');
ok(run('urdurddd') === '12312345', 'started over in the middle');
ok(run('urxddd') === '120000', 'another key breaks it');
ok(run('urdd') === '1234' && run('dddd') === '0000' && run('ddddudddd').indexOf('3') < 0, 'plain scrolling never gets far');
ok(run('urdddd') === '123450', 'a sixth press starts from nothing');
ok(run('urddd', 1000).indexOf('2') < 0, 'too slow');
const cs = fs.readFileSync(path.join(R, 'src', 'Sounds.Strike.cs'), 'utf8');
for (const [name, k] of [['StrikeFull', 'full'], ['StrikeCalm', 'calm']]) {
  const got = new RegExp(name + ' = \\{ ([^}]+) \\}').exec(cs)[1].split(',').map(Number);
  ok(got.join() === ['land', 'jet', 'drop', 'stick', 'boom', 'mend', 'end'].map(x => T[k][x]).join(), name + ' = the times in strike.js');
}
const code = fs.readFileSync(path.join(R, 'ui', 'strike-code.js'), 'utf8');
ok(!/preventDefault|stopPropagation|stopImmediate/.test(code) && !/preventDefault|stopPropagation|stopImmediate/.test(fs.readFileSync(path.join(R, 'ui', 'strike.js'), 'utf8')), 'neither file ever holds a key back');
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
