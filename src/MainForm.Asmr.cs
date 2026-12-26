using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Text;

namespace Sidearm
{
    /// <summary>
    /// 1.0: the ASMR station (ui\asmr.html). A queue of videos, played one after another in a tab of their own on their own
    /// site; ASMR mode (the other tabs silent, this one never asleep, Sidearm itself quiet); the mix with the game; angry
    /// games, which turn the mode on when they come to the front. The queue and the mix are AsmrStation, without a window.
    /// </summary>
    internal sealed partial class MainForm
    {
        static string AsmrUrl { get { return UiOrigin + "asmr.html"; } }
        internal static bool IsAsmrPage(string url) { return url != null && url.StartsWith(AsmrUrl, StringComparison.OrdinalIgnoreCase); }
        static string AsmrPath { get { return Path.Combine(Program.DataDir, "asmr.json"); } }

        AsmrStation asmr;
        bool asmrOn, asmrByGame;
        Tab asmrTab;                 // where ASMR sounds; the station's own tab, or the one the mode was turned on for
        string asmrWait;             // the item whose page is loading: its place and volume are set once it plays
        DateTime asmrAsked, asmrSaved = DateTime.MinValue;
        AsmrItem asmrGone;

        AsmrStation Asmr
        {
            get
            {
                if (asmr != null) return asmr;
                string json = "";
                try { if (File.Exists(AsmrPath)) json = File.ReadAllText(AsmrPath, Encoding.UTF8); } catch (Exception ex) { Log.Error("asmr.json", ex); }
                return asmr = AsmrStation.Read(json);
            }
        }

        void SaveAsmr() { asmrSaved = DateTime.UtcNow; try { Files.WriteSafe(AsmrPath, Asmr.Write()); } catch (Exception ex) { Log.Error("Could not save asmr.json", ex); } }

        void OpenAsmrPage()
        {
            var open = tabs.FirstOrDefault(x => IsAsmrPage(x.Url));
            if (!Visible) Draw();
            if (open != null) Forget(ActivateTab(open, true)); else Navigate(AsmrUrl, true);
        }

        // ───────────── the page ─────────────

        IEnumerable<Tab> AsmrPages { get { return tabs.Where(x => x.View != null && !x.Closed && IsAsmrPage(x.Url)); } }

        object AsmrView()
        {
            var a = Asmr; var cur = a.Current; var x = asmrTab != null && !asmrTab.Closed ? asmrTab.Media : null;
            object now = null;
            if (cur != null) now = new { id = cur.Id, title = cur.Title, site = HostOf(cur.Url), pos = AsmrPos(cur, x), dur = cur.Dur, playing = x != null && x.Playing && asmrWait == null, vol = a.Volume };
            else if (x != null) now = new { id = "", title = x.Title, site = HostOf(asmrTab.Url), pos = AsmrPos(null, x), dur = x.Dur, playing = x.Playing, vol = a.Volume };
            return new
            {
                t = "asmr", on = asmrOn, now = now, mix = new { way = a.Way, depth = a.Depth },
                list = a.List.Select(i => new { id = i.Id, title = i.Title, site = HostOf(i.Url), pos = i.Pos, dur = i.Dur, pic = i.Pic, url = i.Url }).ToList(),
                games = a.Games.Select(g => new { exe = g.Exe, name = g.Name }).ToList(),
                seen = seenExe.Length > 0 && !a.Angry(seenExe) ? new { exe = seenExe, name = seenName } : null
            };
        }

        double AsmrPos(AsmrItem cur, MediaInfo x)
        {
            if (x == null || cur != null && asmrWait != null) return cur != null ? cur.Pos : 0;
            return Math.Round(x.Pos + (x.Playing ? (DateTime.UtcNow - x.At).TotalSeconds * x.Rate : 0), 1);
        }

        void PushAsmr() { object v = null; foreach (var x in AsmrPages.ToList()) PostToContent(x, v ?? (v = AsmrView())); }
        void AsmrSay(string text) { foreach (var x in AsmrPages.ToList()) PostToContent(x, new { t = "asmr-say", text = Lang.T(text) }); }

