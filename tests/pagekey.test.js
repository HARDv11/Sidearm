// 0.9.8: the page script signs everything it sends with a per-run key, which a web page's own scripts never see.
// A static check: one way out (post), the key taken out of CFG before anything else can read it.
const fs = require('fs'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'ui', 'inject.js'), 'utf8');
let fails = 0;
const ok = (c, what) => { if (!c) { fails++; console.log('FAIL ' + what); } };
const count = (re) => (src.match(re) || []).length;
ok(src.includes('/*SIDEARM_CFG*/{}'), 'the shell has its placeholder to fill');
ok(/var KEY = CFG\.key; delete CFG\.key;/.test(src), 'the key is read once and removed from CFG');
ok(src.indexOf('delete CFG.key') < src.indexOf('function post('), 'removed before post() is defined');
ok(count(/\.postMessage\b/g) === 1 && /wv\.postMessage\.bind\(wv\)/.test(src), 'chrome.webview.postMessage is touched once, to bind it');
ok(count(/rawPost\(/g) === 1, 'rawPost is called only inside post()');
ok(/function post\(m\) \{ try \{ rawPost\(KEY \? \{ k: KEY, m: m \} : m\); \} catch \(e\) \{\} \}/.test(src), 'post() wraps as { k, m }');
ok(!/window\.(KEY|CFG)\b/.test(src) && !/\bwindow\[['"](KEY|CFG)/.test(src), 'neither KEY nor CFG is put on window');
console.log(fails ? fails + ' FAILED' : 'all passed');
process.exit(fails ? 1 : 0);
