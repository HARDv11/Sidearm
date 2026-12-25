using System; using System.Collections.Generic; using System.Drawing; using System.Drawing.Drawing2D; using System.Drawing.Imaging; using System.IO; using System.Linq; using System.Reflection;
using Sidearm;
// 1.0: the arc and the pulse: their pictures, places, and what the hand does with them. Compiled together with src/ (no window is made).
// SHOTS=<folder> also saves each one on a fake screen.
class ArcPulseTest {
  const BindingFlags B = BindingFlags.Instance | BindingFlags.NonPublic | BindingFlags.Public;
  static int fails = 0; static MiniPlayer p; static Settings S; static List<string> fired = new List<string>(); static string shots = Environment.GetEnvironmentVariable("SHOTS");
  static void Check(string what, bool ok, object got = null) { if (!ok) { fails++; Console.WriteLine("FAIL " + what + (got != null ? "  got " + got : "")); } }
  static object Do(string n, params object[] a) { return typeof(MiniPlayer).GetMethod(n, B).Invoke(p, a); }
  static void Set(string n, object v) { typeof(MiniPlayer).GetField(n, B).SetValue(p, v); }
  static T Get<T>(string n) { return (T)typeof(MiniPlayer).GetField(n, B).GetValue(p); }
  static Bitmap Cover(int hue) {
    var b = new Bitmap(226, 226); Color[] c = { Color.FromArgb(230, 120, 60), Color.FromArgb(40, 60, 140), Color.FromArgb(60, 160, 120), Color.FromArgb(190, 60, 110), Color.FromArgb(240, 200, 90), Color.FromArgb(90, 60, 160) };
    using (var g = Graphics.FromImage(b)) { using (var br = new LinearGradientBrush(new Rectangle(0, 0, 226, 226), c[hue % 6], c[(hue + 1) % 6], 60f)) g.FillRectangle(br, 0, 0, 226, 226); using (var q = new SolidBrush(c[(hue + 4) % 6])) g.FillEllipse(q, 120, 30, 60, 60); }
    return b;
  }
  /// <summary>A player with settings "key=value;…", put at a place.</summary>
  static void Make(string look, string set, string places, bool aside = false) {
    S = new Settings(); foreach (var kv in set.Split(';').Where(x => x.Length > 0)) { var q = kv.Split('='); int n; bool ok = S.Set(q[0], q[1] == "true" ? (object)true : int.TryParse(q[1], out n) ? (object)n : q[1]); Check("setting " + kv, ok); }
    p = new MiniPlayer { Places = places, Area = new Rectangle(0, 0, 1920, 1080), Styles = S.Style, Motion = "full" }; p.Command += (o, v) => fired.Add(o + " " + v.ToString("0")); fired.Clear(); var m = p.Model; m.Aside = aside; m.Wide = 1920; m.High = 1080;
    m.Title = "Ранковий туман"; m.Artist = "Паперові Кораблі"; m.Playing = m.Music = true; m.Dur = 214; m.Volume = 65; m.Level = 0.6; m.Cover = Cover(0); var pal = MiniPaint.Palette(Cover(0)); m.C1 = pal[0]; m.C2 = pal[1]; m.C3 = pal[2];
    foreach (var l in new[] { "60|Місто ще спить під водою", "81|і хтось іде мостом назустріч нам", "88|Не гаси, не гаси це світло" }) { var q = l.Split('|'); m.Lines.Add(new KeyValuePair<double, string>(double.Parse(q[0]), q[1])); }
    for (int i = 0; i < 12; i++) m.Queue.Add(new MiniSong { Title = "Пісня " + i, By = "Гурт", Now = i == 4, Pic = Cover(i) });
    p.SetLook(look, false); Set("posBase", 83.0); m.Pos = 83; m.PulseO = 0;
  }
  static void Run(string step, int n) { for (int i = 0; i < n; i++) Do(step, 0.03, DateTime.UtcNow); }
  static List<MiniZone> Shot(string name, double k = 1) {
    var sz = p.Bounds.Size; List<MiniZone> z; var m = p.Model; m.Pos = 83; Check(name + " is on its screen", m.Look == "vinyl" || p.Area.Contains(p.Bounds), p.Bounds);
    using (var b = new Bitmap(sz.Width, sz.Height, PixelFormat.Format32bppPArgb)) {
      using (var g = Graphics.FromImage(b)) { g.SmoothingMode = SmoothingMode.AntiAlias; g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality; z = MiniPaint.Draw(g, m, sz, 1); }
      int seen = 0; for (int y = 0; y < sz.Height; y += 5) for (int x = 0; x < sz.Width; x += 5) if (b.GetPixel(x, y).A > 60) seen++; Check(name + " draws something", seen > 40, seen);
      if (shots != null) using (var all = new Bitmap(1920, 1080)) { using (var g = Graphics.FromImage(all)) { using (var bg = new LinearGradientBrush(new Rectangle(0, 0, 1920, 1080), Color.FromArgb(60, 75, 120), Color.FromArgb(210, 140, 100), 90f)) g.FillRectangle(bg, 0, 0, 1920, 1080); g.DrawImage(b, p.Bounds); }
        var r = Rectangle.Intersect(Rectangle.Inflate(p.Bounds, 30, 30), p.Area); using (var cut = all.Clone(r, PixelFormat.Format24bppRgb)) cut.Save(Path.Combine(shots, name + ".png"), ImageFormat.Png); }
    }
    return z;
  }
  static bool Has(List<MiniZone> z, PointF at, string op) { var h = z.FirstOrDefault(x => x.Has(at)); return h != null && h.Op == op; }
  static void Pull(string op, Point from, Point to) { Set("grabOp", op); Set("grab", "wait"); Do("Now"); bool arc = p.Model.Look == "hud"; if (!(bool)Do(arc ? "ArcDown" : "PulseDown", from)) { if (arc) Do("ArcPull", to); else Do("PulsePull", to.X - from.X, to.Y - from.Y); } }
  static void Drop(Point at) { string was = Get<string>("grab"); Set("grab", ""); Do(p.Model.Look == "hud" ? "ArcRelease" : "PulseRelease", was, at); }

