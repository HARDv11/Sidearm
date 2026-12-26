// 1.0: Sidearm's own controls over a page's video (player.js inside inject.js), the soft pause and the Play key, and the ASMR station's page.
//   node tests/ui/player-ui-test.js en|uk [medieval|military]      (ui/ served on :8765)
const { chromium } = require('playwright-core');
const path = require('path'), fs = require('fs'), ROOT = path.join(__dirname, '..', '..');
const BASE = 'http://127.0.0.1:8765/', OUT = process.env.OUT || path.join(__dirname, 'shots') + '/';
fs.mkdirSync(OUT, { recursive: true });
const LANG = process.argv[2] || 'en', SKIN = process.argv[3] || '', tag = LANG + (SKIN ? '-' + SKIN : '');
const ui = f => fs.readFileSync(path.join(ROOT, 'ui', f), 'utf8');
const stub = `(() => { const L=[]; window.__posted=[]; window.chrome=window.chrome||{}; window.chrome.webview={postMessage:m=>window.__posted.push(m.m||m), addEventListener:(t,f)=>L.push(f)}; window.__deliver=d=>L.forEach(f=>f({data:d})); })();`;
const uk = {}; new Function('window', ui('lang/uk.js'))(uk);
// the page script, put together as src/MainForm.Pages.cs does it
function script(player, media) {
  let sh = ui('shapes.js'); sh = sh.slice(0, sh.indexOf('/*EXPORT*/'));
  const cfg = { theme: 'dark', skin: SKIN, accent: '', onAccent: '', motion: 'off', fontBase: BASE + 'fonts/', dict: LANG === 'uk' ? uk.SIDEARM_UK.page : null, player: Object.assign({ on: true, look: '', cover: 'cloth', even: false, off: [], asmr: false }, player), media: Object.assign({ guard: true, smooth: true }, media) };
  return [['/*SIDEARM_CFG*/{}', JSON.stringify(cfg)], ['/*SIDEARM_SHAPES*/', sh], ['/*SIDEARM_YTM*/', ''], ['/*SIDEARM_PLAYER*/', ui('player.js').split("/*SIDEARM_PLAYER_CSS*/''").join(JSON.stringify(ui('player.css')))]].reduce((s, [a, b]) => s.split(a).join(b), ui('inject.js'));
}
const clip = 'data:video/webm;base64,' + fs.readFileSync(path.join(__dirname, 'tiny.webm')).toString('base64');
let good = 0; const bad = [], ok = (c, what) => { if (c) good++; else bad.push(what); };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--headless=new', '--autoplay-policy=no-user-gesture-required'] });
  async function site(player, media, o = {}) {
    const ctx = await browser.newContext({ viewport: { width: 900, height: 640 } }); await ctx.addInitScript(stub);
    const p = await ctx.newPage(); p.on('pageerror', e => bad.push('error on the site: ' + e.message));
    await p.route('https://video.example/**', r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Lake</title><body style="margin:0;background:#123"><video id="v" controls style="width:800px;height:450px;display:block" src="' + clip + '"></video><p>text</p>' }));
    if (o.site) await p.addInitScript(o.site);
    await p.addInitScript(script(player, media)); await p.goto('https://video.example/watch');
    await p.waitForFunction(() => document.getElementById('v').readyState > 2);
    await p.evaluate(() => { const v = document.getElementById('v'); v.currentTime = 40; return v.play(); }); await p.mouse.move(300, 200); await p.waitForTimeout(350); return p;
  }
  const v = (p, f) => p.evaluate(f => new Function('v', 'return ' + f)(document.getElementById('v')), f), posted = (p, t) => p.evaluate(t => window.__posted.filter(m => m.t === t), t);
  const tell = (p, m) => p.evaluate(m => window.__deliver(m), m);

  await Promise.all([
    async () => { // the looks: each comes up, hides the site's own buttons, and has its shutter
      const usual = { '': 'clean', medieval: 'scroll', military: 'hud' }[SKIN];
      const p = await site(); ok((await posted(p, 'player-on')).length === 1 && !(await v(p, 'v.controls')), 'the controls are on the video, the site\'s are away'); await p.screenshot({ path: OUT + 'player-' + usual + '-' + tag + '.png' });
      for (const l of ['clean', 'deck', 'hall', 'hud', 'scroll']) { await tell(p, { t: 'player', cfg: { look: l } }); await p.mouse.move(310, 210); await p.waitForTimeout(80); await p.keyboard.press('h'); await p.waitForTimeout(150); ok(await v(p, "v.style.visibility === 'hidden' || !!v.style.visibility || !v.paused"), l + ': the sound goes on behind the shutter'); await p.keyboard.press('h'); await p.waitForTimeout(80); }
      ok(!(await v(p, 'v.paused')) && !(await posted(p, 'player-err')).length, 'five looks, no error');
      await p.keyboard.press(']'); ok(Math.abs(await v(p, 'v.playbackRate') - 1.05) < .001, '] is faster'); await p.keyboard.press('\\'); ok(await v(p, 'v.playbackRate') === 1, '\\ is 1×');
      await tell(p, { t: 'player', cfg: { on: false } }); ok(await v(p, 'v.controls'), 'switched off: the site has its buttons back'); await p.context().close();
    },
    async () => { const p = await site({ off: ['video.example'] }); ok(await v(p, 'v.controls') && !(await posted(p, 'player-on')).length, 'a site that keeps its own buttons'); await p.context().close(); },
    async () => { // the soft pause: quieter, paused, the site's volume untouched; and back from a little earlier
      const p = await site(); await v(p, 'v.volume = .8'); await p.waitForTimeout(100);
      await tell(p, { t: 'media-cmd', a: 'pause' }); await p.waitForTimeout(110); const mid = await v(p, 'v.volume'); await p.waitForTimeout(350);
      ok(mid < .8 && mid > 0, 'fades out: ' + mid); ok(await v(p, 'v.paused') && Math.abs(await v(p, 'v.volume') - .8) < .001, 'paused, its volume as it was');
      const at = await v(p, 'v.currentTime'); await p.evaluate(() => { const d = Date.now; Date.now = () => d() + 6e5; }); // ten minutes later
      await tell(p, { t: 'media-cmd', a: 'toggle' }); await p.waitForTimeout(150); const back = at - await v(p, 'v.currentTime');
      ok(back > 7 && back < 10, 'after ten minutes it goes on ' + back.toFixed(1) + ' s earlier'); ok(await v(p, 'v.volume') < .8, 'fades in'); await p.waitForTimeout(700); ok(Math.abs(await v(p, 'v.volume') - .8) < .001, 'and is as loud as before');
      const said = (await posted(p, 'media')).map(m => m.vol); ok(said.slice(1).every(x => x === 80 || x === 100), 'the fade is never reported as the volume: ' + said); await p.context().close();
    },
    async () => { // stepping aside for the game
      const p = await site(); await v(p, 'v.volume = .8'); await p.waitForTimeout(60); await tell(p, { t: 'duck', k: .5 }); await p.waitForTimeout(60); ok(Math.abs(await v(p, 'v.volume') - .4) < .001, 'steps aside by half');
      await tell(p, { t: 'media-cmd', a: 'volume', v: 60 }); await p.waitForTimeout(60); ok(Math.abs(await v(p, 'v.volume') - .3) < .001, 'a new volume meanwhile'); await tell(p, { t: 'duck', k: 1 }); await p.waitForTimeout(60); ok(Math.abs(await v(p, 'v.volume') - .6) < .001, 'and back to it'); await p.context().close();
    },
    async () => { // Play on the keyboard: the handler the engine would call
      const p = await site({}, {}, { site: "window.__h={}; (() => { const s = MediaSession.prototype.setActionHandler; MediaSession.prototype.setActionHandler = function (a, f) { window.__h[a] = f; return s.call(this, a, f); }; })();" });
      await p.evaluate(() => navigator.mediaSession.setActionHandler('play', () => { window.__site = (window.__site || 0) + 1; document.getElementById('v').play(); }));
      await v(p, 'v.pause()'); await p.waitForTimeout(80); await p.evaluate(() => { const d = Date.now; window.__skip = 0; Date.now = () => d() + window.__skip; window.__skip = 24e5; });
      const key = () => p.evaluate(() => { window.__h.play({ action: 'play' }); });
      await key(); await p.waitForTimeout(80); const st = await posted(p, 'media-stale'); ok(await v(p, 'v.paused') && st.length === 1 && st[0].mins === 40, 'forty minutes later the first press only asks');
      await key(); await p.waitForTimeout(150); ok(!(await v(p, 'v.paused')) && await p.evaluate(() => window.__site) === 1, 'the second one plays, by the site\'s own button');
      await v(p, 'v.pause()'); await p.waitForTimeout(60); await p.evaluate(() => { window.__skip += 6e4; }); await key(); await p.waitForTimeout(120); ok(!(await v(p, 'v.paused')), 'a minute later it just plays'); await p.context().close();
    }
  ].map(f => f()));

  // ───────────── the station ─────────────
  const item = (i, t, pos, dur) => ({ id: 'q' + i, title: t, site: 'video.example', pos, dur, pic: '', url: 'https://video.example/' + i });
  const LIST = [item(1, 'The old workshop: wood and a plane', 500, 2000), item(2, 'Rain on a roof', 0, 4300), item(3, 'A map, a pencil and paper', 0, 1600), item(4, 'The night train', 2870, 2880)];
  const view = o => Object.assign({ t: 'asmr', on: false, list: LIST, now: { id: 'q1', title: LIST[0].title, site: 'video.example', pos: 500, dur: 2000, playing: true, vol: 60 }, mix: { way: 'back', depth: 40 }, games: [{ exe: 'tower', name: 'Night Tower' }], seen: { exe: 'rally', name: 'Hill Rally' } }, o);
  async function station(look, w, o) {
    const ctx = await browser.newContext({ viewport: { width: w || 1100, height: 900 } });
    await ctx.addInitScript(`try{localStorage.setItem('sidearm.lang','${LANG}');localStorage.setItem('sidearm.theme','dark');${SKIN ? `localStorage.setItem('sidearm.skin','${SKIN}');` : ''}${look ? `localStorage.setItem('sidearm.screens','asmr:${look}');` : ''}}catch(e){}`); await ctx.addInitScript(stub);
    const p = await ctx.newPage(); p.on('pageerror', e => bad.push('the station, ' + look + ': ' + e.message)); await p.goto(BASE + 'asmr.html'); await tell(p, view(o)); await p.waitForTimeout(150); return p;
  }
  const ops = (p, op) => p.evaluate(op => window.__posted.filter(m => m.t === 'asmr-op' && m.op === op), op), last = async (p, op) => (await ops(p, op)).pop() || {};
  const over = p => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  async function pull(p, sel, dx, dy) { const r = await p.locator(sel).first().boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.mouse.move(r.x + r.width / 2 + dx, r.y + r.height / 2 + dy, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(120); }
  await Promise.all([
    async () => { const p = await station(''); ok(await p.evaluate(() => document.documentElement.dataset.look) === { '': 'list', medieval: 'candles', military: 'radio' }[SKIN], 'the theme\'s own look'); ok((await p.evaluate(() => window.__posted.some(m => m.t === 'asmr-get'))), 'asks for the queue'); await p.context().close(); },
    ...['list', 'radio', 'candles'].flatMap(l => [1100, 420].map(w => async () => { const p = await station(l, w); ok(await over(p) <= 0, l + ' at ' + w + ' fits'); await p.screenshot({ path: OUT + 'asmr-' + l + '-' + w + '-' + tag + '.png' }); await p.context().close(); })),
    async () => {
      const p = await station('list'); ok(await p.locator('.as-q').count() === 4, 'four in the queue');
      await p.click('.as-q:nth-child(2) .q'); ok((await last(p, 'play')).id === 'q2', 'a click plays'); await p.click('.as-q.now .q'); ok((await ops(p, 'toggle')).length === 1, 'the one that plays: pause');
      await pull(p, '.as-q .grip', 0, 130); ok((await last(p, 'move')).id === 'q1' && (await last(p, 'move')).to === 2, 'dragged two places down');
      await pull(p, '.as-now .as-time .as-bar', 60, 0); ok((await last(p, 'seek')).v > 1000, 'the line winds'); await p.click('[data-raw]:text-is("−10")'); ok((await last(p, 'skip')).v === -10, '10 s back');
      await p.click('.as-q:nth-child(1) .x'); ok((await ops(p, 'remove')).length === 1, 'taken out'); await p.click('#say button'); ok((await last(p, 'undo')).at === 0, 'and back');
      await p.fill('#add', 'https://video.example/9'); await p.press('#add', 'Enter'); ok((await last(p, 'add')).url === 'https://video.example/9', 'a pasted link'); await p.fill('#add', 'hello'); await p.press('#add', 'Enter'); ok((await ops(p, 'add')).length === 1, 'words are not a link');
      await p.click('#mode'); ok((await last(p, 'mode')).on === true, 'quiet around'); await p.click('.as-game.new'); const g = await last(p, 'game'); ok(g.exe === 'rally' && g.on === true, 'an angry game'); await p.click('.as-chips button:nth-child(2)'); ok((await last(p, 'mix')).way === 'front', 'the mix the other way');
      await tell(p, view({ list: [], now: null, games: [], seen: null })); await p.waitForTimeout(80); ok(await p.locator('.as-none').count() === 1, 'an empty queue says what to do'); await p.context().close();
    },
    async () => { const p = await station('radio'); const r = await p.locator('.knob.t').boundingBox(), cx = r.x + r.width / 2, cy = r.y + r.height / 2; await p.mouse.move(cx, cy - 30); await p.mouse.down(); for (let a = 0; a <= 120; a += 10) await p.mouse.move(cx + 30 * Math.sin(a * Math.PI / 180), cy - 30 * Math.cos(a * Math.PI / 180)); await p.mouse.up(); await p.waitForTimeout(120); ok(/^q[234]$/.test((await last(p, 'play')).id || ''), 'the knob tunes to another video'); await p.context().close(); },
    async () => { const p = await station('candles'); const h = await p.evaluate(() => [...document.querySelectorAll('.cd')].map(n => parseInt(n.style.getPropertyValue('--h'), 10))); ok(h[1] > h[0] && h[0] > h[3], 'a candle is as tall as what\'s left: ' + h); ok(await p.locator('.cd.lit').count() === 1, 'one is lit'); await p.click('.cd.lit'); ok((await ops(p, 'toggle')).length === 1, 'a click snuffs it'); await p.context().close(); },
    async () => { if (LANG !== 'uk') return; const p = await station('list'), t = await p.evaluate(() => { const w = document.createTreeWalker(document.body, 4), a = []; while (w.nextNode()) { const n = w.currentNode; if (!n.parentElement.closest('[data-raw], script') && /[A-Za-z]{3}/.test(n.nodeValue) && !/ASMR|Night|Hill/.test(n.nodeValue)) a.push(n.nodeValue.trim()); } return a; }); ok(!t.length, 'left in English: ' + t.join(' | ')); await p.context().close(); }
  ].map(f => f()));
  console.log(good + ' passed, ' + bad.length + ' failed (player and the station, ' + tag + ')' + (bad.length ? '\n  ' + bad.join('\n  ') : ''));
  await browser.close(); process.exit(bad.length ? 1 : 0);
})().catch(e => { console.log('FAILED ' + e.stack); process.exit(1); });
