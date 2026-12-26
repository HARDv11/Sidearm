using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;

namespace Sidearm
{
    /// <summary>
    /// 0.8: the start page's notes and pinned sites. Both live in data\ (notes.txt, pins.json), so they survive
    /// updates and amnesia mode, which wipes site storage. Only the start page may read or change them.
    /// </summary>
    internal sealed partial class MainForm
    {
        const int MaxPins = 12;
        const int MaxNotesChars = 200000;

        static string NotesPath { get { return Path.Combine(Program.DataDir, "notes.txt"); } }
        static string PinsPath { get { return Path.Combine(Program.DataDir, "pins.json"); } }

        static bool IsStartPage(string source)
        {
            return source != null && source.StartsWith(NewTabUrl, StringComparison.OrdinalIgnoreCase);
        }

        // ── 1.0: the notes on a page of their own (ui\notes.html), over the same notes.txt ──

        static string NotesUrl { get { return UiOrigin + "notes.html"; } }
        internal static bool IsNotesPage(string url) { return url != null && url.StartsWith(NotesUrl, StringComparison.OrdinalIgnoreCase); }

        void OpenNotesPage()
        {
            var open = tabs.FirstOrDefault(x => IsNotesPage(x.Url));
            if (!Visible) Draw();
            if (open != null) Forget(ActivateTab(open, true)); else Navigate(NotesUrl, true);
        }

        /// <summary>The notes page asks for less than the start page may.</summary>
        internal static bool NotesPageMay(string t) { return t == "notes-get" || t == "notes-set" || t == "drawings-get" || t == "drawings-open" || t == "home-screens-set"; }

        // ── 1.0: every key on a page (ui\keys.html) ──

        static string KeysUrl { get { return UiOrigin + "keys.html"; } }
        internal static bool IsKeysPage(string url) { return url != null && url.StartsWith(KeysUrl, StringComparison.OrdinalIgnoreCase); }
        /// <summary>It only reads what the strip keeps in localStorage; it may pick its look and open the settings, where the keys are changed.</summary>
        internal static bool KeysPageMay(string t, Dictionary<string, object> m) { return t == "home-screens-set" || t == "home-open" && Json.Str(m, "page") == "settings"; }

        void OpenKeysPage()
        {
            var open = tabs.FirstOrDefault(x => IsKeysPage(x.Url));
            if (!Visible) Draw();
            if (open != null) Forget(ActivateTab(open, true)); else Navigate(KeysUrl, true);
        }

        // ── 1.0: Raven's cards (ui\cards.html): the letters of your friends as a collection. It reads, and changes nothing ──

        static string CardsUrl { get { return UiOrigin + "cards.html"; } }
        internal static bool IsCardsPage(string url) { return url != null && url.StartsWith(CardsUrl, StringComparison.OrdinalIgnoreCase); }
        internal static bool CardsPageMay(string t, Dictionary<string, object> m) { string page = Json.Str(m, "page"); return t == "home-screens-set" || t == "home-open" && (page == "settings" || page == "raven"); }

        void OpenCardsPage()
        {
            var open = tabs.FirstOrDefault(x => IsCardsPage(x.Url));
            if (!Visible) Draw();
            if (open != null) Forget(ActivateTab(open, true)); else Navigate(CardsUrl, true);
        }

        /// <summary>Your own letters are not cards; only their time goes along (an answer, a silence).</summary>
        object CardsView()
        {
            if (!S.raven || raven == null) return new { t = "cards", on = false };
            return new
            {
                t = "cards", on = true, me = S.avatar,
                friends = raven.Friends.Where(f => f.status == "friend").Select(f => (object)new
                {
                    key = f.key, name = f.Shown, av = f.av, added = f.added, unread = f.unread,
                    msgs = raven.History(f.key).Select(x => x.mine ? (object)new { mine = true, at = x.at } : new { id = x.id, mine = false, text = x.text, url = x.url, title = x.title, at = x.at, pic = x.pic ?? "", song = x.song != null && x.song.Sid.Length > 0 ? (object)x.song.Pack() : null, ping = x.px >= 0 ? (object)new { x = x.px, y = x.py } : null }).ToList()
                }).ToList()
            };
        }

