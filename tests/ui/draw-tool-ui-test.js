// 1.0: the live tool on the drawing page (draw-tool.js): it stands where the line is, leans, sways, comes to rest, takes the
// color, follows a tablet's tilt, obeys Motion and the menu, and costs the line nothing.   node tests/ui/draw-tool-ui-test.js en|uk      (ui/ served on :8765)
const { chromium } = require('playwright-core'), path = require('path'), fs = require('fs');
const LANG = process.argv[2] || 'en', OUT = (process.env.OUT || path.join(__dirname, 'shots')) + '/'; fs.mkdirSync(OUT, { recursive: true });
let good = 0, bad = 0; const ok = (c, what) => { if (c) good++; else { bad++; console.log('FAIL ' + what); } };
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--headless=new'] });
  const c = await b.newContext({ viewport: { width: 1200, height: 760 } });
  await c.addInitScript(`(() => { try{localStorage.setItem('sidearm.lang','${LANG}')}catch(e){}
    const L=[]; window.__posted=[]; window.chrome=window.chrome||{}; window.chrome.webview={postMessage:m=>window.__posted.push(m), addEventListener:(t,f)=>L.push(f)}; window.__deliver=d=>L.forEach(f=>f({data:d}));
    // the tool is reached the way the page reaches it; the clock is stepped by hand
    let T; Object.defineProperty(window,'SidearmDrawTool',{get:()=>T,set:v=>{T={shade:v.shade,make:x=>window.__hand=v.make(x)}}});
    let q=[], n=0, now=1000; window.requestAnimationFrame=f=>{q.push([++n,f]);return n}; window.cancelAnimationFrame=i=>{q=q.filter(x=>x[0]!==i)};
    window.__tick=k=>{let i=0;for(;i<k&&q.length;i++){now+=1000/60;const w=q;q=[];w.forEach(x=>x[1](now))}return i};
    Element.prototype.setPointerCapture=()=>{};
    window.__pt=(t,x,y,o)=>document.getElementById('stage').dispatchEvent(new PointerEvent(t,Object.assign({clientX:x,clientY:y,bubbles:true,cancelable:true,pointerId:1,pointerType:'mouse',button:t==='pointerdown'?0:-1,buttons:t==='pointerup'?0:1},o))); })();`);
  const p = await c.newPage(); p.on('pageerror', e => ok(false, e.message)); await p.goto('http://127.0.0.1:8765/draw.html?new=1');
  await p.evaluate(() => __deliver({ t: 'draw-load', id: 'x', fresh: false, title: 'x', cfg: {}, doc: JSON.stringify({ v: 1, w: 1600, h: 1000, paper: '#fbfaf6', items: [] }) })); await p.waitForTimeout(200);
  const st = () => p.evaluate(() => { const s = __hand.state(); s.on = __hand.on(); s.cursor = getComputedStyle(document.getElementById('stage')).cursor; return s; });
  const go = (t, x, y, o) => p.evaluate(a => __pt(...a), [t, x, y, o]), tick = k => p.evaluate(k => __tick(k), k);
  const src = n => p.evaluate(n => decodeURIComponent(document.querySelector('[data-tool="' + n + '"] img').src), n);
  const ink = () => p.evaluate(() => { const c = document.getElementById('ink'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 7; for (let i = 0; i < d.length; i += 4) if (d[i + 3]) h = (h * 31 + i + d[i + 3]) % 1000000007; return h; });

  let s = await st(); ok(!s.on && s.cursor === 'crosshair', 'nothing before the pointer comes');
  await go('pointermove', 500, 400); s = await st(); ok(s.on && s.x === 500 && s.y === 400 && s.cursor === 'none', 'it comes with the pointer, which steps aside');
  const steps = await tick(600); s = await st(); ok(steps < 400 && !s.running, 'it comes to rest and nothing runs, after ' + steps + ' frames'); const rest = s.lean;
  for (const t of ['pen', 'brush', 'marker', 'eraser']) { await p.keyboard.press({ pen: 'p', brush: 'b', marker: 'h', eraser: 'e' }[t]); await tick(500); s = await st(); ok(s.kind === t && !s.running, t + ' is picked'); }

  // the movement
  await p.keyboard.press('b'); await tick(600); await go('pointerdown', 500, 400); for (let i = 1; i <= 14; i++) { await go('pointermove', 500 + i * 18, 400); await tick(1); }
  s = await st(); ok(s.lean[0] > rest[0] + .1 && s.bend[0] > 5 && s.lift < 6, 'drawn to the right: it leans there, the hair bends, it is down, got ' + JSON.stringify(s)); ok(s.x === 752, 'the tip is where the line ends');
  await p.screenshot({ path: OUT + 'draw-tool-' + LANG + '.png' });
  for (let i = 1; i <= 14; i++) { await go('pointermove', 752 - i * 20, 400 + i * 4); await tick(1); } s = await st(); ok(s.lean[0] < rest[0] - .2 && s.bend[0] < -3, 'turned back: it swings over');
  let over = 0, was = s.lean[0]; for (let i = 0; i < 90; i++) { await tick(1); s = await st(); if (s.lean[0] > rest[0] + .02) over = 1; } ok(over, 'stopped: it sways past its rest'); await tick(600); s = await st(); ok(!s.running && Math.abs(s.lean[0] - rest[0]) < .02, 'and stands still'); await go('pointerup', 472, 456);
  const live = await ink();

  // the color on the tips
  for (const [k, col] of [['8', '#3e8ef7'], ['7', '#46a758']]) { await p.keyboard.press(k); ok((await st()).color === col, 'the tip on the sheet is ' + col); for (const n of ['brush', 'marker']) ok((await src(n)).includes('fill="' + col + '"'), n + ' in the toolbar: ' + col); ok(!/#FFE066|#C9A21C|#FFF3B0/.test(await src('marker')), 'no yellow left on the highlighter'); }
  await p.evaluate(() => document.querySelector('[data-c=rainbow]').click()); ok((await src('brush')).includes('url(#rb)'), 'the rainbow on the tip'); await p.keyboard.press('4');
  ok(await p.evaluate(async () => { const i = document.querySelector('[data-tool=brush] img'); await i.decode(); return i.naturalWidth === 93; }), 'the picture is still a picture');

  // a tablet: its tilt and pressure, its eraser end
  const pen = { pointerType: 'pen', pressure: .8, tiltX: -40, tiltY: 20 }; await go('pointerdown', 600, 300, pen); await tick(600); s = await st(); ok(s.lean[0] < -.4 && s.lean[1] > .2, 'it leans as the pen does, got ' + s.lean); await go('pointermove', 640, 300, pen);
  s = await st(); ok(s.x > 610 && s.x < 632, 'its tip stays on the steadied line, got ' + s.x); await go('pointerup', 640, 300, { pointerType: 'pen' }); await go('pointerdown', 600, 300, Object.assign({}, pen, { button: 5, buttons: 32 })); ok((await st()).kind === 'eraser', 'the eraser end is an eraser'); await go('pointerup', 600, 300); await go('pointermove', 600, 300); ok((await st()).kind === 'brush', 'and the brush again');

  // when it goes away
  await p.keyboard.press('t'); s = await st(); ok(!s.on && s.cursor === 'text', 'none for text'); await p.keyboard.press('b'); await p.keyboard.down(' '); s = await st(); ok(!s.on && s.cursor === 'grab', 'none while the sheet is moved'); await p.keyboard.up(' '); ok((await st()).on, 'back after');
  await p.evaluate(() => document.getElementById('stage').dispatchEvent(new PointerEvent('pointerleave'))); ok(!(await st()).on, 'none off the sheet');
  await p.evaluate(() => { document.documentElement.dataset.motion = 'calm'; }); await go('pointermove', 500, 400); await tick(5); for (let i = 1; i < 9; i++) { await go('pointermove', 500 + i * 30, 400); await tick(1); } s = await st(); ok(s.on && !s.running && s.lean[0] === rest0(s) && s.bend[0] === 0, 'calm: it follows without swaying'); function rest0() { return .53; }
  await p.evaluate(() => { document.documentElement.dataset.motion = 'off'; }); await p.waitForTimeout(30); s = await st(); ok(!s.on && s.cursor === 'crosshair', 'off: the usual pointer');

  // the line itself is the same with and without it
  await p.evaluate(() => { document.documentElement.dataset.motion = 'full'; }); await p.click('#more'); const item = p.locator('.dw-menu button', { hasText: LANG === 'uk' ? 'Сховати живий інструмент' : 'Hide the live tool' }); ok(await item.count() === 1, 'the menu has it'); await item.click(); await go('pointermove', 500, 400); ok(!(await st()).on, 'hidden from the menu');
  const draw = () => p.evaluate(() => { let t = 5000; const was = performance.now; performance.now = () => t; const run = () => { for (let i = 0; i < 80; i++) { t += 8; __pt(i ? 'pointermove' : 'pointerdown', 300 + i * 5, 300 + Math.sin(i / 6) * 90); __tick(1); } __pt('pointerup', 0, 0); }; run(); performance.now = was; });
  await p.keyboard.press('Control+z'); const base = await ink(); await draw(); const off = await ink(); await p.keyboard.press('Control+z'); ok(base !== off && await ink() === base, 'a line, taken back');
  await p.click('#more'); await p.locator('.dw-menu button', { hasText: LANG === 'uk' ? 'Показати живий інструмент' : 'Show the live tool' }).click(); await draw(); ok(await ink() === off, 'the same line, pixel for pixel, with the tool shown'); ok(live !== 7, 'and there was ink');
  const cost = await p.evaluate(() => { const t = performance.now(); for (let i = 0; i < 400; i++) { __pt('pointermove', 300 + i % 500, 300 + Math.sin(i / 9) * 90); __tick(1); } return (performance.now() - t) / 400; }); ok(cost < 3, 'a frame of it is cheap, got ' + cost.toFixed(2) + ' ms');
  await b.close(); console.log(good + ' passed, ' + bad + ' failed (the live tool, ' + LANG + ')'); process.exit(bad ? 1 : 0);
})();
