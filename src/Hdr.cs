using System;
using System.Collections.Generic;
using System.Drawing;
using System.Globalization;
using System.Runtime.InteropServices;
using System.Text;
using System.Windows.Forms;

namespace Sidearm
{
    /// <summary>
    /// 1.0: which monitors are in HDR and how bright Windows shows an ordinary window's white there, and the arithmetic of
    /// softening it. Windows draws such a white at the "SDR content brightness" (Settings → System → Display → HDR), given
    /// here in nits. Everything is worked out from that number, so turning Windows' slider down leaves Sidearm less to do.
    /// </summary>
    internal static class Hdr
    {
        /// <summary>One monitor. White is 0 when Windows didn't say, and then nothing is softened.</summary>
        internal struct Screen { public bool On; public double White; }

        const int QDC_ONLY_ACTIVE_PATHS = 2, PathSize = 72, ModeSize = 64;
        [DllImport("user32.dll")] static extern int GetDisplayConfigBufferSizes(uint flags, out uint paths, out uint modes);
        [DllImport("user32.dll")] static extern int QueryDisplayConfig(uint flags, ref uint paths, [Out] byte[] path, ref uint modes, [Out] byte[] mode, IntPtr topology);
        [DllImport("user32.dll")] static extern int DisplayConfigGetDeviceInfo([In, Out] byte[] packet);
        [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr hwnd, uint flags);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool GetMonitorInfo(IntPtr monitor, ref MONITORINFOEX info);
        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        struct MONITORINFOEX
        {
            public int Size, L, T, R, B, WL, WT, WR, WB; public uint Flags;
            [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string Device;
        }

        /// <summary>A question to the display driver: DISPLAYCONFIG_DEVICE_INFO_HEADER (type, size, adapter, id), then room for the answer. Null when refused.</summary>
        static byte[] Ask(int type, int size, byte[] path, int adapterAt)
        {
            var b = new byte[size];
            BitConverter.GetBytes(type).CopyTo(b, 0);
            BitConverter.GetBytes(size).CopyTo(b, 4);
            Array.Copy(path, adapterAt, b, 8, 12); // LUID and id lie next to each other in a path, as they do here
            return DisplayConfigGetDeviceInfo(b) == 0 ? b : null;
        }

        /// <summary>Every monitor by its Windows name (\\.\DISPLAY1). Empty when Windows won't say.</summary>
        public static Dictionary<string, Screen> Query()
        {
            var all = new Dictionary<string, Screen>(StringComparer.OrdinalIgnoreCase);
            try
            {
                uint np, nm;
                if (GetDisplayConfigBufferSizes(QDC_ONLY_ACTIVE_PATHS, out np, out nm) != 0) return all;
                byte[] paths = new byte[np * PathSize], modes = new byte[nm * ModeSize];
                if (QueryDisplayConfig(QDC_ONLY_ACTIVE_PATHS, ref np, paths, ref nm, modes, IntPtr.Zero) != 0) return all; // it changed in between: the next look gets it
                for (int i = 0; i < np; i++)
                {
                    int source = i * PathSize, target = source + 20;
                    var name = Ask(1, 84, paths, source);
                    if (name == null) continue;
                    string device = Encoding.Unicode.GetString(name, 20, 64).TrimEnd('\0');
                    var s = new Screen { On = IsHdr(Ask(15, 36, paths, target), Ask(9, 32, paths, target)) };
                    if (s.On) { var w = Ask(11, 24, paths, target); if (w != null) s.White = BitConverter.ToUInt32(w, 20) / 1000.0 * 80; }
                    Screen had;
                    if (!all.TryGetValue(device, out had) || !had.On) all[device] = s; // a mirrored picture: HDR if either is
                }
            }
            catch (Exception ex) { Log.Info("HDR: couldn't ask Windows: " + ex.Message); }
            return all;
        }

        /// <summary>
        /// Windows 11 24H2 says the mode outright (…ADVANCED_COLOR_INFO_2: 0 SDR, 1 wide color, 2 HDR). Before that there is one
        /// "advanced color" bit for both, and wide color on an SDR monitor (auto color management) also sets "wide color enforced".
        /// </summary>
        internal static bool IsHdr(byte[] newer, byte[] older)
        {
            if (newer != null) return BitConverter.ToInt32(newer, 32) == 2;
            return older != null && (BitConverter.ToInt32(older, 20) & 6) == 2;
        }

        /// <summary>The Windows name of the monitor a window is on (most of it).</summary>
        public static string DeviceOf(IntPtr hwnd)
        {
            try
            {
                var mi = new MONITORINFOEX { Size = Marshal.SizeOf(typeof(MONITORINFOEX)) };
                return GetMonitorInfo(MonitorFromWindow(hwnd, 2), ref mi) ? mi.Device : "";
            }
            catch (Exception) { return ""; }
        }

        // ───────────── the arithmetic ─────────────

        /// <summary>How opaque a black sheet over the window brings its white from <paramref name="white"/> nits to <paramref name="level"/>
        /// (in HDR Windows mixes windows in linear light, so this is the plain ratio). 0: nothing to do.</summary>
        internal static double Dim(Screen s, double level) { return s.On && s.White > level && level > 0 ? 1 - level / s.White : 0; }

        /// <summary>Where the pages' white should end (0-1, as CSS counts) to be <paramref name="paper"/> nits under a window already brought to <paramref name="level"/>. 1: leave it.</summary>
        internal static double PaperEnd(Screen s, double level, double paper)
        {
            if (!s.On || s.White <= 0) return 1;
            double x = paper / Math.Min(s.White, level);
            if (x >= 0.97) return 1;
            return x <= 0.0031308 ? 12.92 * x : 1.055 * Math.Pow(x, 1 / 2.4) - 0.055;
        }

        /// <summary>The curve itself: dark and middle tones stay, the light ones bend smoothly down to <paramref name="end"/>.</summary>
        internal static double Bend(double x, double end)
        {
            double knee = end / 2;
            if (end >= 1 || x <= knee) return x;
            double t = (x - knee) / (1 - knee), a = (1 - knee) / (end - knee);
            return knee + (end - knee) * a * t / (1 + (a - 1) * t);
        }

        /// <summary>The curve for an SVG filter's tableValues; "" when there is nothing to soften.</summary>
        internal static string Table(double end)
        {
            if (end >= 1) return "";
            var sb = new StringBuilder();
            for (int i = 0; i <= 32; i++) sb.Append(i > 0 ? " " : "").Append(Bend(i / 32.0, end).ToString("0.####", CultureInfo.InvariantCulture));
            return sb.ToString();
        }

        /// <summary>A color the engine paints by itself (behind a page that hasn't painted yet), bent like the page.</summary>
        internal static Color Bend(Color c, double end)
        {
            return Color.FromArgb(c.A, (int)Math.Round(Bend(c.R / 255.0, end) * 255), (int)Math.Round(Bend(c.G / 255.0, end) * 255), (int)Math.Round(Bend(c.B / 255.0, end) * 255));
        }
    }

