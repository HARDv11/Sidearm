using System;
using System.Collections.Generic;
using System.IO;
using System.Threading.Tasks;
using Microsoft.Web.WebView2.Core;

namespace Sidearm
{
    /// <summary>
    /// 1.0, a secret: ↑ → ↓ ↓ ↓ on the arrow keys calls in a bomb on the page. ui/strike-code.js (in the page script) and app.js
    /// (the command bar, while nothing is typed) watch for the code; ui/strike.js draws it; Sounds.Strike.cs is its sound.
    /// What breaks is a picture of the page, drawn above it: nothing of the page, the tab or your data is touched.
    /// </summary>
    internal sealed partial class MainForm
    {
        /// <summary>The plate with the arrows is gone by then, and a page that scrolled with the last arrow stands still.</summary>
        const int StrikeWait = 460;
        DateTime strikeUntil = DateTime.MinValue;
        Tab strikeTab; int strikeWorld, strikeRun; string strikeSound;

        /// <summary>From the page script: n arrows of the code are in (3, 4: a key sound), or all five, with where the pointer was.</summary>
        void OnStrikeCode(Tab tab, Dictionary<string, object> m)
        {
            int n = (int)Json.Num(m, "n", 0);
            if (n < 3 || n > 5 || !Visible || ghost || fullscreen || DateTime.UtcNow < strikeUntil) return;
            Sounds.Play(n == 5 ? "codeDone" : "codeKey");
            if (n == 5) Strike(tab, Json.Num(m, "x", -1), Json.Num(m, "y", -1));
        }

        /// <summary>The command bar has the keyboard right after drawing, so the code works there too; the page shows the arrows.</summary>
        void OnStrikeFromBar(int n)
        {
            var tab = glance ?? active;
            if (tab != null && tab.View != null && n >= 0 && n <= 5 && DateTime.UtcNow >= strikeUntil) PostToContent(tab, new { t = "strike-show", n = n });
        }

        async void Strike(Tab tab, double x, double y)
        {
            int run = ++strikeRun;
            strikeUntil = DateTime.UtcNow.AddSeconds(10); // one at a time
            try
            {
                string motion = MotionLevel, code = File.ReadAllText(Path.Combine(Program.UiDir, "strike.js"));
                await Task.Delay(StrikeWait);
                if (!StrikeMay(tab, run)) { strikeUntil = DateTime.MinValue; return; }
                var core = tab.View.CoreWebView2;
                string image = null;
                if (motion == "full")
                    try { using (var ms = new MemoryStream()) { await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Jpeg, ms); image = Convert.ToBase64String(ms.ToArray()); } }
                    catch (Exception ex) { Log.Error("Strike: no picture of the page, going without", ex); }
                // The picture may show frames of other sites, which the page itself may not read. So the drawing runs in a world
                // of its own: the page's scripts share the document with it, but none of its variables or functions.
                var tree = Json.Parse(await core.CallDevToolsProtocolMethodAsync("Page.getFrameTree", "{}"));
                string frame = StrikeFrame(tree);
                if (frame == null || !StrikeMay(tab, run)) { strikeUntil = DateTime.MinValue; return; }
                var world = Json.Parse(await core.CallDevToolsProtocolMethodAsync("Page.createIsolatedWorld", Json.Serialize(new { frameId = frame, worldName = "sidearm-strike" })));
                int id = (int)Json.Num(world, "executionContextId", 0);
                if (id == 0 || !StrikeMay(tab, run)) { strikeUntil = DateTime.MinValue; return; }
                var args = new { x = x, y = y, motion = motion, image = image, label = StrikeWord("500 kg"), unit = StrikeWord("s"), comma = Lang.Code == "uk" };
                await StrikeEval(core, id, code + "\nvar strikeNow = sidearmStrike(" + Json.Serialize(args) + "); 0");
                strikeTab = tab; strikeWorld = id; strikeSound = "strike-" + motion;
                if (!StrikeMay(tab, run)) { StopStrike(); return; }
                Sounds.Play(strikeSound);
                Log.Info("500 kg delivered");
            }
            catch (Exception ex) { Log.Error("Strike", ex); }
        }

        bool StrikeMay(Tab tab, int run)
        {
            return run == strikeRun && Visible && !ghost && !fullscreen && !tab.Closed && tab == (glance ?? active) && tab.View != null && tab.View.CoreWebView2 != null;
        }

        /// <summary>Holstered, or another tab: it's over at once, sound too.</summary>
        void StopStrike()
        {
            strikeRun++;
            var tab = strikeTab; strikeTab = null;
            if (tab == null) return;
            Sounds.Hush(strikeSound);
            strikeUntil = DateTime.MinValue;
            try { if (!tab.Closed && tab.View != null && tab.View.CoreWebView2 != null) StrikeEval(tab.View.CoreWebView2, strikeWorld, "strikeNow.stop(); 0").ContinueWith(t => { var seen = t.Exception; }); } // a page that moved on took its world along
            catch (Exception) { }
        }

        static Task<string> StrikeEval(CoreWebView2 core, int world, string code)
        {
            return core.CallDevToolsProtocolMethodAsync("Runtime.evaluate", Json.Serialize(new { expression = code, contextId = world }));
        }

        internal static string StrikeFrame(Dictionary<string, object> tree)
        {
            object a, b; Dictionary<string, object> d;
            if (tree == null || !tree.TryGetValue("frameTree", out a) || (d = a as Dictionary<string, object>) == null || !d.TryGetValue("frame", out b)) return null;
            return Json.Str(b as Dictionary<string, object>, "id");
        }

        /// <summary>From the words that are drawn over pages.</summary>
        static string StrikeWord(string s) { string t; return Lang.Page != null && Lang.Page.TryGetValue(s, out t) ? t : s; }
    }
}
