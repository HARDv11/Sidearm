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

  // the strip's buttons stay clear of the capsule at every width, however long the song's name is
  await msg({ type: 'mem', mb: 1452 }); await msg(Object.assign({}, np, { title: 'A very long name of a song about the rain that never seems to end' })); results.stripClear = [];
  for (const w of [340, 420, 480, 600, 660, 661, 700, 900, 1400]) { await p.setViewportSize({ width: w, height: 420 }); await msg({ type: 'nowPlaying', on: true, tab: 2, playing: true, title: 'A very long name of a song about the rain, take ' + w, artist: 'x', dur: 214, pos: 1, rate: 1, vol: 60, site: 'music.youtube.com' }); await p.waitForTimeout(450);
    const bad = await p.evaluate(() => { const c = document.getElementById('island').getBoundingClientRect(); return ['brand', 'mem', 'gear', 'pin', 'holsterBtn'].filter(i => { const n = document.getElementById(i), r = n.getBoundingClientRect(); if (!r.width) return i !== 'mem'; return r.right > innerWidth || r.left < c.right && r.right > c.left || !n.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)); }).concat(document.getElementById('holsterBtn').getBoundingClientRect().right < innerWidth - 8 ? ['not at the edge'] : [], c.width < 40 ? ['no capsule'] : []); });
    if (bad.length) { results.stripClear.push(w + ': ' + bad); errors.push('strip at ' + w + ': ' + bad); } }
  await p.setViewportSize({ width: 640, height: 420 }); await msg(np); await p.waitForTimeout(400);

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
  // while it grows, the room grows with it: the first layouts carry one small box near the capsule
  results.growing = (await sent('layout')).filter(l => l.cut && l.cut.spots && l.cut.spots.length === 1).map(l => l.cut.spots[0].h);
  await p.screenshot({ path: OUT + 'island-music-' + LANG + '-' + THEME + '.png', clip: { x: 0, y: 0, width: 640, height: 300 } });

  // frosted: it asks for the page under it, takes only the answer to its last question, and only a picture
  const ask = (await sent('islandBack')).slice(-1)[0], PIC = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACgAAAAoCAIAAAADnC86AAAAOElEQVR4nO3NsQkAIBAEwXuxBGNLtP9I7EJBZtl8aszVsu/fU3kSGAwGg8FgMBgMBoPBYDD4R/gAE6UoZQFzG4QAAAAASUVORK5CYII=';
  results.asksForBack = !!ask && ask.w > 300 && ask.h > 80;
  await msg({ type: 'islandBack', id: ask.id - 1, img: PIC }); results.oldBackIgnored = await p.evaluate(() => !document.getElementById('islandPanel').classList.contains('mica'));
  await msg({ type: 'islandBack', id: ask.id, img: 'x);color:red' }); results.badBackIgnored = await p.evaluate(() => !document.getElementById('islandPanel').classList.contains('mica'));
  await msg({ type: 'islandBack', id: ask.id, img: PIC }); await p.waitForTimeout(350);
  results.frosted = await p.evaluate(() => getComputedStyle(document.getElementById('islandPanel')).backgroundImage.includes('data:image/png'));
  await p.screenshot({ path: OUT + 'island-frosted-' + LANG + '-' + THEME + '.png', clip: { x: 0, y: 0, width: 640, height: 300 } });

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
  results.swipeUpHides = await p.evaluate(() => document.getElementById('island').className);
  // a small dot stays; a click on it brings the island back (Knight, 22 Dec)
  await p.waitForTimeout(400);
  await p.click('#island');
  await p.waitForTimeout(100);
  results.dotBack = await p.evaluate(() => ({ cls: document.getElementById('island').className, panel: document.getElementById('islandPanel').hidden }));
  b = await box();
  await p.mouse.move(b.x, b.y); await p.mouse.down(); await p.mouse.move(b.x, b.y - 40, { steps: 5 }); await p.mouse.up();
  await p.waitForTimeout(100);
  await msg({ ...np, title: 'Quiet Harbour' }); // a new track brings it back
  await p.waitForTimeout(100);
  results.newTrackBack = await p.evaluate(() => /is-music/.test(document.getElementById('island').className));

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

  // the pocket drags out through Windows: the strip asks the shell, the page's own drag is cancelled
  await clear();
  results.dragOut = await p.evaluate(() => {
    const it = document.querySelector('#islandPanel .is-item');
    const ev = new DragEvent('dragstart', { bubbles: true, cancelable: true, dataTransfer: new DataTransfer() });
    it.dispatchEvent(ev);
    return { cancelled: ev.defaultPrevented, sent: window.__sent.filter(m => m.type === 'pocketDrag').map(m => m.items.map(i => i.k + ':' + i.v)) };
  });
  await msg({ type: 'pocketDragEnd' });
  // a picture dropped from a page becomes a file; a link keeps its own words as its title
  await clear();
  results.pocket2 = await p.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const drop = data => { const dt = new DataTransfer(); Object.entries(data).forEach(([k, v]) => dt.setData(k, v));
      document.getElementById('strip').dispatchEvent(new DragEvent('dragenter', { bubbles: true, cancelable: true, dataTransfer: dt }));
      document.getElementById('island').dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: dt })); };
    drop({ 'text/html': '<img src="https://cdn.example.com/cat.png?w=400" alt="A cat">', 'text/uri-list': 'https://cdn.example.com/cat.png?w=400' });
    await wait(30);
    drop({ 'text/html': '<a href="https://example.com/guide">The boss guide</a>', 'text/uri-list': 'https://example.com/guide', 'text/plain': 'https://example.com/guide' });
    await wait(30);
    // a picture with a data: address (Google Images thumbnails): its bytes go to the shell to be saved as a file
    drop({ 'text/html': '<img src="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==" alt="Thumb">', 'text/uri-list': 'https://www.google.com/imgres?x=1' });
    await wait(30);
    const saved = window.__sent.filter(m => m.type === 'pocketSave').map(m => m.name + ':' + m.data.slice(0, 15));
    const fetch = window.__sent.filter(m => m.type === 'pocketFetch').map(m => m.url);
    const items = window.SidearmIsland._pocket().slice(0, 2).map(i => i.k + '|' + i.t + (i.pending ? '|pending' : ''));
    return { fetch, items, saved };
  });
  await msg({ type: 'pocketFetched', url: 'https://cdn.example.com/cat.png?w=400', item: { k: 'file', v: 'C:\\Sidearm\\data\\pocket\\cat.png', t: 'cat.png', size: 2048, thumb: '' } });
  results.pocketFetched = await p.evaluate(() => window.SidearmIsland._pocket().map(i => i.k + '|' + i.t).slice(0, 2));
  await p.keyboard.press('Escape');

  // the capsule sits in the middle of the strip; 95 % and 100 % take the same room (Knight, 22 Dec)
  await msg(np);
  await p.waitForTimeout(350);
  results.centred = await p.evaluate(() => { const r = document.getElementById('island').getBoundingClientRect(), s = document.getElementById('strip').getBoundingClientRect(); return Math.round((r.left + r.width / 2) - (s.left + s.width / 2)); });
  await msg({ ...np, vol: 90 });
  await p.hover('#island');
  await p.mouse.wheel(0, -100); await p.waitForTimeout(40);
  const w95 = await p.evaluate(() => document.getElementById('island').getBoundingClientRect().width);
  await p.mouse.wheel(0, -100); await p.waitForTimeout(40);
  const w100 = await p.evaluate(() => document.getElementById('island').getBoundingClientRect().width);
  results.volWidth = { w95, w100 };
  await p.mouse.move(5, 200);
  await p.waitForTimeout(1400);

  // events pop out of the island, each with its own animation (Settings → Feel)
  const anims = { raven: 'seal', request: 'seal', shot: 'shell', download: 'scroll', copied: 'ink', timerdone: 'lock' };
  await msg({ ...init, islandAnims: anims });
  await clear();
  await msg({ type: 'island', kind: 'download', id: 7, name: 'patch-1.2.zip', state: 'going', got: 1048576, total: 4194304 });
  await p.waitForTimeout(120);
  results.dlGoing = await p.evaluate(() => ({ cls: document.getElementById('islandPanel').className, open: !document.getElementById('islandPanel').hidden, ring: !!document.querySelector('#island .is-ring'), pill: document.getElementById('island').textContent }));
  await p.screenshot({ path: OUT + 'island-download-' + LANG + '-' + THEME + '.png', clip: { x: 0, y: 0, width: 640, height: 240 } });
  await msg({ type: 'island', kind: 'download', id: 7, name: 'patch-1.2.zip', state: 'done', got: 4194304, total: 4194304, path: 'C:\\Users\\k\\Downloads\\patch-1.2.zip' });
  await p.waitForTimeout(120);
  results.dlDone = await p.evaluate(() => ({ text: document.getElementById('islandPanel').textContent, inPocket: window.SidearmIsland._pocket()[0].k + ':' + window.SidearmIsland._pocket()[0].v }));
  await p.click('#islandPanel .is-acts .is-btn.main');
  results.dlOpen = (await sent('download')).map(m => m.op + ':' + m.path);
  await p.waitForTimeout(100);
  // a Raven letter: reply right there
  await clear();
  await msg({ type: 'island', kind: 'raven', key: 'k42', name: 'Oleh', av: 3, text: 'boss at 9?', url: '' });
  await p.waitForTimeout(400);
  results.ravenCls = await p.evaluate(() => document.getElementById('islandPanel').className);
  await p.screenshot({ path: OUT + 'island-raven-' + LANG + '-' + THEME + '.png', clip: { x: 0, y: 0, width: 640, height: 240 } });
  await p.fill('#islandPanel .is-reply input', 'yes, see you');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(80);
  results.ravenReply = (await sent('ravenSend')).map(m => m.key + ':' + m.text + ':' + m.withPage);
  results.sounds = (await sent('sound')).map(m => m.name);
  await p.waitForTimeout(1600);
  // a screenshot: thumbnail, into the pocket, shell animation
  await msg({ type: 'island', kind: 'shot', path: 'C:\\Users\\k\\Pictures\\Sidearm\\shot.png', name: 'shot.png', size: 120000, thumb: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' });
  await p.waitForTimeout(150);
  results.shot = await p.evaluate(() => ({ cls: document.getElementById('islandPanel').className, thumb: !!document.querySelector('#islandPanel .is-thumb img'), fx: [...document.querySelectorAll('#islandPanel .ifx')].map(n => n.className) }));
  await p.waitForTimeout(1200);
  results.shotCleaned = await p.evaluate(() => document.querySelectorAll('.ifx').length === 0);
  await p.click('#islandPanel .is-head .is-btn.x');
  await p.waitForTimeout(100);
  // the strip's messages pop out of the island instead of the ticker
  await msg({ type: 'toast', text: 'Pinned: stays on screen while you play' });
  await p.waitForTimeout(80);
  results.toast = await p.evaluate(() => ({ pill: document.getElementById('island').textContent, ticker: document.getElementById('ticker').classList.contains('has-toast'), panel: document.getElementById('islandPanel').hidden }));
  await p.waitForTimeout(3700);
  // looks: a translate message is blue, a gesture shows its arrow; a copied link has a QR code
  await msg({ type: 'toast', text: 'This page is in Polish', look: 'translate', action: { label: 'Translate', cmd: 'translate' } });
  await p.waitForTimeout(450);
  results.looks = await p.evaluate(() => ({ pill: document.getElementById('island').className, card: !!document.querySelector('#islandPanel .is-ev.look-translate') }));
  await p.click('#islandPanel .is-acts .is-btn.main');
  await p.waitForTimeout(200);
  results.noteGone = await p.evaluate(() => !window.SidearmIsland._events().some(e => /Polish|польськ/i.test(e.title)));
  await msg({ type: 'island', kind: 'gesture', a: 'back' });
  await p.waitForTimeout(80);
  results.gesture = await p.evaluate(() => ({ cls: document.getElementById('island').className, text: document.getElementById('island').textContent, panel: document.getElementById('islandPanel').hidden }));
  await p.waitForTimeout(1700);
  await msg({ type: 'island', kind: 'copied', text: 'https://example.com/raid?day=3', cleaned: false });
  await p.waitForTimeout(400);
  await p.click('#islandPanel .is-acts .is-btn:first-child');
  await p.waitForTimeout(150);
  results.qr = await p.evaluate(() => { const svg = document.querySelector('#islandPanel .is-qr svg path'); return svg ? svg.getAttribute('d').length : 0; });
  await p.screenshot({ path: OUT + 'island-qr-' + LANG + '-' + THEME + '.png', clip: { x: 0, y: 0, width: 640, height: 400 } });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(100);

  // every animation runs and ends inside the panel; motion off: nothing runs
  results.anims = {};
  for (const a of ['morph', 'holster', 'seal', 'scroll', 'shell', 'ink', 'lock', 'crt']) {
    await p.keyboard.press('Escape');
    const extra = a !== 'morph' && a !== 'holster';
    await msg({ ...init, islandAnim: extra ? 'morph' : a, islandAnims: { ...anims, copied: a } });
    await p.waitForTimeout(60);
    if (extra) await msg({ type: 'island', kind: 'copied', text: 'https://example.com/' + a, cleaned: false });
    else await p.click('#island');
    await p.waitForTimeout(extra ? 330 : 120);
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

  // a small window: a compact panel that leaves most of the page free
  await p.keyboard.press('Escape');
  await p.evaluate(() => { document.documentElement.dataset.motion = 'full'; });
  await p.setViewportSize({ width: 460, height: 480 });
  await msg({ type: 'room', h: 480 * 2 });
  await msg(np);
  await p.waitForTimeout(300);
  await p.click('#island'); await p.waitForTimeout(450);
  results.compact = await p.evaluate(() => { const pn = document.getElementById('islandPanel'); return { cls: pn.className, w: pn.offsetWidth, h: pn.offsetHeight }; });
  await p.screenshot({ path: OUT + 'island-compact-' + LANG + '-' + THEME + '.png' });
  await browser.close();
  const r = results;
  const check = (name, ok) => { if (!ok) errors.push(name + ': ' + JSON.stringify(r[name] !== undefined ? r[name] : null)); };
  check('hiddenWhenNothing', r.hiddenWhenNothing === true);
  check('hoverStaysClosed', r.hoverStaysClosed === true);
  check('music', r.music.shown && r.music.text.includes('Night Patrol') && r.music.eq);
  check('open', r.open.visible && r.open.wider && r.open.centered);
  // the room the strip asks for holds the whole panel (on 18 Dec it was measured mid-animation, scaled down, and the panel got cut)
  check('layout', r.layout && r.layout.cut && r.layout.full >= r.open.bottom * r.open.dpr && r.layout.cut.w >= r.open.width * r.open.dpr - 1);
  check('growing', r.growing.length >= 3 && r.growing[0] < r.growing[r.growing.length - 1] && r.layout.cut.spots.length === 1 && Math.abs(r.layout.cut.spots[0].y + r.layout.cut.spots[0].h - r.open.bottom * r.open.dpr) < 1);
  check('media', JSON.stringify(r.media) === JSON.stringify(['toggle', 'volume:65', 'volume:70']));
  check('panelWhileWheel', r.panelWhileWheel.op === '1' && r.panelWhileWheel.anims === 0 && r.panelWhileWheel.vol === '70%');
  check('volPill', /70\s?%/.test(r.volPill) && /Night Patrol/.test(r.volPill));
  check('escCloses', r.escCloses === true);
  check('swipes', JSON.stringify(r.swipes) === JSON.stringify(['next', 'prev']));
  check('swipeUpHides', /is-dot/.test(r.swipeUpHides));
  check('dotBack', /is-music/.test(r.dotBack.cls) && r.dotBack.panel);
  check('newTrackBack', r.newTrackBack === true);
  check('wheel', r.wheel.includes('next') && r.wheel.includes('toggle') && r.wheel.includes('pocket'));
  check('wheelSpots', r.wheelSpots === r.wheel.length + 1);
  check('wheelBg', /rgba\(0, 0, 0, 0\)|transparent/.test(r.wheelBg));
  check('wheelPick', JSON.stringify(r.wheelPick) === JSON.stringify(['next']));
  check('wheelClosed', r.wheelClosed === true);
  for (const k of ['asksForBack', 'oldBackIgnored', 'badBackIgnored', 'frosted']) check(k, r[k] === true);
  check('two', /\btwo\b/.test(r.two));
  check('goneAgain', r.goneAgain === true);
  check('pocket', r.pocket.dropShown && r.pocket.items.length === 3 && r.pocket.items[1] === 'text:AB12CD34' && r.pocket.items[2] === 'link:https://example.com/patch-notes' && r.pocket.saved === 3);
  check('pocketOpen', JSON.stringify(r.pocketOpen) === JSON.stringify(['https://example.com/patch-notes new']));
  Object.entries(r.anims).forEach(([a, v]) => { const extra = a !== 'morph' && a !== 'holster'; if (!((!extra || v.cls.includes('ia-' + a)) && v.running && !v.sticksOut.length && v.cleaned)) errors.push('anim ' + a + ': ' + JSON.stringify(v)); });
  check('dragOut', r.dragOut.cancelled && r.dragOut.sent.length === 1 && r.dragOut.sent[0].length === 1);
  check('pocket2', JSON.stringify(r.pocket2.fetch) === JSON.stringify(['https://cdn.example.com/cat.png?w=400']) && r.pocket2.items[0] === 'link|The boss guide' && r.pocket2.items[1] === 'image|A cat|pending' && JSON.stringify(r.pocket2.saved) === JSON.stringify(['Thumb:data:image/png;']));
  check('pocketFetched', r.pocketFetched[1] === 'file|A cat');
  check('centred', Math.abs(r.centred) <= 1);
  check('volWidth', Math.abs(r.volWidth.w95 - r.volWidth.w100) < 0.5);
  check('dlGoing', r.dlGoing.open && r.dlGoing.cls.includes('is-burst') && r.dlGoing.ring && /25\s?%/.test(r.dlGoing.pill));
  check('dlDone', /patch-1\.2\.zip/.test(r.dlDone.text) && r.dlDone.inPocket === 'file:C:\\Users\\k\\Downloads\\patch-1.2.zip');
  check('dlOpen', JSON.stringify(r.dlOpen) === JSON.stringify(['open:C:\\Users\\k\\Downloads\\patch-1.2.zip']));
  check('ravenCls', /is-burst/.test(r.ravenCls));
  check('ravenReply', JSON.stringify(r.ravenReply) === JSON.stringify(['k42:yes, see you:false']));
  check('sounds', r.sounds.includes('letter'));
  check('shot', r.shot.thumb && r.shot.cls.includes('ia-shell') && r.shot.fx.some(c => /casing/.test(c)));
  check('shotCleaned', r.shotCleaned === true);
  check('looks', /look-translate/.test(r.looks.pill) && r.looks.card);
  check('noteGone', r.noteGone === true);
  check('gesture', /look-gesture/.test(r.gesture.cls) && /\u2190/.test(r.gesture.text) && r.gesture.panel);
  check('qr', r.qr > 200);
  check('toast', /Pinned|Закріплено/.test(r.toast.pill) && !r.toast.ticker && r.toast.panel);
  check('offRunning', r.offRunning === 0);
  check('compact', /compact/.test(r.compact.cls) && r.compact.w <= 340);
  console.log(JSON.stringify({ results: r, errors }, null, 1));
  process.exit(errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(2); });
