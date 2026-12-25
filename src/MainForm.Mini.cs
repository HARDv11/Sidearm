using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace Sidearm
{
    /// <summary>
    /// 1.0: the mini-player's shell half, and what YouTube Music's page script (ui/ytm.js) tells and hears. The song comes
    /// from the same now-playing model as the island's, so any site's music shows; lyrics, like and repeat are YouTube Music's.
    /// </summary>
    internal sealed partial class MainForm
    {
        MiniPlayer mini;
        // subtitles, the pulse and the arc beside the main look: windows of their own that let every click through
        readonly Dictionary<string, MiniPlayer> miniExtras = new Dictionary<string, MiniPlayer>();
        AudioMeter miniMeter;
        IEnumerable<MiniPlayer> Minis() { return (mini == null ? new MiniPlayer[0] : new[] { mini }).Concat(miniExtras.Values).ToList(); }
        bool MiniExtra(string look) { return S.miniLook != look && (look == "subs" ? S.miniSubs : look == "pulse" ? S.miniPulse : look == "hud" && S.miniArc); }
        bool miniOn, miniGhost;
        string miniArt = "";
        // what YouTube Music last said about its song, by tab
        sealed class YtmInfo { public string Id = "", LyricsId = ""; public List<MiniSong> Queue = new List<MiniSong>(); public bool Like; public string Repeat = "NONE", Next = ""; public double Offset; public string TransFor = ""; public List<string> Trans; public List<KeyValuePair<double, string>> Lines = new List<KeyValuePair<double, string>>(); }
        readonly Dictionary<int, YtmInfo> ytm = new Dictionary<int, YtmInfo>();
        bool ytmLogged;

        static bool IsYtm(Tab t) { return t != null && HostOf(t.Url) == "music.youtube.com"; }
        IEnumerable<Tab> EveryTab { get { return tabs.Concat(PoppedTabs).Where(t => !t.Closed); } }
        bool MiniWantsLevels { get { return miniOn && (S.miniLook == "pulse" || S.miniLook == "island" || S.miniLook == "strip" || S.miniLook == "cas" || S.miniPulse); } }

        bool miniByHolster;
        /// <summary>The ghost key also belongs to a mini-player that can be clicked: ghosted, it has no other way back.</summary>
        bool MiniCanGhost { get { return mini != null && mini.Visible && S.miniLook != "hud" && S.miniLook != "pulse"; } }
        /// <summary>Subtitles that were told to leave every click to the game: a ghost from the start, and the ghost key brings their buttons.</summary>
        bool GhostSubs { get { return S.miniLook == "subs" && S.subsHit == "game"; } }

        /// <summary>"Comes up by itself": on the holster with music playing, and away again on the draw.</summary>
        void MiniFollowsHolster(bool holstered)
        {
            var x = NowPlaying;
            if (holstered) { if (S.miniAuto && !miniOn && x != null && x.Playing) { SetMini(true); miniByHolster = true; } }
            else if (miniByHolster) { miniByHolster = false; SetMini(false); }
        }

        /// <summary>The shell look as it's set (ui/ytm-shell.js).</summary>
        object ShellCfg() { return new { form = S.shForm, back = S.shBack, shape = S.shShape, side = S.shSide, center = S.shCenter, ink = S.shInk, paper = S.shPaper, disc = S.shDisc, vinyl = S.shVinyl, seek = S.shSeek, hide = S.shHide, size = S.shSize, keys = S.shKeys }; }

        object YtmConfig() { return new { t = "ytm", look = S.ytmLook, shell = ShellCfg(), sleep = musicSleepMin, motion = MotionLevel, mini = miniOn, levels = MiniWantsLevels, queue = miniOn && (S.miniLook == "island" || S.miniLook == "strip" || S.miniLook == "ear" || S.miniLook == "cas" || S.miniLook == "subs" || S.miniLook == "compact" || S.miniLook == "tab") }; }

        /// <summary>Every open YouTube Music tab: the look, and whether the mini-player needs its lyrics and loudness.</summary>
        void PushYtm() { foreach (var t in EveryTab.Where(IsYtm).ToList()) if (t.View != null) PostToContent(t, YtmConfig()); }

        /// <summary>Messages from ui/ytm.js (signed with the page key, and only taken from music.youtube.com).</summary>
        void OnYtmMessage(Tab tab, string t, Dictionary<string, object> m)
        {
            if (!IsYtm(tab)) return;
            YtmInfo x;
            if (!ytm.TryGetValue(tab.Id, out x)) ytm[tab.Id] = x = new YtmInfo();
            switch (t)
            {
                case "ytm-hello":
                    if (!ytmLogged) { ytmLogged = true; Log.Info("YouTube Music: look " + S.ytmLook); }
                    PostToContent(tab, YtmConfig());
                    break;
                case "ytm-look":
                    string v = Json.Str(m, "v");
                    if (!S.Set("ytmLook", v)) return;
                    SaveSettingsSoon();
                    ApplySetting("ytmLook");
                    PushSettingsSnapshot();
                    if (v == "off") Toast("Plain YouTube Music. The looks are in Settings \u2192 Music", "Settings", "settings");
                    break;
                case "ytm-shell": // picked on the page: which form, and the order of its buttons
                    string sk = Json.Str(m, "k") == "form" ? "shForm" : Json.Str(m, "k") == "keys" ? "shKeys" : null;
                    if (sk == null || !S.Set(sk, Trim(Json.Str(m, "v") ?? "", 120))) return;
                    SaveSettingsSoon(); ApplySetting(sk); PushSettingsSnapshot();
                    break;
                case "ytm-do": // the shell's buttons the page can't do itself
                    string ask = Json.Str(m, "v"), song = Json.Str(m, "id") ?? "";
                    if (ask == "timer") NextSleep(); else if (ask == "link" && song.Length > 0 && song.Length < 40) CopyMusicLink("https://music.youtube.com/watch?v=" + Uri.EscapeDataString(song));
                    break;
                case "ytm-lyrics": x.LyricsId = Json.Str(m, "id") ?? ""; x.Offset = Clamp(Json.Num(m, "off", 0), -10, 10); x.Lines = ReadLines(m); UpdateMini(); break;
                case "ytm-state":
                    x.Id = Json.Str(m, "id") ?? ""; x.Like = Json.Bool(m, "like"); x.Repeat = Json.Str(m, "repeat") ?? "NONE"; x.Next = Trim(Json.Str(m, "next") ?? "", 120);
                    UpdateMini();
                    break;
                case "ytm-queue": x.Queue = ReadQueue(m); if (mini != null && ReferenceEquals(tab, MiniTab())) ShowQueue(x); break;
                case "ytm-level": if (MiniWantsLevels) foreach (var w in Minis()) w.SetLevel(Clamp(Json.Num(m, "v", 0), 0, 100) / 100); break;
                case "ytm-sound": // the cassette deck's keys, and nothing else
                    string snd = Json.Str(m, "v") ?? "";
                    if (snd.StartsWith("deck", StringComparison.Ordinal) && Array.IndexOf(Sounds.Names, snd) >= 0) Sounds.Play(snd);
                    break;
                case "ytm-tr": TranslateLyrics(tab, m); break;
                case "ytm-log": Log.Info("YouTube Music: " + Trim(Json.Str(m, "text") ?? "", 240)); break;
            }
        }

        static double Clamp(double v, double lo, double hi) { return double.IsNaN(v) || double.IsInfinity(v) ? lo : Math.Max(lo, Math.Min(hi, v)); }

        /// <summary>[[ms, "words"], …] from the page, checked: at most 400 lines of 200 characters, in order.</summary>
        internal static List<KeyValuePair<double, string>> ReadLines(Dictionary<string, object> m)
        {
            var list = new List<KeyValuePair<double, string>>();
            object raw; m.TryGetValue("lines", out raw);
            double last = 0;
            foreach (var o in raw is string ? new object[0] : raw as System.Collections.IEnumerable ?? new object[0])
            {
                var p = o as System.Collections.IList; // an array or an ArrayList, depending on how deep the JSON reader is
                if (p == null || p.Count != 2 || list.Count >= 400) continue;
                double at;
                try { at = Convert.ToDouble(p[0], System.Globalization.CultureInfo.InvariantCulture) / 1000; } catch (Exception) { continue; }
                if (double.IsNaN(at) || at < last || at > 1e6) continue;
                last = at;
                string s = (p[1] as string ?? "").Replace('\r', ' ').Replace('\n', ' ').Trim();
                list.Add(new KeyValuePair<double, string>(at, s.Length > 200 ? s.Substring(0, 200) : s));
            }
            return list;
        }

        /// <summary>[["title", "by", "picture", now], …] from the page, checked: at most 100 songs.</summary>
        internal static List<MiniSong> ReadQueue(Dictionary<string, object> m)
        {
            var list = new List<MiniSong>(); object raw; m.TryGetValue("items", out raw);
            foreach (var o in raw is string ? new object[0] : raw as System.Collections.IEnumerable ?? new object[0])
            {
                var p = o as System.Collections.IList; if (p == null || p.Count != 4) continue; if (list.Count >= 100) break;
                Func<int, int, string> cut = (i, n) => { string v = (p[i] as string ?? "").Replace('\r', ' ').Replace('\n', ' ').Trim(); return v.Length > n ? v.Substring(0, n) : v; };
                list.Add(new MiniSong { Title = cut(0, 160), By = cut(1, 120), Art = MediaInfo.SafeArt(p[2] as string), Now = p[3] is bool && (bool)p[3] });
            }
            return list;
        }

        Tab MiniTab() { var x = NowPlaying; return x == null ? null : EveryTab.FirstOrDefault(t => t.Id == x.TabId); }

        // the queue's small covers: fetched when the queue is opened, the last 60 kept
        readonly Dictionary<string, Image> thumbs = new Dictionary<string, Image>(); bool thumbsBusy;
        void ShowQueue(YtmInfo y)
        {
            var w = mini; if (w == null) return;
            w.Model.Queue = y != null ? y.Queue : new List<MiniSong>(); w.Model.QueueAt++;
            foreach (var q in w.Model.Queue) { Image i; if (thumbs.TryGetValue(q.Art, out i)) q.Pic = i; }
            w.Apply();
            if (WantThumbs) LoadThumbs();
        }
        /// <summary>The queue is open, or the strip shows the covers of the songs to come.</summary>
        bool WantThumbs { get { return mini != null && (mini.Model.Ph == 2 || MiniPaint.CmpQueue(mini.Model) || mini.Model.Look == "strip" && (mini.Model.Pill.Form == "row" || mini.Model.Pill.Form == "tape")); } }
        async void LoadThumbs()
        {
            if (thumbsBusy) return; thumbsBusy = true;
            try
            {
                while (WantThumbs)
                {
                    var list = mini.Model.Queue; int now = Math.Max(0, list.FindIndex(q => q.Now));
                    var next = list.Where((q, i) => q.Pic == null && q.Art.Length > 0 && !thumbs.ContainsKey(q.Art) && i >= now - 5 && i < now + 45).OrderBy(q => Math.Abs(list.IndexOf(q) - now)).FirstOrDefault();
                    if (next == null) break;
                    string url = next.Art; Bitmap pic = null;
                    try
                    {
                        string small = System.Text.RegularExpressions.Regex.Replace(url, @"=w\d+-h\d+(-[^?]*)?$", "=w96-h96-l90-rj"); small = System.Text.RegularExpressions.Regex.Replace(small, @"^(https?://i\d?\.ytimg\.com)/vi_webp/([^/]+)/([^/.?]+)\.webp.*$", "$1/vi/$2/$3.jpg");
                        pic = await Task.Run(() => { using (var full = FetchCover(small)) { if (full == null) return null; int side = Math.Min(full.Width, full.Height); var b = new Bitmap(80, 80); using (var g = Graphics.FromImage(b)) { g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic; g.DrawImage(full, new Rectangle(0, 0, 80, 80), (full.Width - side) / 2, (full.Height - side) / 2, side, side, GraphicsUnit.Pixel); } return b; } });
                    }
                    catch (Exception) { }
                    if (thumbs.Count >= 60) DropThumbs(true);
                    thumbs[url] = pic; // null: tried, and there's none
                    if (mini == null) return;
                    foreach (var q in mini.Model.Queue) if (q.Art == url) q.Pic = pic;
                    mini.Model.QueueAt++; mini.Nudge();
                }
            }
            finally { thumbsBusy = false; }
        }
        /// <summary>Lets the small covers go; with used, only those no song in the queue shows.</summary>
        void DropThumbs(bool keepUsed)
        {
            var used = new HashSet<Image>(); if (keepUsed && mini != null) foreach (var q in mini.Model.Queue) if (q.Pic != null) used.Add(q.Pic);
            foreach (var k in thumbs.Keys.ToList()) { var i = thumbs[k]; if (i != null && used.Contains(i)) continue; thumbs.Remove(k); if (i != null) { foreach (var y in ytm.Values) foreach (var q in y.Queue) if (q.Pic == i) q.Pic = null; i.Dispose(); } }
        }

        // ───────────── the sleep timer and the ten-seconds key ─────────────

        System.Windows.Forms.Timer musicSleep; int musicSleepMin;
        void NextSleep()
        {
            musicSleepMin = musicSleepMin == 0 ? 15 : musicSleepMin == 15 ? 30 : musicSleepMin == 30 ? 60 : 0;
            if (musicSleep == null) { musicSleep = new System.Windows.Forms.Timer(); musicSleep.Tick += (s, e) => { musicSleep.Stop(); musicSleepMin = 0; PushYtm(); Log.Info("Sleep timer: paused"); var x = NowPlaying; if (x != null && x.Playing) OnMediaCommand(new Dictionary<string, object> { { "a", "pause" } }); UpdateMini(); }; }
            musicSleep.Stop(); if (musicSleepMin > 0) { musicSleep.Interval = musicSleepMin * 60000; musicSleep.Start(); }
            UpdateMini(); PushYtm();
        }

        const int Back10HotkeyId = 0x5A20;
        bool back10Ok; string back10Held = "";
        /// <summary>Only taken while something is there to wind, so a game keeps the key otherwise.</summary>
        void RegisterBack10()
        {
            if (!IsHandleCreated) return;
            string want = S.back10Hotkey.Length > 0 && NowPlaying != null ? S.back10Hotkey : "";
            if (want == back10Held && (want.Length == 0 || back10Ok)) return;
            Native.UnregisterHotKey(Handle, Back10HotkeyId); bool other = want != back10Held; back10Held = want; back10Ok = false; if (want.Length == 0) return;
            uint mods, vk; if (Native.ParseHotkey(want, out mods, out vk)) back10Ok = Native.RegisterHotKey(Handle, Back10HotkeyId, mods, vk); // no MOD_NOREPEAT: held, it goes on winding
            if (other) Log.Info(back10Ok ? "Ten seconds back: key registered" : "Ten seconds back: " + want + " is taken by another app");
        }
        void SkipBack()
        {
            if (NowPlaying == null) return;
            OnMediaCommand(new Dictionary<string, object> { { "a", "skip" }, { "v", -10 } });
            foreach (var w in Minis()) w.Skipped(-10);
        }

        int lyricBatches; DateTime lyricBatchDay = DateTime.MinValue;
        async void TranslateLyrics(Tab tab, Dictionary<string, object> m)
        {
            try
            {
                if (lyricBatchDay != DateTime.UtcNow.Date) { lyricBatchDay = DateTime.UtcNow.Date; lyricBatches = 0; }
                if (++lyricBatches > 600) return; // never endlessly
                int id = (int)Json.Num(m, "id", 0);
                object raw; m.TryGetValue("texts", out raw);
                var texts = new List<string>();
                foreach (var o in raw is string ? new object[0] : raw as System.Collections.IEnumerable ?? new object[0]) { if (texts.Count >= 50) break; texts.Add(Trim(o as string ?? "", 300)); }
                if (texts.Count == 0) return;
                var done = await Lookup.TranslateBatch(texts, S.translateTo);
                PostToContent(tab, new { t = "ytm-tr", id = id, texts = done });
            }
            catch (Exception ex) { Log.Error("Lyrics translation", ex); }
        }

        /// <summary>The subtitles' own translation, once a song and only when it's asked for; a line that needs none stays empty.</summary>
        async void TranslateSubs(YtmInfo y)
        {
            if (!S.subsTr || S.subsForm == "word" || !(S.miniLook == "subs" || S.miniSubs) || y.Lines.Count == 0 || y.TransFor == y.LyricsId) return;
            try
            {
                string id = y.LyricsId; y.TransFor = id; y.Trans = null; var lines = y.Lines.Select(l => l.Value).ToList(); var all = new List<string>();
                if (lyricBatchDay != DateTime.UtcNow.Date) { lyricBatchDay = DateTime.UtcNow.Date; lyricBatches = 0; }
                for (int i = 0; i < lines.Count; i += 50)
                {
                    if (++lyricBatches > 600) return;
                    var some = lines.Skip(i).Take(50).ToList(); var done = await Lookup.TranslateBatch(some.Select(t => t.Length > 0 ? t : "\u266A").ToList(), S.translateTo);
                    if (y.LyricsId != id) return;
                    if (done == null || done.Count != some.Count) { Log.Info("Subtitles: no translation came"); return; }
                    all.AddRange(done.Select((t, k) => some[k].Length == 0 || string.Equals((t ?? "").Trim(), some[k], StringComparison.OrdinalIgnoreCase) ? "" : t.Trim()));
                }
                y.Trans = all; UpdateMini();
            }
            catch (Exception ex) { Log.Error("Subtitles' translation", ex); }
        }

        // ───────────── the window ─────────────

        void ToggleMini() { SetMini(!miniOn); }

        void SetMini(bool on)
        {
            if (on == miniOn) return;
            miniOn = on; miniByHolster = false;
            if (on)
            {
                if (NowPlaying == null) Toast("The mini-player comes up as soon as something plays", null, null);
                Log.Info("Mini-player on: " + S.miniLook);
            }
            else
            {
                miniGhost = false;
                if (mini != null)
                {
                    Log.Info("Mini-player off: " + mini.Cost);
                    var w = mini; mini = null;
                    miniArt = "";
                    var img = w.Model.Cover;
                    w.Dispose();
                    foreach (var k in miniExtras.Values) k.Dispose();
                    miniExtras.Clear(); DropThumbs(false);
                    if (miniMeter != null) { miniMeter.Dispose(); miniMeter = null; }
                    if (img != null) img.Dispose();
                }
                if (!Visible) RegisterGhostHotkey(AnyFloatShown());
            }
            if (trayMini != null) trayMini.Checked = on;
            PushYtm();
            UpdateMini();
            PostToUi(new { type = "mini", on = on });
        }
        ToolStripMenuItem trayMini;

        /// <summary>Brings the window up to date with the song; hides it while nothing plays.</summary>
        void UpdateMini()
        {
            if (quitting) return;
            RegisterBack10();
            if (!miniOn || quitting) return;
            try
            {
                var x = NowPlaying;
                if (x == null) { if (mini != null && mini.Visible) { foreach (var w in Minis()) w.Hide(); if (!Visible) RegisterGhostHotkey(AnyFloatShown()); } return; }
                if (miniMeter == null) miniMeter = new AudioMeter(WebViewPids);
                bool born = false;
                if (mini == null)
                {
                    mini = NewMini(Screen.FromControl(this).Bounds);
                    mini.Command += OnMiniCommand;
                    mini.PlacesChanged += () => { S.miniPlaces = mini.Places; foreach (var w in miniExtras.Values) { w.Area = mini.Area; w.Apply(); } SaveSettingsSoon(); };
                    mini.PillChanged += what =>
                    {
                        var p = mini.Model.Pill;
                        string look = mini.Model.Look; if (what == "size") S.Set((look == "island" ? "pill" : look == "compact" ? "cmp" : look == "tab" ? "mark" : look) + "Size", p.Size); else if (what == "tile") { S.Set("cmpW", Math.Round(p.W, 1)); S.Set("cmpH", Math.Round(p.H, 1)); } else if (what == "wide") S.Set("stripWide", p.Wide); else S.SetRows(look, string.Join(",", p.Main), string.Join(",", p.More));
                        SaveSettingsSoon(); PushSettingsSnapshot();
                    };
                    mini.SetLook(S.miniLook, false); born = true;
                }
                foreach (var look in new[] { "subs", "pulse", "hud" })
                {
                    MiniPlayer w; bool has = miniExtras.TryGetValue(look, out w), want = MiniExtra(look);
                    if (has && !want) { miniExtras.Remove(look); w.Dispose(); }
                    else if (want && !has)
                    {
                        miniExtras[look] = w = NewMini(mini.Area);
                        w.Model.Cover = mini.Model.Cover; w.Model.C1 = mini.Model.C1; w.Model.C2 = mini.Model.C2; w.Model.C3 = mini.Model.C3;
                        w.Model.Aside = true; w.SetLook(look, false);
                    }
                }
                var tab = EveryTab.FirstOrDefault(t => t.Id == x.TabId);
                bool music = IsYtm(tab);
                YtmInfo y = null;
                if (music) ytm.TryGetValue(tab.Id, out y);
                // the words of the song before mustn't show under this one: both ids have to agree
                bool same = y != null && y.LyricsId.Length > 0 && (y.Id.Length == 0 || y.Id == y.LyricsId);
                if (x.Art != miniArt) { miniArt = x.Art; LoadMiniCover(x.Art); }
                if (same) TranslateSubs(y);
                foreach (var w in Minis())
                {
                    w.Motion = MotionLevel; w.Model.Hint = S.ghostHotkey;
                    w.Model.Lines = same ? y.Lines : new List<KeyValuePair<double, string>>();
                    w.Model.Offset = same ? y.Offset : 0; w.Model.Trans = same && S.subsTr && y.Trans != null && y.TransFor == y.LyricsId && y.Trans.Count == y.Lines.Count ? y.Trans : null;
                    w.Model.Like = y != null && y.Like; w.Model.Repeat = y != null ? y.Repeat : "NONE"; w.Model.Next = y != null ? y.Next : "";
                    w.Model.Sleep = musicSleepMin;
                    if (w == mini) { var q = y != null ? y.Queue : null; if (q != w.Model.Queue && !(q == null && w.Model.Queue.Count == 0)) ShowQueue(y); }
                    w.SetSong(x, music);
                    if (!w.Visible) { w.Show(); if (w == mini && !Visible) RegisterGhostHotkey(AnyFloatShown()); }
                }
                if (born && GhostSubs) SetMiniGhost(true, false);
            }
            catch (Exception ex) { Log.Error("Mini-player", ex); }
        }

        void SetRecord(MiniPlayer w) { w.SetRecord(S.miniForm, S.miniWax, S.miniShow == "always", S.miniSide, S.miniDisc, S.miniEdge); }

        MiniPlayer NewMini(Rectangle area)
        {
            var w = new MiniPlayer { Places = S.miniPlaces ?? "", Area = area, Meter = () => miniMeter != null ? miniMeter.Level() : -1, Under = () => IsHandleCreated && Visible ? Handle : IntPtr.Zero };
            SetRecord(w); w.Styles = S.Style;
            w.SetPin(S.miniPin);
            return w;
        }

        /// <summary>One picture, at most 6 MB, made small.</summary>
        static Bitmap FetchCover(string url)
        {
            using (var res = OpenFollowing(url, null, null))
            {
                if ((int)res.StatusCode >= 400 || res.ContentLength > 6 * 1024 * 1024) return null;
                using (var src = res.GetResponseStream())
                using (var ms = new MemoryStream())
                {
                    var buf = new byte[32768]; int r;
                    while ((r = src.Read(buf, 0, buf.Length)) > 0) { ms.Write(buf, 0, r); if (ms.Length > 6 * 1024 * 1024) return null; }
                    ms.Position = 0;
                    using (var full = Image.FromStream(ms))
                    {
                        double k = Math.Min(1.0, 420.0 / Math.Min(full.Width, full.Height)); // kept small in memory
                        return new Bitmap(full, Math.Max(1, (int)(full.Width * k)), Math.Max(1, (int)(full.Height * k)));
                    }
                }
            }
        }

        async void LoadMiniCover(string url)
        {
            Bitmap pic = null; Color[] cols = null;
            try
            {
                if (IsWebUrl(url))
                {
                    // Google's picture servers scale and pick the format: a small JPEG, which GDI+ can read
                    string small = System.Text.RegularExpressions.Regex.Replace(url, @"=w\d+-h\d+(-[^?]*)?$", "=w420-h420-l90-rj");
                    // YouTube's covers may be WebP, which GDI+ can't read: the same picture is there as a JPEG
                    small = System.Text.RegularExpressions.Regex.Replace(small, @"^(https?://i\d?\.ytimg\.com)/vi_webp/([^/]+)/([^/.?]+)\.webp.*$", "$1/vi/$2/$3.jpg");
                    // some of them come as WebP under a .jpg name all the same: then the plain, always-JPEG size of that video
                    var vid = System.Text.RegularExpressions.Regex.Match(small, @"^https?://i\d?\.ytimg\.com/vi/([\w-]+)/");
                    pic = await Task.Run(() =>
                    {
                        try { return FetchCover(small); }
                        catch (Exception) { if (!vid.Success) throw; return FetchCover("https://i.ytimg.com/vi/" + vid.Groups[1].Value + "/mqdefault.jpg"); }
                    });
                    if (pic != null) cols = MiniPaint.Palette(pic);
                }
            }
            catch (Exception ex) { Log.Info("Mini-player: no cover from " + HostOf(url) + (url.IndexOf("webp", StringComparison.OrdinalIgnoreCase) >= 0 ? " (WebP)" : "") + ": " + ex.Message); }
            if (mini == null || miniArt != url) { if (pic != null) pic.Dispose(); return; }
            var old = mini.Model.Cover;
            if (cols == null) cols = new[] { AccentColor, Color.FromArgb(0x3A, 0x3F, 0x55), Color.FromArgb(0xE8, 0xD9, 0xA8) };
            foreach (var w in Minis()) { w.Model.Cover = pic; w.Model.C1 = cols[0]; w.Model.C2 = cols[1]; w.Model.C3 = cols[2]; }
            foreach (var w in Minis()) w.Apply();
            if (old != null) old.Dispose();
        }

        void CopyMusicLink(string link) { try { Clipboard.SetText(link); Toast("Link copied", null, null); } catch (Exception) { } }

        void OnMiniCommand(string op, double v)
        {
            var x = NowPlaying;
            switch (op)
            {
                case "close": BeginInvoke(new Action(() => SetMini(false))); break;
                case "ghost": SetMiniGhost(!miniGhost, true); break;
                case "pin":
                    if (S.Set("miniPin", !S.miniPin)) { SaveSettingsSoon(); ApplySetting("miniPin"); PushSettingsSnapshot(); }
                    break;
                case "disc": if (S.Set("miniDisc", (int)v)) { SaveSettingsSoon(); PushSettingsSnapshot(); } break;
                case "timer": NextSleep(); break;
                case "qmove": var qy = QueueOfNow(); if (qy != null && mini != null) qy.Queue = mini.Model.Queue; goto default; // sorted already; the page answers with its own
                case "queue": ShowQueue(QueueOfNow()); break;
                case "link":
                    var lt = MiniTab(); YtmInfo ly = null; if (lt == null) return; if (IsYtm(lt)) ytm.TryGetValue(lt.Id, out ly);
                    string link = ly != null && ly.Id.Length > 0 ? "https://music.youtube.com/watch?v=" + Uri.EscapeDataString(ly.Id) : ForClipboard(lt.Url);
                    CopyMusicLink(link);
                    break;
                case "menu": BeginInvoke(new Action(ShowMiniMenu)); break;
                case "back": if (x != null) BackToMusic(x.TabId); break;
                case "volume":
                    if (x == null || x.Volume < 0) return;
                    x.Volume = Math.Max(0, Math.Min(100, x.Volume + (int)v)); // quick turns add up before the page answers
                    OnMediaCommand(new Dictionary<string, object> { { "a", "volume" }, { "v", x.Volume } });
                    foreach (var w in Minis()) if (w == mini || w.Model.Look == "hud") w.ShowVolume(x.Volume);
                    break;
                default: OnMediaCommand(new Dictionary<string, object> { { "a", op }, { "v", v } }); break;
            }
        }

        YtmInfo QueueOfNow() { var t = MiniTab(); YtmInfo y = null; if (IsYtm(t)) ytm.TryGetValue(t.Id, out y); return y; }

        void BackToMusic(int tabId)
        {
            var pop = pops.FirstOrDefault(p => !p.IsDisposed && p.Tab != null && p.Tab.Id == tabId);
            if (pop != null) { pop.ShowQuietly(); pop.Activate(); return; }
            var tab = tabs.FirstOrDefault(t => t.Id == tabId);
            if (!Visible) Draw();
            if (tab != null) Forget(ActivateTab(tab, true));
        }

        void SetMiniLook(string look)
        {
            if (!S.Set("miniLook", look)) return;
            SaveSettingsSoon();
            ApplySetting("miniLook");
            PushSettingsSnapshot();
        }

        /// <summary>Only the words, and clicks go to the game. The ghost key brings it back, so without the key there's no ghost.</summary>
        void SetMiniGhost(bool on, bool tell)
        {
            if (mini == null || on == miniGhost) return;
            if (on)
            {
                RegisterGhostHotkey(true);
                if (!ghostKeyOk) { Toast(S.ghostHotkey + " is taken by another app, so ghost mode would have no way back", null, null, "ghost"); return; }
                if (tell) Toast("Ghost: " + S.ghostHotkey + " brings the mini-player back", null, null, "ghost");
            }
            miniGhost = on;
            mini.SetLook(S.miniLook, on);
            if (on && tell && gameWindow != IntPtr.Zero && !Visible) Native.SetForegroundWindow(gameWindow);
            PushYtm();
        }

        static readonly string[,] MiniNames = { { "compact", "Compact" }, { "island", "Pill" }, { "strip", "Strip" }, { "ear", "Ear at the side" }, { "cas", "Cassette" }, { "hud", "Arc around the crosshair" }, { "vinyl", "Record" }, { "tab", "Bookmark at the side" }, { "subs", "Subtitles" }, { "pulse", "Pulse along the edge" } };

        void ShowMiniMenu()
        {
            if (mini == null) return;
            var menu = MenuSkin.Menu(mini.Model.C1, Native.Scale(mini.Handle));
            mini.MenuOpen = true;
            FillMiniLooks(menu.Items);
            if (S.miniLook == "vinyl")
            {
                menu.Items.Add(new ToolStripSeparator());
                MiniPick(menu.Items, "miniForm", S.miniForm, "Form", new[] { "sleeve", "In a sleeve", "tray", "In a tray", "deck", "On a turntable", "disc", "Just the disc" });
                MiniPick(menu.Items, "miniWax", S.miniWax, "Vinyl", new[] { "tint", "The cover's color", "clear", "See-through", "marble", "Marbled", "holo", "Holographic", "black", "Black vinyl" });
                MiniPick(menu.Items, "miniShow", S.miniShow, "Name and buttons", new[] { "hover", "Under the pointer", "always", "Always" });
                if (S.miniForm == "sleeve") MiniPick(menu.Items, "miniSide", S.miniSide, "The disc looks out", new[] { "auto", "By itself, to the middle of the screen", "left", "To the left", "right", "To the right" });
                MiniSwitch(menu.Items, "miniEdge", "Hide behind a side of the screen", S.miniEdge, null);
            }
            if (S.miniLook == "island")
            {
                menu.Items.Add(new ToolStripSeparator());
                MiniPick(menu.Items, "pillForm", S.pillForm, "Pill", new[] { "caps", "Capsule", "line", "With the sung line", "two", "Two drops" });
                MiniPick(menu.Items, "pillTone", S.pillTone, "Background", new[] { "cover", "The cover", "black", "Black", "mica", "Frosted glass" });
                MiniPick(menu.Items, "pillSeek", S.pillSeek, "Winding on the closed pill", new[] { "bg", "As its filling", "line", "As a line", "rim", "Around its rim", "no", "None: dragging moves it" });
                MiniSwitch(menu.Items, "pillBig", "Cover to the card's edges", S.pillBig, null);
                MiniSwitch(menu.Items, "pillEdge", "Winding along the card's whole width", S.pillEdge, null);
                MiniSwitch(menu.Items, "pillLine", "The sung line on the card", S.pillLine, null);
                MiniSwitch(menu.Items, "pillNext", "What's next on the card", S.pillNext, null);
            }
            if (S.miniLook == "subs" || S.miniSubs)
            {
                menu.Items.Add(new ToolStripSeparator());
                MiniPick(menu.Items, "subsForm", S.subsForm, "Subtitles", new[] { "col", "Flowing column", "kar", "Karaoke", "word", "Word by word", "tit", "Film credits", "one", "One line, as in films" });
                MiniPick(menu.Items, "subsTone", S.subsTone, "Readable over the game", new[] { "sh", "A shadow", "dark", "A dark plate", "mica", "Frosted glass", "neon", "Neon" });
                MiniPick(menu.Items, "subsInk", S.subsInk, "Color of the words", new[] { "white", "White", "cover", "The cover's color" });
                MiniPick(menu.Items, "subsFont", S.subsFont, "Font", new[] { "bitter", "Bitter", "jost", "Jost" });
                if (S.subsForm != "tit") MiniPick(menu.Items, "subsAlign", S.subsAlign, "Side", new[] { "start", "Left", "center", "Middle", "end", "Right" });
                if (S.subsForm == "col") MiniPick(menu.Items, "subsRows", S.subsRows.ToString(), "Rows in sight", new[] { "3", "3", "5", "5", "7", "7" });
                MiniPick(menu.Items, "subsGap", S.subsGap, "While nobody sings", new[] { "dots", "Dots until the words", "name", "The song's name", "no", "Nothing" });
                if (S.subsForm != "word") MiniSwitch(menu.Items, "subsFill", "The words light up as they're sung", S.subsFill, null);
                if (S.subsForm != "word") MiniSwitch(menu.Items, "subsTr", "With a translation", S.subsTr, null);
                if (S.miniLook == "subs") MiniSwitch2(menu.Items, "subsHit", "Clicks go to the game", S.subsHit == "game", "game", "me");
            }
            if (S.miniLook == "cas")
            {
                menu.Items.Add(new ToolStripSeparator());
                MiniPick(menu.Items, "casForm", S.casForm, "Cassette", new[] { "play", "Pocket player", "cas", "Just the cassette", "deck", "Deck with meters" });
                MiniPick(menu.Items, "casShell", S.casShell, "Shell color", new[] { "dark", "Dark plastic", "tint", "The cover's color", "clear", "See-through", "cream", "Cream", "red", "Red", "mint", "Mint", "sun", "Yellow" });
                MiniPick(menu.Items, "casLabel", S.casLabel, "Its label", new[] { "cover", "The cover", "paper", "Lined paper", "stripe", "Stripes" });
                MiniPick(menu.Items, "casWin", S.casWin, "In its window", new[] { "time", "Time", "left", "The time left", "cnt", "A counter", "no", "Nothing" });
                MiniSwitch(menu.Items, "casDarkKeys", "Dark keys", S.casDarkKeys, null);
                MiniSwitch(menu.Items, "casSound", "Sounds of the keys and the tape", S.casSound, null);
            }
            if (S.miniLook == "compact")
            {
                menu.Items.Add(new ToolStripSeparator());
                MiniPick(menu.Items, "cmpForm", S.cmpForm, "Compact", new[] { "tile", "A tile of any size", "show", "Showcase", "cube", "Cube", "tick", "Ticket", "whl", "Click wheel" });
                if (S.cmpForm == "tile" || S.cmpForm == "cube") MiniPick(menu.Items, "cmpTone", S.cmpTone, "Background", new[] { "cover", "The cover", "black", "Black", "mica", "Frosted glass" });
                if (S.cmpForm == "cube")
                {
                    MiniPick(menu.Items, "cmpFace", S.cmpFace.ToString(), "Buttons on a face", new[] { "4", "4", "6", "6", "9", "9" });
                    MiniSwitch(menu.Items, "cmpTurn", "A new song turns the cube", S.cmpTurn, null);
                }
                if (S.cmpForm == "tick") MiniPick(menu.Items, "cmpPaper", S.cmpPaper, "Paper", new[] { "cream", "Cream", "tint", "The cover's color", "dark", "Dark paper" });
                if (S.cmpForm == "whl")
                {
                    MiniPick(menu.Items, "cmpBody", S.cmpBody, "Body color", new[] { "tint", "The cover's color", "white", "White", "black", "Black body", "clear", "See-through" });
                    MiniPick(menu.Items, "cmpRing", S.cmpRing, "The ring", new[] { "seek", "Winds the song", "vol", "Changes the volume" });
                }
            }
            if (S.miniLook == "tab")
            {
                menu.Items.Add(new ToolStripSeparator());
                MiniPick(menu.Items, "markForm", S.markForm, "Bookmark", new[] { "spine", "A record's spine", "shelf", "A shelf of tapes", "rib", "Ribbon", "note", "Sticky notes", "line", "Runner along the edge" });
                if (S.markForm != "shelf" && S.markForm != "note") MiniPick(menu.Items, "markTone", S.markTone, "Background", new[] { "cover", "The cover", "black", "Black", "mica", "Frosted glass" });
                if (S.markForm == "shelf") MiniSwitch2(menu.Items, "markPeek", "The tapes' names are always out", S.markPeek == "all", "all", "tips");
                if (S.markForm == "note") MiniPick(menu.Items, "markPaper", S.markPaper, "Color of the notes", new[] { "mix", "Of all colors", "tint", "The cover's color" });
                if (S.markForm == "line") MiniPick(menu.Items, "markSay", S.markSay, "Beside the runner", new[] { "ten", "10 seconds back", "line", "The sung line", "no", "Nothing" });
            }
            if (S.miniLook == "strip")
            {
                menu.Items.Add(new ToolStripSeparator());
                MiniPick(menu.Items, "stripForm", S.stripForm, "Strip", new[] { "tape", "Tape under a needle", "kar", "Karaoke", "row", "Covers of the queue", "live", "Draws the sound", "one", "One line", "two", "Two lines", "edge", "Along the edge of the screen" });
                MiniPick(menu.Items, "stripTone", S.stripTone, "Background", new[] { "cover", "The cover", "black", "Black", "mica", "Frosted glass" });
                if (S.stripForm == "one" || S.stripForm == "two" || S.stripForm == "edge")
                {
                    MiniPick(menu.Items, "stripSeek", S.stripSeek, "Winding on the strip", new[] { "bg", "As its filling", "line", "As a line", "wave", "As a wave" });
                    MiniPick(menu.Items, "stripText", S.stripText, "What it says", new[] { "name", "The song's name", "line", "The sung line", "both", "Both" });
                }
                if (S.stripForm != "edge") MiniPick(menu.Items, "stripRound", S.stripRound, "Corners", new[] { "round", "Round", "soft", "Soft", "no", "Straight" });
                MiniSwitch(menu.Items, "stripTime", "The time left", S.stripTime, null);
                MiniSwitch(menu.Items, "stripThin", "A thin line when left alone", S.stripThin, null);
            }
            if (S.miniLook == "ear")
            {
                menu.Items.Add(new ToolStripSeparator());
                MiniPick(menu.Items, "earForm", S.earForm, "Ear", new[] { "part", "Part of the cover", "full", "The whole cover", "half", "Half a circle" });
                MiniPick(menu.Items, "earOut", S.earOut, "What slides out", new[] { "card", "A card", "slim", "A small one", "keys", "Only the buttons" });
                MiniPick(menu.Items, "earTone", S.earTone, "Background", new[] { "cover", "The cover", "black", "Black", "mica", "Frosted glass" });
                MiniPick(menu.Items, "earSeek", S.earSeek, "How far the song is", new[] { "line", "A line at its edge", "fill", "A filling", "no", "Not shown" });
                MiniPick(menu.Items, "earIdle", S.earIdle, "Left alone", new[] { "stay", "It stays", "dim", "It dims", "hide", "It hides to a sliver" });
                MiniSwitch(menu.Items, "earWind", "Pulling up and down winds the song", S.earWind, null);
                MiniSwitch(menu.Items, "earPeek", "Looks out with a new song's name", S.earPeek, null);
            }
            menu.Items.Add(new ToolStripSeparator());
            MiniSwitch(menu.Items, "miniSubs", "And subtitles", S.miniSubs, "subs");
            MiniSwitch(menu.Items, "miniPulse", "And the pulse", S.miniPulse, "pulse");
            MiniSwitch(menu.Items, "miniArc", "And the arc on a new song", S.miniArc, "hud");
            menu.Items.Add(new ToolStripSeparator());
            MiniSwitch(menu.Items, "miniPin", "Keep over other windows", S.miniPin, null);
            menu.Items.Add(Lang.T("Ghost: only the words, clicks go to the game"), null, (s, e) => BeginInvoke(new Action(() => SetMiniGhost(true, true))));
            menu.Items.Add(Lang.T("Back to Sidearm"), null, (s, e) => BeginInvoke(new Action(() => OnMiniCommand("back", 0))));
            menu.Items.Add(Lang.T("Close"), null, (s, e) => BeginInvoke(new Action(() => SetMini(false))));
            menu.Closed += (s, e) => { if (mini != null) { mini.MenuOpen = false; mini.Apply(); } BeginInvoke(new Action(menu.Dispose)); };
            Native.SetForegroundWindow(mini.Handle); // or the menu wouldn't close on a click elsewhere
            menu.Show(Cursor.Position);
        }

        /// <summary>One choice of the record's, as a submenu: id, words, id, words…</summary>
        void MiniPick(ToolStripItemCollection items, string setting, string now, string text, string[] all)
        {
            var top = new ToolStripMenuItem(Lang.T(text));
            for (int i = 0; i < all.Length; i += 2)
            {
                string id = all[i];
                var it = new ToolStripMenuItem(Lang.T(all[i + 1])) { Checked = id == now };
                it.Click += (s, e) => BeginInvoke(new Action(() => { if (S.Set(setting, id)) { SaveSettingsSoon(); ApplySetting(setting); PushSettingsSnapshot(); } }));
                top.DropDownItems.Add(it);
            }
            items.Add(top);
        }

        void MiniSwitch(ToolStripItemCollection items, string setting, string text, bool on, string look)
        {
            var it = new ToolStripMenuItem(Lang.T(text)) { Checked = on || look == S.miniLook, Enabled = look == null || look != S.miniLook };
            it.Click += (s, e) => BeginInvoke(new Action(() => { if (S.Set(setting, !on)) { SaveSettingsSoon(); ApplySetting(setting); PushSettingsSnapshot(); } }));
            items.Add(it);
        }

        /// <summary>A setting of two words, as a switch.</summary>
        void MiniSwitch2(ToolStripItemCollection items, string setting, string text, bool on, string yes, string no)
        {
            var it = new ToolStripMenuItem(Lang.T(text)) { Checked = on };
            it.Click += (s, e) => BeginInvoke(new Action(() => { if (S.Set(setting, on ? no : yes)) { SaveSettingsSoon(); ApplySetting(setting); PushSettingsSnapshot(); } }));
            items.Add(it);
        }

        void FillMiniLooks(ToolStripItemCollection items)
        {
            for (int i = 0; i < MiniNames.GetLength(0); i++)
            {
                string id = MiniNames[i, 0];
                var it = new ToolStripMenuItem(Lang.T(MiniNames[i, 1])) { Checked = S.miniLook == id };
                it.Click += (s, e) => BeginInvoke(new Action(() => { SetMiniLook(id); SetMini(true); }));
                items.Add(it);
            }
        }

        /// <summary>The tray's item: the looks that let every click through can only be changed from here (or Settings).</summary>
        ToolStripMenuItem MiniTrayItem()
        {
            trayMini = new ToolStripMenuItem(Lang.T("Mini-player")) { Checked = miniOn };
            trayMini.Click += (s, e) => { if (s == trayMini) ToggleMini(); };
            return trayMini;
        }

        void ApplyMiniLook()
        {
            miniGhost = false;
            if (mini != null) { mini.SetLook(S.miniLook, false); UpdateMini(); }
            if (!Visible) RegisterGhostHotkey(AnyFloatShown());
            if (GhostSubs) SetMiniGhost(true, false);
            PushYtm();
        }
    }
}
