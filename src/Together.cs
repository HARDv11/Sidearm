using System;
using System.Collections.Generic;

namespace Sidearm
{
    /// <summary>
    /// 1.0: listening together, the part without windows: what a shared song is, what the two Sidearms say to each other
    /// (op join, state, leave, over; see ui\raven-core.js, cleanTalk) and the sums that put both players at the same moment.
    /// A song is only a YouTube id, so a friend can never open any other address here.
    /// </summary>
    internal sealed class TogetherSong
    {
        public string Vid = "", Site = "ytm", Title = "", Artist = "", Sid = "";
        public double Dur;
        public string Url { get { return UrlOf(Site, Vid, 0); } }

        public static bool IsVid(string s) { return s != null && System.Text.RegularExpressions.Regex.IsMatch(s, @"\A[A-Za-z0-9_-]{11}\z"); }
        public static bool IsSid(string s) { return s != null && System.Text.RegularExpressions.Regex.IsMatch(s, @"\A[A-Za-z0-9_-]{16,64}\z"); }

        public static string UrlOf(string site, string vid, double at)
        {
            return (site == "yt" ? "https://www.youtube.com/watch?v=" : "https://music.youtube.com/watch?v=") + vid + (at >= 1 ? "&t=" + (int)at + (site == "yt" ? "s" : "") : "");
        }

        /// <summary>Which of the two sites a page is on; null when its songs can't be shared.</summary>
        public static string SiteOf(string host) { return host == "music.youtube.com" ? "ytm" : host == "www.youtube.com" || host == "youtube.com" ? "yt" : null; }

        /// <summary>A song from a letter or from the history; null when it isn't one.</summary>
        public static TogetherSong From(Dictionary<string, object> d)
        {
            if (d == null || !IsVid(Json.Str(d, "vid"))) return null;
            string sid = Json.Str(d, "sid");
            return new TogetherSong { Vid = Json.Str(d, "vid"), Site = Json.Str(d, "site") == "yt" ? "yt" : "ytm", Title = Cut(Json.Str(d, "title"), 200), Artist = Cut(Json.Str(d, "artist"), 120), Sid = IsSid(sid) ? sid : "", Dur = Clamp(Json.Num(d, "dur", 0), 0, 86400) };
        }

        public Dictionary<string, object> Pack()
        {
            return new Dictionary<string, object> { { "vid", Vid }, { "site", Site }, { "title", Title }, { "artist", Artist }, { "sid", Sid }, { "dur", Dur } };
        }

        static string Cut(string s, int n) { s = s ?? ""; return s.Length > n ? s.Substring(0, n) : s; }
        internal static double Clamp(double v, double lo, double hi) { return double.IsNaN(v) || double.IsInfinity(v) ? lo : Math.Max(lo, Math.Min(hi, v)); }
    }

    /// <summary>What the friend who shares plays, as of one moment on their clock.</summary>
    internal sealed class TogetherState
    {
        public TogetherSong Song;
        public double Pos, Rate = 1;   // where the song was at At
        public bool Playing;
        public long At, N;             // At: the sharer's clock, ms

        public static TogetherState From(Dictionary<string, object> d)
        {
            var s = TogetherSong.From(d);
            if (s == null) return null;
            return new TogetherState { Song = s, Pos = TogetherSong.Clamp(Json.Num(d, "pos", 0), 0, 86400), Rate = TogetherSong.Clamp(Json.Num(d, "rate", 1), 0.25, 4), Playing = Json.Bool(d, "playing"), At = (long)TogetherSong.Clamp(Json.Num(d, "t2", 0), 0, 1e14), N = (long)TogetherSong.Clamp(Json.Num(d, "n", 0), 0, 1e9) };
        }

        /// <summary>Where the song should be now. offset: how far the sharer's clock is ahead of ours, ms.</summary>
        public double PosAt(long now, double offset)
        {
            double p = Pos + (Playing ? Math.Max(0, now + offset - At) / 1000.0 * Rate : 0);
            return Song.Dur > 0 ? Math.Min(p, Song.Dur) : p;
        }

        /// <summary>The song ended a while ago and no other came: their Sidearm is off, or the line is.</summary>
        public bool Gone(long now, double offset) { return Playing && Song.Dur > 0 && (now + offset - At) / 1000.0 * Rate > Song.Dur - Pos + 60; }

        /// <summary>
        /// Two PC clocks are often seconds apart. The question carries our time (t0), the answer the sharer's when it came (t1)
        /// and when they answered (t2); it's here at t3. The road there and back is about equal, so half of it falls out.
        /// </summary>
        public static double Offset(long t0, long t1, long t2, long t3) { return ((t1 - t0) + (t2 - t3)) / 2.0; }

        /// <summary>Is it news for the friends? The song, play or pause, the speed, or a jump of more than 1.2 s.</summary>
        public static bool News(TogetherState was, TogetherState now)
        {
            if (was == null || now == null) return was != now;
            return was.Song.Vid != now.Song.Vid || was.Playing != now.Playing || Math.Abs(was.Rate - now.Rate) > 0.01 || Math.Abs(was.PosAt(now.At, 0) - now.Pos) > 1.2;
        }
    }

    /// <summary>
    /// How our player follows: when to move it, and by how much. A move takes the player a moment (it fetches the sound), so
    /// what was left after the last one is added to the next; and it isn't moved again until it has settled.
    /// </summary>
    internal sealed class TogetherFollow
    {
        double lead; long movedAt; int moves;
        public const double Close = 0.7;

        /// <summary>Where to move the player, or -1 to leave it. want: where it should be, is: where it is.</summary>
        public double Move(double want, double at, long now, bool playing)
        {
            double off = want - at;
            if (now - movedAt < 5000) return -1;
            // three moves that didn't bring it close: a slow PC or line. Only a real gap is worth another jump
            if (Math.Abs(off) < (moves >= 3 ? 3 : Close)) { if (Math.Abs(off) < Close) moves = 0; return -1; }
            if (playing && movedAt > 0 && now - movedAt < 20000 && Math.Abs(off) < 3) lead = TogetherSong.Clamp(lead + off, 0, 2.5);
            movedAt = now; moves++;
            return Math.Max(0, want + (playing ? lead : 0));
        }

        public void NewSong() { movedAt = 0; moves = 0; }
    }
}
