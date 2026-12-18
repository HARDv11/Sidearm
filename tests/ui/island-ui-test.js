// 1.0: the island in the strip: what it shows, hover/click, wheel volume, swipes, the action wheel, the pocket,
// the opening animations, and that its panel is never narrower than the pill.
//   node tests/ui/island-ui-test.js en|uk [dark|light]      (ui/ served on :8765)
const { chromium } = require('playwright-core');
const LANG = process.argv[2] || 'en', THEME = process.argv[3] || 'dark';
const BASE = 'http://127.0.0.1:8765/';
const OUT = __dirname + '/shots/';
const stub = `(() => { window.__sent=[]; window.chrome={webview:{postMessage:m=>window.__sent.push(m), addEventListener:()=>{}}}; })();`;
const init = { type: 'init', tagline: 'Switching to your sidearm is faster than opening a browser.', hotkey: 'Alt+`', theme: THEME, tabsPosition: 'top', lang: LANG,
  look: { accent: '', accent2: '', tint: 0, grain: 0 }, motion: 'full', island: true, islandAnim: 'morph' };
const np = { type: 'nowPlaying', on: true, tab: 2, playing: true, video: false, title: 'Night Patrol', artist: 'Harbour Lights', album: '', art: '',
  pos: 61, dur: 214, rate: 1, vol: 60, next: true, prev: true, site: 'music.youtube.com', muted: false };
