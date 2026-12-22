// 1.0: YouTube Music's looks (ui/ytm.js) over a stand-in for the site: the same elements, a clock instead of a song.
//   node tests/ui/ytm-ui-test.js en|uk      screenshots land in tests/ui/shots/
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path');
const UI = path.join(__dirname, '..', '..', 'ui'), LANG = process.argv[2] === 'uk' ? 'uk' : 'en';
const SHOTS = path.join(__dirname, 'shots');
fs.mkdirSync(SHOTS, { recursive: true });
const win = {}; new Function('window', fs.readFileSync(path.join(UI, 'lang', 'uk.js'), 'utf8'))(win);
const errors = [], res = {};
const ok = (what, c, got) => { res[what] = !!c; if (!c) errors.push(what + (got !== undefined ? ': ' + JSON.stringify(got) : '')); };

function script(look) {
  let shapes = fs.readFileSync(path.join(UI, 'shapes.js'), 'utf8'); shapes = shapes.slice(0, shapes.indexOf('/*EXPORT*/'));
  const conf = { key: 'K', lookup: false, theme: 'dark', accent: '#d4a24c', onAccent: '#17120a', gestures: {}, myGestures: [], joy: { on: false }, selColor: '', ravenTitle: 'Raven',
    dict: LANG === 'uk' ? win.SIDEARM_UK.page : null, fontBase: 'https://music.youtube.com/fonts/', ytmLook: look, motion: 'full', miniOn: false };
  return fs.readFileSync(path.join(UI, 'inject.js'), 'utf8')
    .replace('function L(s) {', 'function L(s) { if (CFG.dict && !CFG.dict[s]) (window.__missing = window.__missing || {})[s] = 1;')
    .replace('/*SIDEARM_CFG*/{}', () => JSON.stringify(conf)).replace('/*SIDEARM_SHAPES*/', () => shapes).replace('/*SIDEARM_YTM*/', () => fs.readFileSync(path.join(UI, 'ytm.js'), 'utf8'));
}
const stub = `(() => { const L = []; window.__posted = []; window.__shell = d => L.forEach(f => f({ data: d }));
  window.chrome = { webview: { postMessage: m => window.__posted.push(m.m || m), addEventListener: (t, f) => L.push(f) } };
  const at = Element.prototype.attachShadow; Element.prototype.attachShadow = function (o) { const r = at.call(this, { mode: 'open' }); if (this.localName === 'sidearm-music') window.__root = r; return r; }; })();`;

