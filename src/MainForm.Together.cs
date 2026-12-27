using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace Sidearm
{
    /// <summary>
    /// 1.0: two of Raven's letters that do something for both friends. A song: whoever sends it leads, and a friend who
    /// presses "Listen together" gets the same song in a tab of their own, kept at the same moment (next song, pause and
    /// winding come along). A ping: a picture of the page with a circle on the spot. Nothing new on the post office: the
    /// players' talk goes as "hello" messages with a "tg" part, and only when something changes, not all the time.
    /// </summary>
    internal sealed partial class MainForm
    {
        // the side that shares
        sealed class Shared { public string Sid; public int TabId; public TogetherState Sent; public long SentAt; public bool Due; public readonly List<string> SentTo = new List<string>(), Who = new List<string>(); public readonly Dictionary<string, int> Count = new Dictionary<string, int>(); }
        // the side that follows
        sealed class Following { public string Key, Sid, MsgId, St = "asking", LoadedVid = ""; public TogetherSong Song; public TogetherState State; public double Offset; public long T0, AskedAt, LoadedAt; public int Asked, Loads; public Tab Tab; public bool Opening, Played; public long OtherSince; public readonly TogetherFollow Follow = new TogetherFollow(); }

        Shared tgHost;
        Following tgGuest;
        long tgN;
        Timer tgTick;
        const int TgPerFriend = 220; // of the 300 letters a day one friend may send another: the rest stay for writing

        bool Together { get { return tgHost != null && (tgHost.Who.Count > 0 || tgHost.Due) || tgGuest != null; } }

        void TgClock()
        {
            if (tgTick == null) { tgTick = new Timer { Interval = 1000 }; tgTick.Tick += (s, e) => { try { TgTick(); } catch (Exception ex) { Log.Error("Listening together", ex); } }; }
            if (Together) { if (!tgTick.Enabled) tgTick.Start(); } else tgTick.Stop();
        }

        Tab TgTab(int id) { return tabs.FirstOrDefault(t => t.Id == id && !t.Closed) ?? pops.Select(p => p.Tab).FirstOrDefault(t => t != null && t.Id == id && !t.Closed); }
        static double TgPos(MediaInfo m) { return m.Pos + (m.Playing && !m.Waiting ? (DateTime.UtcNow - m.At).TotalSeconds * m.Rate : 0); }

        TogetherState TgPlaying(Tab tab)
        {
            var m = tab != null ? tab.Media : null;
            string site = tab != null ? TogetherSong.SiteOf(HostOf(tab.Url)) : null;
            if (m == null || site == null || !TogetherSong.IsVid(m.Vid)) return null;
            return new TogetherState { Song = new TogetherSong { Vid = m.Vid, Site = site, Title = m.Title, Artist = m.Artist, Dur = m.Dur }, Pos = TgPos(m), Rate = m.Rate > 0 ? m.Rate : 1, Playing = m.Playing, At = NowMs() };
        }

        // ───────────── what the pages draw ─────────────

        object TogetherView()
        {
            var np = NowPlaying;
            var own = np != null && (tgGuest == null || tgGuest.Tab == null || tgGuest.Tab.Id != np.TabId) ? TgPlaying(TgTab(np.TabId)) : null;
            var g = tgGuest;
            object guest = null, host = null;
            if (g != null)
            {
                var s = g.State != null ? g.State.Song : g.Song;
                var gf = raven.Find(g.Key);
                guest = new { key = g.Key, name = gf != null ? gf.Shown : "", av = gf != null ? gf.av : 0, tab = g.Tab != null ? g.Tab.Id : 0, id = g.MsgId, sid = g.Sid, st = g.St, title = s.Title, artist = s.Artist, vid = s.Vid, dur = s.Dur, playing = g.State != null && g.State.Playing, pos = g.State != null ? Math.Round(g.State.PosAt(NowMs(), g.Offset), 1) : 0, at = NowMs() };
            }
            if (tgHost != null)
            {
                var st = TgPlaying(TgTab(tgHost.TabId)) ?? tgHost.Sent;
                host = new { sid = tgHost.Sid, tab = tgHost.TabId, title = st != null ? st.Song.Title : "", artist = st != null ? st.Song.Artist : "", vid = st != null ? st.Song.Vid : "", playing = st != null && st.Playing, who = tgHost.Who.Select(k => raven.Find(k)).Where(f => f != null).Select(f => (object)new { key = f.key, name = f.Shown, av = f.av }).ToList() };
            }
            return new { page = active != null && !active.IsNewTab && active.View != null && IsWebUrl(active.Url), now = own != null ? (object)new { title = own.Song.Title, artist = own.Song.Artist, vid = own.Song.Vid } : null, guest = guest, host = host };
        }

        bool tgInStrip;
        /// <summary>The island shows who you listen with; it hears about it only while there is somebody.</summary>
        void TgStrip()
        {
            bool on = tgGuest != null || tgHost != null && tgHost.Who.Count > 0;
            if (!on && !tgInStrip) return;
            tgInStrip = on;
            PostToUi(new { type = "islandTg", tg = on ? TogetherView() : null });
        }

        void PushTogether()
        {
            TgClock();
            if (ravenWin != null && ravenWin.Ready && ravenWin.Visible) ravenWin.Post(new { t = "tg", tg = TogetherView() });
            TgStrip();
        }

        // ───────────── sharing ─────────────

        /// <summary>The chip with the song's name: a letter with it. The friend may join while this tab plays.</summary>
        async Task TgSend(string key, string text)
        {
            var np = NowPlaying;
            var tab = np != null ? TgTab(np.TabId) : null;
            var st = TgPlaying(tab);
            if (st == null) { Toast("Nothing plays that can be shared: this works with YouTube Music and YouTube", null, null); return; }
            if (tgHost != null && tgHost.TabId != tab.Id) TgStopSharing();
            if (tgHost == null) tgHost = new Shared { Sid = NewMsgId(), TabId = tab.Id };
            if (!tgHost.SentTo.Contains(key)) tgHost.SentTo.Add(key);
            st.Song.Sid = tgHost.Sid;
            Log.Info("Together: a song was shared");
            await RavenSend(key, text, st.Song.Url, st.Song.Title + (st.Song.Artist.Length > 0 ? " · " + st.Song.Artist : ""), st.Song);
            PushTogether();
        }

        async void TgSay(string key, string op, string sid, TogetherState st, long t0, long t1)
        {
            var tg = new Dictionary<string, object> { { "op", op }, { "sid", sid }, { "n", ++tgN }, { "t0", t0 }, { "t1", t1 } };
            if (st != null)
            {
                foreach (var kv in st.Song.Pack()) if (kv.Key != "sid") tg[kv.Key] = kv.Value;
                tg["pos"] = Math.Round(st.Pos, 2); tg["rate"] = st.Rate; tg["playing"] = st.Playing;
            }
            tg["t2"] = st != null ? st.At : NowMs();
            try { await RavenCall("send", new Dictionary<string, object> { { "to", key }, { "body", new Dictionary<string, object> { { "t", "hello" }, { "name", S.callsign ?? "" }, { "av", S.avatar }, { "tg", tg } } } }); }
            catch (Exception ex) { Log.Info("Together: " + op + " wasn't sent: " + ex.Message); }
        }

        /// <summary>What a friend's Sidearm says. Only friends get here (OnRavenIncoming), only messages pushed live (raven-core.js).</summary>
        void OnTogether(RavenStore.Friend f, Dictionary<string, object> m)
        {
            string op = Json.Str(m, "op"), sid = Json.Str(m, "sid");
            long t0 = (long)Json.Num(m, "t0", 0);
            if (op == "join" || op == "leave")
            {
                if (op == "join" && (tgHost == null || tgHost.Sid != sid || !tgHost.SentTo.Contains(f.key))) { TgSay(f.key, "over", sid, null, t0, 0); return; }
                if (tgHost == null || tgHost.Sid != sid) return;
                if (op == "leave") { if (tgHost.Who.Remove(f.key)) { Log.Info("Together: a friend stopped listening"); PushTogether(); } return; }
                var st = TgPlaying(TgTab(tgHost.TabId)) ?? tgHost.Sent;
                if (st == null || TgTab(tgHost.TabId) == null) { TgSay(f.key, "over", sid, null, t0, 0); return; }
                if (tgHost.Who.Count >= 8 && !tgHost.Who.Contains(f.key)) { TgSay(f.key, "over", sid, null, t0, 0); return; }
                if (tgHost.Sent == null) tgHost.Sent = st;
                TgCount(f.key);
                TgSay(f.key, "state", sid, st, t0, NowMs());
                if (!tgHost.Who.Contains(f.key))
                {
                    tgHost.Who.Add(f.key);
                    Log.Info("Together: a friend listens along (" + tgHost.Who.Count + ")");
                    Toast(Lang.T("{1} is listening with you").Replace("{1}", f.Shown), "Stop", "tgStop");
                }
                PushTogether();
                return;
            }
            var g = tgGuest;
            if (g == null || g.Key != f.key || g.Sid != sid) return;
            if (op == "over") { TgAlone(g, f); return; }
            if (op != "state") return;
            var s = TogetherState.From(m);
            if (s == null || g.State != null && s.N <= g.State.N) return;
            if (t0 > 0 && t0 == g.T0) g.Offset = TogetherState.Offset(t0, (long)Json.Num(m, "t1", 0), s.At, NowMs());
            else if (g.State == null) return; // an answer to somebody else's question: no way to tell the clocks apart
            bool otherSong = g.State == null || g.State.Song.Vid != s.Song.Vid;
            g.State = s;
            if (otherSong) { g.Follow.NewSong(); g.Loads = 0; }
            if (g.Tab == null) TgOpen(g); else TgFollow(g, true);
            PushTogether();
        }

        void TgCount(string key) { int n; tgHost.Count.TryGetValue(key, out n); tgHost.Count[key] = n + 1; }

        /// <summary>A tab's report: is it the shared one, or the one that follows?</summary>
        void TgMedia(Tab tab)
        {
            if (tgHost != null && tgHost.TabId == tab.Id && tgHost.Who.Count > 0 && TogetherState.News(tgHost.Sent, TgPlaying(tab)) && TgPlaying(tab) != null) { tgHost.Due = true; TgClock(); }
            if (tgGuest != null && tgGuest.Tab == tab) TgFollow(tgGuest, false);
        }

        void TgTick()
        {
            long now = NowMs();
            var h = tgHost;
            if (h != null)
            {
                var tab = TgTab(h.TabId);
                if (tab == null) TgStopSharing();
                else if (h.Due && now - h.SentAt >= 3500) // a burst (winding, a new song's name coming in pieces) is one message
                {
                    h.Due = false;
                    var st = TgPlaying(tab);
                    if (st != null && TogetherState.News(h.Sent, st))
                    {
                        h.Sent = st; h.SentAt = now;
                        foreach (string k in h.Who.ToList())
                        {
                            TgCount(k);
                            if (h.Count[k] > TgPerFriend) { h.Who.Remove(k); TgSay(k, "over", h.Sid, null, 0, 0); Log.Info("Together: that's enough for a day, the letters need room too"); }
                            else TgSay(k, "state", h.Sid, st, 0, 0);
                        }
                        PushTogether();
                    }
                }
            }
            var g = tgGuest;
            if (g != null)
            {
                if (g.State == null)
                {
                    // no answer: ask twice more, then the song plays for you alone
                    if (now - g.AskedAt > 4000) { if (g.Asked < 3) TgAsk(g); else TgAlone(g, raven.Find(g.Key)); }
                }
                else if (g.Tab != null && g.Tab.Closed) TgLeave(true);
                else if (g.State.Gone(now, g.Offset)) TgAlone(g, raven.Find(g.Key));
                else if (g.Tab != null && !g.Opening && now / 1000 % 4 == 0)
                {
                    PostToContent(g.Tab, new { t = "media-cmd", a = "report", v = 0 }); // where it really is; the answer comes to TgMedia
                    if (g.Tab.Media == null || g.Tab.Media.Vid != g.State.Song.Vid || !g.Played) TgFollow(g, false);
                }
            }
            TgClock();
        }

        void TgStopSharing()
        {
            var h = tgHost;
            tgHost = null;
            if (h != null) foreach (string k in h.Who) TgSay(k, "over", h.Sid, null, 0, 0);
            PushTogether();
        }

        // ───────────── following ─────────────

        void TgJoin(string key, string msgId)
        {
            var msg = raven.FindMsg(key, msgId);
            var f = raven.Find(key);
            if (f == null || msg == null || msg.mine || msg.song == null || msg.song.Sid.Length == 0) return;
            if (!RavenReady) { Toast(RavenTitle + " isn't connected yet", null, null); return; }
            if (tgGuest != null) TgLeave(true);
            tgGuest = new Following { Key = key, Sid = msg.song.Sid, MsgId = msgId, Song = msg.song };
            TgAsk(tgGuest);
            PushTogether();
        }

        void TgAsk(Following g)
        {
            g.Asked++; g.AskedAt = g.T0 = NowMs();
            TgSay(g.Key, "join", g.Sid, null, g.T0, 0);
        }

        /// <summary>The friend plays nothing any more (or their Sidearm is off): the song from the letter, for you alone.</summary>
        void TgAlone(Following g, RavenStore.Friend f)
        {
            tgGuest = null;
            string who = f != null ? f.Shown : "?";
            if (g.State == null)
            {
                Toast(Lang.T("{1} isn’t playing it now. Here’s the song for you alone").Replace("{1}", who), null, null);
                Navigate(g.Song.Url, true);
            }
            else Toast(Lang.T("{1} stopped sharing the music").Replace("{1}", who), null, null); // what plays, plays on
            Log.Info("Together: over (" + (g.State == null ? "never began" : "they stopped") + ")");
            if (g.Tab != null) g.Tab.Waking = false;
            PushTogether();
        }

        void TgLeave(bool pause)
        {
            var g = tgGuest;
            if (g == null) return;
            tgGuest = null;
            TgSay(g.Key, "leave", g.Sid, null, 0, 0);
            if (g.Tab != null && !g.Tab.Closed) { g.Tab.Waking = false; if (pause && g.Tab.View != null) PostToContent(g.Tab, new { t = "media-cmd", a = "pause", v = 0 }); }
            Log.Info("Together: you stopped listening");
            PushTogether();
        }

        /// <summary>Your own music makes way, and the song opens in a tab behind the one you're looking at.</summary>
        async void TgOpen(Following g)
        {
            try
            {
                if (g.Opening) return;
                g.Opening = true; g.St = "opening";
                var np = NowPlaying;
                if (np != null && np.Playing) OnMediaCommand(new Dictionary<string, object> { { "a", "pause" }, { "tab", np.TabId } });
                g.LoadedVid = g.State.Song.Vid; g.LoadedAt = NowMs();
                var tab = await OpenTab(TogetherSong.UrlOf(g.State.Song.Site, g.LoadedVid, g.State.PosAt(NowMs(), g.Offset)), false, true);
                g.Opening = false;
                if (tgGuest != g) { if (!tab.Closed) CloseTab(tab, false); return; } // stopped while it opened
                g.Tab = tab;
                tab.Waking = true; // awake until the sound comes
                TgFollow(g, false);
                PushTogether();
            }
            catch (Exception ex) { g.Opening = false; Log.Error("Together: open the song", ex); if (tgGuest == g) TgLeave(true); }
        }

        /// <summary>Compares our player with the friend's and puts right what differs. fresh: the friend just did something.</summary>
        void TgFollow(Following g, bool fresh)
        {
            if (g.Tab == null || g.Tab.View == null || g.State == null || g.Opening) return;
            var m = g.Tab.Media; var s = g.State; long now = NowMs();
            double want = s.PosAt(now, g.Offset);
            string was = g.St;
            Action<string, double> cmd = (a, v) => PostToContent(g.Tab, new { t = "media-cmd", a = a, v = v });
            if (m == null || m.Vid != s.Song.Vid)
            {
                bool ends = s.Song.Dur > 0 && want >= s.Song.Dur - 6; // the song is over and the player went on by itself: theirs comes in a moment
                if (g.LoadedVid != s.Song.Vid) { g.LoadedVid = s.Song.Vid; g.LoadedAt = now; g.Played = false; g.OtherSince = 0; g.St = "opening"; g.Tab.Waking = true; Resume(g.Tab.View); PostToContent(g.Tab, new { t = "media-load", vid = s.Song.Vid, at = want }); }
                else if (ends) { }
                else if (g.Played && m != null && m.Vid.Length > 0) // you picked another song yourself: then you're on your own
                {
                    if (g.OtherSince == 0) g.OtherSince = now;
                    else if (now - g.OtherSince > 6000) { TgLeave(false); Toast("You chose another song, so you’re not listening together any more", null, null); return; }
                }
                else if (m == null && now - g.LoadedAt > 3000 && now - g.LoadedAt <= 12000) TgPlay(g, want); // it may be waiting for a click
                else if (now - g.LoadedAt > 12000) // it didn't come (an ad, a slow line, not allowed in this country): twice more, then say so
                {
                    if (g.Loads++ < 2) { g.LoadedAt = now; try { g.Tab.View.CoreWebView2.Navigate(TogetherSong.UrlOf(s.Song.Site, s.Song.Vid, want)); } catch (Exception) { } }
                    else if (g.St != "cant") { g.St = "cant"; g.Tab.Waking = false; Log.Info("Together: the song didn't open here"); }
                }
                if (was != g.St) PushTogether();
                return;
            }
            g.OtherSince = 0;
            if (Math.Abs(m.Rate - s.Rate) > 0.01 && m.Playing && !m.Waiting) cmd("rate", s.Rate);
            if (!s.Playing)
            {
                if (m.Playing && (fresh || !g.Played)) cmd("pause", 0);
                g.Played = true; g.St = "on"; g.Tab.Waking = false;
            }
            else if (m.Playing)
            {
                if (!g.Played) { g.Played = true; Log.Info("Together: playing along"); }
                g.St = "on"; if (g.Tab.Audible) g.Tab.Waking = false;
                if (!m.Waiting) { double to = g.Follow.Move(want, TgPos(m), now, true); if (to >= 0) { cmd("seek", to); Log.Trace("Together: " + Math.Round(want - TgPos(m), 2) + " s off, moved"); } }
            }
            else if (!g.Played || fresh && was != "mine") TgPlay(g, want);
            else if (want < s.Song.Dur - 2 || s.Song.Dur <= 0) g.St = "mine"; // you paused it: it's your player
            if (was != g.St) PushTogether();
        }

        /// <summary>A page you haven't touched may not start sound by itself; you pressed the button in Raven, so it's told as your click.</summary>
        async void TgPlay(Following g, double at)
        {
            try
            {
                if (g.Tab.View == null || g.Tab.View.CoreWebView2 == null) return;
                Resume(g.Tab.View);
                await g.Tab.View.CoreWebView2.CallDevToolsProtocolMethodAsync("Runtime.evaluate", Json.Serialize(new { expression = "(()=>{const v=document.querySelector('#movie_player video')||document.querySelector('video');if(v){if(!document.querySelector('.ad-showing,.ad-interrupting'))v.currentTime=" + at.ToString("0.0", System.Globalization.CultureInfo.InvariantCulture) + ";v.play().catch(()=>{})}})()", userGesture = true }));
            }
            catch (Exception ex) { Log.Info("Together: play: " + ex.Message); }
        }

        /// <summary>"Catch up" after your own pause.</summary>
        void TgBack()
        {
            var g = tgGuest;
            if (g == null || g.Tab == null || g.State == null) return;
            g.Played = false; g.Follow.NewSong(); g.Tab.Waking = true;
            if (g.State.Playing) TgPlay(g, g.State.PosAt(NowMs(), g.Offset));
        }

        void TgStop() { if (tgGuest != null) TgLeave(true); else TgStopSharing(); }

        // ───────────── pings ─────────────

        readonly Dictionary<int, Tab> pingFrom = new Dictionary<int, Tab>(); // the drawing page's tab → the page you pointed at

        /// <summary>What you see on the page, to point at a spot: from the chat (key), or from a right click (x, y: 0 to 1).</summary>
        async void StartPing(Tab tab, string key, double x = -1, double y = -1)
        {
            try
            {
                if (tab == null || tab.View == null || tab.View.CoreWebView2 == null) { Toast("Nothing to take a picture of", null, null); return; }
                if (ravenWin != null && ravenWin.Visible) ravenWin.Hide();
                var png = await Capture(tab, "visible", 0, 0, 0, 0, 0, 0);
                if (png == null) { Toast("Couldn't take the screenshot", null, null); return; }
                Func<double, string> n = v => v.ToString("0.####", System.Globalization.CultureInfo.InvariantCulture);
                OpenDraw(png, tab, "ping:" + (key ?? "") + (x >= 0 && y >= 0 ? ":" + n(x) + ":" + n(y) : ""));
                if (active != null && active != tab) pingFrom[active.Id] = tab;
            }
            catch (Exception ex) { Log.Error("Ping", ex); }
        }

        /// <summary>Sent (or thought better of): the drawing page goes, and you're back on the page you pointed at.</summary>
        void ClosePing(Tab drawing)
        {
            Tab back;
            if (!pingFrom.TryGetValue(drawing.Id, out back)) { CloseTab(drawing, false); return; }
            pingFrom.Remove(drawing.Id);
            bool here = active == drawing;
            if (tabs.Count == 1 || back.Closed || !tabs.Contains(back)) { CloseTab(drawing, false); return; }
            if (here) Forget(PingBack(drawing, back)); else CloseTab(drawing, false);
        }
        async Task PingBack(Tab drawing, Tab back) { await ActivateTab(back, true); CloseTab(drawing, false); }
    }
}