        void PushCards()
        {
            object view = null;
            foreach (var x in tabs) if (x.View != null && IsCardsPage(x.Url)) PostToContent(x, view ?? (view = CardsView()));
        }

        /// <summary>Messages from the cards page (its own top page only: checked by OnContentMessage).</summary>
        void OnCardsMessage(Tab tab, Dictionary<string, object> m)
        {
            string t = Json.Str(m, "t");
            if (t == "cards-get") { PostToContent(tab, CardsView()); return; }
            if (!S.raven || raven == null) return;
            if (t == "cards-pic") { string name = Json.Str(m, "name"); PostToContent(tab, new { t = "cards-pic", name = name, data = raven.PicDataUrl(name) ?? "" }); }
            else if (t == "cards-link") { string url = Json.Str(m, "url"); if (IsWebUrl(url)) Navigate(url, true); }
            else if (t == "cards-tg") { string key = Json.Str(m, "key"); if (raven.Find(key) != null) { TgJoin(key, Json.Str(m, "id")); OpenRaven("chat", key, null); } }
            else if (t == "cards-chat") { string key = Json.Str(m, "key"); if (raven.Find(key) != null) OpenRaven("chat", key, null); }
        }

        void PushNotes(Tab except)
        {
            string text = null;
            foreach (var x in tabs) if (x != except && x.View != null && IsNotesPage(x.Url)) PostToContent(x, new { t = "notes", text = text ?? (text = ReadNotes()) });
        }

