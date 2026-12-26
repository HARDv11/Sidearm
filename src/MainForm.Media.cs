using System;
using System.Collections.Generic;
using System.Linq;

namespace Sidearm
{
    /// <summary>1.0: what one tab plays, as its page script reported it (cleaned: lengths cut, only http(s) covers).</summary>
    internal sealed class MediaInfo
    {
        public int TabId;
        public bool Playing, Waiting, Video, CanNext, CanPrev;
        public string Title = "", Artist = "", Album = "", Art = "", Vid = ""; // Vid: YouTube's id of it, "" elsewhere
        public double Pos, Dur, Rate = 1;
        public int Volume = -1;                    // the page player's own volume, 0-100; -1 when unknown
        public DateTime At = DateTime.UtcNow;      // when Pos was true
        public DateTime Changed = DateTime.UtcNow; // last start or pause

        /// <summary>Reads a page's "media" report; null for "gone" or a report with nothing in it.</summary>
        public static MediaInfo From(Dictionary<string, object> m, int tabId, MediaInfo before, DateTime now)
        {
            if (m == null || Json.Bool(m, "gone")) return null;
            var x = new MediaInfo
            {
                TabId = tabId,
                Playing = Json.Bool(m, "playing"),
                Waiting = Json.Bool(m, "playing") && Json.Bool(m, "wait"), // told to play, but the sound hasn't come yet
                Video = Json.Bool(m, "video"),
                CanNext = Json.Bool(m, "next"),
                CanPrev = Json.Bool(m, "prev"),
                Title = Cut(Json.Str(m, "title"), 200),
                Artist = Cut(Json.Str(m, "artist"), 120),
                Album = Cut(Json.Str(m, "album"), 120),
                Art = SafeArt(Json.Str(m, "art")),
                Vid = TogetherSong.IsVid(Json.Str(m, "vid")) ? Json.Str(m, "vid") : "",
                Pos = Clamp(Json.Num(m, "pos", 0), 0, 1e7),
                Dur = Clamp(Json.Num(m, "dur", 0), 0, 1e7),
                Rate = Clamp(Json.Num(m, "rate", 1), 0.0625, 16),
                Volume = (int)Clamp(Json.Num(m, "vol", -1), -1, 100),
                At = now,
                Changed = now
            };
            if (x.Waiting) x.Rate = 0; // the time stands still, so nothing may count it on
            if (x.Title.Length == 0 && x.Dur <= 0 && !x.Playing) return null;
            if (before != null && before.Playing == x.Playing && before.Title == x.Title) x.Changed = before.Changed;
            return x;
        }

        internal static string OneLine(string s) { return Cut(s, 400); }

        static string Cut(string s, int max)
        {
            s = (s ?? "").Replace('\r', ' ').Replace('\n', ' ').Trim();
            return s.Length > max ? s.Substring(0, max) : s;
        }

        static double Clamp(double v, double lo, double hi)
        {
            if (double.IsNaN(v) || double.IsInfinity(v)) return lo;
            return Math.Max(lo, Math.Min(hi, v));
        }

        internal static string SafeArt(string url)
        {
            url = (url ?? "").Trim();
            Uri u;
            if (url.Length == 0 || url.Length > 600 || !Uri.TryCreate(url, UriKind.Absolute, out u)) return "";
            return u.Scheme == Uri.UriSchemeHttps || u.Scheme == Uri.UriSchemeHttp ? u.AbsoluteUri : "";
        }

        /// <summary>
        /// The one "now playing": the tab that started playing last; with nothing playing, the one paused last, for
        /// half an hour (so the island can still offer Play), then nothing.
        /// </summary>
        public static MediaInfo Pick(IEnumerable<MediaInfo> all, DateTime now)
        {
            var list = all.Where(x => x != null).ToList();
            var playing = list.Where(x => x.Playing).OrderByDescending(x => x.Changed).FirstOrDefault();
            if (playing != null) return playing;
            return list.Where(x => (now - x.Changed).TotalMinutes < 30).OrderByDescending(x => x.Changed).FirstOrDefault();
        }
    }

    internal sealed partial class MainForm
    {
        string lastNowPlaying = "";
        bool mediaLogged;

        void OnMediaMessage(Tab tab, Dictionary<string, object> m)
        {
            tab.Media = MediaInfo.From(m, tab.Id, tab.Media, DateTime.UtcNow);
            if (tab.Media != null && tab.Media.Playing && !mediaLogged)
            {
                mediaLogged = true;
                Log.Info("Now playing: first report this session (" + HostOf(tab.Url) + (tab.Media.Artist.Length > 0 ? ", with media session" : "") + ")");
            }
            TgMedia(tab);
            PushNowPlaying();
            AsmrHeard(tab);
        }

