using System; using System.Reflection; using System.Collections.Generic;
// 1.0: what the shell keeps of a start page layout (data\home.json): the shape is checked, the block names aren't.
class H {
  static int fails = 0, good = 0;
  static void Ok(bool c, string what) { if (c) good++; else { fails++; Console.WriteLine("FAIL " + what); } }
  static int Main() {
    var asm = Assembly.LoadFrom("Sidearm.exe"); var BF = BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic;
    var form = asm.GetType("Sidearm.MainForm"); var json = asm.GetType("Sidearm.Json");
    MethodInfo clean = form.GetMethod("CleanHomeLayout", BF), parse = json.GetMethod("ParseAny", BF), write = json.GetMethod("Serialize", BF);
    Func<string, string> C = x => { var r = clean.Invoke(null, new[] { parse.Invoke(null, new object[] { x }) }); return r == null ? null : (string)write.Invoke(null, new[] { r }); };

    Ok(C("{\"v\":1,\"rows\":[{\"b\":[\"clock\",\"now\"],\"r\":33},{\"b\":[\"air-2\"]}],\"blocks\":{\"clock\":{\"style\":\"dial\",\"seconds\":true}},\"look\":{\"round\":-1,\"theme\":\"alpha\"}}")
      == "{\"v\":1,\"rows\":[{\"b\":[\"clock\",\"now\"],\"r\":33},{\"b\":[\"air-2\"]}],\"blocks\":{\"clock\":{\"style\":\"dial\",\"seconds\":true}},\"look\":{\"round\":-1,\"theme\":\"alpha\"}}", "a good layout comes back as it was");
    Ok(C("{\"rows\":[]}") == "{\"v\":1,\"rows\":[],\"blocks\":{},\"look\":{}}", "an empty page is a layout too");
    Ok(C("null") == null && C("[]") == null && C("{}") == null && C("{\"rows\":\"x\"}") == null && C("{\"rows\":{\"b\":1}}") != "x", "not a layout");
    Ok(C("{\"rows\":[{\"b\":[\"clock\",\"now\",\"pins\"],\"r\":80}]}").Contains("{\"b\":[\"clock\",\"now\"],\"r\":50}"), "two in a row at most, an odd share becomes a half");
    Ok(C("{\"rows\":[{\"b\":[\"../x\",\"A\",7,null,\"clock\\n\"]},5,{\"b\":\"clock\"},{\"b\":[\"clock\"]}]}").Contains("\"rows\":[{\"b\":[\"clock\"]}]"), "bad names are skipped");
    string s = C("{\"rows\":[],\"blocks\":{\"clock\":{\"style\":{\"x\":1},\"date\":false,\"a b\":1,\"long\":\"" + new string('x', 301) + "\"},\"B!\":{\"a\":1},\"now\":5},\"look\":[1]}");
    Ok(s == "{\"v\":1,\"rows\":[],\"blocks\":{\"clock\":{\"date\":false}},\"look\":{}}", "only short plain values stay: " + s);
    var many = new List<string>(); for (int i = 0; i < 40; i++) many.Add("{\"b\":[\"clock\"]}");
    Ok(C("{\"rows\":[" + string.Join(",", many) + "]}").Split(new[] { "clock" }, StringSplitOptions.None).Length == 25, "24 rows at most");
    var big = new List<string>(); for (char a = 'a'; a <= 'z'; a++) for (char b = 'a'; b <= 'e'; b++) big.Add("\"" + a + b + "\":{\"t\":\"" + new string('y', 290) + "\"}");
    Ok(C("{\"rows\":[],\"blocks\":{" + string.Join(",", big) + "}}") == null, "over 32 KB: refused");

    MethodInfo add = form.GetMethod("AddLine", BF);
    Func<string, bool, string> A = (n, f) => (string)add.Invoke(null, new object[] { n, "new", f });
    Ok(A("", true) == "new" && A("a\r\n\n", false) == "a\nnew" && A("a\n# B\nb", false) == "a\n# B\nb\nnew", "a line from the bar goes to the end");
    Ok(A("a\n# B\nb", true) == "a\nnew\n# B\nb" && A("# B\nb", true) == "new\n# B\nb" && A("a\n#b", true) == "a\n#b\nnew", "with folders it goes to the general part");

    var rates = asm.GetType("Sidearm.Rates"); MethodInfo cmp = rates.GetMethod("Compare", BF);
    FieldInfo prev = rates.GetField("Prev", BF), date = rates.GetField("Date", BF), src = rates.GetField("Source", BF);
    var old = new Dictionary<string, double> { { "USD", 41 } }; date.SetValue(null, "25.12.2026"); src.SetValue(null, "NBU");
    cmp.Invoke(null, new object[] { old, "24.12.2026", "NBU" }); Ok(prev.GetValue(null) == old, "yesterday's rates are kept to compare with");
    cmp.Invoke(null, new object[] { new Dictionary<string, double>(), "25.12.2026", "NBU" }); Ok(prev.GetValue(null) == old, "the same day again changes nothing");
    cmp.Invoke(null, new object[] { old, "24.12.2026", "ER-API" }); Ok(prev.GetValue(null) == null, "another source isn't compared");
    Console.WriteLine(good + " passed, " + fails + " failed (layout file)");
    return fails == 0 ? 0 : 1;
  }
}
