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

function script(look0, more) {
  const look = look0.split('/')[0], form = look0.split('/')[1]; // shell/shelf = the shell look's form
  let shapes = fs.readFileSync(path.join(UI, 'shapes.js'), 'utf8'); shapes = shapes.slice(0, shapes.indexOf('/*EXPORT*/'));
  const conf = { key: 'K', lookup: false, theme: 'dark', accent: '#d4a24c', onAccent: '#17120a', gestures: {}, myGestures: [], joy: { on: false }, selColor: '', ravenTitle: 'Raven',
    dict: LANG === 'uk' ? win.SIDEARM_UK.page : null, fontBase: 'https://music.youtube.com/fonts/', ytmLook: look, ytmShell: Object.assign({ form: form || 'cover', hide: false }, look === 'shell' ? {} : { [look]: form ? { form } : {} }), motion: 'full', miniOn: false };
  Object.assign(conf, more);
  return fs.readFileSync(path.join(UI, 'inject.js'), 'utf8')
    .replace('function L(s) {', 'function L(s) { if (CFG.dict && !CFG.dict[s]) (window.__missing = window.__missing || {})[s] = 1;')
    .replace('/*SIDEARM_CFG*/{}', () => JSON.stringify(conf)).replace('/*SIDEARM_SHAPES*/', () => shapes).replace('/*SIDEARM_TRAIL*/', () => fs.readFileSync(path.join(UI, 'gesture-trail.js'), 'utf8').split('/*EXPORT*/')[0]).replace('/*SIDEARM_YTM*/', () => fs.readFileSync(path.join(UI, 'ytm.js'), 'utf8').replace('/*SIDEARM_YTM_ROOMS*/', () => fs.readFileSync(path.join(UI, 'ytm-rooms.js'), 'utf8')).replace('/*SIDEARM_YTM_SHELL*/', () => fs.readFileSync(path.join(UI, 'ytm-shell.js'), 'utf8')));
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
const SONGS = ${JSON.stringify(SONGS)}, ALL = SONGS.slice(); let at = 0, vol = 70; const v = document.querySelector('video'); let t = 83, paused = false, last = performance.now();
const now = () => { const n = performance.now(); if (!paused) t += (n - last) / 1000; last = n; return t; };
Object.defineProperties(v, { currentTime: { configurable: true, get: now, set: x => { now(); t = x; } }, duration: { get: () => 214 }, paused: { get: () => paused }, ended: { get: () => false } });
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
q.getState = () => ({ queue: { items: SONGS.map(s => ({ playlistPanelVideoRenderer: { videoId: s[0] } })), automixItems: [], selectedItemIndex: at, nextQueueItemId: 9 } });
q.dispatch = a => { (window.__disp = window.__disp || []).push(a.type); if (a.type === 'MOVE_ITEM') { const cur = SONGS[at][0], x = SONGS.splice(a.payload.fromIndex, 1)[0]; SONGS.splice(a.payload.toIndex, 0, x); at = SONGS.findIndex(s => s[0] === cur); } if (a.type === 'ADD_ITEMS') SONGS.splice(a.payload.index, 0, ...a.payload.items.map(x => ALL.find(s => s[0] === x.playlistPanelVideoRenderer.videoId))); if (a.type === 'REMOVE_ITEM') { SONGS.splice(a.payload, 1); if (a.payload < at) at--; } fill(); };
window.order = () => SONGS.map(s => s[0]).join(); window.lag = ms => { mp.seekTo = x => setTimeout(() => { v.currentTime = x; }, ms); };
window.where = () => ({ at, t: now(), vol, paused });
</script></body></html>`;
const WORDS = ['Місто ще спить під водою', 'Ніч тримає ліхтарі над рікою', 'і хтось іде мостом назустріч нам', 'Не гаси, не гаси це світло', 'хай горить, поки ми йдемо додому крізь туман', '', 'Кораблі з паперу пливуть', 'Вулиця тиха', 'і ранок стоїть на порозі'];
function api(url, body) {
  if (url.includes('/player')) return { videoDetails: { videoId: 's1' }, adPlacements: [1], adSlots: [2], playerAds: [3], playerResponse: { adPlacements: [1], streamingData: 1 } };
  if (url.includes('get_search_suggestions')) return { c: ['mori calliope', 'mori calliope lofi', 'mori calliope end of a life'].map(x => ({ searchSuggestionRenderer: { suggestion: { runs: [{ text: x }] } } })) };
  if (url.includes('/next')) return { a: { browseId: body.videoId === 's2' ? 'MPLYt_v' : 'MPLYt_x' }, b: { browseId: 'MPTR_x' } };
  if (body.browseId === 'MPLYt_v') return { x: { timedLyricsData: WORDS.map(s => ({ lyricLine: s })) } }; // a video's: no times
  if (body.browseId === 'MPLYt_x') return { x: { timedLyricsData: WORDS.map((s, i) => ({ lyricLine: s, cueRange: { startTimeMilliseconds: String(60000 + i * 11000), endTimeMilliseconds: String(70500 + i * 11000) } })) } };
  return { items: SONGS.map(s => ({ musicResponsiveListItemRenderer: { playlistItemData: { videoId: 'r' + s[0] }, flexColumns: [s[1], s[2]].map(x => ({ musicResponsiveListItemFlexColumnRenderer: { text: { runs: [{ text: x }] } } })) } })) };
}
const cover = `<svg xmlns="http://www.w3.org/2000/svg" width="226" height="226"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#e67840"/><stop offset="1" stop-color="#283c8c"/></linearGradient></defs><rect width="226" height="226" fill="url(#g)"/><circle cx="150" cy="60" r="32" fill="#ffd34d"/></svg>`;

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium' });
  async function open(look, w, h, ad, more) {
    const p = await (await browser.newContext({ viewport: { width: w, height: h } })).newPage();
    p.on('pageerror', e => errors.push(look + ': ' + e.message));
    await p.route('**/*', r => {
      const u = r.request().url();
      if (u.includes('/youtubei/')) return r.fulfill({ json: api(u, r.request().postDataJSON()) });
      if (u.includes('googleusercontent')) return r.fulfill({ contentType: 'image/svg+xml', body: cover, headers: { 'access-control-allow-origin': '*' } });
      if (u.includes('/fonts/')) { const f = path.join(UI, 'fonts', path.basename(new URL(u).pathname)); return fs.existsSync(f) ? r.fulfill({ body: fs.readFileSync(f), headers: { 'access-control-allow-origin': '*' } }) : r.abort(); }
      return r.fulfill({ contentType: 'text/html', body: ad ? page.replace('id="movie_player"', 'id="movie_player" class="ad-showing"') : page });
    });
    await p.addInitScript(stub); await p.addInitScript(script(look, more));
    await p.goto('https://music.youtube.com/');
    await p.waitForTimeout(1500); await p.waitForFunction(() => !/Looking for the words|Шукаю слова/.test(__root.textContent), null, { timeout: 9000 }).catch(() => 0);
    return p;
  }
  const posted = (p, t) => p.evaluate(t => window.__posted.filter(m => m.t === t), t);
  const text = p => p.evaluate(() => __root.textContent.replace(/\s+/g, ' '));
  /** Anything that sticks out of the window sideways (scroll strips may). */
  const wide = p => p.evaluate(() => { const W = innerWidth, out = []; __root.querySelectorAll('button, p, b, small, span, .card').forEach(n => { const r = n.getBoundingClientRect(); if (!r.width || r.right <= W + 1 && r.left >= -1) return;
    for (let q = n.parentElement; q; q = q.parentElement) { const s = getComputedStyle(q); if (s.overflowX === 'auto' || s.overflowX === 'scroll' || s.overflowX === 'hidden' && !q.classList.contains('stage') && (q.classList.contains('two') || q.closest('.two'))) return; } out.push(n.className + ':' + n.textContent.slice(0, 30)); }); return out; });
  const missing = {};
  const see = async p => Object.assign(missing, await p.evaluate(() => window.__missing || {}));

  const each = async (all, n, f) => { const left = all.slice(); await Promise.all([...Array(n)].map(async () => { while (left.length) await f(left.shift()); })); }; // a few at a time: too many pages at once starve each other
  await each(['shell', 'shell/words', 'shell/shelf', 'shell/poster', 'shell/gate', 'scope', 'scope/tir', 'scope/radar', 'cinema', 'cinema/plan', 'cinema/drive', 'radio', 'radio/boom', 'radio/card'], 3, async look => {
    for (const [w, h] of [[780, 1000], [520, 820], [380, 640], [1280, 760], [900, 560]]) {
      const p = await open(look, w, h);
      if (w === 780) ok(look + ' says hello', (await posted(p, 'ytm-hello')).length === 1);
      const s = await text(p);
      ok(look + ' ' + w + ' shows the song', /Ранковий\s*туман/i.test(s), s.slice(0, 200));
      ok(look + ' ' + w + ' shows the line', s.includes('мостом'), s.slice(-300));
      const o = await wide(p); ok(look + ' ' + w + ' fits', o.length === 0, o.slice(0, 4));
      await p.screenshot({ path: path.join(SHOTS, `ytm-${LANG}-${look.replace('/', '-')}-${w}.png`) });
      await see(p); await p.context().close();
    }
  });

  // what the buttons do
  const p = await open('shell', 900, 700);
  await p.evaluate(() => __shell({ t: 'ytm', look: 'shell', mini: true, levels: false, motion: 'full' }));
  await p.waitForTimeout(700);
  const ly = (await posted(p, 'ytm-lyrics')).pop(), st = (await posted(p, 'ytm-state')).pop();
  ok('the mini-player gets timed lyrics', ly && ly.id === 's1' && ly.lines.length === 9 && ly.lines[0][0] === 60000, ly);
  ok('and like, repeat, the next song', st && st.id === 's1' && st.like === false && st.repeat === 'NONE' && st.next === 'Дощ на Подолі', st);
  await p.evaluate(() => { __shell({ t: 'media-cmd', a: 'like' }); __shell({ t: 'media-cmd', a: 'repeat' }); });
  await p.waitForTimeout(700);
  const st2 = (await posted(p, 'ytm-state')).pop(); ok('like and repeat from the mini-player', st2.like && st2.repeat === 'ALL', st2);
  ok('no queue until it is asked for', (await posted(p, 'ytm-queue')).length === 0);
  await p.evaluate(() => __shell({ t: 'ytm', queue: true })); await p.waitForTimeout(700);
  const q1 = (await posted(p, 'ytm-queue')).pop(); ok('the queue for the pill, with covers', q1 && q1.items.length === SONGS.length && q1.items[0][0] === 'Ранковий туман' && q1.items[0][3] === true && /^https:/.test(q1.items[1][2]), q1);
  await p.evaluate(() => { const n = [...__root.querySelectorAll('.lw .run button')].filter(x => x.textContent === 'Не гаси, не гаси це світло')[0]; n.click(); });
  await p.waitForTimeout(150);
  const w1 = await p.evaluate(() => where()); ok('a click on a line goes there', w1.t > 92 && w1.t < 95, w1);
  await p.evaluate(() => __shell({ t: 'media-cmd', a: 'toggle' })); await p.waitForTimeout(150); ok('paused from the shell', (await p.evaluate(() => where())).paused);
  await p.evaluate(() => __shell({ t: 'media-cmd', a: 'toggle' }));
  await p.evaluate(() => __shell({ t: 'media-cmd', a: 'volume', v: 40 })); await p.waitForTimeout(150); ok('the wheel sets the site\'s own volume', (await p.evaluate(() => where())).vol === 40 && (await posted(p, 'media')).pop().vol === 40);
  // ads: the look says so, and shows no words of another song
  await p.evaluate(() => document.getElementById('movie_player').classList.add('ad-showing')); await p.waitForTimeout(700);
  ok('an ad is told apart', await p.evaluate(() => !__root.querySelector('.adchip').hidden)); await p.evaluate(() => document.getElementById('movie_player').classList.remove('ad-showing'));
  // told to play, but the time stands still (a stream gone after a long pause): said as waiting, and unsaid once it moves
  await p.evaluate(() => { const v = document.querySelector('video'), d = Object.getOwnPropertyDescriptor(v, 'currentTime'); window.__ct = d; const at = v.currentTime; Object.defineProperty(v, 'currentTime', { configurable: true, get: () => at, set() {} }); v.dispatchEvent(new Event('waiting')); });
  await p.waitForTimeout(1300); const stuck = (await posted(p, 'media')).pop(); ok('silence is told as waiting', stuck.playing && stuck.wait === true, stuck);
  await p.evaluate(() => Object.defineProperty(document.querySelector('video'), 'currentTime', { configurable: true, get: __ct.get, set: __ct.set }));
  await p.waitForTimeout(3600); const going = (await posted(p, 'media')).pop(); ok('and back once it moves', going.playing && !going.wait, going);
  // opened with an ad before anything has played: the queue's song shows, not an empty shell with the ad's clock
  const p0 = await open('shell', 520, 820, 'ad'); const t0 = await p0.evaluate(() => __root.querySelector('.sh').textContent); await p0.screenshot({ path: path.join(SHOTS, 'ytm-ad-first.png') });
  ok('an ad first: the song is there already', /Ранковий туман/.test(t0) && t0.includes('0:00') && t0.includes('-3:34'), t0.slice(0, 200)); await p0.context().close();
  // ads: taken out of the player's answer; one that comes anyway is muted and wound to its end, both with the look on the song to come
  { const a = await open('shell', 520, 820, '', { ytAds: true });
    const r = await a.evaluate(async () => { const x = await fetch('/youtubei/v1/player?prettyPrint=false', { method: 'POST', body: '{}' }), o = await x.json(), n = await (await fetch('/youtubei/v1/next', { method: 'POST', body: '{}' })).json(); return { keys: Object.keys(o).join() + '/' + Object.keys(o.playerResponse), url: x.url, st: x.status, next: !!n.b }; });
    ok('no ads in the answer, the rest as it was', r.keys === 'videoDetails,playerResponse/streamingData' && /\/player\?/.test(r.url) && r.st === 200 && r.next, r); ok('and the log hears of it', (await posted(a, 'yt-ad')).some(m => m.taken));
    const m = await a.evaluate(async () => { const mp = document.getElementById('movie_player'), v = document.querySelector('video'), wait = ms => new Promise(f => setTimeout(f, ms)); mp.classList.add('html5-video-player'); await wait(500);
      Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); // Sidearm is away
      mp.classList.add('ad-showing'); mp.getVideoData = () => ({ video_id: 'ad', title: 'Buy socks', author: 'x' }); await wait(30); const at = { muted: v.muted, end: v.duration - v.currentTime };
      delete document.hidden; document.querySelector('ytmusic-player-bar .next-button').click(); await wait(700); at.song = __root.textContent.includes('Дощ на Подолі'); at.ad = __root.textContent.includes('Buy socks');
      mp.getVideoData = () => ({ video_id: 's2', title: 'x', author: 'y' }); mp.classList.remove('ad-showing'); await wait(30); at.back = !v.muted; return at; });
    ok('an ad is muted and skipped at once, also while Sidearm is away', m.muted && m.end < 1 && m.back, m); ok('the song to come shows during its ad', m.song && !m.ad, m); ok('how long it took is told', (await posted(a, 'yt-ad')).some(x => x.ms > 0)); await a.context().close(); }
  // the shelf: songs YouTube Music adds meanwhile don't rebuild the covers that stay
  { const a = await open('shell/shelf', 900, 700);
    const r = await a.evaluate(async () => { const all = () => [...__root.querySelectorAll('.cv')], was = all(); was.forEach(c => { c.mark = c.id; }); SONGS.unshift(['new0', 'Нова', 'Гурт', '3:00']); SONGS.push(['new1', 'Ще одна', 'Гурт', '3:00']); at++; fill(); await new Promise(f => setTimeout(f, 700));
      const now = all(), front = now.slice().sort((x, y) => y.style.zIndex - x.style.zIndex)[0]; return { was: was.length, kept: was.filter(c => c.isConnected && c.mark === c.id).length, now: now.length, front: front.id, twice: now.length - new Set(now.map(c => c.id)).size }; });
    ok('the shelf keeps its covers when songs are added', r.was > 2 && r.kept === r.was && r.now > r.was && r.front === 's1' && !r.twice, r); await a.context().close(); }
  // the menu, another look, the shell hears about it
  const lk = LANG === 'uk' ? 'Вигляд' : 'Looks';
  await p.evaluate(l => __root.querySelector('.tools [title="' + l + '"]').click(), lk); await p.waitForTimeout(100);
  await p.screenshot({ path: path.join(SHOTS, `ytm-${LANG}-menu.png`) });
  ok('five looks in the menu', await p.evaluate(() => __root.querySelectorAll('.menu>button').length + '/' + __root.querySelectorAll('.menu .forms button').length) === '6/6');
  await p.evaluate(() => __root.querySelectorAll('.menu>button')[2].click()); await p.waitForTimeout(400);
  ok('the shell saves the pick', ((await posted(p, 'ytm-look'))[0] || {}).v === 'cinema'); await see(p);
  // translation: beside the lyrics, which the cinema keeps in a drawer
  await p.evaluate(l => __root.querySelector('[title="' + l + '"]').click(), LANG === 'uk' ? 'Слова й черга' : 'Lyrics and queue'); await p.waitForTimeout(300);
  await p.evaluate(l => [...__root.querySelectorAll('.drawer .chip')].filter(b => b.textContent === l)[0].click(), LANG === 'uk' ? 'Перекласти' : 'Translate'); await p.waitForTimeout(200);
  const trq = (await posted(p, 'ytm-tr'))[0]; ok('asks for a translation', trq && trq.texts.length === 9, trq);
  if (trq) { await p.evaluate(m => __shell({ t: 'ytm-tr', id: m.id, texts: m.texts.map(x => 'EN ' + x) }), trq); await p.evaluate(() => __root.querySelectorAll('.drawer .tab')[0].click()); await p.waitForTimeout(900); ok('shows it', await p.evaluate(() => __root.querySelectorAll('.drawer [data-tr^="EN "], .drawer .ly small').length > 5 && /^EN /.test((__root.querySelector('.z-su') || { dataset: {} }).dataset.tr))); await p.screenshot({ path: path.join(SHOTS, `ytm-${LANG}-translated.png`) }); }
  { const t = await open('shell', 900, 700), T = LANG === 'uk' ? 'Перекласти' : 'Translate'; await t.evaluate(l => [...__root.querySelectorAll('.chip')].filter(b => b.textContent === l)[0].click(), T); await t.waitForTimeout(200);
    const one = (await posted(t, 'ytm-tr'))[0]; await t.evaluate(m => __shell({ t: 'ytm-tr', id: m.id, texts: null }), one); await t.waitForTimeout(100); ok('a refusal is said', await t.evaluate(() => { const n = __root.querySelector('.note'); return !!n && !n.hidden; })); await see(t);
    await t.waitForTimeout(5300); ok('and asked again', (await posted(t, 'ytm-tr')).length === 2);
    await t.evaluate(() => __shell({ t: 'media-cmd', a: 'next' })); await t.waitForTimeout(1500); const n = (await posted(t, 'ytm-tr')).pop(); ok('the next song is translated by itself', (await posted(t, 'ytm-tr')).length === 3 && n.id === 3, n); // while the last answer never came
    await t.context().close(); }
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
  ok('and offers the way back', await p.evaluate(() => !__root.querySelector('.backb').hidden)); await see(p);
  // the shell look's other tabs, and the radio's channels
  const q = await open('shell', 900, 700);
  const tabs = await q.evaluate(() => __root.querySelectorAll('.beside .tab').length); ok('lyrics, up next, related', tabs === 3, tabs);
  await q.evaluate(() => __root.querySelectorAll('.tab')[1].click()); await q.waitForTimeout(300); ok('up next lists the queue', (await text(q)).includes('Кава о третій')); await q.screenshot({ path: path.join(SHOTS, `ytm-${LANG}-upnext.png`) });
  // sorting: the fourth song dragged up under the first, then dropped songs
  const grip = async i => q.evaluate(i => { const r = __root.querySelectorAll('.grip')[i].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, i);
    { const a = await grip(3), b = await grip(1); await q.mouse.move(...a); await q.mouse.down(); await q.mouse.move(a[0], (a[1] + b[1]) / 2, { steps: 4 }); await q.screenshot({ path: path.join(SHOTS, `ytm-${LANG}-sorting.png`) }); await q.mouse.move(...b, { steps: 4 }); await q.mouse.up(); await q.waitForTimeout(300); }
  ok('the queue can be sorted', (await q.evaluate(() => order())) === 's1,s4,s2,s3,s5', await q.evaluate(() => order()));
  await q.evaluate(() => __root.querySelectorAll('.drop')[0].click()); await q.waitForTimeout(300); ok('and a song taken out', (await q.evaluate(() => order())) === 's1,s2,s3,s5');
  // seeking: shows at once although the site takes two seconds, and follows the drag
  await q.evaluate(() => lag(2000));
  const bar = await q.evaluate(() => { const r = __root.querySelector('.seek .sl').getBoundingClientRect(); return [r.x, r.y + r.height / 2, r.width]; });
  const clock = () => q.evaluate(() => __root.querySelector('.seek .tm').textContent);
  await q.mouse.move(bar[0] + bar[2] * 0.2, bar[1]); await q.mouse.down(); await q.mouse.move(bar[0] + bar[2] * 0.5, bar[1], { steps: 5 }); ok('the clock follows the drag', (await clock()) === '1:47', await clock());
  await q.mouse.up(); await q.waitForTimeout(500); ok('a seek shows at once', /^1:4[78]$/.test(await clock()), await clock()); await q.waitForTimeout(2200); ok('and stays there', /^1:(4[6-9]|5\d)$/.test(await clock()) && (await q.evaluate(() => where())).t > 105, await clock());
  // volume in plain sight, search with suggestions
  ok('a volume line', await q.evaluate(() => __root.querySelector('.volume .n').textContent) === '70');
  await q.evaluate(() => { __root.querySelector('.hdr .b').click(); const i = __root.querySelector('.find input'); i.focus(); i.value = 'mori'; i.dispatchEvent(new Event('input')); }); await q.waitForTimeout(500);
  ok('search suggests', await q.evaluate(() => __root.querySelectorAll('.hints button').length) === 3); await q.screenshot({ path: path.join(SHOTS, `ytm-${LANG}-search.png`) });
  await q.evaluate(() => __root.querySelector('.find input').blur()); await q.waitForTimeout(250);
  await q.evaluate(NEXT => { __root.querySelectorAll('.tab')[0].click(); __root.querySelector('[title="' + NEXT + '"]').click(); }, LANG === 'uk' ? 'Наступна' : 'Next'); await q.waitForTimeout(900);
  ok('words without times are plain words', await q.evaluate(() => !__root.querySelector('.ly.timed') && !__root.querySelector('.ly .now') && __root.querySelectorAll('.ly p').length > 3));
  await q.evaluate(() => __root.querySelectorAll('.tab')[2].click()); await q.waitForTimeout(500); await q.screenshot({ path: path.join(SHOTS, `ytm-${LANG}-related.png`) }); await see(q);
  // the rooms: the queue follows what is moved in them, a ring and a reel wind, the menu changes the form
  const room = async (look, w, h) => {
    const c = await open(look, w || 1280, h || 760);
    c.mid = (s, i) => c.evaluate(([s, i]) => { const r = [...__root.querySelectorAll(s)].filter(x => getComputedStyle(x).pointerEvents !== 'none')[i || 0].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2, r.width]; }, [s, i]);
    c.pull = async (a, b, n) => { await c.mouse.move(a[0], a[1]); await c.mouse.down(); await c.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 5 }); await c.mouse.move(b[0], b[1], { steps: 6 }); if (n) await c.shot(n); await c.mouse.up(); await c.waitForTimeout(500); };
    c.shot = n => c.screenshot({ path: path.join(SHOTS, `ytm-${LANG}-room-${n}.png`) }); c.order = () => c.evaluate(() => order()); c.t = async () => (await c.evaluate(() => where())).t; c.at = () => c.evaluate(() => order().split(',')[where().at]);
    c.has = l => c.evaluate(l => [...__root.querySelectorAll('button')].some(b => b.textContent === l), l);
    c.end = async () => { await see(c); await c.context().close(); };
    return c;
  };
  const songOf = (c, sel, id) => c.evaluate(([sel, name]) => [...__root.querySelectorAll(sel)].filter(x => getComputedStyle(x).pointerEvents !== 'none').findIndex(x => x.title.includes(name)), [sel, SONGS.find(s => s[0] === id)[1]]);
  await Promise.all([
    (async () => {
      const c = await room('cinema'); ok('the coming songs sit in the hall', await c.evaluate(() => __root.querySelectorAll('.z-rc').length) === 4);
      // the third song to an empty seat of the first row: before the next one
      const x = await songOf(c, '.z-rc', 's4'), seat0 = await c.mid('.z-st', 0);
      await c.pull(await c.mid('.z-rc', x), seat0, 'cinema-drag'); ok('another seat changes the queue', (await c.order()) === 's1,s4,s2,s3,s5', await c.order());
      await c.mouse.click(...(await c.mid('.z-rc', await songOf(c, '.z-rc', 's3'))).slice(0, 2)); await c.waitForTimeout(200); await c.shot('cinema-ticket'); ok('a click shows a ticket', await c.evaluate(() => __root.querySelectorAll('.z-tk button').length) === 3);
      await c.evaluate(() => __root.querySelectorAll('.z-tk button')[2].click()); await c.waitForTimeout(400); ok('out of the hall is out of the queue', (await c.order()) === 's1,s4,s2,s5', await c.order()); await c.shot('cinema-undo');
      await c.evaluate(() => __root.querySelector('.z-undo').click()); await c.waitForTimeout(500); ok('and back again', (await c.order()).includes('s3'), await c.order());
      await c.mouse.click(...(await c.mid('.z-st', 0)).slice(0, 2)); await c.waitForTimeout(200); await c.shot('cinema-lobby');
      await c.pull(await c.mid('.z-rc', await songOf(c, '.z-rc', 's5')), [640, 160]); await c.waitForTimeout(500); await c.shot('cinema-curtain'); ok('dropped on the screen it plays', (await c.at()) === 's5', await c.at());
      await c.waitForTimeout(2600); await c.shot('cinema-after'); ok('the curtain opens', await c.evaluate(() => /0px|none|matrix\(1, 0/.test(getComputedStyle(__root.querySelector('.z-scr')).transform)));
      const wv = await c.mid('.seek .sl'); await c.pull([wv[0] - wv[2] / 2 + 5, wv[1]], [wv[0], wv[1]]); ok('the line winds', Math.abs(await c.t() - 107) < 5, await c.t());
      await c.end();
    })(),
    (async () => {
      const c = await room('scope'); const g = await c.mid('.z-disc'), R = g[2] / 2, t0 = await c.t();
      const on = a => [g[0] + Math.sin(a) * R * 0.87, g[1] - Math.cos(a) * R * 0.87], a0 = t0 / 214 * 2 * Math.PI;
      await c.mouse.move(...on(a0)); await c.mouse.down(); for (let i = 1; i <= 8; i++) await c.mouse.move(...on(a0 + i * 0.1)); await c.shot('scope-ring'); await c.mouse.up(); await c.waitForTimeout(300);
      const t1 = await c.t(); ok('the ring winds', Math.abs(t1 - t0 - 0.8 / 2 / Math.PI * 214) < 6, [t0, t1]);
      await c.pull(await c.mid('.z-tg', await songOf(c, '.z-tg', 's4')), await c.mid('.z-tg', await songOf(c, '.z-tg', 's2')), 'scope-drag'); ok('a target moved is the queue moved', /^s1,(s4,s2|s2,s4)/.test(await c.order()) && (await c.order()) !== 's1,s2,s3,s4,s5', await c.order());
      const to = await c.evaluate(() => order().split(',')[2]); await c.mouse.click(...(await c.mid('.z-tg', await songOf(c, '.z-tg', to))).slice(0, 2)); await c.waitForTimeout(350); await c.shot('scope-turn'); await c.waitForTimeout(1500); ok('a click plays the target', (await c.at()) === to, [await c.at(), to]); await c.shot('scope-after');
      await c.evaluate(l => __root.querySelector('.tools [title="' + l + '"]').click(), lk); ok('its forms are in the menu', await c.evaluate(() => __root.querySelectorAll('.menu .forms button').length) === 4); await c.shot('scope-menu');
      await c.evaluate(() => __root.querySelectorAll('.menu .forms button')[1].click()); await c.waitForTimeout(500); const m = (await posted(c, 'ytm-shell')).pop(); ok('and one is picked', m.of === 'scope' && m.v === 'tir' && await c.evaluate(() => !!__root.querySelector('.v-tir')), m);
      await c.evaluate(() => __shell({ t: 'ytm', look: 'scope', shell: { form: 'cover', scope: { form: 'radar', rad: 'amber' }, keys: 'play,next' } })); await c.waitForTimeout(500); ok('settings of a room show at once', await c.evaluate(() => !!__root.querySelector('.v-radar') && __root.querySelectorAll('.kr .b').length === 2)); await c.shot('scope-radar');
      await c.end();
    })(),
    (async () => {
      const c = await room('radio'), t0 = await c.t(), r = await c.mid('.z-hh'); // the reel, a turn to the right
      const on = a => [r[0] + Math.sin(a) * r[2] * 0.3, r[1] - Math.cos(a) * r[2] * 0.3];
      await c.mouse.move(...on(0)); await c.mouse.down(); for (let i = 1; i <= 12; i++) await c.mouse.move(...on(i * 0.5)); await c.shot('radio-reel'); await c.mouse.up(); await c.waitForTimeout(300);
      const t1 = await c.t(); ok('a turn of the reel is about ten seconds', t1 - t0 > 6 && t1 - t0 < 14, [t0, t1]);
      await c.pull(await c.mid('.z-tg', await songOf(c, '.z-tg', 's4')), await c.mid('.z-tg', await songOf(c, '.z-tg', 's2')), 'radio-drag'); ok('a tape moved up plays sooner', (await c.order()) === 's1,s4,s2,s3,s5', await c.order());
      await c.mouse.click(...(await c.mid('.z-tg', await songOf(c, '.z-tg', 's2'))).slice(0, 2)); await c.waitForTimeout(450); await c.shot('radio-swap'); await c.waitForTimeout(1300); ok('a click puts a tape in', (await c.at()) === 's2', await c.at()); await c.shot('radio-after');
      await c.mouse.click(...(await c.mid('.kr .play')).slice(0, 2)); await c.waitForTimeout(300); ok('deck keys clack', (await posted(c, 'ytm-sound')).length >= 2 && (await c.evaluate(() => where())).paused); await c.shot('radio-paused');
      await c.end();
    })(),
    ...['cinema', 'scope', 'radio'].map(async look => {
      const c = await room(look, 520, 820);
      await c.evaluate(l => __root.querySelector('[title="' + l + '"]').click(), LANG === 'uk' ? 'Слова й черга' : 'Lyrics and queue'); await c.waitForTimeout(400);
      ok(look + ' has the queue', (await c.evaluate(() => __root.querySelectorAll('.drawer .qrow').length)) === 5); await c.shot(look + '-drawer'); await c.end();
    })
  ]);
  // the shell's forms: picked in the menu, buttons that trade places, the shelf, a thrown cover, the poster and the lyrics that wind, buttons that step aside
  const f = await open('shell', 1100, 720), mid = (s, i) => f.evaluate(([s, i]) => { const r = __root.querySelectorAll(s)[i || 0].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, [s, i]);
  const shot = n => f.screenshot({ path: path.join(SHOTS, `ytm-${LANG}-shell-${n}.png`) }), drag = async (a, b) => { await f.mouse.move(...a); await f.mouse.down(); await f.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 }); await f.mouse.move(...b, { steps: 6 }); };
  const at = async () => (await f.evaluate(() => where())).at, form = async i => { await f.evaluate(l => __root.querySelector('.tools [title="' + l + '"]').click(), lk); await f.evaluate(i => __root.querySelectorAll('.menu .forms button')[i].click(), i); await f.waitForTimeout(500); };
  { const c = await mid('.kr .b', 1); await f.mouse.move(...c); await f.mouse.down(); await f.waitForTimeout(600); await f.mouse.up(); await f.waitForTimeout(150); }
  ok('a held button starts moving them', await f.evaluate(() => __root.querySelectorAll('.spare .b').length) === 4 && await at() === 0); await shot('edit');
  await drag(await mid('.kr>.b', 0), await mid('.spare .b', 0)); await f.mouse.up(); await f.waitForTimeout(200);
  const keys = (await posted(f, 'ytm-shell')).pop(); ok('and they trade places', keys && keys.k === 'keys' && keys.v === 'repeat,prev,back10,play,next,like', keys);
  await f.evaluate(() => __root.querySelector('.spare .done').click()); await f.waitForTimeout(100); ok('until done', await f.evaluate(() => !__root.querySelector('.spare')));
  { const c = await mid('.cover.big'); await drag(c, [c[0] - 160, c[1]]); await f.mouse.up(); await f.waitForTimeout(700); ok('a thrown cover is the next song', await at() === 1, await at()); }
  await form(2); ok('the menu picks a form', (await posted(f, 'ytm-shell')).pop().v === 'shelf' && await f.evaluate(() => !!__root.querySelector('.v-shelf')));
  { const c = await mid('.cf'); await drag(c, [c[0] - 320, c[1]]); await shot('shelf-drag'); await f.mouse.up(); await f.waitForTimeout(1200); ok('the shelf plays what is pulled to the middle', await at() >= 2, await at()); await shot('shelf-2'); }
  await form(3); { const r = await f.evaluate(() => { const r = __root.querySelector('.big1').getBoundingClientRect(); return [r.x, r.y + r.height / 2, r.width]; }); await drag([r[0] + 20, r[1]], [r[0] + r[2] / 2, r[1]]); await f.mouse.up(); await f.waitForTimeout(300); const t = (await f.evaluate(() => where())).t; ok('the poster winds', Math.abs(t - 107) < 4, t); await shot('poster-long'); }
  await f.evaluate(() => __shell({ t: 'ytm', shell: { center: true } })); await form(1); ok('lyrics in the middle stay whole', await f.evaluate(() => __root.querySelector('.lw.ctr').getBoundingClientRect().height > 300 && __root.querySelector('.lw.ctr .run button').getBoundingClientRect().width > 300)); await shot('words-middle'); { const c = await mid('.lw'); const t0 = (await f.evaluate(() => where())).t; await drag(c, [c[0], c[1] - 150]); await shot('words-drag'); await f.mouse.up(); await f.waitForTimeout(300); const t = (await f.evaluate(() => where())).t; ok('the lyrics wind', t > t0 + 5, [t0, t]); }
  await form(4); await f.evaluate(() => __root.querySelectorAll('.pp .tab')[1].click()); await f.evaluate(() => __root.querySelectorAll('.hdr .b')[3].click()); await f.waitForTimeout(400); await shot('gate-queue'); ok('volume in its own pane', await f.evaluate(() => !__root.querySelector('.vp').hidden));
  await f.evaluate(() => { __root.querySelectorAll('.hdr .b')[3].click(); __shell({ t: 'ytm', look: 'shell', sleep: 30, shell: { form: 'cover', back: 'live', shape: 'disc', side: 'both', seek: 'wave', hide: true, keys: 'back10,play,next,timer' } }); }); await f.waitForTimeout(600); await shot('settings');
  ok('settings show at once', await f.evaluate(() => __root.querySelectorAll('.kr .b').length === 4 && !!__root.querySelector('.r-disc') && __root.querySelectorAll('.both .qrow').length === 5 && __root.querySelector('.k-timer').classList.contains('on')));
  await f.waitForTimeout(5600); ok('left alone, the buttons step aside', await f.evaluate(() => __root.querySelector('.stage').classList.contains('idle'))); await f.mouse.move(300, 300); await f.waitForTimeout(100); ok('and come back', await f.evaluate(() => !__root.querySelector('.stage').classList.contains('idle'))); await see(f);
  if (LANG === 'uk') ok('every word is translated', Object.keys(missing).length === 0, Object.keys(missing));
  await browser.close();
  console.log(JSON.stringify({ lang: LANG, checks: Object.keys(res).length, errors }));
  process.exit(errors.length ? 1 : 0);
})();