        /// <summary>From the station's own page only (checked by OnContentMessage).</summary>
        void OnAsmrPage(Tab page, Dictionary<string, object> m)
        {
            if (Json.Str(m, "t") == "asmr-get") { HookForeground(); PostToContent(page, AsmrView()); AsmrTimer(); return; }
            if (Json.Str(m, "t") != "asmr-op") return;
            var a = Asmr; var x = a.Find(Json.Str(m, "id") ?? ""); double v = Json.Num(m, "v", 0); bool save = true, push = true;
            switch (Json.Str(m, "op"))
            {
                case "play": if (x != null) PlayAsmr(x); save = false; break;
                case "toggle": ToggleAsmr(); return;
                case "seek": AsmrCmd("seek", v); if (asmrTab == null && a.Current != null) a.Current.Pos = Clamp(v, 0, a.Current.Dur); push = false; break;
                case "skip": AsmrCmd("skip", v); push = false; save = false; break;
                case "volume": a.Volume = (int)Clamp(v, 0, 100); AsmrCmd("volume", a.Volume); push = false; break;
                case "add":
                    var n = a.Add(Json.Str(m, "url"), "", 0, 0);
                    if (n == null) { AsmrSay(a.List.Count >= AsmrStation.Most ? "The queue is full" : "That isn’t a link to a page"); return; }
                    AskAsmrTitle(n);
                    break;
                case "remove":
                    int at; bool was = x != null && a.Now == x.Id; asmrGone = a.Remove(Json.Str(m, "id") ?? "", out at) ?? asmrGone;
                    if (was) { AsmrCmd("pause", 0); asmrWait = null; }
                    break;
                case "undo": a.Insert(asmrGone, (int)Json.Num(m, "at", 0)); asmrGone = null; break;
                case "move": a.Move(Json.Str(m, "id") ?? "", (int)Json.Num(m, "to", -1)); push = false; break;
                case "shuffle": a.Shuffle(new Random()); break;
                case "mode": SetAsmr(Json.Bool(m, "on"), asmrTab, false); return;
                case "mix": a.SetMix(Json.Str(m, "way"), Json.Num(m, "depth", a.Depth)); push = false; AsmrTimer(); break;
                case "game": a.SetGame(Json.Str(m, "exe"), Json.Str(m, "exe") == seenExe ? seenName : "", Json.Bool(m, "on")); break;
                case "show": if (asmrTab != null && !asmrTab.Closed && tabs.Contains(asmrTab)) Forget(ActivateTab(asmrTab, true)); return;
                default: return;
            }
            if (save) SaveAsmr();
            if (push) PushAsmr();
        }

        /// <summary>From the controls over a video (ui/player.js), on any page: the mode, "add to the queue", "open the station".</summary>
        void OnAsmrMessage(Tab tab, Dictionary<string, object> m)
        {
            string op = Json.Str(m, "op");
            if (op == "mode") SetAsmr(Json.Bool(m, "on"), tab, false);
            else if (op == "open") { if (tab == active || tab.Pop != null) OpenAsmrPage(); }
            else if (op == "add")
            {
                if (tab != active && tab.Pop == null) return;
                var x = Asmr.Add(tab.Url, Json.Str(m, "title"), Json.Num(m, "at", 0), Json.Num(m, "dur", 0)); // the tab's own address, not one the page names
                if (x == null) return;
                if (tab.Media != null) x.Pic = tab.Media.Art;
                Log.Info("ASMR: a video joined the queue (" + Asmr.List.Count + ")");
                SaveAsmr(); PushAsmr();
            }
        }

        // ───────────── playing ─────────────

        void AsmrCmd(string a, double v)
        {
            if (asmrTab == null || asmrTab.Closed) return;
            OnMediaCommand(new Dictionary<string, object> { { "a", a }, { "v", v }, { "tab", asmrTab.Id } });
        }

