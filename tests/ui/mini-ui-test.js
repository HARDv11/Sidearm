// 1.0: the mini-player's editor (ui/mini.html) with the shell played by a stub.
//   node tests/ui/mini-ui-test.js en|uk [--write]    screenshots land in tests/ui/shots/
// tests/ui/mini-editor.json holds the settings as they are at first and every choice the editor offers; MiniTest checks
// both against the shell's own lists. --write brings the choices there up to date.
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path'), http = require('http');
const UI = path.join(__dirname, '..', '..', 'ui'), LANG = process.argv[2] === 'uk' ? 'uk' : 'en', SHOTS = path.join(__dirname, 'shots'), FIX = path.join(__dirname, 'mini-editor.json');
fs.mkdirSync(SHOTS, { recursive: true });
const fix = JSON.parse(fs.readFileSync(FIX, 'utf8')), PICS = process.env.PICS ? JSON.parse(fs.readFileSync(process.env.PICS, 'utf8')) : {};
const res = {}, errors = [], asked = {}; const ok = (what, c, got) => { res[what] = !!c; if (!c) errors.push(what + (got !== undefined ? ': ' + JSON.stringify(got) : '')); };
const DOT = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const TYPES = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html' };

(async () => {
  const server = http.createServer((q, r) => { const f = path.join(UI, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(UI) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
  await new Promise(go => server.listen(0, '127.0.0.1', go));
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--headless=new'] });
  const ctx = await browser.newContext({ viewport: { width: 396, height: 760 }, deviceScaleFactor: 1.5 }), p = await ctx.newPage();
  p.on('pageerror', e => errors.push(e.message)); p.on('response', r => { if (r.status() >= 400 && !/favicon/.test(r.url())) errors.push('missing ' + r.url()); });
  const S = JSON.parse(JSON.stringify(fix.defaults)); let song = 'Ранковий туман', posted = [];
  const deliver = m => p.evaluate(m => window.__deliver(m), m), state = () => deliver({ t: 'state', s: S, d: fix.defaults, on: true, title: song, c: ['#e8743f', '#3b3f94', '#ffd34d'], cover: 7, ytm: true });
  await p.exposeFunction('__post', async m => {
    posted.push(m);
    if (m.t === 'set') { Object.assign(S, m.all); await state(); }
    if (m.t === 'ready') { await deliver({ t: 'tab', v: 'mini' }); await state(); }
    if (m.t === 'pics') { for (const q of m.list) { asked[q.id] = q; await deliver({ t: 'pic', id: q.id, url: PICS[q.id] || DOT }); } await deliver({ t: 'picsdone' }); }
  });
  await ctx.addInitScript(`try{localStorage.setItem('sidearm.lang','${LANG}')}catch(e){} { const L = []; window.chrome = { webview: { postMessage: m => window.__post(m), addEventListener: (t, f) => L.push(f) } }; window.__deliver = d => L.forEach(f => f({ data: d })); }`);
  await p.goto('http://127.0.0.1:' + server.address().port + '/mini.html');
  const rest = ms => p.waitForTimeout(ms || 80), shot = async n => { await p.mouse.move(2, 300); await rest(400); await p.setViewportSize({ width: 396, height: Math.min(1040, posted.filter(m => m.t === 'fit').pop().h) }); await rest(60); await p.screenshot({ path: path.join(SHOTS, 'editor-' + n + '-' + LANG + '.png') }); };
  await rest(400);

  // every choice in it, for the shell to check
  const all = await p.evaluate(() => {
    const out = {}, rows = {}, each = x => { [].concat(x.look || [], x.does || [], ...(x.keys || []).map(g => g.extra || [])).forEach(o => { if (o.opts) out[o.k] = o.opts.map(v => v[0]); if (o.yes) out[o.k] = [o.yes, o.no]; if (o.kind === 'flag' && !o.yes) out[o.k] = [true, false]; }); (x.keys || []).forEach(g => g.rows.forEach(r => { rows[r.k] = { known: g.known, max: r.max || 0 }; })); };
    Object.values(MINI.looks).forEach(each); each(MINI.shell); MINI.rooms.forEach(each); out.ytmLook = MINI.ytm.opts.map(v => v[0]); out.miniLook = Object.keys(MINI.looks); return { options: out, rows };
  });
  if (process.argv.includes('--write')) { Object.assign(fix, all); fs.writeFileSync(FIX, JSON.stringify(fix, null, 1) + '\n'); }
  ok('mini-editor.json is up to date (--write)', JSON.stringify(all.options) === JSON.stringify(fix.options) && JSON.stringify(all.rows) === JSON.stringify(fix.rows));

  const last = () => posted.filter(m => m.t === 'set').pop() || { all: {} };
  ok('ten looks with pictures', await p.locator('#in .me-tiles').first().locator('.me-tile img').count() === 10, await p.locator('.me-tile img').count());
  // every look, every tab: nothing sticks out
  for (const look of Object.keys(all.options.miniLook).map(i => all.options.miniLook[i])) {
    await p.click('#l-' + look); ok(look + ' is picked', S.miniLook === look);
    for (const cut of ['look', 'keys', 'does']) {
      await p.click('#c-' + cut); await rest();
      const wide = await p.evaluate(() => [...document.querySelectorAll('#in *')].filter(e => { const q = e.getBoundingClientRect(); return q.width && (q.right > innerWidth + 1 || q.left < -1) || e.matches('button,h3') && e.scrollWidth > e.clientWidth + 1; }).map(e => e.id + ' ' + e.textContent.slice(0, 40)));
      ok(look + '/' + cut + ' fits', !wide.length, wide);
      if (!process.env.FEW) await shot(look + '-' + cut);
    }
  }
  await p.click('#l-island'); await p.click('#c-look');
  await p.click('#o-pillForm-two'); ok('a form is set at once', S.pillForm === 'two');
  await p.click('#o-pillTone-mica'); await p.click('#undo'); ok('undo takes back one', S.pillTone === 'cover' && S.pillForm === 'two'); await p.keyboard.press('Control+z'); ok('and Ctrl + Z the next', S.pillForm === 'caps');
  await p.click('#f-pillBig'); ok('a switch', S.pillBig === true && posted.some(m => m.t === 'see' && m.ph === 1));
  // the slider: live, and one undo for the whole pull
  const r = await p.locator('#r-pillSize').boundingBox(); await p.locator('#r-pillSize').scrollIntoViewIfNeeded(); const q = await p.locator('#r-pillSize').boundingBox();
  await p.mouse.move(q.x + q.width * 0.4, q.y + q.height / 2); await p.mouse.down(); const n0 = posted.length; for (let i = 0; i < 12; i++) { await p.mouse.move(q.x + q.width * (0.4 + i * 0.04), q.y + q.height / 2); await rest(25); } const live = posted.slice(n0).filter(m => m.t === 'set').length; await p.mouse.up(); await rest();
  ok('the size changes while it is pulled', live > 3 && S.pillSize > 120, [live, S.pillSize]); await p.click('#undo'); ok('one undo for the pull', S.pillSize === 100, S.pillSize);
  // the buttons
  await p.click('#c-keys'); await rest();
  const mid = async s => { const b = await p.locator(s).boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
  const pull = async (from, to, dx) => { await p.locator(from).scrollIntoViewIfNeeded(); const a = await mid(from), b = await mid(to); await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move(a[0] + 8, a[1] + 3); await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); await p.mouse.move(b[0] + (dx || 0), b[1]); };
  await pull('#k-pillMain-next', '#k-pillMain-prev', -8); await p.screenshot({ path: path.join(SHOTS, 'editor-drag-' + LANG + '.png') }); await p.mouse.up(); await rest();
  ok('dragged to the front', S.pillMain === 'next,prev,back10,play', S.pillMain);
  await pull('#k-pillMore-like', '#k-pillMain-play', 12); await p.mouse.up(); await rest(); ok('from row to row', S.pillMain === 'next,prev,back10,play,like' && !S.pillMore.includes('like'), [S.pillMain, S.pillMore]);
  await pull('#k-pillMore-timer', '#k-pillMain-prev', 0); await p.mouse.up(); await rest(); ok('a full row trades', S.pillMain === 'next,timer,back10,play,like' && S.pillMore.split(',').includes('prev'), [S.pillMain, S.pillMore]);
  await p.click('#k-pillMain-like'); ok('a click takes it out', S.pillMain === 'next,timer,back10,play'); await p.click('#k-xpillMain-like'); await rest(); ok('and puts it back in', S.pillMain === 'next,timer,back10,play,like', S.pillMain);
  await p.click('#k-pillMain-play'); ok('the pause stays', S.pillMain.includes('play'));
  await p.locator('#k-pillMain-timer').focus(); await p.keyboard.press('ArrowRight'); await rest(); ok('the arrows move it', S.pillMain === 'next,back10,timer,play,like', S.pillMain);
  await p.click('#k-xpillEnd-time'); await rest(); ok('two at the end, one gives way', S.pillEnd.split(',').length === 2 && S.pillEnd.includes('time'), S.pillEnd);
  await p.click('#d-first'); await rest(); ok('as it was at first', S.pillMain === fix.defaults.pillMain && S.pillEnd === fix.defaults.pillEnd && S.miniLook === 'island'); await p.click('#undo'); ok('which can be undone', S.pillMain === 'next,back10,timer,play,like');
  // the cube trades places
  await p.click('#l-compact'); await p.click('#c-look'); await p.click('#o-cmpForm-cube'); await p.click('#c-keys'); await rest(); const c0 = S.cmpCube.split(',');
  await pull('#k-cmpCube-' + c0[0], '#k-cmpCube-' + c0[2]); await p.mouse.up(); await rest(); const c1 = S.cmpCube.split(','); ok('the cube swaps two', c1[0] === c0[2] && c1[2] === c0[0] && c1.length === c0.length, c1);
  await pull('#k-xcmpCube-' + c0[8], '#k-cmpCube-' + c1[3]); await p.mouse.up(); await rest(); ok('and takes one from the shelf', S.cmpCube.split(',')[3] === c0[8], S.cmpCube); await shot('cube-keys');
  await p.click('#f-miniSubs').catch(() => 0); await p.click('#c-does'); await p.click('#f-miniSubs'); await rest(); ok('the subtitles beside it can be set here', await p.locator('#o-subsForm-kar').count() === 1); await shot('subs-beside');
  // the shell's tab
  await p.click('[data-tab=ytm]'); await rest(); ok('the other tab', posted.some(m => m.t === 'tab' && m.v === 'ytm'));
  for (const f of all.options.shForm) { await p.click('#o-shForm-' + f); ok('the shell as ' + f, S.shForm === f); await shot('ytm-' + f); }
  for (const [look, key] of [['scope', 'aimForm'], ['cinema', 'kinoForm'], ['radio', 'deckForm']]) {
    await p.click('#o-ytmLook-' + look); await rest();
    for (const f of all.options[key]) { await p.click('#o-' + key + '-' + f); ok(look + ' as ' + f, S[key] === f); await shot('ytm-' + look + '-' + f); }
    await p.click('#d-first'); ok(look + ' as it was at first', S[key] === fix.defaults[key]); ok(look + ' has the shell\u2019s buttons', await p.locator('#c-keys').count() === 1);
  }
  await p.click('#o-ytmLook-shell');
  await p.click('#c-keys'); await shot('ytm-keys'); await p.click('#undo');
  await p.keyboard.press('Escape'); await rest(); ok('Esc closes it', posted.some(m => m.t === 'close'));
  if (LANG === 'uk') { const left = await p.evaluate(() => { const T = SidearmI18n.T, out = new Set(), see = s => { if (s && /[a-z]{2}/i.test(s) && T(s) === s && !/^(YouTube Music|Bitter|Jost)$/.test(s)) out.add(s); }; const each = x => { see(x.t); [].concat(x.look || [], x.does || [], ...(x.keys || []).map(g => g.extra || [])).forEach(o => { see(o.t); see(o.hint); (o.opts || []).forEach(v => see(v[1])); }); if (x.fixed) see(x.fixed[1]); (x.keys || []).forEach(g => g.rows.forEach(r => see(r.t))); }; Object.values(MINI.looks).forEach(each); each(MINI.shell); MINI.rooms.forEach(each); MINI.rooms.forEach(each); each({ look: [MINI.ytm] }); Object.values(MINI.names).forEach(see); MINI.words.forEach(see); return [...out]; }); ok('everything has Ukrainian', !left.length, left); }
  if (process.env.ASKED) fs.writeFileSync(process.env.ASKED, JSON.stringify(Object.values(asked)));
  await browser.close(); server.close();
  console.log(Object.keys(res).length + ' checks'); console.log(errors.length ? 'ERRORS\n' + errors.join('\n') : 'errors: none'); process.exit(errors.length ? 1 : 0);
})();
