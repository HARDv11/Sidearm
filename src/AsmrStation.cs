using System;
using System.Collections.Generic;
using System.Linq;

namespace Sidearm
{
    /// <summary>1.0: one video in the ASMR station's queue, with the place you stopped at.</summary>
    internal sealed class AsmrItem
    {
        public string Id = "", Title = "", Url = "", Pic = "";
        public double Pos, Dur;
        public bool Named;   // the title came from the video itself, not from its address
        public bool AtEnd { get { return Dur > 0 && Dur - Pos < 20; } }
    }

    internal sealed class AsmrGame { public string Exe = "", Name = ""; }

    /// <summary>
    /// 1.0: what the ASMR station knows, kept in data\asmr.json: the queue, the volume, the mix with the game and the angry
    /// games. No window and no web view here, so the tests can run it. MainForm.Asmr.cs plays it.
    /// </summary>
    internal sealed class AsmrStation
    {
        public const int Most = 200;
        public readonly List<AsmrItem> List = new List<AsmrItem>();
        public readonly List<AsmrGame> Games = new List<AsmrGame>();
        public string Now = "", Way = "back";
        public int Volume = 60, Depth = 40;
        int seq;

        public AsmrItem Find(string id) { return List.FirstOrDefault(x => x.Id == id); }
        public AsmrItem Current { get { return Find(Now); } }
        public bool Angry(string exe) { return Games.Any(g => string.Equals(g.Exe, exe, StringComparison.OrdinalIgnoreCase)); }

        // ───────────── the queue ─────────────

        /// <summary>Two addresses of the same video are one: YouTube's by the video, the rest without what follows #.</summary>
        public static string Key(string url)
        {
            Uri u;
            if (!Uri.TryCreate((url ?? "").Trim(), UriKind.Absolute, out u) || u.Scheme != Uri.UriSchemeHttp && u.Scheme != Uri.UriSchemeHttps) return "";
            string host = u.Host.ToLowerInvariant();
            if (host.StartsWith("www.", StringComparison.Ordinal)) host = host.Substring(4);
            if (host == "youtu.be") return "yt:" + u.AbsolutePath.Trim('/');
            if (host == "youtube.com" || host == "m.youtube.com")
            {
                if (u.AbsolutePath.StartsWith("/shorts/", StringComparison.Ordinal) || u.AbsolutePath.StartsWith("/live/", StringComparison.Ordinal)) return "yt:" + u.AbsolutePath.Split('/')[2];
                foreach (var p in u.Query.TrimStart('?').Split('&')) if (p.StartsWith("v=", StringComparison.Ordinal) && p.Length > 2) return "yt:" + p.Substring(2);
            }
            return host + u.PathAndQuery;
        }

        /// <summary>Adds to the end; a video already there only gets its place and title. Null when it isn't an address or the queue is full.</summary>
        public AsmrItem Add(string url, string title, double pos, double dur)
        {
            string key = Key(url);
            if (key.Length == 0 || url.Length > 2000) return null;
            var x = List.FirstOrDefault(i => Key(i.Url) == key);
            if (x == null)
            {
                if (List.Count >= Most) return null;
                x = new AsmrItem { Id = NewId(), Url = url.Trim() };
                List.Add(x);
            }
            title = One(title, 200);
            if (title.Length > 0) { x.Title = title; x.Named = true; } else if (x.Title.Length == 0) x.Title = One(new Uri(x.Url).Host.Replace("www.", ""), 200);
            if (dur > 0) x.Dur = Num(dur);
            if (pos > 0) x.Pos = Num(pos);
            return x;
        }

        string NewId() { string id; do id = "q" + (++seq); while (Find(id) != null); return id; }

        public AsmrItem Remove(string id, out int at)
        {
            var x = Find(id); at = x == null ? -1 : List.IndexOf(x);
            if (x != null) { List.Remove(x); if (Now == id) Now = ""; }
            return x;
        }

        public void Insert(AsmrItem x, int at) { if (x != null && Find(x.Id) == null) List.Insert(Math.Max(0, Math.Min(List.Count, at)), x); }

        public bool Move(string id, int to)
        {
            var x = Find(id);
            if (x == null || to < 0 || to >= List.Count || List.IndexOf(x) == to) return false;
            List.Remove(x); List.Insert(to, x); return true;
        }

        /// <summary>Mixes only what comes after the one playing.</summary>
        public void Shuffle(Random r)
        {
            int from = Current == null ? 0 : List.IndexOf(Current) + 1;
            for (int i = List.Count - 1; i > from; i--) { int k = from + r.Next(i - from + 1); var t = List[i]; List[i] = List[k]; List[k] = t; }
        }

        /// <summary>The one after (or before) the current; null at the end.</summary>
        public AsmrItem Step(int d)
        {
            int i = Current == null ? -1 : List.IndexOf(Current);
            return i < 0 ? List.FirstOrDefault() : i + d >= 0 && i + d < List.Count ? List[i + d] : null;
        }

