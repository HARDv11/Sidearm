// 1.0: the looks of the command bar's list and of the quick bar (search-looks.js).   node tests/ui/search-looks-ui-test.js en|uk [medieval|military]
// ui/ is served on :8765, as for the other UI tests.
const { chromium } = require('playwright-core'), path = require('path'), fs = require('fs');
const LANG = process.argv[2] || 'en', SKIN = process.argv[3] || '', UK = LANG === 'uk', OUT = (process.env.OUT || path.join(__dirname, 'shots')) + '/'; fs.mkdirSync(OUT, { recursive: true });
const init = { type: 'init', tagline: '', hotkey: 'Alt+`', searchUrl: 'https://www.google.com/search?q={q}', bangs: { w: { name: 'Wikipedia', url: 'https://w/{q}' }, y: { name: 'YouTube', url: 'https://y/{q}' }, t: { name: 'Google Translate', url: 'https://t/{q}' } },
  theme: 'dark', skin: SKIN, tabsPosition: 'top', lang: LANG, rates: { date: '16.10.2026', source: 'NBU', uah: { USD: 41.47, EUR: 48.32 } }, currency: 'UAH', browserName: 'Zen', look: { accent: '', accent2: '', tint: 0, grain: 0 } };
const tabs = { type: 'tabs', zoom: 100, canBack: true, page: { web: true, site: 'nv.ua', blocked: 3, adblock: true, ads: true }, tabs: [{ id: 1, title: 'Стаття', url: 'https://nv.ua/a', active: true }] };
let good = 0, bad = 0; const ok = (c, what) => { if (c) good++; else { bad++; console.log('FAIL ' + what); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--headless=new'] });
  async function open(page, look, w, h, dpr) {
    const c = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: dpr || 1 });
    await c.addInitScript(`try{if(!localStorage.getItem('sidearm.lang')){localStorage.setItem('sidearm.lang','${LANG}');localStorage.setItem('sidearm.recent.v1','["arc raiders","kyiv metro","борщ"]')}}catch(e){}`);
    await c.addInitScript(`(() => { const L=[]; window.__posted=[]; window.chrome=window.chrome||{}; window.chrome.webview={postMessage:m=>window.__posted.push(JSON.parse(JSON.stringify(m))), addEventListener:(t,f)=>L.push(f)}; window.__deliver=d=>L.forEach(f=>f({data:d})); })();`);
    const p = await c.newPage(); p.on('pageerror', e => ok(false, page + ' ' + look + ': ' + e.message)); await p.goto('http://127.0.0.1:8765/' + page + '.html');
    await p.evaluate(([i, t, s, h]) => { __deliver({ ...i, screens: s }); if (location.pathname.includes('chrome')) { __deliver({ type: 'room', h }); __deliver(t); __deliver({ type: 'raven-friends', list: [{ key: 'a', name: 'Оля', av: 4 }, { key: 'b', name: 'Лис', av: 1 }] }); } else __deliver({ type: 'show', ox: 200 });
      __deliver({ type: 'clips', list: [{ id: 5, kind: 'text', text: 'SUMMERGIFT', chars: 10, at: '12:31' }] }); }, [init, tabs, look ? 'search:' + look : '', Math.round(h * (dpr || 1))]);
    await p.waitForTimeout(150); return p;
  }
  const posted = (p, f) => p.evaluate(f => window.__posted.filter(new Function('m', 'return ' + f)), f);
  const foreign = p => p.evaluate(() => { const w = document.createTreeWalker(document.querySelector('.sk') || document.body, NodeFilter.SHOW_TEXT), o = []; while (w.nextNode()) { const n = w.currentNode; if (/[A-Za-z]{3}/.test(n.data.replace(/Enter|Shift|Ctrl|Tab|Google|YouTube|Wikipedia|Translate|Zen|UAH|USD|SUMMERGIFT|arc( raiders)?|kyiv( metro)?|https?:\S+|nv\.ua/g, '')) && !n.parentElement.closest('[data-raw], script, style')) o.push(n.data); } return o; });
  const TYPED = ['', '100 usd', '2^10', '5 ft in cm', 'timer 5m бос', 'n купити хліб', 'arc', 'w kyiv', 'w', 'cb ', '@', '@оля гоу', 'nv.ua'];

  // ── the strip: every look, every kind of answer, three sizes ──
  for (const look of ['card', 'fan', 'cmd']) for (const [w, h, dpr] of [[380, 320, 1], [520, 720, 1.25], [1100, 700, 1]]) {
    const p = await open('chrome', look, w, h, dpr), tag = 'strip ' + look + ' ' + w; await p.click('#bar', { position: { x: 80, y: 15 } });
    for (const q of TYPED) {
      await p.fill('#q', q); if (q === '') await p.press('#q', 'ArrowDown'); await p.waitForTimeout(40);
      const m = (await posted(p, "m.type === 'layout'")).pop(), W = Math.ceil(w * dpr), H = Math.ceil(h * dpr);
      ok(m.cut && m.cut.spots && m.cut.spots.length && m.cut.spots.length <= 16 && m.cut.spots.every(s => s.x >= 0 && s.y >= m.chrome - 1 && s.w > 0 && s.x + s.w <= W && s.y + s.h <= H && s.y + s.h <= m.full), tag + ' “' + q + '”: its boxes are inside the window, got ' + JSON.stringify(m.cut && m.cut.spots.slice(0, 2)) + ' of ' + W + '×' + H);
      const over = await p.evaluate(() => { const o = []; document.querySelectorAll('.sk-hero, .sk-foot, .sk-status, .sk-ln').forEach(n => { const box = n.closest('[data-spot]').getBoundingClientRect(), r = n.getBoundingClientRect(); if (r.left < box.left - 1 || r.right > box.right + 1) o.push(n.className); }); return o; }); ok(!over.length, tag + ' “' + q + '”: nothing sticks out, got ' + over);
      if (UK) { const f = await foreign(p); ok(!f.length, tag + ' “' + q + '”: all in Ukrainian, left: ' + f.join(' | ')); }
      if (q === '100 usd' || q === 'arc') await p.screenshot({ path: OUT + 'search-' + look + '-' + w + '-' + (q === 'arc' ? 'web' : 'money') + '-' + LANG + (SKIN && '-' + SKIN) + '.png' });
    }
    await p.context().close();
  }
  // ── what makes them work ──
  let p = await open('chrome', 'cmd', 520, 720); await p.evaluate(() => __deliver({ type: 'focusBar' })); await p.waitForTimeout(80);
  const bar = () => p.evaluate(() => Math.round(document.getElementById('bar').getBoundingClientRect().top)); ok(await bar() > 600, 'command line: the bar is down in the console, got ' + await bar());
  ok(await p.textContent('#barAway') === 'https://nv.ua/a', 'the strip keeps the address'); await p.fill('#q', '2^10'); await p.press('#q', 'Enter'); await p.waitForTimeout(60);
  ok((await posted(p, "m.type === 'copy'")).map(m => m.text).join() === '1024' && await p.inputValue('#q') === '' && (await p.textContent('.sk-past')).replace(/\s/g, '') === '2^101024', 'Enter copies a sum, keeps it above and is ready for the next');
  await p.fill('#q', UK ? ':онов' : ':rel'); await p.press('#q', 'Enter'); await p.waitForTimeout(60); ok((await posted(p, "m.type === 'nav'")).map(m => m.op).join() === 'reload', 'a command'); ok(await bar() < 60, 'and the bar is back in the strip, got ' + await bar());
  await p.click('#bar', { position: { x: 80, y: 15 } }); await p.fill('#q', ':qqq'); await p.press('#q', 'Enter'); ok(!(await posted(p, "m.type === 'navigate'")).length, 'no such command: nothing opens');
  await p.fill('#q', 'w'); await p.press('#q', 'ArrowUp'); ok(await p.evaluate(() => document.querySelector('.sk-ln.sel').dataset.i) === '1', 'the arrow up goes up'); await p.fill('#q', 'arc'); await p.press('#q', 'Enter'); ok((await posted(p, "m.type === 'navigate'")).pop().url.endsWith('q=arc'), 'Enter opens'); await p.context().close();
  p = await open('chrome', 'fan', 520, 720); await p.click('#bar', { position: { x: 80, y: 15 } }); ok(await p.locator('.sk-petal').count() === 6, 'the fan opens with the bar'); await p.click('.sk-petal[data-act=raven]'); ok((await posted(p, "m.type === 'cmd'")).map(m => m.name).join() === 'raven' && await p.locator('#palette').isHidden(), 'a petal does its job and the fan closes');
  await p.click('#bar', { position: { x: 80, y: 15 } }); await p.click('.sk-petal[data-act=pin]'); ok((await posted(p, "m.type === 'pin'")).length === 1, 'pin'); await p.click('.sk-hub'); ok(await p.locator('#palette').isHidden(), 'the round button closes it'); await p.context().close();
  p = await open('chrome', 'card', 520, 720); await p.evaluate(() => __deliver({ type: 'focusBar' })); ok(await p.locator('#palette').isHidden(), 'the card waits until you type'); await p.fill('#q', ''); await p.press('#q', 'ArrowDown'); await p.click('.sk-row.recent'); ok((await posted(p, "m.type === 'navigate'")).length === 1, 'a recent search opens');
  await p.click('#bar', { position: { x: 80, y: 15 } }); await p.fill('#q', ''); await p.press('#q', 'ArrowDown'); await p.click('.sk-also button >> nth=0'); ok(await p.inputValue('#q') === '2^10', 'an example types itself');
  await p.evaluate(s => __deliver(s), { ...init, screens: 'search:list' }); await p.waitForTimeout(60); ok(await p.locator('#palette.sk').count() === 0 && await p.locator('#palette > .row').count() > 0 && await p.locator('#palette > .foot').count() === 1, 'back to the list while it is open'); await p.context().close();
  p = await open('chrome', '', 520, 720); ok(await p.evaluate(() => document.documentElement.dataset.look) === (SKIN === 'military' ? 'cmd' : 'list'), 'the theme brings its own look'); await p.context().close();

  // ── the quick bar ──
  for (const look of ['card', 'fan', 'cmd']) { p = await open('quick', look, 560, 420); await p.waitForTimeout(400); // the bar stretches out first
    
    for (const q of TYPED.filter(x => x[0] !== '@')) { await p.fill('#q', q); await p.waitForTimeout(40);
      const r = await p.evaluate(() => { const q = document.getElementById('qb').getBoundingClientRect(); return { h: Math.ceil(q.height), said: window.__posted.filter(m => m.op === 'layout').pop().h, wide: [...document.querySelectorAll('.sk *')].filter(n => n.getBoundingClientRect().right > 561).length, low: [...document.querySelectorAll('.sk-petal, .sk-hub, .sk-status')].filter(n => n.getBoundingClientRect().bottom > q.bottom + 1).length }; });
      ok(r.h === r.said && r.h <= 410 && !r.wide && !r.low, 'quick bar ' + look + ' “' + q + '”: the window fits, got ' + JSON.stringify(r)); if (UK) { const f = await foreign(p); ok(!f.length, 'quick bar ' + look + ' “' + q + '”: all in Ukrainian, left: ' + f.join(' | ')); }
      if (q === '100 usd') await p.screenshot({ path: OUT + 'quick-look-' + look + '-' + LANG + (SKIN && '-' + SKIN) + '.png' }); }
    if (look === 'fan') { await p.click('.sk-petal[data-act=timer]'); ok(/5/.test(await p.inputValue('#q')) && await p.locator('.sk-hero.timer').count() === 1, 'the timer petal types one'); await p.click('.sk-petal[data-act=settings]'); ok((await posted(p, "m.op === 'act'")).map(m => m.name).join() === 'settings', 'the settings petal'); }
    if (look === 'cmd') { await p.fill('#q', ':'); ok(await p.locator('.sk-ln.act').count() === 7, 'its own commands'); await p.fill('#q', '2^10'); await p.press('#q', 'Enter'); ok((await posted(p, "m.op === 'copy'")).length === 1, 'copies'); }
    await p.context().close(); }
  await b.close(); console.log(good + ' passed, ' + bad + ' failed (search looks, ' + LANG + (SKIN && '-' + SKIN) + ')'); process.exit(bad ? 1 : 0);
})();
