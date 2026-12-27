// 1.0: what a friend's Sidearm may send with a song, a ping and the players' talk, cut down to what is safe (raven-core.js).   node tests/together.test.js
const R = require('../ui/raven-core.js'); let good = 0, bad = 0; const ok = (c, what) => { if (c) good++; else { bad++; console.log('FAIL ' + what); } };
const sid = 's'.repeat(22), vid = 'dQw4w9WgXcQ';
let s = R.cleanSong({ sid, vid, title: 'x'.repeat(900), artist: 5, dur: 1e12, art: 'https://evil.example/a.gif', url: 'https://evil.example/' });
ok(s && s.site === 'ytm' && s.title.length === 200 && s.artist === '' && s.dur === 86400, 'a song is cut to size'); ok(!('art' in s) && !('url' in s), 'no address of theirs comes along');
ok(R.songUrl('yt', vid) === 'https://www.youtube.com/watch?v=' + vid && R.songUrl('x', vid) === 'https://music.youtube.com/watch?v=' + vid, 'the address is made here');
for (const v of [null, {}, 'song', { vid }, { sid }, { sid, vid: 'abc' }, { sid, vid: vid + '&x=1' }, { sid: 'short', vid }, { sid, vid: [vid] }]) ok(R.cleanSong(v) === null, 'not a song: ' + JSON.stringify(v));
ok(JSON.stringify(R.cleanPing({ x: .5, y: 0, z: 1 })) === '{"x":0.5,"y":0}', 'a spot'); for (const v of [null, {}, { x: 1.2, y: 0 }, { x: '0.5', y: 0.5 }, { x: NaN, y: 0 }, { x: -1, y: 0 }]) ok(R.cleanPing(v) === null, 'not a spot: ' + JSON.stringify(v));
let t = R.cleanTalk({ op: 'state', sid, vid, pos: 12.5, playing: true, t0: 1, t1: 2, t2: 3, n: 4, rate: 1.5, run: 'x' }); ok(t && t.pos === 12.5 && t.playing === true && t.rate === 1.5 && t.t2 === 3 && !('run' in t), 'a state');
ok(R.cleanTalk({ op: 'join', sid, t0: 5 }).t0 === 5, 'a join'); ok(R.cleanTalk({ op: 'state', sid }) === null, 'a state needs its song'); ok(R.cleanTalk({ op: 'state', sid, vid, playing: 'yes', pos: -5 }).playing === false, 'only true is playing');
for (const v of [null, { op: 'eval', sid }, { op: 'join' }, { op: 'join', sid: '<b>' }]) ok(R.cleanTalk(v) === null, 'not talk: ' + JSON.stringify(v));
console.log(good + ' passed, ' + bad + ' failed (listening together)'); process.exit(bad ? 1 : 0);