        void ToggleAsmr()
        {
            var cur = Asmr.Current; bool there = asmrTab != null && !asmrTab.Closed && asmrTab.Media != null;
            if (there && asmrWait == null && (cur == null || AsmrStation.Key(asmrTab.Url) == AsmrStation.Key(cur.Url))) AsmrCmd("toggle", 0);
            else PlayAsmr(cur ?? Asmr.Step(0));
        }

        async void PlayAsmr(AsmrItem x)
        {
            if (x == null) return;
            try
            {
                KeepAsmrPos();
                Asmr.Now = x.Id; if (x.AtEnd) x.Pos = 0;
                bool same = asmrTab != null && !asmrTab.Closed && asmrTab.View != null && asmrTab.Media != null && AsmrStation.Key(asmrTab.Url) == AsmrStation.Key(x.Url);
                if (same) { asmrWait = null; AsmrCmd("play", 0); PushAsmr(); return; }
                asmrWait = x.Id; asmrAsked = DateTime.UtcNow;
                bool own = asmrTab != null && !asmrTab.Closed && asmrTab.Station && tabs.Contains(asmrTab) && asmrTab != active;
                PushAsmr();
                if (own && asmrTab.View != null && asmrTab.View.CoreWebView2 != null) { StopSuspendTimer(asmrTab); Resume(asmrTab.View); asmrTab.Url = x.Url; duckSent = 1; asmrTab.View.CoreWebView2.Navigate(x.Url); }
                else
                {
                    var made = await OpenTab(x.Url, false, true);
                    made.Station = true;
                    if (asmrWait != x.Id) return;
                    UseAsmrTab(made);
                }
                Log.Info("ASMR: next in the queue on " + HostOf(x.Url) + (x.Pos > 15 ? ", from " + Math.Round(x.Pos / 60) + " min" : ""));
                AsmrTimer();
                var at = asmrTab; if (at != null) at.Waking = true; // not to sleep before it sounds
                try
                {
                    for (int i = 0; i < 5; i++) // some sites wait to be asked; none gets asked for more than ten seconds
                    {
                        await System.Threading.Tasks.Task.Delay(2000);
                        if (asmrWait != x.Id || asmrTab == null || asmrTab.Closed) return;
                        AsmrCmd("play", 0);
                    }
                    await System.Threading.Tasks.Task.Delay(1500);
                }
                finally { if (at != null && (asmrWait == null || asmrTab != at)) at.Waking = false; }
                if (asmrWait != x.Id) return;
                asmrWait = null; if (at != null) at.Waking = false; PushAsmr();
                Log.Info("ASMR: " + HostOf(x.Url) + " didn't start by itself");
                AsmrSay("The site waits for you: press “Show the video” and start it there");
            }
            catch (Exception ex) { asmrWait = null; Log.Error("ASMR: play", ex); }
        }

        void UseAsmrTab(Tab tab)
        {
            if (asmrTab != tab && asmrTab != null && !asmrTab.Closed) SendDuck(1);
            asmrTab = tab; duckSent = 1;
            ApplySilence();
        }

        /// <summary>Its tab was closed: the place is kept, the mode ends with it.</summary>
        void LostAsmrTab() { asmrTab = null; asmrWait = null; duckSent = 1; if (asmrOn) SetAsmr(false, null, false); else { ApplySilence(); PushAsmr(); } AsmrTimer(); }

