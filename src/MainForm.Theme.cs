using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Microsoft.Win32;

namespace Sidearm
{
    /// <summary>Light/dark theme, tabs at the bottom, Send to Zen.</summary>
    internal sealed partial class MainForm
    {
        // ───────────────────────── theme ─────────────────────────

        /// <summary>
        /// 1.0: the Workshop's theme ("medieval", "military"), or "" for Alpha, today's look. It is chosen on the start page and lives in
        /// data\home.json; the strip, the settings, Raven, the cards over pages, the window's frame and its icon follow it.
        /// Colors for the pages: ui\themes\(name).css and PALS in ui\inject.js. Here: what Windows draws.
        /// </summary>
        string skin = "";
        static readonly string[] Skins = { "medieval", "military" };

        /// <summary>The theme a layout asks for: one we know, else "".</summary>
        static string SkinOf(System.Collections.Generic.Dictionary<string, object> layout)
        {
            object look;
            if (layout == null || !layout.TryGetValue("look", out look)) return "";
            string t = Json.Str(look as System.Collections.Generic.Dictionary<string, object>, "theme") ?? "";
            return Array.IndexOf(Skins, t) >= 0 ? t : "";
        }

        /// <summary>The start page kept a layout: if its theme is another one, everything gets dressed again.</summary>
        void FollowSkin(System.Collections.Generic.Dictionary<string, object> layout)
        {
            string now = SkinOf(layout);
            IconOf(layout, out iconPick, out iconInk);
            if (now == skin) { FollowIcon(); return; }
            skin = now;
            ApplyTheme(); // the icon too
            UpdateRavenTabs();
        }

        /// <summary>The program's icon from the Workshop: "" = the theme's own, else one of Icons. Its color: "" = the accent (only the crosshair has one).</summary>
        string iconPick = "", iconInk = "", iconShown;
        static readonly string[] Icons = { "reticle", "cross", "dagger", "dagger-blue" };

        static void IconOf(System.Collections.Generic.Dictionary<string, object> layout, out string pick, out string ink)
        {
            object look = null;
            if (layout != null) layout.TryGetValue("look", out look);
            var d = look as System.Collections.Generic.Dictionary<string, object>;
            pick = Json.Str(d, "icon") ?? ""; ink = Json.Str(d, "ink") ?? "";
            if (Array.IndexOf(Icons, pick) < 0) pick = "";
            if (!System.Text.RegularExpressions.Regex.IsMatch(ink, "^#[0-9a-fA-F]{6}\\z")) ink = "";
        }

        string IconName { get { return iconPick != "" ? iconPick : skin == "medieval" ? "dagger" : "cross"; } } // since 1.0 the crosshair is everyone's; the round scope is a choice
        Color IconColor { get { return iconInk != "" ? ColorTranslator.FromHtml(iconInk) : ThemeIcon.Lift(AccentColor); } }

        /// <summary>Changes the window's and the tray's icon if another one is due: the pick, the theme or the accent changed.</summary>
        void FollowIcon()
        {
            string due = IconName + (IconName == "cross" ? IconColor.ToArgb().ToString("x") : "");
            if (due == iconShown) return;
            LoadIcons();
            iconShown = due;
            if (tray != null && smallIcon != null) tray.Icon = smallIcon;
        }

        Color Pick(int dark, int light, int medieval, int military)
        {
            int c = skin == "medieval" ? medieval : skin == "military" ? military : IsLight ? light : dark;
            return Color.FromArgb((c >> 16) & 255, (c >> 8) & 255, c & 255);
        }

        /// <summary>Day or night as the user set it; a theme has its own (Medieval is always day, Military always night).</summary>
        bool IsLight { get { return skin == "medieval" || skin == "" && OwnLight; } }
        string OwnTheme { get { return OwnLight ? "light" : "dark"; } }

