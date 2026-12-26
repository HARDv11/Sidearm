using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Sidearm
{
    /// <summary>
    /// 1.0: the shell half of Sidearm's own controls over a page's video (ui/player.js), and what makes Play smarter: a pause
    /// when Windows locks, a pause key that works anywhere, the question before a long-forgotten tab starts to sound.
    /// </summary>
    internal sealed partial class MainForm
    {
        string playerJs = "";

        void ReadPlayerScript()
        {
            try { playerJs = PlayerScript(File.ReadAllText(Path.Combine(Program.UiDir, "player.js")), File.ReadAllText(Path.Combine(Program.UiDir, "player.css"))); }
            catch (Exception ex) { Log.Error("player.js", ex); }
        }

        /// <summary>The player goes inside the page script, its styles as a string inside it (a page's own rules would refuse a file).</summary>
        internal static string PlayerScript(string js, string css) { return js.Replace("/*SIDEARM_PLAYER_CSS*/''", Json.Serialize(css)); }

        /// <summary>What was picked for one of Sidearm's screens in "settings:lock,player:deck"; "" = the theme's own.</summary>
        internal static string ScreenLook(string screens, string screen)
        {
            foreach (var p in (screens ?? "").Split(',')) if (p.StartsWith(screen + ":", StringComparison.Ordinal)) return p.Substring(screen.Length + 1);
            return "";
        }

        internal static string WithScreenLook(string screens, string screen, string look)
        {
            var all = (screens ?? "").Split(',').Where(p => p.Length > 0 && !p.StartsWith(screen + ":", StringComparison.Ordinal)).ToList();
            if (look.Length > 0) all.Add(screen + ":" + look);
            return string.Join(",", all);
        }

        object PlayerCfg() { return new { on = S.playerOn, look = ScreenLook(S.screens, "player"), cover = S.playerCover, even = S.playerEven, off = Sites.Where(x => x.noPlayer), asmr = asmrOn }; }
        object MediaCfg() { return new { guard = S.mediaGuard, smooth = S.mediaSmooth }; }

        void PushPlayer()
        {
            var msg = new { t = "player", cfg = PlayerCfg(), motion = MotionLevel };
            foreach (var x in EveryTab) if (x.View != null && !IsOurs(x.Url)) PostToContent(x, msg);
        }

        static bool IsOurs(string url) { return url != null && url.StartsWith(UiOrigin, StringComparison.OrdinalIgnoreCase); }

        bool playerLogged; int playerErrors;
        string playerOffHost = "";

        void OnPlayerMessage(Tab tab, string t, Dictionary<string, object> m)
        {
            switch (t)
            {
                case "player-on":
                    if (!playerLogged) { playerLogged = true; Log.Info("Player: Sidearm's controls are on a video for the first time this session (" + HostOf(tab.Url) + ", " + Trim(Json.Str(m, "kind") ?? "", 10) + ")"); }
                    break;
                case "player-off": // "Show the site's own buttons"
                    if (!Json.Bool(m, "on")) break;
                    playerOffHost = tab.PageHost;
                    Sites.Update(playerOffHost, x => x.noPlayer = true);
                    Log.Info("Player: off on " + Sites.Key(playerOffHost));
                    PlayerSitesChanged();
                    Toast("The site's own buttons are back on " + Sites.Key(playerOffHost), "Undo", "playerBack");
                    break;
                case "player-set":
                    string k = Json.Str(m, "k"); object v; m.TryGetValue("v", out v);
                    bool ok = k == "look" ? S.Set("screens", WithScreenLook(S.screens, "player", Convert.ToString(v) ?? "")) : k == "cover" ? S.Set("playerCover", v) : k == "even" && S.Set("playerEven", v);
                    if (!ok) break;
                    if (k == "look") ApplySetting("screens"); else ApplySetting("playerCover");
                    S.Save();
                    break;
                case "player-err":
                    if (++playerErrors <= 5) Log.Info("Player: gave the page its own buttons back on " + HostOf(tab.Url) + ": " + Trim(Json.Str(m, "e") ?? "", 160));
                    break;
            }
        }

        void PlayerBack()
        {
            if (playerOffHost.Length == 0) return;
            Sites.Update(playerOffHost, x => x.noPlayer = false); playerOffHost = "";
            PlayerSitesChanged();
        }

        void PlayerSitesChanged() { RefreshInjection(); PushPlayer(); }

        // ───────────── smarter Play ─────────────

        /// <summary>Play on the keyboard reached a video paused over half an hour ago. The page didn't start it: a second press does.</summary>
        void OnMediaStale(Tab tab, Dictionary<string, object> m)
        {
            int mins = (int)Clamp(Json.Num(m, "mins", 30), 1, 100000);
            string title = Trim(MediaInfo.OneLine(Json.Str(m, "title")), 60);
            Log.Info("Play key: a tab paused for " + mins + " min asked first (" + HostOf(tab.Url) + ")");
            if (Visible) Toast("“" + title + "” has been paused for " + (mins < 90 ? mins + " min" : Math.Round(mins / 60.0) + " h") + ". Press Play again to go on", null, null, "sound");
            else Sounds.Play("tickLow"); // over a game there's no strip to say it; the second press works all the same
        }

        const int PauseHotkeyId = 0x5A22;
        bool pauseKeyOk; string pauseKeyHeld = "";
        /// <summary>Like the ten seconds back: taken only while there is something to pause or to go on with.</summary>
        void RegisterPauseKey()
        {
            if (!IsHandleCreated) return;
            string want = S.pauseHotkey.Length > 0 && NowPlaying != null ? S.pauseHotkey : "";
            if (want == pauseKeyHeld && (want.Length == 0 || pauseKeyOk)) return;
            Native.UnregisterHotKey(Handle, PauseHotkeyId); bool other = want != pauseKeyHeld; pauseKeyHeld = want; pauseKeyOk = false; if (want.Length == 0) return;
            uint mods, vk; if (Native.ParseHotkey(want, out mods, out vk)) pauseKeyOk = Native.RegisterHotKey(Handle, PauseHotkeyId, mods | Native.MOD_NOREPEAT, vk);
            if (other) Log.Info(pauseKeyOk ? "Pause key registered" : "Pause key: " + want + " is taken by another app");
        }

        /// <summary>The pause key and the middle click on the tray icon: nothing is drawn.</summary>
        void TogglePlayback() { if (NowPlaying != null) OnMediaCommand(new Dictionary<string, object> { { "a", "toggle" } }); }

        // ───────────── Windows locked ─────────────

        bool sessionHooked;
        int lockedTab = -1;

        void HookSessionLock()
        {
            if (sessionHooked) return;
            sessionHooked = true;
            try
            {
                SystemEvents.SessionSwitch += (s, e) =>
                {
                    if (e.Reason != SessionSwitchReason.SessionLock && e.Reason != SessionSwitchReason.SessionUnlock) return;
                    bool locked = e.Reason == SessionSwitchReason.SessionLock;
                    try { BeginInvoke(new Action(() => OnSessionLock(locked))); } catch (Exception) { }
                };
            }
            catch (Exception ex) { Log.Error("Lock hook", ex); }
        }

        void OnSessionLock(bool locked)
        {
            var x = NowPlaying;
            if (locked)
            {
                lockedTab = -1;
                if (!S.lockPause || x == null || !x.Playing) return;
                lockedTab = x.TabId;
                OnMediaCommand(new Dictionary<string, object> { { "a", "pause" }, { "tab", x.TabId } });
                Log.Info("Windows locked: paused");
                return;
            }
            int id = lockedTab; lockedTab = -1;
            if (id < 0 || !EveryTab.Any(t => t.Id == id && t.Media != null && !t.Media.Playing)) return; // something else was done with it meanwhile
            OnMediaCommand(new Dictionary<string, object> { { "a", "play" }, { "tab", id } }); // the page winds back by itself (mediaBack)
            Log.Info("Windows unlocked: playing again");
        }
    }
}