        /// <summary>Every report of what a tab plays passes here.</summary>
        void AsmrHeard(Tab tab)
        {
            if (tab != asmrTab) return;
            var x = tab.Media; var a = Asmr; var cur = a.Current;
            if (x == null || cur == null) { PushAsmr(); AsmrTimer(); return; }
            bool same = AsmrStation.Key(tab.Url) == AsmrStation.Key(cur.Url);
            if (asmrWait != null)
            {
                if (!x.Playing || x.Dur <= 0 || asmrWait != cur.Id || !same) return; // still loading, or the page before it
                asmrWait = null;
                if (cur.Pos > 15 && x.Dur - cur.Pos > 20 && Math.Abs(x.Pos - cur.Pos) > 5) AsmrCmd("seek", cur.Pos); else cur.Pos = x.Pos;
                AsmrCmd("volume", a.Volume);
                cur.Dur = x.Dur; if (x.Art.Length > 0) cur.Pic = x.Art; if (x.Title.Length > 0) { cur.Title = x.Title; cur.Named = true; }
                SaveAsmr(); PushAsmr(); AsmrTimer(); return;
            }
            if (!same)
            {
                // the site went on by itself (autoplay), or you did: after the end the queue goes its own way, otherwise it lets go
                if (cur.AtEnd) NextAsmr(); else { a.Now = ""; SaveAsmr(); PushAsmr(); }
                return;
            }
            cur.Pos = AsmrPos(null, x); if (x.Dur > 0) cur.Dur = x.Dur; if (x.Volume >= 0) a.Volume = x.Volume;
            if (!x.Playing && cur.Dur > 0 && cur.Dur - cur.Pos < 1.5) { NextAsmr(); return; }
            if (!x.Playing || (DateTime.UtcNow - asmrSaved).TotalSeconds > 60) SaveAsmr();
            PushAsmr(); AsmrTimer();
        }

        void NextAsmr()
        {
            var cur = Asmr.Current; var n = Asmr.Step(1);
            if (cur != null) cur.Pos = cur.Dur;
            if (n != null && n != cur) PlayAsmr(n); else { AsmrCmd("pause", 0); SaveAsmr(); PushAsmr(); Log.Info("ASMR: the queue is over"); }
        }

        void KeepAsmrPos() { var c = Asmr.Current; if (c != null && asmrWait == null && asmrTab != null && asmrTab.Media != null && AsmrStation.Key(asmrTab.Url) == AsmrStation.Key(c.Url)) { c.Pos = AsmrPos(null, asmrTab.Media); SaveAsmr(); } }

        /// <summary>A pasted link gets its title from YouTube's open "oembed" answer; any other site's name comes when it plays.</summary>
        async void AskAsmrTitle(AsmrItem x)
        {
            string key = AsmrStation.Key(x.Url);
            if (!key.StartsWith("yt:", StringComparison.Ordinal)) return;
            try
            {
                string json;
                using (var web = new System.Net.WebClient { Encoding = Encoding.UTF8 }) json = await web.DownloadStringTaskAsync("https://www.youtube.com/oembed?format=json&url=" + Uri.EscapeDataString("https://www.youtube.com/watch?v=" + key.Substring(3)));
                var d = Json.Parse(json); if (d == null || x.Named) return;
                string title = Trim(MediaInfo.OneLine(Json.Str(d, "title")), 200); if (title.Length > 0) { x.Title = title; x.Named = true; }
                x.Pic = MediaInfo.SafeArt(Json.Str(d, "thumbnail_url"));
                SaveAsmr(); PushAsmr();
            }
            catch (Exception ex) { Log.Info("ASMR: no title for a pasted link: " + ex.Message); }
        }

        // ───────────── ASMR mode ─────────────

        /// <summary>The mode keeps every other tab silent without touching its own mute, so the end of it brings all back as it was.</summary>
        bool Silenced(Tab tab) { return asmrOn && tab != null && asmrTab != null && !asmrTab.Closed && tab != asmrTab && !tab.LoudAnyway; }

        void ApplySilence()
        {
            foreach (var x in EveryTab.Concat(glance != null ? new[] { glance } : new Tab[0]).ToList())
            {
                x.Silent = Silenced(x); x.Stay = asmrOn && x == asmrTab;
                try { if (x.View != null && x.View.CoreWebView2 != null) x.View.CoreWebView2.IsMuted = x.Muted || x.Silent; } catch (Exception ex) { Log.Error("ASMR: mute", ex); }
            }
            PushTabs();
        }

