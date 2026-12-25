using System;
using System.Collections.Generic;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Windows.Forms;

namespace Sidearm
{
    /// <summary>
    /// 1.0: the editor of the mini-player and of YouTube Music's shell (ui/mini.html in a MiniPanel). Every change is a
    /// setting like any other and goes straight to the player, so there's nothing to save. The pictures on its tiles are
    /// drawn here by MiniPaint.Preview.
    /// </summary>
    internal sealed partial class MainForm
    {
        MiniPanel panel; Task panelInit; string panelSaid = "", panelTab = "mini"; int panelHigh, panelPics; bool panelOnly; MediaInfo panelSong;
        readonly System.Windows.Forms.Timer panelDrop = new System.Windows.Forms.Timer { Interval = 300 }; bool panelHooked;
        /// <summary>The settings the editor may read and change.</summary>
        static readonly Regex PanelKeys = new Regex("^(ytmLook|(sh|kino|aim|deck|mini|pill|strip|ear|cas|subs|cmp|mark|arc|pulse)[A-Z][A-Za-z0-9]*)$");
        bool PanelOpen { get { return panel != null && panel.Visible; } }
        /// <summary>What to dress while nothing plays, so the editor has something to show.</summary>
        MediaInfo PanelSong { get { return PanelOpen && panelTab == "mini" ? panelSong : null; } }

        /// <summary>Opens the editor on a tab ("mini" or "ytm"); a second right-click on the player closes it.</summary>
        async void OpenMiniPanel(string tab)
        {
            try
            {
                if (PanelOpen && panelTab == tab && tab == "mini" && mini != null) { ClosePanel(); return; }
                await EnsureInitialized();
                if (env == null) { if (mini != null) ShowMiniMenu(); return; }
                if (!panelHooked) { panelHooked = true; panelDrop.Tick += (s, e) => { panelDrop.Stop(); DropPanel(); }; }
                panelDrop.Stop(); DropPanel(); panelTab = tab; // always a new one: kept hidden and shown again, it came up dead twice (Knight's log, 26 Dec)
                if (Log.Verbose) Log.Trace("The editor opens: " + tab);
                if (panel == null || panel.IsDisposed)
                {
                    var p = panel = new MiniPanel(PageColor); panelSaid = "";
                    p.Message += OnPanelMessage; p.Fits += h => { panelHigh = h; if (PanelOpen) p.Bounds = PanelBounds(false); };
                    p.VisibleChanged += (s, e) => { if (!p.Visible && p == panel) PanelClosed(); };
                    var h0 = p.Handle; Native.StyleFrame(p.Handle, ToBgr(FrameLine), !IsLight);
                    panelInit = p.Init(env, S.uiScale);
                }
                panel.Dragged = false;
                panelSong = new MediaInfo { TabId = -1, Playing = true, Title = Lang.T("The song's name"), Artist = Lang.T("Who sings it"), Pos = 70, Dur = 214, Volume = 70, CanNext = true, CanPrev = true };
                panel.Bounds = PanelBounds(true); panel.ShowQuietly();
                if (tab == "mini") PanelNeedsMini();
                panel.Bounds = PanelBounds(true);
                await panelInit;
                for (int i = 0; i < 60 && panel != null && !panel.Ready; i++) await Task.Delay(50);
                if (panel != null) { panel.Post(new { t = "tab", v = panelTab }); PushPanel(true); }
            }
            catch (Exception ex) { Log.Error("The mini-player's editor", ex); }
        }

        /// <summary>The player is on the screen while it's being changed, even if it was off or nothing plays.</summary>
        void PanelNeedsMini()
        {
            if (!miniOn) { SetMini(true); panelOnly = true; } else UpdateMini();
            if (miniGhost) SetMiniGhost(false, false);
            if (mini != null) { mini.MenuOpen = true; mini.Apply(); }
        }

