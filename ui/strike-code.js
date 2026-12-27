/* 1.0, a secret: a code on the arrow keys, ↑ → ↓ ↓ ↓. This file listens for it and shows the arrows lighting up;
   what it calls is ui/strike.js. Pasted into the page script (inject.js, at its STRIKE mark), so everything here stays in
   that closure. It only ever watches: no key is held back, so pages, games, lists and scrolling get every arrow as always.
   tests/strike.test.js runs the matcher in Node. */
var STRIKE_CODE = ['ArrowUp', 'ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowDown'];

/** How much of the code has been pressed, 0-5. Any other key, or a pause, and it starts over. */
function strikeMatcher(gap) {
  var n = 0, last = 0;
  return {
    press: function (key, at) {
      if (at - last > (gap || 900)) n = 0;
      last = at;
      n = key === STRIKE_CODE[n] ? n + 1 : key === STRIKE_CODE[0] ? 1 : 0;
      var was = n; if (n === STRIKE_CODE.length) n = 0;
      return was;
    },
    reset: function () { n = 0; }
  };
}

/** Is this press a part of the code at all? Not while typing, held down, with a modifier, made by a script, or in a game that holds the mouse. */
function strikeCounts(e, typing) {
  if (!e.isTrusted || e.repeat || e.ctrlKey || e.altKey || e.shiftKey || e.metaKey || e.isComposing) return false;
  if (document.fullscreenElement || document.pointerLockElement) return false;
  var t = e.composedPath ? e.composedPath()[0] : e.target; // the real field, also inside a component
  return !typing(t);
}

/** The plate with the five arrows. It comes with the third right key, so a reader's arrows never show it by accident. */
function strikePlate(o) {
  var host = null, arrows, hideT = 0;
  function build() {
    host = document.createElement('sidearm-code');
    host.setAttribute('aria-hidden', 'true');
    host.style.cssText = 'all:initial;position:fixed;left:0;right:0;top:22px;z-index:2147483647;pointer-events:none;display:flex;justify-content:center;opacity:0;' +
      (o.motion === 'full' ? 'transform:translateY(-10px);transition:opacity .14s,transform .2s cubic-bezier(.2,.9,.3,1)' : o.motion === 'calm' ? 'transition:opacity .2s' : '');
    var r = host.attachShadow({ mode: 'closed' }), box = document.createElement('div');
    box.style.cssText = 'display:flex;align-items:center;gap:14px;padding:10px 16px 10px 12px;background:#14181a;color:#f0ede2;border:1px solid #3c4547;border-radius:6px;box-shadow:0 8px 26px rgba(0,0,0,.4);font:700 17px/1 "Bahnschrift","Arial Narrow",system-ui,sans-serif';
    var NS = 'http://www.w3.org/2000/svg';
    function svg(size, view, paths) {
      var s = document.createElementNS(NS, 'svg'); s.setAttribute('viewBox', view); s.style.cssText = 'display:block;width:' + size + 'px;height:' + size + 'px';
      paths.forEach(function (p) { var e = document.createElementNS(NS, 'path'); e.setAttribute('d', p[0]); e.setAttribute('fill', p[1]); s.appendChild(e); });
      return s;
    }
    box.appendChild(svg(34, '0 0 34 34', [['M0 4a4 4 0 0 1 4-4h26a4 4 0 0 1 4 4v26a4 4 0 0 1-4 4H4a4 4 0 0 1-4-4z', '#b8392e'],
      ['M17 30c-3.6-3-5.2-6.600-5.200-11.200 0-3 .9-5.600 2.400-7.800h5.600c1.500 2.200 2.400 4.800 2.400 7.800 0 4.600-1.600 8.200-5.200 11.200zM11 4l3.200 2.400h5.600L23 4v6H11z', '#fbeee2']]));
    var name = document.createElement('span'); name.textContent = o.label; box.appendChild(name);
    var row = document.createElement('span'); row.style.cssText = 'display:flex;gap:5px'; box.appendChild(row);
    arrows = STRIKE_CODE.map(function (k) {
      var a = svg(22, '0 0 22 22', [['M11 2.500 19 11h-4.700v8.500H7.700V11H3z', 'currentColor']]);
      a.style.color = '#4d5759'; a.style.transform = 'rotate(' + { ArrowUp: 0, ArrowRight: 90, ArrowDown: 180 }[k] + 'deg)';
      if (o.motion !== 'off') a.style.transition = 'color .1s';
      row.appendChild(a); return a;
    });
    r.appendChild(box);
    (document.body || document.documentElement).appendChild(host);
    host.getBoundingClientRect(); // so that it slides in
  }
  function hide(after) {
    clearTimeout(hideT);
    hideT = setTimeout(function () {
      if (!host) return;
      var h = host; host = null; h.style.opacity = '0';
      setTimeout(function () { h.remove(); }, o.motion === 'off' ? 0 : 160);
    }, after);
  }
  return {
    /** n arrows lit; under 3 the plate goes away. low: at the bottom, when the bar's own list may be open at the top. */
    show: function (n, low) {
      if (n < 3) { if (host) hide(120); return; }
      if (!host) build();
      host.style.top = low ? 'auto' : '22px'; host.style.bottom = low ? '26px' : 'auto';
      host.style.opacity = '1'; host.style.transform = 'none';
      arrows.forEach(function (a, i) { a.style.color = n === 5 ? '#ffb13b' : i < n ? '#f0ede2' : '#4d5759'; });
      hide(n === 5 ? 240 : 950); // gone before Sidearm takes the page's picture (StrikeWait in MainForm.Strike.cs)
    }
  };
}
/*EXPORT*/
if (typeof module !== 'undefined') module.exports = { strikeMatcher: strikeMatcher, STRIKE_CODE: STRIKE_CODE };
