/* The field manual: every command there is, in one place. The start page shows it under its blocks (newtab.html), and
   the page of keys draws it in its own looks (keys.js). Your own keys, gestures and prefixes come from localStorage,
   where the strip keeps them. Each command: [keys, what it does]; "|" separates keys that do the same. */
(function () {
  'use strict';
  var HK = '';
  try { HK = localStorage.getItem('sidearm.hotkey') || 'Alt+`'; } catch (e) { HK = 'Alt+`'; }
  HK = HK.split('+').join(' + ');
  var bangs = {};
  try { bangs = JSON.parse(localStorage.getItem('sidearm.bangs') || '{}') || {}; } catch (e) {}
  var BR = 'Zen', AI = 'Claude';
  try { BR = localStorage.getItem('sidearm.browser') || 'Zen'; AI = localStorage.getItem('sidearm.ai') || 'Claude'; } catch (e) {}
  var GK = 'Alt+G';
  try { GK = localStorage.getItem('sidearm.ghostkey') || 'Alt+G'; } catch (e) {}
  GK = GK.split('+').join(' + ');
  var QK = 'Alt+Space';
  try { QK = localStorage.getItem('sidearm.quickkey'); if (QK == null) QK = 'Alt+Space'; } catch (e) {}
  QK = QK ? QK.split('+').join(' + ') : '';
  var gest = { L: 'back', R: 'forward', U: 'top', D: 'close', UD: 'reload', DR: 'home', DL: 'newTab', '@circle': 'shot', '@circleBack': 'draw', '@square': 'popPage', '@triangle': 'reader', '@check': 'send', '@z': 'ghost', '@zigzag': 'mute' };
  try { var gs = localStorage.getItem('sidearm.gestures'); if (gs) gest = JSON.parse(gs); } catch (e) {}
  var GNAME = { back: 'Back', forward: 'Forward', close: 'Close the Glance, or holster', top: 'Top of the page', bottom: 'Bottom of the page',
    reload: 'Reload', zen: 'Open this page in ' + BR, zenPrivate: 'Open it in a private ' + BR + ' window', closeTab: 'Close the tab',
    newTab: 'New tab', reopen: 'Reopen the last closed tab', home: 'This start page',
    popPage: 'Pop out the page', shot: 'Screenshot', draw: 'A blank sheet to draw on', clips: 'What you copied (Alt + V)', send: 'Send the page to a friend',
    raven: 'Raven: all chats', ghost: 'Ghost mode', joystick: 'The scroll joystick, right there', mute: 'Sound on or off', reader: 'Reader view', translate: 'Translate the page' };
  var SHAPES = { '@circle': '○ clockwise', '@circleBack': '○ counter-clockwise', '@square': '□ a square', '@triangle': '△ a triangle', '@check': '✓ a tick', '@z': 'Z', '@zigzag': '〰 a zigzag or a wave' };
  var ARROWS = { L: '\u2190', R: '\u2192', U: '\u2191', D: '\u2193' };

  // [keys, what it does]. "|" separates alternative keys.
  var G = [
    ['This page: the Workshop', [
      ['E|the pencil at the top', 'Edit this page: move its blocks, change how each one looks, add others'],
      ['Drag a block', 'Up or down to move it · at the left or right side of another one, to stand beside it · onto the sheet, to put it away (it keeps its settings)'],
      ['Drag the line between two', 'A third, a half or two thirds of the width'],
      ['Click a block', 'Its looks, its color and its options; the page shows each one while the pointer is on it'],
      ['1 … 9', 'Open a pinned site, once its numbers are on (Pinned sites → Mark → With keys 1–9)'],
      ['# Name', 'On a line of its own in the notes: starts a folder (Notes → Folders)'],
      ['Arrows|Delete', 'With a block chosen: move it, put it away'],
      ['Ctrl + Z|Ctrl + Y', 'One change back or forward'],
    ]],
    ['Draw & holster', [
      [HK, 'Draw or holster Sidearm, even over a borderless game'],
      [HK + ' twice', 'Search whatever is on your clipboard'],
      [HK + ', then 1', 'Same, holding Alt: clipboard search'],
      ['Esc', 'Holster (first closes a Glance, viewer or pop-up)'],
      ['Click the game', 'Holsters by itself, unless pinned'],
      ['Pin button', 'Stay on screen while you play'],
      ['Drag the top strip', 'Move the window; it snaps to screen edges'],
      ['Shift while you let go', 'Drop it exactly there, no snapping (Settings → General switches snapping off)'],
      ['Drag the thin edge', 'Resize'],
      ['Ctrl + scroll on the strip', 'Window opacity'],
      ['Tray icon click', 'Draw · right-click: Settings, Start with Windows, Quit'],
      ['Settings → General → Shortcuts', 'Sidearm on the desktop and in Start; pin it to the taskbar from the desktop icon (clicking it draws Sidearm)']
    ]],
    ['Quick bar', QK ? [
      [QK, 'A small command bar where your mouse is, even over a game (again to close)'],
      ['Enter', 'Sums, units and money copy; searches and addresses open in Sidearm'],
      ['Shift + Enter', 'Open in a new Sidearm tab'],
      ['Ctrl + Enter', 'Open in ' + BR],
      ['timer 5m', 'Starts a timer without opening Sidearm'],
      ['n …', 'Adds a line to your notes without opening Sidearm'],
      ['Esc|click elsewhere', 'Close it; focus goes back to your game'],
      ['Settings → Quick bar', 'Its key, and where it appears']
    ] : [['Settings → Quick bar', 'The quick bar is off; turn it on there']]],
    ['Command bar', [
      ['Ctrl + L|F6|Alt + D|/', 'Jump to the bar'],
      ['Enter', 'Go: search, open the address, or run the prefix'],
      ['Shift + Enter', 'Go in a new tab'],
      ['Ctrl + Enter', 'Send it to ' + BR],
      ['Ctrl + Shift + Enter', 'Send it to a private ' + BR + ' window'],
      ['↑ ↓ then Enter', 'Pick a recent search or suggestion (nothing pops open until you type or press ↓)'],
      ['On a search page', 'The bar shows the words you searched for: change them and press Enter (Images stay Images)'],
      ['Tab', 'Search on a site: type the start of its name (red, steam, your own from Settings → Search), Tab, then your search. Backspace takes the site off'],
      ['Esc', 'Undo what you typed; again to holster'],
      ['120*3.5|2^10|15% of 80|sqrt(2)|5!', 'Answer appears in the bar; Enter copies it'],
      ['5 ft in cm|30 mph in km/h|100 f in c|2 lb in kg', 'Unit conversion; Enter copies the number'],
      ["5'11|5 кг 50 г|1 год 20 хв", 'Several units at once are added up; add "in m" for the unit you want'],
      ['100 usd|50 € in pln|1000 грн в usd|$20', 'Money at the international rate (the NBU rate in Ukrainian); Enter copies it'],
      ['timer 5m|timer 1:30 boss|10 min timer', 'A timer: a chime and a notification when it ends, even while holstered'],
      ['timer off|click the ⏱ in the strip', 'Stop timers'],
      ['n …|note …|н …|нотатка …', 'Adds a line, stamped with the time, to the notes on this page'],
      ['Alt + V|cb|буфер', 'What you copied in Sidearm (text and pictures, the last 10); Enter copies one again. Kept in memory only'],
      ['cb word', 'Only the copies with that word'],
      ['нщгегиу|ghbdsn', 'Typed in the wrong keyboard layout? The bar offers the same keys the other way'],
      ['example.com', 'Opens the address directly']
    ]],
    ['Prefixes', null],
    ['Tabs', [
      ['Ctrl + T|+ button', 'New tab (the + sits right after the last tab)'],
      ['Ctrl + W|middle-click a tab', 'Close tab'],
      ['Ctrl + Tab|Ctrl + Shift + Tab', 'Next / previous tab'],
      ['Ctrl + 1 … 8|Ctrl + 9', 'Jump to a tab / the last tab'],
      ['Ctrl + Shift + T', 'Reopen the last closed tab'],
      ['Scroll over the tabs', 'Switch tabs'],
      ['Drag a tab', 'Reorder'],
      ['Ctrl + click a link', 'Open it in a background tab'],
      ['5 tabs max', 'The oldest is recycled, with a Bring back button']
    ]],
    ['Pages', [
      ['Alt + ←|Alt + →', 'Back / forward'],
      ['F5', 'Reload'],
      ['Home|Alt + Home|Click SIDEARM', 'This start page (Home works anywhere you\'re not typing)'],
      ['Right-click a page → Pin to start page', 'Its tile goes on this page, under the scope (up to 12)'],
      ['+ tile on this page', 'Pin a site by its address; drag tiles to reorder, × removes one'],
      ['Notes on this page', 'One box that saves itself, kept in the data folder (amnesia mode leaves it alone)'],
      ['Ctrl + scroll|Ctrl + +|Ctrl + −', 'Zoom, remembered per site (the % pill resets it)'],
      ['Ctrl + 0', 'Reset zoom'],
      ['Hover a link', 'Where it goes, at the bottom of the page, in your color'],
      ['Ctrl + F', 'Find in page'],
      ['Alt + R', 'Reader view: just the article (A−/A+, themes, Esc closes)'],
      ['Alt + F', 'Clear fog: overlays, "subscribe" walls, blur, scroll locks'],
      ['Alt + P|Shield → Pop out|right-click a video', 'Pop out the video: its own small always-on-top window that stays up while you play'],
      ['Alt + Shift + P|Shield → Pop out page|right-click a page', 'Pop out the page: its own small window over the game; nothing reloads, a map keeps its place'],
      ['A pop-out\'s strip', 'Drag to move · ↩ back into Sidearm · ghost · × · the wheel sets its opacity · right-click for the menu'],
      ['Alt + Shift + P in a pop-out page', 'Back into Sidearm as a tab (Ctrl + W in it closes it)'],
      [GK + ' with pop-outs up', 'They go see-through together with Sidearm (holstered: just the pop-outs)'],
      ['Settings → General → Pop-outs hide with Sidearm', 'They go away when you holster and come back when you draw'],
      ['Settings → Pages → Blocker', 'uBlock Origin Lite instead of Sidearm\'s own lists (experimental)'],
      ['YouTube ads', 'Muted, skipped to the end and Skip pressed (Settings → Pages)'],
      ['Shield button', 'This site: ads on/off, reader, auto-fog, force dark, look-up, zoom'],
      ['Gear button', 'All settings'],
      ['F12', 'Developer tools']
    ]],
    ['Links & Glance', [
      ['Alt + click a link|middle-click a link', 'Glance: the link floats over this page'],
      ['Alt + Enter', 'Glance becomes this tab'],
      ['Alt + Shift + Enter', 'Glance opens in a new tab'],
      ['Ctrl + Enter', 'Send the Glance page (or this page) to ' + BR],
      ['Esc|click outside', 'Close the Glance'],
      ['Buttons beside the Glance', 'Close · open here · new tab · ' + BR + ' · copy link · send to a friend'],
      ['Right-click a link', 'Glance · ' + BR + ' · private window · Send to ' + AI + ' · Copy link (clean)']
    ]],
    ['Video and ASMR', [
      ['Point at a video', 'Sidearm\'s own buttons over it, on any site: chapters, 10 seconds back and on, speed, volume up to 300 % · five looks: the sliders button on the player, or Workshop → Screens'],
      ['H|pull the cord', 'The shutter: hides the picture as far as you pull it, the sound goes on'],
      ['[|]|\\', 'Slower, faster, back to 1×'],
      ['The ear on the player', 'ASMR mode: the other tabs are silent, so is Sidearm, and this tab never sleeps · add the video to the station\'s queue'],
      [':asmr in the bar', 'The ASMR station: the queue goes on where you stopped · it can step aside when the game gets loud, or come forward · games marked as angry turn the mode on by themselves'],
      ['Play on the keyboard', 'A video paused for over half an hour asks first: press it again within four seconds'],
      ['Middle click on the tray icon', 'Pause and play without drawing the window; a key of your own for it: Settings → Video and ASMR'],
    ]],
    ['YouTube Music', [
      ['Open music.youtube.com', 'The player is Sidearm\'s: cover or video, lyrics that follow the song, a queue you sort by dragging. Pages, search and playlists stay YouTube Music\'s, in Sidearm\'s colors'],
      ['The looks button in the top corner', 'Shell, Scope, Cinema, Cassette, or YouTube Music as it is'],
      ['On the shell', 'Five forms: cover, lyrics, a shelf of covers, a poster, a gatefold · throw the cover sideways for another song, drag the lyrics up or down to wind, the wheel is the volume · hold a button to move it'],
      ['On the scope', 'Turn the ring to wind, the drum on top for the volume · drag a target to change the queue, click it to play · forms: optics, a shooting gallery, a radar'],
      ['In the cinema', 'The queue sits in the hall: move a record to another seat and the order changes, drop it on the screen to play it, or click it for its ticket · an empty seat asks who sits there · forms: a hall, a seat plan, a drive-in'],
      ['On the cassette in YouTube Music', 'Turn a reel or pull the counter to wind · drag the tapes to sort the queue, click one to play it · forms: a deck, a boombox, a handwritten card'],
      ['Swipe the island down|tray menu', 'The mini-player over the game (again puts it away)'],
      ['On the mini-player', 'Drag to move · the wheel is the volume · right-click for its editor'],
      ['The mini-player\'s editor', 'Right-click the player, the tray menu, Settings → Music, or Customize in YouTube Music\'s looks button · ten looks with pictures, forms, colors, size · drag the buttons between the rows and the shelf · the player changes at once, Ctrl + Z takes it back'],
      ['Turn the record', 'Winds the song back and forth by hand; its middle is play and pause, and the plate drags it anywhere'],
      ['On the compact player', 'Five forms: pull the tile by its corner and it rebuilds itself · pull the showcase\'s cover sideways for the next song · turn the cube for its buttons, lyrics and queue · tear the ticket\'s stub off for the next song · turn the click wheel to wind · hold a button to change them'],
      ['On the bookmark', 'Five forms: a record\'s spine, a shelf of tapes, a ribbon, sticky notes, a runner along the edge · along the side winds, the cover moves it, and pulling it out opens the lyrics and the queue · pull a tape out to play it, up or down to sort · swing the ribbon for the next or the previous song'],
      ['On the pill', 'Pull it sideways to wind (the cover moves it) · click for the card, pull down for lyrics and the queue · hold the card to choose and drag its buttons'],
      ['On the strip', 'Pull it sideways to wind (the cover moves it; pull the tape past its end for the next song) · click for the lyrics and the queue · pull its right end for the width · hold a button of the open strip to change them'],
      ['On the ear', 'Pull it out from the side or click it, push it back · click its top for the lyrics and the queue · drag its cover along the side or to the other one · hold it to choose its buttons'],
      ['On the cassette', 'Hold the previous or next key to wind, turn a reel, or pull its window sideways · the last key turns it over: lyrics and the queue · the wheel at its side or the knob is the volume'],
      ['On the subtitles', 'Click the words for the buttons, the winding and the timing (±0.5 s) · drag them anywhere, pull the corner or Ctrl + scroll for the size · with the buttons open, pull the column up or down to another line · hold a button to change them'],
      ['On the arc', 'Pull along it to wind, scroll for the volume · in a corner a quarter, at an edge a half, elsewhere a whole circle · around the crosshair hold Alt+Q for the wheel: point at a button and let go (Settings → Music changes the key)'],
      ['On the pulse', 'Click it for the buttons, the wheel is the volume · levels, a living line, a living cover, a glowing edge or needles'],
      ['10 seconds back', 'A key of your own: Settings → Music. Works in a game, winds on while held'],
      ['On the record', 'Turn its rim (or pull the needle) to wind the song · pull its corner or Ctrl + scroll for the size · drag it to the edge of the screen and half of it hides · the list button opens the queue beside it, with covers: click a song to play it, pull its dots to sort'],
      ['The ghost on the mini-player', GK + ' (or the ghost button): only the words stay, clicks go to the game; ' + GK + ' brings it back']
    ]],
    ['Raven', [
      ['Settings → Raven', 'Turn it on: messages and links to friends\' Sidearms, encrypted on your PC'],
      ['Add a friend → Invite', 'A code to send your friend: one code for one person, for 24 hours (New code makes another)'],
      ['Add a friend → I have a code', 'Paste theirs; then read the four words to each other: the same words mean it\'s really them'],
      ['Tabs at the window\'s side', 'Whoever wrote; the wing opens every chat (they move to the right side when Sidearm is against the left edge)'],
      ['@name text', 'Sends it from the bar with the page you\'re on; Shift + Enter sends the text only; Tab picks another friend'],
      ['Right-click a page|a link|Glance\'s wing', 'Send it to a friend'],
      ['The card that pops up', 'A quick reply: a ready answer, or type and press Enter'],
      ['☆ in a chat', 'Pin a friend: their messages come first on this page'],
      ['⋯ in a chat', 'Remove a friend, or cancel a request they never answered'],
      ['Camera in a chat|paste a picture', 'Send a picture: the page you\'re on (mark it up first) or anything you copied'],
      ['Song in a chat|Listen together', 'Send the song that plays; your friend hears it with you at the same moment (YouTube Music and YouTube)'],
      ['Ping in a chat|Right-click → Show this spot to a friend', 'A picture of the page with a circle on the spot: click it, a word, Enter'],
      ['Drag the chat by its top', 'It stays where you put it; double-click the top puts it back beside Sidearm']
    ]],
    ['Screenshots & drawing', [
      ['Alt + S|Shield → Screenshot', 'Drag over a part of the page, or take what you see, or the whole page with its scroll'],
      ['Draw|C|S', 'Then mark it up, copy it, or save it as a PNG (Pictures\\Sidearm; Settings → Screenshots changes that)'],
      ['Pen · brush · highlighter', 'Thin and precise / thicker the slower you go / see-through; [ ] change the size'],
      ['Live tools', 'The tool leans and sways as you draw; the … menu hides it, and Settings → Feel → Motion calms it'],
      ['✨ Magic (G)', 'Rough circles, boxes, triangles, lines and arrows come out neat; hold Shift to keep one as drawn'],
      ['Ctrl + Z after magic', 'Gives back the line you drew by hand'],
      ['A graphics tablet', 'Pressure on the pen, brush and eraser; the pen\'s eraser end erases. No pressure? Turn on Windows Ink in the tablet\'s driver'],
      ['Stamps (S)|Text (T)', 'Crosshair, skull, GG and friends (the wheel sizes them); text gets an outline that reads on anything'],
      ['🌈 color', 'Rainbow ink'],
      ['Save to notes|Ctrl + S', 'Kept under Drawings on this page; it opens again to keep drawing, and saves itself from then on'],
      ['Copy|Save file|To a friend', 'The finished picture: the clipboard, a PNG file, or Raven (a sharp WebP)'],
      ['+ under Drawings', 'A blank sheet']
    ]],
    ['Downloads & scrolling', [
      ['Alt + drag over a page', 'A box: everything in it to download, pictures at their largest, file links and videos'],
      ['Untick what you don\'t want → Download', 'Into Downloads\\<site>, with the site\'s sign-in; Change picks another folder'],
      ['Hold the middle button and move', 'Scroll joystick: the further you pull, the faster, in any direction'],
      ['Click the middle button', 'The joystick stays on until the next click or Esc; the wheel changes its speed'],
      ['The joystick on a web map', 'It drags the map itself, the same way: pull further to go faster'],
      ['Settings → Feel → Scroll joystick', 'Its speed, or a key that starts it where the pointer is']
    ]],
    ['Gestures', null],
    ['Feel', [
      [GK, 'Ghost mode: see-through and click-through, so a map or guide stays up while you play'],
      [GK + ' again|' + HK, 'Solid again'],
      ['Alt + M|speaker button', 'Mute or unmute this tab (new pages start muted)'],
      ['Music in a background tab', 'Keeps playing when you switch tabs or holster: a tab you can hear never sleeps'],
      ['Play/Pause|media keys', 'Control what\'s playing in Sidearm, also from the Windows volume flyout'],
      ['Ctrl + Shift + C', 'Copy the selection as plain text; nothing selected copies a clean page link'],
      ['Right-click a link → Copy link', 'Copies it without utm_*, fbclid and other trackers'],
      ['Ctrl + C on the address', 'Clean link too'],
      ['steam://, discord://, mailto: links', 'A click opens the app; a page that tries it by itself asks first, with Open on the toast'],
      ['Settings → Feel', 'Amnesia mode: every holster wipes history, cookies and recent searches']
    ]],
    ['Words', [
      ['Hold Alt over a word', 'Meaning, Wikipedia summary, Ukrainian translation (works right after drawing, no click needed)'],
      ['Shield → Word look-up', 'Switch it off or on for one site; Alt on a switched-off site offers to turn it back on'],
      ['Double-click a word', 'Same pop-up'],
      ['Select text, hold Alt over it', 'Look up a whole phrase'],
      ['Right-click a selection', 'Look up · Ask ' + AI + ' about it'],
      ['t …|tt …', 'Google Translate / DeepL (uk ↔ en)']
    ]],
    ['Images', [
      ['Hover an image, Ctrl Ctrl', 'Open it in the viewer (the full-size original when there is one)'],
      ['Scroll|drag|double-click', 'Zoom at the pointer / pan / fit ↔ 1:1'],
      ['R', 'Rotate'],
      ['C|S', 'Copy / save to Downloads'],
      ['P', 'Pop out into its own always-on-top window'],
      ['Lens|TinEye|Bing', 'Reverse image search'],
      ['Esc|click the backdrop', 'Close']
    ]],
    ['Ask AI', [
      ['a your question', 'Asks ' + AI + ' (your pick in Settings → Ask AI)'],
      ['c …|gpt …|px …', 'Always Claude / ChatGPT / Perplexity'],
      ['Right-click a page|a link|a selection', 'Send it to ' + AI],
      ['Ask ' + AI + ' button', 'In the word pop-up'],
      ['Settings → Ask AI', 'Claude, ChatGPT, Gemini, Perplexity or Copilot; app, tab or browser'],
      ['Gemini app', 'Opens with your question on the clipboard: press Ctrl + V']
    ]],
    ['Translate', [
      ['Alt + T', 'Translate this page (again for the original)'],
      ['Shield → Translate', 'Same, plus “always translate this site”'],
      ['Translate button', 'Appears once per site when a page isn\'t in a language you read'],
      ['Settings → Translate', 'Target language, languages you read, offer or always'],
      ['Settings → Translate → In place', 'The words change on the real page, so you stay signed in (experimental)']
    ]],
    ['Look', [
      ['Settings → Look', 'Your color, a two-color gradient, tint and grain']
    ]],
    ['Updates', [
      ['Update button in a toast', 'Downloads the new version from GitHub, checks it, and restarts into it'],
      ['Settings → General → Updates', 'Check now, see what\'s new, or switch the daily check off']
    ]]
  ];

  G.forEach(function (g) { // the two groups that are your own: gestures and prefixes
    var rows = g[1];
    if (!rows && g[0] === 'Gestures') {
      rows = [];
      if (!gest) rows.push(['Settings → Gestures', 'Gestures are off; turn them on there']);
      else {
        ['L', 'R', 'U', 'D', 'UD', 'DR', 'DL'].forEach(function (k) {
          if (gest[k] && GNAME[gest[k]]) rows.push([k.split('').map(function (d) { return ARROWS[d]; }).join(' then '), GNAME[gest[k]]]);
        });
        Object.keys(SHAPES).forEach(function (k) { if (gest[k] && GNAME[gest[k]]) rows.push([SHAPES[k], GNAME[gest[k]]]); });
        rows.unshift(['Hold right button, flick', 'About 40 px; a plain right-click still opens the menu']);
        rows.push(['Hold right button, draw a shape', 'Circle, square, triangle, ✓, Z, a zigzag or a wave; or your own (Settings → Gestures → Record)']);
        rows.push(['Settings → Gestures', 'Change or switch off any of them']);
      }
    }
    if (!rows) {
      rows = Object.keys(bangs).map(function (k) { return [k + ' …', bangs[k].name || k]; });
      if (!rows.length) rows = [['w …', 'Wikipedia'], ['i …', 'Images'], ['y …', 'YouTube']];
      rows.push(['Settings → Search', 'Add, change or remove prefixes']);
    }
    g[1] = rows;
  });

  function kbds(keys) {
    var wrap = document.createElement('span');
    wrap.className = 'm-keys';
    keys.split('|').forEach(function (k, i) {
      if (i) { var or = document.createElement('i'); or.textContent = 'or'; wrap.appendChild(or); }
      var b = document.createElement('kbd'); b.textContent = k; if (k === 'Delete') b.setAttribute('data-raw', ''); wrap.appendChild(b);
    });
    return wrap;
  }

  // ───────────── which keys a line speaks of, for the drawn keyboard ─────────────
  var NAMED = { ctrl: 'Ctrl', shift: 'Shift', alt: 'Alt', win: 'Win', tab: 'Tab', enter: 'Enter', esc: 'Esc', space: 'Space', home: 'Home', 'delete': 'Delete', backspace: 'Backspace', capslock: 'Caps', 'caps lock': 'Caps', arrows: 'Arrows', '\u2190': 'Left', '\u2192': 'Right', '\u2191': 'Up', '\u2193': 'Down', '\u2212': '-', '+': '=', 'play/pause': 'Play' };
  var MODS = { Ctrl: 1, Shift: 1, Alt: 1, Win: 1 };
  function key(w) {
    w = w.trim(); if (!w) return null;
    if (NAMED[w.toLowerCase()]) return [NAMED[w.toLowerCase()]];
    if (/^F([1-9]|1[0-2])$/.test(w) || /^[A-Z0-9`\/\[\];',.=\\-]$/.test(w)) return [w];
    var m = /^(\d) \u2026 (\d)$/.exec(w); if (m) { var o = []; for (var i = +m[1]; i <= +m[2]; i++) o.push('' + i); return o; }
    if (/^middle-click|^middle button/i.test(w)) return ['MouseM']; if (/^right-click/i.test(w)) return ['MouseR']; if (/^(click|drag|double-click)\b/i.test(w)) return ['MouseL']; if (/^scroll\b/i.test(w)) return ['Wheel'];
    return null;
  }
  /** One way to do it ("Ctrl + Shift + T") → { mods: ['Ctrl', 'Shift'], keys: ['T'] }, or null when it isn't about keys. */
  function combo(text) {
    var t = String(text), twice = /^(Ctrl|Shift|Alt) \1$/.exec(t.split(', ').pop()); if (twice) return { mods: [], keys: [twice[1]], twice: true };
    if (/^Hold Alt over|hold Alt over/.test(t)) return { mods: ['Alt'], keys: ['Point'] };
    if (/^Hold the middle button|^Click the middle button/.test(t)) return { mods: [], keys: ['MouseM'] }; if (/^Hold right button/.test(t)) return { mods: [], keys: ['MouseR'] }; if (/^Hover /.test(t)) return { mods: [], keys: ['Point'] };
    var in1 = /\(([A-Z])\)$/.exec(t); if (in1) return { mods: [], keys: [in1[1]] };
    t = t.replace(/ (twice|on the strip|in a pop-out page|on the address|after magic|with pop-outs up)$/, '').replace(/, then 1$/, '').replace(/ then Enter$/, ' Enter');
    if (/^\u2191 \u2193/.test(t)) return { mods: [], keys: ['Up', 'Down', 'Enter'] };
    var mods = [], keys = [], parts = t.replace(/\+ \+$/, '+ =').split(' + ');
    for (var i = 0; i < parts.length; i++) { var k = key(parts[i]); if (!k) return null; if (k.length === 1 && MODS[k[0]] && i < parts.length - 1) mods.push(k[0]); else keys = keys.concat(k); }
    return keys.length ? { mods: mods, keys: keys } : null;
  }
  /** Every line with a key in it: { keys: the text, what, group, ways: [combo] }. "a", "t …" and the like are words for the bar, not keys. */
  function uses() {
    var out = [];
    G.forEach(function (g, i) { g[1].forEach(function (r) { var ways = r[0].split('|').map(combo).filter(Boolean); if (ways.length) out.push({ keys: r[0], what: r[1], group: g[0], at: i, ways: ways }); }); });
    return out;
  }

  window.SidearmManual = { groups: G, kbds: kbds, uses: uses, combo: combo, mine: { draw: HK, quick: QK, ghost: GK, browser: BR, ai: AI } };
})();
