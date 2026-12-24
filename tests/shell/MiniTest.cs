using System; using System.Collections.Generic; using System.Drawing; using System.Drawing.Drawing2D; using System.Drawing.Imaging; using System.IO; using System.Linq;
using Sidearm;
// 1.0: the mini-player: its pictures, places, colors and the lyrics it takes from the page. Compiled together with src/.
// SHOTS=<folder> also saves every look as a PNG over a fake game.
class MiniTest {
  static int fails = 0;
  static void Check(string what, bool ok, object got = null) { if (!ok) { fails++; Console.WriteLine("FAIL " + what + (got != null ? "  got " + got : "")); } }
  static MiniModel Model(string look) {
    var m = new MiniModel { Look = look, Title = "Ранковий туман", Artist = "Паперові Кораблі", Album = "Вогні на тому березі", Playing = true, Music = true, Like = true, Repeat = "ONE", Pos = 83, Dur = 214, Level = 0.7, Spin = 40, Hint = "Alt+G", Wide = 1600 };
    foreach (var l in new[] { "60|Місто ще спить під водою", "75|Ніч тримає ліхтарі над рікою", "81|і хтось іде мостом назустріч нам", "88|Не гаси, не гаси це світло", "95|" }) { var p = l.Split('|'); m.Lines.Add(new KeyValuePair<double, string>(double.Parse(p[0]), p[1])); }
    return m;
  }
  static Bitmap Cover() {
    var b = new Bitmap(226, 226);
    using (var g = Graphics.FromImage(b)) { using (var br = new LinearGradientBrush(new Rectangle(0, 0, 226, 226), Color.FromArgb(230, 120, 60), Color.FromArgb(40, 60, 140), 60f)) g.FillRectangle(br, 0, 0, 226, 226); g.FillEllipse(Brushes.Gold, 120, 30, 60, 60); }
    return b;
  }
  static void Main() {
    Program.UiDir = Environment.GetEnvironmentVariable("SIDEARM_UI");
    // Mono can't draw with fonts read from memory: with Sidearm's fonts installed here, the pictures use those
    foreach (var f in new[] { new[] { "text", "Bitter" }, new[] { "label", "Jost" } }) {
      var fam = FontFamily.Families.FirstOrDefault(x => x.Name.IndexOf(f[1], StringComparison.OrdinalIgnoreCase) >= 0); var BF = System.Reflection.BindingFlags.Static | System.Reflection.BindingFlags.NonPublic;
      typeof(MiniPaint).GetField("fonts", BF).SetValue(null, new System.Drawing.Text.PrivateFontCollection()); typeof(MiniPaint).GetField(f[0], BF).SetValue(null, fam);
    }
    // colors
    var cover = Cover(); var pal = MiniPaint.Palette(cover);
    Check("palette from the cover: a warm main color", pal.Length == 3 && pal[0].GetHue() < 60, pal[0]);
    var grey = new Bitmap(40, 40); using (var g = Graphics.FromImage(grey)) g.Clear(Color.FromArgb(120, 120, 120));
    Check("a grey cover gets the calm set", MiniPaint.Palette(grey)[0].ToArgb() == Color.FromArgb(0xD6, 0xD8, 0xD2).ToArgb());
    // the line that's sung
    var t = Model("compact");
    Check("line now", t.Line(t.LineAt) == "і хтось іде мостом назустріч нам", t.LineAt);
    t.Offset = 6; Check("the page's timing nudge counts", t.LineAt == 3); t.Offset = 0; t.Pos = 5;
    Check("before the first line", t.LineAt == -1 && t.Line(-1) == ""); t.Pos = 96; Check("an empty line is a note", t.Line(t.LineAt) == "\u266A");
    // places
    var area = new Rectangle(1920, 0, 1920, 1080); var size = new Size(384, 90);
    Check("top right corner", MiniPlayer.Home("compact", size, area, 1, "") == new Point(1920 + 1920 - 384 - 28, 28));
    string pl = MiniPlayer.Remember(MiniPlayer.Remember("", "compact", 10, 20), "vinyl", 5, 300);
    Check("remembered, by look", MiniPlayer.Home("compact", size, area, 1, pl) == new Point(1930, 20) && MiniPlayer.Remember(pl, "compact", 1, 2) == "vinyl:5,300;compact:1,2", pl);
    var rec = new Size(288, 344);
    Check("the record goes anywhere", MiniPlayer.Home("vinyl", rec, area, 1, pl) == new Point(1925, 300) && MiniPlayer.Home("vinyl", rec, area, 1, "") == new Point(3840 - 288 - 28, 28));
    Check("half over the edge if put there, a little over comes back", MiniPlayer.Home("vinyl", rec, area, 1, "vinyl:1800,300") == new Point(1920 + 1776, 300) && MiniPlayer.Home("vinyl", rec, area, 1, "vinyl:1676,300") == new Point(3840 - 288, 300));
    Check("off the screen comes back", MiniPlayer.Home("compact", size, area, 1, "compact:9000,-50") == new Point(3840 - 384, 0));
    Check("rubbish places ignored", MiniPlayer.Home("compact", size, area, 1, "compact:;x;,:;compact:a,b;compact:5") == new Point(3428, 28));
    // the record in the hand: the short way round, whichever side it crosses
    Check("turning across the top", Math.Abs(MiniPlayer.Shortest(-179 - 179) - 2) < 1e-9 && Math.Abs(MiniPlayer.Shortest(179 + 179) + 2) < 1e-9 && MiniPlayer.Shortest(30) == 30);
    // the level: quiet music moves as much as loud, silence is still, a beat stands out
    double top = 0.05, slow = 0, a = 0, b = 0; for (int i = 0; i < 300; i++) a = AudioMeter.Shape(i % 15 == 0 ? 0.1 : 0.05, ref top, ref slow); a = AudioMeter.Shape(0.1, ref top, ref slow); b = AudioMeter.Shape(0.05, ref top, ref slow);
    Check("a quiet beat still shows", a > 0.7 && b < 0.3, a + " " + b); Check("silence is still", AudioMeter.Shape(0, ref top, ref slow) == 0);
    // lyrics from the page
    var m = Json.Parse("{\"lines\":[[1000,\"a\\nb\"],[500,\"back in time\"],[\"x\",\"y\"],[2000,null],7,[3000,\"" + new string('z', 500) + "\"]]}");
    var ln = MainForm.ReadLines(m);
    Check("lyrics read and cleaned", ln.Count == 3 && ln[0].Key == 1 && ln[0].Value == "a b" && ln[1].Value == "" && ln[2].Value.Length == 200, ln.Count);
    Check("no lines, no crash", MainForm.ReadLines(Json.Parse("{\"lines\":\"abc\"}")).Count == 0 && MainForm.ReadLines(Json.Parse("{}")).Count == 0);
    // settings
    var s = new Settings();
    Check("looks checked", !s.Set("ytmLook", "disco") && s.Set("ytmLook", "scope") && !s.Set("miniLook", "") && s.Set("miniLook", "vinyl"));
    // every look draws, at 100 % and 150 %, with and without lyrics
    string shots = Environment.GetEnvironmentVariable("SHOTS");
    foreach (var look in MiniPaint.Looks.Concat(new[] { "ghost", "island+", "island~", "bare", "turning", "volume" }))
      foreach (var k in new[] { 1.0, 1.5 }) {
        var x = Model(look == "ghost" ? "compact" : look == "bare" ? "expanded" : look.TrimEnd('+', '~'));
        x.Ghost = look == "ghost"; x.Over = look == "island+"; x.Volume = 65; if (look == "island") { x.PillX = 98; } if (look == "island+") x.Open = 1; if (look == "island~") { x.PillX = 98; x.Open = 0.3f; } if (look == "turning") { x.Turning = true; x.Look = "vinyl"; } if (look == "volume") { x.Look = "compact"; x.ShowVol = x.Over = true; } if (look == "bare") { x.Lines.Clear(); x.Music = false; }
        x.Cover = cover; x.C1 = pal[0]; x.C2 = pal[1]; x.C3 = pal[2];
        var sz = MiniPaint.Want(x, k); List<MiniZone> zones;
        using (var bmp = new Bitmap(sz.Width, sz.Height, PixelFormat.Format32bppPArgb)) {
          using (var g = Graphics.FromImage(bmp)) {
            if (shots != null) using (var bg = new LinearGradientBrush(new Rectangle(0, 0, sz.Width, sz.Height), Color.FromArgb(96, 110, 84), Color.FromArgb(52, 66, 78), 70f)) g.FillRectangle(bg, 0, 0, sz.Width, sz.Height);
            g.SmoothingMode = SmoothingMode.AntiAlias; g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality; g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
            zones = MiniPaint.Draw(g, x, sz, k);
          }
          int seen = 0; for (int i = 0; i < 400; i++) if (bmp.GetPixel(i * 7919 % sz.Width, i * 104729 % sz.Height).A > 0) seen++;
          Check(look + " draws something", seen > 5, seen);
          bool passive = x.Passive;
          Check(look + (passive ? " has no buttons" : " can be paused"), passive ? zones.Count == 0 : look.StartsWith("island") && x.Open < 0.7 || zones.Any(z => z.Op == "toggle"));
          Check(look + " buttons inside", zones.All(z => z.R.X >= -1 && z.R.Y >= -1 && z.R.Right <= sz.Width + 1 && z.R.Bottom <= sz.Height + 1));
          if (shots != null) bmp.Save(Path.Combine(shots, look + (k > 1 ? "@1.5" : "") + ".png"), ImageFormat.Png);
        }
      }
    foreach (var look in new[] { "vinyl", "island", "island~", "subs" })
    {
        var x = Model(look.TrimEnd('~')); x.Cover = cover; x.PillX = 98; var sz = MiniPaint.Want(x, 1.5); var sw = new System.Diagnostics.Stopwatch();
        using (var bmp = new Bitmap(sz.Width, sz.Height, PixelFormat.Format32bppPArgb)) using (var g = Graphics.FromImage(bmp))
            for (int i = 0; i < 60; i++)
            {
                g.Clear(Color.Transparent); g.SmoothingMode = SmoothingMode.AntiAlias; g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                x.Spin = i * 2; x.Level = i % 10 / 10.0; x.Pos += 0.03; if (look == "island~") x.Open = i / 60f;
                if (i == 5) sw.Start(); MiniPaint.Draw(g, x, sz, 1.5);
            }
        Console.WriteLine("   " + look + ": " + (sw.ElapsedMilliseconds / 55.0).ToString("0.0") + " ms a picture");
    }
    Console.WriteLine(fails == 0 ? "mini-player: all passed" : "mini-player: " + fails + " failed");
    Environment.Exit(fails == 0 ? 0 : 1);
  }
}
