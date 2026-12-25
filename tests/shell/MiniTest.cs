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
  static void Songs(MiniModel x, Bitmap cover) {
    foreach (var n in new[] { "Ранковий туман|Паперові Кораблі", "Дощ на Подолі|Ліхтарі", "Кава о третій ночі|Тиха Пошта", "Плівка|Ліхтарі", "Останній трамвай|Тиха Пошта", "Сніг у травні|Паперові Кораблі" }) x.Queue.Add(new MiniSong { Title = n.Split('|')[0], By = n.Split('|')[1], Now = x.Queue.Count == 0, Pic = x.Queue.Count < 4 ? cover : null });
  }
  static void Pill(MiniModel x, string look, double k, Bitmap cover) {
    var q = (look + "////").Split('/'); if (!look.StartsWith("p/")) q = "p/0/caps/cover/bg".Split('/'); string how = q[4]; var ps = x.Pill;
    ps.Form = q[2]; ps.Tone = q[3]; ps.Seek = how.Split('+')[0]; ps.Big = ps.Edge = ps.Line = how.Contains("+big"); if (how.Contains("+play")) ps.End = PillStyle.Parts("play,time");
    x.Ph = x.PhWas = int.Parse(q[1]); if (how.Contains("+half")) { x.PhWas = x.Ph - 1; x.PillK = 0.35f; } x.WideK = how.Contains("+new") ? 1 : 0; x.Edit = how.Contains("+edit"); x.VolOpen = how.Contains("+vol"); x.PillUp = how.Contains("+up"); x.Tab = how.Contains("+queue") ? "queue" : "words"; x.Next = "Дощ на Подолі"; x.Over = true;
    Songs(x, cover);
    if (how.Contains("+sort")) { x.SortFrom = 0; x.SortTo = 1; x.SortY = (float)(50 * k); } if (ps.Tone == "mica") x.Back = MiniPaint.Blur(cover, new RectangleF(0, 0, 226, 226));
    if (how == "rim+new" || how == "bg+big") { x.Bub = "1:23 / 3:34"; x.BubAt = new PointF((float)(200 * k), (float)(60 * k)); }
    var win = MiniPaint.PillWindow(x, k); float e = MiniPaint.Em(x, k); x.PillX = (float)((win.Width - MiniPaint.PillAll(x) * e) / 2 / k); x.PillY = (float)(((x.PillUp ? win.Height - (MiniPaint.PillH + MiniPaint.PadEm) * e : MiniPaint.PadEm * e)) / k);
  }
  static void Cas(MiniModel x, string look, double k, Bitmap cover) {
    var q = (look + "//////").Split('/'); if (q[1] == "") q = "c/0/play/dark/cover///".Split('/'); string how = q[5]; Pill(x, "p/" + q[1] + "/caps/cover/bg", k, cover); x.Pill = new Settings().Style("cas"); var ps = x.Pill; ps.Form = q[2]; ps.Shell = q[3]; ps.Label = q[4];
    ps.DarkKeys = how.Contains("dark"); foreach (var w in new[] { "left", "cnt", "no" }) if (how.Contains(w)) ps.Win = w; x.Over = how.Contains("over"); x.VolOpen = how.Contains("vol"); x.Volume = 65; if (how.Contains("long")) x.Title = "Дуже довга назва пісні, яка не вміщується на касеті"; x.Edit = how.Contains("edit"); x.PillUp = how.Contains("up"); x.Tab = how.Contains("queue") ? "queue" : "words"; x.Spin = 20; x.Level = 0.6;
    if (how.Contains("turn")) { x.PhWas = 0; x.PillK = how.Contains("turn2") ? 0.35f : 0.75f; } if (how.Contains("drop")) x.DropK = 0.4f;
    var win = MiniPaint.PillWindow(x, k); var c = MiniPaint.SlimClosed(x, k); float e = MiniPaint.Em(x, k); x.PillX = (float)(1.2 * e / k); x.PillY = (float)((x.PillUp ? win.Height - c.Height - 1.2 * e : 1.2 * e) / k);
  }
  // "t/phase/form/tone/how": the subtitles
  static void Sub(MiniModel x, string look, double k, Bitmap cover) {
    var q = (look + "/////").Split('/'); if (q[1] == "") q = "t/0/col/sh//".Split('/'); string how = q[4]; Pill(x, "p/" + q[1] + "/caps/cover/bg", k, cover); x.Pill = new Settings().Style("subs"); var ps = x.Pill; ps.Form = q[2]; ps.Tone = q[3]; x.Tab = "queue"; x.Run = true;
    if (q[3] == "mica") x.Back = MiniPaint.Blur(cover, new RectangleF(0, 0, 226, 226)); x.Aside = how.Contains("aside"); x.PillUp = how.Contains("up"); x.Edit = how.Contains("edit"); x.Over = q[1] != "0";
    foreach (var w in new[] { "start", "end" }) if (how.Contains(w)) ps.Align = w; if (how.Contains("jost")) ps.Font = "jost"; if (how.Contains("cover")) ps.Ink = "cover"; if (how.Contains("whole")) ps.Fill = false; if (how.Contains("name")) ps.Gap = "name"; if (how.Contains("row7")) ps.Rows = 7; if (how.Contains("row3")) ps.Rows = 3;
    if (how.Contains("half")) { x.PhWas = x.Ph - 1; x.PillK = 0.35f; } if (how.Contains("list")) ps.Main = PillStyle.Parts("list,play");
    if (how.Contains("long")) x.Lines[2] = new KeyValuePair<double, string>(81, "і хтось іде дуже довгим мостом назустріч нам, поки ніч ще тримає ліхтарі над рікою, а місто спить"); x.Offset = how.Contains("late") ? -1.5 : 0;
    if (how.Contains("tr")) { ps.Tr = true; x.Trans = new List<string> { "The town still sleeps under water", "Night holds its lanterns over the river", "and someone walks the bridge to meet us", "Do not put out this light", "" }; }
    if (how.Contains("gap")) { x.Pos = 97; x.Lines.Add(new KeyValuePair<double, string>(99.5, "Паперові кораблі пливуть")); } if (how.Contains("none")) { x.Lines.Clear(); x.Clock = 2; }
    var win = MiniPaint.PillWindow(x, k); var c = MiniPaint.SlimClosed(x, k); double e = MiniPaint.Em(x, k); x.PillX = (float)((win.Width - c.Width) / 2 / k); x.PillY = (float)((x.PillUp ? win.Height - c.Height - 0.2 * e : 0.2 * e) / k);
  }
  // "m/form/size or face/tone/how": the compact player
  static void Cmp(MiniModel x, string look, double k, Bitmap cover) {
    var q = (look + "/////").Split('/'); if (q[0] != "m") q = "m/tile/23x8.6/cover//".Split('/'); string how = q[4]; Pill(x, "p/0/caps/cover/bg", k, cover); var st = new Settings(); st.Set("cmpForm", q[1]); if (q[1] == "cube") st.Set("cmpFace", q[2]); x.Pill = st.Style("compact"); var ps = x.Pill;
    if (q[2].Contains("x")) { var d = q[2].Split('x'); ps.W = float.Parse(d[0], System.Globalization.CultureInfo.InvariantCulture); ps.H = float.Parse(d[1], System.Globalization.CultureInfo.InvariantCulture); } ps.Tone = ps.Paper = ps.Body = q[3]; if (q[3] == "mica") x.Back = MiniPaint.Blur(cover, new RectangleF(0, 0, 226, 226));
    if (x.Queue.Count > 1) { x.Queue[0].Now = false; x.Queue[1].Now = true; } x.Run = true; x.Clock = 9; x.Over = true; x.Edit = how.Contains("edit"); x.PillUp = how.Contains("up"); x.Tab = how.Contains("queue") ? "queue" : "words"; if (how.Contains("open")) x.Ph = x.PhWas = 2; if (how.Contains("half")) { x.Ph = 2; x.PhWas = 0; x.PillK = 0.3f; }
    float e = MiniPaint.Em(x, k); foreach (var w in how.Split('+')) { if (w.StartsWith("a")) x.Cube = float.Parse(w.Substring(1)); if (w.StartsWith("x")) x.FlipX = x.StubX = float.Parse(w.Substring(1)) * e; } if (how.Contains("fly")) { x.StubX = 3 * e; x.StubY = e; x.StubK = 0.4f; } if (how.Contains("pick")) x.Pick = 2; if (how.Contains("drag")) { x.Drag = "like"; x.DragAt = new PointF(6 * e, 6 * e); }
    if (how.Contains("long")) x.Title = "Дуже довга назва пісні, яка ніде не вміщується";
    var at = MiniPaint.CmpAt(x); x.PillX = (float)(at.X * e / k); x.PillY = (float)(at.Y * e / k);
  }
  // "b/phase/form/tone/how": the bookmark
  static void Mark(MiniModel x, string look, double k, Bitmap cover) {
    var q = (look + "/////").Split('/'); if (q[0] != "b") q = "b/0/spine/cover//".Split('/'); string how = q[4]; Pill(x, "p/0/caps/cover/bg", k, cover); var st = new Settings(); st.Set("markForm", q[2]); if (how.Contains("all")) st.Set("markPeek", "all"); if (how.Contains("tint")) st.Set("markPaper", "tint"); if (how.Contains("say")) st.Set("markSay", "line"); x.Pill = st.Style("tab"); x.Pill.Tone = q[3]; if (q[3] == "mica") x.Back = MiniPaint.Blur(cover, new RectangleF(0, 0, 226, 226));
    if (x.Queue.Count > 1) { x.Queue[0].Now = false; x.Queue[1].Now = true; } x.Ph = x.PhWas = int.Parse(q[1]); x.High = (int)(760 * k); x.Dpi = k; x.Right = how.Contains("right"); x.Tab = how.Contains("words") ? "words" : "queue"; x.Edit = how.Contains("edit"); if (how.Contains("half")) { x.PhWas = 1 - x.Ph; x.PillK = 0.3f; }
    if (how.Contains("+w")) x.Sheet = "w"; if (how.Contains("+q")) x.Sheet = "q"; if (how.Contains("out")) { x.Took = q[2] == "note" ? "like" : "t2"; x.Out = 4; if (q[2] == "note") { x.Pill.End = PillStyle.Parts("play,like,w,q"); } } if (how.Contains("swing")) x.Swing = -22; if (how.Contains("sort")) { x.SortFrom = 3; x.SortTo = 2; x.SortY = (float)(-40 * k); } if (how.Contains("late")) x.Pos = 190;
    float e = MiniPaint.Em(x, k); var win = MiniPaint.MarkWindow(x, k); x.PillX = q[2] == "rib" ? (float)(19 * e / k) : x.Right ? (float)((win.Width - MiniPaint.MarkSize(x).Width * e) / k) : 0; x.PillY = q[2] == "rib" || q[2] == "line" ? 0 : (float)(0.5 * e / k);
  }
  static void Slim(MiniModel x, string look, double k, Bitmap cover) {
    var q = (look + "/////").Split('/'); bool ear = x.Look == "ear"; if (q[1] == "") q = (ear ? "e/0/part/slim//" : "s/0/tape/cover//").Split('/'); string how = q[4]; Pill(x, "p/" + q[1] + "/caps/cover/bg", k, cover); x.Pill = new Settings().Style(x.Look); var ps = x.Pill;
    ps.Form = q[2]; if (ear) ps.Out = q[3]; else ps.Tone = q[3]; if (q[3] == "mica") x.Back = MiniPaint.Blur(cover, new RectangleF(0, 0, 226, 226));
    foreach (var w in new[] { "wave", "line", "bg", "fill" }) if (how.Contains(w)) ps.Seek = w; if (how.Contains("round")) ps.Round = "round"; if (how.Contains("both")) ps.Text = "both"; if (how.Contains("two")) ps.End = PillStyle.Parts("play,back10");
    if (how.Contains("long")) x.Title = "Дуже довга назва пісні, яка не вміщується на смужці"; x.Run = true; x.Clock = 3; x.Right = how.Contains("right"); x.PillUp = how.Contains("up"); x.Edit = how.Contains("edit"); x.Tab = how.Contains("queue") ? "queue" : "words";
    if (how.Contains("peek")) x.WideK = 1; if (how.Contains("half")) { x.PhWas = 0; x.PillK = 0.35f; } if (how.Contains("pull")) x.Pull = 14; if (how.Contains("dim") || how.Contains("hide") || how.Contains("thin")) { x.HideK = 1; ps.Idle = how.Contains("dim") ? "dim" : how.Contains("hide") ? "hide" : "line"; }
    if (how != "new") { x.Heard = new float[428]; for (int i = 0; i < 428; i++) if (i < x.Pos * 2 + (how.Contains("wave") ? 90 : 0)) x.Heard[i] = 0.1f + 0.5f * (float)Math.Abs(Math.Sin(i * 0.05) * Math.Cos(i * 1.7)); x.Loudest = 0.6f; }
    if (!ear && x.Queue.Count > 1) { x.Queue[0].Now = false; x.Queue[1].Now = true; } x.Wide = (int)(1000 * k);
    var win = MiniPaint.PillWindow(x, k); var c = MiniPaint.SlimClosed(x, k); float e = MiniPaint.Em(x, k); x.PillX = ps.Form == "edge" ? 0 : (float)(0.2 * e / k); x.PillY = (float)((x.PillUp ? win.Height - c.Height - (ps.Form == "edge" ? 0 : 0.2 * e) : ps.Form == "edge" ? 0 : 0.2 * e) / k);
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
    Check("the record goes anywhere", MiniPlayer.Home("vinyl", rec, area, 1, pl) == new Point(1925, 300) && MiniPlayer.Home("vinyl", rec, area, 1, "") == new Point(3840 - 288 - 28, 28) && MiniPlayer.Home("vinyl", rec, area, 1, "vinyl:1800,300") == new Point(3840 - 288, 300));
    // tucked behind a side: only an outer one, and it takes a longer pull to come out
    int along; Check("the side it's behind is kept", MiniPlayer.EdgeOf(MiniPlayer.Remember(pl, "edge", 1, 240), out along) == "r" && along == 240 && MiniPlayer.EdgeOf(pl, out along) == "" && MiniPlayer.EdgeOf("edge:7,1;edge:x", out along) == "" && MiniPlayer.Untuck("vinyl:1,2;edge:1,240") == "vinyl:1,2");
    Func<Point, bool> lone = q => area.Contains(q), pair = q => q.X >= 0 && area.Bottom > q.Y && q.Y >= 0 && q.X < 3840;
    Check("tucks behind an outer side", MiniPlayer.Tuck(new Point(1925, 500), area, false, 1, lone) == "l" && MiniPlayer.Tuck(new Point(1960, 500), area, false, 1, lone) == "" && MiniPlayer.Tuck(new Point(1960, 500), area, true, 1, lone) == "l" && MiniPlayer.Tuck(new Point(2500, 1079), area, false, 1, lone) == "b");
    Check("crosses to the next screen", MiniPlayer.Tuck(new Point(1925, 500), area, false, 1, pair) == "" && MiniPlayer.Tuck(new Point(3839, 500), area, false, 1, pair) == "r");
    // the needle: at the rim when the song starts, at the label when it ends, and the hand reads the same scale
    foreach (double f in new[] { 0, 0.4, 1.0 }) { double an = MiniPaint.ArmAt(f) * Math.PI / 180, nx = 147 + 84 * Math.Cos(an) - 57, ny = 19 + 84 * Math.Sin(an) - 57; Check("the needle lies at " + f, Math.Abs(MiniPaint.ArmFrac(Math.Sqrt(nx * nx + ny * ny), 1) - f) < 0.01); }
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
    Check("the record's choices checked", s.Set("miniForm", "deck") && !s.Set("miniForm", "cube") && !s.Set("miniWax", "") && s.Set("miniWax", "holo") && s.Set("miniDisc", 9000) && s.miniDisc == 420 && s.Set("miniSide", "up") && s.miniSide == "auto");
    // every look draws, at 100 % and 150 %, with and without lyrics
    string shots = Environment.GetEnvironmentVariable("SHOTS");
    var records = new List<string>(); // form/color/size/how
    foreach (var f in MiniPaint.Forms) records.AddRange(new[] { "r/" + f + "/tint/187/rest", "r/" + f + "/marble/187/over", "r/" + f + "/holo/300/always", "r/" + f + "/clear/120/over", "r/" + f + "/black/187/flip" });
    foreach (var f in "lrtb") records.AddRange(new[] { "r/sleeve/tint/187/" + f, "r/sleeve/holo/120/" + f + "+" });
    records.AddRange(new[] { "r/sleeve/tint/187/paused", "r/deck/tint/187/turning", "r/tray/tint/187/up" });
    foreach (var f in MiniPaint.Forms) records.AddRange(new[] { "r/" + f + "/tint/187/queue", "r/" + f + "/tint/120/queue" }); records.AddRange(new[] { "r/sleeve/holo/187/queue+l", "r/disc/tint/187/queue+sort", "r/deck/tint/187/queue+half", "r/deck/tint/187/queue+scroll", "r/tray/tint/187/back" });
    // the pill: every phase, form and way to wind; editing; on the way
    var pills = new[] { "p/0/caps/cover/bg", "p/0/line/black/line", "p/0/two/cover/rim", "p/0/caps/mica/rim+new", "p/0/caps/cover/bg+play", "p/1/caps/cover/bg", "p/1/caps/cover/bg+big", "p/1/caps/mica/bg+vol", "p/1/caps/black/bg+edit", "p/1/caps/cover/bg+edit+big+up", "p/2/caps/cover/bg", "p/2/caps/cover/bg+queue", "p/2/caps/mica/bg+queue+sort+up", "p/1/caps/cover/bg+half", "p/2/caps/cover/bg+half", "p/1/two/cover/bg+half" };
    // its buttons: nothing twice, the pause always there, a full row takes no more
    string pa = "like,like,foo,vol", pb = "vol,next"; PillStyle.Fix(ref pa, ref pb); Check("the rows cleaned", pa == "like,play,vol" && pb == "next", pa + "/" + pb);
    Check("a button moves between the rows", MiniPlayer.Moved("prev,play/like", "like", true, 1) == "prev,like,play/" && MiniPlayer.Moved("prev,play/like", "prev", null, 0) == "play/like" && MiniPlayer.Moved("prev,play/like", "play", null, 0) == "prev,play/like" && MiniPlayer.Moved("a,b,c,d,play/like", "like", true, 0) == "a,b,c,d,play/like");
    Check("the pill's settings checked", !s.Set("pillForm", "cube") && s.Set("pillForm", "two") && s.Set("pillSize", 900) && s.pillSize == 160 && s.Set("pillEnd", "eq,foo,time,next") && s.pillEnd == "eq,time" && !s.Set("back10Hotkey", "Alt+Foo") && s.Set("back10Hotkey", "Alt+Z") && s.Set("back10Hotkey", ""));
    var qu = MainForm.ReadQueue(Json.Parse("{\"items\":[[\"A\",\"B\",\"javascript:1\",true],[\"x\"],7,[\"C\",\"D\",\"https://i.ytimg.com/vi/a/b.jpg\",false]]}"));
    Check("the queue read and cleaned", qu.Count == 2 && qu[0].Now && qu[0].Art == "" && qu[1].Art.Length > 0 && MainForm.ReadQueue(Json.Parse("{\"items\":\"no\"}")).Count == 0);
    // the strip and the ear: every form, opened, edited, half way, left alone
    var slims = new[] { "s/0/tape/cover", "s/0/tape/black/new", "s/0/kar/mica", "s/0/row/cover", "s/0/live/black", "s/0/one/cover/wave", "s/0/one/black/line+long", "s/0/one/mica/bg+round", "s/0/two/cover/bg+both", "s/0/edge/cover/wave", "s/0/edge/black/bg+up", "s/2/tape/cover/queue", "s/2/kar/black/up", "s/1/tape/cover/edit", "s/1/one/cover/edit+up", "s/2/live/cover/half", "s/0/live/cover/thin", "s/2/edge/cover/queue",
      "e/0/part/card", "e/0/full/card/two+fill", "e/0/half/card/two+right", "e/0/part/slim", "e/0/half/slim/right", "e/0/full/keys/fill", "e/0/part/slim/peek", "e/0/half/card/peek+right", "e/0/part/card/dim", "e/0/part/slim/hide", "e/1/part/card", "e/1/half/card/right+up", "e/1/part/slim", "e/1/part/slim/right", "e/1/full/keys", "e/2/part/card/queue", "e/2/part/card/right+up", "e/2/part/slim/queue", "e/1/part/card/edit", "e/1/part/slim/edit+right+up", "e/0/part/card/pull", "e/2/part/card/half" };
    var subs = new[] { "t/0/col/sh", "t/0/col/dark/row3+start", "t/0/col/mica/row7+end+cover", "t/0/col/neon/jost", "t/0/col/sh/tr", "t/0/kar/sh", "t/0/kar/dark/start", "t/0/kar/neon/long", "t/0/kar/mica/tr", "t/0/word/sh", "t/0/word/neon/cover", "t/0/word/dark/gap", "t/0/tit/sh", "t/0/tit/neon/jost", "t/0/tit/sh/tr", "t/0/one/sh/whole", "t/0/one/dark/tr", "t/0/one/sh/gap+name", "t/0/col/sh/gap", "t/0/col/sh/none", "t/0/kar/sh/aside", "t/0/col/sh/aside",
      "t/1/col/sh", "t/1/kar/dark/up+late", "t/2/col/sh", "t/2/word/sh/up", "t/1/col/sh/edit", "t/1/one/sh/edit+up+list", "t/1/col/sh/half", "t/2/tit/sh/half+up", "t/1/kar/sh/none" };
    var su = new Settings(); su.Set("subsMain", "next,list,vol,foo"); Check("the subtitles' settings", su.Set("subsForm", "tit") && !su.Set("subsForm", "cube") && su.Set("subsRows", "7") && su.subsRows == 7 && su.Set("subsRows", 40) && su.subsRows == 5 && su.Set("subsSize", 500) && su.subsSize == 180 && su.subsMain == "next,play,list" | su.subsMain == "play,next,list", su.subsMain);
    var sb = new MiniModel { Look = "subs", Run = true, Dur = 60, Pill = new Settings().Style("subs") }; foreach (var l in new[] { "10|a b", "14|c d", "18|", "40|e" }) { var p = l.Split('|'); sb.Lines.Add(new KeyValuePair<double, string>(double.Parse(p[0]), p[1])); }
    var sl = MiniPaint.SubsOf(sb); Check("a pause before the first words is a line", sl.Count == 5 && !sl[0].Sung && sl[1].At == 0 && !sl[3].Sung && sl[4].E == 60, sl.Count); float shown = -1; bool smooth = true; for (double at = 0; at < 60; at += 0.02) { sb.Pos = at; float to = MiniPaint.ShownTo(sb); if (to < shown - 0.0001f || to - shown > 0.12f && shown >= 0) smooth = false; shown = to; } Check("the column flows and never jumps", smooth && shown < 5, shown);
    sb.Pos = 14.1; Check("the sung line stands in the middle", Math.Abs(MiniPaint.ShownTo(sb) - 2) < 0.05, MiniPaint.ShownTo(sb)); sb.Pos = 12; sb.Offset = 2.1; Check("the timing nudge moves it", Math.Abs(MiniPaint.ShownTo(sb) - 2) < 0.05);
    Check("subtitles are kept by their middle", MiniPlayer.Home("subs", new Size(400, 200), area, 1, "subs:960,500") == new Point(1920 + 760, 400) && MiniPlayer.Home("subs", new Size(600, 100), area, 1, "subs:960,500") == new Point(1920 + 660, 450));
    var tapes = new[] { "c/0/play/dark/cover", "c/0/play/tint/paper/dark+left+over", "c/0/cas/cream/stripe/cnt", "c/0/cas/clear/cover/vol", "c/0/cas/red/paper/no+long", "c/0/deck/dark/cover/play", "c/0/deck/sun/stripe/dark", "c/2/play/dark/cover/queue", "c/2/cas/mint/cover/words", "c/2/deck/tint/cover/queue+up", "c/1/play/dark/cover/edit", "c/1/cas/tint/cover/edit+up", "c/2/play/dark/cover/turn2", "c/2/play/dark/cover/turn7", "c/0/play/dark/cover/drop" };
    var ca = new Settings(); ca.Set("casMain", "next,flip,foo"); Check("the cassette's settings", ca.Set("casShell", "sun") && !ca.Set("casShell", "pink") && ca.casMain.Contains("flip") && ca.casMain.Contains("play") && !ca.casMain.Contains("foo"), ca.casMain);
    ca.SetRows("cas", "prev,back10,play,next,vol,flip,like,shuffle", "x"); Check("at most seven keys", ca.casMain.Split(',').Length == 7, ca.casMain);
    var strip = new Settings(); strip.Set("stripMain", "next"); Check("the strip's and the ear's settings", !strip.Set("stripForm", "caps") && strip.Set("stripForm", "kar") && !strip.Set("earIdle", "x") && strip.Set("earKeys", "eq,like,play,next") && strip.earKeys == "like,play" && strip.stripMain.Contains("play") | strip.stripMore.Contains("play") && strip.Set("stripWide", 500) && strip.stripWide == 60);
    strip.SetRows("ear", "next,like", "play,prev"); Check("both rows saved at once", strip.earMain == "next,like" && strip.earMore == "play,prev", strip.earMain + "/" + strip.earMore);
    var ge = new MiniModel { Look = "ear", Pill = new Settings().Style("ear") }; var gw = MiniPaint.SlimWindow(ge, 1); var g0 = MiniPaint.PillRect(ge, gw, 1); ge.Ph = ge.PhWas = 1; var g1 = MiniPaint.PillRect(ge, gw, 1); ge.Right = true; var g2 = MiniPaint.PillRect(ge, gw, 1);
    Check("the small ear is small, and stands at its side", g0.X == 0 && g0.Width < 40 && g1.Width < 240 && g1.Height < 80 && g2.Right == gw.Width, g0 + " " + g1 + " " + g2);
    var marks = new[] { "b/0/spine/cover", "b/0/spine/black/right", "b/0/spine/mica/right", "b/1/spine/cover/right", "b/1/spine/mica/words", "b/1/spine/cover/edit", "b/1/spine/cover/half+right", "b/0/shelf/cover", "b/0/shelf/cover/right+out", "b/0/shelf/cover/all+right+sort", "b/1/shelf/cover/right", "b/1/shelf/cover", "b/0/rib/cover", "b/0/rib/black/late", "b/0/rib/cover/swing", "b/1/rib/cover/words", "b/1/rib/mica/right", "b/1/rib/cover/half",
      "b/0/note/cover", "b/0/note/cover/tint+right", "b/1/note/cover/right", "b/1/note/cover/x+w", "b/1/note/cover/right+q", "b/0/note/cover/out+right", "b/0/line/cover", "b/0/line/cover/right+say+late", "b/1/line/cover/right", "b/1/line/black/words", "b/1/line/cover/edit" };
    // the editor's own list of choices (tests/ui/mini-editor.json, kept by mini-ui-test.js): the shell must know every one, and none may be missing there
    var fx = Environment.GetEnvironmentVariable("SIDEARM_UI") != null ? Path.Combine(Program.UiDir, "..", "tests", "ui", "mini-editor.json") : null;
    if (fx != null && File.Exists(fx)) {
      var fj = Json.Parse(File.ReadAllText(fx)); var fd = (Dictionary<string, object>)fj["defaults"]; var now = MainForm.PanelValues(new Settings());
      Check("the editor's first settings", fd.Count == now.Count && now.All(p => fd.ContainsKey(p.Key) && Convert.ToString(fd[p.Key], System.Globalization.CultureInfo.InvariantCulture) == Convert.ToString(p.Value, System.Globalization.CultureInfo.InvariantCulture)), string.Join(",", now.Keys.Where(q => !fd.ContainsKey(q) || Convert.ToString(fd[q], System.Globalization.CultureInfo.InvariantCulture) != Convert.ToString(now[q], System.Globalization.CultureInfo.InvariantCulture))));
      foreach (var o in (Dictionary<string, object>)fj["options"]) foreach (var v in ((System.Collections.IEnumerable)o.Value).Cast<object>()) { var fs = new Settings(); Check("the editor's " + o.Key + "=" + v, fs.Set(o.Key, v) && Convert.ToString(typeof(Settings).GetProperty(o.Key).GetValue(fs, null)) == Convert.ToString(v)); }
      foreach (var o in (Dictionary<string, object>)fj["rows"]) { var known = ((System.Collections.IEnumerable)((Dictionary<string, object>)o.Value)["known"]).Cast<string>().ToArray(); var want = o.Key == "pillEnd" ? PillStyle.Ends : o.Key == "earKeys" ? PillStyle.EarKeys : o.Key == "markNotes" ? PillStyle.NoteKeys : o.Key.StartsWith("cmp") || o.Key.StartsWith("mark") ? PillStyle.CmpKeys : o.Key.StartsWith("cas") ? PillStyle.CasKeys : o.Key.StartsWith("subs") ? PillStyle.SubKeys : o.Key.StartsWith("arc") ? PillStyle.ArcKeys : o.Key.StartsWith("pulse") ? PillStyle.PulseKeys : o.Key.StartsWith("sh") ? Settings.ShKeys : PillStyle.Keys; Check("the editor's buttons for " + o.Key, known.OrderBy(q => q).SequenceEqual(want.OrderBy(q => q))); }
      var es = new Settings(); var set = MainForm.SetPanelKeys(es, new Dictionary<string, object> { { "pillMain", "next,play" }, { "pillMore", "prev,like" }, { "hotkey", "Alt+X" }, { "miniPlaces", "x" }, { "shotFolder", "C:" } }); Check("only its own settings, and both rows together", set.Count == 2 && es.pillMain == "next,play" && es.pillMore == "prev,like" && es.shotFolder != "C:", string.Join(",", set));
      foreach (var look in MiniPaint.Looks) foreach (int ph in new[] { 0, 1 }) { var ps = new Settings(); ps.Set("miniLook", look); using (var pv = MiniPaint.Preview(ps, new MiniModel { Title = "Туман", Artist = "Хтось" }, ph, 90, 60)) { int any = 0; for (int i = 0; i < 90 * 60; i++) if (pv.GetPixel(i % 90, i / 90).A > 40) any++; Check("a picture of " + look, any > 60, any); } }
    }
    var scr = new Rectangle(0, 0, 1920, 1040); var pan = new Size(396, 700);
    foreach (var of in new[] { new Rectangle(1600, 30, 290, 90), new Rectangle(10, 200, 60, 300), new Rectangle(700, 10, 520, 200), new Rectangle(760, 900, 400, 120) }) { var ep = new Rectangle(MiniPanel.Beside(of, pan, scr, 14), pan); Check("the editor stands beside " + of, scr.Contains(ep) && !ep.IntersectsWith(of), ep); }
    var hs = new Settings(); Check("the shell look's settings", hs.shForm == "cover" && hs.Set("shForm", "gate") && !hs.Set("shForm", "vinyl") && hs.Set("shKeys", "next,foo,next,link") && hs.shKeys == "next,play,link" && hs.Set("shSize", 500) && hs.shSize == 140, hs.shKeys + " " + hs.shSize);
    var mk = new Settings(); Check("the bookmark's settings", mk.Set("markForm", "rib") && !mk.Set("markForm", "tab") && mk.Set("markNotes", "q,foo,play,q") && mk.markNotes == "q,play" && mk.Set("markNotes", "") && mk.markNotes == "" && mk.Set("markMain", "next") && mk.markMain.Contains("play"), mk.markNotes + " " + mk.markMain);
    Check("the bookmark keeps its side, the ribbon its place", MiniPlayer.Home("tab", new Size(70, 368), area, 1, "tab:1920,300") == new Point(3840 - 70, 300) && MiniPlayer.Home("tab", new Size(70, 368), area, 1, "tab:0,300") == new Point(1920, 300) && MiniPlayer.Home("rib", new Size(60, 200), area, 1, "rib:500,0") == new Point(2420, 0));
    var small = new[] { "m/tile/7x7/cover", "m/tile/5x5/cover", "m/tile/21x3.6/cover", "m/tile/14x3.2/black/long", "m/tile/23x8.6/cover", "m/tile/23x8.6/mica/edit", "m/tile/23x22/cover", "m/tile/23x22/mica/queue", "m/tile/23x13/black", "m/tile/13x25/cover", "m/tile/13x25/black/queue+edit+up", "m/tile/30x28/cover/queue", "m/tile/19x7/cover/long",
      "m/show/-/cover", "m/show/-/cover/x-5", "m/show/-/cover/x4", "m/show/-/cover/open+queue", "m/show/-/cover/half", "m/show/-/cover/edit", "m/cube/6/cover", "m/cube/6/cover/a90", "m/cube/4/black/a90", "m/cube/9/mica/a90", "m/cube/6/cover/a180", "m/cube/6/cover/a270", "m/cube/6/cover/a30", "m/cube/6/cover/a45", "m/cube/6/mica/a130", "m/cube/9/black/a245", "m/cube/6/cover/a345", "m/cube/6/cover/a90+edit", "m/cube/4/cover/a90+edit+up+drag",
      "m/tick/-/cream", "m/tick/-/tint/x2", "m/tick/-/dark/open+queue", "m/tick/-/cream/open+up", "m/tick/-/cream/fly", "m/tick/-/dark/edit", "m/tick/-/tint/half", "m/whl/-/tint", "m/whl/-/white/pick", "m/whl/-/black", "m/whl/-/clear" };
    var cm = new Settings(); cm.miniLook = "expanded"; cm.Normalize(); Check("the old big player is now a big tile", cm.miniLook == "compact" && cm.cmpForm == "tile" && cm.cmpH == 22);
    Check("the compact player's settings", !cm.Set("cmpForm", "deck") && cm.Set("cmpForm", "cube") && cm.Set("cmpFace", 5) && cm.cmpFace == 6 && cm.Set("cmpW", 90) && cm.cmpW == 30 && cm.Set("cmpMain", "vol,next") && cm.cmpMain == "play,next", cm.cmpMain);
    cm.SetRows("compact", "ghost,link,like,next,prev,home,play", ""); var cu = cm.cmpCube.Split(','); Check("the cube has every button, and the pause on its face", cu.Length == 11 && cu.Distinct().Count() == 11 && Array.IndexOf(cu, "play") < 6 && cu[0] == "ghost" && cm.cmpMain == "play,next", cm.cmpCube);
    cm.Set("cmpFace", 4); Check("still there with four", Array.IndexOf(cm.cmpCube.Split(','), "play") == 3, cm.cmpCube); Check("the faces go round", MiniPaint.FaceOf(-90) == 3 && MiniPaint.FaceOf(360) == 0 && MiniPaint.FaceOf(134) == 1 && MiniPaint.FaceOf(-300) == 1);
    foreach (var t1 in new[] { "7x7=dot", "21x3.6=bar", "23x8.6=card", "23x22=full", "13x25=tower" }) { var y = new MiniModel(); Cmp(y, "m/tile/" + t1.Split('=')[0] + "/black", 1, cover); Check("a tile of " + t1, MiniPaint.TileOf(y) == t1.Split('=')[1], MiniPaint.TileOf(y)); }
    foreach (var look in MiniPaint.Looks.Where(l => l != "hud" && l != "pulse").Concat(new[] { "ghost", "bare", "turning", "volume" }).Concat(records).Concat(pills).Concat(slims).Concat(tapes).Concat(subs).Concat(small).Concat(marks))
      foreach (var k in new[] { 1.0, 1.5 }) {
        var x = Model(look == "ghost" ? "compact" : look == "bare" || look.StartsWith("m/") ? "compact" : look.StartsWith("r/") ? "vinyl" : look.StartsWith("p/") ? "island" : look.StartsWith("s/") ? "strip" : look.StartsWith("e/") ? "ear" : look.StartsWith("c/") ? "cas" : look.StartsWith("t/") ? "subs" : look.StartsWith("b/") ? "tab" : look);
        if (x.Look == "vinyl") { x.Over = true; x.Show = 1; }
        if (look.StartsWith("r/")) { var q = look.Split('/'); string how = q[4]; x.Form = q[1]; x.Wax = q[2]; x.Disc = int.Parse(q[3]); x.Always = how == "always"; x.Flip = how == "flip"; x.Up = how == "up"; x.Turning = how == "turning"; if (how == "rest" || how == "flip" || how.Length == 1) { x.Over = false; x.Show = 0; } if (how == "paused") { x.Playing = false; x.Slide = 1; } if ("lrtb".IndexOf(how[0]) >= 0 && how.Length < 3) x.Dock = how.Substring(0, 1);
          if (how == "back") x.Bub = "\u221220 с"; if (how.StartsWith("queue")) { Songs(x, cover); x.List = true; x.ListK = how.Contains("half") ? 0.5f : 1; x.ListAt = how.EndsWith("+l") ? new PointF(-290 * (float)k, -20) : new PointF(330 * (float)k, -20); if (how.Contains("sort")) { x.SortFrom = 2; x.SortTo = 3; x.SortY = 40 * (float)k; } if (how.Contains("scroll")) x.ScrollY = 2; } }
        x.Ghost = look == "ghost"; x.Volume = 65; if (x.Look == "compact" && !x.Ghost) Cmp(x, look, k, cover); if (x.Look == "tab") Mark(x, look, k, cover); if (x.Look == "island") Pill(x, look, k, cover); if (x.Look == "cas") Cas(x, look, k, cover); if (x.Look == "subs") Sub(x, look, k, cover); if (x.Look == "strip" || x.Look == "ear") Slim(x, look, k, cover); if (look == "turning") { x.Turning = true; x.Look = "vinyl"; } if (look == "volume") { x.Look = "vinyl"; x.Show = 1; x.ShowVol = x.Over = true; } if (look == "bare") { x.Lines.Clear(); x.Music = false; }
        x.Cover = cover; x.C1 = pal[0]; x.C2 = pal[1]; x.C3 = pal[2];
        var sz = MiniPaint.Want(x, k); List<MiniZone> zones;
        using (var bmp = new Bitmap(sz.Width, sz.Height, PixelFormat.Format32bppPArgb)) {
          using (var g = Graphics.FromImage(bmp)) {
            if (shots != null) using (var bg = new LinearGradientBrush(new Rectangle(0, 0, sz.Width, sz.Height), Color.FromArgb(96, 110, 84), Color.FromArgb(52, 66, 78), 70f)) g.FillRectangle(bg, 0, 0, sz.Width, sz.Height);
            g.SmoothingMode = SmoothingMode.AntiAlias; g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality; g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
            zones = MiniPaint.Draw(g, x, sz, k);
          }
          int seen = 0; for (int i = 0; i < 400; i++) if (bmp.GetPixel(i * 7919 % sz.Width, i * 104729 % sz.Height).A > 0) seen++;
          if (x.Look == "ear" && x.HideK > 0 && x.Pill.Idle == "hide") { // a sliver is too thin to hit by chance: look at it itself, and that nothing else is drawn
            var at = MiniPaint.PillRect(x, sz, k); bool on = bmp.GetPixel((int)(at.X + at.Width / 2), (int)(at.Y + at.Height / 2)).A > 200, off = bmp.GetPixel((int)(at.Right + 8 * k), (int)(at.Y + at.Height / 2)).A == 0 || Environment.GetEnvironmentVariable("SHOTS") != null;
            Check(look + " leaves a sliver", on && off && at.Width < 20 * k, at);
          } else Check(look + " draws something", seen > 5, seen);
          bool passive = x.Passive;
          Check(look + (passive ? " has no buttons" : " can be paused"), passive ? zones.Count == 0 : (x.Look == "strip" || x.Look == "ear" || x.Look == "cas" || x.Look == "subs" || x.Look == "compact" || x.Look == "tab") && (x.HideK > 0 || x.PillK < 1 || x.Pull >= 0 || zones.Any(z => z.Op == "k:play" || z.Op.StartsWith("k:")) || zones.Any(z => z.Op == "knob" || z.Op == "note:play") || x.Swing != 0 || x.Look == "compact" && (x.Pill.Form == "cube" && x.Cube != 90 || x.Ph == 2)) || x.Look == "island" && (x.Ph == 0 && !x.Pill.End.Contains("play") || x.PillK < 1) || x.Look == "subs" && x.Ph == 0 && zones.Any(z => z.Op == "words") || zones.Any(z => z.Op == "k:play" || z.Op == "dot") || !x.Over && !x.Always && x.Look == "vinyl" || zones.Any(z => z.Op == "toggle"));
          if (look.StartsWith("r/") && x.Over) { // four main buttons and the queue's own, none on another
            var ops = new[] { "prev", "back10", "toggle", "next", "list" }; var at = zones.Where(z => ops.Contains(z.Op)).ToList(); bool apart = true;
            for (int i = 0; i < at.Count; i++) for (int j = 0; j < i; j++) { double dx = at[i].R.X + at[i].R.Width / 2 - at[j].R.X - at[j].R.Width / 2, dy = at[i].R.Y + at[i].R.Height / 2 - at[j].R.Y - at[j].R.Height / 2; if (Math.Sqrt(dx * dx + dy * dy) < (at[i].R.Width + at[j].R.Width) / 2 - 1) apart = false; }
            Check(look + " has ten seconds back and the queue", at.Count == 5 && apart && at.All(z => z.R.Width >= 20 * k), string.Join(" ", at.Select(z => z.Op + (int)z.R.Width)) + apart);
            if (look.Contains("queue") && !look.Contains("half")) Check(look + " lists songs", zones.Count(z => z.Op.StartsWith("q:")) >= 4 && zones.Any(z => z.Op == "qh:1"));
          }
          Check(look + " buttons inside", zones.All(z => z.R.X >= -1 && z.R.Y >= -1 && z.R.Right <= sz.Width + 1 && z.R.Bottom <= sz.Height + 1));
          if (shots != null) bmp.Save(Path.Combine(shots, look.Replace('/', '-') + (k > 1 ? "@1.5" : "") + ".png"), ImageFormat.Png);
        }
      }
    foreach (var look in new[] { "vinyl", "tray", "deck", "disc", "marble", "island", "island~", "card", "queue", "strip", "ear", "cas", "subs", "subs/neon", "subs/kar", "compact", "cube", "cube~", "show", "tick", "whl", "tab", "shelf", "rib", "note", "line" })
    {
        bool rc = Array.IndexOf(MiniPaint.Forms, look) >= 0; bool co = Array.IndexOf(PillStyle.CmpForms, look.TrimEnd('~')) > 0; bool ma = Array.IndexOf(PillStyle.MarkForms, look) > 0; var x = Model(ma ? "tab" : co ? "compact" : rc || look == "marble" ? "vinyl" : look == "card" || look == "queue" ? "island" : look.StartsWith("subs") ? "subs" : look.TrimEnd('~')); if (x.Look == "subs") Sub(x, look == "subs/kar" ? "t/0/kar/sh" : look == "subs" ? "t/0/col/sh" : "t/0/col/neon", 1.5, cover); if (x.Look == "tab") Mark(x, ma ? "b/0/" + look + "/cover" : look, 1.5, cover); if (x.Look == "compact") Cmp(x, co ? "m/" + look.TrimEnd('~') + "/6/cover" : look, 1.5, cover); if (x.Look == "island") Pill(x, look == "card" ? "p/1/caps/cover/bg" : look == "queue" ? "p/2/caps/cover/bg+queue" : look == "island~" ? "p/1/caps/cover/bg+half" : "p/0/caps/cover/bg", 1.5, cover); if (rc) x.Form = look; if (look == "marble") x.Wax = look; x.C1 = pal[0]; x.C2 = pal[1]; x.C3 = pal[2]; x.Cover = cover; var sz = MiniPaint.Want(x, 1.5); var sw = new System.Diagnostics.Stopwatch();
        using (var bmp = new Bitmap(sz.Width, sz.Height, PixelFormat.Format32bppPArgb)) using (var g = Graphics.FromImage(bmp))
            for (int i = 0; i < 60; i++)
            {
                g.Clear(Color.Transparent); g.SmoothingMode = SmoothingMode.AntiAlias; g.PixelOffsetMode = PixelOffsetMode.HighQuality;
                x.Spin = i * 2; x.Level = i % 10 / 10.0; x.Pos += 0.03; if (look == "island~") x.PillK = i / 60f; if (look == "cube~") x.Cube = i * 6 + 1;
                if (i == 5) sw.Start(); MiniPaint.Draw(g, x, sz, 1.5);
            }
        Console.WriteLine("   " + look + ": " + (sw.ElapsedMilliseconds / 55.0).ToString("0.0") + " ms a picture");
    }
    Console.WriteLine(fails == 0 ? "mini-player: all passed" : "mini-player: " + fails + " failed");
    Environment.Exit(fails == 0 ? 0 : 1);
  }
}
