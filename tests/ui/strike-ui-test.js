// 1.0: the secret on the arrow keys in a real page: when it counts, that it takes nothing from the page, and the picture
// itself, run the way the shell runs it (a world of its own, through DevTools). node tests/ui/strike-ui-test.js
const { chromium } = require('playwright-core'), fs = require('fs'), path = require('path');
const UI = path.join(__dirname, '..', '..', 'ui'), OUT = path.join(__dirname, 'shots'); fs.mkdirSync(OUT, { recursive: true });
const cut = f => { const s = fs.readFileSync(path.join(UI, f), 'utf8'); return s.slice(0, s.indexOf('/*EXPORT*/')); };
const stub = `(() => { window.__posted=[]; const ls=[]; window.__deliver=d=>ls.forEach(f=>f({data:d})); window.chrome={webview:{postMessage:m=>window.__posted.push(m), addEventListener:(t,f)=>ls.push(f)}}; })();`;
const inject = m => fs.readFileSync(path.join(UI, 'inject.js'), 'utf8').replace('/*SIDEARM_CFG*/{}', () => JSON.stringify({ lookup: false, theme: 'dark', motion: m, dict: { '500 kg': '500 кг' }, fontBase: 'http://127.0.0.1:1/' })).replace('/*SIDEARM_SHAPES*/', () => cut('shapes.js')).replace('/*SIDEARM_STRIKE*/', () => cut('strike-code.js'));
const HTML = `<!doctype html><meta charset="utf-8"><body style="margin:0;font:18px/1.6 Georgia;background:#f4f2ec"><h1>Сторінка</h1><input id="i"><div id="e" contenteditable>тут</div><x-f></x-f><canvas id="g" tabindex="0" width="60" height="40"></canvas><button id="b" style="position:fixed;left:500px;top:400px;width:200px;height:90px">Натисни</button><div style="height:4000px;background:repeating-linear-gradient(#f4f2ec 0 90px,#cfe0ea 90px 180px)"></div>
<script>window.hits=0;b.onclick=()=>hits++;window.moves=0;g.addEventListener('keydown',e=>{if(/^Arrow/.test(e.key)){e.preventDefault();moves++}});customElements.define('x-f',class extends HTMLElement{connectedCallback(){this.attachShadow({mode:'open'}).innerHTML='<input>'}});</script>`;
const CODE = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown'];
const STILL = { caret: 'initial' }; // otherwise Playwright hides the caret by writing style="" on every field of the page
let good = 0; const bad = []; const ok = (c, what) => { if (c) good++; else bad.push(what); };
(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--headless=new'] });
  async function open(motion) {
    const p = await (await browser.newContext({ viewport: { width: 1000, height: 700 } })).newPage(); p.on('pageerror', e => bad.push('error: ' + e.message));
    // the strictest rules a site can have: no pictures, no styles or scripts from anywhere but its own
    await p.route('http://strike.test/**', r => r.fulfill({ contentType: 'text/html', headers: { 'content-security-policy': "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'" }, body: HTML }));
    await p.addInitScript(stub); await p.addInitScript(inject(motion)); await p.goto('http://strike.test/'); return p;
  }
  const code = async (p, gap = 60) => { for (const k of CODE) { await p.keyboard.press(k); await p.waitForTimeout(gap); } };
  const got = p => p.evaluate(() => { const a = __posted.map(m => m.m || m).filter(m => m.t === 'strike').map(m => m.n).join(''); __posted.length = 0; return a; });
  const p = await open('full');
  await p.mouse.move(420, 480); await code(p);
  ok(await got(p) === '345', 'the code on a page');
  await p.waitForTimeout(400); ok(await p.evaluate(() => scrollY) > 60, 'the page scrolled with the arrows as always');
  ok(await p.locator('sidearm-code').count() === 0, 'the plate is gone before the picture is taken');
  await p.keyboard.press('ArrowUp'); await p.keyboard.press('ArrowRight'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(260);
  ok(await p.locator('sidearm-code').count() === 1, 'three arrows: the plate'); await p.evaluate(() => scrollTo(0, 0)); await p.waitForTimeout(100); await p.screenshot({ path: path.join(OUT, 'strike-code.png') });
  await p.waitForTimeout(1200); ok(await p.locator('sidearm-code').count() === 0, 'and it leaves by itself'); await got(p);
  for (const [sel, what] of [['#i', 'a field'], ['#e', 'editable text'], ['x-f input', 'a field inside a component']]) { await p.click(sel); await code(p); ok(await got(p) === '', 'typing in ' + what); }
  await p.focus('#g'); await code(p); ok(await got(p) === '' && await p.evaluate(() => moves) === 5, 'a game that takes the arrows keeps them');
  await p.evaluate(() => document.activeElement.blur());
  for (const k of CODE) { await p.keyboard.press('Shift+' + k); } ok(await got(p) === '', 'with Shift it is something else');
  await p.evaluate(c => c.forEach(k => document.body.dispatchEvent(new KeyboardEvent('keydown', { key: k, bubbles: true }))), CODE); await p.waitForTimeout(50); ok(await got(p) === '', 'a page can not press it by itself');
  await p.evaluate(() => { for (const n of [3, 4, 5]) __deliver({ t: 'strike-show', n }); }); ok(await got(p) === '345', 'from the command bar');
  await p.waitForTimeout(500);

  // the way MainForm.Strike.cs does it
  async function strike(p, motion) {
    const c = await p.context().newCDPSession(p), image = motion === 'full' ? (await p.screenshot({ type: 'jpeg', ...STILL })).toString('base64') : null;
    const frame = (await c.send('Page.getFrameTree')).frameTree.frame.id, id = (await c.send('Page.createIsolatedWorld', { frameId: frame, worldName: 'sidearm-strike' })).executionContextId;
    const run = async e => { const r = await c.send('Runtime.evaluate', { expression: e, contextId: id, returnByValue: true }); if (r.exceptionDetails) bad.push(motion + ': ' + JSON.stringify(r.exceptionDetails).slice(0, 300)); return r.result.value; };
    await run(fs.readFileSync(path.join(UI, 'strike.js'), 'utf8') + '\nvar strikeNow = sidearmStrike(' + JSON.stringify({ x: 560, y: 470, motion, image, label: '500 кг', unit: 'с', comma: true }) + '); 0');
    return run;
  }
  const same = p => p.evaluate(() => document.documentElement.outerHTML + scrollY + document.activeElement.tagName);
  await Promise.all(['full', 'calm', 'off'].map(async motion => {
    const p = await open(motion), before = await same(p), shot = await p.screenshot(STILL); await strike(p, motion);
    ok(await p.evaluate(() => typeof sidearmStrike + typeof strikeNow) === 'undefinedundefined', motion + ': nothing of it is on the page');
    ok(await p.evaluate(() => document.querySelector('sidearm-strike').shadowRoot) === null, motion + ': nor can the page look in');
    if (motion !== 'full') { await p.waitForTimeout(motion === 'off' ? 600 : 2350); await p.screenshot({ path: path.join(OUT, 'strike-' + motion + '.png'), ...STILL }); }
    await p.waitForSelector('sidearm-strike', { state: 'detached', timeout: 12000 });
    const after = await same(p); ok(after === before, motion + ': the page is as it was');
    ok(shot.equals(await p.screenshot(STILL)), motion + ': to the pixel');
  }));
  const q = await open('full'); let run = await strike(q, 'full');
  await q.waitForTimeout(900); await q.mouse.click(600, 440); ok(await q.evaluate(() => hits) === 1 && await q.locator('sidearm-strike').count() === 1, 'a click goes through, and the beacon stays');
  await q.waitForTimeout(3000); await q.screenshot({ path: path.join(OUT, 'strike-full.png') });
  await q.mouse.click(600, 440); await q.waitForTimeout(700); ok(await q.evaluate(() => hits) === 2 && await q.locator('sidearm-strike').count() === 0, 'a click after the blast: goes through too, and clears it at once');
  run = await strike(q, 'full'); await q.waitForTimeout(500); await run('strikeNow.stop(); 0'); ok(await q.locator('sidearm-strike').count() === 0, 'holstered: over at once');

  // the light: one swell and no flashes. On a black page no frame may be much brighter than the one before, and all of it together stays far from white
  await q.evaluate(() => { document.body.innerHTML = ''; document.body.style.background = '#000'; });
  await q.addScriptTag({ content: fs.readFileSync(path.join(UI, 'strike.js'), 'utf8') }).catch(() => {});
  run = await strike(q, 'full'); await run('strikeNow.stop(); 0');
  const light = await run(`(() => { const s = sidearmStrike({ x: 560, y: 470, motion: 'full', held: true, label: 'x', image: (() => { const c = document.createElement('canvas'); c.width = 1000; c.height = 700; c.getContext('2d').fillRect(0, 0, 1000, 700); return c; })() });
    const c = document.createElement('canvas'); c.width = 50; c.height = 35; const x = c.getContext('2d', { willReadFrequently: true }), out = [];
    for (let t = 3.35; t < 4.6; t += 1 / 30) { s.draw(t); x.clearRect(0, 0, 50, 35); x.drawImage(s.canvas, 0, 0, 50, 35); const d = x.getImageData(0, 0, 50, 35).data; let m = 0; for (let i = 0; i < d.length; i += 4) m += (.2126 * d[i] + .7152 * d[i + 1] + .0722 * d[i + 2]) * d[i + 3] / 65025; out.push(m / 1750); } s.stop(); return out; })()`);
  const top = Math.max(...light), jump = Math.max(...light.map((v, i) => i ? v - light[i - 1] : 0));
  ok(top < .6 && jump < .12, 'soft light: the brightest frame ' + top.toFixed(2) + ', the biggest step ' + jump.toFixed(2));
  await browser.close();
  bad.forEach(b => console.log('FAIL ' + b)); console.log(`light: at most ${top.toFixed(2)} of white, ${jump.toFixed(2)} in a frame`); console.log(bad.length ? bad.length + ' FAILED' : 'strike: all ' + good + ' passed');
  process.exit(bad.length ? 1 : 0);
})();
