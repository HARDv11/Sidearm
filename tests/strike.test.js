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
// the blast is the loudest thing in the track, and it comes when the picture has it
for (const k of ['full', 'calm']) {
  const w = fs.readFileSync(path.join(R, 'ui', 'sounds', 'strike-' + k + '.wav')), at = w.indexOf('data') + 8, rate = w.readUInt32LE(24), step = rate / 100, lev = [];
  for (let i = at; i + step * 2 <= w.length; i += step * 2) { let m = 0; for (let j = 0; j < step; j++) m = Math.max(m, Math.abs(w.readInt16LE(i + j * 2))); lev.push(m); }
  const top = Math.max(...lev), on = lev.findIndex((v, i) => i > (T[k].boom - .4) * 100 && v > top * .4) / 100;
  ok(Math.abs(on - T[k].boom) < .06, k + ': the blast is heard at ' + on + ', seen at ' + T[k].boom);
  ok(Math.abs(lev.length / 100 - T[k].end) < .3, k + ': the track is as long as the picture, ' + lev.length / 100);
}
const code = fs.readFileSync(path.join(R, 'ui', 'strike-code.js'), 'utf8');
ok(!/preventDefault|stopPropagation|stopImmediate/.test(code) && !/preventDefault|stopPropagation|stopImmediate/.test(fs.readFileSync(path.join(R, 'ui', 'strike.js'), 'utf8')), 'neither file ever holds a key back');
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