        void OnHomeMessage(Tab tab, Dictionary<string, object> m)
        {
            string t = Json.Str(m, "t");
            bool notesPage = IsNotesPage(tab.Url);
            try
            {
                switch (t)
                {
                    case "home-get":
                        tab.HomeWords = false; // a page that shows lyrics asks for them right after this
                        PostToContent(tab, new { t = "home-layout", layout = ReadHomeLayout() }); // first, so the page is built once
                        PostToContent(tab, new { t = "notes", text = ReadNotes() });
                        PostToContent(tab, new { t = "pins", list = ReadPins() });
                        PostToContent(tab, new { t = "raven-home", raven = RavenHomeView() });
                        PostToContent(tab, new { t = "drawings", list = DrawingsView(12), total = DrawStore.List().Count });
                        PostToContent(tab, new { t = "home-now", now = NowPlayingMessage() });
                        PostToContent(tab, new { t = "home-timers", list = TimersView() });
                        PostToContent(tab, HomeRates());
                        PostToContent(tab, new { t = "home-mem", mb = homeMemory });
                        break;
                    case "home-layout-set":
                        object l;
                        m.TryGetValue("layout", out l);
                        var layout = CleanHomeLayout(l);
                        if (layout == null) break;
                        WriteHomeLayout(layout);
                        PushToHome(new { t = "home-layout", layout = layout }, tab);
                        FollowSkin(layout);
                        break;
                    case "home-look-set": // the Workshop's Color tab: the program's colors, nothing else from Settings
                        object lk;
                        m.TryGetValue("look", out lk);
                        var look = lk as Dictionary<string, object>;
                        if (look == null) break;
                        bool set = false;
                        foreach (string name in new[] { "accent", "accent2", "tint", "tone", "grain", "paper", "wash" })
                        {
                            object v;
                            if (look.TryGetValue(name, out v) && S.Set(name, v)) set = true;
                        }
                        string day = Json.Str(m, "theme"); // night or day, for Alpha
                        if ((day == "dark" || day == "light") && day != S.theme && S.Set("theme", day)) { ApplySetting("theme"); set = true; }
                        if (set) { ApplySetting("accent"); S.Save(); }
                        break;
                    case "home-open": // Workshop → Screens → Open
                        if (Json.Str(m, "page") == "settings") OpenSettingsPage(); else if (Json.Str(m, "page") == "notes") OpenNotesPage(); else if (Json.Str(m, "page") == "draw") OpenDrawing(null); else if (Json.Str(m, "page") == "keys") OpenKeysPage(); else if (Json.Str(m, "page") == "cards") OpenCardsPage(); else if (Json.Str(m, "page") == "asmr") OpenAsmrPage(); else if (Json.Str(m, "page") == "raven") OpenRaven("list", null, null); else if (Json.Str(m, "page") == "search") { FocusBar(true); PostToUi(new { type = "prefill", text = Lang.Code == "uk" ? "100 доларів" : "100 usd" }); }
                        break;
                    case "home-screens-set": // the Workshop's looks for the other screens
                        if (S.Set("screens", Json.Str(m, "value") ?? "")) { ApplySetting("screens"); S.Save(); }
                        break;
                    case "home-run": // the search block: the same as typing it in the command bar
                        string typed = (Json.Str(m, "text") ?? "").Replace("\r", " ").Replace("\n", " ").Trim();
                        if (typed.Length > 400) typed = typed.Substring(0, 400);
                        if (typed.Length > 0) PostToUi(new { type = "runQuery", text = typed, newTab = Json.Bool(m, "newTab") });
                        break;
                    case "home-media":
                        string a = Json.Str(m, "a");
                        if (a == "toggle" || a == "next" || a == "prev" || a == "seek") OnMediaCommand(m);
                        break;
                    case "home-words": // the block with lyrics came or went
                        bool had = HomeWantsWords;
                        tab.HomeWords = Json.Bool(m, "on");
                        if (had != HomeWantsWords) PushYtm();
                        if (tab.HomeWords) PushHomeWords(true);
                        break;
                    case "home-timer":
                        OnTimerMessage(m);
                        break;
                    case "drawings-get":
                        PostToContent(tab, new { t = "drawings", list = DrawingsView(Json.Bool(m, "all") ? DrawStore.MaxDrawings : 12), total = DrawStore.List().Count });
                        break;
                    case "drawings-open":
                        OpenDrawing(Json.Str(m, "id"));
                        break;
                    case "raven-open":
                        string key = Json.Str(m, "key");
                        if (key == "*") OpenRaven("list", null, null);
                        else if (raven != null && raven.Find(key) != null) OpenRaven("chat", key, null);
                        break;
                    case "notes-get":
                        PostToContent(tab, new { t = "notes", text = ReadNotes() });
                        PostToContent(tab, new { t = "drawings", list = DrawingsView(DrawStore.MaxDrawings), total = DrawStore.List().Count });
                        break;
                    case "notes-open":
                        OpenNotesPage();
                        break;
                    case "notes-set":
                        string written = Json.Str(m, "text") ?? "";
                        WriteNotes(written);
                        if (notesPage && !S.notesFolders && System.Text.RegularExpressions.Regex.IsMatch(written, @"^#[ \t]+\S", System.Text.RegularExpressions.RegexOptions.Multiline)) { S.notesFolders = true; S.Save(); }
                        PushNotes(tab);
                        if (notesPage) PushHome(tab);
                        break;
                    case "pins-set":
                        object raw;
                        m.TryGetValue("list", out raw);
                        var list = new List<Pin>();
                        var arr = raw as System.Collections.IEnumerable;
                        if (arr != null)
                            foreach (var o in arr)
                            {
                                var d = o as Dictionary<string, object>;
                                if (d == null) continue;
                                var p = CleanPin(Json.Str(d, "title"), Json.Str(d, "url"), Json.Str(d, "icon"));
                                if (p != null && list.Count < MaxPins) list.Add(p);
                            }
                        WritePins(list);
                        PushHome(tab);
                        break;
                }
            }
            catch (Exception ex) { Log.Error("Start page: " + t, ex); }
        }

        // ── 1.0, the Workshop: the page's layout (ui/home-layout.js) in data\home.json ──

        const int MaxHomeLayout = 32 * 1024, MaxHomeRows = 24;
        static string HomeLayoutPath { get { return Path.Combine(Program.DataDir, "home.json"); } }

        static Dictionary<string, object> ReadHomeLayout()
        {
            try { return File.Exists(HomeLayoutPath) ? CleanHomeLayout(Json.ParseAny(File.ReadAllText(HomeLayoutPath, Encoding.UTF8))) : null; }
            catch (Exception ex) { Log.Error("home.json", ex); return null; } // null = the page as it always was
        }

        static void WriteHomeLayout(Dictionary<string, object> layout)
        {
            try { Files.WriteSafe(HomeLayoutPath, Json.Pretty(Json.Serialize(layout))); }
            catch (Exception ex) { Log.Error("Save the start page's layout", ex); }
        }

