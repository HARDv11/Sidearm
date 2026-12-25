// 1.0: the start page and its Workshop (home.js, blocks.js, workshop.js): what the shell gets, dragging with a mouse and
// a finger, the seam, undo, the sheet, and that nothing sticks out in any block's style.
//   node tests/ui/home-ui-test.js en|uk [light]      (ui/ served on :8765)
const { chromium } = require('playwright-core');
const fs = require('fs');
const BASE = 'http://127.0.0.1:8765/';
const OUT = process.env.OUT || require('path').join(__dirname, 'shots') + '/';
fs.mkdirSync(OUT, { recursive: true });
const LANG = process.argv[2] || 'en', THEME = process.argv[3] || 'dark', tag = LANG + (THEME === 'dark' ? '' : '-' + THEME);
const stub = `(() => { const L=[]; window.__posted=[]; window.chrome=window.chrome||{}; window.chrome.webview={postMessage:m=>window.__posted.push(m), addEventListener:(t,f)=>L.push(f)}; window.__deliver=d=>L.forEach(f=>f({data:d})); })();`;
const now = Date.now();
const DATA = [
  { t: 'home-layout', layout: null },
  { t: 'pins', list: [{ title: 'Wikipedia', url: 'https://en.wikipedia.org/', icon: '' }, { title: 'YouTube', url: 'https://www.youtube.com/', icon: '' }, { title: 'Steam', url: 'https://store.steampowered.com/', icon: '' }] },
  { t: 'notes', text: '[24.12 21:10] 4471\nQuince jam' },
  { t: 'raven-home', raven: { on: true, title: 'Raven', requests: 0, total: 3, list: [{ key: 'a', name: 'Fox', av: 4, unread: 2, at: now - 6e5, text: 'Raid at nine?' }, { key: 'b', name: 'Owl', av: 1, unread: 1, at: now - 36e5, text: 'Sent you the map' }] } },
  { t: 'drawings', total: 0, list: [] },
  { t: 'home-now', now: { on: true, playing: true, title: 'A song with quite a long name for a narrow block', artist: 'Somebody', dur: 214, pos: 92, next: true, prev: true, rate: 1 } },
  { t: 'home-timers', list: [{ id: 7, label: 'Boss', ends: now + 287e3, secs: 600 }] }];