        /// <summary>A tab closed, unloaded or left its page: what it played is gone.</summary>
        void ForgetMedia(Tab tab)
        {
            if (tab == null || tab.Media == null) return;
            tab.Media = null;
            PushNowPlaying();
            AsmrHeard(tab);
        }

        internal MediaInfo NowPlaying
        {
            get { return MediaInfo.Pick(tabs.Where(t => !t.Closed).Select(t => t.Media).Concat(pops.Select(p => p.Tab).Where(t => t != null && !t.Closed).Select(t => t.Media)), DateTime.UtcNow); }
        }

        object NowPlayingMessage()
        {
            var x = NowPlaying;
            if (x == null) return new { type = "nowPlaying", on = false };
            var tab = tabs.FirstOrDefault(t => t.Id == x.TabId);
            return new
            {
                type = "nowPlaying", on = true, tab = x.TabId, playing = x.Playing, wait = x.Waiting, video = x.Video,
                title = x.Title, artist = x.Artist, album = x.Album, art = x.Art,
                pos = Math.Round(x.Pos + (x.Playing ? (DateTime.UtcNow - x.At).TotalSeconds * x.Rate : 0), 1),
                dur = x.Dur, rate = x.Rate, vol = x.Volume, next = x.CanNext, prev = x.CanPrev,
                site = tab != null ? HostOf(tab.Url) : "", muted = tab != null && tab.Muted
            };
        }

        /// <summary>Sends the strip the current one, only when something but the moving position changed.</summary>
        void PushNowPlaying()
        {
            UpdateMini();
            RegisterPauseKey();
            var msg = NowPlayingMessage();
            string json = Json.Serialize(msg);
            if (json == lastNowPlaying) return;
            lastNowPlaying = json;
            PostToUi(msg);
            PushToHome(new { t = "home-now", now = msg }, null);
            PushTogether();
            PushHomeWords(false);
        }

        /// <summary>The strip's (later the island's and the mini-player's) buttons: play/pause, next, previous, seek.</summary>
        void OnMediaCommand(Dictionary<string, object> m)
        {
            string a = Json.Str(m, "a");
            if (a != "toggle" && a != "play" && a != "pause" && a != "next" && a != "prev" && a != "seek" && a != "skip" && a != "volume"
                && a != "like" && a != "shuffle" && a != "repeat" && a != "qplay" && a != "qmove" && a != "lyrshift") return; // from "like" on: YouTube Music only
            var x = NowPlaying;
            int id = (int)Json.Num(m, "tab", x != null ? x.TabId : -1);
            var tab = tabs.FirstOrDefault(t => t.Id == id && !t.Closed) ?? pops.Select(p => p.Tab).FirstOrDefault(t => t != null && t.Id == id && !t.Closed);
            if (tab == null || tab.View == null) return;
            WakeForSound(tab);
            PostToContent(tab, new { t = "media-cmd", a = a, v = Json.Num(m, "v", 0) });
        }

        /// <summary>
        /// A sleeping page told to play from the island or the mini-player: it's woken, gets its memory back, and is kept awake
        /// until the sound comes (its timers are throttled while it's hidden, and a page that slept for minutes has to fetch the
        /// music again). Then the usual rules apply: audible stays awake, quiet sleeps.
        /// </summary>
        async void WakeForSound(Tab tab)
        {
            bool slept = false;
            try { slept = tab.View.CoreWebView2 != null && tab.View.CoreWebView2.IsSuspended; } catch (Exception) { }
            if (!slept) return;
            StopSuspendTimer(tab);
            tab.Waking = true;
            Resume(tab.View);
            SetMemoryLow(tab, false);
            var began = DateTime.UtcNow;
            for (int i = 0; i < 24 && !tab.Audible; i++) { await System.Threading.Tasks.Task.Delay(500); if (tab.Closed || tab.View == null) { tab.Waking = false; return; } }
            tab.Waking = false;
            Log.Info("Woke a sleeping tab for its music: " + (tab.Audible ? "sound after " + Math.Round((DateTime.UtcNow - began).TotalSeconds, 1) + " s" : "no sound in 12 s" + (tab.Muted ? " (muted)" : "")));
            if (tab != active && !KeepAwake(tab) && tab.SuspendTimer == null) { SetMemoryLow(tab, true); ScheduleSuspend(tab); }
        }
    }
}