        bool OwnLight
        {
            get
            {
                if (S.theme == "light") return true;
                if (S.theme != "system") return false;
                try
                {
                    using (var k = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\CurrentVersion\Themes\Personalize"))
                    {
                        object v = k != null ? k.GetValue("AppsUseLightTheme") : null;
                        return v is int && (int)v == 1;
                    }
                }
                catch (Exception) { return false; }
            }
        }

        string ThemeName { get { return IsLight ? "light" : "dark"; } }

        /// <summary>
        /// 1.0: how much moves (Settings → Feel → Motion). "auto" follows Windows' animation effects: off there means off
        /// here; with the GPU off every animation is CPU work, so auto means calm. Pages set it as data-motion on their
        /// root, and sidearm.css does the rest (off: nothing animates; calm: fades and color changes only).
        /// </summary>
        internal static string ResolveMotion(string setting, bool windowsAnimations, bool disableGpu)
        {
            if (setting == "full" || setting == "calm" || setting == "off") return setting;
            if (!windowsAnimations) return "off";
            return disableGpu ? "calm" : "full";
        }
        string MotionLevel { get { return ResolveMotion(S.motion, Native.AnimationsOn(), S.disableGpu); } }

        /// <summary>1.0: the sound settings into <see cref="Sounds"/>.</summary>
        void ApplySounds() { Sounds.On = S.sounds; Sounds.Volume = S.soundVolume; }
        Color FrameColor { get { return Tinted(Toned(Pick(0x111416, 0xEBE8E0, 0xE8D7AE, 0x161D17))); } }
        Color FrameLine { get { return Toned(Pick(0x2B3133, 0xC4BDAE, 0xA88A55, 0x46543F)); } }
        /// <summary>The accent: your color from Settings → Look, else the theme's brass.</summary>
        Color AccentColor
        {
            get
            {
                if (!string.IsNullOrEmpty(S.accent) && S.accent.Length == 7)
                    try { return ColorTranslator.FromHtml(S.accent); } catch (Exception) { }
                return Pick(0xD4A24C, 0xA26C14, 0x7A1F1F, 0xE2574E);
            }
        }
        Color PageColor { get { return Toned(Pick(0x0D0F10, 0xF4F2EC, 0xEFE2C2, 0x0F1511)); } }

        bool themeHooked;

        void ApplyTheme()
        {
            if (!themeHooked)
            {
                themeHooked = true;
                SystemEvents.UserPreferenceChanged += (s, e) =>
                {
                    if (e.Category == UserPreferenceCategory.General && S.theme == "system")
                        try { BeginInvoke(new Action(ApplyTheme)); } catch (Exception) { }
                    // 1.0: Windows' animation effects switched while Motion follows it
                    else if (S.motion == "auto" && (e.Category == UserPreferenceCategory.Accessibility || e.Category == UserPreferenceCategory.General))
                        try { BeginInvoke(new Action(() => { SendInit(); RefreshInjection(); })); } catch (Exception) { }
                };
            }
            BackColor = FrameColor;
            content.BackColor = PageColor;
            if (glanceHost != null) glanceHost.BackColor = FrameLine;
            try
            {
                if (ui != null) ui.DefaultBackgroundColor = FrameColor;
                if (tabsView != null) tabsView.DefaultBackgroundColor = FrameColor;
                foreach (var t in tabs) if (t.View != null) t.View.DefaultBackgroundColor = PageBack(t);
            }
            catch (Exception) { }
            ApplyAccentFrame();
            RestyleFloats();
            Invalidate();
            FollowIcon();
            SendInit();
            string onAcc, acc = ReadableAccent(out onAcc);
            foreach (var t in tabs) PostToContent(t, new { t = "theme", value = ThemeName, own = OwnTheme, skin = skin, accent = acc, onAccent = onAcc });
            if (glance != null) PostToContent(glance, new { t = "theme", value = ThemeName, own = OwnTheme, skin = skin, accent = acc, onAccent = onAcc });
        }

        // ───────────────────────── tabs at the bottom ─────────────────────────

        WebView2 tabsView;
        bool tabsReady;
        int tabsPx;
        Task tabsViewTask;

        /// <summary>A slim second strip at the bottom of the window that shows only the tabs.</summary>
        async void ApplyTabsPosition()
        {
            try
            {
                if (S.tabsPosition == "bottom")
                {
                    if (tabsView != null || env == null) return;
                    if (tabsViewTask != null) { await tabsViewTask; return; }
                    tabsViewTask = CreateTabsView();
                    await tabsViewTask;
                    tabsViewTask = null;
                }
                else if (tabsView != null)
                {
                    var v = tabsView;
                    tabsView = null;
                    tabsReady = false;
                    tabsPx = 0;
                    RetireView(v, "bottom tabs");
                }
                LayoutChildren();
            }
            catch (Exception ex) { Log.Error("Tabs position", ex); }
        }

        async Task CreateTabsView()
        {
            var v = new WebView2 { DefaultBackgroundColor = FrameColor };
            Controls.Add(v);
            v.KeyDown += OnViewKeyDown;
            var forceHandle = v.Handle;
            await v.EnsureCoreWebView2Async(env);
            if (Math.Abs(S.uiScale - 1.0) > 0.01) v.ZoomFactor = S.uiScale;
            ConfigureUi(v.CoreWebView2);
            tabsView = v;
            v.CoreWebView2.Navigate(UiOrigin + "chrome.html?view=tabs");
        }

        bool IsTabsViewSender(object sender)
        {
            return tabsView != null && tabsView.CoreWebView2 != null && sender == tabsView.CoreWebView2;
        }

        void PostToTabsView(string json, string kind)
        {
            if (!tabsReady || tabsView == null || tabsView.CoreWebView2 == null) return;
            if (kind.StartsWith("raven", StringComparison.Ordinal) || kind == "clips") return; // the engine's keys and your copies stay in the strip
            try { tabsView.CoreWebView2.PostWebMessageAsJson(json); } catch (Exception) { }
        }

        /// <summary>What Ctrl+Enter sends: the Glance page if one is open, else the current page.</summary>
        string CurrentPageUrl()
        {
            if (glance != null && IsWebUrl(glance.Url)) return glance.Url;
            return active != null && !active.IsNewTab ? active.Url : null;
        }

        void GoHome()
        {
            CloseGlance();
            Navigate(NewTabUrl, false);
            FocusBar(true);
        }
    }
}
