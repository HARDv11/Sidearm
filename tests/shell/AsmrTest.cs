using System; using System.Collections.Generic; using System.Linq; using System.Reflection;
// 1.0: the ASMR station without its window: the queue and its file, the mix with the game, the angry games; and the player's settings
class AsmrTest {
  static int good = 0, fails = 0;
  static void Check(string what, bool ok, object got = null) { if (ok) good++; else { fails++; Console.WriteLine("FAIL " + what + (got != null ? "  got " + got : "")); } }
  const BindingFlags BF = BindingFlags.Static | BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic;
  static void Main() {
    var asm = Assembly.LoadFrom("Sidearm.exe");
    var st = asm.GetType("Sidearm.AsmrStation"); var it = asm.GetType("Sidearm.AsmrItem"); var mx = asm.GetType("Sidearm.AsmrMix"); var form = asm.GetType("Sidearm.MainForm");
    Func<string, string> Key = u => (string)st.GetMethod("Key", BF).Invoke(null, new object[] { u });
    Func<string, object> Read = j => st.GetMethod("Read", BF).Invoke(null, new object[] { j });
    Func<object, string, object[], object> Call = (o, m, w) => st.GetMethod(m, BF).Invoke(o, w);
    Func<object, string, object> F = (o, k) => o == null ? null : (o.GetType().GetField(k, BF) != null ? o.GetType().GetField(k, BF).GetValue(o) : o.GetType().GetProperty(k, BF).GetValue(o, null));
    Func<object, List<object>> L = s => ((System.Collections.IEnumerable)F(s, "List")).Cast<object>().ToList();
    Func<object, string> Names = s => string.Join("", L(s).Select(x => (string)F(x, "Title")));

    // ── addresses ──
    Check("one YouTube video, three addresses", Key("https://www.youtube.com/watch?v=abc123&t=90s") == "yt:abc123" && Key("https://youtu.be/abc123?si=x") == "yt:abc123" && Key("https://m.youtube.com/watch?app=m&v=abc123") == "yt:abc123");
    Check("shorts and live", Key("https://www.youtube.com/shorts/zz9") == "yt:zz9" && Key("https://youtube.com/live/qq1?x=1") == "yt:qq1");
    Check("another site: without www and #", Key("https://www.video.example/a?b=1#t=5") == "video.example/a?b=1", Key("https://www.video.example/a?b=1#t=5"));
    Check("not addresses", Key("javascript:alert(1)") == "" && Key("file:///c:/x.mp4") == "" && Key("hello") == "" && Key(null) == "");

    // ── the queue ──
    var a = Read(null);
    Func<string, string, double, double, object> Add = (u, t, p, d) => Call(a, "Add", new object[] { u, t, p, d });
    foreach (var n in new[] { "A", "B", "C", "D" }) Add("https://video.example/" + n, n, 0, 600);
    Check("four in order", Names(a) == "ABCD", Names(a));
    Add("https://video.example/B", "", 120, 0);
    Check("the same address again: only its place", L(a).Count == 4 && (double)F(L(a)[1], "Pos") == 120 && (string)F(L(a)[1], "Title") == "B");
    Check("a bad address isn't taken", Add("data:text/html,x", "x", 0, 0) == null && L(a).Count == 4);
    var bare = Add("https://www.video.example/zz", "", 0, 0); Check("no title yet: the site's name", (string)F(bare, "Title") == "video.example" && !(bool)F(bare, "Named"));
    Func<int, string> Id = i => (string)F(L(a)[i], "Id");
    var args = new object[] { Id(4), 0 }; Call(a, "Remove", args); Check("taken out, its place told", (int)args[1] == 4 && L(a).Count == 4);
    Call(a, "Insert", new object[] { bare, 1 }); Check("and put back anywhere", L(a)[1] == bare); args = new object[] { Id(1), 0 }; Call(a, "Remove", args);
    Check("moved", (bool)Call(a, "Move", new object[] { Id(0), 2 }) && Names(a) == "BCAD", Names(a));
    Check("moved nowhere", !(bool)Call(a, "Move", new object[] { Id(0), 9 }) && !(bool)Call(a, "Move", new object[] { "nope", 1 }));
    st.GetField("Now", BF).SetValue(a, Id(1));
    Check("next and previous", (string)F(Call(a, "Step", new object[] { 1 }), "Title") == "A" && (string)F(Call(a, "Step", new object[] { -1 }), "Title") == "B");
    for (int i = 0; i < 20; i++) Call(a, "Shuffle", new object[] { new Random(i) });
    Check("shuffling leaves what plays and what was before it", Names(a).StartsWith("BC") && Names(a).Length == 4, Names(a));
    st.GetField("Now", BF).SetValue(a, Id(3)); Check("nothing after the last", Call(a, "Step", new object[] { 1 }) == null);

    // ── the file ──
    Call(a, "SetMix", new object[] { "front", 55.0 }); Call(a, "SetGame", new object[] { "rally", "Hill Rally", true }); Call(a, "SetGame", new object[] { "RALLY", "", true });
    Check("a game is there once, whatever the case", ((System.Collections.ICollection)F(a, "Games")).Count == 1 && (bool)Call(a, "Angry", new object[] { "Rally" }) && !(bool)Call(a, "Angry", new object[] { "tower" }));
    var b = Read((string)Call(a, "Write", null));
    Check("written and read back", Names(b) == Names(a) && (string)F(b, "Now") == (string)F(a, "Now") && (string)F(b, "Way") == "front" && (int)F(b, "Depth") == 55 && (bool)Call(b, "Angry", new object[] { "rally" }));
    var c = Read("{\"now\":\"gone\",\"vol\":900,\"way\":\"up\",\"depth\":-4,\"list\":[{\"url\":\"javascript:1\"},{\"id\":\"q1\",\"url\":\"https://v.example/1\",\"pos\":-5,\"dur\":\"x\",\"pic\":\"file:///x\"},{\"id\":\"q1\",\"url\":\"https://v.example/2\"},7,{\"url\":\"https://v.example/1#a\"}]}");
    Check("a spoiled file is cleaned", L(c).Count == 2 && (string)F(c, "Now") == "" && (int)F(c, "Volume") == 100 && (string)F(c, "Way") == "back" && (int)F(c, "Depth") == 0 && (double)F(L(c)[0], "Pos") == 0 && (string)F(L(c)[0], "Pic") == "" && (string)F(L(c)[0], "Id") != (string)F(L(c)[1], "Id"));
    Check("nonsense is an empty station", L(Read("[1,2")).Count == 0 && L(Read("null")).Count == 0);
    for (int i = 0; i < 230; i++) Add("https://v.example/n" + i, "n", 0, 0); Check("200 at most", L(a).Count == 200, L(a).Count);

    // ── the mix ──
    var step = mx.GetMethod("Step", BF);
    Func<object, double, double, string, int, double> Run = (m, peak, sec, way, depth) => { double k = 1; for (double t = 0; t < sec; t += 0.1) k = (double)step.Invoke(m, new object[] { peak, 0.1, way, depth }); return k; };
    var m1 = Activator.CreateInstance(mx, true);
    Check("a quiet menu leaves it alone", Run(m1, 0.03, 10, "back", 50) == 1);
    double fight = Run(m1, 0.8, 2, "back", 50); Check("a fight: half as loud within two seconds", fight < 0.52 && fight >= 0.499, fight);
    double soon = Run(m1, 0.05, 0.5, "back", 50); Check("a half-second lull isn't the end of the fight", soon < 0.8, soon);
    double later = Run(m1, 0.05, 8, "back", 50); Check("eight quiet seconds: back again", later > 0.97, later);
    var m2 = Activator.CreateInstance(mx, true); Run(m2, 0.03, 3, "back", 50); Run(m2, 0.18, 3, "back", 50);
    Check("a game turned down low works the same", Run(m2, 0.18, 1, "back", 50) < 0.55);
    Check("and its quiet moments are quiet", Run(m2, 0.04, 8, "back", 50) > 0.95);
    var m3 = Activator.CreateInstance(mx, true); Check("the other way: louder", Run(m3, 0.8, 3, "front", 40) > 1.38);
    var m4 = Activator.CreateInstance(mx, true); Check("left alone", Run(m4, 0.8, 3, "off", 90) == 1);
    var m5 = Activator.CreateInstance(mx, true); Check("nonsense from the meter", Run(m5, double.NaN, 1, "back", 50) == 1);

    // ── the game's name, the looks, the player ──
    Func<string, object[], object> S = (m, x) => form.GetMethod(m, BF).Invoke(null, x);
    Check("a short window title is the name", (string)S("GameName", new object[] { "Hill Rally", "hr-win64" }) == "Hill Rally" && (string)S("GameName", new object[] { "", "hr-win64" }) == "hr-win64" && (string)S("GameName", new object[] { new string('x', 90), "hr-win64" }) == "hr-win64");
    Check("the look of one screen", (string)S("ScreenLook", new object[] { "settings:lock,player:deck", "player" }) == "deck" && (string)S("ScreenLook", new object[] { "", "player" }) == "");
    Check("changed among the others", (string)S("WithScreenLook", new object[] { "settings:lock,player:deck,raven:radar", "player", "hud" }) == "settings:lock,raven:radar,player:hud" && (string)S("WithScreenLook", new object[] { "player:deck", "player", "" }) == "");
    string js = (string)S("PlayerScript", new object[] { "a(/*SIDEARM_PLAYER_CSS*/'')", ".x{content:\"</script>\"}\n" });
    Check("the styles go in as one string", js.StartsWith("a(\"") && !js.Contains("\n") && !js.Contains("</script>"), js);
    var set = asm.GetType("Sidearm.Settings"); var s0 = Activator.CreateInstance(set); Func<string, object, bool> Set = (k, v) => (bool)set.GetMethod("Set").Invoke(s0, new object[] { k, v });
    Check("the shutter's kinds", Set("playerCover", "blur") && !Set("playerCover", "red") && (string)set.GetProperty("playerCover").GetValue(s0, null) == "blur");
    Check("the pause key: a key or nothing", Set("pauseHotkey", "Alt+F9") && Set("pauseHotkey", "") && !Set("pauseHotkey", "banana"));
    Check("on from the start", (bool)set.GetProperty("playerOn").GetValue(s0, null) && (bool)set.GetProperty("lockPause").GetValue(s0, null) && (bool)set.GetProperty("mediaGuard").GetValue(s0, null));
    var tabT = asm.GetType("Sidearm.Tab"); var keep = form.GetMethod("KeepAwake", BF); var tab = Activator.CreateInstance(tabT, true);
    tabT.GetField("Stay").SetValue(tab, true); Check("ASMR mode's tab never sleeps, paused or not", (bool)keep.Invoke(null, new[] { tab }));
    tabT.GetField("Stay").SetValue(tab, false); tabT.GetField("Audible").SetValue(tab, true); tabT.GetField("Silent").SetValue(tab, true); Check("a tab it silenced may sleep", !(bool)keep.Invoke(null, new[] { tab }));
    Console.WriteLine((fails == 0 ? "ASMR: all " + good + " passed" : fails + " failed, " + good + " passed"));
    Environment.Exit(fails == 0 ? 0 : 1);
  }
}
