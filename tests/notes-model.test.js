// The notes page's reading of notes.txt: node tests/notes-model.test.js
const M = require('../ui/notes-model.js'); let good = 0, bad = 0; const ok = (c, w) => { if (c) good++; else { bad++; console.log('FAIL ' + w); } };
const bits = ['', '', ' ', 'код 4471', '# Рейд', '# ', '#без пробілу', '[25.12 21:47] купити зілля', '[x] [25.12 21:47] зроблено', '[ ] щит', '[x] спис', '#  Дві  дірки ', '\r', 'слово\r', '[25.12 21:47] '];
let seed = 7; const rnd = n => (seed = (seed * 1103515245 + 12345) & 0x7fffffff) % n; let same = 0;
for (let i = 0; i < 4000; i++) { const t = Array.from({ length: rnd(14) }, () => bits[rnd(bits.length)]).join('\n'); if (M.unfold(M.fold(t)) === t.replace(/\r\n?/g, '\n')) same++; else if (i - same < 3) console.log(JSON.stringify(t), JSON.stringify(M.unfold(M.fold(t)))); }
ok(same === 4000, 'the text comes back the same, ' + same + ' of 4000');
let f = M.fold('[25.12 21:47] один\n[25.12 21:48] два\nще про два\n\nЗбірка\n[ ] щит\n[x] спис\n\n# Купити\nНавушники\n \nдо 4000'); ok(f.length === 2 && f[0].notes.length === 3 && f[1].notes.length === 1, 'notes: an empty line or a stamp starts one');
ok(M.title(f[0].notes[1]) === 'два' && M.body(f[0].notes[1]).join() === 'ще про два' && M.line(f[0].notes[0].lines[0]).at === '25.12 21:47', 'title, body and time'); ok(M.body(f[1].notes[0]).join('|') === '|до 4000', 'an empty line inside a note');
ok(M.isList(f[0].notes[2]) && !M.isList(f[1].notes[0]), 'a list'); M.tick(f[0].notes[2], 1); ok(f[0].notes[2].lines[1] === '[x] щит', 'a tick'); M.tick(f[0].notes[2], 1); ok(f[0].notes[2].lines[1] === '[ ] щит', 'and back: still a box');
M.setBody(f[1].notes[0], 'перший\n\n# не папка\n[25.12 21:47] не нова\nкінець'); let again = M.fold(M.unfold(f)); ok(again.length === 2 && again[1].notes.length === 1 && M.body(again[1].notes[0]).length === 5, 'whatever is typed into a note stays in that note'); 
M.setTitle(f[1].notes[0], '# Хитра назва\nдва рядки'); again = M.fold(M.unfold(f)); ok(again.length === 2 && again[1].notes.length === 1, 'and so does its title'); M.setTitle(f[1].notes[0], ''); again = M.fold(M.unfold(f)); ok(again[1].notes.length === 1, 'a note without a title stays one');
f[0].notes.unshift(f[0].notes.pop()); again = M.fold(M.unfold(f)); ok(again[0].notes.length === 3 && M.title(again[0].notes[0]) === 'Збірка', 'another order keeps them apart'); f[1].name = 'Крамниця'; ok(/^# Крамниця$/m.test(M.unfold(f)), 'a new name');
M.toList(f[0].notes[2], true); ok(M.isList(f[0].notes[2]) && f[0].notes[2].lines[1] === '[ ] ще про два', 'lines into a list'); M.toList(f[0].notes[2], false); ok(!M.isList(f[0].notes[2]), 'and back');
ok(M.arrived('а\n[25.12 21:47] є', 'а\n[25.12 21:47] є\n[25.12 21:50] нове\nб').join() === '[25.12 21:50] нове', 'what came from the bar meanwhile'); ok(M.has(f[1].notes[0], 'ПЕРШИЙ кін'), 'search');
console.log(good + ' passed, ' + bad + ' failed (notes)'); process.exit(bad ? 1 : 0);