        static readonly System.Text.RegularExpressions.Regex BlockId = new System.Text.RegularExpressions.Regex("^[a-z]{1,16}(-[0-9]{1,2})?\\z");
        static readonly System.Text.RegularExpressions.Regex OptionName = new System.Text.RegularExpressions.Regex("^[A-Za-z][A-Za-z0-9]{0,23}\\z");

        /// <summary>
        /// Only the shape is checked here: rows of one or two block names, and short plain values for blocks and the look.
        /// Which blocks and styles exist is the page's business (home-layout.js), so a new block needs nothing in the shell.
        /// null = not a layout.
        /// </summary>
        static Dictionary<string, object> CleanHomeLayout(object raw)
        {
            var d = raw as Dictionary<string, object>;
            object x;
            if (d == null || !d.TryGetValue("rows", out x) || x is string || !(x is System.Collections.IEnumerable)) return null;
            var rows = new List<object>();
            foreach (var o in (System.Collections.IEnumerable)x)
            {
                var r = o as Dictionary<string, object>;
                object b;
                if (r == null || rows.Count >= MaxHomeRows || !r.TryGetValue("b", out b) || b is string || !(b is System.Collections.IEnumerable)) continue;
                var ids = ((System.Collections.IEnumerable)b).OfType<string>().Where(s => BlockId.IsMatch(s)).Take(2).ToList();
                if (ids.Count == 0) continue;
                var row = new Dictionary<string, object> { { "b", ids } };
                if (ids.Count == 2) { int share = (int)Json.Num(r, "r", 50); row["r"] = share == 33 || share == 67 ? share : 50; }
                rows.Add(row);
            }
            var blocks = new Dictionary<string, object>();
            object bl, look;
            d.TryGetValue("blocks", out bl);
            if (bl is Dictionary<string, object>)
                foreach (var kv in (Dictionary<string, object>)bl)
                {
                    var own = PlainValues(kv.Value);
                    if (BlockId.IsMatch(kv.Key) && own.Count > 0 && blocks.Count < 200) blocks[kv.Key] = own;
                }
            d.TryGetValue("look", out look);
            var clean = new Dictionary<string, object> { { "v", 1 }, { "rows", rows }, { "blocks", blocks }, { "look", PlainValues(look) } };
            return Json.Serialize(clean).Length > MaxHomeLayout ? null : clean;
        }

        static Dictionary<string, object> PlainValues(object raw)
        {
            var r = new Dictionary<string, object>();
            var d = raw as Dictionary<string, object>;
            if (d == null) return r;
            foreach (var kv in d)
            {
                var s = kv.Value as string;
                bool ok = s != null ? s.Length <= 300 : kv.Value is bool || kv.Value is int || kv.Value is long || kv.Value is double || kv.Value is decimal;
                if (ok && OptionName.IsMatch(kv.Key) && r.Count < 40) r[kv.Key] = kv.Value;
            }
            return r;
        }

        /// <summary>A message for every open start page.</summary>
        void PushToHome(object msg, Tab except)
        {
            foreach (var t in tabs) if (t != except && t.View != null && t.IsNewTab) PostToContent(t, msg);
        }

        // ── what the blocks show ──

        double homeMemory;
        string lastHomeWords = "";

        object HomeRates() { return new { t = "home-rates", rates = new { date = Rates.Date, source = Rates.Source, currency = S.currency, uah = Rates.Uah, prev = Rates.Prev } }; }

        /// <summary>The same figure as in the strip; small changes aren't worth drawing the block again.</summary>
        void PushHomeMemory(double mb)
        {
            if (Math.Abs(mb - homeMemory) < 4) return;
            homeMemory = Math.Round(mb);
            PushToHome(new { t = "home-mem", mb = homeMemory }, null);
        }

        /// <summary>YouTube Music fetches lyrics for the start page only while a block shows them.</summary>
        bool HomeWantsWords { get { return tabs.Any(t => t.HomeWords && t.View != null && t.IsNewTab); } }

