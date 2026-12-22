using System; using System.Collections.Generic; using System.Linq; using System.Reflection;
// 1.0: the now-playing model: what a page's report becomes, and which tab is "the one playing"
class NowPlayingTest {
  static int fails = 0;
  static void Check(string what, bool ok, object got = null) { if (!ok) { fails++; Console.WriteLine("FAIL " + what + (got != null ? "  got " + got : "")); } }
  static void Main() {
    var asm = Assembly.LoadFrom("Sidearm.exe"); var BF = BindingFlags.Static | BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic;
    var mi = asm.GetType("Sidearm.MediaInfo");
    var from = mi.GetMethod("From", BF); var pick = mi.GetMethod("Pick", BF); var safe = mi.GetMethod("SafeArt", BF);
    Func<object, string, object> F = (o, k) => mi.GetField(k).GetValue(o);
    var now = new DateTime(2026, 12, 18, 20, 0, 0, DateTimeKind.Utc);
    Func<Dictionary<string, object>, int, object, DateTime, object> From = (m, id, before, at) => from.Invoke(null, new object[] { m, id, before, at });
    var rep = new Dictionary<string, object> { { "t", "media" }, { "playing", true }, { "title", "Song\nA " + new string('x', 400) }, { "artist", "Band" },
      { "art", "javascript:alert(1)" }, { "pos", 12.5 }, { "dur", 200.0 }, { "rate", 1.0 }, { "next", true } };
    var a = From(rep, 1, null, now);
    Check("report read", a != null && (bool)F(a, "Playing") && (string)F(a, "Artist") == "Band" && (bool)F(a, "CanNext"));
    Check("title cut to 200, no line breaks", ((string)F(a, "Title")).Length == 200 && !((string)F(a, "Title")).Contains("\n"), F(a, "Title"));
    Check("only http(s) covers", (string)F(a, "Art") == "", F(a, "Art"));
    Check("safe art keeps https", (string)safe.Invoke(null, new object[] { "https://i.ytimg.com/vi/x/hq.jpg" }) == "https://i.ytimg.com/vi/x/hq.jpg");
    Check("safe art drops data:", (string)safe.Invoke(null, new object[] { "data:image/png;base64,AAAA" }) == "");
    Check("gone is null", From(new Dictionary<string, object> { { "t", "media" }, { "gone", true } }, 1, a, now) == null);
    Check("an empty report is null", From(new Dictionary<string, object> { { "t", "media" }, { "playing", false } }, 1, null, now) == null);
    rep["pos"] = double.NaN; rep["rate"] = 1000.0;
    var a2 = From(rep, 1, a, now.AddSeconds(30));
    Check("NaN position and silly rate clamped", (double)F(a2, "Pos") == 0 && (double)F(a2, "Rate") == 16);
    Check("same song, same state keeps its start time", (DateTime)F(a2, "Changed") == now);
    // ── which one is "now playing" ──
    var listT = typeof(List<>).MakeGenericType(mi);
    Func<object[], DateTime, object> Pick = (xs, at) => { var l = (System.Collections.IList)Activator.CreateInstance(listT); foreach (var x in xs) l.Add(x); return pick.Invoke(null, new object[] { l, at }); };
    var music = From(new Dictionary<string, object> { { "playing", true }, { "title", "Music" } }, 1, null, now);
    var video = From(new Dictionary<string, object> { { "playing", true }, { "title", "Video" } }, 2, null, now.AddMinutes(1));
    var paused = From(new Dictionary<string, object> { { "playing", false }, { "title", "Paused" }, { "dur", 100.0 } }, 3, null, now.AddMinutes(2));
    Check("the one that started last wins", (int)F(Pick(new[] { music, video, paused }, now.AddMinutes(3)), "TabId") == 2);
    Check("nothing playing: the one paused last", (int)F(Pick(new[] { paused }, now.AddMinutes(10)), "TabId") == 3);
    Check("paused over 30 min ago: nothing", Pick(new[] { paused }, now.AddMinutes(40)) == null);
    Check("nulls are skipped", Pick(new object[] { null }, now) == null);
    // ── the strip's clip for the island's floating wheel ──
    var spots = asm.GetType("Sidearm.MainForm").GetMethod("Spots", BF);
    Func<object, int> SpotsN = c => { var l = spots.Invoke(null, new object[] { c }) as System.Collections.ICollection; return l == null ? 0 : l.Count; };
    var ser = new System.Web.Script.Serialization.JavaScriptSerializer();
    Check("spots read", SpotsN(ser.Deserialize<Dictionary<string, object>>("{\"x\":1,\"w\":2,\"spots\":[{\"x\":10,\"y\":80,\"w\":48,\"h\":48,\"r\":24},{\"x\":70,\"y\":90,\"w\":48,\"h\":48,\"r\":24}]}")) == 2);
    Check("bad spots dropped", SpotsN(ser.Deserialize<Dictionary<string, object>>("{\"spots\":[{\"w\":0,\"h\":5},{\"w\":99999,\"h\":5},\"x\"]}")) == 0);
    Check("no spots: null", SpotsN(ser.Deserialize<Dictionary<string, object>>("{\"x\":1}")) == 0);
    Console.WriteLine(fails == 0 ? "now playing: all passed" : "now playing: " + fails + " failed");
    Environment.Exit(fails == 0 ? 0 : 1);
  }
}
