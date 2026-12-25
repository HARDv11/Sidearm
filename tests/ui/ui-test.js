const { chromium } = require('playwright-core');
const fs = require('fs');
const BASE = 'http://127.0.0.1:8765/';
const OUT = process.env.OUT || require('path').join(__dirname, 'shots') + '/';
fs.mkdirSync(OUT, { recursive: true });
const LANG = process.argv[2] || 'en';
const stub = `(() => { const L=[]; window.__posted=[]; window.chrome={webview:{postMessage:m=>window.__posted.push(m), addEventListener:(t,f)=>L.push(f)}}; window.__deliver=d=>L.forEach(f=>f({data:d})); })();`;
const rates = { date: '16.10.2026', source: 'NBU', uah: { USD: 41.47, EUR: 48.32, PLN: 11.31, GBP: 55.4 } };
const init = { type: 'init', tagline: 'Switching to your sidearm is faster than opening a browser.', hotkey: 'Alt+`', searchUrl: 'https://www.google.com/search?q={q}',
  bangs: { w: { name: 'Wikipedia (EN)', url: 'x{q}' }, y: { name: 'YouTube', url: 'x{q}' }, t: { name: 'Google Translate', url: 'x{q}' } },
  theme: 'dark', tabsPosition: 'top', lang: LANG, rates, currency: 'UAH', quickHotkey: 'Alt+Space', browserName: 'Zen', aiName: 'Claude',
  look: { accent: '', accent2: '', tint: 0, grain: 0 } };