    /// <summary>
    /// 1.0: a black see-through sheet that lies exactly over one of Sidearm's windows and dims it on an HDR monitor. Clicks go
    /// through it, it never takes the focus, and pictures of the screen don't have it.
    /// </summary>
    internal sealed class HdrShade : Form
    {
        readonly Form under;
        double dim;

        public HdrShade(Form under)
        {
            this.under = under;
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            StartPosition = FormStartPosition.Manual;
            BackColor = Color.Black;
            Opacity = 0;
            Owner = under; // Windows keeps an owned window right above its owner
            under.LocationChanged += Follow;
            under.SizeChanged += Follow;
            under.VisibleChanged += Follow;
        }

        protected override bool ShowWithoutActivation { get { return true; } }
        protected override CreateParams CreateParams
        {
            get { var cp = base.CreateParams; cp.ExStyle |= 0x20 | 0x80000 | 0x08000000 | Native.WS_EX_TOOLWINDOW; return cp; } // transparent to clicks, layered, no activation
        }

        protected override void OnHandleCreated(EventArgs e)
        {
            base.OnHandleCreated(e);
            Native.HideFromCapture(Handle, true);
            Native.StyleFrame(Handle, unchecked((int)0xFFFFFFFE), true); // the same round corners, no border line (DWMWA_COLOR_NONE)
        }

        /// <summary>0: gone, 1: black.</summary>
        public void Set(double value) { dim = value; Follow(null, null); }

        void Follow(object sender, EventArgs e)
        {
            if (IsDisposed || under.IsDisposed) return;
            bool show = dim > 0.005 && under.Visible && under.WindowState != FormWindowState.Minimized;
            if (!show) { if (Visible) Hide(); return; }
            if (Bounds != under.Bounds) Bounds = under.Bounds;
            double o = dim * under.Opacity; // a see-through window: the game behind it isn't ours to dim
            if (Math.Abs(Opacity - o) > 0.001) Opacity = o;
            if (!Visible) Show();
        }

        protected override void Dispose(bool disposing)
        {
            if (disposing) { under.LocationChanged -= Follow; under.SizeChanged -= Follow; under.VisibleChanged -= Follow; }
            base.Dispose(disposing);
        }
    }
}