        void PushHomeWords(bool always)
        {
            if (!HomeWantsWords) return;
            var x = NowPlaying;
            YtmInfo y;
            var lines = x != null && ytm.TryGetValue(x.TabId, out y) && y.Lines != null ? y.Lines : null;
            double off = lines != null ? ytm[x.TabId].Offset : 0;
            var msg = new { t = "home-words", off = off, lines = lines == null ? new object[0] : lines.Select(l => (object)new object[] { Math.Round(l.Key * 1000), l.Value }).ToArray() };
            string json = Json.Serialize(msg);
            if (!always && json == lastHomeWords) return;
            lastHomeWords = json;
            foreach (var t in tabs) if (t.HomeWords && t.View != null && t.IsNewTab) PostToContent(t, msg);
        }

        // ── notes ──

        static string ReadNotes()
        {
            try { return File.Exists(NotesPath) ? File.ReadAllText(NotesPath, Encoding.UTF8) : ""; }
            catch (Exception ex) { Log.Error("notes.txt", ex); return ""; }
        }

        static void WriteNotes(string text)
        {
            if (text.Length > MaxNotesChars) text = text.Substring(0, MaxNotesChars);
            try { Files.WriteSafe(NotesPath, text); }
            catch (Exception ex) { Log.Error("Save notes", ex); }
        }

        /// <summary>"n buy potions" in either bar: one line, stamped with the time, added to the notes.</summary>
        void AppendNote(string text, bool toast)
        {
            text = (text ?? "").Replace("\r", " ").Replace("\n", " ").Trim();
            if (text.Length == 0) return;
            if (text.Length > 2000) text = text.Substring(0, 2000);
            string notes = ReadNotes();
            string line = "[" + DateTime.Now.ToString("dd.MM HH:mm") + "] " + text;
            notes = AddLine(notes, line, S.notesFolders || NotesInFolders());
            WriteNotes(notes);
            Log.Info("Note added (" + text.Length + " characters)");
            if (toast) Toast("Added to your notes on the start page", null, null);
            PushHome(null);
            PushNotes(null);
        }

        /// <summary>
        /// The new line goes to the end. With the notes in folders ("# Name" starts one) it goes to the end of the general part
        /// instead, before the first folder, or it would land in whichever folder is last.
        /// </summary>
        internal static string AddLine(string notes, string line, bool folders)
        {
            var first = folders ? System.Text.RegularExpressions.Regex.Match(notes, @"^#[ \t]+\S", System.Text.RegularExpressions.RegexOptions.Multiline) : null;
            string head = first != null && first.Success ? notes.Substring(0, first.Index) : notes, rest = notes.Substring(head.Length);
            head = head.TrimEnd('\r', '\n');
            return (head.Length == 0 ? line : head + "\n" + line) + (rest.Length == 0 ? "" : "\n" + rest);
        }

        static bool NotesInFolders()
        {
            var l = ReadHomeLayout();
            var blocks = l != null ? l["blocks"] as Dictionary<string, object> : null;
            object n;
            var own = blocks != null && blocks.TryGetValue("notes", out n) ? n as Dictionary<string, object> : null;
            return own != null && Json.Str(own, "style") == "folders";
        }

        /// <summary>Open start pages show the change right away.</summary>
        void PushHome(Tab except)
        {
            string notes = null;
            List<Pin> pins = null;
            foreach (var t in tabs)
            {
                if (t == except || t.View == null || !t.IsNewTab) continue;
                if (notes == null) { notes = ReadNotes(); pins = ReadPins(); }
                PostToContent(t, new { t = "notes", text = notes });
                PostToContent(t, new { t = "pins", list = pins });
            }
        }

        // ── pinned sites ──

        internal sealed class Pin
        {
            public string title { get; set; }
            public string url { get; set; }
            public string icon { get; set; }
        }

        static List<Pin> DefaultPins()
        {
            // two examples so the row isn't empty on day one; remove them with the ×
            // 0.9.8: neutral ones that suit anyone (0.9.7 had two sites that were too particular); Wikipedia in your language
            string wiki = Lang.Code == "uk" ? "https://uk.wikipedia.org/" : "https://en.wikipedia.org/";
            return new List<Pin>
            {
                new Pin { title = Lang.Code == "uk" ? "Вікіпедія" : "Wikipedia", url = wiki, icon = wiki + "static/favicon/wikipedia.ico" },
                new Pin { title = "YouTube", url = "https://www.youtube.com/", icon = "https://www.youtube.com/favicon.ico" }
            };
        }

