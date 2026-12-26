// 1.0: the start page and its Workshop (home.js, blocks.js, workshop.js): what the shell gets, dragging with a mouse and
// a finger, the seam, undo, the sheet, and that nothing sticks out in any block's style.
//   node tests/ui/home-ui-test.js en|uk [light] [medieval|military]      (ui/ served on :8765)
const { chromium } = require('playwright-core');
const fs = require('fs');
const BASE = 'http://127.0.0.1:8765/';
const OUT = process.env.OUT || require('path').join(__dirname, 'shots') + '/';
fs.mkdirSync(OUT, { recursive: true });
const LANG = process.argv[2] || 'en', THEME = process.argv[3] || 'dark', SKIN = process.argv[4] || 'alpha', tag = LANG + (THEME === 'dark' ? '' : '-' + THEME) + (SKIN === 'alpha' ? '' : '-' + SKIN);
const stub = `(() => { const L=[]; window.__posted=[]; window.chrome=window.chrome||{}; window.chrome.webview={postMessage:m=>window.__posted.push(m), addEventListener:(t,f)=>L.push(f)}; window.__deliver=d=>L.forEach(f=>f({data:d})); })();`;
const now = Date.now();
const DATA = [
  { t: 'home-layout', layout: null },
  { t: 'pins', list: [{ title: 'Wikipedia', url: 'https://en.wikipedia.org/', icon: '' }, { title: 'YouTube', url: 'https://www.youtube.com/', icon: '' }, { title: 'Steam', url: 'https://store.steampowered.com/', icon: '' }] },
  { t: 'notes', text: '[24.12 21:10] 4471\nQuince jam' },
  { t: 'raven-home', raven: { on: true, title: 'Raven', requests: 0, total: 3, list: [{ key: 'a', name: 'Fox', av: 4, unread: 2, at: now - 6e5, text: 'Raid at nine?' }, { key: 'b', name: 'Owl', av: 1, unread: 1, at: now - 36e5, text: 'Sent you the map' }] } },
  { t: 'drawings', total: 0, list: [] },
  { t: 'home-now', now: { on: true, playing: true, title: 'A song with quite a long name for a narrow block', artist: 'Somebody', dur: 214, pos: 92, next: true, prev: true, rate: 1 } },
  { t: 'home-timers', list: [{ id: 7, label: 'Boss', ends: now + 287e3, secs: 600 }] },
  { t: 'home-rates', rates: { date: '25.12.2026', source: 'NBU', currency: 'UAH', uah: { USD: 42, EUR: 49, PLN: 11.5, GBP: 56 }, prev: { USD: 41.5, EUR: 49.3, PLN: 11.5, GBP: 56 } } },
  { t: 'home-mem', mb: 412 }];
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
  for (const t of ['layout', 'look', 'color', 'fonts', 'theme', 'icon']) { await p.evaluate(() => { const b = document.querySelector('.ws-back'); if (b.offsetParent) b.click(); }); await p.click('.ws-tabs [data-tab=' + t + ']'); await p.waitForTimeout(150); await shot(p, 'sheet-' + t);
    ok(await p.evaluate(() => document.querySelector('.ws').scrollWidth <= innerWidth), 'the sheet fits: ' + t); }
  if (LANG === 'uk') {
    const left = await p.evaluate(() => { const T = SidearmI18n.T, out = []; const say = s => { if (s && !/[а-яіїєґ]/i.test(T(s)) && /[a-z]{3}/i.test(s)) out.push(s); };
      Object.values(SidearmBlocks.all).forEach(d => { say(d.name); say(d.about); d.styles.forEach(x => say(x[1])); d.opts.forEach(x => { say(x[1]); (x[3] || []).forEach(c => say(c[1])); }); }); Object.values(SidearmBlocks.themes).forEach(t => t.backs.forEach(b => say(b[1]))); return out.filter(s => !/^I II/.test(s)); });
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

  // ── a block's color, and options with several choices ──
  const one = (id, own, look) => p.evaluate(([id, own, look]) => { SidearmHome.commit(SidearmLayout.clean({ v: 1, rows: [{ b: [id] }], blocks: { [id]: own || {} }, look: look || {} }, SidearmBlocks.all)); }, [id, own, look]);
  const $ = (sel, f, a) => p.evaluate(([sel, f, a]) => new Function('n', 'a', 'return ' + f)(document.querySelector('.home ' + sel), a), [sel, f, a]);
  await one('clock', { style: 'dial' }); await p.keyboard.press('e'); await p.waitForSelector('.ws'); await p.click('.cell[data-id=clock] .ws-over'); await p.waitForTimeout(200);
  await p.click('.ws-pick .ws-seg button >> nth=2'); ok(await p.evaluate(() => SidearmHome.layout().blocks.clock.nums) === 'roman' && await p.locator('#home .ck-dial .num').count() === 12, 'Roman numerals from the row of choices');
  await p.mouse.move(260, 60); await p.waitForTimeout(150); const page0 = await p.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim());
  await p.locator('.ws-ink').nth(5).click(); await p.mouse.move(260, 60); await p.waitForTimeout(200);
  ok(await p.evaluate(() => SidearmHome.layout().blocks.clock.accent) === '#38d6c9' && await $('.cell', "getComputedStyle(n).getPropertyValue('--accent').trim()") !== page0, 'a color of its own');
  await p.locator('.ws-ink').first().click(); await p.mouse.move(260, 60); await p.waitForTimeout(200); ok(await $('.cell', "getComputedStyle(n).getPropertyValue('--accent').trim()") === page0 && !await p.evaluate(() => (SidearmHome.layout().blocks.clock || {}).accent), 'and back to the page color');
  ok(await p.evaluate(() => document.querySelector('.ws-pane').scrollHeight <= document.querySelector('.ws-pane').clientHeight), 'the sheet of a block fits its height');
  await p.keyboard.press('Escape'); await p.keyboard.press('Escape');
  ok(await p.evaluate(() => { const o = SidearmBlocks.optsOf('clock', { nums: 'nonsense', date: 'x' }); return o.nums === 'none' && o.date === true; }), 'a choice that does not exist becomes the usual one');

  // ── notes: one text, whatever the look ──
  const notes = () => p.evaluate(() => SidearmHome.data.notes), text = 'One\n[24.12 21:10] Two\n# Builds\nBow\n# Shop\nMouse';
  ok(await p.evaluate(t => SidearmBlocks.unfold(SidearmBlocks.folders(t)) === t && SidearmBlocks.unfold(SidearmBlocks.folders('# A\n\n\nb')) === '# A\n\n\nb', text), 'folders come apart and together without losing a line');
  await p.evaluate(t => window.__deliver({ t: 'notes', text: t }), text);
  await one('notes', { style: 'folders' }); await p.click('.nf-tab >> nth=1'); ok(await p.inputValue('#notes') === 'Bow', 'a folder shows its own lines');
  await p.fill('#notes', 'Bow\nArrows'); await p.click('.nf-tab >> nth=2'); ok(await notes() === text.replace('Bow', 'Bow\nArrows'), 'and saves into its own place, got ' + await notes());
  await p.click('.nf-tab.plus'); await p.fill('.nf-name', 'Codes'); await p.press('.nf-name', 'Enter'); ok(/\n# Codes$/.test(await notes()), 'a new folder');
  await p.click('.nf-tab >> nth=3'); await p.fill('.nf-name', ''); await p.press('.nf-name', 'Enter'); ok(!/Codes/.test(await notes()) && /Mouse$/.test(await notes()), 'an empty name takes it away');
  await one('notes', { style: 'tasks' }); await p.click('.nt-check >> nth=1'); ok(/\n\[x\] \[24.12 21:10\] Two\n/.test(await notes()), 'a task done keeps its time, got ' + await notes());
  await p.fill('.nt-add input', 'Three'); await p.press('.nt-add input', 'Enter'); ok(/Mouse\nThree$/.test(await notes()), 'a task added');
  await p.click('.nt-text >> nth=0'); await p.fill('.nt-fix', 'Uno'); await p.press('.nt-fix', 'Enter'); ok(/^Uno\n/.test(await notes()), 'a task changed where it stands');
  await p.click('.nt-clear'); ok(!/Two/.test(await notes()) && /^Uno\n# Builds/.test(await notes()), 'what is done is cleared');
  await one('notes', { style: 'line' }); ok(await $('.nt-last span', 'n.textContent') === 'Three', 'the last line');

  // ── music, money, sites ──
  await one('now', { style: 'cover' }); let seeks = (await posted(p, 'home-media')).length;
  await p.click('.nw-keys .ten'); let md = await posted(p, 'home-media'); ok(md.length === seeks + 1 && md[seeks].a === 'seek' && md[seeks].v >= 82 && md[seeks].v < 200, 'ten seconds back, got ' + JSON.stringify(md[seeks]));
  const pb = await p.locator('.nw-bar').boundingBox(); await p.mouse.click(pb.x + pb.width / 2, pb.y + pb.height / 2); md = await posted(p, 'home-media'); ok(Math.abs(md[seeks + 1].v - 107) <= 2, 'a click on the progress jumps there');
  await one('now', { style: 'lyrics' }); ok((await posted(p, 'home-words')).pop().on === true, 'asks for the lyrics only when they show');
  await p.evaluate(() => { window.__deliver({ t: 'home-now', now: Object.assign({}, SidearmHome.data.now, { pos: 10, at: Date.now() }) }); window.__deliver({ t: 'home-words', off: 0, lines: [[1000, 'first'], [10700, 'second'], [60000, 'third']] }); });
  ok(await $('.nw-words .on', 'n.textContent') === 'first', 'the line sung now'); await p.waitForTimeout(1000); ok(await $('.nw-words .on', 'n.textContent') === 'second', 'and the next one on its time, not on the second');
  await one('now', { style: 'cover' }); ok((await posted(p, 'home-words')).pop().on === false, 'and stops asking');
  await one('rates', { style: 'conv' }); await p.fill('.mo-side input', '10'); ok(/^420[.,]00$/.test(await $('.mo-out', 'n.textContent')), 'ten dollars in hryvnias, got ' + await $('.mo-out', 'n.textContent'));
  await p.click('.mo-swap'); ok(/^0[.,]24$/.test(await $('.mo-out', 'n.textContent')), 'and the other way round, got ' + await $('.mo-out', 'n.textContent'));
  await one('pins', { style: 'dock', mark: 'key' }); await p.evaluate(() => { window.__went = ''; document.addEventListener('click', e => { const a = e.target.closest('a'); if (a) { e.preventDefault(); window.__went = a.href; } }); }); await p.keyboard.press('2'); ok(/youtube/.test(await p.evaluate(() => window.__went)), 'a number opens a site');
  await one('pins', { style: 'dock' }); await p.evaluate(() => { window.__went = ''; }); await p.keyboard.press('2'); ok(await p.evaluate(() => window.__went) === '', 'and does nothing when the numbers are off');
  await one('search', { style: 'big' }); await p.click('.se-quick .chip'); ok(await p.evaluate(() => document.activeElement.className === 'se-in' && document.activeElement.value.length > 0), 'a quick command is written into the bar');
  for (const [h, m, en, uk] of [[21, 47, 'Quarter to ten', 'За чверть десята'], [9, 0, 'Nine o\u2019clock', 'Рівно девʼята'], [0, 31, 'Half past twelve', 'Пів на першу'], [23, 58, 'About twelve', 'Десь дванадцята']])
    ok(await p.evaluate(([h, m]) => SidearmBlocks.inWords(h, m), [h, m]) === (LANG === 'uk' ? uk : en), h + ':' + m + ' in words, got ' + await p.evaluate(([h, m]) => SidearmBlocks.inWords(h, m), [h, m]));

  // ── every style of every block, wide, half and a third, at three widths ──
  for (const w of [380, 520, 1100]) {
    await p.setViewportSize({ width: w, height: 720 });
    const out = await p.evaluate(async skin => {
      const L = SidearmLayout, B = SidearmBlocks, bad = [];
      for (const t of B.order) for (const st of B.all[t].styles) for (const how of [1, 50, 33]) {
        if (how !== 1 && B.all[t].solo) continue;
        const mate = t === 'notes' ? 'clock' : 'notes';
        SidearmHome.commit(L.clean({ v: 1, rows: [how === 1 ? { b: [t] } : { b: [t, mate], r: how }], blocks: { [t]: { style: st[0] } }, look: { theme: skin } }, B.all));
        document.querySelectorAll('.home .cell').forEach(c => c.getAnimations().forEach(a => a.finish()));
        await new Promise(r => requestAnimationFrame(r));
        const c = document.querySelector('.home .cell[data-id=' + t + ']').firstElementChild, r = c.getBoundingClientRect(), what = t + ' ' + st[0] + ' ' + how;
        if (document.documentElement.scrollWidth > innerWidth) bad.push(what + ': the page scrolls sideways');
        c.querySelectorAll('button, input, h2, h3, time, .nm, .nw-title, .ck-date, svg').forEach(n => { const q = n.getBoundingClientRect(); if (q.width && (q.right > r.right + 3 || q.left < r.left - 3)) bad.push(what + ': ' + (n.className.baseVal || n.className || n.tagName) + ' sticks out'); });
        c.querySelectorAll('.nw-title').forEach(n => { if (n.getBoundingClientRect().width < 60) bad.push(what + ': the title is squeezed'); });
      }
      return bad;
    }, SKIN);
    ok(!out.length, w + ' px: ' + out.slice(0, 12).join('; '));
  }

  // ── themes ──
  const t = await page({ w: 520, h: 720 }), worn = () => t.evaluate(() => [document.documentElement.dataset.skin || '', document.documentElement.dataset.theme, localStorage.getItem('sidearm.skin') || '', getComputedStyle(document.body).getPropertyValue('--page').trim()].join());
  const alpha = await worn();
  await t.keyboard.press('e'); await t.waitForSelector('.ws'); await t.click('.ws-tabs [data-tab=theme]'); await t.waitForTimeout(300);
  await t.hover('.ws-card >> nth=2'); await t.waitForTimeout(500); ok(/^medieval,light,,/.test(await worn()), 'the pointer on a theme tries it on, got ' + await worn());
  await t.mouse.move(260, 60); await t.waitForTimeout(400); ok(await worn() === alpha, 'and takes it off again, got ' + await worn());
  await t.click('.ws-card >> nth=2'); await t.mouse.move(260, 60); await t.waitForTimeout(500);
  ok(/^medieval,light,medieval,#efe2c2/.test(await worn()), 'a click keeps it, got ' + await worn()); await shot(t, 'medieval');
  ok(await t.locator('.home .pn-shield, .home .b-pins [class*=shield]').count() > 0, 'its own looks come with it');
  ok(await t.evaluate(() => document.fonts.check('700 20px "SA Cormorant"')), 'and its font');
  await t.keyboard.press('Control+z'); await t.waitForTimeout(300); ok(await worn() === alpha, 'undo brings Alpha back, day or night as it was, got ' + await worn());
  // the picture on the page and the program's icon are two choices, side by side
  await t.click('.ws-tabs [data-tab=icon]'); await t.mouse.move(260, 60); await t.waitForTimeout(200);
  await t.click('.ws-two section:first-child .ws-face >> nth=2'); await t.mouse.move(260, 60); await t.waitForTimeout(300);
  ok(await t.evaluate(() => { const l = SidearmHome.layout(); return l.blocks.emblem.mark === 'cross' && l.look.icon === '' && !!document.querySelector('.home .b-emblem .aim'); }), 'the picture on the page changes alone'); await t.keyboard.press('Control+z');
  ok(await t.locator('.ws-two section + section .ws-face').count() === 4 && await t.locator('.ws-two section + section .ws-face[aria-pressed=true]').getAttribute('aria-label') === (LANG === 'uk' ? 'Кутастий приціл' : 'Angular crosshair'), 'four icons, the theme\'s own is on');
  await t.click('.ws-two .ws-ink >> nth=2'); await t.mouse.move(260, 60); await t.waitForTimeout(300);
  const lk = await t.evaluate(() => SidearmHome.layout().look); ok(lk.icon === '' && lk.ink === '#d94a3d' && await t.evaluate(() => [...document.querySelectorAll('.ws-two section + section .ws-face:first-child .ws-ic, .ws-taskbar .ws-ic')].every(n => getComputedStyle(n).color === 'rgb(217, 74, 61)')), 'the crosshair in a color of its own, got ' + lk.icon + lk.ink);
  await t.click('.ws-two section + section .ws-face >> nth=1'); await t.waitForTimeout(200); ok(await t.evaluate(() => SidearmHome.layout().look.icon) === 'reticle' && await t.locator('.ws-two .ws-ink').count() === 0, 'the old scope for those who want it, and it has no colors');
  await t.click('.ws-two section + section .ws-face >> nth=0'); await t.waitForTimeout(200); ok(await t.evaluate(() => SidearmHome.layout().look.icon) === '', 'back to the theme\'s own');
  // ── the program's color, over any theme ──
  const tone = () => t.evaluate(() => { const s = getComputedStyle(document.documentElement); return [s.getPropertyValue('--accent').trim(), s.getPropertyValue('--page').trim(), JSON.parse(localStorage.getItem('sidearm.look') || '{}').accent || ''].join(); }), t0 = await tone();
  await t.click('.ws-tabs [data-tab=color]'); await t.hover('.ws-colors [data-key=accent] .ws-ink >> nth=5'); await t.waitForTimeout(300);
  const t1 = await tone(); ok(t1 !== t0 && /,$/.test(t1) && !(await posted(t, 'home-look-set')).length, 'a color under the pointer is only tried on, got ' + t1);
  await t.mouse.move(260, 60); await t.waitForTimeout(250); ok(await tone() === t0, 'and goes when the pointer leaves, got ' + await tone());
  await t.click('.ws-colors [data-key=accent] .ws-ink >> nth=5'); await t.mouse.move(260, 60); await t.waitForTimeout(250);
  let sent = await posted(t, 'home-look-set'); ok(/#38d6c9$/.test(await tone()) && sent.length === 1 && sent[0].look.accent === '#38d6c9', 'a click keeps it for the whole program, got ' + JSON.stringify(sent));
  await t.locator('.ws-colors input[type=range]').first().fill('60'); await t.waitForTimeout(100); sent = await posted(t, 'home-look-set');
  ok(sent.pop().look.tone === 60 && (await tone()).split(',')[1] !== t0.split(',')[1] && await t.evaluate(() => document.documentElement.classList.contains('toned')), 'the pages take the color');
  await t.keyboard.press('Control+z'); await t.keyboard.press('Control+z'); await t.waitForTimeout(200); ok(await tone() === t0 && (await posted(t, 'home-look-set')).pop().look.accent === '', 'undo takes colors back too, got ' + await tone());
  // night and day, the page's own color, two colors that flow, and grain
  const base = () => t.evaluate(() => document.documentElement.dataset.theme + ',' + document.documentElement.className.split(' ').filter(c => /toned|washed|grain/.test(c)).sort().join('+')), post = async () => (await posted(t, 'home-look-set')).pop();
  const D0 = (await base()).split(',')[0], D1 = D0 === 'dark' ? 'light' : 'dark';
  await t.hover(`.ws-colors [data-day=${D1}]`); await t.waitForTimeout(250); ok(await base() === D1 + ',', 'the other one is tried on under the pointer, got ' + await base()); await t.mouse.move(260, 60); await t.waitForTimeout(250); ok(await base() === D0 + ',', 'and goes with it');
  await t.click(`.ws-colors [data-day=${D1}]`); await t.mouse.move(260, 60); await t.waitForTimeout(250); ok(await base() === D1 + ',' && (await post()).theme === D1, 'day from the Workshop');
  await t.click('.ws-pair >> nth=2'); await t.mouse.move(260, 60); await t.waitForTimeout(250); let lk2 = (await post()).look; ok(lk2.accent2 === '#3fc7a5' && lk2.wash === 45 && lk2.tint === 45 && /washed/.test(await base()), 'a pair flows over the page and the strip');
  await t.click('.ws-colors [data-key=paper] .ws-ink >> nth=2'); await t.waitForTimeout(150); lk2 = (await post()).look; ok(lk2.paper === '#3f6fb0' && lk2.tone === 70 && !('day' in lk2), 'the page in a color of its own');
  await t.locator('.ws-colors input[type=range]').last().fill('50'); await t.waitForTimeout(100); ok((await post()).look.grain === 50 && await base() === D1 + ',grain+toned+washed', 'grain, got ' + await base());
  for (let i = 0; i < 4; i++) await t.keyboard.press('Control+z'); await t.waitForTimeout(200); ok(await base() === D0 + ',' && (await post()).theme === D0, 'undo takes all of it back, got ' + await base());
  await t.click('.ws-tabs [data-tab=theme]'); await t.click(`.ws-card[data-day=${D1}]`); await t.mouse.move(260, 60); await t.waitForTimeout(250); ok(await base() === D1 + ',' && await t.locator(`.ws-card[data-day=${D1}][aria-pressed=true]`).count() === 1, 'Alpha by day among the themes'); await t.keyboard.press('Control+z'); await t.waitForTimeout(150);
  ok(!/backdrop-filter:/.test(await t.evaluate(() => fetch('home.css').then(r => r.text()))), 'glass without a backdrop filter: it flashed');
  const leaf = () => t.evaluate(() => document.querySelectorAll('.fx > *').length), dress = fx => t.evaluate(fx => { const l = SidearmLayout.preset('classic'); l.look.theme = 'medieval'; l.look.fx = fx; SidearmHome.commit(l); }, fx);
  await dress(false); await t.waitForTimeout(400); ok(await leaf() === 0, 'leaves switched off: none');
  await t.evaluate(() => { document.documentElement.dataset.motion = 'calm'; }); await dress(true); await t.waitForTimeout(400); ok(await leaf() === 0, 'calm motion: none either');

  await t.evaluate(() => { document.documentElement.dataset.motion = 'full'; });
  const night = fx => t.evaluate(fx => { const l = SidearmLayout.preset('classic'); l.look.theme = 'military'; l.look.fx = fx; SidearmHome.commit(l); }, fx), lines = () => t.evaluate(() => document.body.classList.contains('scan') + ',' + document.querySelectorAll('.fx .scanline').length);
  await night(true); await t.waitForTimeout(400); ok(/^military,dark,military,#0f1511/.test(await worn()), 'Military: always night, got ' + await worn()); await shot(t, 'military');
  ok(await t.locator('.home .pn-crate').count() > 0 && await t.locator('.home .rd-lcd').count() > 0, 'crates and the field radio come with it');
  ok(await lines() === 'true,1', 'scan lines, and one that goes down once, got ' + await lines());
  await night(false); await t.waitForTimeout(400); ok(await lines() === 'false,0', 'scan lines switched off, got ' + await lines());
  await t.evaluate(() => { document.documentElement.dataset.motion = 'calm'; }); await night(true); await t.waitForTimeout(400); ok(await lines() === 'true,0', 'calm motion: the lines stand still, got ' + await lines());

  // ── live backdrops: they answer the pointer, stop when it rests, and stand still with calm motion ──
  const v = await page({ w: 900, h: 640 }), wear = (k, mo) => v.evaluate(([k, mo]) => { document.documentElement.dataset.motion = mo; const l = SidearmHome.layout(); SidearmHome.commit(SidearmLayout.look(l, 'back', k)); }, [k, mo]);
  const rests = () => v.waitForFunction(() => window.SidearmLive && document.querySelector('canvas.live') && !SidearmLive.running(), null, { timeout: 20000 }).then(() => v.waitForTimeout(150)).then(() => true, () => false), pic = async () => (await v.locator('body').screenshot({ clip: { x: 0, y: 0, width: 900, height: 640 } })).toString('base64');
  ok(await v.evaluate(() => !window.SidearmLive && !document.querySelector('canvas.live')), 'nothing live is fetched for a still page');
  await v.evaluate(() => { document.getAnimations().forEach(a => a.finish && a.effect.getTiming().iterations !== Infinity && a.finish()); const s = document.createElement('style'); s.textContent = '.home { visibility: hidden } *, *::before, *::after { animation: none !important }'; document.head.append(s); });
  for (const k of ['relief', 'light', 'waves', 'net', 'retro']) {
    await wear(k, 'full'); await v.mouse.move(700, 80); ok(await rests(), k + ': comes to rest');
    ok(await v.evaluate(() => document.body.dataset.back) === k && await v.locator('canvas.live').count() === 1, k + ' is worn'); if (SKIN === 'alpha') await shot(v, 'live-' + k);
    const one = await pic(), asked = await v.evaluate(() => new Promise(done => { let n = 0; const raf = window.requestAnimationFrame; window.requestAnimationFrame = f => { n++; return raf(f); }; setTimeout(() => { window.requestAnimationFrame = raf; done(n); }, 400); })); ok(asked === 0, k + ': at rest not a single frame, got ' + asked);
    if (k === 'relief' || k === 'light') { await v.mouse.move(160, 420, { steps: 4 }); ok(await v.evaluate(() => SidearmLive.running()), k + ' answers the pointer'); ok(await rests() && await pic() !== one, k + ' has moved to it, and rests again'); }
    else { await v.mouse.dblclick(20, 500); await v.waitForTimeout(400); ok(await rests() && await pic() !== one, k + ': a double click draws another one'); }
    await wear(k, 'calm'); await rests(); await v.mouse.move(500, 300, { steps: 3 }); await v.waitForTimeout(100); ok(!await v.evaluate(() => SidearmLive.running()), k + ': stands still with calm motion');
  }
  await wear('plain', 'full'); ok(await v.locator('canvas.live').count() === 0 && !await v.evaluate(() => SidearmLive.running()), 'taken off: no canvas is left');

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

  // ── nothing of yours yet: samples, in the editor only ──
  const e = await page({ w: 520, h: 900 });
  await e.evaluate(() => { [{ t: 'pins', list: [] }, { t: 'notes', text: '' }, { t: 'raven-home', raven: { on: true, title: 'Raven', requests: 0, total: 0, list: [] } }, { t: 'home-now', now: null }, { t: 'home-timers', list: [] }, { t: 'home-rates', rates: null }].forEach(window.__deliver);
    SidearmHome.commit(SidearmLayout.clean({ v: 1, rows: ['pins', 'raven', 'timers', 'now', 'notes', 'drawings', 'rates', 'status'].map(b => ({ b: [b] })), blocks: {}, look: {} }, SidearmBlocks.all)); window.__posted.length = 0; });
  const seen = () => e.evaluate(() => ['.b-raven .rvh-row', '.b-now .nw-bar', '.b-timers .tm', '.b-drawings .dr-tile[style]', '.b-rates .mo-big'].map(s => document.querySelectorAll('#home ' + s).length).join());
  await e.waitForTimeout(100); const bare = await seen(); ok(bare === '0,0,0,0,0', 'an ordinary page shows no samples, got ' + bare);
  await e.keyboard.press('e'); await e.waitForSelector('.ws'); await e.waitForTimeout(300); await shot(e, 'samples');
  ok(await seen() === '3,1,2,3,1', 'in the editor every empty block shows one, got ' + await seen());
  ok(await e.evaluate(() => [...document.querySelectorAll('#home .cell')].filter(c => getComputedStyle(c.querySelector('.ws-sample')).display === 'none').map(c => c.dataset.id).join()) === '', 'and says that it is a sample');
  await e.evaluate(now => window.__deliver({ t: 'home-timers', list: [{ id: 9, label: 'Mine', ends: now + 6e5, secs: 600 }] }), now); await e.waitForTimeout(100);
  ok(await e.evaluate(() => document.querySelectorAll('#home .b-timers .tm').length === 1 && !document.querySelector('.cell[data-id=timers]').dataset.sample), 'the real thing takes its place at once');
  await e.keyboard.press('Escape'); await e.waitForTimeout(200);
  ok(await seen() === '0,0,1,0,0' && await e.inputValue('#notes') === '' && await e.evaluate(() => SidearmHome.data.notes === '' && !window.__posted.some(m => m.t === 'notes-set' || m.t === 'pins-set')), 'closed: nothing of the samples stays or is saved, got ' + await seen());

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
})().catch(e => { console.log('FAIL', e.stack); process.exit(1); });
