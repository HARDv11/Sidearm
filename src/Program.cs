using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Runtime.Versioning;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

[assembly: AssemblyTitle("Sidearm")]
[assembly: AssemblyProduct("Sidearm")]
[assembly: AssemblyDescription("Sidearm pocket browser: an always-on-top browser window you call up mid-game.")]
[assembly: AssemblyCompany("Sidearm project")]
[assembly: AssemblyCopyright("Copyright © 2026 Sidearm project")]
[assembly: AssemblyVersion("0.9.8.0")]
[assembly: AssemblyFileVersion("0.9.8.0")]
[assembly: AssemblyInformationalVersion("0.9.8")]

namespace Sidearm
{
    internal static class Program
    {
        public const string Version = "0.9.8 · Recon";
        /// <summary>The version as the interface shows it: the name is Розвідка in Ukrainian.</summary>
        public static string ShownVersion { get { return Lang.Code == "uk" ? Version.Replace("Recon", "Розвідка") : Version; } }
        public const string Tagline = "Switching to your sidearm is faster than opening a browser.";

        public static string AppDir, DataDir, UiDir;

        /// <summary>«Полігон» (proving ground): a test copy that runs beside the real one and can be broken freely.
        /// A file named proving-ground.txt next to Sidearm.exe turns it on: own instance, own data, own keys, no updates.</summary>
        public static bool ProvingGround;
        public const string ProvingGroundMarker = "proving-ground.txt";
        static string Tag { get { return ProvingGround ? ".ProvingGround" : ""; } }
        public static string InstanceName { get { return @"Local\Sidearm" + Tag + ".Instance"; } }
        public static string DrawEventName { get { return @"Local\Sidearm" + Tag + ".Draw"; } }

        [STAThread]
        private static int Main(string[] args)
        {
            AppDir = AppDomain.CurrentDomain.BaseDirectory.TrimEnd('\\', '/');
            ProvingGround = File.Exists(Path.Combine(AppDir, ProvingGroundMarker));
            WaitForOldCopy(args);

            bool firstInstance;
            var mutex = new Mutex(true, InstanceName, out firstInstance);
            if (!firstInstance)
            {
                // Already running: ask that instance to draw itself, then leave.
                try { using (var ev = EventWaitHandle.OpenExisting(DrawEventName)) ev.Set(); }
                catch (Exception) { }
                return 0;
            }

            Native.EnableDpiAwareness();
            DataDir = ResolveDataDir();
            Log.Verbose = ProvingGround; // the test copy keeps a detailed log
            Log.Init(Path.Combine(DataDir, "sidearm.log"));
            UiDir = Path.Combine(AppDir, "ui"); // before Updater.OnStartup, which cleans up in it
            if (Updater.OnStartup())
            {
                // a fresh update that keeps failing was rolled back: start the old version again
                mutex.ReleaseMutex(); mutex.Dispose();
                try { Process.Start(new ProcessStartInfo(Path.Combine(AppDir, "Sidearm.exe"), "--after-update " + Process.GetCurrentProcess().Id) { UseShellExecute = false }); } catch (Exception) { }
                return 0;
            }
            AppDomain.CurrentDomain.UnhandledException += (s, e) => Log.Error("Unhandled exception", e.ExceptionObject as Exception);
            Application.ThreadException += (s, e) => Log.Error("UI thread exception", e.Exception);
            Application.SetUnhandledExceptionMode(UnhandledExceptionMode.CatchException);
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);

            if (!File.Exists(Path.Combine(UiDir, "chrome.html")))
            {
                MessageBox.Show("The \"ui\" folder is missing next to Sidearm.exe.\nKeep the whole Sidearm folder together.", "Sidearm", MessageBoxButtons.OK, MessageBoxIcon.Error);
                return 1;
            }

            try { CoreWebView2Environment.SetLoaderDllFolderPath(AppDir); }
            catch (Exception ex) { Log.Error("SetLoaderDllFolderPath failed", ex); }

            string runtime = null;
            try { runtime = CoreWebView2Environment.GetAvailableBrowserVersionString(); }
            catch (WebView2RuntimeNotFoundException) { }
            catch (Exception ex) { Log.Error("WebView2 runtime check failed", ex); }
            if (string.IsNullOrEmpty(runtime))
            {
                Log.Info("WebView2 runtime not found");
                var answer = MessageBox.Show(
                    "Sidearm runs on the Microsoft Edge WebView2 Runtime, which isn't installed on this PC.\n\nOpen the download page?",
                    "Sidearm", MessageBoxButtons.YesNo, MessageBoxIcon.Information);
                if (answer == DialogResult.Yes)
                    try { Process.Start("https://go.microsoft.com/fwlink/p/?LinkId=2124703"); } catch (Exception) { }
                return 1;
            }

