/* 1.0: a letter in Raven as a card: what kind it is, how rare, and what it is worth. Read from the letter itself, so
   nothing extra is sent or stored; the duel look (raven-looks.js) and the page of cards (cards.js) share it. */
(function (root) {
  'use strict';
  var DAY = 86400e3;
  // rarity: common, rare, epic, legend
  var KINDS = {
    letter: ['A letter', 'common', 'Plain words. Feelings are its attack, length its armor'],
    thanks: ['Thanks', 'common', 'Somebody said thank you'],
    spell: ['Spell', 'rare', 'A link. Play it and the page opens'],
    song: ['Song', 'rare', 'Music, to listen to together while your friend plays it'],
    ping: ['Ping', 'common', 'A spot on a picture: “here!”'],
    night: ['Night owl', 'rare', 'Written between midnight and five'],
    shout: ['Shout', 'rare', 'A lot of feelings in a few words'],
    saga: ['Saga', 'epic', 'A long, long letter'],
    pic: ['A picture', 'epic', 'The picture itself is the art'],
    wanted: ['Wanted', 'epic', 'The third letter in a row you didn’t answer'],
    comeback: ['Comeback', 'legend', 'They were silent for a week or more']
  };
  var FRAMES = [['wood', 'Wood', 0], ['bronze', 'Bronze', 30], ['silver', 'Silver', 100], ['gold', 'Gold', 365]]; // days of friendship

  /** What a letter is worth: attack is its feelings, armor its length, the gem the days of silence before it. */
  function worth(m, prev) {
    var t = m.text || '', emo = 0; try { emo = (t.match(/\p{Extended_Pictographic}/gu) || []).length; } catch (e) {}
    var loud = (t.match(/[!?]/g) || []).length, caps = (t.match(/(^|[^\wА-Яа-яІіЇїЄєҐґ])[A-ZА-ЯІЇЄҐ]{3,}/g) || []).length;
    return { hit: Math.min(9, 1 + emo * 2 + loud + caps * 2 + (m.pic ? 2 : 0)), armor: Math.min(9, Math.max(1, Math.round(t.length / 18) + (m.url ? 2 : 0) + (m.pic ? 1 : 0))), gem: Math.min(9, prev ? Math.floor((m.at - prev.at) / DAY) : 0) };
  }
  function kind(m, prev, row, w) {
    var t = (m.text || '').trim(), h = new Date(m.at).getHours();
    if (prev && m.at - prev.at >= 7 * DAY) return 'comeback';
    if (m.ping && m.pic) return 'ping';
    if (m.song) return 'song';
    if (m.pic) return 'pic';
    if (row > 0 && row % 3 === 0) return 'wanted';
    if (m.url) return /^https?:\/\/(music\.youtube\.com|open\.spotify\.com|soundcloud\.com|[\w-]+\.bandcamp\.com|(www\.)?deezer\.com|music\.apple\.com)\//i.test(m.url) ? 'song' : 'spell';
    if (/(^|[^а-яіїєґ])(дякую|дяка|спасибі)|\b(thanks|thank you|thx)\b/i.test(t) && t.length < 120) return 'thanks';
    if (t.length >= 240) return 'saga';
    if (w.hit >= 6) return 'shout';
    if (h < 5) return 'night';
    return 'letter';
  }
  function frame(added, now) { var d = added ? Math.max(0, Math.floor((now - added) / DAY)) : 0, f = FRAMES[0]; FRAMES.forEach(function (x) { if (d >= x[2]) f = x; }); return { id: f[0], name: f[1], days: d }; }

  /** friends: [{ key, name, av, added, unread, msgs }] → every letter they sent, oldest first, with its number. */
  function deck(friends, now) {
    var all = [];
    friends.forEach(function (f) {
      var row = 0, fr = frame(f.added, now), got = f.msgs.filter(function (m) { return !m.mine; }), fresh = got.slice(got.length - Math.min(f.unread || 0, got.length));
      f.msgs.forEach(function (m, i) {
        if (m.mine) { row = 0; return; }
        row++; var prev = f.msgs[i - 1], w = worth(m, prev), k = kind(m, prev, row, w);
        all.push({ id: m.id, from: f, m: m, kind: k, rare: KINDS[k][1], w: w, days: prev ? Math.floor((m.at - prev.at) / DAY) : 0, frame: fr, fresh: fresh.indexOf(m) >= 0 });
      });
    });
    all.sort(function (a, b) { return a.m.at - b.m.at; }); all.forEach(function (c, i) { c.no = i + 1; });
    return all;
  }
  root.SidearmCards = { kinds: KINDS, frames: FRAMES, worth: worth, deck: deck, frame: frame };
  if (typeof module !== 'undefined') module.exports = root.SidearmCards;
})(typeof window !== 'undefined' ? window : globalThis);