        void SetAsmr(bool on, Tab tab, bool byGame)
        {
            if (on && tab != null && !tab.Closed && tab != asmrTab) UseAsmrTab(tab);
            if (on == asmrOn) { PushAsmr(); return; }
            asmrOn = on; asmrByGame = on && byGame; Sounds.Quiet = on;
            if (!on) foreach (var x in EveryTab) x.LoudAnyway = false;
            ApplySilence();
            if (asmrTab != null && !asmrTab.Closed) { if (on) { StopSuspendTimer(asmrTab); SetMemoryLow(asmrTab, false); } else if (asmrTab != active && !KeepAwake(asmrTab) && asmrTab.SuspendTimer == null) ScheduleSuspend(asmrTab); }
            Log.Info(on ? "ASMR mode on" + (byGame ? " (an angry game)" : "") : "ASMR mode off");
            Toast(on ? "ASMR mode: the other tabs are silent, and so is Sidearm" : "ASMR mode is off", null, null, "sound");
            PushPlayer(); PushAsmr(); HookForeground();
        }

        // ───────────── the game: how loud it is, and whether it's an angry one ─────────────

        System.Windows.Forms.Timer asmrTimer, gameLeft;
        AudioMeter gameMeter;
        AsmrMix mix = new AsmrMix();
        HashSet<int> gamePids = new HashSet<int>();
        string gameExe = "", seenExe = "", seenName = "";
        double duckSent = 1;
        DateTime mixAt;

        bool MixWanted
        {
            get
            {
                bool sounds = asmrTab != null && !asmrTab.Closed && asmrTab.Media != null && asmrTab.Media.Playing;
                return gamePids.Count > 0 && (sounds && Asmr.Way != "off" || Visible && IsAsmrPage(active != null ? active.Url : ""));
            }
        }

        /// <summary>Ten readings a second, and only while ASMR plays beside a game or the station is on screen.</summary>
        void AsmrTimer()
        {
            if (!MixWanted) { if (asmrTimer != null && asmrTimer.Enabled) asmrTimer.Stop(); if (duckSent != 1) SendDuck(1); return; }
            if (asmrTimer == null) { asmrTimer = new System.Windows.Forms.Timer { Interval = 100 }; asmrTimer.Tick += (s, e) => MixTick(); }
            if (!asmrTimer.Enabled) { mixAt = DateTime.UtcNow; asmrTimer.Start(); }
        }

        void MixTick()
        {
            if (!MixWanted) { AsmrTimer(); return; }
            if (gameMeter == null) gameMeter = new AudioMeter(() => gamePids);
            var now = DateTime.UtcNow; double dt = (now - mixAt).TotalSeconds; mixAt = now;
            double k = mix.Step(gameMeter.Peak(), dt, Asmr.Way, Asmr.Depth);
            var x = asmrTab != null && !asmrTab.Closed ? asmrTab.Media : null;
            if (x != null && x.Playing && (Math.Abs(k - duckSent) > 0.02 || k == 1 && duckSent != 1)) SendDuck(k);
            if (!Visible || !IsAsmrPage(active != null ? active.Url : "")) return;
            PostToContent(active, new { t = "asmr-level", g = Math.Round(mix.Level, 3), a = Math.Round(x != null && x.Playing ? Math.Min(1, Asmr.Volume / 100.0 * k) : 0, 3) });
        }

        void SendDuck(double k) { duckSent = k; if (asmrTab != null && !asmrTab.Closed && asmrTab.View != null) PostToContent(asmrTab, new { t = "duck", k = Math.Round(k, 3) }); }

        Native.WinEventProc foregroundProc; // kept: Windows calls it for as long as the hook lives
        IntPtr foregroundHook;

