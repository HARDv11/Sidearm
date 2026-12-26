// 1.0: the looks of Sidearm's screens (screens.js): the settings page as a list, a console, a bag, a dial and a lock.
//   node tests/ui/screens-ui-test.js en|uk [medieval|military]      (ui/ served on :8765)
const { chromium } = require('playwright-core');
const path = require('path'), fs = require('fs');
const BASE = 'http://127.0.0.1:8765/', OUT = process.env.OUT || path.join(__dirname, 'shots') + '/';
fs.mkdirSync(OUT, { recursive: true });
const LANG = process.argv[2] || 'en', SKIN = process.argv[3] || 'alpha', tag = LANG + (SKIN === 'alpha' ? '' : '-' + SKIN);
const stub = `(() => { const L=[]; window.__posted=[]; window.chrome=window.chrome||{}; window.chrome.webview={postMessage:m=>window.__posted.push(m), addEventListener:(t,f)=>L.push(f)}; window.__deliver=d=>L.forEach(f=>f({data:d})); })();`;
const S = { hotkey: 'Alt+`', ghostHotkey: 'Alt+G', quickHotkey: 'Alt+Space', autoHolster: true, theme: 'dark', tabsPosition: 'top', language: LANG, raven: true, tint: 30, grain: 0, tone: 0, accent: '', accent2: '', sounds: true, soundVolume: 60, motion: 'auto',
  searchUrl: 'https://www.google.com/search?q={q}', currency: 'UAH', translateTo: 'uk', autoTranslate: 'offer', gestures: true, bangs: { w: { name: 'Wikipedia', url: 'https://en.wikipedia.org/w/index.php?search={q}' } }, miniLook: 'none', ytmLook: 'own' };