        // ───────────── the file ─────────────

        static double Num(double v) { return double.IsNaN(v) || double.IsInfinity(v) ? 0 : Math.Round(Math.Max(0, Math.Min(1e6, v)), 1); }
        static string One(string s, int max) { s = (s ?? "").Replace('\r', ' ').Replace('\n', ' ').Trim(); return s.Length > max ? s.Substring(0, max) : s; }

        public static AsmrStation Read(string json)
        {
            var a = new AsmrStation();
            var d = Json.ParseAny(json ?? "") as Dictionary<string, object>;
            if (d == null) return a;
            foreach (var o in Items(d, "list"))
            {
                string url = Json.Str(o, "url"), id = Json.Str(o, "id") ?? "";
                if (a.List.Count >= Most || Key(url).Length == 0 || a.List.Any(i => Key(i.Url) == Key(url))) continue;
                if (id.Length == 0 || id.Length > 12 || a.Find(id) != null) id = a.NewId();
                a.List.Add(new AsmrItem { Id = id, Url = url, Title = One(Json.Str(o, "title"), 200), Named = Json.Bool(o, "named"), Pic = MediaInfo.SafeArt(Json.Str(o, "pic")), Pos = Num(Json.Num(o, "pos", 0)), Dur = Num(Json.Num(o, "dur", 0)) });
            }
            foreach (var o in Items(d, "games")) a.SetGame(Json.Str(o, "exe"), Json.Str(o, "name"), true);
            a.Now = Json.Str(d, "now") ?? ""; if (a.Current == null) a.Now = "";
            a.Volume = (int)Math.Max(0, Math.Min(100, Json.Num(d, "vol", 60)));
            a.SetMix(Json.Str(d, "way"), Json.Num(d, "depth", 40));
            return a;
        }

        static IEnumerable<Dictionary<string, object>> Items(Dictionary<string, object> d, string name)
        {
            object o; d.TryGetValue(name, out o);
            var arr = o as object[];
            return arr == null ? Enumerable.Empty<Dictionary<string, object>>() : arr.OfType<Dictionary<string, object>>();
        }

        public string Write()
        {
            return Json.Pretty(Json.Serialize(new
            {
                now = Now, vol = Volume, way = Way, depth = Depth,
                list = List.Select(x => new { id = x.Id, title = x.Title, named = x.Named, url = x.Url, pic = x.Pic, pos = x.Pos, dur = x.Dur }).ToList(),
                games = Games.Select(g => new { exe = g.Exe, name = g.Name }).ToList()
            }));
        }

        public void SetMix(string way, double depth)
        {
            if (way == "back" || way == "front" || way == "off") Way = way;
            Depth = (int)Math.Max(0, Math.Min(90, double.IsNaN(depth) ? 40 : depth));
        }

        public bool SetGame(string exe, string name, bool on)
        {
            exe = One(exe, 80);
            if (exe.Length == 0) return false;
            Games.RemoveAll(g => string.Equals(g.Exe, exe, StringComparison.OrdinalIgnoreCase));
            if (on && Games.Count < 50) Games.Add(new AsmrGame { Exe = exe, Name = One(name, 60).Length > 0 ? One(name, 60) : exe });
            return true;
        }
    }

    /// <summary>
    /// 1.0: how far ASMR steps aside for the game (or comes forward). Fed with the game's peak ten times a second. "Loud" is
    /// measured against the game's own loudest of the last few minutes, so a game turned down to 20 % works the same.
    /// ASMR gives way quickly and comes back slowly: a pause between two shots isn't the end of the fight.
    /// </summary>
    internal sealed class AsmrMix
    {
        double avg, top = 0.12, k = 1;
        public double Loud { get; private set; }   // 0 quiet … 1 a fight
        public double Level { get { return Math.Min(1, avg / top); } }

        public double Step(double peak, double dt, string way, int depth)
        {
            peak = double.IsNaN(peak) ? 0 : Math.Max(0, Math.Min(1, peak)); dt = Math.Max(0, Math.Min(1, dt));
            avg += (peak - avg) * Math.Min(1, dt * (peak > avg ? 9 : 2.5));
            top = Math.Max(0.12, Math.Max(avg, top * Math.Exp(-dt / 180))); // forgets in about three minutes; the floor keeps a silent menu quiet
            double x = Math.Max(0, Math.Min(1, (avg / top - 0.42) / 0.33));
            Loud = x * x * (3 - 2 * x);
            double want = way == "back" ? 1 - depth / 100.0 * Loud : way == "front" ? 1 + depth / 100.0 * Loud : 1;
            bool rise = way == "front" ? want > k : want < k;
            k += (want - k) * Math.Min(1, dt * (rise ? 7 : 0.8));
            if (Math.Abs(want - k) < 0.005) k = want;
            return k;
        }
    }
}