        void ClosePanel() { if (PanelOpen) panel.Hide(); }
        void PanelClosed()
        {
            panelPics++; panelDrop.Stop(); panelDrop.Start();
            if (mini != null) { mini.MenuOpen = false; mini.See(0); mini.Apply(); }
            if (panelOnly) { panelOnly = false; SetMini(false); }
            if (quitting) return;
            UpdateMini(); if (GhostSubs) SetMiniGhost(true, false);
        }
        void DropPanel()
        {
            if (panel == null || panel.Visible) return;
            var p = panel; panel = null; panelInit = null;
            try { p.Dispose(); } catch (Exception) { }
        }

        Rectangle PanelBounds(bool fresh)
        {
            double s = Native.Scale(Handle) * S.uiScale; bool shell = panelTab == "ytm" && Visible;
            var of = shell ? Bounds : mini != null && mini.Visible ? mini.Bounds : Bounds; var wa = Screen.FromRectangle(of).WorkingArea; int gap = (int)(14 * s);
            var size = new Size((int)(396 * s), Math.Min((int)((panelHigh > 0 ? panelHigh : 620) * s), wa.Height - 2 * gap));
            if (!fresh || panel.Dragged)
            {
                var at = panel.Location; var here = Screen.FromPoint(at).WorkingArea; // it only grows or shrinks where it stands
                return new Rectangle(new Point(at.X, Math.Max(here.Y + gap, Math.Min(at.Y, here.Bottom - gap - size.Height))), size);
            }
            var to = MiniPanel.Beside(of, size, wa, gap);
            if (shell && new Rectangle(to, size).IntersectsWith(of)) to = new Point(of.Right - size.Width - gap, Math.Max(wa.Y + gap, of.Bottom - size.Height - gap)); // no room beside Sidearm: over its lower right corner
            return new Rectangle(to, size);
        }
        /// <summary>Another look may come up under the editor: then it steps aside, unless it was put there by hand.</summary>
        void PanelAside() { if (PanelOpen && !panel.Dragged && panelTab == "mini" && mini != null && mini.Bounds.IntersectsWith(panel.Bounds)) panel.Bounds = PanelBounds(true); }

        void OnPanelMessage(Dictionary<string, object> m)
        {
            try
            {
                switch (Json.Str(m, "t"))
                {
                    case "ready": panel.Post(new { t = "tab", v = panelTab }); PushPanel(true); break;
                    case "set": PanelSet(m); break;
                    case "see": if (mini != null) mini.See((int)Json.Num(m, "ph", 0)); break;
                    case "pics": DrawPanelPics(m); break;
                    case "tab":
                        panelTab = Json.Str(m, "v") == "ytm" ? "ytm" : "mini";
                        if (panelTab == "mini") PanelNeedsMini(); else if (panelOnly) { panelOnly = false; SetMini(false); }
                        break;
                    case "close": ClosePanel(); break;
                    case "do":
                        string op = Json.Str(m, "v");
                        if (op == "ghost") { panelOnly = false; ClosePanel(); SetMiniGhost(true, true); }
                        else if (op == "back") { ClosePanel(); OnMiniCommand("back", 0); }
                        else if (op == "keep") { panelOnly = false; PushPanel(true); }
                        else if (op == "off") { panelOnly = false; ClosePanel(); SetMini(false); }
                        else if (op == "music") { ClosePanel(); if (!Visible) Draw(); var tab = tabs.FirstOrDefault(IsYtm); if (tab != null) Forget(ActivateTab(tab, true)); else Navigate("https://music.youtube.com/", true); }
                        break;
                }
            }
            catch (Exception ex) { Log.Error("The mini-player's editor: " + Json.Str(m, "t"), ex); }
        }

        /// <summary>One change or a few at once (undo, "as it was at first", both rows of buttons).</summary>
        void PanelSet(Dictionary<string, object> m)
        {
            object raw; m.TryGetValue("all", out raw); var all = raw as Dictionary<string, object>; if (all == null) return;
            var done = SetPanelKeys(S, all); if (done.Count == 0) return;
            SaveSettingsSoon();
            // a look's settings are applied together: one is enough to do it for all of them
            foreach (var k in done.GroupBy(k => { var g = Regex.Match(k, "^(sh|pill|strip|ear|cas|cmp|mark|arc|pulse)[A-Z]"); return g.Success ? g.Groups[1].Value : k; }).Select(g => g.First())) ApplySetting(k);
            if (panelTab == "mini" && mini != null) { mini.MenuOpen = PanelOpen; if (done.Contains("miniLook")) mini.Apply(); }
            PanelAside(); PushSettingsSnapshot();
        }

