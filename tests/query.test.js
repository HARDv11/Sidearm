const Q = require(require('path').join(__dirname, '..', 'ui', 'query.js'));
const cfg = { searchUrl: 'https://www.google.com/search?q={q}', bangs: {
  w:{name:'Wikipedia (EN)',url:'https://en.wikipedia.org/w/index.php?search={q}'},
  wu:{name:'Wikipedia (UK)',url:'https://uk.wikipedia.org/w/index.php?search={q}'},
  t:{name:'Translate',url:'https://translate.google.com/?sl=auto&tl={tl}&text={q}&op=translate'},
  ddg:{name:'DDG',url:'https://duckduckgo.com/?q={q}'}, i:{name:'Images',url:'x?q={q}'}, d:{name:'Dict',url:'d?q=define+{q}'} } };
const cases = [
 ['120*3.5','calc','420'], ['(1500-320)/4','calc','295'], ['2^10','calc','1024'], ['-2^2','calc','-4'],
 ['sqrt(16)+1','calc','5'], ['2pi','calc','6.28318530718'], ['15% of 80','calc','12'], ['3,5*2','calc','7'],
 ['5!','calc','120'], ['10 mod 3','calc','1'], ['1e3+1','calc','1001'], ['7 x 6','calc','42'], ['100/3','calc','33.3333333333'],
 ['1945','search'], ['1945 1991','search'], ['2024-10-15','search'], ['ak-74 effective range','search'], ['t-90m','search'],
 ['+380 67 123 4567','search'], ['e','search'], ['-5','search'], ['pi','search'],
 ['5 ft in cm','units','152.4'], ['30 mph in km/h','units','48.2803'], ['2 lb in kg','units','0.907185'],
 ['100 f in c','units','37.7778'], ['0 °C to °F','units','32'], ['1 gib in mb','units','1073.74'], ['5 ft in kg','search'],
 ['w treaty of westphalia','bang'], ['wu Гетьманщина','bang'], ['!w kyiv','bang'], ['t sitrep','bang'], ['t привіт','bang'],
 ['d irreverent','bang'], ['w','search'], ['youtube.com','url'], ['node.js','search'], ['localhost:3000/x','url'],
 ['https://example.org/a b','search'], ['www.zen-browser.app','url'], ['en.wikipedia.org/wiki/Kyiv','url'], ['3.5','search'],
 ['ddg ukraine eu accession timeline','bang'], ['', 'empty'],
 // 0.9.8: several units at once, added up
 ["5'11",'units','180.34'], ['5\'11"','units','180.34'], ['5′11″','units','180.34'], ['5 ft 11 in','units','180.34'], ['5ft11','units','180.34'],
 ["5'11 in m",'units','1.8034'], ['6 ft 2 in to cm','units','187.96'], ['5 фут 11 дюйм','units','180.34'],
 ['5 кг 50 г','units','5.05'], ['1 год 20 хв','units','80'], ['1 хв 30 с','units','90'], ['5 h 30 min','units','5.5'],
 ['1 м 20 см','units','1.2'], ['5 lb 4 oz','units','2.38136'], ['3 дні 4 год','units','76'], ['5 км в милі','units','3.10686'],
 ['11 in 5 ft','search'], ['5 kg 3 kg','search'], ['5 kg 3 m','search'], ['5 кг 50','search'],
];
let fail=0;
for (const [inp, kind, val] of cases) {
  const r = Q.resolve(inp, cfg);
  let ok = r.kind === kind && (val === undefined || r.copy === val);
  if (!ok) { fail++; console.log('FAIL', JSON.stringify(inp), '→', JSON.stringify(r)); }
}
console.log(Q.resolve('t sitrep',cfg).url); console.log(Q.resolve('t привіт',cfg).url);
console.log(Q.resolve('w treaty of westphalia',cfg).url);
console.log(JSON.stringify(Q.bangSuggestions('w', cfg.bangs)), JSON.stringify(Q.bangSuggestions('w ', cfg.bangs)));
console.log(Q.prettyNumber(1234567.891), Q.resolve('5 ft in cm',cfg).label);
// 0.8: notes and the wrong-layout fix ([input, kind, note text or fix (null = no fix)])
const v08 = [
 ['n buy potions','note','buy potions'], ['note call Vlad','note','call Vlad'], ['н купити зілля','note','купити зілля'],
 ['нотатка подзвонити','note','подзвонити'], ['n','search',null], ['нщгегиу','search','youtube'], ['нщгегиуюсщь','search','youtube.com'],
 ['іеуфь','search','steam'], ['ащкяф','search','forza'], ['ghbdsn','search','привіт'], ['kfcrf','search','ласка'],
 ['привіт','search',null], ['текст','search',null], ['угу','search',null], ['hello','search',null], ['reddit','search',null],
 ['Ліга закон','search',null], ['forza horizon','search',null],
];
for (const [inp, kind, val] of v08) {
  const r = Q.resolve(inp, cfg);
  const got = kind === 'note' ? r.text : (r.fix || null);
  if (r.kind !== kind || got !== val) { fail++; console.log('FAIL', JSON.stringify(inp), '→', JSON.stringify(r)); }
}
// 0.9: clipboard history ([input, kind, filter])
const v09 = [['cb','clips',''], ['cb potion code','clips','potion code'], ['буфер','clips',''], ['clipboard','clips',''],
 ['бф ключ','clips','ключ'], ['cbx','search',undefined], ['w cb','bang',undefined]];
