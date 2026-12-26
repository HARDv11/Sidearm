// Draws ui/contours.svg, the "Contours" backdrop: the heights are random waves that repeat at the edges, so the tile has no
// seams, and every fifth line is a heavy one, as on a real map. node tools/contours.js [seed] > ui/contours.svg
const W = 1080, H = 840, STEP = 6, GAP = .28, HEAVY = 5;
let seed = +(process.argv[2] || 7); const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 2147483647; };
const waves = [];
for (let kx = -9; kx <= 9; kx++) for (let ky = 0; ky <= 7; ky++) {
  const f = Math.hypot(kx / W, ky / H) * 1000; if (f < 1.2 || f > 7.6 || (!ky && kx < 0)) continue;
  waves.push([kx / W * 2 * Math.PI, ky / H * 2 * Math.PI, rnd() * 2 * Math.PI, (.5 + rnd()) * Math.exp(-Math.pow((f - 3.3) / 1.9, 2))]);
}
const norm = Math.sqrt(waves.reduce((s, w) => s + w[3] * w[3] / 2, 0));
const at = (x, y) => waves.reduce((s, w) => s + w[3] * Math.cos(w[0] * x + w[1] * y + w[2]), 0) / norm;
// a grid a little wider than the tile, so lines run over the edge and the tile cuts them
const nx = W / STEP + 4, ny = H / STEP + 4, g = [];
for (let j = 0; j <= ny; j++) { g.push([]); for (let i = 0; i <= nx; i++) g[j].push(at((i - 2) * STEP, (j - 2) * STEP)); }
const out = { thin: '', heavy: '' };
for (let n = -14; n <= 14; n++) {
  const v = n * GAP + .013, next = new Map(), pts = new Map();
  const cut = (i, j, down) => { // where the line crosses an edge of a cell: to the right of a corner, or down from it
    const k = i + ',' + j + (down ? 'd' : 'r'); if (pts.has(k)) return k;
    const a = g[j][i], b = down ? g[j + 1][i] : g[j][i + 1], t = (v - a) / (b - a); pts.set(k, [(i - 2 + (down ? 0 : t)) * STEP, (j - 2 + (down ? t : 0)) * STEP]); return k;
  };
  const join = (a, b) => { [[a, b], [b, a]].forEach(p => { if (!next.has(p[0])) next.set(p[0], []); next.get(p[0]).push(p[1]); }); };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const c = [g[j][i], g[j][i + 1], g[j + 1][i + 1], g[j + 1][i]].map(x => x > v), e = [];
    if (c[0] !== c[1]) e.push(cut(i, j)); if (c[1] !== c[2]) e.push(cut(i + 1, j, true)); if (c[2] !== c[3]) e.push(cut(i, j + 1)); if (c[3] !== c[0]) e.push(cut(i, j, true));
    if (e.length === 2) join(e[0], e[1]);
    else if (e.length === 4) { const mid = (g[j][i] + g[j][i + 1] + g[j + 1][i + 1] + g[j + 1][i]) / 4 > v; if (mid === c[0]) { join(e[0], e[1]); join(e[2], e[3]); } else { join(e[0], e[3]); join(e[1], e[2]); } }
  }
  const left = new Set(next.keys()), ends = [...next.keys()].filter(k => next.get(k).length === 1);
  for (const start of ends.concat([...next.keys()])) {
    if (!left.has(start)) continue;
    const line = [], loop = next.get(start).length === 2; let k = start;
    while (k) { left.delete(k); line.push(pts.get(k)); k = next.get(k).find(x => left.has(x)); }
    // points closer than a step only make the line shake
    let p = line.filter((q, i) => i % 3 === 0 || i === line.length - 1 && !loop); if (p.length < 4) continue;
    const r = q => [Math.round(q[0] * 2), Math.round(q[1] * 2)], mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    let d; const q = (c, e) => { const C = r(c), E = r(e), s = 'q' + [C[0] - o[0], C[1] - o[1], E[0] - o[0], E[1] - o[1]].join(' ').replace(/ -/g, '-'); o = E; return s; };
    let o = r(loop ? mid(p[p.length - 1], p[0]) : p[0]); d = 'M' + o.join(' ');
    if (loop) p.forEach((c, i) => { d += q(c, mid(c, p[(i + 1) % p.length])); }); else for (let i = 1; i < p.length - 1; i++) d += q(p[i], i === p.length - 2 ? p[i + 1] : mid(p[i], p[i + 1]));
    out[n % HEAVY ? 'thin' : 'heavy'] += d + (loop ? 'z' : '');
  }
}
process.stdout.write(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W * 2} ${H * 2}" fill="none" stroke="#000" stroke-linejoin="round"><path stroke-width="1.8" stroke-opacity=".62" d="${out.thin}"/><path stroke-width="4.4" d="${out.heavy}"/></svg>\n`);
