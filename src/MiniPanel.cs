using System;
using System.Collections.Generic;
using System.Drawing;
using System.Runtime.InteropServices;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

namespace Sidearm
{
    /// <summary>
    /// 1.0: the window of the mini-player's editor (ui\mini.html). It stands beside the player and never takes the focus
    /// by itself, so a game under it keeps running. Made when it's needed and dropped as it closes (not at once: "close" comes from the view itself).
    /// </summary>
    internal sealed class MiniPanel : Form
    {
        public readonly WebView2 View;
        public bool Ready, Dragged; // Dragged: put somewhere by hand, so it isn't moved out of the player's way any more
        public event Action<Dictionary<string, object>> Message;
        public event Action<int> Fits; // the page says how tall it is, in its own pixels
        const string Page = "mini.html";

        [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hwnd, int cmd);

        public MiniPanel(Color back)
        {
            Text = "Sidearm \u00B7 mini-player editor";
            FormBorderStyle = FormBorderStyle.None; ShowInTaskbar = false; TopMost = true; StartPosition = FormStartPosition.Manual;
            BackColor = back;
            View = new WebView2 { Dock = DockStyle.Fill, DefaultBackgroundColor = back };
            Controls.Add(View);
        }

        protected override CreateParams CreateParams
        {
            get { var cp = base.CreateParams; cp.ExStyle |= Native.WS_EX_TOOLWINDOW; cp.ClassStyle |= Native.CS_DROPSHADOW; return cp; }
        }

        public async Task Init(CoreWebView2Environment env, double zoom)
        {
            var h = View.Handle;
            await View.EnsureCoreWebView2Async(env);
            var core = View.CoreWebView2; var s = core.Settings;
            s.AreDevToolsEnabled = s.AreDefaultContextMenusEnabled = s.AreBrowserAcceleratorKeysEnabled = s.IsZoomControlEnabled = s.IsStatusBarEnabled = s.IsGeneralAutofillEnabled = s.IsPasswordAutosaveEnabled = false;
            if (Math.Abs(zoom - 1.0) > 0.01) View.ZoomFactor = zoom;
            core.SetVirtualHostNameToFolderMapping(MainForm.Host, Program.UiDir, CoreWebView2HostResourceAccessKind.DenyCors);
            core.NavigationStarting += (sender, e) => { if (!e.Uri.StartsWith(MainForm.UiOrigin + Page, StringComparison.OrdinalIgnoreCase)) e.Cancel = true; };
            core.NewWindowRequested += (sender, e) => e.Handled = true;
            core.ProcessFailed += (sender, e) => Log.Info("The mini-player's editor: process failed (" + e.ProcessFailedKind + ")");
            MainForm.TraceDevTools(core, "the mini-player's editor");
            core.WebMessageReceived += (sender, e) =>
            {
                if (!e.Source.StartsWith(MainForm.UiOrigin + Page, StringComparison.OrdinalIgnoreCase)) return;
                var m = Json.Parse(e.WebMessageAsJson); if (m == null) return;
                string t = Json.Str(m, "t");
                if (t == "fit") { var f = Fits; if (f != null) f((int)Json.Num(m, "h", 0)); return; }
                if (t == "drag") { StartDrag(); return; }
                if (t == "ready") Ready = true;
                var on = Message; if (on != null) on(m);
            };
            core.Navigate(MainForm.UiOrigin + Page);
        }

        public void Post(object message)
        {
            try { if (Ready && View.CoreWebView2 != null) View.CoreWebView2.PostWebMessageAsJson(Json.Serialize(message)); }
            catch (Exception ex) { Log.Error("The mini-player's editor", ex); }
        }

        /// <summary>Shown without taking the focus from the game.</summary>
        public void ShowQuietly()
        {
            if (!Visible) { ShowWindow(Handle, 8); Visible = true; } // SW_SHOWNA
            Native.SetWindowPos(Handle, Native.HWND_TOPMOST, 0, 0, 0, 0, Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE);
            MainForm.KickView(View, false);
        }

        /// <summary>Its header hands the press to Windows as if it landed on a title bar.</summary>
        void StartDrag()
        {
            Dragged = true; Native.ReleaseCapture(); var c = Cursor.Position;
            Native.PostMessage(Handle, Native.WM_NCLBUTTONDOWN, (IntPtr)Native.HTCAPTION, (IntPtr)((c.Y << 16) | (c.X & 0xFFFF)));
        }

        protected override void OnFormClosing(FormClosingEventArgs e)
        {
            if (e.CloseReason == CloseReason.UserClosing) { e.Cancel = true; Hide(); return; }
            base.OnFormClosing(e);
        }

        /// <summary>Beside what it changes: right of it, left, below, above; with no room anywhere, in the corner farthest from it.</summary>
        internal static Point Beside(Rectangle of, Size size, Rectangle area, int gap)
        {
            Func<int, int, int, int> hold = (v, lo, hi) => Math.Max(lo, Math.Min(Math.Max(lo, hi), v));
            int x = hold(of.X, area.X + gap, area.Right - size.Width - gap), y = hold(of.Y, area.Y + gap, area.Bottom - size.Height - gap);
            if (of.Right + gap + size.Width <= area.Right) return new Point(of.Right + gap, y);
            if (of.X - gap - size.Width >= area.X) return new Point(of.X - gap - size.Width, y);
            if (of.Bottom + gap + size.Height <= area.Bottom) return new Point(x, of.Bottom + gap);
            if (of.Y - gap - size.Height >= area.Y) return new Point(x, of.Y - gap - size.Height);
            bool left = of.X + of.Width / 2 > area.X + area.Width / 2, top = of.Y + of.Height / 2 > area.Y + area.Height / 2;
            return new Point(left ? area.X + gap : Math.Max(area.X, area.Right - size.Width - gap), top ? area.Y + gap : Math.Max(area.Y, area.Bottom - size.Height - gap));
        }
    }
}