        static List<Pin> ReadPins()
        {
            try
            {
                if (!File.Exists(PinsPath)) return DefaultPins();
                var list = new List<Pin>();
                var arr = Json.ParseAny(File.ReadAllText(PinsPath, Encoding.UTF8)) as System.Collections.IEnumerable;
                if (arr != null)
                    foreach (var o in arr)
                    {
                        var d = o as Dictionary<string, object>;
                        if (d == null) continue;
                        var p = CleanPin(Json.Str(d, "title"), Json.Str(d, "url"), Json.Str(d, "icon"));
                        if (p != null && list.Count < MaxPins) list.Add(p);
                    }
                return list;
            }
            catch (Exception ex) { Log.Error("pins.json", ex); return new List<Pin>(); }
        }

        static void WritePins(List<Pin> list)
        {
            try { Files.WriteSafe(PinsPath, Json.Pretty(Json.Serialize(list))); }
            catch (Exception ex) { Log.Error("Save pins", ex); }
        }

        /// <summary>Only plain web addresses; titles and icons are trimmed. Anything else is dropped.</summary>
        static Pin CleanPin(string title, string url, string icon)
        {
            Uri u;
            url = (url ?? "").Trim();
            if (url.Length == 0 || url.Length > 2000) return null;
            if (!url.Contains("://")) url = "https://" + url;
            if (!Uri.TryCreate(url, UriKind.Absolute, out u) || (u.Scheme != "https" && u.Scheme != "http") || u.Host.Length == 0) return null;
            Uri iu;
            icon = (icon ?? "").Trim();
            if (icon.Length > 2000 || !Uri.TryCreate(icon, UriKind.Absolute, out iu) || (iu.Scheme != "https" && iu.Scheme != "http")) icon = "";
            title = (title ?? "").Trim();
            if (title.Length == 0) title = u.Host.StartsWith("www.") ? u.Host.Substring(4) : u.Host;
            if (title.Length > 60) title = title.Substring(0, 60).TrimEnd() + "…";
            return new Pin { title = title, url = u.AbsoluteUri, icon = icon };
        }

        // ── shortcuts (0.8.1) ──

        void MakeShortcuts()
        {
            int n = Shortcuts.CreateBoth();
            if (n > 0) Toast("Sidearm is on the desktop and in Start. To pin it, right-click the desktop icon → Pin to taskbar", null, null);
            else Toast("Couldn't create the shortcuts. Details are in the log", null, null);
            foreach (var t in tabs) if (IsTrustedPage(t.Url)) PushSettingsSnapshot(t);
        }

        /// <summary>Once per copy, a few seconds into a draw: no shortcut anywhere yet? Offer them.</summary>
        void OfferShortcutsSoon()
        {
            if (S.shortcutsOffered) return;
            S.shortcutsOffered = true;
            SaveSettingsSoon();
            if (Shortcuts.State(Shortcuts.DesktopPath) != "none" || Shortcuts.State(Shortcuts.StartMenuPath) != "none") return;
            var t = new System.Windows.Forms.Timer { Interval = 6000 };
            t.Tick += (s, e) =>
            {
                t.Stop(); t.Dispose();
                if (Visible) Toast("Put Sidearm on the desktop and in Start? From there you can pin it to the taskbar", "Add", "shortcuts");
                else S.shortcutsOffered = false; // holstered already: ask next time
            };
            t.Start();
        }

        /// <summary>Right-click on a page → "Pin to start page".</summary>
        void PinPage(Tab tab)
        {
            if (tab == null || !IsWebUrl(tab.Url) || tab.IsNewTab) return;
            var pins = ReadPins();
            string url = IsTranslated(tab.Url) ? OriginalOf(tab.Url) : tab.Url;
            var p = CleanPin(tab.Title, url, tab.Favicon);
            if (p == null) return;
            if (pins.Any(x => string.Equals(x.url, p.url, StringComparison.OrdinalIgnoreCase))) { Toast("Already on the start page", null, null); return; }
            if (pins.Count >= MaxPins) { Toast("The start page holds 12 sites. Remove one there first", null, null); return; }
            pins.Add(p);
            WritePins(pins);
            Log.Info("Pinned to the start page: " + HostOf(p.url));
            Toast("Pinned to the start page", null, null);
            PushHome(null);
        }
    }
}