        /// <summary>Only the editor's own settings, each checked by Settings.Set; both rows of buttons go in together.</summary>
        internal static List<string> SetPanelKeys(Settings s, Dictionary<string, object> all)
        {
            var done = new List<string>(); if (all.Count > 60) return done;
            foreach (var two in new[] { "island|pill", "strip|strip", "ear|ear" })
            {
                string pre = two.Split('|')[1], a = pre + "Main", b = pre + "More"; if (!all.ContainsKey(a) || !all.ContainsKey(b)) continue;
                s.SetRows(two.Split('|')[0], all[a] as string ?? "", all[b] as string ?? ""); done.Add(a); done.Add(b);
            }
            foreach (var kv in all) if (!done.Contains(kv.Key) && PanelKeys.IsMatch(kv.Key) && kv.Key != "miniPlaces" && s.Set(kv.Key, kv.Value)) done.Add(kv.Key);
            return done;
        }

        internal static Dictionary<string, object> PanelValues(Settings s)
        {
            return typeof(Settings).GetProperties().Where(p => p.CanWrite && PanelKeys.IsMatch(p.Name) && p.Name != "miniPlaces").ToDictionary(p => p.Name, p => p.GetValue(s, null));
        }

        static string Hex(Color c) { return "#" + c.R.ToString("x2") + c.G.ToString("x2") + c.B.ToString("x2"); }

        /// <summary>What the editor shows: the settings, what they were at first, and the song.</summary>
        void PushPanel(bool always = false)
        {
            if (!PanelOpen || !panel.Ready) return;
            var x = NowPlaying; var m = mini != null ? mini.Model : new MiniModel();
            var msg = new { t = "state", s = PanelValues(S), d = PanelValues(new Settings()), on = miniOn && !panelOnly, title = x != null ? x.Title : "", c = new[] { Hex(m.C1), Hex(m.C2), Hex(m.C3) }, cover = m.Cover != null ? m.Cover.GetHashCode() : 0, ghost = S.ghostHotkey, ytm = tabs.Any(IsYtm) };
            string json = Json.Serialize(msg); if (!always && json == panelSaid) return;
            panelSaid = json; panel.Post(msg);
        }

        /// <summary>The tiles' pictures, one at a time between the player's own, so nothing stutters. A newer request ends this one.</summary>
        async void DrawPanelPics(Dictionary<string, object> m)
        {
            int run = ++panelPics;
            object raw; m.TryGetValue("list", out raw);
            foreach (var o in (raw as System.Collections.IEnumerable ?? new object[0]).Cast<object>().Take(60).ToList())
            {
                await Task.Delay(1);
                if (run != panelPics || !PanelOpen) return;
                var q = o as Dictionary<string, object>; if (q == null) continue;
                int w = (int)Clamp(Json.Num(q, "w", 120), 40, 600), h = (int)Clamp(Json.Num(q, "h", 60), 30, 300); object set; q.TryGetValue("set", out set); string id = Json.Str(q, "id");
                try
                {
                    var s = S.Copy(); if (set is Dictionary<string, object>) SetPanelKeys(s, (Dictionary<string, object>)set);
                    var song = mini != null ? mini.Model : new MiniModel { Title = panelSong.Title, Artist = panelSong.Artist };
                    using (var pic = MiniPaint.Preview(s, song, (int)Json.Num(q, "ph", 0), w, h)) using (var ms = new MemoryStream())
                    {
                        pic.Save(ms, System.Drawing.Imaging.ImageFormat.Png);
                        panel.Post(new { t = "pic", id = id, url = "data:image/png;base64," + Convert.ToBase64String(ms.ToArray()) });
                    }
                }
                catch (Exception ex) { Log.Info("The editor's picture " + id + ": " + ex.Message); }
            }
            if (run == panelPics && PanelOpen) panel.Post(new { t = "picsdone" });
        }
    }
}