const SONGS = [['s1', 'Ранковий туман', 'Паперові Кораблі', '3:34'], ['s2', 'Дощ на Подолі', 'Паперові Кораблі', '3:58'], ['s3', 'Сім перехресть і одна дуже довга назва пісні, що не влазить', 'Ліхтарі', '4:21'], ['s4', 'Кава о третій', 'Тиха Пошта', '2:47'], ['s5', 'Плівка', 'Ліхтарі', '3:12']];
const page = `<!doctype html><html><head><meta charset="utf-8"><style>body{margin:0;background:#030303;color:#fff;font:14px sans-serif}</style></head><body>
<ytmusic-app><ytmusic-app-layout player-page-open><div id="content">YouTube Music</div>
<ytmusic-player-page><ytmusic-player id="player"><div id="movie_player"><video></video></div></ytmusic-player><ytmusic-player-queue></ytmusic-player-queue></ytmusic-player-page>
<ytmusic-player-bar repeat-mode="NONE"><button class="previous-button"></button><button class="next-button"></button><button class="shuffle"></button><button class="repeat"></button><button class="toggle-player-page-button"></button>
<ytmusic-like-button-renderer like-status="INDIFFERENT"><div class="like"><button></button></div></ytmusic-like-button-renderer></ytmusic-player-bar></ytmusic-app-layout></ytmusic-app><script>
window.ytcfg = { get: k => k === 'LOGGED_IN' ? true : k === 'INNERTUBE_CONTEXT' ? { client: { hl: 'uk', gl: 'UA' } } : null };
const SONGS = ${JSON.stringify(SONGS)}; let at = 0, vol = 70; const v = document.querySelector('video'); let t = 83, paused = false, last = performance.now();
const now = () => { const n = performance.now(); if (!paused) t += (n - last) / 1000; last = n; return t; };
Object.defineProperties(v, { currentTime: { get: now, set: x => { now(); t = x; } }, duration: { get: () => 214 }, paused: { get: () => paused }, ended: { get: () => false } });
v.play = () => { now(); paused = false; v.dispatchEvent(new Event('play')); return Promise.resolve(); }; v.pause = () => { now(); paused = true; v.dispatchEvent(new Event('pause')); };
const mp = document.getElementById('movie_player'); Object.assign(mp, { getVideoData: () => ({ video_id: SONGS[at][0], title: SONGS[at][1], author: SONGS[at][2] }), getVolume: () => vol, setVolume: x => vol = x, isMuted: () => false, unMute() {}, seekTo: x => { v.currentTime = x; } });
const q = document.querySelector('ytmusic-player-queue'), art = 'https://lh3.googleusercontent.com/cover=w544-h544-l90-rj';
function fill() { q.textContent = ''; SONGS.forEach((s, i) => { const n = document.createElement('ytmusic-player-queue-item'); if (i === at) n.setAttribute('selected', ''); const R = x => ({ runs: [{ text: x }] });
  n.data = { videoId: s[0], title: R(s[1]), shortBylineText: R(s[2]), longBylineText: R(s[2] + ' \u2022 Вогні на тому березі \u2022 2026'), lengthText: R(s[3]), thumbnail: { thumbnails: [{ url: art }] } };
  const b = document.createElement('ytmusic-play-button-renderer'); b.onclick = () => { at = i; t = 0; fill(); }; n.append(b); q.append(n); }); } fill();
const lay = document.querySelector('ytmusic-app-layout'), pb = document.querySelector('ytmusic-player-bar'), on = (s, f) => pb.querySelector(s).onclick = f;
on('.next-button', () => { at = (at + 1) % 5; t = 0; fill(); }); on('.toggle-player-page-button', () => lay.toggleAttribute('player-page-open'));
on('.repeat', () => pb.setAttribute('repeat-mode', { NONE: 'ALL', ALL: 'ONE', ONE: 'NONE' }[pb.getAttribute('repeat-mode')]));
on('.like button', () => pb.querySelector('ytmusic-like-button-renderer').setAttribute('like-status', 'LIKE'));
window.where = () => ({ at, t: now(), vol, paused });
</script></body></html>`;
const WORDS = ['Місто ще спить під водою', 'Ніч тримає ліхтарі над рікою', 'і хтось іде мостом назустріч нам', 'Не гаси, не гаси це світло', 'хай горить, поки ми йдемо додому крізь туман', '', 'Кораблі з паперу пливуть', 'Вулиця тиха', 'і ранок стоїть на порозі'];
function api(url, body) {
  if (url.includes('/next')) return { a: { browseId: 'MPLYt_x' }, b: { browseId: 'MPTR_x' } };
  if (body.browseId === 'MPLYt_x') return { x: { timedLyricsData: WORDS.map((s, i) => ({ lyricLine: s, cueRange: { startTimeMilliseconds: String(60000 + i * 11000), endTimeMilliseconds: String(70500 + i * 11000) } })) } };
  return { items: SONGS.map(s => ({ musicResponsiveListItemRenderer: { playlistItemData: { videoId: 'r' + s[0] }, flexColumns: [s[1], s[2]].map(x => ({ musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: x }] } } })) } })) };
}
const cover = `<svg xmlns="http://www.w3.org/2000/svg" width="226" height="226"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#e67840"/><stop offset="1" stop-color="#283c8c"/></linearGradient></defs><rect width="226" height="226" fill="url(#g)"/><circle cx="150" cy="60" r="32" fill="#ffd34d"/></svg>`;

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium' });
  async function open(look, w, h) {
    const p = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    p.on('pageerror', e => errors.push(look + ': ' + e.message));
    await p.route('**/*', r => {
      const u = r.request().url();
      if (u.includes('/youtubei/')) return r.fulfill({ json: api(u, r.request().postDataJSON()) });
      if (u.includes('googleusercontent')) return r.fulfill({ contentType: 'image/svg+xml', body: cover, headers: { 'access-control-allow-origin': '*' } });
      if (u.includes('/fonts/')) { const f = path.join(UI, 'fonts', path.basename(new URL(u).pathname)); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), headers: { 'access-control-allow-origin': '*' } }) : r.abort(); }
      return r.fulfill({ contentType: 'text/html', body: page });
    });
    await p.addInitScript(stub); await p.addInitScript(script(look));
    await p.goto('https://music.youtube.com/');
    await p.waitForTimeout(1500);
    return p;
  }
  const posted = (p, t) => p.evaluate(t => window.__posted.filter(m => m.t === t), t);
  const text = p => p.evaluate(() => __root.textContent.replace(/\s+/g, ' '));
  /** Anything that sticks out of the window sideways (scroll strips may). */
  const wide = p => p.evaluate(() => { const W = innerWidth, out = []; __root.querySelectorAll('button, p, b, small, span, .card').forEach(n => { const r = n.getBoundingClientRect(); if (!r.width || r.right <= W + 1 && r.left >= -1) return;
    for (let q = n.parentElement; q; q = q.parentElement) { const s = getComputedStyle(q); if (s.overflowX === 'auto' || s.overflowX === 'scroll' || s.overflowX === 'hidden' && !q.classList.contains('stage') && (q.classList.contains('two') || q.closest('.two'))) return; } out.push(n.className + ':' + n.textContent.slice(0, 30)); }); return out; });
  const missing = {};
  const see = async p => Object.assign(missing, await p.evaluate(() => window.__missing || {}));

  await Promise.all(['shell', 'scope', 'cinema', 'radio'].map(async look => {
    for (const [w, h] of [[780, 1000], [520, 820], [380, 640]]) {
      const p = await open(look, w, h);
      if (w === 780) ok(look + ' says hello', (await posted(p, 'ytm-hello')).length === 1);
      const s = await text(p);
      ok(look + ' ' + w + ' shows the song', /Ранковий туман/i.test(s), s.slice(0, 200));
      if (look !== 'radio') ok(look + ' ' + w + ' shows the line', s.includes('мостом'), s.slice(-300));
      const o = await wide(p); ok(look + ' ' + w + ' fits', o.length === 0, o.slice(0, 4));
      await p.screenshot({ path: path.join(SHOTS, `ytm-${LANG}-${look}-${w}.png`) });
      await see(p); await p.context().close();
    }
  }));

  // what the buttons do
  const p = await open('shell', 520, 820);
  await p.evaluate(() => __shell({ t: 'ytm', look: 'shell', mini: true, levels: false, motion: 'full' }));
  await p.waitForTimeout(700);
  const ly = (await posted(p, 'ytm-lyrics')).pop(), st = (await posted(p, 'ytm-state')).pop();
  ok('the mini-player gets timed lyrics', ly && ly.id === 's1' && ly.lines.length === 9 && ly.lines[0][0] === 60000, ly);
  ok('and like, repeat, the next song', st && st.id === 's1' && st.like === false && st.repeat === 'NONE' && st.next === 'Дощ на Подолі', st);
  await p.evaluate(() => { __shell({ t: 'media-cmd', a: 'like' }); __shell({ t: 'media-cmd', a: 'repeat' }); });
  await p.waitForTimeout(700);
  const st2 = (await posted(p, 'ytm-state')).pop(); ok('like and repeat from the mini-player', st2.like && st2.repeat === 'ALL', st2);
  await p.evaluate(() => { const n = [...__root.querySelectorAll('*')].filter(x => x.children.length === 0 && x.textContent === 'Не гаси, не гаси це світло')[0]; (n.closest('button') || n).click(); });
  await p.waitForTimeout(150);
  const w1 = await p.evaluate(() => where()); ok('a click on a line goes there', w1.t > 92 && w1.t < 95, w1);
  await p.evaluate(() => __shell({ t: 'media-cmd', a: 'toggle' })); await p.waitForTimeout(150); ok('paused from the shell', (await p.evaluate(() => where())).paused);
  await p.evaluate(() => __shell({ t: 'media-cmd', a: 'toggle' }));
  await p.evaluate(() => __shell({ t: 'media-cmd', a: 'volume', v: 40 })); await p.waitForTimeout(150); ok('the wheel sets the site\'s own volume', (await p.evaluate(() => where())).vol === 40 && (await posted(p, 'media')).pop().vol === 40);
  // ads: the look says so, and shows no words of another song
  await p.evaluate(() => document.getElementById('movie_player').classList.add('ad-showing')); await p.waitForTimeout(700);
  ok('an ad is told apart', await p.evaluate(() => !__root.querySelector('.adchip').hidden)); await p.evaluate(() => document.getElementById('movie_player').classList.remove('ad-showing'));
  // the menu, another look, the shell hears about it
  const lk = LANG === 'uk' ? 'Вигляд' : 'Looks';
  await p.evaluate(l => __root.querySelector('.tools [title="' + l + '"]').click(), lk); await p.waitForTimeout(100);
  await p.screenshot({ path: path.join(SHOTS, `ytm-${LANG}-menu.png`) });
  ok('five looks in the menu', await p.evaluate(() => __root.querySelectorAll('.menu button').length) === 5);
  await p.evaluate(() => __root.querySelectorAll('.menu button')[2].click()); await p.waitForTimeout(400);
  ok('the shell saves the pick', ((await posted(p, 'ytm-look'))[0] || {}).v === 'cinema'); await see(p);
  // translation
  await p.evaluate(l => [...__root.querySelectorAll('button')].filter(b => b.textContent === l)[0].click(), LANG === 'uk' ? 'ПЕРЕКЛАД' : 'TRANSLATE'); await p.waitForTimeout(200);
  const trq = (await posted(p, 'ytm-tr'))[0]; ok('asks for a translation', trq && trq.texts.length === 9, trq);
  if (trq) { await p.evaluate(m => __shell({ t: 'ytm-tr', id: m.id, texts: m.texts.map(x => 'EN ' + x) }), trq); await p.waitForTimeout(300); ok('shows it', (await text(p)).includes('EN '), (await text(p)).slice(0, 300)); await p.screenshot({ path: path.join(SHOTS, `ytm-${LANG}-translated.png`) }); }
  // the next song, then the other pages with the dock
  await p.evaluate(() => __shell({ t: 'media-cmd', a: 'next' })); await p.waitForTimeout(1200);
  ok('the next song', (await text(p)).includes('Дощ на Подолі')); const l2 = (await posted(p, 'ytm-lyrics')).pop(); ok('its lyrics to the mini-player', l2 && l2.id === 's2', l2);
  await p.evaluate(() => document.querySelector('ytmusic-app-layout').removeAttribute('player-page-open')); await p.waitForTimeout(700);
  ok('the dock on the other pages', await p.evaluate(() => { const d = __root.querySelector('.dock'); return !d.hidden && d.getBoundingClientRect().bottom <= innerHeight + 1; }));
  { const o = await wide(p); ok('the dock fits', o.length === 0, o); }
  await p.screenshot({ path: path.join(SHOTS, `ytm-${LANG}-dock.png`) }); await see(p);
  // plain
  await p.evaluate(() => __shell({ t: 'ytm', look: 'off', mini: false, levels: false, motion: 'full' })); await p.waitForTimeout(300);
  ok('plain leaves the site alone', await p.evaluate(() => !document.documentElement.classList.contains('sidearm-music') && __root.querySelector('.dock').hidden && __root.querySelector('.stage').hidden));
  // the shell look's other tabs, and the radio's channels
  const q = await open('shell', 520, 820);
  const tabs = await q.evaluate(() => __root.querySelectorAll('.tab').length); ok('lyrics, up next, related', tabs === 3, tabs);
  await q.evaluate(() => __root.querySelectorAll('.tab')[1].click()); await q.waitForTimeout(300); ok('up next lists the queue', (await text(q)).includes('Кава о третій')); await q.screenshot({ path: path.join(SHOTS, `ytm-${LANG}-upnext.png`) });
  await q.evaluate(() => __root.querySelectorAll('.tab')[2].click()); await q.waitForTimeout(500); await q.screenshot({ path: path.join(SHOTS, `ytm-${LANG}-related.png`) }); await see(q);
  if (LANG === 'uk') ok('every word is translated', Object.keys(missing).length === 0, Object.keys(missing));
  await browser.close();
  console.log(JSON.stringify({ lang: LANG, checks: Object.keys(res).length, errors }));
  process.exit(errors.length ? 1 : 0);
})();
