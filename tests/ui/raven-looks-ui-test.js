// 1.0: Raven's looks (raven-looks.js): each at two heights, and what makes it work. node tests/ui/raven-looks-ui-test.js en|uk [medieval|military]
// ui/ is served on :8765, as for the other UI tests.
const { chromium } = require('playwright-core'), path = require('path'), fs = require('fs');
const LANG = process.argv[2] || 'en', SKIN = process.argv[3] || '', OUT = (process.env.OUT || path.join(__dirname, 'shots')) + '/'; fs.mkdirSync(OUT, { recursive: true });
const K = c => c.repeat(87), now = Date.now(), F = (k, name, av, ago, unread, status) => ({ key: K(k), name, callsign: name, av, pinned: false, status: status || 'friend', unread: unread || 0, lastAt: now - ago, last: 'Гоу', lastMine: false });
const state = { t: 'state', on: true, online: true, ready: true, title: LANG === 'uk' ? 'Ворон' : 'Raven', me: { name: 'Scout', av: 0, key: K('z') }, lang: LANG, page: null, replies: ['Так', 'Ні', '5 хв'],
  friends: [F('a', 'Оля', 4, 6e4, 2), F('b', 'Сашко Довгоіменний', 1, 6e5, 11), F('c', 'Мирон', 3, 864e5), F('d', 'Лис', 0, 5 * 864e5), F('e', 'Хвиля', 2, 11e6), F('g', 'Тарас', 2, now, 0, 'waiting')] };
