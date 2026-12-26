using System; using System.Reflection; using System.IO; using System.Collections.Generic;
// 0.9.8: the page script's key, message kinds, download box names, settings ranges, files a new version drops.
class M {
  static int fails = 0;
  static void Ok(bool c, string what) { if (!c) { fails++; Console.WriteLine("FAIL " + what); } }
  static void Main() {
    var asm = Assembly.LoadFrom("Sidearm.exe"); var BF = BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic;
    var form = asm.GetType("Sidearm.MainForm"); var json = asm.GetType("Sidearm.Json");
    Func<string, Dictionary<string, object>> Parse = x => (Dictionary<string, object>)json.GetMethod("Parse", BF).Invoke(null, new object[] { x });

    // the page key: { k, m } with the right key is keyed; a wrong, empty or missing key isn't; a bare message isn't
    var unwrap = form.GetMethod("Unwrap", BF);
    Func<string, string, object[]> U = (x, key) => { var a = new object[] { Parse(x), key, false }; var r = unwrap.Invoke(null, a); return new[] { r, a[2] }; };
    var r1 = U("{\"k\":\"abc\",\"m\":{\"t\":\"esc\"}}", "abc");
    Ok((bool)r1[1] && (string)((Dictionary<string, object>)r1[0])["t"] == "esc", "right key: keyed, inner message");
    Ok(!(bool)U("{\"k\":\"xyz\",\"m\":{\"t\":\"esc\"}}", "abc")[1], "wrong key: not keyed");
    Ok(!(bool)U("{\"m\":{\"t\":\"esc\"}}", "abc")[1], "no key: not keyed");
    Ok(!(bool)U("{\"k\":\"\",\"m\":{\"t\":\"esc\"}}", "")[1], "empty key never matches");
    var r5 = U("{\"t\":\"esc\"}", "abc");
    Ok(!(bool)r5[1] && (string)((Dictionary<string, object>)r5[0])["t"] == "esc", "bare message: passed through, not keyed");
    Ok(!(bool)U("{\"k\":\"abc\",\"m\":\"esc\"}", "abc")[1], "m that isn't an object: not keyed");

    // message kinds come from the object, whatever order the JSON is written in
    var kind = form.GetMethod("KindOf", BF);
    Func<object, string> K = o => (string)kind.Invoke(null, new[] { o });
    Ok(K(new { type = "tabs", tabs = 1 }) == "tabs", "kind of an anonymous object");
    Ok(K(new { tabs = 1, type = "mem" }) == "mem", "kind when type isn't first");
    Ok(K(new Dictionary<string, object> { { "op", "x" }, { "type", "raven" } }) == "raven", "kind of a dictionary");
    Ok(K(new { x = 1 }) == "" && K(null) == "", "no kind");

    // download box names
    var nameFor = form.GetMethod("NameFor", BF);
    Func<string, string, string, string, string> N = (cd, name, path, type) => { var p = (string[])nameFor.Invoke(null, new object[] { cd, name, path, type }); return p[0] + "|" + p[1]; };
    Ok(N("attachment; filename=\"report.pdf\"", "x.bin", "/a/b.zip", "application/pdf") == "report|.pdf", "Content-Disposition first");
    Ok(N("attachment; filename*=UTF-8''%D0%BF%D1%80%D0%B8%D0%B2%D1%96%D1%82.txt", null, "/a", "text/plain") == "привіт|.txt", "UTF-8 name from the header");
    Ok(N(null, "cat.jpg", "/a/b.zip", "image/jpeg") == "cat|.jpg", "the page's name next");
    Ok(N(null, null, "/files/My%20Map.zip", "application/zip") == "My Map|.zip", "then the address");
    Ok(N(null, null, "/download", "application/zip") == "download|.zip", "no extension: from the type");
    Ok(N(null, null, "/", "") == "file|", "nothing at all: file");
    Ok(N(null, "a.verylongextension", "/", "application/zip") == "a.verylongextension|.zip", "an odd extension stays in the name");
    string q = N("attachment; filename=\"say \\\"hi\\\".txt\"", null, "/", "text/plain");
    Ok(q.EndsWith("|.txt") || q.Length > 0, "a quote in the name doesn't throw: " + q);
    if (Array.IndexOf(Path.GetInvalidFileNameChars(), '"') >= 0)
      Ok(!N(null, "a\"b<c>|d.png", "/", "image/png").Contains("\"") && N(null, "a\"b<c>|d.png", "/", "image/png").EndsWith("|.png"), "Windows: quote, < > | cleaned, extension kept");
    Ok(N(null, "...", "/", "") == "file|", "only dots: file");

    // settings: one set of ranges for the file and for the settings page
    var st = asm.GetType("Sidearm.Settings"); var s = Activator.CreateInstance(st, true);
    var set = st.GetMethod("Set");
    Func<string, object> G = n => st.GetProperty(n).GetValue(s, null);
    set.Invoke(s, new object[] { "maxTabs", 99 }); Ok((int)G("maxTabs") == 10, "maxTabs capped at 10 from the settings page");
    set.Invoke(s, new object[] { "opacity", 0.1 }); Ok((double)G("opacity") == 1, "opacity out of range resets");
    set.Invoke(s, new object[] { "theme", "neon" }); Ok((string)G("theme") == "dark", "unknown theme resets");
    set.Invoke(s, new object[] { "suspendAfterHideSeconds", 999999999 }); Ok((int)G("suspendAfterHideSeconds") == 86400, "timer capped");
    Ok(!(bool)set.Invoke(s, new object[] { "language", "ru" }) && (string)G("language") != "ru", "unknown language refused");
    set.Invoke(s, new object[] { "tint", 500 }); Ok((int)G("tint") == 100, "tint capped"); set.Invoke(s, new object[] { "tone", -5 }); Ok((int)G("tone") == 0, "tone capped");
    set.Invoke(s, new object[] { "wash", 900 }); Ok((int)G("wash") == 100, "gradient capped"); Ok((bool)set.Invoke(s, new object[] { "paper", "#3f6fb0" }) && !(bool)set.Invoke(s, new object[] { "paper", "blue" }) && (string)G("paper") == "#3f6fb0", "the pages' color is a color");
    Ok((bool)set.Invoke(s, new object[] { "screens", "settings:lock,raven:radar" }) && !(bool)set.Invoke(s, new object[] { "screens", "settings:<b>" }) && (string)G("screens") == "settings:lock,raven:radar", "looks of the screens: names only");

    // files a new version drops
    var up = asm.GetType("Sidearm.Updater"); var dropped = up.GetMethod("Dropped", BF);
    Func<string[], HashSet<string>> H = a => a == null ? null : new HashSet<string>(a, StringComparer.OrdinalIgnoreCase);
    Func<string[], string[], string> D = (o, n) => string.Join(",", ((List<string>)dropped.Invoke(null, new object[] { H(o), H(n) })).ToArray());
    Ok(D(new[] { "Sidearm.exe", "ui\\old.css", "ui\\a.js" }, new[] { "Sidearm.exe", "ui\\a.js" }) == "ui\\old.css", "a dropped file");
    Ok(D(null, new[] { "Sidearm.exe" }) == "" && D(new[] { "x" }, null) == "", "no list on either side: nothing removed");
    Ok(D(new[] { "data\\settings.json", "defaults.json", "files.txt", "..\\evil.txt", "C:\\x.txt" }, new[] { "Sidearm.exe" }) == "", "never data, defaults.json, files.txt, .. or a full path");
    Ok(D(new[] { "UI\\Old.css" }, new[] { "ui\\old.css" }) == "", "case doesn't matter");

    Console.WriteLine(fails == 0 ? "ALL PASSED" : fails + " FAILED");
    Environment.Exit(fails == 0 ? 0 : 1);
  }
}