let good = 0; const bad = [];
const ok = (c, what) => { if (c) good++; else bad.push(what); };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--headless=new'] });
  async function page(o) {
    const ctx = await browser.newContext({ viewport: { width: o.w, height: o.h }, deviceScaleFactor: 1.5, hasTouch: !!o.touch, isMobile: !!o.touch });
    await ctx.addInitScript(`try{localStorage.setItem('sidearm.lang','${LANG}');localStorage.setItem('sidearm.theme','${THEME}')}catch(e){}`);
    await ctx.addInitScript(stub);
    const p = await ctx.newPage(); p.on('pageerror', e => bad.push('error on the page: ' + e.message));
    await p.goto(BASE + 'newtab.html');
    for (const d of DATA) await p.evaluate(x => window.__deliver(x), d);
    await p.waitForTimeout(150);
    return p;
  }
  const rows = p => p.evaluate(() => SidearmHome.layout().rows.map(r => r.b.join('+') + (r.r && r.r !== 50 ? '@' + r.r : '')).join(' '));
  const posted = (p, t) => p.evaluate(t => window.__posted.filter(m => m.t === t), t);
  const box = (p, id) => p.locator('.home .cell[data-id="' + id + '"] .ws-over').boundingBox();
  const shot = (p, n) => p.screenshot({ path: OUT + 'home-' + n + '-' + tag + '.png' });

  // ── a mouse, the usual window ──
  const p = await page({ w: 520, h: 720 });
  ok((await posted(p, 'home-get')).length === 1, 'asks the shell once');
  ok(await rows(p) === 'emblem pins raven notes', 'nothing saved: the page as it always was');
  ok(!await p.evaluate(() => !!window.SidearmWorkshop), 'the editor is not loaded until it is needed');
  await shot(p, 'classic');
  await p.keyboard.press('e'); await p.waitForSelector('.ws'); await p.waitForTimeout(300);
  await shot(p, 'edit');
  ok((await posted(p, 'home-layout-set')).length === 0, 'opening the editor saves nothing');
  let a = await box(p, 'raven'), b = await box(p, 'pins');
  await p.mouse.move(a.x + 100, a.y + 20); await p.mouse.down(); await p.mouse.move(b.x + b.width * .85, b.y + 50, { steps: 12 }); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelectorAll('.hrow')[1].querySelectorAll('.cell').length) === 2, 'the others make room while it is in the hand');
  await shot(p, 'drag');
  await p.mouse.up(); await p.waitForTimeout(500);
  ok(await rows(p) === 'emblem pins+raven notes', 'dropped at the right side: side by side, got ' + await rows(p));
  ok((await posted(p, 'home-layout-set')).length === 1, 'and saved once');
  const s = await p.locator('.ws-seam').boundingBox();
  await p.mouse.move(s.x + s.width / 2, s.y + s.height / 2); await p.mouse.down(); await p.mouse.move(s.x - 90, s.y + s.height / 2, { steps: 5 }); await p.mouse.up();
  ok(await rows(p) === 'emblem pins+raven@33 notes', 'the seam goes to a third, got ' + await rows(p));
  await p.keyboard.press('Control+z'); await p.keyboard.press('Control+z');
  ok(await rows(p) === 'emblem pins raven notes', 'two undos, got ' + await rows(p));
  await p.keyboard.press('Control+y'); ok(await rows(p) === 'emblem pins+raven notes', 'redo');
  await p.keyboard.press('Control+z');
  // onto the sheet = put away; Esc in the middle = as it was
  a = await box(p, 'pins'); const sh = await p.locator('.ws').boundingBox();
  await p.mouse.move(a.x + 60, a.y + 40); await p.mouse.down(); await p.mouse.move(260, sh.y + 80, { steps: 10 }); await p.waitForTimeout(150); await shot(p, 'away');
  await p.keyboard.press('Escape'); await p.mouse.up(); await p.waitForTimeout(250);
  ok(await rows(p) === 'emblem pins raven notes' && await p.locator('.ws').count() === 1, 'Esc puts the block back and leaves the editor open, got ' + await rows(p));
  a = await box(p, 'pins');
  await p.mouse.move(a.x + 60, a.y + 40); await p.mouse.down(); await p.mouse.move(260, sh.y + 80, { steps: 10 }); await p.waitForTimeout(150); await p.mouse.up(); await p.waitForTimeout(250);
  ok(await rows(p) === 'emblem raven notes', 'let go over the sheet: put away, got ' + await rows(p));
  ok(await p.locator('.ws-ghost').count() === 0, 'nothing is left in the hand');
  // a new block from the sheet
  await p.evaluate(() => { const b = document.querySelector('.ws-back'); if (b.offsetParent) b.click(); });
  await p.click('.ws-tabs [data-tab=blocks]'); await p.waitForTimeout(200); await shot(p, 'blocks');
  const k = await p.locator('.ws-card[data-type=clock] .ws-pic').boundingBox();
  await p.mouse.move(k.x + 30, k.y + 30); await p.mouse.down(); await p.mouse.move(k.x + 32, k.y - 60, { steps: 4 }); await p.mouse.move(260, 60, { steps: 12 }); await p.waitForTimeout(250); await p.mouse.up(); await p.waitForTimeout(300);
  ok(/^clock emblem/.test(await rows(p)), 'the clock dragged to the top, got ' + await rows(p));
  // styles: a look under the pointer isn't kept, a click is
  const n0 = (await posted(p, 'home-layout-set')).length, card = p.locator('.ws-card').nth(1);
  await card.hover(); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelector('.cell[data-id=clock]').dataset.style) === 'dial', 'the dial shows while the pointer is on it');
  await p.mouse.move(260, 200); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.querySelector('.cell[data-id=clock]').dataset.style) === 'digits', 'and goes when it leaves');
  await card.click(); await p.waitForTimeout(500);
  ok(await p.evaluate(() => SidearmHome.layout().blocks.clock.style) === 'dial' && (await posted(p, 'home-layout-set')).length > n0, 'a click keeps it');
  ok(await p.locator('.ws.on-block').count() === 1, 'and the block stays picked, so another style can be tried');
  await shot(p, 'block');
  // the keyboard
  await p.focus('.cell[data-id=clock] .ws-over'); await p.keyboard.press('ArrowDown'); ok(/^emblem clock/.test(await rows(p)), 'an arrow moves it, got ' + await rows(p));
  await p.keyboard.press('Delete'); ok(!/clock/.test(await rows(p)), 'Delete puts it away');
  for (const t of ['layout', 'look', 'fonts', 'theme']) { await p.evaluate(() => { const b = document.querySelector('.ws-back'); if (b.offsetParent) b.click(); }); await p.click('.ws-tabs [data-tab=' + t + ']'); await p.waitForTimeout(150); await shot(p, 'sheet-' + t);
    ok(await p.evaluate(() => document.querySelector('.ws').scrollWidth <= innerWidth), 'the sheet fits: ' + t); }
  if (LANG === 'uk') {
    const left = await p.evaluate(() => { const T = SidearmI18n.T, out = []; const say = s => { if (s && !/[а-яіїєґ]/i.test(T(s)) && /[a-z]{3}/i.test(s)) out.push(s); };
      Object.values(SidearmBlocks.all).forEach(d => { say(d.name); say(d.about); d.styles.forEach(x => say(x[1])); d.opts.forEach(x => say(x[1])); }); return out; });
    ok(!left.length, 'not in Ukrainian: ' + left.join(', '));
  }
  await p.keyboard.press('Escape'); ok(await p.locator('.ws').count() === 0 && await p.locator('#edit').isVisible(), 'Esc closes the editor');

  // ── what blocks do ──
  await p.evaluate(() => SidearmHome.commit(SidearmLayout.preset('cockpit'))); await p.waitForTimeout(300); await shot(p, 'cockpit');
  await p.fill('.b-search input', 'quince jam'); await p.press('.b-search input', 'Enter');
  const run = await posted(p, 'home-run'); ok(run.length === 1 && run[0].text === 'quince jam', 'the search goes to the command bar');
  await p.click('.b-now .main'); ok((await posted(p, 'home-media'))[0].a === 'toggle', 'pause');
  await p.click('.b-timers .chip'); const tm = await posted(p, 'home-timer'); ok(tm.length === 1 && tm[0].seconds === 300, 'a five-minute timer');
  await p.click('.b-timers .x'); ok((await posted(p, 'home-timer'))[1].id === 7, 'and one stopped');
  await p.evaluate(() => window.__deliver({ t: 'home-layout', layout: { v: 1, rows: [{ b: ['notes'] }, { b: ['nosuchblock'] }], blocks: {}, look: {} } })); await p.waitForTimeout(100);
  ok(await rows(p) === 'notes', 'another start page changed it: this one follows, unknown blocks are skipped');

  // ── every style of every block, wide, half and a third, at three widths ──
  for (const w of [380, 520, 1100]) {
    await p.setViewportSize({ width: w, height: 720 });
    const out = await p.evaluate(async () => {
      const L = SidearmLayout, B = SidearmBlocks, bad = [];
      for (const t of B.order) for (const st of B.all[t].styles) for (const how of [1, 50, 33]) {
        if (how !== 1 && B.all[t].solo) continue;
        const mate = t === 'notes' ? 'clock' : 'notes';
        SidearmHome.commit(L.clean({ v: 1, rows: [how === 1 ? { b: [t] } : { b: [t, mate], r: how }], blocks: { [t]: { style: st[0] } }, look: {} }, B.all));
        document.querySelectorAll('.home .cell').forEach(c => c.getAnimations().forEach(a => a.finish()));
        await new Promise(r => requestAnimationFrame(r));
        const c = document.querySelector('.home .cell[data-id=' + t + ']').firstElementChild, r = c.getBoundingClientRect(), what = t + ' ' + st[0] + ' ' + how;
        if (document.documentElement.scrollWidth > innerWidth) bad.push(what + ': the page scrolls sideways');
        c.querySelectorAll('button, input, h2, h3, time, .nm, .nw-title, .ck-date, svg').forEach(n => { const q = n.getBoundingClientRect(); if (q.width && (q.right > r.right + 3 || q.left < r.left - 3)) bad.push(what + ': ' + (n.className.baseVal || n.className || n.tagName) + ' sticks out'); });
        c.querySelectorAll('.nw-title').forEach(n => { if (n.getBoundingClientRect().width < 60) bad.push(what + ': the title is squeezed'); });
      }
      return bad;
    });
    ok(!out.length, w + ' px: ' + out.slice(0, 12).join('; '));
  }

  // ── a finger, a phone-sized window ──
  const f = await page({ w: 390, h: 780, touch: true }), cdp = await f.context().newCDPSession(f);
  const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const go = async (x, y, X, Y, wait) => { await touch('touchStart', x, y); if (wait) await f.waitForTimeout(wait); for (let i = 1; i <= 12; i++) { await touch('touchMove', x + (X - x) * i / 12, y + (Y - y) * i / 12); await f.waitForTimeout(16); } await f.waitForTimeout(200); };
  await f.tap('#edit'); await f.waitForSelector('.ws'); await f.waitForTimeout(300);
  a = await box(f, 'pins'); b = await box(f, 'emblem');
  const grip = await f.locator('.home .cell[data-id=pins] .ws-grip').boundingBox();
  await go(grip.x + grip.width / 2, grip.y + grip.height / 2, b.x + b.width / 2, b.y + 30); await shot(f, 'finger'); await touch('touchEnd'); await f.waitForTimeout(300);
  ok(/^pins emblem/.test(await rows(f)), 'a finger on the grip moves it at once, got ' + await rows(f));
  a = await box(f, 'emblem');
  await go(a.x + a.width / 2, a.y + 60, a.x + a.width / 2, 40, 400); await touch('touchEnd'); await f.waitForTimeout(300);
  ok(/^emblem pins/.test(await rows(f)), 'a hold on the block lifts it too, got ' + await rows(f));
  const y0 = await f.evaluate(() => scrollY); a = await box(f, 'pins');
  await go(a.x + 60, 420, a.x + 60, 180); await touch('touchEnd'); await f.waitForTimeout(400);
  ok(/^emblem pins/.test(await rows(f)) && await f.evaluate(() => scrollY) > y0, 'a quick swipe only scrolls');
  await shot(f, 'phone');

  // ── no motion ──
  const m = await page({ w: 520, h: 720 }); await m.evaluate(() => { document.documentElement.dataset.motion = 'off'; });
  await m.click('#edit'); await m.waitForSelector('.ws'); a = await box(m, 'raven');
  await m.mouse.move(a.x + 100, a.y + 20); await m.mouse.down(); await m.mouse.move(a.x + 100, 40, { steps: 10 }); await m.waitForTimeout(100);
  ok(await m.evaluate(() => [...document.querySelectorAll('.home .cell')].every(c => !c.getAnimations().length)), 'motion off: blocks change places without gliding');
  await m.mouse.up(); await m.waitForTimeout(100); ok(/^raven/.test(await rows(m)), 'and dragging works, got ' + await rows(m));
  await browser.close();
  bad.forEach(x => console.log('FAIL ' + x));
  console.log(good + ' passed, ' + bad.length + ' failed (start page and Workshop, ' + tag + ')');
  process.exit(bad.length ? 1 : 0);
})().catch(e => { console.log('FAIL', e.message); process.exit(1); });
