using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Sidearm
{
    /// <summary>Milestone 2: ad blocking, cosmetic hiding, reader view, fog, dark mode, the page panel and the settings page.</summary>
    internal sealed partial class MainForm
    {
        string readerJs = "", readabilityJs = "";
        FileSystemWatcher settingsWatcher;
        readonly Timer blockedPushTimer = new Timer { Interval = 600 };
        readonly Timer settingsReloadTimer = new Timer { Interval = 400 };

        void InitPages()
        {
            try
            {
                readabilityJs = File.ReadAllText(Path.Combine(Program.UiDir, "vendor", "Readability.js"));
                readerJs = File.ReadAllText(Path.Combine(Program.UiDir, "reader.js"));
            }
            catch (Exception ex) { Log.Error("Reader scripts missing", ex); }

            blockedPushTimer.Tick += (s, e) => { blockedPushTimer.Stop(); PushTabs(); };
            settingsReloadTimer.Tick += (s, e) => { settingsReloadTimer.Stop(); ReloadSettingsFromDisk(); };
            Adblock.Changed += () => { try { BeginInvoke(new Action(() => { PushTabs(); PushSettingsSnapshot(); })); } catch (Exception) { } };

            try
            {
                settingsWatcher = new FileSystemWatcher(Program.DataDir, "settings.json")
                {
                    NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.FileName | NotifyFilters.Size
                };
                FileSystemEventHandler h = (s, e) => { try { BeginInvoke(new Action(() => { settingsReloadTimer.Stop(); settingsReloadTimer.Start(); })); } catch (Exception) { } };
                settingsWatcher.Changed += h;
                settingsWatcher.Created += h;
                settingsWatcher.Renamed += (s, e) => h(s, e);
                settingsWatcher.EnableRaisingEvents = true;
            }
            catch (Exception ex) { Log.Error("Settings watcher", ex); }
        }

        // ───────────────────────── per page setup ─────────────────────────

        void HookPage(CoreWebView2 core, Tab tab)
        {
            TraceDevTools(core, "a tab");
            try
            {
                core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All, CoreWebView2WebResourceRequestSourceKinds.All);
            }
            catch (Exception)
            {
                core.AddWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All);
            }
            core.WebResourceRequested += (s, e) => OnResourceRequested(tab, e);
        }

        /// <summary>A new page is starting in this tab (not a frame inside it).</summary>
        void OnMainNavigation(Tab tab, string uri)
        {
            int hash = uri.IndexOf('#');
            tab.MainNavUri = hash >= 0 ? uri.Substring(0, hash) : uri;
            tab.PageHost = Adblock.HostOf(uri);
            tab.Blocked = 0;
            tab.CosmeticSent.Clear();
            tab.NavStart = System.Diagnostics.Stopwatch.GetTimestamp();
            tab.FilterTicks = 0; tab.Requests = 0; tab.LoadMs = 0; tab.Lang = "";
            tab.InPlace = false; tab.TrBatches = 0; tab.HasVideo = false;
            tab.AdsAllowed = Sites.Get(tab.PageHost).allowAds;
        }

        bool ownBlockLogged;

        void OnResourceRequested(Tab tab, CoreWebView2WebResourceRequestedEventArgs e)
        {
            long t0 = System.Diagnostics.Stopwatch.GetTimestamp();
            try
            {
                // 0.9.8: a web page may load Sidearm's fonts (the look-up card, the reader) and nothing else of ours:
                // not the start page or the settings page in a frame
                string uri = e.Request.Uri ?? "";
                if (tab.PageHost != Host && uri.StartsWith(UiOrigin, StringComparison.OrdinalIgnoreCase)
                    && !uri.StartsWith(UiOrigin + "fonts/", StringComparison.OrdinalIgnoreCase))
                {
                    e.Response = env.CreateWebResourceResponse(null, 403, "Blocked by Sidearm", "");
                    if (!ownBlockLogged) { ownBlockLogged = true; Log.Info("Kept Sidearm's own pages away from " + tab.PageHost + ": " + uri.Substring(UiOrigin.Length)); }
                    return;
                }
                CheckRequest(tab, e);
            }
            finally { tab.FilterTicks += System.Diagnostics.Stopwatch.GetTimestamp() - t0; tab.Requests++; }
        }

        void CheckRequest(Tab tab, CoreWebView2WebResourceRequestedEventArgs e)
        {
            var engine = Adblock.Engine;
            if (engine == null || !S.adblock || UblockOn || tab.AdsAllowed || string.IsNullOrEmpty(tab.PageHost) || tab.PageHost == Host) return;
            string uri = e.Request.Uri;
            if (!(uri.StartsWith("https://", StringComparison.Ordinal) || uri.StartsWith("http://", StringComparison.Ordinal))) return;
            int type = MapType(e.ResourceContext);
            if (type == FilterEngine.Document)
            {
                if (uri == tab.MainNavUri || uri.StartsWith(tab.MainNavUri + "#", StringComparison.Ordinal)) return; // never the page itself
                type = FilterEngine.Subdocument;
            }
            string why;
            if (!engine.ShouldBlock(uri, Adblock.HostOf(uri), tab.PageHost, type, out why)) return;
            e.Response = env.CreateWebResourceResponse(null, 403, "Blocked by Sidearm", "");
            tab.Blocked++;
            if (tab == active && !blockedPushTimer.Enabled) blockedPushTimer.Start();
        }

        static int MapType(CoreWebView2WebResourceContext c)
        {
            switch (c)
            {
                case CoreWebView2WebResourceContext.Document: return FilterEngine.Document;
                case CoreWebView2WebResourceContext.Stylesheet: return FilterEngine.Stylesheet;
                case CoreWebView2WebResourceContext.Image: return FilterEngine.Image;
                case CoreWebView2WebResourceContext.Media: return FilterEngine.Media;
                case CoreWebView2WebResourceContext.Font: return FilterEngine.Font;
                case CoreWebView2WebResourceContext.Script: return FilterEngine.Script;
                case CoreWebView2WebResourceContext.XmlHttpRequest:
                case CoreWebView2WebResourceContext.Fetch:
                case CoreWebView2WebResourceContext.EventSource: return FilterEngine.Xhr;
                case CoreWebView2WebResourceContext.Websocket: return FilterEngine.Websocket;
                case CoreWebView2WebResourceContext.Ping:
                case CoreWebView2WebResourceContext.CspViolationReport: return FilterEngine.Ping;
                default: return FilterEngine.Other;
            }
        }

        /// <summary>The page lists the classes and ids it uses; answer with the hiding rules that apply.</summary>
        void OnCosmeticRequest(Tab tab, Dictionary<string, object> m)
        {
            var engine = Adblock.Engine;
            if (engine == null || !S.adblock || UblockOn || tab.AdsAllowed || string.IsNullOrEmpty(tab.PageHost)) return;
            var keys = new List<string>();
            object raw;
            if (m.TryGetValue("keys", out raw) && raw is System.Collections.IEnumerable && !(raw is string))
                foreach (var k in (System.Collections.IEnumerable)raw)
                {
                    var s = k as string;
                    if (s != null && s.Length < 120) keys.Add(s);
                    if (keys.Count >= 8000) break;
                }
            var selectors = engine.CosmeticFor(tab.PageHost, keys, Json.Bool(m, "first"));
            var fresh = new List<string>();
            foreach (var s in selectors) if (tab.CosmeticSent.Add(s)) fresh.Add(s);
            if (fresh.Count > 0) PostToContent(tab, new { t = "cosmetic-css", selectors = fresh });
        }

        // ───────────────────────── reader, fog, dark ─────────────────────────

        bool IsWebPage(Tab t)
        {
            return t != null && t.View != null && t.View.CoreWebView2 != null && !t.IsNewTab && IsWebUrl(t.Url);
        }

        async void ToggleReader(Tab tab)
        {
            if (!IsWebPage(tab)) { Toast("Reader view works on web pages", null, null); return; }
            try
            {
                var prefs = Json.Serialize(new { size = Sites.Get(tab.PageHost).readerSize, dict = Lang.Code == "en" ? null : Lang.Page });
                string js = "(function(){window.__sidearmReaderPrefs=" + prefs + ";\n" + readabilityJs + "\n" + readerJs + "\n})();";
                await tab.View.CoreWebView2.ExecuteScriptAsync(js);
            }
            catch (Exception ex) { Log.Error("Reader", ex); }
        }

        void ClearFog(Tab tab)
        {
            if (!IsWebPage(tab)) return;
            PostToContent(tab, new { t = "fog" });
        }

        /// <summary>The site a page belongs to; a translated page belongs to the site it came from.</summary>
        string SiteHostOf(Tab t) { return IsTranslated(t.Url) ? HostOf(OriginalOf(t.Url)) : t.PageHost; }

        void SetSiteOption(string op, bool on)
        {
            if (!IsWebPage(active)) return;
            string host = SiteHostOf(active);
            switch (op)
            {
                case "trAuto":
                    Sites.Update(host, s => s.autoTranslate = on);
                    if (on && !IsTranslated(active.Url)) ToggleTranslate(active);
                    break;
                case "ads":
                    Sites.Update(host, s => s.allowAds = !on);
                    active.AdsAllowed = !on;
                    Toast(on ? "Blocking ads on " + Sites.Key(host) + " again; reloading" : "Ads allowed on " + Sites.Key(host) + "; reloading", null, null);
                    try { active.View.CoreWebView2.Reload(); } catch (Exception) { }
                    break;
                case "fogAuto":
                    Sites.Update(host, s => s.autoFog = on);
                    if (on) ClearFog(active);
                    break;
                case "dark":
                    Sites.Update(host, s => s.forceDark = on);
                    PostToContent(active, new { t = "dark", on = on });
                    break;
                case "lookup":
                    Sites.Update(host, s => s.noLookup = !on);
                    break;
            }
            RefreshInjection();
            PushTabs();
        }

        object PageInfo()
        {
            if (!IsWebPage(active)) return new { web = false };
            string shost = SiteHostOf(active);
            var site = Sites.Get(shost);
            return new
            {
                web = true,
                site = Sites.Key(shost),
                translated = IsTranslated(active.Url) || active.InPlace,
                inPlace = active.InPlace || S.translateMode == "inplace",
                ublock = UblockOn,
                video = active.HasVideo || IsVideoSite(active.Url),
                lang = active.Lang ?? "",
                trTo = S.translateTo,
                trAuto = site.autoTranslate,
                loadMs = active.LoadMs,
                filterMs = Math.Round(TicksToMs(active.FilterTicks), 1),
                requests = active.Requests,
                host = active.PageHost,
                blocked = active.Blocked,
                adblock = S.adblock && (Adblock.Engine != null || UblockOn),
                ads = !site.allowAds,
                fogAuto = site.autoFog,
                dark = site.forceDark,
                lookup = S.lookup && !site.noLookup
            };
        }

        // ───────────────────────── the injected page script ─────────────────────────

        string onAccentTmp;

        string InjectScript(string soft)
        {
            var cfg = Json.Serialize(new
            {
                key = pageKey, // 0.9.8: what the page script signs its messages with (see OnContentMessage)
                lookup = S.lookup,
                ytmLook = S.ytmLook, ytmShell = ShellCfg(), motion = MotionLevel, miniOn = miniOn, // 1.0: ui/ytm.js
                soft = soft, // 1.0: MainForm.Hdr.cs
                ytAds = S.youtubeAds && S.adblock && !UblockOn,
                dbl = S.lookupOnDoubleClick,
                adblock = S.adblock,
                theme = ThemeName, skin = skin,
                middleGlance = S.middleClickGlance,
                accent = ReadableAccent(out onAccentTmp),
                onAccent = onAccentTmp,
                aiName = AiName,
                browserName = BrowserName,
                gestures = S.gestures ? S.GestureMap() : null,
                myGestures = S.gestures ? MyGesturesForPages() : null,
                joy = JoyCfg(),
                player = PlayerCfg(),
                media = MediaCfg(),
                trail = TrailCfg(),
                selColor = S.selectColor ?? "",
                ravenTitle = RavenTitle,
                dict = Lang.Code == "en" ? null : Lang.Page,
                fontBase = UiOrigin + "fonts/",
                dark = Sites.Where(x => x.forceDark),
                fog = Sites.Where(x => x.autoFog),
                noLookup = Sites.Where(x => x.noLookup)
            });
            return injectJs.Replace("/*SIDEARM_CFG*/{}", cfg).Replace("/*SIDEARM_SHAPES*/", shapesJs).Replace("/*SIDEARM_TRAIL*/", trailJs).Replace("/*SIDEARM_YTM*/", ytmJs).Replace("/*SIDEARM_PLAYER*/", playerJs).Replace("/*SIDEARM_STRIKE*/", strikeJs);
        }

        /// <summary>0.9.5: the joystick's settings for the pages.</summary>
        object JoyCfg() { return new { on = S.joystick, speed = S.joystickSpeed, key = S.joystickKey ?? "" }; }

        /// <summary>1.0: how a gesture's line looks: its look, your second color, how much moves.</summary>
        object TrailCfg() { return new { look = S.gestureTrail, color2 = S.accent2 ?? "", motion = MotionLevel }; }

        /// <summary>Your own gestures as the pages use them: name, action and the 32 points.</summary>
        List<object> MyGesturesForPages()
        {
            var list = new List<object>();
            var arr = Json.ParseAny(S.myGestures ?? "") as object[];
            if (arr != null) foreach (var o in arr) { var d = o as Dictionary<string, object>; if (d != null) list.Add(d); }
            return list;
        }

        /// <summary>Settings changed: future pages get the new script, open pages get the new config now.</summary>
        async void RefreshInjection()
        {
            foreach (var t in tabs.ToList())
            {
                if (t.View == null || t.View.CoreWebView2 == null) continue;
                try
                {
                    var core = t.View.CoreWebView2;
                    if (t.InjectId != null) core.RemoveScriptToExecuteOnDocumentCreated(t.InjectId);
                    t.InjectId = await core.AddScriptToExecuteOnDocumentCreatedAsync(InjectScript(t.Soft));
                    var site = Sites.Get(t.PageHost);
                    PostToContent(t, new { t = "cfg", lookup = S.lookup && !site.noLookup, siteOff = S.lookup && site.noLookup, dbl = S.lookupOnDoubleClick, gestures = S.gestures ? S.GestureMap() : null,
                        myGestures = S.gestures ? MyGesturesForPages() : null, joy = JoyCfg(), trail = TrailCfg(), selColor = S.selectColor ?? "", media = MediaCfg() });
                }
                catch (Exception ex) { Log.Error("Refresh injection", ex); }
            }
        }

        // ───────────────────────── settings page ─────────────────────────

        public void OpenSettingsPage()
        {
            var existing = tabs.FirstOrDefault(t => (t.Url ?? "").StartsWith(UiOrigin + "settings.html", StringComparison.OrdinalIgnoreCase));
            if (!Visible) Draw();
            if (existing != null) Forget(ActivateTab(existing, true));
            else Navigate(UiOrigin + "settings.html", true);
        }

        static bool IsTrustedPage(string source)
        {
            return source != null && source.StartsWith(UiOrigin + "settings.html", StringComparison.OrdinalIgnoreCase);
        }

        async void OnSettingsMessage(Tab tab, Dictionary<string, object> m)
        {
            string t = Json.Str(m, "t");
            try
            {
                switch (t)
                {
                    case "settings-get":
                        break;
                    case "settings-set":
                        string key = Json.Str(m, "key");
                        object value; m.TryGetValue("value", out value);
                        if (S.Set(key, value)) { ApplySetting(key); S.Save(); }
                        break;
                    case "settings-bangs":
                        object raw; m.TryGetValue("bangs", out raw);
                        var dict = raw as Dictionary<string, object>;
                        if (dict != null)
                        {
                            var bangs = new Dictionary<string, Bang>();
                            foreach (var kv in dict)
                            {
                                var b = kv.Value as Dictionary<string, object>;
                                string k = PrefixKey(kv.Key);
                                string url = CleanText(Json.Str(b, "url"));
                                if (k == null || url.Length == 0 || !url.Contains("{q}") || !IsWebUrl(url.Replace("{q}", "x").Replace("{tl}", "uk").Replace("{sl}", "en")))
                                {
                                    Log.Info("Prefix refused: " + Trim(kv.Key ?? "", 20) + " → " + Trim(url, 60));
                                    continue;
                                }
                                string name = CleanText(Json.Str(b, "name"));
                                bangs[k] = new Bang(name.Length > 0 ? name : k, url);
                            }
                            S.bangs = bangs;
                            S.Save();
                            SendInit();
                        }
                        break;
                    case "settings-action":
                        await SettingsAction(tab, Json.Str(m, "name"), m);
                        break;
                }
            }
            catch (Exception ex) { Log.Error("Settings page: " + t, ex); }
            PushSettingsSnapshot(tab); PushPanel();
        }

        async Task SettingsAction(Tab tab, string name, Dictionary<string, object> m)
        {
            string arg = Json.Str(m, "arg");
            switch (name)
            {
                case "updateFilters": Adblock.UpdateNow(true); break;
                case "updateCheck": CheckUpdatesNow(tab); break;
                case "updateNow": UpdateNow(); break;
                case "shortcutsAdd": MakeShortcuts(); break;
                case "shortcutsRemove": Shortcuts.RemoveBoth(); break;
                case "importWiki":
                    PostToContent(tab, new { t = "settings-msg", text = "Looking for Modern for Wikipedia…" });
                    string msg = await Extensions.Import(ui.CoreWebView2.Profile);
                    wikiStatusCache = await Extensions.Status(ui.CoreWebView2.Profile);
                    PostToContent(tab, new { t = "settings-msg", text = msg });
                    break;
                case "removeWiki":
                    await Extensions.RemoveExisting(ui.CoreWebView2.Profile);
                    wikiStatusCache = "Not installed";
                    PostToContent(tab, new { t = "settings-msg", text = "Removed Modern for Wikipedia." });
                    break;
                case "miniEditor": OpenMiniPanel(arg == "ytm" ? "ytm" : "mini"); break;
                case "openData":
                    try { Process.Start("explorer.exe", "\"" + Program.DataDir + "\""); } catch (Exception) { }
                    break;
                case "editJson": OpenSettingsFile(); break;
                case "autostart":
                    if (Json.Bool(m, "on") != IsAutostart()) ToggleAutostart();
                    break;
                case "resetSite":
                    Sites.Reset(arg);
                    foreach (var h in SiteZoom.Keys.Where(h => Sites.Key(h) == arg).ToList()) SiteZoom.Remove(h);
                    SaveSiteZoom();
                    RefreshInjection();
                    break;
                case "resetBangs":
                    S.bangs = Settings.DefaultBangs();
                    S.Save();
                    SendInit();
                    break;
                case "ublockUpdate":
                    await Ublock.Update(ui.CoreWebView2.Profile);
                    SyncUblock();
                    break;
                case "ravenAdd": OpenRaven(raven.Identity == null ? "list" : "add", null, null); break;
                case "ravenList": OpenRaven("list", null, null); break;
                case "ravenDelete": RavenDeleteEverything(); break;
                // 0.9.5: folders for screenshots and the download box
                case "pickShotFolder":
                case "pickDownloadFolder":
                {
                    bool shots = name == "pickShotFolder";
                    using (var dlg = new System.Windows.Forms.FolderBrowserDialog { ShowNewFolderButton = true, Description = Lang.T(shots ? "Where should screenshots and drawings go?" : "Where should the downloads go?") })
                    {
                        string cur = shots ? ShotDir : (S.downloadFolder ?? "");
                        if (cur.Length > 0 && System.IO.Directory.Exists(cur)) dlg.SelectedPath = cur;
                        if (dlg.ShowDialog(this) == System.Windows.Forms.DialogResult.OK && System.IO.Directory.Exists(dlg.SelectedPath))
                        {
                            if (shots) S.shotFolder = dlg.SelectedPath; else S.downloadFolder = dlg.SelectedPath;
                            S.Save();
                        }
                    }
                    PushSettingsSnapshot(tab);
                    break;
                }
                case "resetShotFolder": S.shotFolder = ""; S.Save(); PushSettingsSnapshot(tab); break;
                case "resetDownloadFolder": S.downloadFolder = ""; S.Save(); PushSettingsSnapshot(tab); break;
                case "openShotFolder":
                    try { System.IO.Directory.CreateDirectory(ShotDir); Process.Start("explorer.exe", "\"" + ShotDir + "\""); } catch (Exception) { }
                    break;
                case "ublockOpen":
                    if (UblockDashboard != null) Navigate(UblockDashboard, true);
                    break;
            }
        }

        void PushSettingsSnapshot() { PushSettingsSnapshot(null); PushPanel(); }

        async void PushSettingsSnapshot(Tab target)
        {
            var tab = target ?? tabs.FirstOrDefault(t => IsTrustedPage(t.Url) && t.View != null);
            if (tab == null) return;
            // Send what we know right away; the slow checks (scanning browser profiles) run in the background
            PostToContent(tab, SettingsSnapshot());
            if (!wikiScanned)
            {
                wikiScanned = true;
                wikiFoundCache = await Task.Run(() => WikiSource());
                PostToContent(tab, SettingsSnapshot());
            }
            try
            {
                if (ui != null && ui.CoreWebView2 != null)
                {
                    string status = await Extensions.Status(ui.CoreWebView2.Profile);
                    if (status != wikiStatusCache) { wikiStatusCache = status; PostToContent(tab, SettingsSnapshot()); }
                }
            }
            catch (Exception) { }
        }

        bool wikiScanned;
        string wikiFoundCache, wikiStatusCache = "Checking…";

        object SettingsSnapshot()
        {
            // one row per site: its page-panel choices plus any remembered zoom
            var zoomBySite = new Dictionary<string, double>();
            foreach (var kv in SiteZoom)
                if (Math.Abs(kv.Value - 1.0) > 0.01) zoomBySite[Sites.Key(kv.Key)] = Math.Round(kv.Value * 100);
            var keys = new HashSet<string>(Sites.All.Select(kv => kv.Key));
            keys.UnionWith(zoomBySite.Keys);
            var sites = new Dictionary<string, object>();
            foreach (var key in keys.OrderBy(k => k))
            {
                var ss = Sites.Get(key);
                double z; zoomBySite.TryGetValue(key, out z);
                sites[key] = new { ss.allowAds, ss.autoFog, ss.forceDark, ss.noLookup, ss.autoTranslate, ss.noPlayer, zoom = z };
            }
            return new
            {
                t = "settings",
                s = S,
                version = Program.ShownVersion,
                autostart = IsAutostart(),
                filters = UblockOn ? "uBlock Origin Lite is blocking, inside the engine" : Adblock.Status,
                ublock = Ublock.Status,
                ublockOn = UblockOn,
                quickKeyOk = quickKeyOk || !S.quickBar,
                rates = Rates.Uah == null ? "Not downloaded yet" : (Rates.Source == "NBU" ? "National Bank of Ukraine, " : "open.er-api.com, ") + Rates.Date,
                wiki = wikiStatusCache,
                wikiFound = wikiFoundCache,
                browser = BrowserInfo(),
                dataDir = Program.DataDir,
                update = UpdateInfo(),
                raven = new { on = S.raven, online = ravenOnline, ready = RavenReady, title = RavenTitle, friends = raven == null ? 0 : raven.Friends.Count(f => f.status == "friend"), requests = raven == null ? 0 : raven.Friends.Count(f => f.status == "request"), key = raven != null && raven.Identity != null ? Json.Str(raven.Identity, "key") : "" },
                shortcuts = new { desktop = Shortcuts.State(Shortcuts.DesktopPath), start = Shortcuts.State(Shortcuts.StartMenuPath) },
                folders = new { shots = ShortPath(ShotDir), downloads = (S.downloadFolder ?? "").Length > 0 ? ShortPath(S.downloadFolder) : "Downloads\\<site>" },
                hdr = HdrView(),
                drawings = DrawStore.List().Count,
                sites = sites
            };
        }

        static string WikiSource()
        {
            try { string from; bool ff; return Extensions.Find(out from, out ff) != null ? from : null; }
            catch (Exception) { return null; }
        }

        /// <summary>Side effects of one setting changing.</summary>
        void ApplySetting(string key)
        {
            switch (key)
            {
                case null:
                    foreach (var k in new[] { "hotkey", "opacity", "uiScale", "preferDark", "pinned", "searchUrl", "lookup", "theme", "tabsPosition" }) ApplySetting(k);
                    break;
                case "hotkey":
                    RegisterHotkey();
                    if (tray != null) { tray.Text = TrayName + S.hotkey; tray.ContextMenuStrip = BuildTrayMenu(); }
                    if (!hotkeyOk) Toast(S.hotkey + " is taken by another app", null, null);
                    break;
                case "opacity":
                    Opacity = Math.Max(0.3, Math.Min(1, S.opacity));
                    ApplyHdr();
                    break;
                case "uiScale":
                    if (ui != null && ui.CoreWebView2 != null) ui.ZoomFactor = S.uiScale;
                    if (tabsView != null && tabsView.CoreWebView2 != null) tabsView.ZoomFactor = S.uiScale;
                    break;
                case "preferDark":
                    ApplyColorScheme();
                    break;
                case "pinned":
                    SetPinned(S.pinned);
                    break;
                case "searchUrl": case "maxTabs":
                    SendInit();
                    break;
                case "theme":
                    ApplyTheme();
                    RefreshInjection();
                    break;
                case "tabsPosition":
                    ApplyTabsPosition();
                    SendInit();
                    break;
                case "sendTo": case "browserPath": case "aiProvider":
                    exeCache.Clear();
                    SendInit();
                    RefreshInjection();
                    break;
                case "accent": case "accent2": case "tint": case "grain": case "tone": case "paper": case "wash":
                    ApplyTheme(); // frame, border, strip, open pages and their look-up cards
                    RefreshInjection();
                    break;
                case "language":
                    Lang.Load(S.language);
                    Rates.SetInternational(S.language != "uk"); // 0.9.8: the NBU for Ukrainian, the international rate for English
                    if (tray != null) tray.ContextMenuStrip = BuildTrayMenu();
                    SendInit(); // the strip saves the new language and reloads itself
                    RefreshInjection();
                    ReloadOwnPagesSoon();
                    break;
                case "translateTo": case "autoTranslate": case "neverTranslate":
                    PushTabs();
                    break;
                case "quickBar": case "quickHotkey":
                    RegisterQuickHotkey();
                    if (S.quickBar && !quickKeyOk) Toast(S.quickHotkey + " is taken by another app", null, null);
                    if (!S.quickBar) DropQuick();
                    SendInit();
                    break;
                case "quickPosition": case "currency":
                    SendInit();
                    if (key == "currency") PushToHome(HomeRates(), null);
                    break;
                case "translateMode":
                    PushTabs();
                    break;
                case "blocker":
                    SyncUblock();
                    RefreshInjection();
                    break;
                case "spareTab":
                    if (S.spareTab) PrepareSpareSoon(); else DropSpare();
                    break;
                case "adblock":
                    if (S.blocker == "ublock" || Ublock.Loaded) SyncUblock();
                    RefreshInjection();
                    PushTabs();
                    break;
                case "lookup": case "lookupOnDoubleClick": case "middleClickGlance": case "youtubeAds":
                case "gestures": case "gestureLeft": case "gestureRight": case "gestureUp": case "gestureDown":
                case "gestureUpDown": case "gestureDownRight": case "gestureDownLeft":
                case "gestureCircle": case "gestureCircleBack": case "gestureSquare": case "gestureTriangle": case "gestureCheck":
                case "gestureZ": case "gestureZigzag": case "myGestures": case "gestureTrail":
                case "joystick": case "joystickSpeed": case "joystickKey": case "selectColor":
                    RefreshInjection();
                    PushTabs();
                    break;
                case "ghostHotkey":
                    RegisterGhostHotkey(Visible);
                    if (trayGhost != null) trayGhost.Text = Lang.T("Ghost mode  (" + S.ghostHotkey + ")");
                    if (Visible && !ghostKeyOk) Toast(S.ghostHotkey + " is taken by another app", null, null);
                    SendInit();
                    break;
                case "screens": case "motion": case "island": case "islandAnim": case "islandAnimRaven": case "islandAnimShot": case "islandAnimDownload": case "islandAnimCopied": case "islandAnimTimer":
                    SendInit(); // the strip saves it, and the open start pages and settings follow (look.js)
                    if (key == "screens") { RefreshInjection(); PushPlayer(); }
                    if (key == "motion") { RefreshInjection(); PushPlayer(); PushYtm(); foreach (var w in Minis()) { w.Motion = MotionLevel; w.Apply(); } }
                    break;
                case "ytmLook":
                    foreach (var y in EveryTab.Where(IsYtm)) { y.ZoomHost = null; ApplySiteZoom(y); }
                    RefreshInjection();
                    PushYtm();
                    break;
                case "shForm": case "shBack": case "shShape": case "shSide": case "shCenter": case "shInk": case "shPaper": case "shDisc": case "shVinyl": case "shSeek": case "shHide": case "shSize": case "shKeys":
                case "kinoForm": case "kinoScr": case "kinoSub": case "kinoVelvet": case "kinoGap": case "kinoLight": case "aimForm": case "aimSee": case "aimRet": case "aimRcol": case "aimRad": case "aimGls": case "aimGap": case "aimSub": case "aimSway": case "aimAwn": case "deckForm": case "deckBody": case "deckBoom": case "deckTable": case "deckShell": case "deckLab": case "deckVfd": case "deckSub": case "deckGap":
                    RefreshInjection(); PushYtm();
                    break;
                case "miniLook": case "miniSubs": case "miniPulse": case "miniArc":
                    if (key == "miniLook") ApplyMiniLook(); else { UpdateMini(); PushYtm(); }
                    break;
                case "miniForm": case "miniWax": case "miniShow": case "miniSide": case "miniDisc": case "miniEdge":
                    if (mini != null) SetRecord(mini);
                    break;
                case "subsForm": case "subsTone": case "subsInk": case "subsFont": case "subsAlign": case "subsRows": case "subsFill": case "subsTr": case "subsGap": case "subsMain": case "subsSize":
                    MiniPlayer sw; if (miniExtras.TryGetValue("subs", out sw)) sw.SetPill(S.Style("subs"));
                    if (mini != null && mini.Model.Look == "subs") mini.SetPill(S.Style("subs"));
                    if (key == "subsTr") UpdateMini();
                    break;
                case "subsHit": if (mini != null && S.miniLook == "subs") SetMiniGhost(S.subsHit == "game", true); break;
                case "pillForm": case "pillTone": case "pillSeek": case "pillEnd": case "pillMain": case "pillMore": case "pillBig": case "pillEdge": case "pillLine": case "pillNext": case "pillSize":
                case "casForm": case "casShell": case "casLabel": case "casWin": case "casDarkKeys": case "casSound": case "casMain": case "casSize":
                case "markForm": case "markTone": case "markPeek": case "markPaper": case "markSay": case "markMain": case "markNotes": case "markSize":
                case "cmpForm": case "cmpTone": case "cmpPaper": case "cmpBody": case "cmpRing": case "cmpFace": case "cmpTurn": case "cmpMain": case "cmpCube": case "cmpW": case "cmpH": case "cmpSize":
                case "arcForm": case "arcTone": case "arcSeek": case "arcRest": case "arcClock": case "arcRim": case "arcRight": case "arcCap": case "arcMain": case "arcSize":
                case "pulseForm": case "pulseBar": case "pulseWire": case "pulseOrb": case "pulseInk": case "pulseEdge": case "pulseWhen": case "pulseDial": case "pulseCase": case "pulseTone": case "pulseSay": case "pulsePower": case "pulseLong": case "pulseMain": case "pulseSize":
                    foreach (var x in miniExtras) if (x.Key != "subs") x.Value.SetPill(S.Style(x.Key));
                    if (key.StartsWith("arc", StringComparison.Ordinal)) { PushYtm(); RegisterArc(); }
                    goto case "stripForm";
                case "stripForm": case "stripTone": case "stripSeek": case "stripText": case "stripRound": case "stripTime": case "stripThin": case "stripMain": case "stripMore": case "stripWide": case "stripSize":
                case "earForm": case "earOut": case "earTone": case "earSeek": case "earIdle": case "earWind": case "earPeek": case "earKeys": case "earMain": case "earMore": case "earSize":
                    if (mini != null && mini.Model.Steps) { mini.SetPill(S.Style(mini.Model.Look)); if (WantThumbs) LoadThumbs(); }
                    break;
                case "arcHotkey": RegisterArc(); break;
                case "playerOn": case "playerCover": case "playerEven": RefreshInjection(); PushPlayer(); break;
                case "mediaGuard": case "mediaSmooth": RefreshInjection(); break;
                case "pauseHotkey":
                    RegisterPauseKey();
                    if (S.pauseHotkey.Length > 0 && NowPlaying != null && !pauseKeyOk) Toast(S.pauseHotkey + " is taken by another app", null, null);
                    break;
                case "back10Hotkey":
                    RegisterBack10();
                    if (S.back10Hotkey.Length > 0 && NowPlaying != null && !back10Ok) Toast(S.back10Hotkey + " is taken by another app", null, null);
                    break;
                case "miniPin":
                    foreach (var w in Minis()) w.SetPin(S.miniPin);
                    break;
                case "hdrSoft": case "hdrLevel": case "hdrWhite":
                    ApplyHdr();
                    if (key == "hdrSoft") LookAtHdr();
                    break;
                case "sounds":
                    ApplySounds();
                    if (S.sounds) Sounds.Play("on");
                    break;
                case "soundVolume":
                    ApplySounds();
                    Sounds.Play("note"); // hear the new volume
                    break;
                case "ghostOpacity":
                    if (ghost) Opacity = Math.Max(0.2, Math.Min(0.9, S.ghostOpacity));
                    break;
                case "amnesia":
                    SaveSessionSoon();
                    break;
                case "raven":
                    if (S.raven) { Log.Info(RavenLog("on")); StartRavenIfOn(); } else StopRaven();
                    RefreshRavenUi();
                    break;
                case "callsign": case "avatar":
                    ProfileChangedSoon();
                    RefreshRavenUi();
                    break;
                case "ravenTabs": case "ravenHome": case "ravenName": case "quickReplies":
                    RefreshRavenUi();
                    break;
            }
        }

        /// <summary>After the strip has saved the new language, reload the start page and settings tabs so they redraw in it.</summary>
        async void ReloadOwnPagesSoon()
        {
            await Task.Delay(700);
            foreach (var t in tabs.Where(t => (t.Url ?? "").StartsWith(UiOrigin, StringComparison.OrdinalIgnoreCase) && t.View != null && t.View.CoreWebView2 != null))
                try { t.View.CoreWebView2.Reload(); } catch (Exception) { }
        }

        void ApplyColorScheme()
        {
            try
            {
                if (ui != null && ui.CoreWebView2 != null)
                    ui.CoreWebView2.Profile.PreferredColorScheme = S.preferDark ? CoreWebView2PreferredColorScheme.Dark : CoreWebView2PreferredColorScheme.Auto;
            }
            catch (Exception ex) { Log.Error("Color scheme", ex); }
        }

        /// <summary>settings.json was edited outside Sidearm: take the file's values instead of overwriting them.</summary>
        void ReloadSettingsFromDisk()
        {
            try
            {
                // 0.9.8: our own save is told by its text, not by "within 2 seconds of one": that rule also threw
                // away a real edit made right after Sidearm saved
                string onDisk = null;
                try { onDisk = File.ReadAllText(S.FilePath, System.Text.Encoding.UTF8); } catch (Exception) { }
                if (onDisk == null ? (DateTime.UtcNow - Settings.LastSelfSave).TotalSeconds < 2 : onDisk == Settings.LastSavedText) return;
                var fresh = Settings.Reload(S.FilePath);
                if (fresh == null)
                {
                    // 0.9.8: a typo in the file: keep what's in memory and leave the file for you to fix
                    Toast("settings.json has a mistake, so it wasn't applied. Fix it and save again", null, null);
                    return;
                }
                var changed = S.Differs(fresh);
                S.CopyFrom(fresh, false);
                ApplySetting(null);
                // 0.9.8: and the side effects of whatever else changed (the language, the other hotkeys, the blocker, Raven…)
                var done = new[] { "hotkey", "opacity", "uiScale", "preferDark", "pinned", "searchUrl", "lookup", "theme", "tabsPosition" };
                foreach (var key in changed)
                    if (Array.IndexOf(done, key) < 0)
                        try { ApplySetting(key); } catch (Exception ex) { Log.Error("Applying " + key, ex); }
                if (changed.Count > 0) Log.Info("settings.json: " + string.Join(", ", changed.Take(12)) + (changed.Count > 12 ? "…" : "") + " changed");
                SendInit();
                RefreshInjection();
                PushSettingsSnapshot();
                Toast("Settings file changed: applied", null, null);
                Log.Info("settings.json changed on disk, reloaded");
            }
            catch (Exception ex) { Log.Error("Reload settings", ex); }
        }
    }
}
