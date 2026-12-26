using System;
using System.Runtime.InteropServices;

namespace Sidearm
{
    /// <summary>Win32 calls the WinForms layer doesn't expose.</summary>
    internal static class Native
    {
        public const int WM_HOTKEY = 0x0312;
        public const int WM_NCHITTEST = 0x0084;
        public const int WM_EXITSIZEMOVE = 0x0232;
        public const int WM_DPICHANGED = 0x02E0;

        public const int HTCLIENT = 1, HTLEFT = 10, HTRIGHT = 11, HTTOP = 12, HTTOPLEFT = 13,
            HTTOPRIGHT = 14, HTBOTTOM = 15, HTBOTTOMLEFT = 16, HTBOTTOMRIGHT = 17;

        public const uint MOD_ALT = 0x1, MOD_CONTROL = 0x2, MOD_SHIFT = 0x4, MOD_WIN = 0x8, MOD_NOREPEAT = 0x4000;


        public const int WS_EX_TOOLWINDOW = 0x00000080;
        public const int CS_DROPSHADOW = 0x00020000;

        [DllImport("user32.dll")] static extern short GetAsyncKeyState(int key);
        [DllImport("user32.dll")] static extern int GetSystemMetrics(int index);
        /// <summary>1.0: the main mouse button is down, wherever the pointer is (the right one for people who swapped them).</summary>
        public static bool LeftButtonDown() { return (GetAsyncKeyState(GetSystemMetrics(23) != 0 ? 2 : 1) & 0x8000) != 0; }

        public static bool KeyDown(int vk) { return (GetAsyncKeyState(vk) & 0x8000) != 0; }

        [StructLayout(LayoutKind.Sequential)] struct RawDevice { public ushort Page, Usage; public uint Flags; public IntPtr Target; }
        [DllImport("user32.dll", SetLastError = true)] static extern bool RegisterRawInputDevices(RawDevice[] list, uint count, uint size);
        [DllImport("user32.dll")] static extern uint GetRawInputData(IntPtr input, uint what, byte[] data, ref uint size, uint head);
        /// <summary>1.0: tells a window how the mouse moves even while a game has it (WM_INPUT), for the wheel around the crosshair. Only while its key is held.</summary>
        public static bool HearMouse(IntPtr hwnd, bool on)
        {
            try { return RegisterRawInputDevices(new[] { new RawDevice { Page = 1, Usage = 2, Flags = on ? 0x100u : 1u, Target = on ? hwnd : IntPtr.Zero } }, 1, (uint)Marshal.SizeOf(typeof(RawDevice))) && on; }
            catch (Exception) { return false; }
        }
        /// <summary>How far one WM_INPUT says it went; false for tablets and remote desktops, which tell a place instead.</summary>
        public static bool MouseMoved(IntPtr input, out int x, out int y)
        {
            x = y = 0; uint head = (uint)(8 + 2 * IntPtr.Size), size = 128; var b = new byte[128];
            uint got = GetRawInputData(input, 0x10000003, b, ref size, head); if (got == uint.MaxValue || got < head + 20 || BitConverter.ToInt32(b, 0) != 0) return false;
            if ((BitConverter.ToUInt16(b, (int)head) & 1) != 0) return false; x = BitConverter.ToInt32(b, (int)head + 12); y = BitConverter.ToInt32(b, (int)head + 16); return true;
        }

        [DllImport("user32.dll")] static extern bool SetWindowDisplayAffinity(IntPtr hwnd, uint affinity);
        /// <summary>1.0: keeps a window out of pictures of the screen (Windows 10 2004 and later; older ones refuse, and nothing changes).</summary>
        public static void HideFromCapture(IntPtr hwnd, bool on) { try { SetWindowDisplayAffinity(hwnd, on ? 0x11u : 0); } catch (Exception) { } }

