// How gestures look (ui/gesture-trail.js): the line follows the pointer exactly at its tip, loses the tremble,
// the loop sleeps when nothing moves, nothing is painted far from the stroke and nothing stays behind.
const { chromium } = require('playwright-core');
const path = require('path');
const LOOKS = require('../../ui/gesture-trail.js').looks;

(async () => {
  let bad = 0;
  const ok = (v, name) => { if (!v) { bad++; console.log('FAIL ' + name); } };
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/opt/pw-browsers/chromium', args: ['--headless=new'] });
  await Promise.all(['full', 'calm', 'off'].flatMap(m => [[m, false], [m, true]]).map(async ([motion, light]) => {
    const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
    p.on('pageerror', e => ok(false, motion + ': ' + e.message));
    await p.goto('about:blank');
    await p.addScriptTag({ path: path.join(__dirname, '../../ui/gesture-trail.js') });
    for (const look of LOOKS) {
      const r = await p.evaluate(async ([look, light, motion]) => {
        const wait = ms => new Promise(f => setTimeout(f, ms)), frame = () => new Promise(requestAnimationFrame), out = {};
        const t = SidearmTrail.start(document.body, { look, light, motion, color: '#d4a24c' });
        const at = i => { const a = i / 60 * Math.PI * 2; return [900 + Math.cos(a) * 200 + (i % 2 ? 2 : -2), 500 + Math.sin(a) * 200 + (i % 3 ? 2 : -2)]; };
        for (let i = 0; i <= 60; i++) { t.move(...at(i)); if (i % 3 === 0) await frame(); }
        const s = t.state().line, z = s[s.length - 1], e = at(60);
        out.tip = Math.hypot(z.x - e[0], z.y - e[1]);
        const off = s.slice(12, -12).map(q => Math.abs(Math.hypot(q.x - 900, q.y - 500) - 200));
        out.rough = off.reduce((a, v) => a + v, 0) / off.length;
        await wait(2100);
        out.awake = t.state().running; out.bits = t.state().bits;
        const cv = document.querySelector('canvas'), g = cv.getContext('2d'), px = (x, y, w, h) => g.getImageData(x, y, w, h).data.some(v => v);
        out.drawn = px(690, 290, 420, 420);
        out.stray = px(0, 0, 1920, 220) || px(0, 780, 1920, 300) || px(0, 0, 620, 1080) || px(1180, 0, 740, 1080);
        t.end(true, 'circle'); await wait(motion === 'full' ? 1500 : 400);
        out.left = document.querySelectorAll('canvas').length;
        const u = SidearmTrail.start(document.body, { look, light, motion, color: '#d4a24c' }); u.move(5, 5); u.move(90, 90); u.stop();
        out.left2 = document.querySelectorAll('canvas').length;
        return out;
      }, [look, light, motion]);
      const n = `${look} ${motion} ${light ? 'light' : 'dark'}`;
      ok(r.tip < 0.01, n + ': the tip is at the pointer ' + r.tip);
      ok(r.rough < 1.5, n + ': smoother than the hand ' + r.rough);
      ok(r.drawn && !r.stray, n + ': drawn, and only around the stroke');
      const lively = motion === 'full' && (look === 'bolt' || look === 'cosmos'); // these two shimmer for as long as you hold
      ok((!r.bits || lively) && r.awake === lively, n + ': sleeps while the pointer rests');
      ok(!r.left && !r.left2, n + ': nothing left behind');
    }
  }));
  await b.close();
  console.log(bad ? bad + ' failed' : 'gesture-trail: all good');
  process.exit(bad ? 1 : 0);
})();
