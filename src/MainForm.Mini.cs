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
        bool miniOn, miniGhost;
        string miniArt = "", miniSongKey = "";
        // what YouTube Music last said about its song, by tab
        sealed class YtmInfo { public string Id = "", LyricsId = ""; public bool Like; public string Repeat = "NONE", Next = ""; public double Offset; public List<KeyValuePair<double, string>> Lines = new List<KeyValuePair<double, string>>(); }
        readonly Dictionary<int, YtmInfo> ytm = new Dictionary<int, YtmInfo>();
        bool ytmLogged;

        static bool IsYtm(Tab t) { return t != null && HostOf(t.Url) == "music.youtube.com"; }
        IEnumerable<Tab> EveryTab { get { return tabs.Concat(PoppedTabs).Where(t => !t.Closed); } }
        bool MiniWantsLevels { get { return miniOn && !miniGhost && (S.miniLook == "pulse" || S.miniLook == "island"); } }

        bool miniByHolster;
        /// <summary>The ghost key also belongs to a mini-player that can be clicked: ghosted, it has no other way back.</summary>
        bool MiniCanGhost { get { return mini != null && mini.Visible && S.miniLook != "hud" && S.miniLook != "subs" && S.miniLook != "pulse"; } }

        /// <summary>"Comes up by itself": on the holster with music playing, and away again on the draw.</summary>
        void MiniFollowsHolster(bool holstered)
        {
            var x = NowPlaying;
            if (holstered) { if (S.miniAuto && !miniOn && x != null && x.Playing) { SetMini(true); miniByHolster = true; } }
            else if (miniByHolster) { miniByHolster = false; SetMini(false); }
        }

        object YtmConfig() { return new { t = "ytm", look = S.ytmLook, motion = MotionLevel, mini = miniOn, levels = MiniWantsLevels }; }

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
                case "ytm-lyrics": x.LyricsId = Json.Str(m, "id") ?? ""; x.Offset = Clamp(Json.Num(m, "off", 0), -10, 10); x.Lines = ReadLines(m); UpdateMini(); break;
                case "ytm-state":
                    x.Id = Json.Str(m, "id") ?? ""; x.Like = Json.Bool(m, "like"); x.Repeat = Json.Str(m, "repeat") ?? "NONE"; x.Next = Trim(Json.Str(m, "next") ?? "", 120);
                    UpdateMini();
                    break;
                case "ytm-level": if (mini != null && MiniWantsLevels) mini.SetLevel(Clamp(Json.Num(m, "v", 0), 0, 100) / 100); break;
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
                    miniArt = miniSongKey = "";
                    var img = w.Model.Cover;
                    w.Dispose();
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
            if (!miniOn || quitting) return;
            try
            {
                var x = NowPlaying;
                if (x == null) { if (mini != null && mini.Visible) { mini.Hide(); if (!Visible) RegisterGhostHotkey(AnyFloatShown()); } return; }
                if (mini == null)
                {
                    mini = new MiniPlayer { Places = S.miniPlaces ?? "", Area = Screen.FromControl(this).Bounds };
                    mini.Command += OnMiniCommand;
                    mini.PlacesChanged += () => { S.miniPlaces = mini.Places; SaveSettingsSoon(); };
                    mini.SetLook(S.miniLook, false);
                }
                mini.Motion = MotionLevel; mini.Model.Hint = S.ghostHotkey;
                var tab = EveryTab.FirstOrDefault(t => t.Id == x.TabId);
                bool music = IsYtm(tab);
                YtmInfo y = null;
                if (music) ytm.TryGetValue(tab.Id, out y);
                string key = x.TabId + "|" + x.Title + "|" + x.Artist;
                if (key != miniSongKey) miniSongKey = key;
                // the words of the song before mustn't show under this one: both ids have to agree
                bool same = y != null && y.LyricsId.Length > 0 && (y.Id.Length == 0 || y.Id == y.LyricsId);
                mini.Model.Lines = same ? y.Lines : new List<KeyValuePair<double, string>>();
                mini.Model.Offset = same ? y.Offset : 0;
                mini.Model.Like = y != null && y.Like; mini.Model.Repeat = y != null ? y.Repeat : "NONE"; mini.Model.Next = y != null ? y.Next : "";
                if (x.Art != miniArt) { miniArt = x.Art; LoadMiniCover(x.Art); }
                mini.SetSong(x, music);
                if (!mini.Visible) { mini.Show(); if (!Visible) RegisterGhostHotkey(AnyFloatShown()); }
            }
            catch (Exception ex) { Log.Error("Mini-player", ex); }
        }

        async void LoadMiniCover(string url)
        {
            Bitmap pic = null; Color[] cols = null;
            try
            {
                if (IsWebUrl(url))
                {
                    // Google's picture servers scale and pick the format: a small JPEG, which GDI+ can read
                    string small = System.Text.RegularExpressions.Regex.Replace(url, @"=w\d+-h\d+(-[^?]*)?$", "=w226-h226-l90-rj");
                    // YouTube's covers may be WebP, which GDI+ can't read: the same picture is there as a JPEG
                    small = System.Text.RegularExpressions.Regex.Replace(small, @"^(https?://i\d?\.ytimg\.com)/vi_webp/([^/]+)/([^/.?]+)\.webp.*$", "$1/vi/$2/$3.jpg");
                    pic = await Task.Run(() =>
                    {
                        using (var res = OpenFollowing(small, null, null))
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
                                    double k = Math.Min(1.0, 300.0 / Math.Min(full.Width, full.Height)); // kept small in memory
                                    return new Bitmap(full, Math.Max(1, (int)(full.Width * k)), Math.Max(1, (int)(full.Height * k)));
                                }
                            }
                        }
                    });
                    if (pic != null) cols = MiniPaint.Palette(pic);
                }
            }
            catch (Exception ex) { Log.Info("Mini-player: no cover from " + HostOf(url) + (url.IndexOf("webp", StringComparison.OrdinalIgnoreCase) >= 0 ? " (WebP)" : "") + ": " + ex.Message); }
            if (mini == null || miniArt != url) { if (pic != null) pic.Dispose(); return; }
            var old = mini.Model.Cover;
            mini.Model.Cover = pic;
            if (cols == null) cols = new[] { AccentColor, Color.FromArgb(0x3A, 0x3F, 0x55), Color.FromArgb(0xE8, 0xD9, 0xA8) };
            mini.Model.C1 = cols[0]; mini.Model.C2 = cols[1]; mini.Model.C3 = cols[2];
            mini.Apply();
            if (old != null) old.Dispose();
        }

        void OnMiniCommand(string op, double v)
        {
            var x = NowPlaying;
            switch (op)
            {
                case "close": BeginInvoke(new Action(() => SetMini(false))); break;
                case "ghost": SetMiniGhost(!miniGhost, true); break;
                case "size": SetMiniLook(S.miniLook == "compact" ? "expanded" : "compact"); break;
                case "menu": BeginInvoke(new Action(ShowMiniMenu)); break;
                case "back": if (x != null) BackToMusic(x.TabId); break;
                case "volume":
                    if (x == null || x.Volume < 0) return;
                    x.Volume = Math.Max(0, Math.Min(100, x.Volume + (int)v)); // quick turns add up before the page answers
                    OnMediaCommand(new Dictionary<string, object> { { "a", "volume" }, { "v", x.Volume } });
                    break;
                default: OnMediaCommand(new Dictionary<string, object> { { "a", op }, { "v", v } }); break;
            }
        }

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
            if (on && gameWindow != IntPtr.Zero && !Visible) Native.SetForegroundWindow(gameWindow);
            PushYtm();
        }

        static readonly string[,] MiniNames = { { "compact", "Compact" }, { "expanded", "Expanded, with lyrics" }, { "island", "Island" }, { "hud", "Arc around the crosshair" }, { "vinyl", "Record" }, { "tab", "Side tab" }, { "subs", "Subtitles" }, { "pulse", "Pulse along the edge" } };

        void ShowMiniMenu()
        {
            if (mini == null) return;
            var menu = new ContextMenuStrip { ShowImageMargin = false, ShowCheckMargin = true };
            FillMiniLooks(menu.Items);
            menu.Items.Add(new ToolStripSeparator());
            menu.Items.Add(Lang.T("Ghost: only the words, clicks go to the game"), null, (s, e) => BeginInvoke(new Action(() => SetMiniGhost(true, true))));
            menu.Items.Add(Lang.T("Back to Sidearm"), null, (s, e) => BeginInvoke(new Action(() => OnMiniCommand("back", 0))));
            menu.Items.Add(Lang.T("Close"), null, (s, e) => BeginInvoke(new Action(() => SetMini(false))));
            menu.Closed += (s, e) => BeginInvoke(new Action(menu.Dispose));
            Native.SetForegroundWindow(mini.Handle); // or the menu wouldn't close on a click elsewhere
            menu.Show(Cursor.Position);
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
            if (mini != null) mini.SetLook(S.miniLook, false);
            if (!Visible) RegisterGhostHotkey(AnyFloatShown());
            PushYtm();
        }
    }
}
