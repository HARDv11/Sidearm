/* 1.0: the editor of the mini-player and of YouTube Music's shell. Opens beside the player on a right-click.
   Every change goes to the shell at once (MainForm.MiniPanel.cs) and the player follows, so there is nothing to save.
   What can be changed is listed in LOOKS; the pictures come from the shell, drawn by the player's own code. */
(function () {
  'use strict';
  var wv = window.chrome && window.chrome.webview ? window.chrome.webview : null;
  function send(m) { if (wv) wv.postMessage(m); }
  function $(id) { return document.getElementById(id); }

  // ───────────── what there is to change ─────────────
  // pick(setting, title, [value, words, …], {pic: shown as pictures, n: how many in a row, ph: 1 = seen on the open player, when})
  function pick(k, t, all, o) { var opts = []; for (var i = 0; i < all.length; i += 2) opts.push([all[i], all[i + 1]]); return Object.assign({ kind: 'pick', k: k, t: t, opts: opts }, o); }
  function flag(k, t, o) { return Object.assign({ kind: 'flag', k: k, t: t }, o); }
  function size(k, t, lo, hi, step, o) { return Object.assign({ kind: 'size', k: k, t: t, lo: lo, hi: hi, step: step, by: 1 }, o); }
  function is(k) { var any = [].slice.call(arguments, 1); return function () { return any.indexOf(String(S[k])) >= 0; }; }
  function not(k) { var f = is.apply(null, arguments); return function () { return !f(); }; }
  function tone(k, t, o) { return pick(k, t || 'Background', ['cover', 'The cover', 'black', 'Black', 'mica', 'Frosted glass'], Object.assign({ pic: 1, n: 3, h: 50 }, o)); }

  var KEYS = ['prev', 'back10', 'play', 'next', 'like', 'shuffle', 'repeat', 'timer', 'vol', 'link', 'ghost', 'home'];
  var SUBS = [
    pick('subsForm', 'Form', ['col', 'Flowing column', 'kar', 'Karaoke', 'word', 'Word by word', 'tit', 'Film credits', 'one', 'One line'], { pic: 1, n: 3, h: 60 }),
    pick('subsTone', 'Readable over the game', ['sh', 'A shadow', 'dark', 'A dark plate', 'mica', 'Frosted glass', 'neon', 'Neon'], { pic: 1, n: 4, h: 44 }),
    pick('subsInk', 'Color of the words', ['white', 'White', 'cover', "The cover's color"]),
    pick('subsFont', 'Font', ['bitter', 'Bitter', 'jost', 'Jost']),
    pick('subsAlign', 'Side', ['start', 'Left', 'center', 'Middle', 'end', 'Right'], { when: not('subsForm', 'tit') }),
    pick('subsRows', 'Rows in sight', ['3', '3', '5', '5', '7', '7'], { when: is('subsForm', 'col') }),
    pick('subsGap', 'While nobody sings', ['dots', 'Dots until the words', 'name', "The song's name", 'no', 'Nothing']),
    flag('subsFill', "The words light up as they're sung", { when: not('subsForm', 'word') }),
    flag('subsTr', 'With a translation', { hint: 'Into the language pages are translated to. The words go to Google Translate.', when: not('subsForm', 'word') }),
    size('subsSize', 'Size', 60, 180, 5)
  ];
  var LOOKS = {
    compact: { t: 'Compact', pre: 'cmp', look: [
      pick('cmpForm', 'Form', ['tile', 'Tile', 'show', 'Showcase', 'cube', 'Cube', 'tick', 'Ticket', 'whl', 'Click wheel'], { pic: 1, n: 3, h: 74 }),
      tone('cmpTone', null, { when: is('cmpForm', 'tile', 'cube') }),
      pick('cmpPaper', 'Paper', ['cream', 'Cream', 'tint', "The cover's color", 'dark', 'Dark paper'], { pic: 1, n: 3, h: 50, when: is('cmpForm', 'tick') }),
      pick('cmpBody', 'Body color', ['tint', "The cover's color", 'white', 'White', 'black', 'Black body', 'clear', 'See-through'], { pic: 1, n: 4, h: 84, when: is('cmpForm', 'whl') }),
      size('cmpSize', 'Size', 60, 160, 5), { kind: 'hint', t: 'The tile can also be pulled by its corner: it rebuilds itself for its new shape.', when: is('cmpForm', 'tile') }],
      keys: [{ known: KEYS.filter(function (k) { return k !== 'vol'; }), rows: [{ k: 'cmpMain', t: 'Its buttons', max: 5 }], when: is('cmpForm', 'tile', 'show', 'tick') },
        { known: KEYS.filter(function (k) { return k !== 'vol'; }), rows: [{ k: 'cmpCube', t: 'On the face with the buttons', face: 1 }], when: is('cmpForm', 'cube'), extra: [pick('cmpFace', 'Buttons on a face', ['4', '4', '6', '6', '9', '9'])] }],
      fixed: [is('cmpForm', 'whl'), 'The click wheel always has the same buttons around its ring.'],
      does: [flag('cmpTurn', 'A new song turns the cube', { when: is('cmpForm', 'cube') }), pick('cmpRing', 'The ring', ['seek', 'Winds the song', 'vol', 'Changes the volume'], { when: is('cmpForm', 'whl') })] },
    island: { t: 'Pill', pre: 'pill', look: [
      pick('pillForm', 'Form', ['caps', 'Capsule', 'line', 'With the sung line', 'two', 'Two drops'], { pic: 1, n: 3, h: 50 }), tone('pillTone'),
      pick('pillSeek', 'Winding on the closed pill', ['bg', 'As its filling', 'line', 'As a line', 'rim', 'Around its rim', 'no', 'None: dragging moves it'], { pic: 1, n: 4, h: 40 }),
      flag('pillBig', "Cover to the card's edges", { ph: 1 }), flag('pillEdge', "Winding along the card's whole width", { ph: 1 }), flag('pillLine', 'The sung line on the card', { ph: 1 }), flag('pillNext', "What's next on the card", { ph: 1 }),
      size('pillSize', 'Size', 60, 160, 5)],
      keys: [{ known: ['back10', 'play', 'next', 'eq', 'time'], rows: [{ k: 'pillEnd', t: 'At the right end of the closed pill', max: 2 }], ph: 0 },
        { known: KEYS, rows: [{ k: 'pillMain', t: 'On the card, beside the cover', max: 5 }, { k: 'pillMore', t: 'On the card, the row under it', max: 6 }] }] },
    strip: { t: 'Strip', pre: 'strip', look: [
      pick('stripForm', 'Form', ['tape', 'Tape under a needle', 'kar', 'Karaoke', 'row', 'Covers of the queue', 'live', 'Draws the sound', 'one', 'One line', 'two', 'Two lines', 'edge', 'Along the edge of the screen'], { pic: 1, n: 2, h: 40 }), tone('stripTone'),
      pick('stripSeek', 'Winding on the strip', ['bg', 'As its filling', 'line', 'As a line', 'wave', 'As a wave'], { when: is('stripForm', 'one', 'two', 'edge') }),
      pick('stripText', 'What it says', ['name', "The song's name", 'line', 'The sung line', 'both', 'Both'], { when: is('stripForm', 'one', 'two', 'edge') }),
      pick('stripRound', 'Corners', ['round', 'Round', 'soft', 'Soft', 'no', 'Straight'], { when: not('stripForm', 'edge') }),
      flag('stripTime', 'The time left'), size('stripWide', 'Width', 76, 240, 4, { by: 4, when: not('stripForm', 'edge') }), size('stripSize', 'Size', 60, 160, 5)],
      keys: [{ known: KEYS, rows: [{ k: 'stripMain', t: 'On the strip', max: 5 }, { k: 'stripMore', t: 'Under it, once open', max: 7 }] }],
      does: [flag('stripThin', 'A thin line when left alone', { hint: 'Comes back under the pointer.' })] },
    ear: { t: 'Ear', pre: 'ear', look: [
      pick('earForm', 'Form', ['part', 'Part of the cover', 'full', 'The whole cover', 'half', 'Half a circle'], { pic: 1, n: 3, h: 70 }),
      pick('earOut', 'What slides out', ['card', 'A card', 'slim', 'A small one', 'keys', 'Only the buttons'], { pic: 1, n: 3, h: 50, ph: 1 }), tone('earTone', null, { ph: 1 }),
      pick('earSeek', 'How far the song is', ['line', 'A line at its edge', 'fill', 'A filling', 'no', 'Not shown']), size('earSize', 'Size', 60, 160, 5)],
      keys: [{ known: ['play', 'back10', 'next', 'prev', 'like'], rows: [{ k: 'earKeys', t: 'On the ear itself', max: 2 }], ph: 0 },
        { known: KEYS, rows: [{ k: 'earMain', t: 'On what slides out', max: 5 }, { k: 'earMore', t: "The card's second row", max: 7 }] }],
      does: [pick('earIdle', 'Left alone', ['stay', 'It stays', 'dim', 'It dims', 'hide', 'It hides to a sliver']), flag('earWind', 'Pulling up and down winds the song', { hint: 'Off, it moves the ear along the side. Pulled out, the cover always moves it.' }), flag('earPeek', "Looks out with a new song's name")] },
    cas: { t: 'Cassette', pre: 'cas', look: [
      pick('casForm', 'Form', ['play', 'Pocket player', 'cas', 'Just the cassette', 'deck', 'Deck with meters'], { pic: 1, n: 3, h: 70 }),
      pick('casShell', 'Shell color', ['dark', 'Dark plastic', 'tint', "The cover's color", 'clear', 'See-through', 'cream', 'Cream', 'red', 'Red', 'mint', 'Mint', 'sun', 'Yellow'], { pic: 1, n: 4, h: 54 }),
      pick('casLabel', 'Its label', ['cover', 'The cover', 'paper', 'Lined paper', 'stripe', 'Stripes'], { pic: 1, n: 3, h: 60 }),
      pick('casWin', 'In its window', ['time', 'Time', 'left', 'The time left', 'cnt', 'A counter', 'no', 'Nothing']), flag('casDarkKeys', 'Dark keys'), size('casSize', 'Size', 60, 160, 5)],
      keys: [{ known: KEYS.concat('flip'), rows: [{ k: 'casMain', t: 'Its keys', max: 7 }] }],
      does: [flag('casSound', 'Sounds of the keys and the tape', { hint: 'Settings → Feel sets how loud.' })] },
    vinyl: { t: 'Record', pre: 'mini', look: [
      pick('miniForm', 'Form', ['sleeve', 'In a sleeve', 'tray', 'In a tray', 'deck', 'On a turntable', 'disc', 'Just the disc'], { pic: 1, n: 4, h: 74 }),
      pick('miniWax', 'Vinyl', ['tint', "The cover's color", 'clear', 'See-through', 'marble', 'Marbled', 'holo', 'Holographic', 'black', 'Black vinyl'], { pic: 1, n: 3, h: 60 }),
      pick('miniShow', 'Name and buttons', ['hover', 'Under the pointer', 'always', 'Always'], { when: not('miniForm', 'deck') }),
      pick('miniSide', 'The disc looks out', ['auto', 'By itself, to the middle of the screen', 'left', 'To the left', 'right', 'To the right'], { when: is('miniForm', 'sleeve') }),
      size('miniDisc', 'Size', 65, 224, 1, { by: 0.5348 })],
      fixed: [function () { return true; }, "The record's buttons are always the same."],
      does: [flag('miniEdge', 'Hide behind a side of the screen', { hint: 'Drag the record right to the edge: half of it stays, with the buttons on it.' })] },
    tab: { t: 'Bookmark', pre: 'mark', look: [
      pick('markForm', 'Form', ['spine', "A record's spine", 'shelf', 'A shelf of tapes', 'rib', 'Ribbon', 'note', 'Sticky notes', 'line', 'Runner along the edge'], { pic: 1, n: 5, h: 96 }),
      tone('markTone', null, { when: is('markForm', 'spine', 'rib', 'line'), ph: 1 }),
      flag('markPeek', "The tapes' names are always out", { yes: 'all', no: 'tips', when: is('markForm', 'shelf') }),
      pick('markPaper', 'Color of the notes', ['mix', 'Of all colors', 'tint', "The cover's color"], { when: is('markForm', 'note') }),
      pick('markSay', 'Beside the runner', ['ten', '10 seconds back', 'line', 'The sung line', 'no', 'Nothing'], { when: is('markForm', 'line') }), size('markSize', 'Size', 60, 160, 5)],
      keys: [{ known: KEYS.filter(function (k) { return k !== 'vol'; }), rows: [{ k: 'markMain', t: 'Its buttons', max: 5 }], when: not('markForm', 'note') },
        { known: ['play', 'back10', 'next', 'prev', 'like', 'w', 'q'], rows: [{ k: 'markNotes', t: 'The notes, from the top', max: 7 }], when: is('markForm', 'note'), ph: 0 }] },
    subs: { t: 'Subtitles', pre: 'subs', look: SUBS, keys: [{ known: ['prev', 'back10', 'play', 'next', 'list', 'like', 'shuffle', 'repeat', 'timer', 'link', 'home'], rows: [{ k: 'subsMain', t: 'Buttons after a click on the words', max: 7 }] }],
      does: [flag('subsHit', 'Clicks go to the game', { yes: 'game', no: 'me', hint: 'The ghost key brings the buttons back.' })] },
    hud: { t: 'Arc', pre: 'arc', look: [
      pick('arcForm', 'What it shows', ['name', "The song's name", 'words', 'Lyrics', 'queue', 'Covers of the queue', 'dial', 'A dial with a needle', 'aim', 'Around the crosshair'], { pic: 1, n: 3, h: 76 }),
      { kind: 'hint', t: 'In a corner it is a quarter of a circle, at an edge a half, away from the edges a whole one.', when: not('arcForm', 'aim') },
      { kind: 'hint', t: 'Every click goes to the game. Hold Alt+Q (Settings → Music sets the key) for its wheel: point at a button and let go.', when: is('arcForm', 'aim') },
      pick('arcTone', 'Background', ['cover', 'The cover', 'mica', 'Frosted glass', 'black', 'Black', 'none', 'None'], { pic: 1, n: 4, h: 58, when: not('arcForm', 'aim') }),
      pick('arcSeek', 'The line to wind by', ['line', 'A line', 'fat', 'A wide bar', 'tick', 'Ticks', 'wave', 'A wave'], { when: is('arcForm', 'name', 'words', 'queue') }),
      pick('arcRim', 'Around the crosshair', ['br', 'Two brackets', 'ring', 'A thin ring', 'dots', 'Of ticks'], { pic: 1, n: 3, h: 70, when: is('arcForm', 'aim') }),
      pick('arcRight', 'The right bracket shows', ['vol', 'Volume', 'part', 'The song too', 'no', 'Nothing'], { when: is('arcForm', 'aim') }),
      pick('arcCap', 'Under it', ['name', "The song's name", 'words', 'The sung line', 'no', 'Nothing'], { when: is('arcForm', 'aim') }),
      flag('arcClock', 'The time on the cover', { when: is('arcForm', 'name', 'words', 'queue') }), size('arcSize', 'Size', 60, 160, 5)],
      keys: [{ known: KEYS.concat('list').filter(function (k) { return k !== 'ghost'; }), rows: [{ k: 'arcMain', t: 'Its buttons', max: 7 }] }],
      does: [flag('arcRest', 'Only its cover when left alone', { yes: 'fold', no: 'full', hint: 'It opens under the pointer.', when: not('arcForm', 'aim') })] },
    pulse: { t: 'Pulse', pre: 'pulse', look: [
      pick('pulseForm', 'Form', ['level', 'Levels', 'line', 'A living line', 'orb', 'A living cover', 'glow', 'A glowing edge', 'vu', 'Needles'], { pic: 1, n: 3, h: 60 }),
      pick('pulseBar', 'Drawn as', ['bars', 'Columns', 'dots', 'Dots', 'hill', 'Hills'], { pic: 1, n: 3, h: 40, when: is('pulseForm', 'level') }),
      pick('pulseWire', 'Drawn as', ['wave', 'A wave', 'heart', 'A heartbeat', 'strings', 'Strings'], { pic: 1, n: 3, h: 40, when: is('pulseForm', 'line') }),
      pick('pulseOrb', 'Around the cover', ['blob', 'A living shape', 'rays', 'Rays', 'ring', 'Rings'], { pic: 1, n: 3, h: 60, when: is('pulseForm', 'orb') }),
      pick('pulseDial', 'The faces', ['cream', 'Cream', 'black', 'Black', 'cover', "The cover's color"], { pic: 1, n: 3, h: 60, when: is('pulseForm', 'vu') }),
      pick('pulseCase', 'The case', ['dark', 'Dark', 'wood', 'Wood', 'cover', "The cover's color"], { when: is('pulseForm', 'vu') }),
      pick('pulseEdge', 'Which edge', ['b', 'Bottom', 't', 'Top', 'l', 'Left', 'r', 'Right'], { when: is('pulseForm', 'glow') }),
      pick('pulseWhen', 'When it glows', ['on', 'Always', 'new', 'On a new song', 'loud', 'When it gets loud'], { when: is('pulseForm', 'glow') }),
      pick('pulseInk', 'Color', ['cover', "The cover's color", 'white', 'White'], { when: not('pulseForm', 'vu') }),
      tone('pulseTone', 'Background of the buttons', { ph: 1 }),
      size('pulsePower', 'How strongly it moves', 10, 100, 5), size('pulseLong', 'Length, of the screen', 24, 100, 2, { when: is('pulseForm', 'level', 'line') }), size('pulseSize', 'Size', 60, 160, 5)],
      keys: [{ known: KEYS.filter(function (k) { return k !== 'ghost'; }), rows: [{ k: 'pulseMain', t: 'Its buttons', max: 7 }] }],
      does: [flag('pulseSay', "Says a new song's name", { hint: 'For five seconds.' })] }
  };
  var SHELL = { t: 'Shell', pre: 'sh', look: [
    pick('shForm', 'Form', ['cover', 'Cover', 'words', 'Lyrics', 'shelf', 'Shelf', 'poster', 'Poster', 'gate', 'Gatefold'], { draw: 1, n: 3, h: 66 }),
    pick('shBack', 'Background', ['cover', 'The cover, blurred', 'live', 'The cover, moving slowly', 'one', 'One color', 'black', 'Black'], { when: not('shForm', 'poster') }),
    pick('shShape', "The cover's shape", ['round', 'Round corners', 'sharp', 'Sharp corners', 'disc', 'A turning record'], { when: is('shForm', 'cover') }),
    pick('shSide', 'Beside the cover', ['words', 'Lyrics', 'queue', 'Up next', 'both', 'Both', 'none', 'Nothing'], { when: is('shForm', 'cover') }),
    flag('shCenter', 'Lyrics in the middle', { when: is('shForm', 'words') }),
    pick('shInk', "The poster's ink", ['dark', 'Black ink', 'two', "The cover's second color"], { when: is('shForm', 'poster') }),
    pick('shPaper', 'Paper', ['cream', 'Cream', 'tint', "The cover's color", 'dark', 'Dark paper'], { when: is('shForm', 'gate') }),
    pick('shDisc', 'The record', ['peek', 'Peeks out of the sleeve', 'lie', 'Lies on the cover'], { when: is('shForm', 'gate') }),
    pick('shVinyl', 'Vinyl', ['tint', "The cover's color", 'black', 'Black vinyl'], { when: is('shForm', 'gate') }),
    pick('shSeek', 'The line to wind by', ['line', 'A line', 'wave', 'A wave', 'fat', 'A wide bar'], { when: not('shForm', 'poster') }),
    flag('shHide', 'Hide the buttons when nothing moves', { hint: 'After five seconds without the mouse.' }), size('shSize', 'Size', 80, 140, 5)],
    keys: [{ known: ['prev', 'back10', 'play', 'next', 'like', 'shuffle', 'repeat', 'timer', 'link', 'ghost'], rows: [{ k: 'shKeys', t: 'Its main buttons', max: 7 }] }] };
  // the other three looks (ui/ytm-rooms.js): each with its own scene, all with the shell's buttons, line and size
  function room(t, pre, own) { return { t: t, pre: pre, look: own.concat(SHELL.look.slice(-2)), keys: SHELL.keys, and: ['shSeek', 'shHide', 'shSize', 'shKeys'] }; }
  function wind(when) { return pick('shSeek', 'The line to wind by', ['line', 'A line', 'wave', 'A wave', 'fat', 'A wide bar'], { when: when }); }
  var CINEMA = room('Cinema', 'kino', [
    pick('kinoForm', 'Form', ['hall', 'Hall', 'plan', 'Seat plan', 'drive', 'Drive-in'], { draw: 1, n: 3, h: 66 }),
    { kind: 'hint', t: 'The coming songs sit in the seats. Move one and the queue follows, or drop it on the screen to play it.' },
    pick('kinoScr', 'On the screen', ['film', 'The cover, filling it', 'whole', 'The whole cover', 'words', 'Lyrics']),
    flag('kinoSub', 'The sung line on the screen', { when: not('kinoScr', 'words') }),
    pick('kinoVelvet', 'Seats and curtain', ['wine', 'Wine red', 'blue', 'Blue', 'tint', "The cover's color"], { when: not('kinoForm', 'drive') }),
    pick('kinoGap', 'Between songs', ['curtain', 'The curtain closes', 'count', 'A countdown', 'no', 'Nothing']),
    flag('kinoLight', 'The lights come up on a pause'), wind()]);
  var SCOPE = room('Scope', 'aim', [
    pick('aimForm', 'Form', ['scope', 'Optics', 'tir', 'Shooting gallery', 'radar', 'Radar'], { draw: 1, n: 3, h: 66 }),
    { kind: 'hint', t: 'Turn the ring to wind and the drum on top for volume.', when: is('aimForm', 'scope') },
    { kind: 'hint', t: 'Turn the ring to wind. The closer a song is, the sooner it plays: pull it to change that.', when: is('aimForm', 'radar') },
    pick('aimSee', 'In the glass', ['field', 'The cover on a board', 'full', 'Only the cover'], { when: is('aimForm', 'scope') }),
    pick('aimRet', 'The reticle', ['mil', 'Mil dots', 'cross', 'A thin cross', 'dot', 'A dot', 'chev', 'A chevron'], { when: is('aimForm', 'scope') }),
    pick('aimRcol', 'Its color', ['red', 'Red', 'green', 'Green', 'amber', 'Amber', 'tint', "The cover's color"], { when: is('aimForm', 'scope') }),
    pick('aimGls', 'The glass', ['day', 'Plain', 'nv', 'Night vision', 'th', 'Thermal'], { when: is('aimForm', 'scope') }),
    pick('aimRad', "The radar's color", ['green', 'Green', 'amber', 'Amber', 'red', 'Red', 'tint', "The cover's color"], { when: is('aimForm', 'radar') }),
    pick('aimAwn', 'The awning', ['red', 'Red', 'blue', 'Blue', 'tint', "The cover's color"], { when: is('aimForm', 'tir') }),
    pick('aimGap', 'A new song', ['shot', 'With a shot', 'aim', 'The aim just moves over'], { when: not('aimForm', 'radar') }),
    flag('aimSway', 'The view sways a little', { when: is('aimForm', 'scope') }),
    flag('aimSub', 'The sung line'), wind(is('aimForm', 'tir'))]);
  var RADIO = room('Cassette', 'deck', [
    pick('deckForm', 'Form', ['deck', 'Deck', 'boom', 'Boombox', 'card', 'Handwritten card'], { draw: 1, n: 3, h: 66 }),
    { kind: 'hint', t: 'Turn a reel to wind. The counter winds too: pull it up or down.', when: is('deckForm', 'deck') },
    { kind: 'hint', t: 'Turn a reel to wind.', when: not('deckForm', 'deck') },
    pick('deckBody', "The deck's body", ['black', 'Black', 'silver', 'Silver', 'cream', 'Cream'], { when: is('deckForm', 'deck') }),
    pick('deckBoom', "The boombox's body", ['silver', 'Silver', 'red', 'Red', 'tint', "The cover's color"], { when: is('deckForm', 'boom') }),
    pick('deckTable', 'The table', ['wood', 'Wood', 'dark', 'Dark wood', 'denim', 'Denim'], { when: is('deckForm', 'card') }),
    pick('deckShell', "The tape's shell", ['clear', 'See-through', 'solid', "The cover's color", 'black', 'Black']),
    pick('deckLab', 'Its label', ['art', 'With the cover', 'paper', 'Paper']),
    pick('deckVfd', 'The display', ['teal', 'Teal', 'amber', 'Amber', 'red', 'Red'], { when: not('deckForm', 'card') }),
    flag('deckSub', 'The sung line on the display', { when: not('deckForm', 'card') }),
    flag('deckGap', 'The tape is changed between songs', { yes: 'eject', no: 'no' }), wind(not('deckForm', 'boom'))]);
  var ROOMS = { shell: SHELL, scope: SCOPE, cinema: CINEMA, radio: RADIO };
  var ORDER = ['island', 'compact', 'vinyl', 'cas', 'strip', 'ear', 'tab', 'subs', 'hud', 'pulse'];
  var YTM = pick('ytmLook', 'YouTube Music looks like', ['shell', 'Shell', 'scope', 'Scope', 'cinema', 'Cinema', 'radio', 'Cassette', 'off', 'Plain YouTube Music']);

  var NAMES = { prev: 'Previous', back10: '10 seconds back', play: 'Pause', next: 'Next', like: 'Like', shuffle: 'Shuffle', repeat: 'Repeat', timer: 'Sleep timer', vol: 'Volume', link: "Copy the song's link", ghost: 'Ghost', home: 'Back to Sidearm', flip: 'Turn it over', list: 'The queue', eq: 'Bars', time: 'Time', w: 'Lyrics', q: 'The queue' };
  // a dash in front: drawn with a line
  var ICONS = { prev: 'M7 5h2v14H7zM20 5v14L10 12z', next: 'M15 5h2v14h-2zM4 5v14l10-7z', play: 'M7 5h3.5v14H7zM13.5 5H17v14h-3.5z', like: 'M12 20C5 15.6 2.8 12.5 2.8 9.4c0-5 6.4-6 9.2-1.2 2.8-4.8 9.2-3.8 9.2 1.2 0 3.1-2.2 6.2-9.2 10.6z',
    back10: '-M4.5 12a7.5 7.5 0 1 0 2.4-5.5M7 2.8v4h4', shuffle: '-M4 7h3c5 0 5 10 10 10h3M17 4l3 3-3 3M4 17h3c1.5 0 2.5-1 3.3-2.2M13.7 9.2C14.5 8 15.5 7 17 7h3M17 14l3 3-3 3', repeat: '-M4 11V9a3 3 0 0 1 3-3h12l-3-3M20 13v2a3 3 0 0 1-3 3H5l3 3',
    timer: '-M12 6a7.5 7.5 0 1 0 0 15a7.5 7.5 0 0 0 0-15zM12 9.5v4l2.5 1.5M9.5 3h5', vol: '-M4 9.5v5h3.5L12 18.5v-13L7.5 9.5zM15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11',
    link: '-M10 14a4 4 0 0 0 6 .4l3-3a4 4 0 0 0-5.7-5.7L12 7M14 10a4 4 0 0 0-6-.4l-3 3a4 4 0 0 0 5.7 5.7L12 17', ghost: 'M12 3a7 7 0 0 0-7 7v11l3-2 2 2 2-2 2 2 2-2 3 2V10a7 7 0 0 0-7-7zM9 9h2v3H9zM13 9h2v3h-2z',
    home: 'M20 5v8H8.5l3-3L10 8.5 4.5 14l5.5 5.5 1.5-1.5-3-3H22V5z', flip: 'M5 15h14l-7-9zM5 17h14v3H5z', list: '-M4 6h16M4 12h10M4 18h8M17 12v7M13.8 15.8L17 19l3.2-3.2', q: '-M4 6h16M4 12h10M4 18h8M17 12v7M13.8 15.8L17 19l3.2-3.2',
    w: '-M5 6h14M5 10.5h9M5 15h12M5 19.5h7', eq: 'M5 11h3v8H5zM10.5 5h3v14h-3zM16 9h3v10h-3z', time: '-M12 4.5a7.5 7.5 0 1 0 0 15a7.5 7.5 0 0 0 0-15zM12 8v4.5l3 2',
    undo: '-M5 9h9a5 5 0 0 1 0 10H8M9 5L5 9l4 4', shut: '-M6 6l12 12M18 6L6 18' };
  function icon(k) {
    var d = ICONS[k] || '', line = d.charAt(0) === '-', s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('aria-hidden', 'true'); if (line) s.setAttribute('class', 'ln'); p.setAttribute('d', line ? d.slice(1) : d); s.appendChild(p); return s;
  }
  function el(tag, cls, text) { var n = document.createElement(tag); if (cls) n.className = cls; if (text != null) n.textContent = text; return n; }
  function btn(id, cls, text, go) { var b = el('button', cls, text); b.id = id; b.type = 'button'; if (go) b.addEventListener('click', go); return b; }

  // ───────────── state ─────────────

  var S = {}, D = {}, M = { c: ['#e8743f', '#3b3f94', '#ffd34d'], title: '', on: true }, tab = 'mini', cut = 'look', undo = [], got = false;
  var pics = {}, asked = '', askTimer = 0, sliding = null, last = '';

  /** Sends some settings and remembers what they were. again: still the same slider, so one undo takes it all back. */
  function change(all, again) {
    var old = {}, any = false;
    Object.keys(all).forEach(function (k) { if (String(S[k]) !== String(all[k])) { old[k] = S[k]; any = true; } });
    if (!any) return;
    if (!again) { undo.push(old); if (undo.length > 60) undo.shift(); }
    Object.assign(S, all); send({ t: 'set', all: all });
    if (!again) draw(); else $('undo').disabled = false;
  }
  function back() {
    var old = undo.pop(); if (!old) return;
    Object.assign(S, old); send({ t: 'set', all: old }); draw();
  }
  function look() { return tab === 'ytm' ? ROOMS[S.ytmLook] || SHELL : LOOKS[S.miniLook] || LOOKS.compact; }
  function list(k) { return String(S[k] || '').split(',').filter(Boolean); }
  function ours(pre) { return Object.keys(S).filter(function (k) { return k.indexOf(pre) === 0 && /[A-Z]/.test(k.charAt(pre.length)); }); }
  /** Everything of this look, for "as it was at first". The record's settings share their prefix with the general ones. */
  function firstOf(x) {
    var all = {}, keys = x === LOOKS.vinyl ? ['miniForm', 'miniWax', 'miniShow', 'miniSide', 'miniDisc', 'miniEdge'] : ours(x.pre).concat(x.and || []);
    keys.forEach(function (k) { all[k] = D[k]; }); return all;
  }

  // ───────────── drawing it ─────────────

  function tile(id, words, on, pic, h, go) {
    var b = btn(id, 'me-tile'), box = el('span', 'me-pic'); box.style.setProperty('--h', h + 'px'); b.setAttribute('aria-pressed', on);
    if (typeof pic === 'string') box.innerHTML = pic;
    else if (pic) { box.setAttribute('data-pic', id); var had = pics[id]; if (had && had.url) { var i = el('img'); i.alt = ''; i.style.animation = 'none'; i.src = had.url; box.appendChild(i); } wants.push({ id: id, set: pic.set, ph: pic.ph || 0, h: h, of: pic.of }); }
    b.append(box, el('span', '', words)); b.addEventListener('click', go); return b;
  }
  var wants = [];
  function shown(o) { return !o.when || o.when(); }
  function see(ph) { if (tab === 'mini') send({ t: 'see', ph: ph }); }

  function draw_(o) {
    var out = [], h;
    if (o.kind === 'hint') return [el('p', '', o.t)];
    if (o.kind === 'flag') {
      var on = o.yes ? S[o.k] === o.yes : !!S[o.k], b = btn('f-' + o.k, 'me-sw', null, function () { var a = {}; a[o.k] = o.yes ? (on ? o.no : o.yes) : !on; see(o.ph || 0); change(a); });
      b.setAttribute('role', 'switch'); b.setAttribute('aria-checked', on); var s = el('span', '', o.t); if (o.hint) s.appendChild(el('small', '', o.hint)); b.append(s, el('i')); return [b];
    }
    h = el('h3', '', o.t); out.push(h);
    if (o.kind === 'size') {
      var r = el('input'), v = Math.round(S[o.k] * o.by), num = el('output', '', v + '%'); r.type = 'range'; r.id = 'r-' + o.k; r.min = o.lo; r.max = o.hi; r.step = o.step; r.value = v; r.setAttribute('aria-label', o.t);
      var at = function () { r.style.setProperty('--at', (r.value - o.lo) / (o.hi - o.lo) * 100 + '%'); num.textContent = r.value + '%'; }; at(); h.appendChild(num);
      var wait = 0, to = function () { wait = 0; var a = {}; a[o.k] = o.k === 'miniDisc' || o.by !== 1 ? Math.round(r.value / o.by) : +r.value; var first = sliding !== o.k; sliding = o.k; change(a, !first); };
      r.addEventListener('input', function () { at(); if (!wait) wait = setTimeout(to, 30); });
      r.addEventListener('change', function () { clearTimeout(wait); to(); sliding = null; draw(); });
      out.push(r); return out;
    }
    var box = el('div', o.pic || o.draw ? 'me-tiles' : 'me-chips'); box.style.setProperty('--n', o.n || 5);
    o.opts.forEach(function (x) {
      var go = function () { var a = {}; a[o.k] = x[0]; see(o.ph || 0); change(a); }, on = String(S[o.k]) === x[0], id = 'o-' + o.k + '-' + x[0], set = {}; set[o.k] = x[0];
      if (o.pic || o.draw) { if (o.k.indexOf('subs') === 0) set.miniLook = 'subs'; box.appendChild(tile(id, x[1], on, o.draw ? SHELLS[x[0]]() : { set: set, ph: o.ph, of: look().pre }, o.h || 44, go)); }
      else { var c = btn(id, '', x[1], go); c.setAttribute('aria-pressed', on); box.appendChild(c); }
    });
    out.push(box); return out;
  }

  // the shell's five forms and the other looks' three each, drawn small in the song's colors
  function art(x, y, s, r) { return '<rect x="' + x + '" y="' + y + '" width="' + s + '" height="' + s + '" rx="' + (r || 0) + '" fill="' + M.c[1] + '"/><circle cx="' + (x + s * 0.62) + '" cy="' + (y + s * 0.4) + '" r="' + s * 0.2 + '" fill="' + M.c[2] + '"/><path d="M' + x + ' ' + (y + s * 0.72) + 'h' + s + 'v' + s * 0.28 + 'h-' + s + 'z" fill="' + M.c[0] + '"/>'; }
  function bars(x, y, all, c) { return all.map(function (w, i) { return '<rect x="' + x + '" y="' + (y + i * 8) + '" width="' + w + '" height="3.5" rx="1.7" fill="' + (c || '#fff') + '" opacity="' + (i === 1 ? 1 : 0.45) + '"/>'; }).join(''); }
  function card(inside, c) { return '<svg viewBox="0 0 110 66" preserveAspectRatio="xMidYMid slice"><rect width="110" height="66" fill="' + (c || '#17161d') + '"/>' + (c ? '' : '<rect width="110" height="66" fill="' + M.c[0] + '" opacity=".3"/>') + inside + '</svg>'; }
  var SHELLS = {
    cover: function () { return card(art(10, 12, 40, 4) + bars(60, 17, [36, 42, 30, 38])); },
    words: function () { return card(bars(14, 14, [60, 82, 50, 70, 44]) + art(84, 46, 14, 3)); },
    shelf: function () { return card(art(35, 8, 40, 3) + [8, 17, 26, 80, 89, 98].map(function (x, i) { return '<rect x="' + x + '" y="12" width="6" height="34" rx="1" fill="' + M.c[i % 3] + '" opacity=".75"/>'; }).join('') + bars(40, 52, [30])); },
    poster: function () { return card('<path d="M8 58V20l16 38V20M34 20h16v38H34zM60 20h16M68 20v38M86 58V20h16M86 38h12" fill="none" stroke="#17120a" stroke-width="7"/>' + '<rect x="8" y="7" width="94" height="4" fill="#17120a"/>', M.c[0]); },
    gate: function () { return card('<rect x="7" y="8" width="47" height="50" fill="#efe6d2"/><rect x="56" y="8" width="47" height="50" fill="#efe6d2"/>' + art(12, 14, 37) + '<circle cx="80" cy="33" r="19" fill="#1b1a20"/><circle cx="80" cy="33" r="7" fill="' + M.c[0] + '"/><circle cx="80" cy="33" r="1.5" fill="#efe6d2"/>', '#3a332c'); },
    hall: function () { return card(film(27, 6, 56, 28) + '<path d="M20 4h7v32h-7zM83 4h7v32h-7z" fill="#7d1f2b"/>' + seats([[30, 39, 6, 9], [22, 48, 7, 10], [12, 58, 8, 11.5]], '#8c2433'), '#1a1218'); },
    plan: function () { return card(film(35, 5, 40, 20) + seats([[19, 30, 8, 9.5], [19, 41, 8, 9.5], [19, 52, 8, 9.5]], '#a02a38'), '#120e12'); },
    drive: function () { return card(film(29, 6, 52, 26) + '<path d="M44 38L14 64M55 38v26M66 38L96 64M36 45h38" stroke="#fff" stroke-width="1.4" opacity=".6"/>' + '<rect x="27" y="47" width="14" height="7" rx="2" fill="' + M.c[0] + '"/><rect x="67" y="47" width="14" height="7" rx="2" fill="' + M.c[2] + '"/>', '#1b2145'); },
    scope: function () { return card('<circle cx="55" cy="33" r="28" fill="#2c2f2a"/><circle cx="55" cy="33" r="22" fill="#7f9f63"/>' + art(43, 21, 24) + '<path d="M55 11v44M33 33h44" stroke="#ff4a36" stroke-width="1.2"/>', '#15110f'); },
    tir: function () { return card([0, 1, 2, 3, 4, 5].map(function (i) { return '<path d="M' + i * 18.4 + ' 0h18.4v10a9.2 6 0 0 1-18.4 0z" fill="' + (i % 2 ? '#c6352b' : '#f5ecd9') + '"/>'; }).join('') + target(32, 40, 19) + target(68, 36, 8) + target(87, 36, 8) + '<path d="M58 45h40v3H58z" fill="#8a5a2c"/>', '#1f4a48'); },
    radar: function () { return card('<g fill="none" stroke="#5fff7a" stroke-width="1"><circle cx="55" cy="33" r="27" fill="#04110a"/><circle cx="55" cy="33" r="17" opacity=".5"/></g><path d="M55 33L82 33A27 27 0 0 1 72 54z" fill="#5fff7a" opacity=".4"/>' + [[55, 33, 7], [40, 22, 4], [70, 20, 4], [47, 50, 4]].map(function (q, i) { return '<circle cx="' + q[0] + '" cy="' + q[1] + '" r="' + q[2] + '" fill="' + M.c[i % 3] + '"/>'; }).join(''), '#141210'); },
    deck: function () { return card(tape(8, 20, 58) + '<rect x="8" y="6" width="26" height="11" rx="2" fill="#f0b957"/><rect x="38" y="6" width="26" height="11" rx="2" fill="#f0b957"/>' + [8, 24, 40].map(function (y) { return '<rect x="72" y="' + y + '" width="31" height="12" rx="1.5" fill="#fbf5e6"/>'; }).join(''), '#262321'); },
    boom: function () { return card('<path d="M24 18V8h62v10" fill="none" stroke="#17130f" stroke-width="3"/><rect x="5" y="17" width="100" height="42" rx="4" fill="#c3c1bc"/><circle cx="23" cy="38" r="14" fill="#1b1a1a"/><circle cx="87" cy="38" r="14" fill="#1b1a1a"/>' + tape(41, 30, 28), '#4a3552'); },
    card: function () { return card(art(9, 7, 38, 1) + tape(16, 34, 36) + '<rect x="60" y="6" width="43" height="54" fill="#fbf6e8"/>' + bars(65, 15, [30, 22, 33, 26, 18], '#23304f'), '#7a4b26'); }
  };

  function film(x, y, w, h) { return '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" fill="' + M.c[0] + '"/><path d="M' + x + ' ' + (y + h) + 'L' + (x + w) + ' ' + y + 'v' + h + 'z" fill="' + M.c[1] + '"/><circle cx="' + (x + w * 0.62) + '" cy="' + (y + h * 0.4) + '" r="' + h * 0.22 + '" fill="' + M.c[2] + '"/>'; }
  function seats(rows, c) { return rows.map(function (q) { var o = ''; for (var i = 0; i < 6 + (q[2] > 7 ? 2 : 0); i++) o += '<rect x="' + (q[0] + i * q[3]) + '" y="' + q[1] + '" width="' + (q[3] - 1.6) + '" height="7" rx="2" fill="' + c + '"/>'; return o; }).join(''); }
  function target(x, y, r) { return ['#f5ecd9', '#c6352b', '#f5ecd9', M.c[0]].map(function (c, i) { return '<circle cx="' + x + '" cy="' + y + '" r="' + r * (1 - i * 0.16) + '" fill="' + c + '"/>'; }).join(''); }
  function tape(x, y, w) { return '<g transform="translate(' + x + ' ' + y + ') scale(' + w / 58 + ')"><rect width="58" height="37" rx="3" fill="#5c594f"/><rect x="4" y="4" width="50" height="22" rx="2" fill="' + M.c[1] + '"/><rect x="4" y="4" width="50" height="6" fill="#fbf5e6"/><rect x="14" y="13" width="30" height="10" rx="5" fill="#1b1614"/><circle cx="20" cy="18" r="3.6" fill="#f3efe6"/><circle cx="38" cy="18" r="3.6" fill="#f3efe6"/></g>'; }

  function drawKeys(x) {
    var out = [], any = false;
    (x.keys || []).filter(shown).forEach(function (g, gi) {
      any = true;
      (g.extra || []).forEach(function (o) { out = out.concat(draw_(o)); });
      var used = [], rows = g.rows.filter(function (r) { return !(r.k === 'earMore' && S.earOut !== 'card'); });
      rows.forEach(function (r) {
        var keys = list(r.k), face = r.face ? +S.cmpFace : 0; if (face) keys = keys.slice(0, face);
        used = used.concat(keys);
        var h = el('h3', '', r.t); if (r.max) h.appendChild(el('output', 'raw', keys.length + ' / ' + r.max)); out.push(h);
        out.push(row(g, r, keys, face));
      });
      if (g.rows.length > rows.length) used = used.concat(list('earMore'));
      out.push(el('h3', '', 'Not used'), row(g, null, g.known.filter(function (k) { return used.indexOf(k) < 0; }), 0));
    });
    if (!any) return [el('p', '', x.fixed ? x.fixed[1] : 'It has no buttons.')];
    var say = el('p', '', 'Drag the buttons where you want them. A click puts one in or takes it out.'); say.id = 'say'; out.unshift(say); return out;
  }
  function row(g, r, keys, face) {
    var box = el('div', 'me-row' + (r ? '' : ' shelf') + (face ? ' face' : '')); if (face) box.style.setProperty('--n', face === 4 ? 2 : 3);
    box.at = { g: g, r: r, keys: keys, face: face };
    keys.forEach(function (k) {
      var b = btn('k-' + (r ? r.k : 'x' + g.rows[0].k) + '-' + k, 'me-key'); b.title = NAMES[k]; b.setAttribute('aria-label', NAMES[k]); b.appendChild(icon(k)); if (k === 'back10') b.appendChild(el('b', 'raw', '10'));
      b.key = k; box.appendChild(b);
    });
    return box;
  }

  function drawAll(x) {
    var out = (x.does || []).filter(shown).reduce(function (a, o) { return a.concat(draw_(o)); }, []);
    if (tab === 'ytm') return out;
    if (out.length) out.push(el('h3', '', 'Any mini-player'));
    out = out.concat(draw_(flag('miniPin', 'Keep over other windows', { hint: 'Off, any window can cover it.' })), draw_(flag('miniAuto', 'Comes up by itself', { hint: 'When you holster Sidearm with music playing; it goes away when you draw.' })));
    if (S.miniLook !== 'subs') out = out.concat(draw_(flag('miniSubs', 'Subtitles beside it')));
    if (S.miniLook !== 'pulse') out = out.concat(draw_(flag('miniPulse', 'The pulse beside it')));
    if (S.miniLook !== 'hud') out = out.concat(draw_(flag('miniArc', 'The arc on a new song')));
    if (S.miniLook !== 'subs' && S.miniSubs) { out.push(el('h3', '', 'The subtitles beside it')); SUBS.filter(shown).forEach(function (o) { out = out.concat(draw_(o)); }); }
    return out;
  }

  /** The whole panel again, with the scroll, the focus and the pictures kept. */
  function draw() {
    if (!got || drag || sliding) return;
    var x = look(), box = $('in'), top = $('body').scrollTop, focus = document.activeElement && document.activeElement.id, out = []; wants = [];
    document.querySelectorAll('[data-tab]').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-tab') === tab); });
    $('undo').disabled = !undo.length;
    if (tab === 'mini') {
      var looks = el('div', 'me-tiles');
      ORDER.forEach(function (id) { looks.appendChild(tile('l-' + id, LOOKS[id].t, S.miniLook === id, { set: { miniLook: id }, of: LOOKS[id].pre }, 46, function () { change({ miniLook: id }); })); });
      out.push(looks);
    } else {
      out = out.concat(draw_(YTM));
      if (!M.ytm) out.push(foot([['open', 'Open YouTube Music', function () { send({ t: 'do', v: 'music' }); }]]));
    }
    if (tab === 'mini' || S.ytmLook !== 'off') {
      var cuts = [['look', 'Look'], ['keys', 'Buttons']]; if (tab === 'mini') cuts.push(['does', 'The rest']); if (!cuts.some(function (c) { return c[0] === cut; })) cut = 'look';
      var seg = el('div', 'me-cut'); seg.setAttribute('role', 'tablist');
      cuts.forEach(function (c) { var b = btn('c-' + c[0], '', c[1], function () { cut = c[0]; $('body').scrollTop = 0; see(cut === 'keys' ? 1 : 0); draw(); }); b.setAttribute('role', 'tab'); b.setAttribute('aria-selected', c[0] === cut); seg.appendChild(b); });
      out.push(seg);
      if (cut === 'look') x.look.filter(shown).forEach(function (o) { out = out.concat(draw_(o)); });
      else if (cut === 'keys') out = out.concat(drawKeys(x));
      else out = out.concat(drawAll(x));
      var first = firstOf(x), same = Object.keys(first).every(function (k) { return String(first[k]) === String(S[k]); }), end = [];
      if (cut !== 'does' && x.pre !== '-' && !same) end.push(['first', 'As it was at first', function () { change(first); }]);
      if (tab === 'mini' && cut === 'does') end.push(M.on ? ['off', 'Turn the mini-player off', function () { send({ t: 'do', v: 'off' }); }] : ['keep', 'Leave it on the screen', function () { send({ t: 'do', v: 'keep' }); }], ['ghost', 'Ghost: clicks go to the game', function () { send({ t: 'do', v: 'ghost' }); }]);
      if (tab === 'mini' && cut === 'does' && M.title) end.push(['back', 'Back to Sidearm', function () { send({ t: 'do', v: 'back' }); }]);
      if (end.length) out.push(foot(end));
    }
    box.replaceChildren.apply(box, out);
    $('body').scrollTop = top; if (focus && $(focus)) $(focus).focus({ preventScroll: true });
    fit(); ask();
  }
  function foot(all) { var f = el('div', 'me-foot'); all.forEach(function (a) { f.appendChild(btn('d-' + a[0], '', a[1], a[2])); }); return f; }

  var said = 0;
  function fit() {
    var h = Math.ceil($('top').offsetHeight + $('in').offsetHeight + 18), b = $('body'); if (h !== said) { said = h; send({ t: 'fit', h: h }); }
    b.classList.toggle('more', b.scrollTop + b.clientHeight < b.scrollHeight - 6);
  }
  $('body').addEventListener('scroll', fit); window.addEventListener('resize', fit);

  // ───────────── the pictures ─────────────

  function sign(w) { var pre = w.of; return JSON.stringify([w.set, w.ph, M.title, M.cover, pre === '-' ? 0 : ours(pre).filter(function (k) { return !/Size$|^miniDisc$|^mini(Subs|Pulse|Arc|Pin|Auto|Look)$/.test(k) && !(k in w.set); }).map(function (k) { return S[k]; })]); }
  function ask() {
    clearTimeout(askTimer);
    askTimer = setTimeout(function () {
      var need = wants.filter(function (w) { w.is = sign(w); return !pics[w.id] || pics[w.id].is !== w.is; }), all = need.map(function (w) { return w.is; }).join();
      if (!need.length || all === asked) return;
      asked = all; var dpr = Math.min(2, window.devicePixelRatio || 1);
      need.forEach(function (w) { due[w.id] = w.is; });
      var one = $('in').querySelector('[data-pic]'); if (!one) return;
      send({ t: 'pics', list: need.map(function (w) { var b = document.querySelector('[data-pic="' + w.id + '"]'); return { id: w.id, set: w.set, ph: w.ph, w: Math.round((b ? b.clientWidth : 70) * dpr), h: Math.round(w.h * dpr) }; }) });
    }, 160);
  }
  var due = {};
  function picture(m) {
    pics[m.id] = { url: m.url, is: due[m.id] };
    var box = document.querySelector('[data-pic="' + m.id + '"]'); if (!box) return;
    var i = box.firstChild; if (!i) { i = el('img'); i.alt = ''; box.appendChild(i); } i.src = m.url;
  }

  // ───────────── dragging the buttons ─────────────

  var drag = null;
  function save(g, rows) { // rows: setting → the buttons in it
    var all = {}; g.rows.forEach(function (r) { all[r.k] = (rows[r.k] || list(r.k)).join(','); }); change(all);
  }
  /** A button into a row at a place, or (row null) onto the shelf. A full row gives up the one it's dropped on; the cube's trade places. */
  function put(g, k, from, r, at, over) {
    var rows = {}; g.rows.forEach(function (x) { rows[x.k] = list(x.k); });
    if (g.rows[0].face) {
      var a = rows[g.rows[0].k], i = a.indexOf(k), j = over ? a.indexOf(over) : -1, n = +S.cmpFace;
      if (j < 0 && !r && i < n) j = k === 'play' ? -1 : n; if (j < 0 && r && i >= n) j = n - 1; if (j < 0 || i === j) return say('Drag it onto another one to swap them');
      if ((k === 'play' && j >= n) || (a[j] === 'play' && i >= n)) return say('The pause always stays'); a[i] = a[j]; a[j] = k; return save(g, rows);
    }
    if (!r) { if (k === 'play' && from && !/^(pillEnd|earKeys|markNotes)$/.test(from.k)) return say('The pause always stays'); if (!from) return; rows[from.k] = rows[from.k].filter(function (x) { return x !== k; }); return save(g, rows); }
    var to = rows[r.k], was = to.indexOf(k); if (was >= 0 && was < at) at--;
    g.rows.forEach(function (x) { rows[x.k] = rows[x.k].filter(function (y) { return y !== k; }); }); to = rows[r.k];
    if (to.length >= r.max) { var out = over && over !== 'play' ? over : to.filter(function (y) { return y !== 'play'; }).pop(); at = to.indexOf(out); to.splice(at, 1); if (from && from !== r) rows[from.k].push(out); }
    to.splice(Math.max(0, Math.min(to.length, at)), 0, k); save(g, rows);
  }
  function say(t) { var p = $('say'); if (p) p.textContent = t; }
  function rowAt(x, y) { var e = document.elementFromPoint(x, y); return e && e.closest('.me-row'); }
  /** Which button it would stand before, and the one right under the finger. */
  function spot(box, x, y) {
    var all = [].slice.call(box.querySelectorAll('.me-key')), best = all.length, over = null;
    for (var i = 0; i < all.length; i++) { var q = all[i].getBoundingClientRect(); if (x >= q.left && x <= q.right && y >= q.top && y <= q.bottom) over = all[i]; if (best === all.length && y < q.bottom + 3 && x < q.left + q.width / 2) best = i; }
    return { at: best, over: over, all: all };
  }
  function unmark() { document.querySelectorAll('.me-row.to,.me-key.in,.me-key.after,.me-key.swap').forEach(function (n) { n.classList.remove('to', 'in', 'after', 'swap'); }); }
  document.addEventListener('pointerdown', function (e) {
    var b = e.target.closest('.me-key'); if (!b || e.button) return;
    var box = b.parentElement, q = b.getBoundingClientRect(); drag = { b: b, box: box, g: box.at.g, k: b.key, from: box.at.r, x: e.clientX, y: e.clientY, dx: e.clientX - q.left, dy: e.clientY - q.top, on: false, id: e.pointerId };
    b.setPointerCapture(e.pointerId);
    if (tab === 'mini') see(drag.g.ph === 0 ? 0 : 1);
  });
  document.addEventListener('pointermove', function (e) {
    if (!drag) return;
    if (!drag.on) {
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) < 5) return;
      drag.on = true; drag.b.classList.add('gone'); drag.held = drag.b.cloneNode(true); drag.held.id = 'held'; drag.held.className = 'me-key'; document.body.appendChild(drag.held);
    }
    drag.held.style.left = e.clientX - drag.dx + 'px'; drag.held.style.top = e.clientY - drag.dy + 'px'; unmark();
    var box = rowAt(e.clientX, e.clientY); if (!box || box.at.g !== drag.g) return;
    box.classList.add('to'); if (!box.at.r && !drag.g.rows[0].face) return;
    var s = spot(box, e.clientX, e.clientY), full = box.at.r && !box.at.face && box.at.keys.indexOf(drag.k) < 0 && box.at.keys.length >= box.at.r.max;
    if (drag.g.rows[0].face || full) { if (s.over) s.over.classList.add('swap'); }
    else if (s.all[s.at]) s.all[s.at].classList.add('in'); else if (s.all.length) s.all[s.all.length - 1].classList.add('in', 'after');
  });
  function drop(e, off) {
    var d = drag; if (!d) return; drag = null; unmark(); if (d.held) d.held.remove(); d.b.classList.remove('gone');
    if (off) return draw();
    if (!d.on) { // a click: in or out
      var r = d.from ? null : d.g.rows.filter(function (r) { return list(r.k).length < (r.max || 99); })[0] || d.g.rows[d.g.rows.length - 1];
      if (d.from) { if (d.g.rows[0].face) return say('Drag it onto another one to swap them'); return put(d.g, d.k, d.from, null); }
      return put(d.g, d.k, null, r, 99, null);
    }
    var box = rowAt(e.clientX, e.clientY);
    if (box && box.at.g === d.g) { var s = spot(box, e.clientX, e.clientY); put(d.g, d.k, d.from, box.at.r, s.at, s.over && s.over.key !== d.k ? s.over.key : null); }
    else if (d.from && !d.g.rows[0].face) put(d.g, d.k, d.from, null); // dropped anywhere else: taken out
    if (!drag) draw();
  }
  document.addEventListener('pointerup', function (e) { drop(e, false); });
  document.addEventListener('pointercancel', function (e) { drop(e, true); });
  // the same without a mouse: Enter puts in or takes out, the arrows move
  document.addEventListener('keydown', function (e) {
    var b = document.activeElement && document.activeElement.closest && document.activeElement.closest('.me-key');
    if (e.key === 'Escape') { if (drag) drop(e, true); else send({ t: 'close' }); return; }
    if ((e.ctrlKey || e.metaKey) && e.code === 'KeyZ') { e.preventDefault(); back(); return; }
    if (!b || !b.parentElement.at) return;
    var at = b.parentElement.at, i = at.keys.indexOf(b.key), d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); drag = { b: b, g: at.g, k: b.key, from: at.r, on: false }; drop(e, false); }
    else if (d && at.r && at.keys[i + d]) { e.preventDefault(); put(at.g, b.key, at.r, at.r, d > 0 ? i + 2 : i - 1, at.keys[i + d]); }
  });

  // ───────────── the header and the shell's messages ─────────────

  $('undo').appendChild(icon('undo')); $('shut').appendChild(icon('shut'));
  $('undo').addEventListener('click', back); $('shut').addEventListener('click', function () { send({ t: 'close' }); });
  $('top').addEventListener('mousedown', function (e) { if (!e.button && !e.target.closest('button')) send({ t: 'drag' }); });
  function go(v) { if (v === tab) return; tab = v; cut = 'look'; $('body').scrollTop = 0; draw(); }
  document.querySelectorAll('[data-tab]').forEach(function (b) { b.addEventListener('click', function () { var v = b.getAttribute('data-tab'); if (v !== tab) { send({ t: 'tab', v: v }); go(v); } }); });
  if (wv) wv.addEventListener('message', function (e) {
    var m = e.data; if (!m) return;
    if (m.t === 'state') {
      if (m.cover !== M.cover || m.title !== M.title) asked = ''; M = m; D = m.d; got = true;
      if (sliding) { var keep = S[sliding]; S = m.s; S[sliding] = keep; return; } // the slider in the hand knows better
      var now = JSON.stringify(m); S = m.s; if (now !== last) { last = now; draw(); }
    } else if (m.t === 'tab') { undo = []; go(m.v); draw(); }
    else if (m.t === 'pic') picture(m);
    else if (m.t === 'picsdone') { asked = ''; ask(); }
  });
  // for the tests: all that can be read in it
  window.MINI = { looks: LOOKS, shell: SHELL, rooms: [SCOPE, CINEMA, RADIO], ytm: YTM, names: NAMES, words: ['Undo', 'Close', 'Mini-player', 'Look', 'Buttons', 'The rest', 'Not used', 'It has no buttons.', 'Drag the buttons where you want them. A click puts one in or takes it out.', 'Drag it onto another one to swap them',
    'The pause always stays', 'As it was at first', 'Any mini-player', 'Keep over other windows', 'Off, any window can cover it.', 'Comes up by itself', 'When you holster Sidearm with music playing; it goes away when you draw.', 'Subtitles beside it', 'The pulse beside it', 'The arc on a new song',
    'The subtitles beside it', 'Turn the mini-player off', 'Leave it on the screen', 'Ghost: clicks go to the game', 'Open YouTube Music'] };
  send({ t: 'ready' });
})();
