// 0.9.8: the scroll joystick on web maps. A map doesn't scroll, it pans by dragging, so there the joystick drags it.
// Real map libraries (Leaflet, MapLibre on a canvas) and a home-made canvas map that knows only mouse events.
//   node tests/ui/map-joy-test.js
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path');
const UI = path.join(__dirname, '..', '..', 'ui');
const NM = path.join(__dirname, 'node_modules');
const stub = `(() => { window.__posted=[]; window.chrome={webview:{postMessage:m=>window.__posted.push(m), addEventListener:()=>{}}}; })();`;
const results = {}, errors = [];

function injectScript() {
  let shapes = fs.readFileSync(path.join(UI, 'shapes.js'), 'utf8');
  shapes = shapes.slice(0, shapes.indexOf('/*EXPORT*/'));
  const conf = { lookup: false, theme: 'dark', middleGlance: true, accent: '#d4a24c', onAccent: '#17120a', gestures: {}, myGestures: [],
    joy: { on: true, speed: 5, key: 'Alt+J' }, selColor: '', ravenTitle: 'Raven', dict: null, fontBase: 'http://127.0.0.1:1/' };
  return fs.readFileSync(path.join(UI, 'inject.js'), 'utf8').replace('/*SIDEARM_CFG*/{}', JSON.stringify(conf)).replace('/*SIDEARM_SHAPES*/', shapes).replace('/*SIDEARM_TRAIL*/', () => fs.readFileSync(path.join(UI, 'gesture-trail.js'), 'utf8').split('/*EXPORT*/')[0]);
}

const PAGES = {
  leaflet: `<!doctype html><html><head><link rel="stylesheet" href="/leaflet.css"><script src="/leaflet.js"></script>
<style>html,body,#m{margin:0;height:100%}</style></head><body><div id="m"></div><script>
window.map=L.map('m',{crs:L.CRS.Simple,minZoom:-2}).setView([0,0],0);L.rectangle([[-500,-500],[500,500]],{color:'#d4a24c'}).addTo(map);
window.where=()=>{const c=map.getCenter();return [c.lng,c.lat]};window.clicks=0;map.on('click',()=>clicks++);</script></body></html>`,
  maplibre: `<!doctype html><html><head><link rel="stylesheet" href="/maplibre-gl.css"><script src="/maplibre-gl.js"></script>
<style>html,body,#m{margin:0;height:100%}</style></head><body><div id="m"></div><script>
window.map=new maplibregl.Map({container:'m',style:{version:8,sources:{},layers:[{id:'bg',type:'background',paint:{'background-color':'#9ab'}}]},center:[30.5,50.45],zoom:10,fadeDuration:0});
window.where=()=>{const c=map.getCenter();return [c.lng,c.lat]};window.clicks=0;map.on('click',()=>clicks++);</script></body></html>`,
  canvas: `<!doctype html><html><body style="margin:0;overflow:hidden"><canvas id="c"></canvas><script>
const c=document.getElementById('c');c.width=innerWidth;c.height=innerHeight;let ox=0,oy=0,drag=null;window.clicks=0;
const g=c.getContext('2d');function draw(){g.fillStyle='#bcd';g.fillRect(0,0,c.width,c.height);g.fillStyle='#d4a24c';for(let i=-20;i<20;i++)for(let j=-20;j<20;j++)g.fillRect(ox+i*80,oy+j*80,30,30)}draw();
c.addEventListener('mousedown',e=>{if(e.button===0)drag=[e.clientX-ox,e.clientY-oy]});
window.addEventListener('mousemove',e=>{if(drag){ox=e.clientX-drag[0];oy=e.clientY-drag[1];draw()}});
window.addEventListener('mouseup',()=>{drag=null});c.addEventListener('click',()=>clicks++);
window.where=()=>[-ox,-oy];</script></body></html>`,
};

(async () => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: 1000, height: 700 } });
  for (const name of Object.keys(PAGES)) {
    const p = await ctx.newPage();
    p.on('pageerror', e => errors.push(name + ': ' + e.message));
    await p.route('http://maps.test/**', r => {
      const u = new URL(r.request().url()).pathname;
      const file = { '/leaflet.js': 'leaflet/dist/leaflet.js', '/leaflet.css': 'leaflet/dist/leaflet.css',
        '/maplibre-gl.js': 'maplibre-gl/dist/maplibre-gl.js', '/maplibre-gl.css': 'maplibre-gl/dist/maplibre-gl.css' }[u];
      if (file) return r.fulfill({ contentType: u.endsWith('.css') ? 'text/css' : 'text/javascript', body: fs.readFileSync(path.join(NM, file)) });
      return r.fulfill({ contentType: 'text/html', body: PAGES[name] });
    });
    await p.addInitScript(stub);
    await p.addInitScript(injectScript());
    await p.goto('http://maps.test/' + name);
    await p.waitForFunction(() => window.where && window.where());
    await p.waitForTimeout(400);
    const r = {};
    const before = await p.evaluate(() => where());
    // hold the middle button and pull down and right: the view goes down and right
    await p.mouse.move(500, 350);
    await p.mouse.down({ button: 'middle' });
    r.joyOn = await p.evaluate(() => !!document.querySelector('sidearm-joystick'));
    await p.mouse.move(620, 470, { steps: 6 });
    // it goes one way all the time: no jerking back and forth (its own made-up moves must not count as the mouse)
    const track = [];
    for (let i = 0; i < 12; i++) { track.push(await p.evaluate(() => where())); await p.waitForTimeout(60); }
    r.steady = track.every((q, i) => i === 0 || q[0] >= track[i - 1][0] - 1e-9);
    await p.mouse.up({ button: 'middle' });
    await p.waitForTimeout(400);
    const after = await p.evaluate(() => where());
    r.movedRight = after[0] > before[0];
    // Leaflet CRS.Simple and MapLibre: latitude goes up the screen; the canvas map: y goes down
    r.movedDown = name === 'canvas' ? after[1] > before[1] : after[1] < before[1];
    r.gone = await p.evaluate(() => !document.querySelector('sidearm-joystick'));
    // a short middle click leaves it on: then it moves with the mouse alone, and a click ends it without a click on the map
    const b2 = await p.evaluate(() => where());
    await p.mouse.click(500, 350, { button: 'middle' });
    await p.mouse.move(380, 350, { steps: 4 });
    await p.waitForTimeout(400);
    await p.mouse.click(380, 350);
    await p.waitForTimeout(300);
    const a2 = await p.evaluate(() => where());
    r.toggleMovedLeft = a2[0] < b2[0];
    r.noClick = await p.evaluate(() => window.clicks === 0);
    r.gone2 = await p.evaluate(() => !document.querySelector('sidearm-joystick'));
    // an ordinary drag with the left button still pans the map as before
    const b3 = await p.evaluate(() => where());
    await p.mouse.move(500, 350); await p.mouse.down(); await p.mouse.move(400, 350, { steps: 5 }); await p.mouse.up();
    await p.waitForTimeout(300);
    r.ownDrag = (await p.evaluate(() => where()))[0] > b3[0];
    results[name] = r;
    await p.close();
  }
  await browser.close();
  results.errors = errors;
  console.log(JSON.stringify(results, null, 1));
  const bad = Object.keys(PAGES).filter(n => Object.values(results[n]).some(v => v !== true));
  process.exit(bad.length || errors.length ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
