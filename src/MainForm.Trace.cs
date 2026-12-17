using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

namespace Sidearm
{
    /// <summary>
    /// The test copy's detailed log (Proving Ground only, Log.Verbose): navigation with timings and HTTP codes, which
    /// messages pages and the strip send, JavaScript errors and console errors from every view, hotkeys, draw / holster /
    /// ghost, and memory once a minute. A real copy never runs any of this.
    /// </summary>
    partial class MainForm
    {
        readonly Dictionary<ulong, Stopwatch> navClock = new Dictionary<ulong, Stopwatch>();
        System.Windows.Forms.Timer traceMemTimer;

        /// <summary>An address short enough for one log line: long query strings are cut.</summary>
        internal static string ShortUrl(string url)
        {
            if (string.IsNullOrEmpty(url)) return "";
            int q = url.IndexOf('?');
            string s = q >= 0 && url.Length - q > 120 ? url.Substring(0, q) + "?…" : url;
            return s.Length > 300 ? s.Substring(0, 300) + "…" : s;
        }

        void TraceNavStart(CoreWebView2NavigationStartingEventArgs e)
        {
            if (navClock.Count > 200) navClock.Clear();
            navClock[e.NavigationId] = Stopwatch.StartNew();
            Log.Trace("Go → " + ShortUrl(e.Uri) + (e.IsUserInitiated ? " (click)" : "") + (e.IsRedirected ? " (redirect)" : ""));
        }

        void TraceNavDone(CoreWebView2 core, CoreWebView2NavigationCompletedEventArgs e)
        {
            Stopwatch sw;
            string ms = navClock.TryGetValue(e.NavigationId, out sw) ? sw.ElapsedMilliseconds + " ms" : "? ms";
            navClock.Remove(e.NavigationId);
            string code = "";
            try { code = " · HTTP " + e.HttpStatusCode; } catch (Exception) { }
            Log.Trace((e.IsSuccess ? "Loaded " : "Failed ") + ShortUrl(core.Source) + " · " + ms + code + (e.IsSuccess ? "" : " · " + e.WebErrorStatus));
        }

        /// <summary>JavaScript errors and the browser's own error lines (blocked requests, CSP, failed loads) from one view.</summary>
        internal static void TraceDevTools(CoreWebView2 core, string who)
        {
            if (!Log.Verbose || core == null) return;
            try
            {
                core.GetDevToolsProtocolEventReceiver("Runtime.exceptionThrown").DevToolsProtocolEventReceived += (s, e) =>
                {
                    var d = Json.Parse(e.ParameterObjectAsJson);
                    var det = d != null && d.ContainsKey("exceptionDetails") ? d["exceptionDetails"] as Dictionary<string, object> : null;
                    if (det == null) return;
                    var ex = det.ContainsKey("exception") ? det["exception"] as Dictionary<string, object> : null;
                    string text = (ex != null ? Json.Str(ex, "description") : null) ?? Json.Str(det, "text") ?? "?";
                    text = text.Split('\n')[0];
                    string where = ShortUrl(Json.Str(det, "url") ?? core.Source) + ":" + (Json.Num(det, "lineNumber", -1) + 1);
                    Log.TraceRate("js " + who + text, "JS error in " + who + ": " + Cut(text, 240) + " · " + where);
                };
                core.GetDevToolsProtocolEventReceiver("Log.entryAdded").DevToolsProtocolEventReceived += (s, e) =>
                {
                    var d = Json.Parse(e.ParameterObjectAsJson);
                    var en = d != null && d.ContainsKey("entry") ? d["entry"] as Dictionary<string, object> : null;
                    if (en == null) return;
                    string level = Json.Str(en, "level") ?? "";
                    if (level != "error" && level != "warning") return;
                    string text = Cut((Json.Str(en, "text") ?? "").Split('\n')[0], 240);
                    Log.TraceRate("log " + who + text, "Console " + level + " in " + who + " (" + Json.Str(en, "source") + "): " + text + " · " + ShortUrl(Json.Str(en, "url") ?? core.Source));
                };
                foreach (var domain in new[] { "Runtime.enable", "Log.enable" })
                    core.CallDevToolsProtocolMethodAsync(domain, "{}").ContinueWith(t => { if (t.IsFaulted) Log.Error("Proving ground: " + domain + " for " + who, t.Exception); });
            }
            catch (Exception ex) { Log.Error("Proving ground: DevTools hooks for " + who, ex); }
        }

        static string Cut(string s, int n) { return s == null ? "" : s.Length > n ? s.Substring(0, n) + "…" : s; }

        void StartMemoryTrace()
        {
            if (!Log.Verbose || traceMemTimer != null) return;
            Log.Trace("Proving ground: detailed log on (pages, messages, JS errors, hotkeys, memory every minute)");
            traceMemTimer = new System.Windows.Forms.Timer { Interval = 60000 };
            traceMemTimer.Tick += (s, e) => TraceMemory();
            traceMemTimer.Start();
        }

        void TraceMemory()
        {
            string line = MemoryLine();
            if (line != null) Log.Trace(line);
        }

        /// <summary>
        /// 0.9.8: the memory of every Sidearm process together (the shell and all the engine's), so the log has real
        /// numbers to compare. Every copy writes it once an hour and after holstering; the test copy every minute.
        /// </summary>
        string MemoryLine()
        {
            try
            {
                long shell, engine = 0; int n = 0;
                using (var me = Process.GetCurrentProcess()) shell = me.WorkingSet64;
                if (env != null)
                    foreach (var p in env.GetProcessInfos())
                    {
                        try { using (var pr = Process.GetProcessById(p.ProcessId)) { engine += pr.WorkingSet64; n++; } }
                        catch (Exception) { } // it may have ended since
                    }
                Func<long, string> mb = b => (b / (1024 * 1024)).ToString();
                return "Memory: Sidearm " + mb(shell) + " MB + engine " + mb(engine) + " MB in " + n + " processes = " + mb(shell + engine) + " MB · "
                    + tabs.Count + " tabs" + (Visible ? " · drawn" : " · holstered") + (ghost ? " · ghost" : "");
            }
            catch (Exception ex) { Log.Error("Memory line", ex); return null; }
        }

        System.Windows.Forms.Timer memHourTimer;
        void StartMemoryLog()
        {
            if (memHourTimer != null) return;
            memHourTimer = new System.Windows.Forms.Timer { Interval = 3600000 };
            memHourTimer.Tick += (s, e) => { if (!Log.Verbose) { var l = MemoryLine(); if (l != null) Log.Info(l); } };
            memHourTimer.Start();
        }
    }
}
