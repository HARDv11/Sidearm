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
    internal sealed class Tab
    {
        public int Id;
        public string Url = MainForm.NewTabUrl;
        public string Title = "New tab";
        public string Favicon = "";
        public bool Loading, Closed;
        public WebView2 View;
        public Task Creating;
        public DateTime LastActive = DateTime.UtcNow;
        public Timer SuspendTimer;
        public string Soft = "";          // 1.0: the curve that softens its light tones on an HDR monitor, "" = none (MainForm.Hdr.cs)
        public string InjectId;           // id of the page script, so it can be replaced when settings change
        public string MainNavUri = "", PageHost = "";
        public int Blocked;
        public bool AdsAllowed;
        public readonly HashSet<string> CosmeticSent = new HashSet<string>(StringComparer.Ordinal);
        public bool HomeWords;            // 1.0: a start page that shows the lyrics of what's playing
        public double ExpectZoom = 1.0;   // the last zoom Sidearm itself applied
        public bool IsGlance;
        public bool ForNewWindow;        // made for a page's new-window request: gets a fresh engine, never the spare
        public PageWindow Pop;           // 0.9: popped out into its own window (and off the strip)
        public bool HadView;             // 0.9: a view existed before (it was unloaded or the tab came back from the session)
        public string ZoomHost;           // site the current zoom belongs to
        public DateTime ZoomSettles = DateTime.MinValue; // 1.0: until then a zoom change is the engine's (a page just loaded), not yours
        public bool Muted, MuteKnown, MuteHinted, Audible, Waking; // Waking: told to play after a sleep, the sound is on its way
        public string Lang = "";          // the page's language, as it reported it
        public string NoAutoTranslate;    // you asked for the original of this address: don't translate it again
        public long NavStart, FilterTicks; // load timing (Stopwatch ticks)
        public int Requests, LoadMs;
        public bool InPlace;              // translated where it stands (Settings → Translation → In place)
        public int TrBatches;
        public bool HasVideo;             // the page played a video (offers Pop out)
        public MediaInfo Media;           // 1.0: what it plays (now-playing model), null when nothing
        public bool Station, Stay, Silent, LoudAnyway; // 1.0, ASMR: made by the station; never sleeps; silenced by ASMR mode; you gave its sound back meanwhile
        public DateTime LastCrash = DateTime.MinValue; // 0.9.8: when its page last crashed

        public bool IsNewTab { get { return Url == null || Url.StartsWith(MainForm.NewTabUrl, StringComparison.OrdinalIgnoreCase); } }
    }

    internal sealed class ClosedTab
    {
        public string Url, Title;
    }

    /// <summary>Up to five light tabs; background tabs fall asleep, the oldest is recycled at the cap.</summary>
    internal sealed partial class MainForm
    {
        readonly List<Tab> tabs = new List<Tab>();
        readonly List<ClosedTab> closed = new List<ClosedTab>();
        Tab active;
        int nextTabId;

        // ───────────────────────── session ─────────────────────────

        string SessionPath { get { return Path.Combine(Program.DataDir, "session.json"); } }

        void RestoreSession()
        {
            try
            {
                if (File.Exists(SessionPath))
                {
                    var d = Json.Parse(File.ReadAllText(SessionPath));
                    var list = d != null && d.ContainsKey("tabs") ? d["tabs"] as System.Collections.IEnumerable : null;
                    if (list != null)
                        foreach (var o in list)
                        {
                            var td = o as Dictionary<string, object>;
                            string url = Json.Str(td, "url");
                            if (string.IsNullOrEmpty(url) || !IsWebUrl(url) && !url.StartsWith(UiOrigin)) continue;
                            if (tabs.Count >= S.maxTabs) break;
                            tabs.Add(new Tab { Id = ++nextTabId, Url = url, Title = Json.Str(td, "title") ?? url });
                        }
                    int idx = (int)Json.Num(d, "active", 0);
                    if (tabs.Count > 0) active = tabs[Math.Max(0, Math.Min(idx, tabs.Count - 1))];
                }
            }
            catch (Exception ex) { Log.Error("Could not restore session", ex); }
            if (tabs.Count == 0) tabs.Add(new Tab { Id = ++nextTabId });
            if (active == null) active = tabs[0];
        }

        void SaveSessionSoon() { saveTimer.Stop(); saveTimer.Start(); }

        void SaveSession()
        {
            // never drawn this run, or the engine never started: the tabs were never loaded, so don't overwrite the saved ones
            if (initTask == null || (tabs.Count == 0 && !PoppedTabs.Any())) return;
            try
            {
                // amnesia keeps nothing between sessions
                // popped-out pages come back as tabs next time
                var list = S.amnesia ? new List<object>() : tabs.Concat(PoppedTabs).Select(t => (object)new { url = t.Url, title = t.Title }).ToList();
                string json = Json.Pretty(Json.Serialize(new { active = Math.Max(0, tabs.IndexOf(active)), tabs = list }));
                Files.WriteSafe(SessionPath, json);
            }
            catch (Exception ex) { Log.Error("Could not save session", ex); }
        }

        // ───────────────────────── tab operations ─────────────────────────

        Task<Tab> OpenTab(string url, bool activate, bool navigate) { return OpenTab(url, activate, navigate, false); }

        async Task<Tab> OpenTab(string url, bool activate, bool navigate, bool forNewWindow)
        {
            if (tabs.Count >= S.maxTabs)
            {
                // 0.9.8: a tab that's playing sound is never the one recycled
                var victim = tabs.Where(t => t != active && !KeepAwake(t)).OrderBy(t => t.LastActive).FirstOrDefault();
                if (victim != null)
                {
                    Log.Info("Recycled a tab at the " + S.maxTabs + "-tab cap: " + HostOf(victim.Url));
                    RemoveTab(victim, true);
                    Toast("Recycled “" + Trim(victim.Title, 32) + "” (" + S.maxTabs + "-tab cap)", "Bring back", "reopen");
                }
            }
            var tab = new Tab { Id = ++nextTabId, Url = url ?? NewTabUrl, Title = url == null || url == NewTabUrl ? "New tab" : url, ForNewWindow = forNewWindow };
            int at = active != null ? tabs.IndexOf(active) + 1 : tabs.Count;
            tabs.Insert(Math.Max(0, Math.Min(at, tabs.Count)), tab);
            PushTabs();
            if (activate) await ActivateTab(tab, navigate);
            else
            {
                tab.LastActive = DateTime.UtcNow.AddSeconds(-1);
                await EnsureView(tab, navigate);
                ScheduleSuspend(tab);
            }
            PushTabs();
            SaveSessionSoon();
            return tab;
        }

        async void NewTabAndFocus()
        {
            try
            {
                if (active != null && active.IsNewTab && active.View != null) { FocusBar(true); return; }
                await OpenTab(NewTabUrl, true, true);
                FocusBar(true);
            }
            catch (Exception ex) { Log.Error("New tab", ex); }
        }

        static async void Forget(Task t)
        {
            try { await t; } catch (Exception ex) { Log.Error("Background task", ex); }
        }

        async Task ActivateTab(Tab tab, bool navigate)
        {
            if (tab == null || tab.Closed) return;
            if (tab != active) { StopStrike(); CloseGlance(); }
            active = tab;
            tab.LastActive = DateTime.UtcNow;
            StopSuspendTimer(tab);
            PushTabs();
            await EnsureView(tab, navigate);
            if (active != tab || tab.View == null) return; // the user moved on while it loaded
            SetViewVisible(tab.View, true);
            tab.View.BringToFront();
            Resume(tab.View);
            KeepZoom(tab, "after waking");
            SetMemoryLow(tab, false);
            foreach (var other in tabs)
            {
                if (other == tab || other.View == null) continue;
                SetViewVisible(other.View, false);
                SetMemoryLow(other, !KeepAwake(other)); // background tabs give memory back straight away, unless they're playing
                bool asleep = other.View.CoreWebView2 != null && other.View.CoreWebView2.IsSuspended;
                if (!asleep && other.SuspendTimer == null) ScheduleSuspend(other);
            }
            if (fullscreen) SetFullscreen(false);
            PushTabs();
            SaveSessionSoon();
        }

        void CycleTab(int dir)
        {
            if (tabs.Count < 2 || active == null) return;
            int i = (tabs.IndexOf(active) + dir + tabs.Count) % tabs.Count;
            Forget(ActivateTab(tabs[i], true));
        }

        async void CloseTab(Tab tab, bool remember)
        {
            try
            {
                if (tab.Pop != null) { tab.Pop.Close(); return; } // a popped-out page closes with its window
                if (tabs.Count == 1)
                {
                    // Never zero tabs: the last one just goes back to the start page.
                    Remember(tab);
                    tab.Url = NewTabUrl; tab.Title = "New tab"; tab.Favicon = "";
                    if (tab.View != null && tab.View.CoreWebView2 != null) tab.View.CoreWebView2.Navigate(NewTabUrl);
                    PushTabs();
                    FocusBar(true);
                    return;
                }
                int idx = tabs.IndexOf(tab);
                RemoveTab(tab, remember);
                if (active == tab)
                {
                    active = null;
                    await ActivateTab(tabs[Math.Min(idx, tabs.Count - 1)], true);
                }
                PushTabs();
                SaveSessionSoon();
            }
            catch (Exception ex) { Log.Error("Close tab", ex); }
        }

        void RemoveTab(Tab tab, bool remember)
        {
            if (remember) Remember(tab);
            tabs.Remove(tab);
            tab.Closed = true;
            DisposeView(tab);
            if (tab == asmrTab) LostAsmrTab();
        }

        void Remember(Tab tab)
        {
            if (tab.IsNewTab) return;
            closed.Add(new ClosedTab { Url = tab.Url, Title = tab.Title });
            if (closed.Count > 20) closed.RemoveAt(0);
        }

        async void ReopenClosed()
        {
            try
            {
                if (closed.Count == 0) { Toast("No closed tabs to bring back", null, null); return; }
                var c = closed[closed.Count - 1];
                closed.RemoveAt(closed.Count - 1);
                var tab = await OpenTab(c.Url, true, true);
                tab.Title = c.Title;
                PushTabs();
            }
            catch (Exception ex) { Log.Error("Reopen", ex); }
        }

        void DisposeView(Tab tab)
        {
            StopSuspendTimer(tab);
            var v = tab.View;
            tab.View = null;
            tab.Loading = false;
            // the next view starts at 100%: forget which site's zoom was applied, or it won't be applied again
            tab.ZoomHost = null;
            tab.ExpectZoom = 1.0;
            ForgetMedia(tab);
            if (v == null) return;
            RetireView(v, Trim(tab.Title, 30));
        }

        void ScheduleSuspend(Tab tab)
        {
            StopSuspendTimer(tab);
            var timer = new Timer { Interval = Math.Max(5, S.backgroundTabSuspendSeconds) * 1000 };
            timer.Tick += async (s, e) =>
            {
                StopSuspendTimer(tab);
                if (tab == active || tab.View == null || tab.Closed) return;
                if (KeepAwake(tab)) { Log.Info("Background tab kept awake: playing audio (" + Trim(tab.Title, 40) + ")"); return; } // rescheduled when it goes quiet
                bool ok = await TrySuspend(tab.View);
                if (ok) Log.Info("Background tab asleep: " + Trim(tab.Title, 40));
            };
            tab.SuspendTimer = timer;
            timer.Start();
        }

        /// <summary>
        /// 0.9.8: a page you can hear (music, a video, a stream) is never put to sleep, unloaded or recycled,
        /// and keeps the normal memory level, so background music doesn't stutter or stop when Sidearm is holstered.
        /// A muted tab doesn't count: nobody is listening to it. 1.0: ASMR mode's tab (Stay) is kept even while it's paused.
        /// </summary>
        static bool KeepAwake(Tab tab)
        {
            return tab != null && !tab.Closed && (tab.Audible && !tab.Muted && !tab.Silent || tab.Waking || tab.Stay);
        }

        static void StopSuspendTimer(Tab tab)
        {
            if (tab.SuspendTimer == null) return;
            tab.SuspendTimer.Stop();
            tab.SuspendTimer.Dispose();
            tab.SuspendTimer = null;
        }

        void OnTabMessage(Dictionary<string, object> m)
        {
            string op = Json.Str(m, "op");
            int id = (int)Json.Num(m, "id", -1);
            var tab = tabs.FirstOrDefault(t => t.Id == id);
            switch (op)
            {
                case "activate": if (tab != null) Forget(ActivateTab(tab, true)); break;
                case "close": if (tab != null) CloseTab(tab, true); break;
                case "new": NewTabAndFocus(); break;
                case "home": GoHome(); break;
                case "reopen": ReopenClosed(); break;
                case "cycle": CycleTab((int)Json.Num(m, "dir", 1)); break;
                case "move":
                    int to = (int)Json.Num(m, "to", -1);
                    if (tab != null && to >= 0 && to < tabs.Count)
                    {
                        tabs.Remove(tab);
                        tabs.Insert(to, tab);
                        PushTabs();
                        SaveSessionSoon();
                    }
                    break;
            }
        }

        void OnNavMessage(string op)
        {
            var core = active != null && active.View != null ? active.View.CoreWebView2 : null;
            if (core == null) return;
            try
            {
                if (op == "back" && core.CanGoBack) core.GoBack();
                else if (op == "forward" && core.CanGoForward) core.GoForward();
                else if (op == "reload") core.Reload();
                else if (op == "stop") core.Stop();
            }
            catch (Exception ex) { Log.Error("Nav " + op, ex); }
        }

        async void Navigate(string url, bool newTab)
        {
            try
            {
                if (string.IsNullOrEmpty(url) || !(IsWebUrl(url) || url.StartsWith(UiOrigin, StringComparison.OrdinalIgnoreCase) || IsUblockPage(url)))
                {
                    Log.Info("Refused to navigate to " + url);
                    return;
                }
                if (url.StartsWith(UiOrigin + "ai?q=", StringComparison.OrdinalIgnoreCase))
                {
                    // the "a" prefix: whichever AI you picked in Settings
                    OpenAI(Uri.UnescapeDataString(url.Substring((UiOrigin + "ai?q=").Length).Replace('+', ' ')));
                    return;
                }
                if (url.StartsWith("https://claude.ai/", StringComparison.OrdinalIgnoreCase) && S.claudeOpenIn != "tab")
                {
                    // claude://claude.ai/new?q=… opens a new chat in the Claude desktop app with the text prefilled (not sent)
                    string target = S.claudeOpenIn == "app" ? "claude://" + url.Substring("https://".Length) : url;
                    try { Process.Start(target); Holster(); return; }
                    catch (Exception ex) { Log.Error("Open Claude (" + S.claudeOpenIn + "), falling back to a tab", ex); }
                }
                if (newTab || active == null)
                {
                    await OpenTab(url, true, true);
                }
                else
                {
                    var tab = active;
                    tab.Url = url;
                    if (tab.View == null) await EnsureView(tab, true);
                    else if (tab.View.CoreWebView2 != null) tab.View.CoreWebView2.Navigate(url);
                }
                if (active != null && active.View != null) active.View.Focus();
            }
            catch (Exception ex) { Log.Error("Navigate", ex); }
        }

        /// <summary>
        /// 0.9.8: text pasted from a chat or a web page can carry characters nobody sees (zero-width space, joiners,
        /// a byte-order mark, a soft hyphen) and no-break spaces. They're dropped, and a no-break space counts as a space.
        /// </summary>
        internal static string CleanText(string s)
        {
            if (string.IsNullOrEmpty(s)) return "";
            var sb = new System.Text.StringBuilder(s.Length);
            foreach (char c in s)
            {
                if (c == '\u200B' || c == '\u200C' || c == '\u200D' || c == '\u200E' || c == '\u200F' || c == '\u2060' || c == '\uFEFF' || c == '\u00AD') continue;
                sb.Append(c == '\u00A0' || c == '\u202F' || c == '\u2007' ? ' ' : c);
            }
            return sb.ToString().Trim();
        }

        /// <summary>
        /// 0.9.8: a prefix is any 1–12 characters without a space: letters in any alphabet, digits, symbols, emoji
        /// ("yt", "ютуб", "♪", "c#"). A leading "!" is dropped, as you'd type it. Null when it can't be a prefix.
        /// </summary>
        internal static string PrefixKey(string raw)
        {
            string k = CleanText(raw).ToLowerInvariant().TrimStart('!');
            if (k.Length == 0) return null;
            foreach (char c in k) if (char.IsWhiteSpace(c) || char.IsControl(c)) return null;
            if (new System.Globalization.StringInfo(k).LengthInTextElements > 12) return null;
            return k;
        }

        static bool IsWebUrl(string url)
        {
            Uri u;
            return Uri.TryCreate(url, UriKind.Absolute, out u) && (u.Scheme == Uri.UriSchemeHttp || u.Scheme == Uri.UriSchemeHttps);
        }

        // ───────────────────────── web views for tabs ─────────────────────────

        async Task EnsureView(Tab tab, bool navigate)
        {
            if (tab.View != null || tab.Closed) return;
            if (tab.Creating == null) tab.Creating = CreateView(tab, navigate);
            try { await tab.Creating; }
            finally { tab.Creating = null; }
        }

        async Task CreateView(Tab tab, bool navigate)
        {
            tab.ZoomHost = null;
            tab.ExpectZoom = 1.0;
            await EnsureEnvironment();
            var v = tab.IsGlance || tab.ForNewWindow ? null : TakeSpare(); // a ready engine skips the slow part
            if (v == null)
            {
                v = new WebView2 { DefaultBackgroundColor = PageColor, Dock = DockStyle.Fill, Visible = false };
                (tab.IsGlance ? (Control)glanceHost : content).Controls.Add(v);
                v.KeyDown += OnViewKeyDown;
                var forceHandle = v.Handle; // a hidden control would otherwise never initialise
                try { await v.EnsureCoreWebView2Async(env); }
                catch (Exception)
                {
                    // 0.9.8: don't leave a dead control on the window
                    try { if (v.Parent != null) v.Parent.Controls.Remove(v); v.Dispose(); } catch (Exception) { }
                    throw;
                }
            }
            if (tab.Closed) { RetireView(v, "closed while opening"); return; }
            var core = v.CoreWebView2;
            ConfigureContent(core, tab);
            if (!string.IsNullOrEmpty(injectJs)) { tab.Soft = Hdr.Table(PaperEndOf(tab)); tab.InjectId = await core.AddScriptToExecuteOnDocumentCreatedAsync(InjectScript(tab.Soft)); }
            v.DefaultBackgroundColor = PageBack(tab);
            tab.View = v;
            tab.HadView = true;
            if (navigate) core.Navigate(tab.Url);
        }

        async Task EnsureEnvironment()
        {
            if (env != null) return;
            await EnsureInitialized();
        }

        static readonly string[] HandOffSchemes = { "mailto", "tel", "steam", "discord", "tg", "spotify", "magnet", "zoommtg", "msteams", "slack" };
        DateTime lastHandOff = DateTime.MinValue;
        string pendingHandOff;

        /// <summary>The toast's "Open" for a link to another app that a page opened by itself.</summary>
        void OpenPendingHandOff()
        {
            string uri = pendingHandOff;
            pendingHandOff = null;
            Uri u;
            if (uri == null || !Uri.TryCreate(uri, UriKind.Absolute, out u) || Array.IndexOf(HandOffSchemes, u.Scheme.ToLowerInvariant()) < 0) return;
            lastHandOff = DateTime.UtcNow;
            try { Process.Start(uri); } catch (Exception ex) { Log.Error("Open " + u.Scheme + ": link", ex); }
        }

        void ConfigureContent(CoreWebView2 core, Tab tab)
        {
            var s = core.Settings;
            s.AreDevToolsEnabled = S.devTools;
            s.IsStatusBarEnabled = false; // 0.8.1: the page script shows where links go (the engine's bubble could get stuck)
            s.IsZoomControlEnabled = true;
            s.IsPasswordAutosaveEnabled = false;
            // Allow (with CORS) so any page can load Sidearm's fonts for the look-up card
            core.SetVirtualHostNameToFolderMapping(Host, Program.UiDir, CoreWebView2HostResourceAccessKind.Allow);
            HookPage(core, tab);

            core.NavigationStarting += (sender, e) =>
            {
                if (Log.Verbose) TraceNavStart(e);
                Uri u;
                if (!Uri.TryCreate(e.Uri, UriKind.Absolute, out u)) return;
                string scheme = u.Scheme.ToLowerInvariant();
                if (scheme == "http" || scheme == "https" || scheme == "about" || scheme == "data" || scheme == "blob" || IsUblockPage(e.Uri))
                {
                    OnMainNavigation(tab, e.Uri);
                    HoldZoom(tab);
                    tab.Loading = true;
                    PushTabs();
                    return;
                }
                e.Cancel = true;
                // mailto:, steam://, discord:// and friends go to the app that owns them; anything else is dropped
                if (Array.IndexOf(HandOffSchemes, scheme) < 0) { Log.Info("Blocked navigation to " + scheme + ": link"); return; }
                // 0.9.8: only a link you clicked starts another app straight away; a page that goes there by itself has to ask
                if (e.IsUserInitiated && (DateTime.UtcNow - lastHandOff).TotalSeconds >= 1.5)
                {
                    lastHandOff = DateTime.UtcNow;
                    try { Process.Start(e.Uri); } catch (Exception ex) { Log.Error("Opening a " + scheme + ": link", ex); } // no app for it, usually
                }
                else if (tab == active || tab == glance)
                {
                    pendingHandOff = e.Uri;
                    Log.Info("A page on " + HostOf(tab.Url) + " wanted to open a " + scheme + ": link by itself; asked first");
                    Toast("This page wants to open another app (" + scheme + ")", "Open", "handOff");
                }
            };
            core.NavigationCompleted += (sender, e) =>
            {
                if (Log.Verbose) TraceNavDone(core, e);
                KeepZoom(tab, "after loading");
                tab.Loading = false;
                OnPageLoaded(tab, e.IsSuccess, e.IsSuccess ? null : e.WebErrorStatus.ToString());
                if (pendingGeminiPrompt != null) FillGemini(tab);
                PushTabs();
            };
            HookZoom(tab, core);
            core.ContentLoading += (sender, e) => tab.ZoomSettles = DateTime.UtcNow.AddMilliseconds(ZoomSettleMs);
            HookAudio(tab, core);
            HookDownloads(tab, core);
            core.ContextMenuRequested += (sender, e) => OnContextMenu(tab, core, e);
            core.SourceChanged += (sender, e) =>
            {
                tab.Url = core.Source;
                ApplySiteZoom(tab);
                if (tab.IsNewTab) tab.Title = "New tab";
                PushTabs();
                SaveSessionSoon();
            };
            core.DocumentTitleChanged += (sender, e) =>
            {
                tab.Title = tab.IsNewTab ? "New tab" : (string.IsNullOrWhiteSpace(core.DocumentTitle) ? tab.Url : core.DocumentTitle);
                if (tab.Pop != null && !tab.Pop.IsDisposed) tab.Pop.SetTitle(Trim(tab.Title, 80));
                PushTabs();
                SaveSessionSoon();
            };
            core.FaviconChanged += (sender, e) =>
            {
                tab.Favicon = core.FaviconUri ?? "";
                PushTabs();
            };
            core.HistoryChanged += (sender, e) => PushTabs();
            core.ContainsFullScreenElementChanged += (sender, e) =>
            {
                if (tab == active) SetFullscreen(core.ContainsFullScreenElement);
            };
            // 0.9: a page may close only a tab that a page opened, and only in that first engine. After an unload or a
            // restart the tab has a one-entry history, so Chromium lets any script close it: a game's interactive web
            // map did exactly that, and the tab vanished.
            bool mayClose = tab.IsGlance || tab.ForNewWindow && !tab.HadView;
            core.WindowCloseRequested += (sender, e) =>
            {
                if (tab.IsGlance) { CloseGlance(); return; }
                if (!mayClose || tab.Closed)
                {
                    Log.Info("A page asked to close its tab, kept it: " + HostOf(tab.Url) + (tab.ForNewWindow ? " (reloaded since a page opened it)" : " (you opened it)"));
                    return;
                }
                Log.Info("A page closed the tab it opened: " + HostOf(tab.Url));
                CloseTab(tab, true);
            };
            core.NewWindowRequested += (sender, e) =>
            {
                if (Log.Verbose) Log.Trace("New window → " + ShortUrl(e.Uri) + (e.IsUserInitiated ? " (click)" : " (by the page)"));
                OnNewWindow(e);
            };
            core.WebMessageReceived += (sender, e) => OnContentMessage(tab, e);
            core.ProcessFailed += (sender, e) =>
            {
                Log.Info("Tab process failed (" + e.ProcessFailedKind + ") on " + tab.Url);
                if (Log.Verbose) Log.Trace("  exit code " + e.ExitCode + " · " + e.ProcessDescription + " · " + e.Reason);
                if (e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessExited
                    || e.ProcessFailedKind == CoreWebView2ProcessFailedKind.RenderProcessUnresponsive)
                {
                    // 0.9.8: a page that crashes again right after a reload is left alone, not reloaded forever
                    bool again = (DateTime.UtcNow - tab.LastCrash).TotalSeconds < 60;
                    tab.LastCrash = DateTime.UtcNow;
                    if (again)
                    {
                        Log.Info("It crashed twice within a minute; not reloading it again");
                        if (tab == active) Toast("The page keeps crashing, so Sidearm stopped reloading it", null, null);
                        return;
                    }
                    if (tab == active) Toast("The page crashed, reloading", null, null);
                    try { core.Reload(); } catch (Exception) { }
                }
            };
        }

        /// <summary>
        /// Links that want a new window become tabs. Ctrl/middle-click opens in the background.
        /// Pop-ups the page opens on its own (no click) are blocked.
        /// </summary>
        async void OnNewWindow(CoreWebView2NewWindowRequestedEventArgs e)
        {
            var deferral = e.GetDeferral();
            try
            {
                e.Handled = true;
                if (!e.IsUserInitiated)
                {
                    Log.Info("Blocked pop-up: " + e.Uri);
                    Toast("Blocked a pop-up", null, null);
                    return;
                }
                bool background = (Control.ModifierKeys & Keys.Control) != 0 || (Control.MouseButtons & MouseButtons.Middle) != 0;
                Log.Info("New window: " + HostOf(e.Uri) + (background ? " (background tab)" : ""));
                var tab = await OpenTab(e.Uri, !background, false, true);
                if (tab.View != null && tab.View.CoreWebView2 != null && !tab.Closed)
                    e.NewWindow = tab.View.CoreWebView2; // keeps window.opener, so sign-in pop-ups work
            }
            catch (Exception ex) { Log.Error("New window", ex); }
            finally { deferral.Complete(); }
        }

        DateTime lastPageAction = DateTime.MinValue;

        /// <summary>
        /// 0.9.8: the page script wraps what it sends as { k: key, m: message }. A web page's own scripts share
        /// chrome.webview with it but don't know the key, so whatever they post comes out keyed = false and is
        /// dropped by the caller. An unwrapped message is returned as it is, also with keyed = false.
        /// </summary>
        internal static Dictionary<string, object> Unwrap(Dictionary<string, object> m, string key, out bool keyed)
        {
            keyed = false;
            object inner;
            if (m != null && m.TryGetValue("m", out inner) && inner is Dictionary<string, object>)
            {
                keyed = !string.IsNullOrEmpty(key) && Json.Str(m, "k") == key;
                return (Dictionary<string, object>)inner;
            }
            return m;
        }

        void OnContentMessage(Tab tab, CoreWebView2WebMessageReceivedEventArgs e)
        {
            var m = Json.Parse(e.WebMessageAsJson);
            if (m == null)
            {
                int len = 0;
                try { len = (e.WebMessageAsJson ?? "").Length; } catch (Exception) { }
                if (len > 100000) Log.Info("A message of " + (len / 1024) + " KB from " + HostOf(tab.Url) + " couldn't be read and was dropped");
                return;
            }
            bool keyed;
            m = Unwrap(m, pageKey, out keyed);
            string t = Json.Str(m, "t");
            if (Log.Verbose && t != null) Log.TraceRate("page " + t, "Page → shell: " + t + " · " + HostOf(tab.Url) + (keyed ? "" : " · without the key"));
            if (t == null) return;
            // the start page keeps its notes and pinned sites through the shell; web pages can't touch them
            // 0.9.8: each of these also needs the tab itself to be on Sidearm's page (IsOwnTop). The sender's address
            // alone isn't enough: a site could put our page in a frame, and the answers go to the tab's top page.
            if (t == "raven-open" || t.StartsWith("home-", StringComparison.Ordinal) || t.StartsWith("notes-", StringComparison.Ordinal) || t.StartsWith("pins-", StringComparison.Ordinal) || t.StartsWith("drawings-", StringComparison.Ordinal))
            {
                if ((IsStartPage(e.Source) || IsNotesPage(e.Source) && NotesPageMay(t) || t == "home-screens-set" && (IsDrawPage(e.Source) || IsAsmrPage(e.Source)) || IsKeysPage(e.Source) && KeysPageMay(t, m) || IsCardsPage(e.Source) && CardsPageMay(t, m)) && IsOwnTop(tab, t)) OnHomeMessage(tab, m);
                return;
            }
            // our own settings page may change settings; web pages never can
            if (t.StartsWith("settings-", StringComparison.Ordinal))
            {
                if (IsTrustedPage(e.Source) && IsOwnTop(tab, t)) OnSettingsMessage(tab, m);
                return;
            }
            // 0.9.5: the drawing page keeps drawings with the notes and copies, saves and sends them
            if (t.StartsWith("draw-", StringComparison.Ordinal))
            {
                if (IsDrawPage(e.Source) && IsOwnTop(tab, t)) OnDrawMessage(tab, m);
                return;
            }
            // 1.0: the letters go to our own page of cards and nowhere else
            if (t.StartsWith("cards-", StringComparison.Ordinal))
            {
                if (IsCardsPage(e.Source) && IsOwnTop(tab, t)) OnCardsMessage(tab, m);
                return;
            }
            // 1.0: the ASMR station's own page; its videos play elsewhere
            if (t.StartsWith("asmr-", StringComparison.Ordinal))
            {
                if (IsAsmrPage(e.Source) && IsOwnTop(tab, t)) OnAsmrPage(tab, m);
                return;
            }
            // everything below comes from the page script (inject.js), which signs with the key. Two exceptions: the
            // reader's two harmless reports (reader.js is run separately), and Sidearm's own pages
            if (!keyed && t != "reader-size" && t != "reader-none" && !TopIsOurs(tab))
            {
                if (!unkeyedLogged) { unkeyedLogged = true; Log.Info("Dropped \"" + Trim(t, 24) + "\" sent by a page's own script on " + HostOf(tab.Url) + " (no key)"); }
                return;
            }
            // 0.9.5: screenshots, the Alt + drag box and the joystick's speed (each checked inside)
            if (t == "shot" || t == "shot-open") { OnShotMessage(tab, m); return; }
            if (t == "soft-off" || t == "hdr-film") { OnSoftMessage(tab, m); return; }
            if (t.StartsWith("dl", StringComparison.Ordinal)) { OnDownloadMessage(tab, m); return; }
            if (t == "joy-speed")
            {
                int v = (int)Json.Num(m, "v", S.joystickSpeed);
                if (v >= 1 && v <= 10 && v != S.joystickSpeed) { S.joystickSpeed = v; SaveSettingsSoon(); }
                return;
            }
            // any tab, even in the background, may ask for its hiding rules or report a result
            if (t == "cosmetic") { OnCosmeticRequest(tab, m); return; }
            if (t == "media") { OnMediaMessage(tab, m); return; } // 1.0: background tabs are the ones that play music
            if (t == "media-stale") { OnMediaStale(tab, m); return; }
            if (t.StartsWith("player-", StringComparison.Ordinal)) { OnPlayerMessage(tab, t, m); return; } // 1.0: ui/player.js
            if (t == "asmr") { OnAsmrMessage(tab, m); return; }
            if (t == "mini") { if (IsYtm(tab)) SetMini(Json.Bool(m, "on")); return; }
            if (t.StartsWith("ytm-", StringComparison.Ordinal)) { OnYtmMessage(tab, t, m); return; } // 1.0: ui/ytm.js
            if (t == "yt-ad")
            {
                if (Json.Bool(m, "gaveUp")) Log.Info("YouTube Music: songs didn't start without their ads; the ads are skipped instead");
                else if (Json.Bool(m, "taken")) Log.Info("YouTube Music: ads are taken out before a song starts");
                else { string ms = " (" + (int)Json.Num(m, "ms", 0) + " ms)"; if (ytAdLogged) Log.Trace("YouTube: ads skipped" + ms); else { ytAdLogged = true; Log.Info("YouTube: an ad came up; muted and skipped it" + ms); } }
                return;
            }
            if (t == "reader-size")
            {
                double size = Json.Num(m, "size", 0);
                if (size >= 0.6 && size <= 2.5) Sites.Update(tab.PageHost, x => x.readerSize = Math.Round(size, 2));
                return;
            }
            if (t == "strike") { if (tab == (glance ?? active)) OnStrikeCode(tab, m); return; } // 1.0: src/MainForm.Strike.cs
            if (t == "img") { if (tab == active || tab == glance) OnImageRequest(tab, m); return; }
            if (t == "tr-batch") { OnTranslateBatch(tab, m); return; } // background tabs keep translating
            if (tab == glance)
            {
                if (t == "esc" || t == "glance-close") CloseGlance();
                else if (t == "glance") OpenGlance(Json.Str(m, "url"));
                else if (t == "gesture") OnGesture(tab, Json.Str(m, "a"));
                else if (t == "home") GoHome();
                else if (t == "lookup" && S.lookup) DoLookup(tab, (int)Json.Num(m, "id", 0), Json.Str(m, "text"));
                return;
            }
            if (tab.Pop != null)
            {
                // a popped-out page: word look-up works there too, the rest is the strip's business
                if (t == "lookup" && S.lookup) DoLookup(tab, (int)Json.Num(m, "id", 0), Json.Str(m, "text"));
                return;
            }
            if (tab != active) return;
            if (t == "glance") { OpenGlance(Json.Str(m, "url")); return; }
            if (t == "glance-close") { CloseGlance(); return; }
            // Pages are untrusted: they can only ask for these few harmless things.
            if (t == "esc") { if (glance != null) CloseGlance(); else Holster(); }
            else if (t == "focusBar") FocusBar(true);
            else if (t == "home") GoHome();
            else if (t == "gesture") OnGesture(tab, Json.Str(m, "a"));
            else if (t == "pagelang") OnPageLang(tab, Json.Str(m, "lang"));
            else if (t == "hasvideo") { if (!tab.HasVideo) { tab.HasVideo = true; PushTabs(); } }
            else if (t == "tr-state") { tab.InPlace = Json.Bool(m, "on"); PushTabs(); if (Json.Bool(m, "failed")) Toast("Google Translate didn't answer. Try again in a minute, or switch to the page proxy in Settings", null, null, "translate"); }
            else if (t == "reader-none") Toast("No article found on this page", null, null);
            else if (t == "fog-done")
            {
                int n = (int)Json.Num(m, "n", 0);
                if (!Json.Bool(m, "silent")) Toast(n > 0 ? "Cleared " + n + " overlay" + (n == 1 ? "" : "s") + " and scroll locks" : "No fog found on this page", null, null);
            }
            else if (t == "lookup" && S.lookup) DoLookup(tab, (int)Json.Num(m, "id", 0), Json.Str(m, "text"));
            else if (t == "lookup-off" && S.lookup)
            {
                string site = Sites.Key(SiteHostOf(tab));
                Log.Info("Look-up: Alt held on " + site + ", where word look-up is switched off; offered to turn it on");
                Toast("Word look-up is off for " + site, "Turn on", "lookupOn");
            }
            else if (t == "claude" || t == "search")
            {
                // opens a tab, so throttle it: a page can't spam tabs
                if ((DateTime.UtcNow - lastPageAction).TotalSeconds < 1.5) return;
                lastPageAction = DateTime.UtcNow;
                string text = Trim(Json.Str(m, "text") ?? "", 200);
                if (text.Length == 0) return;
                if (t == "claude") OpenAI("Explain \u201C" + text + "\u201D in simple terms.\n\n(I came across it on " + (tab.Url ?? "") + ")");
                else Navigate(S.searchUrl.Replace("{q}", Uri.EscapeDataString(text)), true);
            }
        }

        bool lookupLogged, ytAdLogged, framedLogged;

        /// <summary>
        /// 0.9.8: is the tab's own (top-level) page one of Sidearm's? A message from Sidearm's page inside a frame on
        /// someone else's site doesn't count: the shell's answers go to the top page, which would be that site.
        /// </summary>
        bool IsOwnTop(Tab tab, string what)
        {
            if (TopIsOurs(tab)) return true;
            if (!framedLogged) { framedLogged = true; Log.Info("Refused \"" + what + "\" from Sidearm's page inside a frame on " + HostOf(TopOf(tab))); }
            return false;
        }

        static string TopOf(Tab tab)
        {
            try { return tab.View != null && tab.View.CoreWebView2 != null ? tab.View.CoreWebView2.Source ?? "" : ""; }
            catch (Exception) { return ""; }
        }

        static bool TopIsOurs(Tab tab) { return TopOf(tab).StartsWith(UiOrigin, StringComparison.OrdinalIgnoreCase); }

        /// <summary>0.9.8: one key per run, baked into the page script; see OnContentMessage.</summary>
        static readonly string pageKey = NewMsgId() + NewMsgId();
        bool unkeyedLogged;

        async void DoLookup(Tab tab, int id, string text)
        {
            try
            {
                if (string.IsNullOrWhiteSpace(text) || !Lookup.Allow()) return;
                if (!lookupLogged) { lookupLogged = true; Log.Info("Look-up working: first word this session"); }
                var result = await Lookup.Run(text);
                result = new Dictionary<string, object>(result);
                result["t"] = "lookup-result";
                result["id"] = id;
                PostToContent(tab, result);
            }
            catch (Exception ex) { Log.Error("Look-up", ex); }
        }

        void PostToContent(Tab tab, object message)
        {
            try
            {
                if (tab.View != null && tab.View.CoreWebView2 != null)
                    tab.View.CoreWebView2.PostWebMessageAsJson(Json.Serialize(message));
            }
            catch (Exception ex) { Log.Error("PostToContent", ex); }
        }

        // ───────────────────────── Claude ─────────────────────────


        void OnContextMenu(Tab tab, CoreWebView2 core, CoreWebView2ContextMenuRequestedEventArgs e)
        {
            try
            {
                var target = e.ContextMenuTarget;
                string sel = target.HasSelection ? (target.SelectionText ?? "").Trim() : "";
                string page = core.DocumentTitle + " \u2014 " + target.PageUri;
                var add = new List<CoreWebView2ContextMenuItem>();
                if (sel.Length > 0)
                {
                    string shortSel = Trim(System.Text.RegularExpressions.Regex.Replace(sel, @"\s+", " "), 26);
                    if (S.lookup && sel.Length <= 80)
                        add.Add(MenuItem("Look up \u201C" + shortSel + "\u201D", () => PostToContent(tab, new { t = "lookup-sel", text = sel })));
                    add.Add(MenuItem("Ask " + AiName + " about \u201C" + shortSel + "\u201D", () =>
                        OpenAI("\u201C" + Trim(sel, 1400) + "\u201D\n\n(from " + page + ")\n\n")));
                }
                else if (target.HasLinkUri)
                {
                    string link = target.LinkUri;
                    if (IsWebUrl(link))
                    {
                        add.Add(MenuItem("Open link in Glance", () => OpenGlance(link)));
                        string bn = BrowserName;
                        add.Add(MenuItem("Open link in " + bn, () => SendToBrowser(link, false)));
                        add.Add(MenuItem("Open link in " + bn + " (private)", () => SendToBrowser(link, true)));
                    }
                    add.Add(MenuItem("Send link to " + AiName, () => OpenAI("Here's a link: " + link + "\n\n")));
                    if (RavenReady && IsWebUrl(link)) add.Add(MenuItem("Send link to a friend", () => SendToFriend(link, target.LinkText)));
                }
                if (sel.Length == 0 && !target.HasLinkUri && tab.Pop == null && !tab.IsGlance && IsWebUrl(target.PageUri) && !target.PageUri.StartsWith(UiOrigin, StringComparison.OrdinalIgnoreCase))
                    add.Add(MenuItem("Pop out this page  (Alt+Shift+P)", () => PopOutPage(tab)));
                if (sel.Length == 0 && !target.HasLinkUri && (target.Kind == CoreWebView2ContextMenuTargetKind.Video || tab.HasVideo || IsVideoSite(target.PageUri)))
                    add.Add(MenuItem("Pop out video  (Alt+P)", () => PopOutVideo(tab)));
                if (sel.Length == 0)
                {
                    add.Add(MenuItem("Send page to " + AiName, () => OpenAI("I'm reading this page: " + page + "\n\n")));
                    string pageUrl = target.PageUri;
                    if (!target.HasLinkUri && IsWebUrl(pageUrl) && !pageUrl.StartsWith(UiOrigin, StringComparison.OrdinalIgnoreCase))
                    {
                        add.Add(MenuItem("Open page in " + BrowserName, () => SendToBrowser(pageUrl, false)));
                        add.Add(MenuItem("Copy page link", () => CopyLink(pageUrl)));
                        add.Add(MenuItem("Pin to start page", () => PinPage(tab)));
                        if (RavenReady) add.Add(MenuItem("Send page to a friend", () => SendToFriend(pageUrl, core.DocumentTitle)));
                        if (RavenReady && tab.View != null && raven.Friends.Any(f => f.status == "friend"))
                        {
                            var at = e.Location; var size = tab.View.ClientSize; // 1.0: a ping: "here!", with this spot
                            add.Add(MenuItem("Show this spot to a friend", () => StartPing(tab, "", (double)at.X / Math.Max(1, size.Width), (double)at.Y / Math.Max(1, size.Height))));
                        }
                    }
                }
                // the built-in "Copy link" copies the tracking junk too; ours copies the clean link
                if (target.HasLinkUri && S.cleanLinks && IsWebUrl(target.LinkUri))
                {
                    string link = target.LinkUri;
                    for (int i = 0; i < e.MenuItems.Count; i++)
                        if (e.MenuItems[i].Name == "copyLinkLocation")
                        {
                            e.MenuItems.RemoveAt(i);
                            e.MenuItems.Insert(i, MenuItem("Copy link", () => CopyLink(link)));
                            break;
                        }
                }
                if (add.Count == 0) return;
                add.Add(env.CreateContextMenuItem("", null, CoreWebView2ContextMenuItemKind.Separator));
                for (int i = add.Count - 1; i >= 0; i--) e.MenuItems.Insert(0, add[i]);
            }
            catch (Exception ex) { Log.Error("Context menu", ex); }
        }

        CoreWebView2ContextMenuItem MenuItem(string label, Action action)
        {
            var item = env.CreateContextMenuItem(Lang.T(label), null, CoreWebView2ContextMenuItemKind.Command);
            item.CustomItemSelected += (s, a) => BeginInvoke(action);
            return item;
        }

        // ───────────────────────── zoom ─────────────────────────

        Dictionary<string, double> siteZoom;
        bool zoomDirty;
        string ZoomPath { get { return Path.Combine(Program.DataDir, "zoom.json"); } }

        Dictionary<string, double> SiteZoom
        {
            get
            {
                if (siteZoom != null) return siteZoom;
                siteZoom = new Dictionary<string, double>();
                try
                {
                    if (File.Exists(ZoomPath))
                    {
                        var d = Json.Parse(File.ReadAllText(ZoomPath));
                        if (d != null) foreach (var kv in d) siteZoom[kv.Key] = Json.Num(d, kv.Key, 1.0);
                    }
                }
                catch (Exception ex) { Log.Error("zoom.json", ex); }
                return siteZoom;
            }
        }

        void SaveSiteZoom()
        {
            zoomDirty = false;
            try { Files.WriteSafe(ZoomPath, Json.Pretty(Json.Serialize(SiteZoom))); }
            catch (Exception ex) { Log.Error("Save zoom", ex); }
        }

        /// <summary>Zoom belongs to the whole site (en.wikipedia.org and uk.wikipedia.org share it). Entries saved
        /// per host before 0.8 still win for their host.</summary>
        bool TryGetZoom(string host, out double z)
        {
            return SiteZoom.TryGetValue(host, out z) || SiteZoom.TryGetValue(Sites.Key(host), out z);
        }

        void RememberZoom(string host, double z)
        {
            SiteZoom.Remove(host);
            SiteZoom[Sites.Key(host)] = z;
            zoomDirty = true; // 0.9.8: written by the save timer, not on every tick of Ctrl + wheel
            SaveSettingsSoon();
        }

        // Adblock.HostOf is a hand-written parser for its hot path (every request); this one is for the odd lookup
        static string HostOf(string url)
        {
            Uri u;
            return Uri.TryCreate(url ?? "", UriKind.Absolute, out u) ? u.Host.ToLowerInvariant() : "";
        }

        void HookZoom(Tab tab, CoreWebView2 core)
        {
            var view = tab.View ?? FindView(core);
            if (view == null) return;
            view.ZoomFactorChanged += (s, e) =>
            {
                if (tab.View == null) return;
                double z = Math.Round(tab.View.ZoomFactor, 2);
                bool onScreen = tab.Pop != null || Visible && (tab == active || tab == glance);
                if (!tab.IsNewTab && !IsYourZoom(z, tab.ExpectZoom, onScreen, DateTime.UtcNow, tab.ZoomSettles))
                {
                    // off screen it's left alone until the tab is shown: tabs of one site may share a zoom in the engine
                    if (DateTime.UtcNow < tab.ZoomSettles) KeepZoom(tab, "page load");
                }
                else if (Math.Abs(z - tab.ExpectZoom) > 0.005 && !tab.IsNewTab)
                {
                    // you changed it (Ctrl + scroll, Ctrl + +/-): remember it for this site
                    string host = HostOf(tab.Url);
                    if (host.Length > 0) RememberZoom(host, z);
                    tab.ExpectZoom = z;
                }
                if (tab == active) PushTabs();
            };
        }

        const int ZoomSettleMs = 1000;

        /// <summary>
        /// 1.0: the engine changes the zoom by itself too: right after a page starts loading it goes back to its own
        /// idea of the zoom (100% in a new view), and raises the same event as Ctrl + scroll. That used to be saved as
        /// your choice, so a page that came back after a long holster lost its zoom for good. A change is yours only
        /// when the page is on screen and hasn't just started loading.
        /// </summary>
        internal static bool IsYourZoom(double z, double expected, bool onScreen, DateTime now, DateTime settles)
        {
            return Math.Abs(z - expected) <= 0.005 || onScreen && now >= settles;
        }

        /// <summary>The zoom this tab should have now: the site's remembered one, else what it was given on arrival.</summary>
        double WantedZoom(Tab tab)
        {
            if (tab.IsNewTab) return 1.0;
            string host = HostOf(tab.Url);
            double saved;
            return host.Length > 0 && TryGetZoom(host, out saved) ? saved : tab.ExpectZoom;
        }

        /// <summary>1.0: puts the zoom back if the engine changed it (a load, a reload after a crash, waking up).</summary>
        void KeepZoom(Tab tab, string when)
        {
            try
            {
                if (tab.View == null || tab.View.IsDisposed || tab.View.CoreWebView2 == null) return;
                if (tab.ZoomHost != Sites.Key(tab.IsNewTab ? "" : HostOf(tab.Url))) return; // not there yet: ApplySiteZoom does it on arrival
                double want = WantedZoom(tab), now = tab.View.ZoomFactor;
                if (Math.Abs(now - want) <= 0.005) { tab.ExpectZoom = Math.Round(now, 2); return; }
                Log.Info("Zoom put back to " + Math.Round(want * 100) + "% from " + Math.Round(now * 100) + "% (" + when + "): " + HostOf(tab.Url));
                SetZoom(tab, want);
            }
            catch (Exception ex) { Log.Error("Keep zoom", ex); }
        }

        /// <summary>
        /// 1.0: a zoom from Ctrl + scroll lasts only until the next navigation; one set by Sidearm stays. So the
        /// current zoom is set again before every load, even when the number is the same.
        /// </summary>
        void HoldZoom(Tab tab)
        {
            if (tab.IsNewTab || tab.View == null || tab.ZoomHost == null) return;
            try { tab.View.ZoomFactor = tab.ExpectZoom; } catch (Exception ex) { Log.Error("Hold zoom", ex); }
        }

        WebView2 FindView(CoreWebView2 core)
        {
            foreach (Control c in glanceHost == null ? content.Controls.Cast<Control>() : content.Controls.Cast<Control>().Concat(glanceHost.Controls.Cast<Control>()))
            {
                var v = c as WebView2;
                if (v != null && v.CoreWebView2 == core) return v;
            }
            return null;
        }

        /// <summary>
        /// On arriving at a site: its remembered zoom, or (first visit, narrow window) a little zoomed out.
        /// </summary>
        void ApplySiteZoom(Tab tab)
        {
            if (tab.View == null) return;
            string host = tab.IsNewTab ? "" : HostOf(tab.Url);
            string site = Sites.Key(host);
            if (site == tab.ZoomHost) return;
            tab.ZoomHost = site;
            double z = 1.0;
            double saved;
            if (host.Length > 0 && TryGetZoom(host, out saved)) z = saved;
            else if (host == "music.youtube.com" && S.ytmLook != "off") z = 1.0; // 1.0: the looks are made for narrow windows
            else if (host.Length > 0 && S.autoZoom) z = AutoZoom();
            SetZoom(tab, z);
        }

        double AutoZoom()
        {
            double css = content.ClientSize.Width / Native.Scale(Handle);
            if (css >= S.autoZoomBelow) return 1.0;
            if (css < 560) return 0.8;
            if (css < 720) return 0.85;
            return 0.9;
        }

        void SetZoom(Tab tab, double z)
        {
            if (tab.View == null) return;
            tab.ExpectZoom = Math.Round(z, 2);
            if (Math.Abs(tab.View.ZoomFactor - z) > 0.005) tab.View.ZoomFactor = z;
            if (tab == active) PushTabs();
        }

        void ResetZoom()
        {
            if (active == null || active.View == null) return;
            string host = HostOf(active.Url);
            if (host.Length > 0 && !active.IsNewTab) RememberZoom(host, 1.0);
            SetZoom(active, 1.0);
        }

        // ───────────────────────── telling the strip ─────────────────────────

        void PushTabs()
        {
            if (ui == null) return;
            var list = tabs.Select(t => new
            {
                id = t.Id,
                title = t.Title ?? "",
                url = t.IsNewTab ? "" : (t.Url ?? ""),
                favicon = t.Favicon ?? "",
                loading = t.Loading,
                active = t == active,
                audible = t.Audible,
                muted = t.Muted || Silenced(t),
                asleep = t.View == null || (t.View.CoreWebView2 != null && t.View.CoreWebView2.IsSuspended)
            }).ToList();
            bool back = false, forward = false;
            try
            {
                if (active != null && active.View != null && active.View.CoreWebView2 != null)
                {
                    back = active.View.CoreWebView2.CanGoBack;
                    forward = active.View.CoreWebView2.CanGoForward;
                }
            }
            catch (Exception) { }
            double zoom = 1.0;
            try { if (active != null && active.View != null && !active.IsNewTab) zoom = active.View.ZoomFactor; } catch (Exception) { }
            PostToUi(new { type = "tabs", tabs = list, canBack = back, canForward = forward, canReopen = closed.Count > 0, zoom = Math.Round(zoom * 100), page = PageInfo(), glance = GlanceInfo() });
        }

        static string Trim(string s, int max)
        {
            s = s ?? "";
            return s.Length <= max ? s : s.Substring(0, max - 1) + "…";
        }
    }
}