  static void Click(string op) { var z = Shot("rec-click"); int i = z.FindIndex(x => x.Op == op); Check("there is " + op, i >= 0); if (i < 0) return; Set("zones", z); Set("down", op); var c = z[i].R; Do("OnMouseUp", new System.Windows.Forms.MouseEventArgs(System.Windows.Forms.MouseButtons.Left, 1, (int)(c.X + c.Width / 2), (int)(c.Y + c.Height / 2), 0)); }
  static void ListPull(string op, int dy) { var at = System.Windows.Forms.Control.MousePosition; Set("down", op); Set("grab", ""); Set("press", new Point(at.X, at.Y - dy)); Do("ListMove"); }

  static void Main() {
    // the record: ten seconds back and the queue beside it
    foreach (var f in MiniPaint.Forms) foreach (var at in new[] { "20,20", "1700,20", "20,800", "1700,850", "800,400" }) {
      Make("vinyl", "", "vinyl:" + at); p.Model.Form = f; p.Model.Over = true; p.Model.Show = 1; var body = p.Bounds; Do("OpenList", true); p.Model.ListK = 1; Do("Place"); var z = Shot("rec-" + f + "-" + at.Replace(',', '-'));
      Check("the whole queue is on the screen " + f + at, z.Any(x => x.Op == "panel" && p.Area.Contains(Rectangle.Round(new RectangleF(x.R.X + p.Left, x.R.Y + p.Top, x.R.Width, x.R.Height)))));
      Check("and not over the record's buttons " + f + at, z.Where(x => x.Op == "back10" || x.Op == "toggle" || x.Op == "list").All(x => !z.First(y => y.Op == "panel").R.IntersectsWith(x.R))); Check("the song that plays is in sight", z.Any(x => x.Op == "q:4"));
    }
    Make("vinyl", "", "vinyl:800,400"); p.Model.Over = true; p.Model.Show = 1; Do("Apply"); Click("back10"); Click("back10"); Check("twice is twenty", fired.Count(x => x == "skip -10") == 2 && p.Model.Bub.Contains("20") && Math.Abs(p.Model.Pos - 63) < 10.5, p.Model.Bub + p.Model.Pos + string.Join(";", fired));
    Run("ListStep", 40); Check("the disc has turned back", Get<float>("backSpin") == 0); Click("list"); Check("the queue opens", p.Model.List && fired.Contains("queue 0")); Run("ListStep", 20); Check("smoothly", p.Model.ListK == 1); Click("q:4"); Check("a click plays", fired.Contains("qplay 4"), string.Join(";", fired));
    p.Model.ScrollY = 0; ListPull("q:3", -60); Check("the queue scrolls", p.Model.ScrollY > 3, p.Model.ScrollY); Do("ListUp", "q:3", new Point(1, 1)); Check("and doesn't play", !fired.Contains("qplay 3"));
    ListPull("qh:1", 110); Do("ListUp", "qh:1", new Point(1, 1)); Check("the handle sorts", fired.Contains("qmove 1003") && p.Model.Queue[3].Title == "Пісня 1", string.Join(";", fired)); Click("list"); Run("ListStep", 20); Check("and it closes", !p.Model.List && p.Model.ListK == 0);
    // the arc: what it is depends on where it stands
    foreach (var w in new[] { "0,0=lt", "1000,0=rt", "0,1000=lb", "1000,1000=rb", "500,0=t", "500,1000=b", "0,500=l", "1000,500=r", "500,500=o" }) {
      var q = w.Split('='); foreach (var f in PillStyle.ArcForms.Take(4)) { Make("hud", "arcForm=" + f, "hud:" + q[0]); Check(f + " at " + w, p.Model.Arc.K == q[1], p.Model.Arc.K); var z = Shot("arc-" + f + "-" + q[1]);
        Check("its buttons are there", p.Model.Pill.Main.All(k => z.Any(x => x.Op == "k:" + k))); Check("and in the window", z.Where(x => x.Op[1] == ':').All(x => x.R.X >= -1 && x.R.Y >= -1 && x.R.Right <= p.Width + 1 && x.R.Bottom <= p.Height + 1), w + f);
        var c = MiniPaint.ArcMid(p.Model, 1); float mid = p.Model.Arc.Mid; Check("its cover " + w, Has(z, MiniPaint.OnArc(c, 30, mid + 1), "cover")); Check("its way " + w + f, Has(z, MiniPaint.OnArc(c, p.Model.Arc.Rw * 16, mid + 9), "arcs")); } }
    foreach (var t in new[] { "tick", "fat", "wave" }) { Make("hud", "arcSeek=" + t + ";arcClock=true", "hud:1000,1000"); Shot("arc-" + t); }
    Make("hud", "arcTone=none;arcMain=prev,back10,play,next,like,vol,list", "hud:500,1000"); Shot("arc-bare"); Make("hud", "arcTone=black;arcRest=fold", "hud:0,1000"); p.Model.ArcO = 0; Shot("arc-fold"); p.Model.ArcO = 0.5f; Shot("arc-half");
    Make("hud", "arcTone=black;arcForm=words", "hud:500,1000"); p.Model.Title = "Дуже довга назва пісні, яка ніяк не вміщується на дузі"; p.Model.Lines.Clear(); Shot("arc-long"); Make("hud", "", "hud:1000,0"); p.Model.Title = "Дуже довга назва пісні, яка ніяк не вміщується на дузі"; Shot("arc-longname");
    // winding, the dial of covers, moving, swapping buttons
    Make("hud", "", "hud:500,1000"); var c1 = MiniPaint.ArcMid(p.Model, 1); float rw = p.Model.Arc.Rw * 16; Pull("arcs", Point.Round(MiniPaint.OnArc(c1, rw, 270)), Point.Empty); Check("the middle of the arc is the middle of the song", Math.Abs(p.Model.Pos - 107) < 2, p.Model.Pos); Drop(Point.Empty); Check("and it's told to the page", fired.Any(x => x.StartsWith("seek 10")), string.Join(";", fired));
    Make("hud", "arcForm=queue", "hud:500,1000"); c1 = MiniPaint.ArcMid(p.Model, 1); float ro = p.Model.Arc.Ro * 16; Pull("arcq", Point.Round(MiniPaint.OnArc(c1, ro, 290)), Point.Round(MiniPaint.OnArc(c1, ro, 285))); Do("ArcMove", Point.Round(MiniPaint.OnArc(c1, ro, 290 - 32))); Drop(Point.Empty); Check("the dial turned two covers on", fired.Contains("qplay 6"), string.Join(";", fired));
    Make("hud", "", "hud:1000,1000"); p.Model.Drag = "prev"; Do("HeldKey", Point.Round(MiniPaint.KeySpots(p.Model, 1)[3])); Do("SwapKeys"); Check("two buttons changed places", string.Join(",", p.Model.Pill.Main) == "next,back10,play,prev,like", string.Join(",", p.Model.Pill.Main));
    Make("hud", "", "hud:1000,1000"); Set("arcU", 0.5); Set("arcV", 0.5); Set("moving", true); typeof(System.Windows.Forms.Control).ToString(); Do("ArcPlace"); Set("moving", false); Check("it flies from the corner to the middle", p.Model.Arc.K == "o" || !p.Model.ArcStill);
    Make("hud", "", ""); var geo = MiniPaint.ArcAt(p.Model, p.Area, 0.5, 0.5, 1); Set("arcTo", geo); p.Model.ArcStill = false; Run("ArcStep", 3); Shot("arc-flying"); Run("ArcStep", 80); Check("and gets there", p.Model.ArcStill && p.Model.Arc.K == "o" && Math.Abs(p.Model.Arc.X - 960) < 1, p.Model.Arc.X);
    // around the crosshair
    foreach (var r in PillStyle.Rims) { Make("hud", "arcForm=aim;arcRim=" + r + ";arcCap=" + (r == "ring" ? "words" : "name"), ""); Check("the arc around the crosshair lets clicks through", p.Model.Passive); Check("and has nothing to click", Shot("aim-" + r).Count == 0); }
    p.Model.ArcO = 1; Set("arcKey", 81); foreach (int d in new[] { 1, 2 }) Do("ArcMouse", 60, 0); Check("the wheel picks by direction", p.Model.ArcHot == 3, p.Model.ArcHot); Shot("aim-wheel"); double was = p.Model.Pos;
    Do("ArcMouse", 60, 0); for (int i = 0; i < 12; i++) Do("ArcMouse", 0, 20); Check("going around the rim winds", p.Model.ArcWind && Math.Abs(p.Model.Pos - was) > 2, p.Model.Pos); Shot("aim-wind"); Do("ArcKeyUp", true); Check("letting go seeks", fired.Any(x => x.StartsWith("seek")), string.Join(";", fired));
    Set("arcKey", 81); Set("arcX", 0.0); Set("arcY", 0.0); Do("ArcMouse", 0, -120); Do("ArcKeyUp", true); Check("a flick up pauses", fired.Contains("toggle 0"), string.Join(";", fired));
    Make("hud", "arcForm=name", "", true); Check("beside another look it's always the crosshair's", p.Model.Arc.K == "aim" && p.Model.Passive); Shot("aim-aside");

    // the pulse
    foreach (var w in new[] { "level;pulseBar=bars", "level;pulseBar=dots", "level;pulseBar=hill", "line;pulseWire=wave", "line;pulseWire=heart", "line;pulseWire=strings", "orb;pulseOrb=blob", "orb;pulseOrb=rays", "orb;pulseOrb=ring", "vu;pulseDial=cream", "vu;pulseDial=black;pulseCase=wood", "vu;pulseDial=cover;pulseCase=cover", "glow;pulseEdge=b", "glow;pulseEdge=t", "glow;pulseEdge=l", "glow;pulseEdge=r" })
      foreach (int open in new[] { 0, 1 }) { Make("pulse", "pulseForm=" + w, w.Contains("dots") ? "pulse:500,1000" : w.Contains("hill") ? "pulse:500,0" : "pulse:500,500"); p.Model.Near = open == 1; Run("PulseStep", 40); p.Model.PulseO = open; var z = Shot("pulse-" + w.Replace(";pulse", "-").Replace("=", "") + "-" + open);
        if (open == 1) { Check(w + " can be paused", z.Any(x => x.Op == "k:play")); Check(w + " has the next songs", z.Count(x => x.Op.StartsWith("pn:")) == 6); Check(w + " inside its window", z.All(x => x.R.Bottom <= p.Height + 1 && x.R.Y >= -1), string.Join(" ", z.Where(x => x.R.Bottom > p.Height + 1 || x.R.Y < -1).Select(x => x.Op + x.R))); } }
    Make("pulse", "pulseForm=glow", "", true); Run("PulseStep", 40); Check("the glow beside another look lets clicks through", p.Model.Passive && Shot("pulse-aside").Count == 0); Make("pulse", "pulseForm=glow", ""); Check("so does the main one until the pointer comes", p.Model.Passive); p.Model.Near = true; Check("then it can be used", !p.Model.Passive);
    Make("pulse", "", ""); var bd = p.Model.PulseB; Do("PulseTo", 0.5, Point.Empty); Check("half of the strip is half of the song", Math.Abs(p.Model.Pos - 107) < 1, p.Model.Pos); Pull("plane", new Point((int)bd.X + 40, (int)bd.Y + 20), new Point((int)bd.X + 80, (int)bd.Y + 22)); Check("sideways winds", Get<string>("grab") == "awind"); Pull("plane", new Point(40, 90), new Point(42, 40)); Check("up moves it", Get<string>("grab") == "amove"); Set("grab", ""); Set("moving", false);
    Pull("pn:6", new Point(0, 0), new Point(-40, 0)); Do("PulseMove", -60, 0, new Point(0, 0)); Check("a cover pulled to the left goes first", p.Model.SortFrom == 6 && p.Model.SortTo == 5, p.Model.SortTo); p.Model.PulseO = 1; Run("PulseStep", 5); p.Model.PulseO = 1; Shot("pulse-sorting");
    Do("PulseClick", "pn:7", "7", Point.Empty); Check("a click plays it", fired.Contains("qplay 7"));
    // how long a picture takes
    foreach (var w in new[] { "hud|arcForm=name", "hud|arcForm=words", "hud|arcForm=queue;arcSeek=wave", "hud|arcForm=aim", "pulse|pulseLong=100", "pulse|pulseLong=100;pulseBar=dots", "pulse|pulseForm=line;pulseLong=100", "pulse|pulseForm=orb", "pulse|pulseForm=glow", "pulse|pulseForm=vu" }) {
      Make(w.Split('|')[0], w.Split('|')[1], "hud:500,1000"); var sz = p.Bounds.Size; var sw = new System.Diagnostics.Stopwatch();
      using (var b = new Bitmap(sz.Width, sz.Height, PixelFormat.Format32bppPArgb)) using (var g = Graphics.FromImage(b)) for (int i = 0; i < 45; i++) { if (i == 5) sw.Start(); g.Clear(Color.Transparent); g.SmoothingMode = SmoothingMode.AntiAlias; g.PixelOffsetMode = PixelOffsetMode.HighQuality; p.Model.Pos += 0.03; if (p.Model.Look == "pulse") Do("PulseStep", 0.03, DateTime.UtcNow); MiniPaint.Draw(g, p.Model, sz, 1); }
      Console.WriteLine("   " + w + ": " + (sw.ElapsedMilliseconds / 40.0).ToString("0.0") + " ms a picture");
    }
    Console.WriteLine(fails == 0 ? "arc and pulse: all passed" : "arc and pulse: " + fails + " failed"); Environment.Exit(fails == 0 ? 0 : 1);
  }
}