        [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr hwnd);
        [DllImport("user32.dll")] static extern int ReleaseDC(IntPtr hwnd, IntPtr dc);
        [DllImport("gdi32.dll")] static extern int SetStretchBltMode(IntPtr dc, int mode);
        [DllImport("gdi32.dll")] static extern bool StretchBlt(IntPtr to, int x, int y, int w, int h, IntPtr from, int fx, int fy, int fw, int fh, uint op);
        /// <summary>1.0: a small picture of a piece of the screen, for frosted glass. Null when Windows won't give it, or it's all black (some games).</summary>
        public static System.Drawing.Bitmap ScreenPiece(System.Drawing.Rectangle r, int side)
        {
            var b = new System.Drawing.Bitmap(side, side, System.Drawing.Imaging.PixelFormat.Format32bppRgb); IntPtr screen = GetDC(IntPtr.Zero); bool ok = false;
            try
            {
                using (var g = System.Drawing.Graphics.FromImage(b))
                {
                    IntPtr dc = g.GetHdc();
                    try { SetStretchBltMode(dc, 4); ok = StretchBlt(dc, 0, 0, side, side, screen, r.X, r.Y, r.Width, r.Height, 0x00CC0020); } // 4 = averaged
                    finally { g.ReleaseHdc(dc); }
                }
            }
            finally { ReleaseDC(IntPtr.Zero, screen); }
            if (ok) { ok = false; for (int i = 0; i < 64 && !ok; i++) { var c = b.GetPixel(i % 8 * (side / 8), i / 8 * (side / 8)); ok = c.R + c.G + c.B > 12; } }
            if (ok) return b;
            b.Dispose(); return null;
        }

        [DllImport("user32.dll")] static extern bool SystemParametersInfo(uint action, uint param, out bool value, uint winIni);
        const uint SPI_GETCLIENTAREAANIMATION = 0x1042;
        /// <summary>1.0: Windows' "Animation effects" switch (Settings → Accessibility → Visual effects). True when unknown.</summary>
        public static bool AnimationsOn()
        {
            try { bool on; return !SystemParametersInfo(SPI_GETCLIENTAREAANIMATION, 0, out on, 0) || on; }
            catch (Exception) { return true; }
        }

        [DllImport("gdi32.dll")] public static extern IntPtr CreateRectRgn(int l, int t, int r, int b);
        [DllImport("gdi32.dll")] public static extern IntPtr CreateRoundRectRgn(int l, int t, int r, int b, int w, int h);
        [DllImport("gdi32.dll")] public static extern int CombineRgn(IntPtr dest, IntPtr a, IntPtr b, int mode);
        [DllImport("gdi32.dll")] public static extern bool DeleteObject(IntPtr obj);
        [DllImport("user32.dll")] public static extern int SetWindowRgn(IntPtr hwnd, IntPtr rgn, bool redraw);
        public const int RGN_OR = 2;

        [DllImport("user32.dll", SetLastError = true)]
        public static extern bool RegisterHotKey(IntPtr hWnd, int id, uint fsModifiers, uint vk);

        [DllImport("user32.dll", SetLastError = true)]
        public static extern bool UnregisterHotKey(IntPtr hWnd, int id);

        [DllImport("user32.dll")]
        public static extern IntPtr GetForegroundWindow();

        [DllImport("user32.dll")]
        public static extern bool SetForegroundWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        public static extern bool BringWindowToTop(IntPtr hWnd);

        [DllImport("user32.dll")]
        public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint processId);

