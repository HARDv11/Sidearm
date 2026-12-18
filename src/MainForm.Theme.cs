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

        bool IsLight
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
        Color FrameColor { get { return Tinted(IsLight ? Color.FromArgb(0xEB, 0xE8, 0xE0) : Color.FromArgb(0x11, 0x14, 0x16)); } }
        Color FrameLine { get { return IsLight ? Color.FromArgb(0xC4, 0xBD, 0xAE) : Color.FromArgb(0x2B, 0x31, 0x33); } }
        /// <summary>The accent: your color from Settings → Look, else the theme's brass.</summary>
        Color AccentColor
        {
            get
            {
                if (!string.IsNullOrEmpty(S.accent) && S.accent.Length == 7)
                    try { return ColorTranslator.FromHtml(S.accent); } catch (Exception) { }
                return IsLight ? Color.FromArgb(0xA2, 0x6C, 0x14) : Color.FromArgb(0xD4, 0xA2, 0x4C);
            }
        }
        Color PageColor { get { return IsLight ? Color.FromArgb(0xF4, 0xF2, 0xEC) : Color.FromArgb(0x0D, 0x0F, 0x10); } }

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
                        try { BeginInvoke(new Action(SendInit)); } catch (Exception) { }
                };
            }
            BackColor = FrameColor;
            content.BackColor = PageColor;
            if (glanceHost != null) glanceHost.BackColor = FrameLine;
            try
            {
                if (ui != null) ui.DefaultBackgroundColor = FrameColor;
                if (tabsView != null) tabsView.DefaultBackgroundColor = FrameColor;
                foreach (var t in tabs) if (t.View != null) t.View.DefaultBackgroundColor = PageColor;
            }
            catch (Exception) { }
            ApplyAccentFrame();
            RestyleFloats();
            Invalidate();
            SendInit();
            string onAcc, acc = ReadableAccent(out onAcc);
            foreach (var t in tabs) PostToContent(t, new { t = "theme", value = ThemeName, accent = acc, onAccent = onAcc });
            if (glance != null) PostToContent(glance, new { t = "theme", value = ThemeName, accent = acc, onAccent = onAcc });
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
