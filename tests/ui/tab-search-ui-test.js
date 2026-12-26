// 1.0: Tab search in the strip, the quick bar (every look) and the start page's search block.   node tests/ui/tab-search-ui-test.js en|uk [medieval|military]
// ui/ is served on :8765, as for the other UI tests.
const { chromium } = require('playwright-core'), path = require('path'), fs = require('fs');
const LANG = process.argv[2] || 'en', SKIN = process.argv[3] || '', OUT = (process.env.OUT || path.join(__dirname, 'shots')) + '/'; fs.mkdirSync(OUT, { recursive: true });
const bangs = { w: { name: 'Wikipedia (EN)', url: 'https://en.wikipedia.org/w/index.php?search={q}' }, y: { name: 'YouTube', url: 'https://www.youtube.com/results?search_query={q}' }, er: { name: 'Elden Ring wiki', url: 'https://eldenring.wiki.fextralife.com/search?q={q}' } };
const init = { type: 'init', tagline: '', hotkey: 'Alt+`', searchUrl: 'https://www.google.com/search?q={q}', bangs, theme: 'dark', skin: SKIN, tabsPosition: 'top', lang: LANG, rates: null, currency: 'UAH', browserName: 'Zen', look: { accent: '', accent2: '', tint: 0, grain: 0 } };
const tabs = { type: 'tabs', zoom: 100, canBack: true, page: { web: true, site: 'nv.ua', blocked: 0, adblock: true }, tabs: [{ id: 1, title: 'Стаття', url: 'https://nv.ua/a', active: true }] };
let good = 0, bad = 0; const ok = (c, what) => { if (c) good++; else { bad++; console.log('FAIL ' + what); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--headless=new'] });
  async function open(page, look, w) {
    const c = await b.newContext({ viewport: { width: w, height: 520 } });
    await c.addInitScript(([lang, bs]) => { try { localStorage.setItem('sidearm.lang', lang); localStorage.setItem('sidearm.bangs', bs); } catch (e) {} const L = []; window.__posted = []; window.chrome = window.chrome || {}; window.chrome.webview = { postMessage: m => window.__posted.push(JSON.parse(JSON.stringify(m))), addEventListener: (t, f) => L.push(f) }; window.__deliver = d => L.forEach(f => f({ data: d })); }, [LANG, JSON.stringify(bangs)]);
    const p = await c.newPage(); p.on('pageerror', e => ok(false, page + ' ' + look + ': ' + e.message)); await p.goto('http://127.0.0.1:8765/' + page + '.html');
    if (page !== 'newtab') await p.evaluate(([i, t, s, chrome]) => { __deliver({ ...i, screens: s }); if (chrome) { __deliver({ type: 'room', h: 520 }); __deliver(t); } else __deliver({ type: 'show', ox: 200 }); }, [init, tabs, 'search:' + look, page === 'chrome']);
    await p.waitForTimeout(400); return p;
  }
  const val = p => p.inputValue('#q'), chip = p => p.evaluate(() => { const b = document.getElementById('badge'); return b.hidden ? '' : b.textContent; });
  const gone = p => p.evaluate(() => { const m = window.__posted.filter(m => m.type === 'navigate' || m.type === 'zen' || m.op === 'go' || m.op === 'zen').pop(); return m ? m.url : ''; });
  for (const [page, w] of [['chrome', 380], ['chrome', 900], ['quick', 560]]) for (const look of ['list', 'card', 'fan', 'cmd']) {
    const p = await open(page, look, w), tag = page + ' ' + look + ' ' + w + ': '; if (page === 'chrome') await p.click('#bar', { position: { x: 80, y: 15 } });
    await p.fill('#q', 'red'); await p.waitForTimeout(60);
    ok(/Reddit/.test(await p.textContent('#inline')) || look === 'cmd', tag + 'the hint in the bar'); ok(await p.evaluate(() => /Reddit/.test((document.getElementById('palette') || document.getElementById('list')).textContent)), tag + 'and in the list');
    if (w !== 380) await p.screenshot({ path: OUT + 'tab-' + page + '-' + look + '-1-' + LANG + (SKIN && '-' + SKIN) + '.png' });
    await p.press('#q', 'Tab'); await p.waitForTimeout(60); ok(await chip(p) === 'Reddit' && await val(p) === '', tag + 'Tab makes the chip');
    await p.press('#q', 'Backspace'); ok(await chip(p) === '' && await val(p) === 'red', tag + 'Backspace brings the text back'); await p.press('#q', 'Tab');
    await p.fill('#q', ':2+2 меч'); await p.waitForTimeout(60);
    ok(await p.evaluate(() => { const b = document.getElementById('bar') || document.querySelector('.qbar'), r = b.getBoundingClientRect(), q = document.getElementById('q').getBoundingClientRect(); return q.width > 90 && q.right <= r.right + 1; }), tag + 'room to type beside the chip');
    await p.screenshot({ path: OUT + 'tab-' + page + '-' + look + '-' + w + '-2-' + LANG + (SKIN && '-' + SKIN) + '.png' });
    await p.press('#q', 'Enter'); await p.waitForTimeout(60); ok(await gone(p) === 'https://www.reddit.com/search/?q=' + encodeURIComponent(':2+2 меч'), tag + 'Enter opens the results there, got ' + await gone(p));
    ok((await p.evaluate(() => JSON.parse(localStorage.getItem('sidearm.recent.v1'))))[0] === 'Reddit ⇥ :2+2 меч', tag + 'kept among the recent ones');
    // the next search is an ordinary one again
    if (page === 'chrome') await p.click('#bar', { position: { x: 80, y: 15 } }); else await p.evaluate(() => __deliver({ type: 'show', ox: 200 }));
    ok(await chip(p) === '', tag + 'the chip is gone afterwards'); await p.fill('#q', 'elden'); await p.press('#q', 'Tab'); ok(await chip(p) === 'Elden Ring wiki', tag + 'your own site by its name');
    await p.fill('#q', 'malenia'); await p.press('#q', 'Control+Enter'); ok(await gone(p) === 'https://eldenring.wiki.fextralife.com/search?q=malenia', tag + 'Ctrl + Enter sends the same search');
    if (page === 'chrome') await p.click('#bar', { position: { x: 80, y: 15 } }); else await p.evaluate(() => __deliver({ type: 'show', ox: 200 }));
    await p.fill('#q', 'y'); await p.press('#q', 'Tab'); ok(await chip(p) === 'YouTube', tag + 'a prefix gives the same chip'); await p.fill('#q', 'cats'); await p.press('#q', 'Enter'); await p.waitForTimeout(40);
    ok((await p.evaluate(() => JSON.parse(localStorage.getItem('sidearm.recent.v1'))))[0] === 'y cats', tag + 'and is kept as before');
    await p.context().close();
  }
  let p = await open('chrome', 'list', 520); await p.evaluate(() => __deliver({ type: 'focusBar' })); await p.press('#q', 'Tab'); ok(await chip(p) === '', 'the address of the page itself is not taken');
  await p.fill('#q', 'red'); await p.press('#q', 'Tab'); await p.press('#q', 'Escape'); ok(await chip(p) === '' && await val(p) === 'https://nv.ua/a' && !(await p.evaluate(() => window.__posted.some(m => m.type === 'holster'))), 'Esc: back to the address, not holstered');
  await p.fill('#q', 'red'); await p.click('#palette .row.bang'); ok(await chip(p) === 'Reddit', 'a click does the same'); await p.context().close();
  // ── the start page ──
  p = await open('newtab', '', 900); await p.evaluate(() => { const box = document.createElement('div'); box.id = 'try'; box.style.cssText = 'position:fixed;inset:40px 40px auto;z-index:99'; document.body.appendChild(box); });
  const made = await p.evaluate(() => { const B = window.SidearmBlocks, d = B && B.all.search; if (!d) return false; const x = d.make(document.getElementById('try'), { data: {}, post: m => window.__posted.push(m) }); x.draw('bar', { mark: true }); return true; });
  ok(made, 'the block is there');
  if (made) { const q = '#try .se-in'; await p.fill(q, 'ste'); ok(/Steam/.test(await p.textContent('#try .se-tab')), 'start page: the hint'); await p.press(q, 'Tab'); ok(await p.textContent('#try .se-site') === 'Steam' && await p.inputValue(q) === '', 'start page: the chip');
    await p.fill(q, 'hades'); await p.screenshot({ path: OUT + 'tab-home-' + LANG + '.png' }); await p.press(q, 'Enter'); ok((await p.evaluate(() => window.__posted.filter(m => m.t === 'home-run').pop().text)) === 'Steam ⇥ hades' && await p.locator('#try .se-site').isHidden(), 'start page: sent to the bar'); }
  await p.context().close();
  p = await open('chrome', 'list', 520); await p.evaluate(() => __deliver({ type: 'runQuery', text: 'Steam ⇥ hades' })); ok(await gone(p) === 'https://store.steampowered.com/search/?term=hades', 'and the bar opens it'); await p.context().close();
  await b.close(); console.log(good + ' passed, ' + bad + ' failed (Tab search, ' + LANG + (SKIN && '-' + SKIN) + ')'); process.exit(bad ? 1 : 0);
})();