let good = 0; const bad = [], ok = (c, what) => { if (c) good++; else bad.push(what); };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--headless=new'] });
  async function settings(look, o = {}) {
    const ctx = await browser.newContext({ viewport: { width: o.w || 520, height: o.h || 720 }, hasTouch: !!o.touch, isMobile: !!o.touch });
    await ctx.addInitScript(`try{if(!localStorage.getItem('sidearm.lang')){localStorage.setItem('sidearm.lang','${LANG}');localStorage.setItem('sidearm.theme','dark');${SKIN === 'alpha' ? '' : `localStorage.setItem('sidearm.skin','${SKIN}');`}localStorage.setItem('sidearm.screens','${look ? 'settings:' + look : ''}')}}catch(e){}`);
    await ctx.addInitScript(stub);
    const p = await ctx.newPage(); p.on('pageerror', e => bad.push(look + ', error on the page: ' + e.message));
    await p.goto(BASE + 'settings.html' + (o.hash ? '#' + o.hash : ''));
    // the shell keeps what it's told and answers with the whole of it, as src/MainForm.Pages.cs does
    await p.evaluate(S => { window.__say = () => window.__deliver({ t: 'settings', s: S, version: '1.0', raven: { title: 'Raven', friends: 2 }, sites: {} }); const post = window.chrome.webview.postMessage; window.chrome.webview.postMessage = m => { post(m); if (m.t === 'settings-set' && m.key !== 'screens') { S[m.key] = m.value; setTimeout(window.__say, 5); } }; window.__say(); }, S);
    await p.waitForTimeout(250); return p;
  }
  const sent = (p, key) => p.evaluate(key => window.__posted.filter(m => m.t === 'settings-set' && m.key === key).map(m => m.value), key);
  const shown = p => p.evaluate(() => [...document.querySelectorAll('.s-main > section')].filter(s => s.offsetHeight).map(s => s.id).join());
  const shot = (p, n) => p.screenshot({ path: OUT + 'screens-' + n + '-' + tag + '.png' });

  // ── the list, and the button that picks a look ──
  let p = await settings('list'); ok((await shown(p)).split(',').length === 19 && await p.locator('.sl-stage').count() === 0, 'the list shows every section');
  await p.click('.scr-btn'); ok(await p.locator('.scr-box button').count() === 5, 'five looks to pick from'); await shot(p, 'picker');
  await p.hover('.scr-box [data-look=ring]'); await p.waitForTimeout(100); ok(await p.locator('.sl-disc').count() === 1 && !(await sent(p, 'screens')).length, 'the pointer tries a look on');
  await p.mouse.move(60, 500); await p.waitForTimeout(100); ok(await p.locator('.sl-disc').count() === 0, 'and takes it off');
  await p.click('.scr-box [data-look=lock]'); ok((await sent(p, 'screens')).join() === 'settings:lock' && await p.evaluate(() => localStorage.getItem('sidearm.screens')) === 'settings:lock', 'a click keeps it');
  await p.keyboard.press('Escape'); ok(await p.locator('.scr-box').count() === 0 && await p.locator('.sl-lock').count() === 1, 'Esc closes the panel and leaves the look');
  const usual = SKIN === 'military' ? 'console' : 'list';
  await p.click('.scr-btn'); await p.click('.scr-box [data-look=' + usual + ']'); ok((await sent(p, 'screens')).pop() === '', 'the theme\'s own look is not kept as yours'); await p.context().close();
  p = await settings(''); ok(await p.evaluate(() => document.documentElement.dataset.look) === usual, 'nothing picked: the look the theme brings'); await p.context().close();

  // ── the bag ──
  p = await settings('inventory', { hash: 'search' }); ok(await shown(p) === 'search' && await p.evaluate(() => scrollY) === 0, 'a link to a section opens it, got ' + await shown(p));
  await p.click('.sl-cell >> nth=11'); ok(await shown(p) === 'feel' && await p.evaluate(() => location.hash) === '#feel', 'a cell opens its section'); await shot(p, 'inventory');
  await p.keyboard.press('ArrowUp'); ok(await shown(p) === (await p.evaluate(() => getComputedStyle(document.querySelector('.sl-bag')).gridTemplateColumns.split(' ').length) === 6 ? 'pages' : 'quick'), 'arrows go between the cells, got ' + await shown(p));
  await p.evaluate(() => { location.hash = '#raven'; }); await p.waitForTimeout(80); ok(await shown(p) === 'raven', 'so does a link from elsewhere'); await p.context().close();

  // ── the dial ──
  p = await settings('ring'); let b = await p.locator('.sl-disc').boundingBox(), cx = b.x + b.width / 2, cy = b.y + b.height / 2, at = d => [cx + Math.sin(d * Math.PI / 180) * 157, cy - Math.cos(d * Math.PI / 180) * 157];
  await p.mouse.move(...at(40)); await p.mouse.down(); for (let d = 40; d >= -21; d -= 4) await p.mouse.move(...at(d)); await p.mouse.up(); await p.waitForTimeout(350);
  ok(await shown(p) === 'look', 'turned by three places, got ' + await shown(p)); await shot(p, 'ring');
  ok(await p.evaluate(() => { const r = document.querySelector('.sl-spot.on').getBoundingClientRect(), d = document.querySelector('.sl-disc').getBoundingClientRect(); return Math.abs(r.left + r.width / 2 - d.left - d.width / 2) < 1.5; }), 'and it stops right under the hand');
  await p.mouse.move(cx, cy - 157); await p.mouse.wheel(0, 100); await p.waitForTimeout(60); ok(await shown(p) === 'search', 'the wheel, got ' + await shown(p));
  await p.focus('.sl-ring[role=slider]'); for (let i = 0; i < 5; i++) await p.keyboard.press('ArrowLeft'); ok(await shown(p) === 'advanced', 'left past the first one: the last, got ' + await shown(p));
  await p.waitForTimeout(350); await p.mouse.click(...at(20)); ok(await shown(p) === 'general', 'a click on a neighbour'); await p.context().close();

  // ── the lock ──
  p = await settings('lock', { hash: 'general' }); const drum = i => p.locator('.sl-drum >> nth=' + i), cur = () => p.evaluate(() => [...document.querySelectorAll('.s-main .sl-cur')].map(n => n.querySelector('b').firstChild.nodeValue).join());
  await drum(1).focus(); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(700);
  ok(await p.evaluate(() => document.querySelector('.sl-cur [data-bool]').dataset.bool) === 'autoHolster', 'the second drum picks a setting, got ' + await cur());
  ok(await p.evaluate(() => [...document.querySelector('#general').children].filter(n => n.offsetHeight > 2).length) === 1, 'and only that one is under the lock');
  await drum(2).focus(); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(700); ok((await sent(p, 'autoHolster')).join() === 'false', 'the third one changes it, got ' + await sent(p, 'autoHolster')); await shot(p, 'lock');
  await p.click('.sl-cur .sw'); await p.waitForTimeout(500); ok(await drum(2).evaluate(d => Math.round(d.scrollTop / 36)) === 0, 'and turns by itself when the switch is pressed');
  b = await drum(0).boundingBox(); await p.mouse.move(b.x + 40, b.y + 120); await p.mouse.down(); await p.mouse.move(b.x + 40, b.y + 120 - 36 * 3, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(700);
  ok(await shown(p) === 'look', 'a drum pulled with the mouse, got ' + await shown(p)); await p.context().close();

  // ── the console ──
  p = await settings('console', { hash: 'feel' }); await p.waitForTimeout(100);
  ok(await shown(p) === 'feel', 'one section at a time'); const sw = p.locator('[data-bool=sounds] .sw'); await sw.hover();
  ok(await p.evaluate(() => { const l = document.querySelector('.sl-lcd'), r = document.querySelector('[data-bool=sounds]').closest('.s-row'); return l.querySelector('b').textContent === r.querySelector('b').textContent && l.querySelector('p').textContent === r.querySelector('small').textContent; }), 'the small screen says what is under the pointer');
  await sw.click(); await p.waitForTimeout(60); ok((await sent(p, 'sounds')).join() === 'false', 'a lever'); await p.click('[data-bool=sounds] .sw'); await p.waitForTimeout(60);
  const knob = p.locator('.s-row:has([data-range=soundVolume]) .sl-knob'); await knob.scrollIntoViewIfNeeded(); b = await knob.boundingBox();
  await p.mouse.move(b.x + 36, b.y + 36); await p.mouse.down(); await p.mouse.move(b.x + 36, b.y - 12, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(80);
  const vol = await sent(p, 'soundVolume'); ok(vol.length >= 1 && +vol[vol.length - 1] === 90, 'a knob goes up by a third of its way, got ' + JSON.stringify(vol)); await shot(p, 'console');
  await p.click('.scr-btn'); await p.click('.scr-box [data-look=list]'); ok(await p.locator('.sl-knob, .sl-wide, .sl-under').count() === 0, 'back to the list: the sliders are sliders again'); await p.context().close();

  // ── every section of every look, at three widths ──
  for (const look of ['console', 'inventory', 'ring', 'lock']) for (const w of [380, 520, 1100]) {
    p = await settings(look, { w });
    const out = await p.evaluate(async () => { const bad = [], ids = [...document.querySelectorAll('.s-main > section')].map(s => s.id);
      for (const id of ids) { location.hash = '#' + id; await new Promise(r => setTimeout(r, 30));
        if (document.documentElement.scrollWidth > innerWidth) bad.push(id + ' scrolls sideways');
        const s = document.getElementById(id); if (!s.offsetHeight) { bad.push(id + ' is not there'); continue; }
        s.querySelectorAll('button, select, input:not(.sl-under, [type=color]), .sl-knob, .s-seg').forEach(n => { const q = n.getBoundingClientRect(), box = (n.closest('.s-row') || s).getBoundingClientRect(); if (q.width && !n.closest('table') && (q.right > box.right + 2 || q.left < box.left - 2)) bad.push(id + ': ' + (n.id || n.className || n.tagName) + ' sticks out'); }); }
      return bad; });
    ok(!out.length, look + ' ' + w + ' px: ' + out.slice(0, 8).join('; ')); await p.context().close();
  }

  // ── a finger ──
  p = await settings('lock', { w: 390, h: 780, touch: true }); const cdp = await p.context().newCDPSession(p), touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  b = await drum(0).boundingBox(); await touch('touchStart', b.x + 40, b.y + 130); for (let i = 1; i <= 10; i++) { await touch('touchMove', b.x + 40, b.y + 130 - i * 9); await p.waitForTimeout(16); } await p.waitForTimeout(120); await touch('touchEnd'); await p.waitForTimeout(900);
  ok(/^(raven|quick|look)$/.test(await shown(p)), 'a finger turns a drum, got ' + await shown(p)); await shot(p, 'phone'); await p.context().close();
  await browser.close();
  bad.forEach(x => console.log('FAIL ' + x)); console.log(good + ' passed, ' + bad.length + ' failed (screens, ' + tag + ')'); process.exit(bad.length ? 1 : 0);
})();