for (const [inp, kind, val] of v09) {
  const r = Q.resolve(inp, cfg);
  if (r.kind !== kind || (val !== undefined && r.filter !== val)) { fail++; console.log('FAIL', JSON.stringify(inp), '→', JSON.stringify(r)); }
}
console.log(fail ? fail+' failures' : 'all '+(cases.length+v08.length+v09.length)+' passed');
// 0.9.8: the English version's rate is the international one, and says so
{
  const er = Q.resolve('100 usd in eur', { rates: { date: '17.12.2026', source: 'ER-API', uah: { USD: 41.5, EUR: 45.1 } } });
  const nbu = Q.resolve('100 usd in eur', { rates: { date: '17.12.2026', source: 'NBU', uah: { USD: 41.5, EUR: 45.1 } } });
  if (er.note !== 'International rate · 17.12.2026' || nbu.note !== 'NBU rate for 17.12') { console.log('FAIL rate notes', er.note, '|', nbu.note); fail++; }
  else console.log('rate notes ok');
}
// 1.0: Tab search: what's typed → the site Tab picks, and what a picked site makes of the text
{
  const own = { bangs: { ...cfg.bangs, er: { name: 'Elden Ring wiki', url: 'https://eldenring.wiki.fextralife.com/search?q={q}' }, r: { name: 'Reddit', url: 'https://www.reddit.com/search/?q={q}' } } };
  const first = (t, c) => (Q.siteMatches(t, c || own)[0] || {}).name;
  const v10 = [['red', 'Reddit'], ['reddit.com', 'Reddit'], ['https://www.reddit.com/', 'Reddit'], ['куввше', 'Reddit'], ['реддіт', 'Reddit'], ['stea', 'Steam'], ['ыеуфь', undefined], ['іеуфь', 'Steam'], ['elden', 'Elden Ring wiki'], ['wiki', 'Wikipedia (EN)'],
    ['вікі', 'Wikipedia (UK)'], ['stack over', 'Stack Overflow'], ['s', undefined], ['forza horizon', undefined], ['twitter', 'X (Twitter)']];
  for (const [t, want] of v10) { const got = first(t, t.startsWith('вікі') ? { bangs: {} } : own); if (got !== want) { console.log('FAIL Tab search', t, '→', got, 'not', want); fail++; } }
  const no = (c, what) => { if (!c) { console.log('FAIL Tab search:', what); fail++; } };
  no(Q.siteMatches('red', own).filter(s => s.name === 'Reddit').length === 1 && Q.siteMatches('red', own)[0].key === 'r', 'your own prefix stands in for the ready site');
  no(first('red', { bangs: {} }) === 'Reddit', 'ready without any prefix');
  const steam = Q.siteMatches('steam', own)[0], r = Q.onSite(' 2+2 ', steam);
  no(r.kind === 'bang' && r.url === 'https://store.steampowered.com/search/?term=2%2B2' && r.typed === 'Steam ⇥ 2+2', 'all that is typed is the search');
  no(Q.resolve(r.typed, own).url === r.url && Q.resolve(r.typed, own).site.name === 'Steam', 'a recent search runs again');
  no(Q.resolve('Gone ⇥ cats', own).query === 'cats', 'a site that is gone: a plain search'); no(Q.resolve('steam cats', own).kind === 'search', 'without Tab nothing changes');
  no(Q.onSite('', steam).kind === 'empty', 'empty'); no(Q.onSite('cats', Q.siteMatches('red', own)[0]).typed === 'r cats', 'a prefix is kept as before');
}
console.log(fail ? fail + ' failures' : 'all passed, Tab search too');
process.exit(fail ? 1 : 0);