const results = {}, errors = [];
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--headless=new'] });
  const ctx = await browser.newContext({ viewport: { width: 640, height: 420 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(`try{localStorage.setItem('sidearm.lang', ${JSON.stringify(LANG)});localStorage.setItem('sidearm.theme', ${JSON.stringify(THEME)});localStorage.removeItem('sidearm.pocket')}catch(e){}`);
  await ctx.addInitScript(stub);
  const p = await ctx.newPage(); p.on('pageerror', e => errors.push('island: ' + e.message));
  await p.goto(BASE + 'chrome.html');
  const msg = m => p.evaluate(m => window.__sidearm.onMessage(m), m);
  const sent = (type) => p.evaluate(t => window.__sent.filter(m => m.type === t), type);
  const clear = () => p.evaluate(() => { window.__sent.length = 0; });
  await msg(init);
  await msg({ type: 'tabs', tabs: [{ id: 1, title: 'Wiki', url: 'https://en.wikipedia.org', active: true }, { id: 2, title: 'YT Music', url: 'https://music.youtube.com', audible: true }], page: { web: true } });
  await p.waitForTimeout(100);
  results.hiddenWhenNothing = await p.evaluate(() => document.getElementById('island').hidden);
  await msg(np);
  await p.waitForTimeout(300);
  await p.hover('#island'); await p.waitForTimeout(500);
  results.hoverStaysClosed = await p.evaluate(() => document.getElementById('islandPanel').hidden);
  results.music = await p.evaluate(() => { const i = document.getElementById('island'); return { shown: !i.hidden, text: i.textContent, eq: !!i.querySelector('.is-eq') }; });
  await p.screenshot({ path: OUT + 'island-pill-' + LANG + '-' + THEME + '.png', clip: { x: 0, y: 0, width: 640, height: 80 } });

  // click opens and keeps it open; the panel is never narrower than the pill; the strip asks for the room (cut)
  await clear();
  await p.click('#island');
  await p.waitForTimeout(400);
  results.open = await p.evaluate(() => {
    const pill = document.getElementById('island').getBoundingClientRect(), pan = document.getElementById('islandPanel');
    const r = pan.getBoundingClientRect();
    return { visible: !pan.hidden, wider: r.width >= pill.width, centered: Math.abs((r.left + r.width / 2) - (pill.left + pill.width / 2)) < 2 || r.left <= 6 || r.right >= innerWidth - 6,
      text: pan.textContent, bottom: pan.offsetTop + pan.offsetHeight, left: pan.offsetLeft, width: pan.offsetWidth, dpr: devicePixelRatio };
  });
  results.layout = (await sent('layout')).slice(-1)[0] || null;
  await p.screenshot({ path: OUT + 'island-music-' + LANG + '-' + THEME + '.png', clip: { x: 0, y: 0, width: 640, height: 300 } });

  // buttons and the wheel
  await clear();
  await p.click('#islandPanel .is-btn.main');
  await p.hover('#island');
  await p.mouse.wheel(0, -100);
  await p.waitForTimeout(50);
  await p.mouse.wheel(0, -100);
  await p.waitForTimeout(100);
  results.media = (await sent('media')).map(m => m.a + (m.a === 'volume' ? ':' + m.v : ''));
  // the open panel stays visible while the wheel turns (it went black: every step rebuilt it and replayed its fade)
  results.panelWhileWheel = await p.evaluate(() => { const b = document.querySelector('#islandPanel .is-body'); return { op: getComputedStyle(b).opacity, anims: b.getAnimations().filter(a => a.playState === 'running').length, vol: document.querySelector('#islandPanel .is-vol .is-num').textContent }; });
  results.volPill = await p.evaluate(() => document.getElementById('island').textContent);
  await p.keyboard.press('Escape');
  await p.waitForTimeout(100);
  results.escCloses = await p.evaluate(() => document.getElementById('islandPanel').hidden);

  // swipes: sideways = next / previous, up = hide until something changes
  await p.waitForTimeout(1300);
  const box = async () => p.evaluate(() => { const r = document.getElementById('island').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  let b = await box();
  await clear();
  await p.mouse.move(b.x, b.y); await p.mouse.down(); await p.mouse.move(b.x + 20, b.y, { steps: 3 }); await p.mouse.move(b.x + 60, b.y, { steps: 3 }); await p.mouse.up();
  await p.waitForTimeout(100);
  b = await box();
  await p.mouse.move(b.x, b.y); await p.mouse.down(); await p.mouse.move(b.x - 60, b.y, { steps: 5 }); await p.mouse.up();
  results.swipes = (await sent('media')).map(m => m.a);
  await p.waitForTimeout(1400);
  b = await box();
  await p.mouse.move(b.x, b.y); await p.mouse.down(); await p.mouse.move(b.x, b.y - 40, { steps: 5 }); await p.mouse.up();
  await p.waitForTimeout(100);
  results.swipeUpHides = await p.evaluate(() => document.getElementById('island').hidden);
  await msg({ ...np, title: 'Quiet Harbour' }); // a new track brings it back
  await p.waitForTimeout(100);
  results.newTrackBack = await p.evaluate(() => !document.getElementById('island').hidden);

  // hold: the action wheel; release over Next
  await p.mouse.move(5, 300); await p.waitForTimeout(500);
  await clear();
  b = await box();
  await p.mouse.move(b.x, b.y); await p.mouse.down();
  await p.waitForTimeout(1000);
  results.wheel = await p.evaluate(() => [...document.querySelectorAll('#islandPanel .is-spoke')].map(s => s.dataset.act));
  // the wheel floats over the page: the strip is clipped to its spokes and label only
  results.wheelSpots = await p.evaluate(() => { const l = window.__sent.filter(m => m.type === 'layout').slice(-1)[0]; return l && l.cut && l.cut.spots ? l.cut.spots.length : 0; });
  results.wheelBg = await p.evaluate(() => getComputedStyle(document.getElementById('islandPanel')).backgroundColor);
  await p.screenshot({ path: OUT + 'island-wheel-' + LANG + '-' + THEME + '.png', clip: { x: 0, y: 0, width: 640, height: 220 } });
  const nb = await p.evaluate(() => { const r = document.querySelector('#islandPanel .is-spoke[data-act="next"]').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await p.mouse.move(nb.x, nb.y, { steps: 6 });
  await p.mouse.up();
  await p.waitForTimeout(100);
  results.wheelPick = (await sent('media')).map(m => m.a);
  results.wheelClosed = await p.evaluate(() => document.getElementById('islandPanel').hidden);

  // timers: two at once (music + timer), then the pocket
  await msg({ type: 'timers', now: Date.now(), list: [{ id: 1, label: 'boss', ends: Date.now() + 287000 }] });
  await p.waitForTimeout(100);
  results.two = await p.evaluate(() => document.getElementById('island').className);
  await p.screenshot({ path: OUT + 'island-two-' + LANG + '-' + THEME + '.png', clip: { x: 0, y: 0, width: 640, height: 80 } });
  await msg({ type: 'nowPlaying', on: false });
  await msg({ type: 'timers', now: Date.now(), list: [] });
  await p.waitForTimeout(100);
  results.goneAgain = await p.evaluate(() => document.getElementById('island').hidden);
  // drop a link and some text on the strip's island (shown while something is dragged)
  results.pocket = await p.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const drag = (type, target, data) => { const dt = new DataTransfer(); Object.entries(data).forEach(([k, v]) => dt.setData(k, v)); target.dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: dt })); };
    const out = {};
    drag('dragenter', document.getElementById('strip'), { 'text/uri-list': 'https://example.com/patch-notes', 'text/plain': 'Patch notes' });
    await wait(30);
    const pill = document.getElementById('island');
    out.dropShown = !pill.hidden && pill.classList.contains('is-drop');
    drag('drop', pill, { 'text/uri-list': 'https://example.com/patch-notes', 'text/plain': 'Patch notes' });
    drag('dragenter', document.getElementById('strip'), { 'text/plain': 'AB12CD34' });
    await wait(30);
    drag('drop', document.getElementById('island'), { 'text/plain': 'AB12CD34' });
    drag('dragenter', document.getElementById('strip'), { 'text/plain': 'javascript:alert(1)' });
    await wait(30);
    drag('drop', document.getElementById('island'), { 'text/plain': 'javascript:alert(1)' });
    await wait(2000);
    out.items = window.SidearmIsland._pocket().map(i => i.k + ':' + i.v);
    out.pill = document.getElementById('island').textContent;
    out.saved = JSON.parse(localStorage.getItem('sidearm.pocket') || '[]').length;
    return out;
  });
  await p.click('#island'); await p.waitForTimeout(400);
  await p.screenshot({ path: OUT + 'island-pocket-' + LANG + '-' + THEME + '.png', clip: { x: 0, y: 0, width: 640, height: 300 } });
  await clear();
  await p.click('#islandPanel .is-item.is-link');
  results.pocketOpen = (await sent('navigate')).map(m => m.url + (m.newTab ? ' new' : ''));

  // every opening animation runs and ends inside the panel; motion off: nothing runs
  results.anims = {};
  await msg(np);
  for (const a of ['morph', 'holster', 'seal', 'scroll', 'shell', 'ink', 'lock', 'crt']) {
    await p.keyboard.press('Escape');
    await msg({ ...init, islandAnim: a });
    await p.waitForTimeout(60);
    await p.click('#island');
    await p.waitForTimeout(a === 'morph' || a === 'holster' ? 120 : 330);
    if (a === 'shell' || a === 'crt' || a === 'lock' || a === 'seal') await p.screenshot({ path: OUT + 'island-anim-' + a + '-' + LANG + '-' + THEME + '.png', clip: { x: 0, y: 0, width: 640, height: 300 } });
    results.anims[a] = await p.evaluate(() => {
      const pan = document.getElementById('islandPanel'), r = pan.getBoundingClientRect();
      const fx = [...pan.querySelectorAll('.ifx')];
      // the CRT line and the flash stay inside the panel (the line ran past the screen in the mock-up)
      const out = fx.filter(n => /crt-line|flash|crt-lines/.test(n.className)).filter(n => { const b = n.getBoundingClientRect(); return b.width && (b.left < r.left - 1 || b.right > r.right + 1); }).map(n => n.className);
      return { cls: pan.className, running: document.getAnimations().length > 0, sticksOut: out };
    });
    await p.waitForTimeout(1200);
    results.anims[a].cleaned = await p.evaluate(() => document.querySelectorAll('.ifx').length === 0);
  }
  await p.keyboard.press('Escape');
  await p.evaluate(() => { document.documentElement.dataset.motion = 'off'; });
  await p.click('#island'); await p.waitForTimeout(80);
  results.offRunning = await p.evaluate(() => document.getAnimations().filter(a => a.playState === 'running').length);

  await browser.close();
  const r = results;
  const check = (name, ok) => { if (!ok) errors.push(name + ': ' + JSON.stringify(r[name] !== undefined ? r[name] : null)); };
  check('hiddenWhenNothing', r.hiddenWhenNothing === true);
  check('hoverStaysClosed', r.hoverStaysClosed === true);
  check('music', r.music.shown && r.music.text.includes('Night Patrol') && r.music.eq);
  check('open', r.open.visible && r.open.wider && r.open.centered);
  // the room the strip asks for holds the whole panel (on 18 Dec it was measured mid-animation, scaled down, and the panel got cut)
  check('layout', r.layout && r.layout.cut && r.layout.full >= r.open.bottom * r.open.dpr && r.layout.cut.w >= r.open.width * r.open.dpr - 1);
  check('media', JSON.stringify(r.media) === JSON.stringify(['toggle', 'volume:65', 'volume:70']));
  check('panelWhileWheel', r.panelWhileWheel.op === '1' && r.panelWhileWheel.anims === 0 && r.panelWhileWheel.vol === '70%');
  check('volPill', /70\s?%/.test(r.volPill) && /Night Patrol/.test(r.volPill));
  check('escCloses', r.escCloses === true);
  check('swipes', JSON.stringify(r.swipes) === JSON.stringify(['next', 'prev']));
  check('swipeUpHides', r.swipeUpHides === true);
  check('newTrackBack', r.newTrackBack === true);
  check('wheel', r.wheel.includes('next') && r.wheel.includes('toggle') && r.wheel.includes('pocket'));
  check('wheelSpots', r.wheelSpots === r.wheel.length + 1);
  check('wheelBg', /rgba\(0, 0, 0, 0\)|transparent/.test(r.wheelBg));
  check('wheelPick', JSON.stringify(r.wheelPick) === JSON.stringify(['next']));
  check('wheelClosed', r.wheelClosed === true);
  check('two', /is-two/.test(r.two));
  check('goneAgain', r.goneAgain === true);
  check('pocket', r.pocket.dropShown && r.pocket.items.length === 3 && r.pocket.items[1] === 'text:AB12CD34' && r.pocket.items[2] === 'link:https://example.com/patch-notes' && r.pocket.saved === 3);
  check('pocketOpen', JSON.stringify(r.pocketOpen) === JSON.stringify(['https://example.com/patch-notes new']));
  Object.entries(r.anims).forEach(([a, v]) => { if (!(v.cls.includes('ia-' + a) && v.running && !v.sticksOut.length && v.cleaned)) errors.push('anim ' + a + ': ' + JSON.stringify(v)); });
  check('offRunning', r.offRunning === 0);
  console.log(JSON.stringify({ results: r, errors }, null, 1));
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