        /// <summary>Windows says which window came to the front (an event, not a loop that asks). Only once the station is in use.</summary>
        void HookForeground()
        {
            if (foregroundHook != IntPtr.Zero) return;
            try
            {
                foregroundProc = (hook, ev, hwnd, obj, child, thread, time) => { try { if (obj == 0) OnForeground(hwnd); } catch (Exception ex) { Log.Error("Foreground", ex); } };
                foregroundHook = Native.SetWinEventHook(Native.EVENT_SYSTEM_FOREGROUND, Native.EVENT_SYSTEM_FOREGROUND, IntPtr.Zero, foregroundProc, 0, 0, Native.WINEVENT_OUTOFCONTEXT);
                var first = gameWindow != IntPtr.Zero ? gameWindow : Native.GetForegroundWindow(); if (first != IntPtr.Zero) OnForeground(first);
            }
            catch (Exception ex) { Log.Info("ASMR: no word from Windows about the front window: " + ex.Message); }
        }

        /// <summary>At the start: only when there's an angry game to wait for.</summary>
        void AsmrStart() { try { if (File.Exists(AsmrPath) && Asmr.Games.Count > 0) HookForeground(); } catch (Exception ex) { Log.Error("ASMR", ex); } }

        void OnForeground(IntPtr hwnd)
        {
            uint pid; Native.GetWindowThreadProcessId(hwnd, out pid);
            if (pid == 0 || (int)pid == ownPid || WebViewPids().Contains((int)pid)) return; // Sidearm over the game is still the game
            string exe;
            try { using (var p = Process.GetProcessById((int)pid)) exe = p.ProcessName; } catch (Exception) { return; }
            bool angry = Asmr.Angry(exe);
            if (!angry && !Native.CoversScreen(hwnd) || Shells.Contains(exe.ToLowerInvariant())) { LeaveGame(); return; }
            if (gameLeft != null) gameLeft.Stop();
            if (exe != gameExe || !gamePids.Contains((int)pid))
            {
                gameExe = exe; seenExe = exe; seenName = GameName(Native.WindowText(hwnd), exe);
                gamePids = new HashSet<int>(); // a new set, so the meter looks again
                foreach (var p in Process.GetProcessesByName(exe)) { gamePids.Add(p.Id); p.Dispose(); }
                gamePids.Add((int)pid);
                if (gameMeter != null) { gameMeter.Dispose(); gameMeter = null; }
                mix = new AsmrMix();
                PushAsmr();
            }
            if (angry && !asmrOn)
            {
                SetAsmr(true, asmrTab, true);
                if (asmrTab == null || asmrTab.Closed || asmrTab.Media == null || !asmrTab.Media.Playing) ToggleAsmr();
            }
            AsmrTimer();
        }

        internal static readonly HashSet<string> Shells = new HashSet<string> { "explorer", "searchhost", "startmenuexperiencehost", "shellexperiencehost", "lockapp", "applicationframehost", "textinputhost", "chrome", "msedge", "firefox", "zen", "brave", "opera", "vivaldi" };

        /// <summary>The window's title says it better than the file's name, unless it's empty or a sentence.</summary>
        internal static string GameName(string title, string exe) { title = MediaInfo.OneLine(title); return title.Length >= 2 && title.Length <= 40 ? title : exe; }

        /// <summary>Alt + Tab for a second isn't leaving: the mode an angry game turned on waits three seconds before it goes.</summary>
        void LeaveGame()
        {
            if (!asmrByGame) return;
            if (gameLeft == null)
            {
                gameLeft = new System.Windows.Forms.Timer { Interval = 3000 };
                gameLeft.Tick += (s, e) => { gameLeft.Stop(); if (!asmrByGame) return; var x = asmrTab != null ? asmrTab.Media : null; if (x != null && x.Playing) AsmrCmd("pause", 0); SetAsmr(false, null, false); };
            }
            if (!gameLeft.Enabled) gameLeft.Start();
        }

        void StopAsmr()
        {
            if (asmr != null) KeepAsmrPos();
            if (foregroundHook != IntPtr.Zero) { Native.UnhookWinEvent(foregroundHook); foregroundHook = IntPtr.Zero; }
            if (gameMeter != null) { gameMeter.Dispose(); gameMeter = null; }
        }
    }
}