const msgs = [[0, 'Ти вже бачив новий патч?', 9 * 864e5], [1, 'Ні, кинь посилання', 2 * 864e5], [0, 'Довгий лист. '.repeat(60), 36e5], [1, 'ДЯКУЮ!!!', 3e5], [0, 'Ось', 6e4]].map((m, i) => ({ id: String(i), mine: !!m[0], text: m[1], at: now - m[2], state: m[0] ? 'delivered' : '', url: i === 4 ? 'https://example.org/a' : '', title: i === 4 ? 'Приклад' : '' }));
let good = 0, bad = 0; const ok = (c, what) => { if (c) good++; else { bad++; console.log('FAIL ' + what); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--headless=new'] });
  const open = async (look, h, mode) => {
    const c = await b.newContext({ viewport: { width: 320, height: h } }); await c.addInitScript(`try{localStorage.setItem('sidearm.lang','${LANG}');localStorage.setItem('sidearm.skin','${SKIN}');if(!localStorage.getItem('sidearm.screens'))localStorage.setItem('sidearm.screens','raven:${look}')}catch(e){}`);
    await c.addInitScript(`(() => { const L=[]; window.__posted=[]; window.chrome=window.chrome||{}; window.chrome.webview={postMessage:m=>window.__posted.push(m), addEventListener:(t,f)=>L.push(f)}; window.__deliver=d=>L.forEach(f=>f({data:d})); })();`);
    const p = await c.newPage(); p.on('pageerror', e => ok(false, look + ': ' + e.message)); await p.goto('http://127.0.0.1:8765/raven.html');
    await p.evaluate(([s, m, k, mode]) => { __deliver(s); __deliver({ t: 'chat', key: k, msgs: m }); __deliver({ t: 'show', mode, key: mode === 'chat' ? k : null }); }, [state, msgs, K('a'), mode]); await p.waitForTimeout(350); return p;
  };
  const posted = (p, t) => p.evaluate(t => window.__posted.filter(m => m.t === t), t);
  for (const look of ['chat', 'letter', 'radar', 'orbit', 'cards', 'duel']) for (const h of [560, 380]) for (const mode of ['chat', 'list']) {
    const p = await open(look, h, mode), tag = look + ' ' + mode + ' ' + h; ok(await p.evaluate(() => document.documentElement.dataset.look) === look, tag + ': the look is on');
    ok(await p.evaluate(() => document.documentElement.scrollWidth <= 320 && document.documentElement.scrollHeight <= innerHeight), tag + ': fits the window');
    if (mode === 'chat') { const r = await p.evaluate(() => { const i = document.querySelector('.rv-compose').getBoundingClientRect(), t = document.querySelector('.rv-thread').getBoundingClientRect(); return [Math.round(i.bottom), Math.round(t.height)]; }); ok(r[0] <= h && r[1] > (h === 380 ? 95 : 210), tag + ': room for the words, got ' + r); ok(await p.evaluate(() => document.activeElement.className.includes('rv-input')), tag + ': ready to write'); }
    if (LANG === 'uk') { const left = await p.evaluate(() => { const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT), o = []; while (w.nextNode()) { const n = w.currentNode; if (/[A-Za-z]{3}/.test(n.data) && !n.parentElement.closest('[data-raw], script, style, symbol')) o.push(n.data); } document.querySelectorAll('[title]').forEach(n => { if (/[A-Za-z]{4}/.test(n.title.replace(/Enter|Sidearm/g, ''))) o.push(n.title); }); return o; }); ok(!left.length, tag + ': all in Ukrainian, left: ' + left); }
    await p.screenshot({ path: OUT + 'raven-look-' + look + '-' + mode + '-' + h + '-' + LANG + (SKIN && '-' + SKIN) + '.png' }); await p.context().close();
  }
  // friends are one click away in every map
  for (const [look, sel] of [['letter', '.rl-env >> nth=1'], ['radar', '.rl-line >> nth=1'], ['orbit', '.rl-moon >> nth=0']]) { const p = await open(look, 560, 'chat'); await p.click(sel); ok((await posted(p, 'mode')).some(m => m.mode === 'chat' && m.key !== K('a')), look + ': a click opens another chat'); await p.context().close(); }
  let p = await open('orbit', 560, 'chat'); const where = () => p.evaluate(() => document.querySelector('.rl-moon').style.transform), w0 = await where(); await p.mouse.move(150, 120); await p.mouse.wheel(0, 300); ok(await where() !== w0, 'the wheel turns the orbit'); await p.context().close();
  p = await open('cards', 560, 'chat'); const num = () => p.textContent('.rl-num'); ok(await num() === '5 / 5', 'the newest on top'); await p.click('.rl-page >> nth=0'); ok(await num() === '4 / 5', 'an older one'); await p.click('.rl-card.d1', { position: { x: 120, y: 12 } }); ok(await num() === '3 / 5', 'a click on the one under it');
  ok(await p.evaluate(() => { const n = document.querySelector('.rl-in'); return n.scrollHeight > n.clientHeight; }), 'a long letter scrolls inside its card');
  await p.evaluate(([m, k]) => __deliver({ t: 'chat', key: k, msgs: m.concat({ id: '9', mine: false, text: 'Нове', at: Date.now() }) }), [msgs, K('a')]); ok(await num() === '6 / 6', 'a new letter comes on top, got ' + await num()); await p.context().close();
  p = await open('duel', 560, 'chat'); ok(await p.locator('.rl-duel').count() === 5 && await p.locator('.rl-duel >> nth=1').locator('.rl-gem').textContent() === '7', 'days of silence on the gem');
  await p.click('.rl-play >> nth=0'); ok(!(await posted(p, 'send')).length, 'one click on a reply only lifts it'); await p.click('.rl-play >> nth=0'); let s = await posted(p, 'send'); ok(s.length === 1 && s[0].text === 'Так', 'the second sends it');
  const r = await p.locator('.rl-play >> nth=1').boundingBox(); await p.mouse.move(r.x + 30, r.y + 20); await p.mouse.down(); await p.mouse.move(r.x + 30, r.y - 40, { steps: 5 }); await p.mouse.move(r.x + 30, r.y - 120, { steps: 5 }); await p.mouse.up(); s = await posted(p, 'send'); ok(s.length === 2 && s[1].text === 'Ні', 'thrown on the table: sent too, got ' + s.length);
  await p.click('.rl-duel >> nth=4'); ok(await p.locator('.rl-look .rv-card').count() === 1, 'a card taken up shows its link'); await p.context().close();
  p = await open('radar', 560, 'list'); await p.click('.scr-btn'); await p.click('.scr-box [data-look=duel]'); ok((await posted(p, 'home-screens-set')).pop().value === 'raven:duel', 'the brush keeps a look');
  await b.close(); console.log(good + ' passed, ' + bad + ' failed (Raven\'s looks, ' + LANG + (SKIN && '-' + SKIN) + ')'); process.exit(bad ? 1 : 0);
})();
