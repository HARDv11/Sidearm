/* 1.0: data\notes.txt as folders and separate notes, for the notes page (notes.js). Pure functions, tested on their own.
   The file stays plain text that every look shares. A line "# Name" starts a folder. Inside a folder a note ends at an empty line,
   and a line from the command bar ("[25.12 21:47] …") is always a note of its own. A note's own empty lines are kept as a single space.
   "[x] " and "[ ] " at the start of a line are a tick box. unfold(fold(text)) gives back the very same text (Windows line ends become plain ones). */
(function (root) {
  'use strict';
  var HEAD = /^#\s+(\S.*?)\s*$/, STAMP = /^(?:\[[x ]\] )?\[\d\d\.\d\d \d\d:\d\d\] /i;
  /** One line: { box, done, at, text } */
  function line(l) { var m = /^(\[([x ])\] )?(?:\[(\d\d\.\d\d \d\d:\d\d)\] )?([\s\S]*)$/i.exec(l); return { box: !!m[1], done: !!m[1] && m[2] !== ' ', at: m[3] || '', text: m[4] }; }
  function unline(x) { return (x.done ? '[x] ' : x.box ? '[ ] ' : '') + (x.at ? '[' + x.at + '] ' : '') + x.text; }

  function fold(text) {
    var out = [{ name: '', head: null, notes: [], tail: 0 }], f = out[0], gap = 0, cur = null;
    String(text || '').replace(/\r\n?/g, '\n').split('\n').forEach(function (l) {
      var m = HEAD.exec(l);
      if (m) { f.tail = gap; gap = 0; cur = null; f = { name: m[1], head: l, notes: [], tail: 0 }; out.push(f); }
      else if (l === '') { gap++; cur = null; }
      else if (cur && !STAMP.test(l)) cur.lines.push(l);
      else { cur = { gap: gap, lines: [l] }; gap = 0; f.notes.push(cur); }
    });
    f.tail = gap; return out;
  }
  function unfold(list) {
    var out = [];
    list.forEach(function (f, i) {
      if (i) out.push(f.head != null && (HEAD.exec(f.head) || [])[1] === f.name ? f.head : '# ' + f.name);
      f.notes.forEach(function (n, j) { var g = n.gap; if (j && !g && !STAMP.test(n.lines[0])) g = 1; while (g--) out.push(''); n.lines.forEach(function (l) { out.push(l === '' ? ' ' : l); }); });
      for (var t = f.tail; t > 0; t--) out.push('');
    });
    return out.join('\n');
  }

  function note(title) { return { gap: 1, lines: [title || ' '] }; }
  function title(n) { return line(n.lines[0]).text.trim(); }
  function body(n) { return n.lines.slice(1).map(function (l) { return l === ' ' ? '' : l; }); }
  function setTitle(n, v) { var x = line(n.lines[0]); x.text = v.replace(/[\r\n]+/g, ' ').replace(/^#(?=\s)/, '\uff03') || (x.at || x.box ? '' : ' '); n.lines[0] = unline(x); }
  function setBody(n, text) { var b = String(text).replace(/\r/g, ''); n.lines = [n.lines[0]].concat(b === '' ? [] : b.split('\n').map(function (l) { return l === '' ? ' ' : l.replace(/^#(?=\s+\S)/, '\uff03').replace(/^(\[\d\d\.\d\d \d\d:\d\d\] )/, ' $1'); })); }
  function isList(n) { return n.lines.slice(1).some(function (l) { return line(l).box; }); }
  /** Lines become boxes to tick, or the other way round. */
  function toList(n, on) { n.lines = [n.lines[0]].concat(n.lines.slice(1).filter(function (l) { return !on || l.trim(); }).map(function (l) { var x = line(l); if (on) x.box = true; else x.box = x.done = false; return unline(x); })); if (on && n.lines.length === 1) n.lines.push('[ ] '); }
  function tick(n, i) { var x = line(n.lines[i]); x.done = !x.done; x.box = true; n.lines[i] = unline(x); }
  function has(n, words) { var t = n.lines.join('\n').toLowerCase(); return words.toLowerCase().split(/\s+/).every(function (w) { return t.indexOf(w) >= 0; }); }
  /** Lines that came from the bar while something here wasn't saved yet: what's in now and wasn't in was. */
  function arrived(was, now) { var had = {}; String(was).split('\n').forEach(function (l) { had[l] = (had[l] || 0) + 1; }); return String(now).split('\n').filter(function (l) { if (had[l]) { had[l]--; return false; } return STAMP.test(l); }); }

  var api = { fold: fold, unfold: unfold, line: line, unline: unline, note: note, title: title, body: body, setTitle: setTitle, setBody: setBody, isList: isList, toList: toList, tick: tick, has: has, arrived: arrived };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.SidearmNotes = api;
})(typeof window !== 'undefined' ? window : this);
