using System; using System.IO; using System.Reflection;
// The test copy («Полігон»): keys gain Shift, names stay apart from the real copy.
class ProvingGroundTest { static int fails = 0;
  static void Eq(string what, object got, object want) { if (!Equals(got, want)) { fails++; Console.WriteLine("FAIL " + what + ": " + got + " ≠ " + want); } }
  static void Main() {
    var asm = Assembly.LoadFrom("Sidearm.exe");
    var p = asm.GetType("Sidearm.Program");
    var ws = p.GetMethod("WithShift", BindingFlags.Static | BindingFlags.Public);
    Func<string, string> W = k => (string)ws.Invoke(null, new object[] { k });
    Eq("Alt+`", W("Alt+`"), "Alt+Shift+`");
    Eq("Alt+G", W("Alt+G"), "Alt+Shift+G");
    Eq("Alt+Space", W("Alt+Space"), "Alt+Shift+Space");
    Eq("Ctrl+Shift+Space stays", W("Ctrl+Shift+Space"), "Ctrl+Shift+Space");
    Eq("F8", W("F8"), "Shift+F8");
    Eq("Ctrl++", W("Ctrl++"), "Ctrl+Shift++");
    Eq("empty", W(""), "");
    var parse = asm.GetType("Sidearm.Native").GetMethod("ParseHotkey", BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic);
    foreach (var k in new[] { "Alt+Shift+`", "Alt+Shift+G", "Alt+Shift+Space" }) {
      var a = new object[] { k, 0u, 0u };
      Eq("parses " + k, (bool)parse.Invoke(null, a), true);
      Eq("has Shift " + k, ((uint)a[1] & 0x4u) != 0, true);
    }
    var poly = p.GetField("ProvingGround", BindingFlags.Static | BindingFlags.Public);
    var inst = p.GetProperty("InstanceName", BindingFlags.Static | BindingFlags.Public);
    var draw = p.GetProperty("DrawEventName", BindingFlags.Static | BindingFlags.Public);
    var lnk = asm.GetType("Sidearm.Shortcuts").GetProperty("Name", BindingFlags.Static | BindingFlags.Public);
    poly.SetValue(null, false);
    Eq("instance", inst.GetValue(null), @"Local\Sidearm.Instance"); Eq("draw", draw.GetValue(null), @"Local\Sidearm.Draw"); Eq("lnk", lnk.GetValue(null), "Sidearm.lnk");
    poly.SetValue(null, true);
    Eq("proving ground instance", inst.GetValue(null), @"Local\Sidearm.ProvingGround.Instance"); Eq("proving ground draw", draw.GetValue(null), @"Local\Sidearm.ProvingGround.Draw"); Eq("proving ground lnk", lnk.GetValue(null), "Sidearm Proving Ground.lnk");
    var upd = asm.GetType("Sidearm.Updater");
    Eq("no update check", (bool)upd.GetMethod("Check").Invoke(null, null), false);
    Eq("status", upd.GetField("Status", BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic) != null ? upd.GetField("Status", BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic).GetValue(null) : upd.GetProperty("Status").GetValue(null), "Updates are off in the test copy (Proving Ground)");
    // the detailed log: TRACE lines only in the test copy, one line per key every 2 s
    var log = asm.GetType("Sidearm.Log"); var tmp = Path.GetTempFileName();
    var verbose = log.GetField("Verbose", BindingFlags.Static | BindingFlags.Public);
    var trace = log.GetMethod("Trace", BindingFlags.Static | BindingFlags.Public); var rate = log.GetMethod("TraceRate", BindingFlags.Static | BindingFlags.Public);
    verbose.SetValue(null, false); log.GetMethod("Init", BindingFlags.Static | BindingFlags.Public).Invoke(null, new object[] { tmp });
    trace.Invoke(null, new object[] { "hidden line" });
    Eq("no TRACE in a real copy", File.ReadAllText(tmp).Contains("hidden line"), false);
    verbose.SetValue(null, true);
    trace.Invoke(null, new object[] { "shown line" });
    foreach (var w in new[] { "first", "second", "third" }) rate.Invoke(null, new object[] { "k", "rate " + w });
    string text = File.ReadAllText(tmp);
    Eq("TRACE in the test copy", text.Contains("TRACE shown line"), true);
    Eq("rate: first kept", text.Contains("rate first"), true);
    Eq("rate: the rest held back", text.Contains("rate second") || text.Contains("rate third"), false);
    var su = asm.GetType("Sidearm.MainForm").GetMethod("ShortUrl", BindingFlags.Static | BindingFlags.NonPublic | BindingFlags.Public);
    Eq("short url keeps a short query", su.Invoke(null, new object[] { "https://a.example/p?q=1" }), "https://a.example/p?q=1");
    Eq("short url cuts a long query", su.Invoke(null, new object[] { "https://a.example/p?" + new string('x', 200) }), "https://a.example/p?…");
    verbose.SetValue(null, false);
    // Start with Windows: the test copy must never take the real copy's "Sidearm" value (it did, 5 Dec)
    var fa = asm.GetType("Sidearm.MainForm").GetMethod("AutostartToFollow", BindingFlags.Static | BindingFlags.NonPublic | BindingFlags.Public);
    Func<string, string, bool, string> F = (c, e, pg) => (string)fa.Invoke(null, new object[] { c, e, pg });
    string real = @"C:\Users\u\Sidearm\Sidearm.exe", test = @"D:\PG\Sidearm.exe";
    Eq("test copy leaves the real value", F("\"" + real + "\" --tray", test, true), null);
    Eq("test copy removes the value it took", F("\"" + test + "\" --tray", test, true), "");
    Eq("real copy takes it back from the test copy", F("\"" + test + "\" --tray", real, false), "\"" + real + "\" --tray");
    Eq("real copy: already this copy", F("\"" + real + "\" --tray", real, false), null);
    Eq("not ours", F("other.exe", real, false), null);
    Eq("no value", F(null, real, false), null);
    Console.WriteLine(fails == 0 ? "proving ground: all passed" : "proving ground: " + fails + " failed");
    Environment.Exit(fails == 0 ? 0 : 1);
  }
}