            try { System.Net.ServicePointManager.SecurityProtocol = (System.Net.SecurityProtocolType)(3072 | 12288); } // TLS 1.2 + 1.3
            catch (Exception) { try { System.Net.ServicePointManager.SecurityProtocol = (System.Net.SecurityProtocolType)3072; } catch (Exception) { } }

            Log.Info("Sidearm " + Version + (ProvingGround ? " [Proving Ground]" : "") + " starting. WebView2 runtime " + runtime + ". .NET " + Environment.Version + ". Data: " + DataDir);
            CrashCheck.Start(); // did the last session end normally? if not, copy Windows' crash record into the log
            if (!ProvingGround) Migrate.OfferIfFirstRun(); // a new copy in a new folder: bring the old sign-ins and tabs along (never into the test copy: it would clone the Raven identity)
            var settings = Settings.Load(Path.Combine(DataDir, "settings.json"));
            if (ProvingGround && settings.IsFirstRun) ProvingGroundDefaults(settings);
            bool startInTray = Array.Exists(args, a => string.Equals(a, "--tray", StringComparison.OrdinalIgnoreCase));

            using (var drawSignal = new EventWaitHandle(false, EventResetMode.AutoReset, DrawEventName))
            {
                var form = new MainForm(settings, drawSignal);
                form.Boot(startInTray);
                Application.Run(new ApplicationContext());
            }
            GC.KeepAlive(mutex);
            CrashCheck.End();
            Log.Info("Sidearm exited");
            return 0;
        }

        /// <summary>The test copy's first start: the same keys with Shift, so both copies can run at once, and no update checks.</summary>
        static void ProvingGroundDefaults(Settings s)
        {
            s.hotkey = WithShift(s.hotkey);
            s.ghostHotkey = WithShift(s.ghostHotkey);
            s.quickHotkey = WithShift(s.quickHotkey);
            s.updateCheck = false;
            try { s.Save(); } catch (Exception ex) { Log.Error("Proving ground: saving settings", ex); }
            Log.Info("Proving ground: first start. Keys " + s.hotkey + " / " + s.ghostHotkey + " / " + s.quickHotkey + ", update checks off");
        }

        /// <summary>"Alt+`" → "Alt+Shift+`". Keys that already use Shift stay as they are.</summary>
        public static string WithShift(string key)
        {
            if (string.IsNullOrEmpty(key)) return key;
            var parts = key.Split('+');
            if (Array.Exists(parts, p => string.Equals(p.Trim(), "Shift", StringComparison.OrdinalIgnoreCase))) return key;
            int last = key.EndsWith("++") ? key.Length - 2 : key.LastIndexOf('+');
            return last < 0 ? "Shift+" + key : key.Substring(0, last) + "+Shift" + key.Substring(last);
        }

        /// <summary>"--after-update 1234": the copy that just installed an update is still closing; let it finish.</summary>
        static void WaitForOldCopy(string[] args)
        {
            int i = Array.FindIndex(args, a => string.Equals(a, "--after-update", StringComparison.OrdinalIgnoreCase));
            int pid;
            if (i < 0 || i + 1 >= args.Length || !int.TryParse(args[i + 1], out pid)) return;
            try
            {
                using (var old = Process.GetProcessById(pid)) old.WaitForExit(20000);
                Thread.Sleep(800); // its browser engine closes right after it
            }
            catch (Exception) { } // already gone
        }

        /// <summary>Portable by default: a "data" folder beside the exe. Falls back to %LOCALAPPDATA%\Sidearm.</summary>
        private static string ResolveDataDir()
        {
            string local = Path.Combine(AppDir, "data");
            try
            {
                Directory.CreateDirectory(local);
                string probe = Path.Combine(local, ".write-test");
                File.WriteAllText(probe, "ok");
                File.Delete(probe);
                return local;
            }
            catch (Exception)
            {
                string fallback = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "Sidearm");
                Directory.CreateDirectory(fallback);
                return fallback;
            }
        }
    }
}
