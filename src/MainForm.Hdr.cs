using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Win32;

namespace Sidearm
{
    /// <summary>
    /// 1.0: softer on an HDR monitor (Settings → Look). Two steps, both in nits: a dark sheet over each window brings all of it to
    /// S.hdrLevel, and the pages' own light tones bend down to S.hdrWhite (ui/inject.js). On an SDR monitor neither exists.
    /// </summary>
    internal sealed partial class MainForm
    {
        Dictionary<string, Hdr.Screen> hdrScreens = new Dictionary<string, Hdr.Screen>();
        readonly Dictionary<Form, HdrShade> shades = new Dictionary<Form, HdrShade>();
        readonly HashSet<Form> hdrSeen = new HashSet<Form>(); // pop-outs already watched
        readonly Timer hdrTimer = new Timer { Interval = 4000 };
        bool hdrStarted, hdrAsking, hdrShot, hdrFilm;
        string hdrSaid;

        void StartHdr()
        {
            if (hdrStarted) return;
            hdrStarted = true;
            hdrScreens = Hdr.Query();
            // a monitor added, or HDR switched. Windows' brightness slider tells nobody, so that one is looked up while a window is on screen
            SystemEvents.DisplaySettingsChanged += (s, e) => { try { BeginInvoke(new Action(LookAtHdr)); } catch (Exception) { } };
            hdrTimer.Tick += (s, e) => { if (S.hdrSoft && HdrWindows().Any(w => w.Visible)) LookAtHdr(); };
            hdrTimer.Start();
            ApplyHdr();
        }

        async void LookAtHdr()
        {
            if (hdrAsking || !hdrStarted) return;
            hdrAsking = true;
            try { hdrScreens = await Task.Run(() => Hdr.Query()); ApplyHdr(); }
            catch (Exception ex) { Log.Error("HDR", ex); }
            finally { hdrAsking = false; }
        }

        IEnumerable<Form> HdrWindows()
        {
            yield return this;
            foreach (var f in Floats()) yield return f;
            if (ravenWin != null) yield return ravenWin;
            if (quick != null) yield return quick;
            foreach (var f in Application.OpenForms.OfType<ImageWindow>().ToList()) yield return f;
        }

        /// <summary>The monitor a window is on; "not HDR" when softening is off.</summary>
        Hdr.Screen HdrOf(Form f)
        {
            Hdr.Screen s;
            return S.hdrSoft && f != null && f.IsHandleCreated && hdrScreens.TryGetValue(Hdr.DeviceOf(f.Handle), out s) ? s : new Hdr.Screen();
        }

        double PaperEndOf(Tab tab) { return Hdr.PaperEnd(HdrOf(tab != null && tab.Pop != null && !tab.Pop.IsDisposed ? tab.Pop : (Form)this), S.hdrLevel, S.hdrWhite); }

        /// <summary>What the engine paints behind a page that hasn't painted yet.</summary>
        System.Drawing.Color PageBack(Tab tab) { return Hdr.Bend(PageColor, PaperEndOf(tab)); }

        /// <summary>A new window of Sidearm's: covered from the moment it shows, and looked at again on another monitor.</summary>
        void WatchHdr(Form f)
        {
            f.VisibleChanged += (s, e) => { if (f.Visible) ApplyHdr(); };
            f.LocationChanged += (s, e) => HdrMoved(f);
        }

