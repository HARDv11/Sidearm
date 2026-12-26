// 1.0: softer light tones on an HDR monitor (inject.js): real pages, real pixels.   node tests/ui/hdr-ui-test.js
const { chromium } = require('playwright-core'), fs = require('fs'), path = require('path'), http = require('http');
const UI = path.join(__dirname, '..', '..', 'ui');
let good = 0, bad = 0; const ok = (c, what) => { if (c) good++; else { bad++; console.log('FAIL ' + what); } };
const END = 0.8, TABLE = Array.from({ length: 33 }, (_, i) => { const x = i / 32, k = END / 2; if (x <= k) return x; const t = (x - k) / (1 - k), a = (1 - k) / (END - k); return k + (END - k) * a * t / (1 + (a - 1) * t); }).map(v => +v.toFixed(4)).join(' ');
function script(more) {
  let shapes = fs.readFileSync(path.join(UI, 'shapes.js'), 'utf8'); shapes = shapes.slice(0, shapes.indexOf('/*EXPORT*/'));
  const conf = Object.assign({ lookup: false, theme: 'dark', accent: '#d4a24c', gestures: {}, myGestures: [], joy: { on: false }, dict: null, fontBase: 'http://127.0.0.1:1/' }, more);
  return fs.readFileSync(path.join(UI, 'inject.js'), 'utf8').replace('/*SIDEARM_CFG*/{}', JSON.stringify(conf)).replace('/*SIDEARM_SHAPES*/', shapes);
}
const PAGES = {
  '/plain': '<!doctype html><html style="background:#fff"><body style="margin:0;height:3000px"><div style="position:fixed;right:0;bottom:0;width:40px;height:40px;background:#f00" id="fix"></div><div style="width:40px;height:40px;background:#333"></div><dialog id="d" style="background:#fff;border:0;width:200px;height:200px"></dialog></body>',
  '/strict': '<!doctype html><body style="background:#fff">strict</body>',
  '/inverted': '<!doctype html><html style="background:#fff;filter:invert(1)"><body>dark by its own filter</body>',
  '/rude': '<!doctype html><body style="background:#fff">x<script>addEventListener("DOMContentLoaded",()=>{document.adoptedStyleSheets=[];document.querySelectorAll("svg").forEach(n=>n.remove())})</script></body>'
};
(async () => {
  const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html'); if (q.url === '/strict') r.setHeader('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'"); r.end(PAGES[q.url] || ''); });
  await new Promise(r => srv.listen(0, '127.0.0.1', r)); const at = 'http://127.0.0.1:' + srv.address().port;
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--headless=new'] }), eye = await b.newPage();
  const open = async (url, conf) => {
    const p = await b.newPage({ viewport: { width: 600, height: 400 } }); p.on('pageerror', e => ok(false, url + ': ' + e.message));
    await p.addInitScript('(()=>{const L=[];window.__posted=[];window.__say=m=>L.forEach(f=>f({data:m}));window.chrome={webview:{postMessage:m=>window.__posted.push(m),addEventListener:(t,f)=>L.push(f)}}})()');
    await p.addInitScript(script(conf)); await p.goto(at + url); await p.waitForTimeout(150); return p;
  };
  const px = async (p, x, y) => { const s = (await p.screenshot({ clip: { x, y, width: 1, height: 1 } })).toString('base64'); return eye.evaluate(async s => { const i = new Image(); i.src = 'data:image/png;base64,' + s; await i.decode(); const g = document.createElement('canvas').getContext('2d'); g.drawImage(i, 0, 0); return [...g.getImageData(0, 0, 1, 1).data].slice(0, 3).join(); }, s); };
  const near = (s, v) => s.split(',').every(n => Math.abs(n - v) <= 2);
  let p = await open('/plain', {}); ok(await px(p, 300, 200) === '255,255,255' && !(await p.locator('#sidearm-soft').count()), 'no HDR: the page is untouched'); await p.close();
  p = await open('/plain', { soft: TABLE });
  ok(near(await px(p, 300, 200), 204), 'white ends lower, got ' + await px(p, 300, 200)); ok(near(await px(p, 20, 20), 51), 'dark tones stay, got ' + await px(p, 20, 20));
  await p.evaluate(() => scrollTo(0, 900)); ok(/^20[2-6],0,0$/.test(await px(p, 590, 390)), 'a fixed corner stays in its corner, got ' + await px(p, 590, 390));
  await p.evaluate(() => { scrollTo(0, 0); document.getElementById('d').showModal(); }); ok(near(await px(p, 300, 200), 204), 'a dialog too, got ' + await px(p, 300, 200)); await p.evaluate(() => document.getElementById('d').close());
  await p.evaluate(() => __say({ t: 'soft', table: '', tell: true })); await p.waitForFunction(() => __posted.some(m => (m.m || m).t === 'soft-off')); ok(await px(p, 300, 200) === '255,255,255', 'off for a screenshot: the real white');
  await p.evaluate(t => __say({ t: 'soft', table: t }), TABLE); ok(near(await px(p, 300, 200), 204), 'and back');
  await p.evaluate(() => __say({ t: 'dark', on: true })); const dark = +(await px(p, 300, 200)).split(',')[0]; ok(dark < 60, 'with "force dark" the page is still dark, got ' + dark); await p.evaluate(() => __say({ t: 'dark', on: false })); ok(near(await px(p, 300, 200), 204), 'and light again, softened'); await p.close();
  p = await open('/strict', { soft: TABLE }); ok(near(await px(p, 300, 200), 204), 'a page with a strict policy, got ' + await px(p, 300, 200)); await p.close();
  p = await open('/inverted', { soft: TABLE }); ok(await px(p, 300, 200) === '0,0,0', 'a page dark by its own filter stays dark, got ' + await px(p, 300, 200)); await p.close();
  p = await open('/rude', { soft: TABLE }); await p.waitForTimeout(200); ok(near(await px(p, 300, 200), 204), 'a page that throws our pieces out gets them back, got ' + await px(p, 300, 200)); await p.close();
  await b.close(); srv.close(); console.log(good + ' passed, ' + bad + ' failed (softer on HDR)'); process.exit(bad ? 1 : 0);
})();
