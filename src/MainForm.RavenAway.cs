using System;
using System.Collections.Generic;
using System.Linq;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace Sidearm
{
    /// <summary>
    /// 1.0: Raven's letters while Sidearm is holstered or see-through: a sound and a Windows notification from the tray
    /// icon, a click on which opens the chat. Letters that come together (everything that waited at the post office)
    /// make one notification.
    /// </summary>
    internal sealed partial class MainForm
    {
        internal sealed class AwayLetter { public string Key, Name, Text; public bool Request; }

        readonly List<AwayLetter> awayLetters = new List<AwayLetter>();
        readonly Timer awayTimer = new Timer { Interval = 900 };
        /// <summary>What a click on the notification that's up opens: a friend's key, "" = the list of chats, null = nothing.</summary>
        string balloonKey;

        /// <summary>Nobody is looking at the strip: hidden in the tray, or see-through over a game.</summary>
        bool Away { get { return !Visible || ghost; } }

        void InitAwayLetters()
        {
            awayTimer.Tick += (s, e) => { awayTimer.Stop(); TellAwayLetters(); };
        }

        void LetterWhileAway(RavenStore.Friend f, string text, bool request)
        {
            if (asmrOn || S.ravenNotify == "off") return;
            awayLetters.Add(new AwayLetter { Key = f.key, Name = request ? f.name ?? "" : f.Shown, Text = text, Request = request });
            if (!awayTimer.Enabled) awayTimer.Start();
        }

        void TellAwayLetters()
        {
            var list = awayLetters.Where(l => { var f = raven.Find(l.Key); return f != null && (l.Request ? f.status == "request" : f.unread > 0); }).ToList();
            awayLetters.Clear();
            if (list.Count == 0 || !S.raven || !Away) return; // read, or drawn, in that second
            string title, body;
            AwayText(list, RavenTitle, S.ravenNotify != "name", out title, out body);
            Sounds.Play("letter");
            ShowQuietBalloon(title, body);
            bool one = list.All(l => !l.Request && l.Key == list[0].Key);
            balloonKey = one ? list[0].Key : "";
            Log.Info(RavenLog("notified while " + (Visible ? "see-through" : "holstered") + " (" + list.Count + ")"));
        }

        /// <summary>The notification's two lines. Names and texts are the friends' own words, so they're never translated.</summary>
        internal static void AwayText(List<AwayLetter> list, string raven, bool withText, out string title, out string body)
        {
            var last = list[list.Count - 1];
            string count = list.Count > 1 ? " · " + list.Count : "";
            if (list.All(l => !l.Request && l.Key == last.Key))
            {
                title = last.Name + count;
                body = withText ? last.Text ?? "" : "";
                if (body.Trim().Length == 0) body = Lang.T(list.Count > 1 ? "New letters" : "New letter"); // an empty body would show nothing at all
            }
            else
            {
                title = raven + count;
                body = list.Count == 1 ? (last.Name.Length > 0 ? last.Name : Lang.T("Someone")) + " " + Lang.T("wants to be friends")
                    : string.Join(", ", list.Select(l => l.Name.Length > 0 ? l.Name : Lang.T("Someone")).Distinct());
            }
        }

        void OnBalloonClicked()
        {
            string key = balloonKey;
            balloonKey = null;
            if (key == null || !S.raven || raven == null) return;
            if (ghost) SetGhost(false);
            if (key.Length > 0 && raven.Find(key) != null) OpenRaven("chat", key, null);
            else OpenRaven("list", null, null);
        }

        // ───────────── a notification without Windows' own ding ─────────────
        // NotifyIcon.ShowBalloonTip can't ask for silence, and Windows' sound would play over Sidearm's (and when
        // Sidearm's sounds are off). The same call with NIIF_NOSOUND needs the icon's window and number, which
        // .NET Framework keeps private; if they aren't there, the ordinary notification is shown.

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        internal struct NotifyIconData
        {
            public int cbSize;
            public IntPtr hWnd;
            public int uID, uFlags, uCallbackMessage;
            public IntPtr hIcon;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 128)] public string szTip;
            public int dwState, dwStateMask;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 256)] public string szInfo;
            public int uVersion;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 64)] public string szInfoTitle;
            public int dwInfoFlags;
            public Guid guidItem;
            public IntPtr hBalloonIcon;
        }

        [DllImport("shell32.dll", CharSet = CharSet.Unicode, EntryPoint = "Shell_NotifyIconW")]
        static extern bool ShellNotifyIcon(int message, ref NotifyIconData data);

        void ShowQuietBalloon(string title, string text)
        {
            if (tray == null) return;
            title = Trim(title, 60); text = Trim(text, 250);
            try
            {
                var window = typeof(NotifyIcon).GetField("window", BindingFlags.Instance | BindingFlags.NonPublic);
                var id = typeof(NotifyIcon).GetField("id", BindingFlags.Instance | BindingFlags.NonPublic);
                var w = window != null ? window.GetValue(tray) as NativeWindow : null;
                if (w != null && w.Handle != IntPtr.Zero && id != null)
                {
                    const int NIM_MODIFY = 1, NIF_INFO = 0x10, NIIF_NOSOUND = 0x10;
                    var d = new NotifyIconData
                    {
                        hWnd = w.Handle, uID = Convert.ToInt32(id.GetValue(tray)), uFlags = NIF_INFO,
                        szTip = "", szInfo = text, szInfoTitle = title, dwInfoFlags = NIIF_NOSOUND
                    };
                    d.cbSize = Marshal.SizeOf(typeof(NotifyIconData));
                    if (ShellNotifyIcon(NIM_MODIFY, ref d)) return;
                }
                Log.Info("Quiet notification not possible, showing the ordinary one");
            }
            catch (Exception ex) { Log.Error("Quiet notification", ex); }
            try { tray.ShowBalloonTip(4000, title, text, ToolTipIcon.None); } catch (Exception) { }
        }
    }
}