        /// <summary>Sheets and pages for the monitors as they are now. Cheap when nothing changed.</summary>
        void ApplyHdr()
        {
            if (!hdrStarted || IsDisposed) return;
            try
            {
                foreach (var gone in shades.Where(p => p.Key.IsDisposed).Select(p => p.Key).ToList()) { shades[gone].Dispose(); shades.Remove(gone); }
                hdrSeen.RemoveWhere(f => f.IsDisposed);
                foreach (var w in HdrWindows().ToList())
                {
                    if (w.IsDisposed || !w.IsHandleCreated) continue;
                    var screen = HdrOf(w);
                    double dim = Hdr.Dim(screen, S.hdrLevel);
                    if (w == this && fullscreen && hdrFilm) dim = 0; // an HDR film on the whole window: its light is meant
                    else if (w == this && hdrShot) dim = Math.Max(dim, Hdr.Dim(screen, Math.Min(S.hdrLevel, S.hdrWhite)));
                    HdrShade shade;
                    if (!shades.TryGetValue(w, out shade))
                    {
                        if (dim <= 0) continue; // without HDR there is no sheet at all
                        shades[w] = shade = new HdrShade(w);
                    }
                    shade.Set(dim);
                }
                foreach (var t in HdrTabs()) SendSoft(t);
                var mine = HdrOf(this);
                string say = hdrScreens.Count == 0 ? "no answer from Windows" : string.Join(", ", hdrScreens.OrderBy(p => p.Key).Select(p => p.Key.Replace(@"\\.\", "") + (p.Value.On ? " HDR, white " + Math.Round(p.Value.White) + " nits" : " SDR")).ToArray())
                    + (mine.On ? "; Sidearm at " + Math.Min(S.hdrLevel, Math.Round(mine.White)) + ", pages' white at " + Math.Min(S.hdrWhite, Math.Min(S.hdrLevel, Math.Round(mine.White))) : "");
                if (say != hdrSaid) { hdrSaid = say; Log.Info("HDR: " + say); PushSettingsSnapshot(); }
            }
            catch (Exception ex) { Log.Error("HDR", ex); }
        }

        string hdrDevice = "";
        /// <summary>A window moved: only another monitor matters.</summary>
        void HdrMoved(Form f)
        {
            if (!hdrStarted || !f.IsHandleCreated) return;
            string now = f.GetHashCode() + Hdr.DeviceOf(f.Handle);
            if (now == hdrDevice) return;
            hdrDevice = now;
            ApplyHdr();
        }

        IEnumerable<Tab> HdrTabs() { foreach (var t in tabs) yield return t; if (glance != null) yield return glance; }

        /// <summary>Tells a page the curve for its light tones if it has another one.</summary>
        void SendSoft(Tab tab)
        {
            if (tab.View == null || tab.View.CoreWebView2 == null) return;
            string table = Hdr.Table(PaperEndOf(tab));
            if (table == (tab.Soft ?? "")) return;
            tab.Soft = table;
            tab.View.DefaultBackgroundColor = PageBack(tab);
            PostToContent(tab, new { t = "soft", table = table });
            RenewSoftSoon();
        }

        Timer softTimer;
        /// <summary>The pages opened from now on start with the new curve. Once, after a slider or a move has settled.</summary>
        void RenewSoftSoon()
        {
            if (softTimer == null) { softTimer = new Timer { Interval = 400 }; softTimer.Tick += (s, e) => { softTimer.Stop(); RefreshInjection(); }; }
            softTimer.Stop(); softTimer.Start();
        }

        TaskCompletionSource<bool> softGone;

        /// <summary>
        /// A screenshot shows the page as it is, not softened: the curve comes off, the picture is taken, the curve goes back. The
        /// window's sheet is made darker for that moment, so the page's full white doesn't flash.
        /// </summary>
        async Task<byte[]> CaptureTrue(Tab tab, Func<Task<byte[]>> take)
        {
            if (string.IsNullOrEmpty(tab.Soft)) return await take();
            hdrShot = true; ApplyHdr();
            try
            {
                var gone = softGone = new TaskCompletionSource<bool>();
                PostToContent(tab, new { t = "soft", table = "", tell = true });
                if (await Task.WhenAny(gone.Task, Task.Delay(500)) != gone.Task) Log.Info("Screenshot: the page didn't say its softening is off");
                return await take();
            }
            finally
            {
                PostToContent(tab, new { t = "soft", table = tab.Soft ?? "" });
                await Task.Delay(60);
                hdrShot = false; ApplyHdr();
            }
        }

        /// <summary>From the page script: the curve is off, or the video on the whole window is (or is no longer) HDR.</summary>
        void OnSoftMessage(Tab tab, Dictionary<string, object> m)
        {
            if (Json.Str(m, "t") == "soft-off") { if (softGone != null) softGone.TrySetResult(true); return; }
            if (tab != active) return;
            bool film = Json.Bool(m, "on");
            if (film == hdrFilm) return;
            hdrFilm = film;
            if (film) Log.Info("HDR video on the whole window: not dimmed");
            ApplyHdr();
        }

        object HdrView()
        {
            Hdr.Screen s = new Hdr.Screen();
            if (IsHandleCreated) hdrScreens.TryGetValue(Hdr.DeviceOf(Handle), out s);
            return new { on = s.On, white = (int)Math.Round(s.White) };
        }
    }
}
