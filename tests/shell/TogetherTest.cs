using System; using System.Collections.Generic; using System.IO; using System.Reflection;
// 1.0: listening together: what a shared song may be, whose clock says what, when a player is moved, and the history file
class TogetherTest {
  static int good = 0, bad = 0;
  static void Ok(bool c, string what) { if (c) good++; else { bad++; Console.WriteLine("FAIL " + what); } }
  static Dictionary<string, object> D(params object[] kv) { var d = new Dictionary<string, object>(); for (int i = 0; i < kv.Length; i += 2) d[(string)kv[i]] = kv[i + 1]; return d; }
  static void Main() {
    var asm = Assembly.LoadFrom("Sidearm.exe"); var BF = BindingFlags.Static | BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic;
    Type song = asm.GetType("Sidearm.TogetherSong"), state = asm.GetType("Sidearm.TogetherState"), follow = asm.GetType("Sidearm.TogetherFollow");
    asm.GetType("Sidearm.Log").GetMethod("Init", BF).Invoke(null, new object[] { Path.GetFullPath("together-test.log") });
    Func<Dictionary<string, object>, object> Song = d => song.GetMethod("From", BF).Invoke(null, new object[] { d }), State = d => state.GetMethod("From", BF).Invoke(null, new object[] { d });
    Func<object, string> Url = s => (string)song.GetProperty("Url").GetValue(s, null);
    // a friend can only ever name a YouTube song
    Ok(Url(Song(D("vid", "dQw4w9WgXcQ"))) == "https://music.youtube.com/watch?v=dQw4w9WgXcQ", "YouTube Music");
    Ok(Url(Song(D("vid", "dQw4w9WgXcQ", "site", "yt"))) == "https://www.youtube.com/watch?v=dQw4w9WgXcQ", "YouTube");
    foreach (string v in new[] { null, "", "short", "dQw4w9WgXc&", "dQw4w9WgXcQ\n", "../../../abc", "https://evi" }) Ok(Song(D("vid", v)) == null, "not a song: " + v);
    Ok(((string)song.GetField("Title").GetValue(Song(D("vid", "dQw4w9WgXcQ", "title", new string('x', 900))))).Length == 200, "a long title is cut");
    Func<string, string> Site = h => (string)song.GetMethod("SiteOf", BF).Invoke(null, new object[] { h }); Ok(Site("music.youtube.com") == "ytm" && Site("www.youtube.com") == "yt" && Site("youtube.com.evil.example") == null && Site("open.spotify.com") == null, "sites");
    // their clock is 90 s ahead, the road takes 40 ms each way, they answer after 5 ms
    double off = (double)state.GetMethod("Offset", BF).Invoke(null, new object[] { 1000000L, 1090040L, 1090045L, 1000085L }); Ok(Math.Abs(off - 90000) < 1, "the clocks' difference, got " + off);
    var st = State(D("vid", "dQw4w9WgXcQ", "dur", 200.0, "pos", 50.0, "playing", true, "t2", 1090045.0, "n", 3.0)); Func<object, long, double, double> At = (s, n, o) => (double)state.GetMethod("PosAt", BF).Invoke(s, new object[] { n, o });
    Ok(Math.Abs(At(st, 1010045, off) - 60) < 0.01, "ten seconds later it is ten seconds further, got " + At(st, 1010045, off)); Ok(At(st, 9999999, off) == 200, "never past its end");
    var pausedS = State(D("vid", "dQw4w9WgXcQ", "dur", 200.0, "pos", 50.0, "playing", false, "t2", 1090045.0)); Ok(At(pausedS, 2000000, off) == 50, "paused: it stands");
    Func<object, long, bool> Gone = (s, n) => (bool)state.GetMethod("Gone", BF).Invoke(s, new object[] { n, off }); Ok(!Gone(st, 1000045 + 200000) && Gone(st, 1000045 + 215000) && !Gone(pausedS, 99999999), "gone a minute after the song's end, never while paused");
    Func<object, object, bool> News = (a, b) => (bool)state.GetMethod("News", BF).Invoke(null, new object[] { a, b }); Func<string, double, bool, double, object> S = (v, p, on, t) => State(D("vid", v, "dur", 200.0, "pos", p, "playing", on, "t2", t));
    var a0 = S("dQw4w9WgXcQ", 10, true, 1000); Ok(!News(a0, S("dQw4w9WgXcQ", 20.4, true, 11000)), "playing on is no news"); Ok(News(a0, S("dQw4w9WgXcQ", 90, true, 11000)), "winding is"); Ok(News(a0, S("dQw4w9WgXcQ", 20, false, 11000)), "a pause is"); Ok(News(a0, S("aaaaaaaaaaa", 20, true, 11000)), "another song is"); Ok(News(null, a0), "the first is");
    // the follower: close enough is left alone; a move waits to settle; what a move costs is learned
    var f = Activator.CreateInstance(follow, true); Func<double, double, long, double> Move = (w, i, n) => (double)follow.GetMethod("Move", BF).Invoke(f, new object[] { w, i, n, true });
    Ok(Move(50, 49.6, 100000) == -1, "0.4 s is close enough"); Ok(Move(50, 40, 100000) == 50, "ten seconds aren't"); Ok(Move(52, 41, 102000) == -1, "not again before it settles");
    double m2 = Move(56, 55, 106000); Ok(Math.Abs(m2 - 57) < 0.01, "a second late after a move: the next goes a second further, got " + m2); Ok(Move(62, 61.9, 112000) == -1, "and then it's there");
    // a slow PC isn't tossed about forever
    f = Activator.CreateInstance(follow, true); int moves = 0; for (int i = 0; i < 40; i++) if (Move(50 + i * 6, 50 + i * 6 - 1.5, 200000 + i * 6000) >= 0) moves++; Ok(moves == 3, "three tries, then only a real gap counts, got " + moves);
    // the history: a song and a ping come back as they were; a letter from before 1.0 has neither
    var storeT = asm.GetType("Sidearm.RavenStore"); var msgT = asm.GetType("Sidearm.RavenStore+Msg"); var frT = asm.GetType("Sidearm.RavenStore+Friend"); string dir = Path.GetFullPath("together-data"); if (Directory.Exists(dir)) Directory.Delete(dir, true); Directory.CreateDirectory(dir);
    Func<object> store = () => { var s = Activator.CreateInstance(storeT, BF, null, new object[] { dir }, null); storeT.GetMethod("Load").Invoke(s, null); return s; }; var st1 = store(); string key = new string('a', 87); var fr = Activator.CreateInstance(frT); frT.GetField("key").SetValue(fr, key); frT.GetField("dh").SetValue(fr, new string('d', 87)); ((System.Collections.IList)storeT.GetField("Friends").GetValue(st1)).Add(fr);
    Action<string, object, double> add = (id, sg, px) => { var m = Activator.CreateInstance(msgT); msgT.GetField("id").SetValue(m, id); msgT.GetField("song").SetValue(m, sg); if (px >= 0) { msgT.GetField("px").SetValue(m, px); msgT.GetField("py").SetValue(m, 0.25); } storeT.GetMethod("Add").Invoke(st1, new object[] { key, m }); };
    add("one", Song(D("vid", "dQw4w9WgXcQ", "title", "Нічний патруль", "artist", "Кобальт", "sid", new string('s', 22), "dur", 200.0)), -1); add("two", null, 0.75); add("three", null, -1); storeT.GetMethod("SaveFriends").Invoke(st1, null); storeT.GetMethod("SaveHistory").Invoke(st1, null);
    var st2 = store(); Func<string, object> find = id => storeT.GetMethod("FindMsg").Invoke(st2, new object[] { key, id }); var sg2 = msgT.GetField("song").GetValue(find("one"));
    Ok(sg2 != null && (string)song.GetField("Title").GetValue(sg2) == "Нічний патруль" && (string)song.GetField("Artist").GetValue(sg2) == "Кобальт" && ((string)song.GetField("Sid").GetValue(sg2)).Length == 22 && (double)song.GetField("Dur").GetValue(sg2) == 200, "the song is kept");
    Ok((double)msgT.GetField("px").GetValue(find("two")) == 0.75 && (double)msgT.GetField("py").GetValue(find("two")) == 0.25, "the spot is kept"); Ok(msgT.GetField("song").GetValue(find("three")) == null && (double)msgT.GetField("px").GetValue(find("three")) == -1, "a plain letter has neither");
    Console.WriteLine(good + " passed, " + bad + " failed (listening together)"); Environment.Exit(bad > 0 ? 1 : 0);
  }
}