const results = {};
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--headless=new'] });
  const errors = [];
  const ctx = await browser.newContext({ viewport: { width: 640, height: 420 }, deviceScaleFactor: 2 });
  await ctx.addInitScript(`try{localStorage.setItem('sidearm.lang', ${JSON.stringify(LANG)})}catch(e){}`);

  // ── 1. strip: tabs are patched, never rebuilt ──
  const p = await ctx.newPage(); p.on('pageerror', e => errors.push('strip: ' + e.message));
  await p.goto(BASE + 'chrome.html');
  const fav = 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16"><circle cx="8" cy="8" r="7" fill="%23d4a24c"/></svg>');
  const tabs = (blocked, title) => ({ type: 'tabs', zoom: 100, canBack: true, page: { web: true, site: 'nv.ua', blocked, adblock: true, ads: true, video: true, loadMs: 820, filterMs: 3.4, requests: 120 },
    tabs: [{ id: 1, title: title || 'Бельгія передасть Україні F-16', url: 'https://nv.ua/ukr/world', favicon: fav, active: true },
           { id: 2, title: 'arc raiders - Google Search', url: 'https://www.google.com/search?q=arc', favicon: fav }] });
  await p.evaluate(([i, t]) => { window.__sidearm.onMessage(i); window.__sidearm.onMessage(t); window.__sidearm.onMessage({ type: 'mem', mb: 214 }); }, [init, tabs(3)]);
  await p.waitForTimeout(150);
  results.flicker = await p.evaluate(async ([t1, t2, t3]) => {
    const before = [...document.querySelectorAll('#tabs .tab')];
    const imgs = before.map(t => t.querySelector('img'));
    const reloadSvg = document.querySelector('#reload svg');
    let muts = 0;
    const mo = new MutationObserver(r => { muts += r.length; });
    mo.observe(document.getElementById('tabs'), { childList: true, subtree: true, attributes: true, characterData: true });
    for (let i = 0; i < 20; i++) { t1.page.blocked = 3 + i; t1.page.requests = 120 + i; window.__sidearm.onMessage(t1); }
    await new Promise(r => setTimeout(r, 50));
    const mutsBusy = muts;
    window.__sidearm.onMessage(t2); // a title change
    await new Promise(r => setTimeout(r, 50));
    const after = [...document.querySelectorAll('#tabs .tab')];
    const sameNodes = before.every((n, i) => n === after[i]);
    const sameImgs = imgs.every((n, i) => n === after[i].querySelector('img'));
    const sameReload = reloadSvg === document.querySelector('#reload svg');
    const ttl = after[0].querySelector('.ttl').textContent;
    window.__sidearm.onMessage(t3); // tab 2 closed, tab 3 opened
    await new Promise(r => setTimeout(r, 50));
    const ids = [...document.querySelectorAll('#tabs .tab')].map(t => t.dataset.id);
    mo.disconnect();
    return { mutationsWhileBusy: mutsBusy, sameNodes, sameImgs, sameReload, ttl, idsAfterClose: ids };
  }, [tabs(3), tabs(30, 'New title'), { ...tabs(30, 'New title'), tabs: [tabs(30, 'New title').tabs[0], { id: 3, title: 'New tab', url: '' }] }]);
  await p.evaluate(t => window.__sidearm.onMessage(t), tabs(12));
  await p.evaluate(() => window.__sidearm.onMessage({ type: 'timers', now: Date.now(), list: [{ id: 1, label: 'boss', ends: Date.now() + 287000 }, { id: 2, label: '', ends: Date.now() + 900000 }] }));
  await p.waitForTimeout(200);
  await p.screenshot({ path: OUT + 'strip-timer-' + LANG + '.png', clip: { x: 0, y: 0, width: 640, height: 120 } });
  // palette: money and timer
  for (const [q, name] of [['100 usd', 'money'], ['timer 5m boss', 'timer'], ['n buy 3 fragile resin', 'note'], ['нщгегиу', 'layout']]) {
    await p.click('#bar');
    await p.fill('#q', q);
    await p.waitForTimeout(150);
    await p.screenshot({ path: OUT + 'palette-' + name + '-' + LANG + '.png', clip: { x: 0, y: 0, width: 640, height: 230 } });
  }
  await p.press('#q', 'Enter');
  results.stripTimerMsg = await p.evaluate(() => (window.__posted || []).slice(-1));
  // shield panel with Pop out
  await p.keyboard.press('Escape');
  await p.click('#shield');
  await p.waitForTimeout(150);
  await p.screenshot({ path: OUT + 'panel-' + LANG + '.png', clip: { x: 260, y: 0, width: 380, height: 420 } });
  // 1.0: Settings → Feel → Motion. A toast animates in full, not in calm or off; the tab spinner keeps turning in calm
  results.motion = await p.evaluate(() => {
    const root = document.documentElement, out = {};
    const probe = () => { const d = document.createElement('div'); d.className = 'toast'; d.textContent = 'x'; document.body.appendChild(d); const n = d.getAnimations().length; d.remove(); return n; };
    const tab = document.createElement('div'); tab.className = 'tab'; tab.innerHTML = '<span class="spin"></span>'; document.getElementById('tabs').appendChild(tab);
    for (const m of ['full', 'calm', 'off']) { root.dataset.motion = m; out[m] = probe(); out['spin_' + m] = tab.querySelector('.spin').getAnimations().length; }
    root.dataset.motion = 'off'; out.runningWhenOff = document.getAnimations().length;
    tab.remove(); root.dataset.motion = 'full';
    return out;
  });
  { const m = results.motion;
    if (!(m.full > 0 && m.calm === 0 && m.off === 0 && m.spin_calm > 0 && m.spin_off === 0 && m.runningWhenOff === 0)) errors.push('motion: ' + JSON.stringify(m)); }

  // ── 2. quick bar ──
  const q = await ctx.newPage(); q.on('pageerror', e => errors.push('quick: ' + e.message));
  await q.setViewportSize({ width: 560, height: 380 });
  await q.addInitScript(stub);
  await q.goto(BASE + 'quick.html');
  await q.evaluate(i => window.__deliver(i), init);
  await q.evaluate(() => window.__deliver({ type: 'show', ox: 280 }));
  await q.waitForTimeout(100);
  await q.screenshot({ path: OUT + 'quick-empty-' + LANG + '.png', clip: { x: 0, y: 0, width: 560, height: 120 } });
  for (const [text, name] of [['100 usd in eur', 'money'], ['w kyiv', 'bang'], ['timer 3 min respawn', 'timer'], ['2^10', 'calc'], ['нотатка код SUMMERGIFT', 'note'], ['рщнщдфи', 'layout']]) {
    await q.fill('#q', text);
    await q.waitForTimeout(80);
    const h = await q.evaluate(() => Math.ceil(document.getElementById('qb').getBoundingClientRect().height));
    await q.screenshot({ path: OUT + 'quick-' + name + '-' + LANG + '.png', clip: { x: 0, y: 0, width: 560, height: Math.min(380, h + 2) } });
  }
  await q.fill('#q', 'w kyiv'); await q.press('#q', 'Enter');
  await q.fill('#q', '2^10'); await q.press('#q', 'Enter');
  await q.waitForTimeout(500);
  await q.fill('#q', 'timer 90s'); await q.press('#q', 'Enter');
  await q.fill('#q', 'arc raiders'); await q.press('#q', 'Control+Enter');
  await q.press('#q', 'Escape');
  results.quickPosted = await q.evaluate(() => window.__posted.filter(m => m.op !== 'layout'));
  results.quickLayouts = await q.evaluate(() => window.__posted.filter(m => m.op === 'layout').map(m => m.h));

  // ── 3. settings page ──
  const s = await ctx.newPage(); s.on('pageerror', e => errors.push('settings: ' + e.message));
  await s.setViewportSize({ width: 900, height: 900 });
  await s.addInitScript(stub);
  await s.goto(BASE + 'settings.html');
  const S = { hotkey: 'Alt+`', ghostHotkey: 'Alt+G', quickHotkey: 'Alt+Space', quickBar: true, quickPosition: 'mouse', blocker: 'ublock', adblock: true,
    currency: 'UAH', translateMode: 'inplace', translateTo: 'uk', autoTranslate: 'offer', neverTranslate: 'uk, en', theme: 'dark', language: LANG, bangs: init.bangs,
    searchUrl: 'https://www.google.com/search?q={q}', opacity: 1, uiScale: 1, sendTo: 'auto', aiProvider: 'claude', claudeOpenIn: 'app', gestures: true, ghostOpacity: 0.6, accent: '#6f9bd1', accent2: '', tint: 30, grain: 0, updateCheck: true, snapEdges: true, youtubeAds: true, autoHolster: true,
    gestureLeft: 'back', gestureRight: 'forward', gestureUp: 'top', gestureDown: 'close', gestureUpDown: 'reload', gestureDownRight: 'home', gestureDownLeft: 'newTab',
    gestureCircle: 'shot', gestureCircleBack: 'draw', gestureSquare: 'popPage', gestureTriangle: 'reader', gestureCheck: 'send', gestureZ: 'ghost', gestureZigzag: 'mute',
    myGestures: JSON.stringify([{ name: LANG === 'uk' ? 'Блискавка' : 'Lightning', action: 'raven', pts: require('../../ui/shapes.js').normalize([[60, 0], [20, 50], [50, 50], [10, 100]]) }]),
    joystick: true, joystickSpeed: 6, joystickKey: 'Alt+J', shotFolder: '', downloadFolder: '', selectColor: '',
    kinoForm: 'hall', kinoScr: 'film', kinoSub: true, kinoVelvet: 'wine', kinoGap: 'curtain', kinoLight: true, aimForm: 'scope', aimSee: 'field', aimRet: 'mil', aimRcol: 'red', aimRad: 'green', aimGls: 'day', aimGap: 'shot', aimSub: true, aimSway: true, aimAwn: 'red', deckForm: 'deck', deckBody: 'black', deckBoom: 'silver', deckTable: 'wood', deckShell: 'clear', deckLab: 'art', deckVfd: 'teal', deckSub: true, deckGap: 'eject',
    ytmLook: 'shell', shForm: 'gate', shBack: 'cover', shShape: 'round', shSide: 'words', shCenter: false, shInk: 'dark', shPaper: 'cream', shDisc: 'peek', shVinyl: 'tint', shSeek: 'line', shHide: true, shSize: 100, shKeys: 'shuffle,prev,back10,play,next,like', miniLook: 'island', pillForm: 'line', pillTone: 'mica', pillSeek: 'bg', pillEnd: 'back10,eq', pillBig: true, pillEdge: false, pillLine: false, pillNext: true, pillSize: 100, back10Hotkey: '', arcForm: 'name', arcHotkey: 'Alt+Q', pulseForm: 'level', miniArc: true,
    stripForm: 'tape', stripTone: 'cover', stripSeek: 'wave', stripText: 'name', stripRound: 'soft', stripTime: true, stripThin: false, stripWide: 25, stripSize: 100, earForm: 'part', earOut: 'slim', earTone: 'cover', earSeek: 'line', earIdle: 'stay', earWind: false, earPeek: true, earKeys: 'play', earSize: 100, subsForm: 'col', subsTone: 'sh', subsInk: 'white', subsFont: 'bitter', subsAlign: 'center', subsRows: 5, subsFill: true, subsTr: false, subsGap: 'dots', subsHit: 'me', subsSize: 100, casForm: 'play', casShell: 'dark', casLabel: 'cover', casWin: 'time', casDarkKeys: false, casSound: true, casSize: 100, cmpForm: 'cube', cmpTone: 'cover', cmpPaper: 'cream', cmpBody: 'tint', cmpRing: 'seek', cmpFace: 6, cmpTurn: true, cmpSize: 100, markForm: 'spine', markTone: 'cover', markPeek: 'tips', markPaper: 'mix', markSay: 'ten', markMain: 'prev,play', markNotes: 'play,q', markSize: 100 };
  await s.evaluate(S => window.__deliver({ t: 'settings', s: S, version: '0.6.2 · Loadout', filters: 'uBlock Origin Lite: On: uBlock Origin Lite 2026.1012.1545',
    ublock: 'On: uBlock Origin Lite 2026.1012.1545', ublockOn: true, quickKeyOk: true, rates: 'NBU · 16.10.2026 · 43 currencies', wiki: 'Not installed', sites: {}, browser: { name: 'Zen', choice: 'auto' },
    update: { current: '0.8.0', latest: '0.8.1', title: 'Sidearm 0.8.1 · Resupply', notes: 'Fixed: the quick bar on two monitors.\nNew: a bigger notes box.', status: 'Sidearm 0.8.1 is out', can: true },
    folders: { shots: 'Pictures\\Sidearm', downloads: 'Downloads\\<site>' }, drawings: 7 }), S);
  await s.waitForTimeout(200);
  for (const id of ['general', 'quick', 'look', 'pages', 'search', 'translate', 'gestures', 'shots', 'feel', 'music']) {
    await s.evaluate(id => document.getElementById(id).scrollIntoView(), id);
    await s.waitForTimeout(80);
    const box = await s.evaluate(id => { const r = document.getElementById(id).getBoundingClientRect(); return { y: r.top, h: r.height }; }, id);
    await s.screenshot({ path: OUT + 'settings-' + id + '-' + LANG + '.png', clip: { x: 0, y: Math.max(0, box.y - 10), width: 900, height: Math.min(880, box.h + 20) } });
  }

  // the pill's rows, and the key that may be left out
  const sent = () => s.evaluate(() => window.__posted.filter(m => m && /^(pillEnd|back10Hotkey)$/.test(m.name || m.key)).map(m => m.value));
  const k10 = s.locator('[data-hotkey=back10Hotkey]'), none = await k10.textContent();
  await s.click('[data-multi=pillEnd] [data-v=time]'); await k10.click(); await s.keyboard.press('Alt+z'); const set10 = await k10.textContent();
  await k10.click(); await s.keyboard.press('Backspace');
  results.pill = { none, set10, cleared: await k10.textContent(), sent: await sent() };
  if (none !== results.pill.cleared || set10 !== 'Alt + Z' || JSON.stringify(results.pill.sent) !== '["eq,time","Alt+Z",""]') errors.push('pill settings: ' + JSON.stringify(results.pill));

  // ── 4. page script: in-place translation and video ──
  const w = await ctx.newPage(); w.on('pageerror', e => errors.push('inject: ' + e.message));
  await w.setViewportSize({ width: 700, height: 500 });
  await w.addInitScript(stub);
  await w.goto(BASE + 'pop.html?none=1'); // any page on the local server
  await w.evaluate(() => { document.title = 'Test'; document.body.innerHTML = '<h1>Hello world</h1><p>This is a <b>bold</b> sentence.</p><pre>code stays</pre><input value="typed"><video id="v"></video>'; });
  await w.addScriptTag({ content: fs.readFileSync(require('path').join(__dirname, '..', '..', 'ui', 'inject.js'), 'utf8').replace('/*SIDEARM_CFG*/{}', JSON.stringify({ lookup: false, adblock: false, theme: 'dark', fontBase: '' })) });
  results.inplace = await w.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    document.getElementById('v').dispatchEvent(new Event('play'));
    window.__deliver({ t: 'tr-inplace', on: true, to: 'uk' });
    await wait(20);
    const b1 = window.__posted.filter(m => m.t === 'tr-batch');
    window.__deliver({ t: 'tr-result', id: b1[0].id, texts: b1[0].texts.map(t => '[' + t.toUpperCase() + ']') });
    await wait(100);
    const translated = document.body.innerText;
    const p = document.createElement('p'); p.textContent = 'Added later'; document.body.appendChild(p);
    await wait(150);
    const b2 = window.__posted.filter(m => m.t === 'tr-batch');
    window.__deliver({ t: 'tr-inplace', on: false });
    await wait(20);
    return { video: window.__posted.some(m => m.t === 'hasvideo'), firstBatch: b1[0].texts, translated, secondBatch: b2.length > 1 ? b2[1].texts : null,
      restored: document.body.innerText, states: window.__posted.filter(m => m.t === 'tr-state') };
  });

  // ── 4b. page script: now playing (1.0) ──
  const mp = await ctx.newPage(); mp.on('pageerror', e => errors.push('media: ' + e.message));
  await mp.addInitScript(stub);
  await mp.addInitScript(fs.readFileSync(require('path').join(__dirname, '..', '..', 'ui', 'inject.js'), 'utf8').replace('/*SIDEARM_CFG*/{}', JSON.stringify({ lookup: false, adblock: false, theme: 'dark', fontBase: '' })));
  await mp.goto(BASE + 'pop.html?none=1');
  results.media = await mp.evaluate(async () => {
    const wait = ms => new Promise(r => setTimeout(r, ms));
    const out = {};
    let nexts = 0;
    // the site's own media session, set after Sidearm's script, as a real site would
    navigator.mediaSession.metadata = new MediaMetadata({ title: 'Song A', artist: 'Band', album: 'LP',
      artwork: [{ src: 'https://img.example/96.jpg', sizes: '96x96' }, { src: 'https://img.example/512.jpg', sizes: '512x512' }, { src: 'javascript:alert(1)', sizes: '9999x9999' }] });
    navigator.mediaSession.setActionHandler('nexttrack', () => { nexts++; });
    const a = document.createElement('audio'); document.body.appendChild(a);
    let paused = true, t = 12.3;
    Object.defineProperty(a, 'paused', { get: () => paused }); Object.defineProperty(a, 'duration', { get: () => 200 });
    Object.defineProperty(a, 'currentTime', { get: () => t, set: v => { t = v; } });
    a.play = () => { paused = false; a.dispatchEvent(new Event('play')); return Promise.resolve(); };
    a.pause = () => { paused = true; a.dispatchEvent(new Event('pause')); };
    const media = () => window.__posted.filter(m => m.t === 'media');
    a.play(); await wait(60);
    out.first = media().slice(-1)[0];
    window.__deliver({ t: 'media-cmd', a: 'toggle' }); await wait(200);
    out.afterToggle = media().slice(-1)[0].playing;
    window.__deliver({ t: 'media-cmd', a: 'next' }); await wait(50);
    out.nexts = nexts;
    window.__deliver({ t: 'media-cmd', a: 'seek', v: 90 }); await wait(200);
    out.seekPos = media().slice(-1)[0].pos;
    const before = media().length; a.dispatchEvent(new Event('ratechange')); await wait(400);
    out.quietRepeat = media().length === before; // nothing new: no message
    // a YouTube ad: the player swaps videos in and out; the island hears nothing until it's over
    const pl = document.createElement('div'); pl.className = 'html5-video-player ad-showing'; document.body.appendChild(pl); pl.appendChild(a);
    const n0 = media().length;
    a.pause(); a.play(); a.dispatchEvent(new Event('loadedmetadata')); await wait(500);
    out.quietInAd = media().length === n0;
    pl.classList.remove('ad-showing'); await wait(1300);
    out.afterAd = media().length > n0;
    // back without the site's own handler: past 3 s it starts over; pressed again near the start it goes back a page
    let backs = 0; const hb = history.back; history.back = () => { backs++; };
    history.pushState({}, '', location.href);
    t = 40; window.__deliver({ t: 'media-cmd', a: 'prev' }); await wait(30);
    out.prevRestart = t === 0 && backs === 0;
    t = 1.2; window.__deliver({ t: 'media-cmd', a: 'prev' }); await wait(30);
    out.prevBack = backs === 1;
    history.back = hb;
    return out;
  });
  { const m = results.media, f = m.first || {};
    if (!(f.playing && f.title === 'Song A' && f.artist === 'Band' && f.art === 'https://img.example/512.jpg' && f.dur === 200 && f.next && !f.video
      && m.afterToggle === false && m.nexts === 1 && m.seekPos === 90 && m.quietRepeat && m.quietInAd && m.afterAd && m.prevRestart && m.prevBack)) errors.push('media: ' + JSON.stringify(m)); }

  // ── 5. field manual ──
  const n = await ctx.newPage(); n.on('pageerror', e => errors.push('newtab: ' + e.message));
  await n.setViewportSize({ width: 900, height: 700 });
  await n.goto(BASE + 'newtab.html');
  await n.fill('#filter', LANG === 'uk' ? 'таймер' : 'timer');
  await n.waitForTimeout(100);
  await n.evaluate(() => window.scrollTo(0, document.querySelector('.manual').offsetTop - 10));
  await n.screenshot({ path: OUT + 'manual-timer-' + LANG + '.png' });
  await n.fill('#filter', LANG === 'uk' ? 'швидк' : 'quick');
  await n.waitForTimeout(100);
  await n.screenshot({ path: OUT + 'manual-quick-' + LANG + '.png' });
  await n.fill('#filter', LANG === 'uk' ? 'малю' : 'draw');
  await n.waitForTimeout(100);
  await n.screenshot({ path: OUT + 'manual-draw-' + LANG + '.png' });
  await n.fill('#filter', LANG === 'uk' ? 'джойстик' : 'joystick');
  await n.waitForTimeout(100);
  await n.screenshot({ path: OUT + 'manual-joystick-' + LANG + '.png' });

  // ── 6. pop.html wrapper for YouTube ──
  const v = await ctx.newPage(); v.on('pageerror', e => errors.push('pop: ' + e.message));
  await v.addInitScript(stub);
  // the test reads the iframe's address only: keep the real players out, their own scripts throw in headless Chrome
  await v.route(/^https:\/\/([a-z0-9-]+\.)*(youtube(-nocookie)?\.com|twitch\.tv)\//, r => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>player</title>' }));
  await v.goto(BASE + 'pop.html?yt=dQw4w9WgXcQ&t=42');
  results.pop = await v.evaluate(() => ({ src: document.querySelector('iframe') && document.querySelector('iframe').src, ref: document.querySelector('iframe') && document.querySelector('iframe').referrerPolicy, button: document.querySelector('.open') && document.querySelector('.open').textContent }));
  await v.goto(BASE + 'pop.html?twc=shroud');
  results.popTwitch = await v.evaluate(() => document.querySelector('iframe').src);

  results.errors = errors;
  console.log(JSON.stringify(results, null, 1));
  await browser.close();
  // run.sh only greps the "errors" line, so say what broke on stderr and fail
  if (errors.length) { console.error('page errors:\n  ' + errors.join('\n  ')); process.exitCode = 1; }
})().catch(e => { console.error(e); process.exit(1); });