        [DllImport("user32.dll")]
        public static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);

        [DllImport("kernel32.dll")]
        public static extern uint GetCurrentThreadId();

        [DllImport("user32.dll")] public static extern bool ReleaseCapture();
        [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr hwnd, int msg, IntPtr w, IntPtr l);
        [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr hwnd, IntPtr after, int x, int y, int cx, int cy, uint flags);
        public const int WM_NCLBUTTONDOWN = 0x00A1, HTCAPTION = 2, WM_ENTERSIZEMOVE = 0x0231;
        public static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);
        [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hwnd, uint cmd);
        [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
        [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd, out WRECT r);
        [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr hwnd, int index);
        [StructLayout(LayoutKind.Sequential)] struct WRECT { public int l, t, r, b; }

        /// <summary>1.0: another program's window lies over this one (tooltips and click-through layers don't count).</summary>
        public static bool CoveredByOthers(IntPtr hwnd, IntPtr also)
        {
            WRECT me, it; if (!GetWindowRect(hwnd, out me)) return false;
            uint own = GetCurrentProcessId();
            var h = hwnd;
            for (int i = 0; i < 200 && (h = GetWindow(h, 3)) != IntPtr.Zero; i++) // GW_HWNDPREV: the next one up
            {
                if (!IsWindowVisible(h) || !GetWindowRect(h, out it) || it.l >= me.r || it.r <= me.l || it.t >= me.b || it.b <= me.t) continue;
                uint pid; GetWindowThreadProcessId(h, out pid);
                if (pid == own && h != also || (GetWindowLong(h, -20) & 0x20) != 0) continue; // WS_EX_TRANSPARENT
                var c = new System.Text.StringBuilder(64); GetClassName(h, c, 64); string cls = c.ToString();
                if (cls == "tooltips_class32" || cls == "#32768") continue; // someone's tooltip or menu: short-lived
                return true;
            }
            return false;
        }
        [DllImport("kernel32.dll")] static extern uint GetCurrentProcessId();
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd, System.Text.StringBuilder name, int max);

        public const uint SWP_NOSIZE = 0x1, SWP_NOMOVE = 0x2, SWP_NOACTIVATE = 0x10;

        [DllImport("user32.dll")]
        public static extern IntPtr GetAncestor(IntPtr hwnd, uint flags);
        public const uint GA_ROOTOWNER = 3;

        [DllImport("user32.dll")]
        private static extern uint GetDpiForWindow(IntPtr hwnd);

        [DllImport("user32.dll")]
        private static extern bool SetProcessDpiAwarenessContext(IntPtr value);

        [DllImport("user32.dll")]
        private static extern bool SetProcessDPIAware();

        [DllImport("dwmapi.dll")]
        private static extern int DwmSetWindowAttribute(IntPtr hwnd, int attr, ref int value, int size);

        [DllImport("kernel32.dll", SetLastError = true)]
        private static extern IntPtr OpenProcess(uint access, bool inherit, int pid);

        [DllImport("kernel32.dll")]
        private static extern bool CloseHandle(IntPtr h);

        [DllImport("kernel32.dll", EntryPoint = "K32GetProcessMemoryInfo")]
        private static extern bool GetProcessMemoryInfo(IntPtr process, ref PROCESS_MEMORY_COUNTERS_EX2 counters, uint cb);

        [StructLayout(LayoutKind.Sequential)]
        private struct PROCESS_MEMORY_COUNTERS_EX2
        {
            public uint cb;
            public uint PageFaultCount;
            public UIntPtr PeakWorkingSetSize;
            public UIntPtr WorkingSetSize;
            public UIntPtr QuotaPeakPagedPoolUsage;
            public UIntPtr QuotaPagedPoolUsage;
            public UIntPtr QuotaPeakNonPagedPoolUsage;
            public UIntPtr QuotaNonPagedPoolUsage;
            public UIntPtr PagefileUsage;
            public UIntPtr PeakPagefileUsage;
            public UIntPtr PrivateUsage;
            public UIntPtr PrivateWorkingSetSize;
            public ulong SharedCommitUsage;
        }

        public static void EnableDpiAwareness()
        {
            try
            {
                // DPI_AWARENESS_CONTEXT_PER_MONITOR_AWARE_V2 = -4 (Windows 10 1703+)
                if (SetProcessDpiAwarenessContext(new IntPtr(-4))) return;
            }
            catch (Exception) { }
            try { SetProcessDPIAware(); } catch (Exception) { }
        }

        public static double Scale(IntPtr hwnd)
        {
            try
            {
                uint dpi = GetDpiForWindow(hwnd);
                if (dpi > 0) return dpi / 96.0;
            }
            catch (Exception) { }
            return 1.0;
        }

        /// <summary>Windows 11: rounded corners and a tinted 1px frame. Silently ignored elsewhere.</summary>
        public static void StyleFrame(IntPtr hwnd, int borderColorBgr, bool darkMode)
        {
            try
            {
                int round = 2; // DWMWCP_ROUND
                DwmSetWindowAttribute(hwnd, 33, ref round, 4);
                int color = borderColorBgr;
                DwmSetWindowAttribute(hwnd, 34, ref color, 4);
                int dark = darkMode ? 1 : 0;
                DwmSetWindowAttribute(hwnd, 20, ref dark, 4); // immersive dark mode
            }
            catch (Exception) { }
        }

        /// <summary>Private working set in bytes: the number Task Manager shows as "Memory".</summary>
        public static long PrivateWorkingSet(int pid)
        {
            const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000, PROCESS_VM_READ = 0x0010;
            IntPtr h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION | PROCESS_VM_READ, false, pid);
            if (h == IntPtr.Zero) h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
            if (h == IntPtr.Zero) return 0;
            try
            {
                var c = new PROCESS_MEMORY_COUNTERS_EX2();
                c.cb = (uint)Marshal.SizeOf(typeof(PROCESS_MEMORY_COUNTERS_EX2));
                if (GetProcessMemoryInfo(h, ref c, c.cb))
                {
                    ulong v = c.PrivateWorkingSetSize.ToUInt64();
                    if (v == 0) v = c.WorkingSetSize.ToUInt64();
                    return (long)v;
                }
                return 0;
            }
            catch (Exception) { return 0; }
            finally { CloseHandle(h); }
        }

        /// <summary>
        /// Windows only lets the foreground app hand focus away. A hotkey press usually grants us
        /// that right; if not, briefly join the foreground thread's input queue.
        /// </summary>
        public static void ForceForeground(IntPtr hwnd)
        {
            if (GetForegroundWindow() == hwnd) return;
            SetForegroundWindow(hwnd);
            if (GetForegroundWindow() == hwnd) return;
            uint pid;
            uint fgThread = GetWindowThreadProcessId(GetForegroundWindow(), out pid);
            uint me = GetCurrentThreadId();
            if (fgThread != 0 && fgThread != me)
            {
                AttachThreadInput(me, fgThread, true);
                BringWindowToTop(hwnd);
                SetForegroundWindow(hwnd);
                AttachThreadInput(me, fgThread, false);
            }
        }

        // ── 1.0: which window came to the front, told by Windows (nothing is asked in a loop, nothing goes into another program) ──
        public delegate void WinEventProc(IntPtr hook, uint ev, IntPtr hwnd, int obj, int child, uint thread, uint time);
        [DllImport("user32.dll")] public static extern IntPtr SetWinEventHook(uint from, uint to, IntPtr module, WinEventProc proc, uint pid, uint thread, uint flags);
        [DllImport("user32.dll")] public static extern bool UnhookWinEvent(IntPtr hook);
        public const uint EVENT_SYSTEM_FOREGROUND = 3, WINEVENT_OUTOFCONTEXT = 0;
        [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd, System.Text.StringBuilder s, int max);
        public static string WindowText(IntPtr hwnd) { var s = new System.Text.StringBuilder(200); GetWindowText(hwnd, s, 200); return s.ToString(); }

        /// <summary>The window fills its whole screen, taskbar included: a game, or something like one.</summary>
        public static bool CoversScreen(IntPtr hwnd)
        {
            WRECT r; if (!IsWindowVisible(hwnd) || !GetWindowRect(hwnd, out r)) return false;
            var b = System.Windows.Forms.Screen.FromHandle(hwnd).Bounds;
            return r.l <= b.Left && r.t <= b.Top && r.r >= b.Right && r.b >= b.Bottom;
        }

        public static int ForegroundProcessId()
        {
            uint pid;
            GetWindowThreadProcessId(GetForegroundWindow(), out pid);
            return (int)pid;
        }

        /// <summary>The foreground app's process name, for log lines ("explorer", "ForzaHorizon5"); "?" if unknown.</summary>
        public static string ForegroundProcessName()
        {
            try { return System.Diagnostics.Process.GetProcessById(ForegroundProcessId()).ProcessName; }
            catch (Exception) { return "?"; }
        }

        /// <summary>Parses "Alt+`", "Ctrl+Shift+Space", "Alt+F1" into RegisterHotKey arguments.</summary>
        public static bool ParseHotkey(string text, out uint mods, out uint vk)
        {
            mods = 0; vk = 0;
            if (string.IsNullOrWhiteSpace(text)) return false;
            string[] parts = text.Split('+');
            for (int i = 0; i < parts.Length; i++)
            {
                string p = parts[i].Trim();
                // "Alt++" style: an empty part means the key itself is '+'
                if (p.Length == 0) { if (i == parts.Length - 1) vk = 0xBB; continue; }
                string l = p.ToLowerInvariant();
                if (i < parts.Length - 1)
                {
                    if (l == "alt") mods |= MOD_ALT;
                    else if (l == "ctrl" || l == "control") mods |= MOD_CONTROL;
                    else if (l == "shift") mods |= MOD_SHIFT;
                    else if (l == "win" || l == "windows") mods |= MOD_WIN;
                    else return false;
                    continue;
                }
                if (l == "`" || l == "~" || l == "backtick" || l == "tilde") vk = 0xC0;
                else if (l == "space") vk = 0x20;
                else if (l == "tab") vk = 0x09;
                else if (l.Length == 1 && l[0] >= 'a' && l[0] <= 'z') vk = (uint)char.ToUpperInvariant(l[0]);
                else if (l.Length == 1 && l[0] >= '0' && l[0] <= '9') vk = l[0];
                else if (l.StartsWith("f") && l.Length <= 3)
                {
                    int n;
                    if (int.TryParse(l.Substring(1), out n) && n >= 1 && n <= 24) vk = (uint)(0x70 + n - 1);
                }
            }
            return vk != 0;
        }

        // ── 0.9.8: where downloads go, and marking them as downloaded ──

        [DllImport("shell32.dll", CharSet = CharSet.Unicode)]
        static extern int SHGetKnownFolderPath([MarshalAs(UnmanagedType.LPStruct)] Guid id, uint flags, IntPtr token, out IntPtr path);

        static string downloadsDir;

        /// <summary>The user's Downloads folder, wherever Windows says it is (it can be moved to another drive).</summary>
        public static string DownloadsDir()
        {
            if (downloadsDir != null) return downloadsDir;
            string dir = null;
            IntPtr p = IntPtr.Zero;
            try
            {
                if (SHGetKnownFolderPath(new Guid("374DE290-123F-4565-9164-39C4925E467B"), 0, IntPtr.Zero, out p) == 0) dir = Marshal.PtrToStringUni(p);
            }
            catch (Exception) { }
            finally { if (p != IntPtr.Zero) Marshal.FreeCoTaskMem(p); }
            if (string.IsNullOrEmpty(dir)) dir = System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.UserProfile), "Downloads");
            return downloadsDir = dir;
        }

        [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
        static extern Microsoft.Win32.SafeHandles.SafeFileHandle CreateFileW(string name, uint access, uint share, IntPtr security, uint creation, uint flags, IntPtr template);

        /// <summary>
        /// Marks a file as coming from the internet, as browsers do (the "Zone.Identifier" note beside it), so
        /// SmartScreen and Office treat it as a download. .NET's own file calls refuse the ":" in the name.
        /// </summary>
        public static void MarkFromInternet(string path, string from)
        {
            try
            {
                string text = "[ZoneTransfer]\r\nZoneId=3\r\n";
                if (!string.IsNullOrEmpty(from) && (from.StartsWith("https://", StringComparison.OrdinalIgnoreCase) || from.StartsWith("http://", StringComparison.OrdinalIgnoreCase)))
                    text += "HostUrl=" + (from.Length > 2000 ? from.Substring(0, 2000) : from).Replace("\r", "").Replace("\n", "") + "\r\n";
                var h = CreateFileW(path + ":Zone.Identifier", 0x40000000 /* GENERIC_WRITE */, 0, IntPtr.Zero, 2 /* CREATE_ALWAYS */, 0x80, IntPtr.Zero);
                if (h.IsInvalid) { h.Dispose(); return; } // not NTFS (a FAT stick): nothing to mark
                using (var f = new System.IO.FileStream(h, System.IO.FileAccess.Write))
                {
                    var b = System.Text.Encoding.ASCII.GetBytes(text);
                    f.Write(b, 0, b.Length);
                }
            }
            catch (Exception) { }
        }
    }
}
