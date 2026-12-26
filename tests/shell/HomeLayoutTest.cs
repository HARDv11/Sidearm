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

    MethodInfo skin = form.GetMethod("SkinOf", BF);
    Func<string, string> K = x => (string)skin.Invoke(null, new[] { clean.Invoke(null, new[] { parse.Invoke(null, new object[] { x }) }) });
    Ok(K("{\"rows\":[],\"look\":{\"theme\":\"medieval\"}}") == "medieval" && K("{\"rows\":[],\"look\":{\"theme\":\"military\"}}") == "military" && K("{\"rows\":[],\"look\":{\"theme\":\"alpha\"}}") == "" && K("{\"rows\":[],\"look\":{\"theme\":\"../x\"}}") == "" && K("{\"rows\":[]}") == "" && K("null") == "", "the theme the whole program wears");

    MethodInfo icon = form.GetMethod("IconOf", BF);
    Func<string, string> I = x => { var a = new object[] { clean.Invoke(null, new[] { parse.Invoke(null, new object[] { x }) }), null, null }; icon.Invoke(null, a); return a[1] + "|" + a[2]; };
    Ok(I("{\"rows\":[],\"look\":{\"icon\":\"cross\",\"ink\":\"#cf3f3f\"}}") == "cross|#cf3f3f" && I("{\"rows\":[],\"look\":{\"icon\":\"..\\\\x\",\"ink\":\"red\"}}") == "|" && I("null") == "|", "the program's icon and its color");
    var ti = asm.GetType("Sidearm.ThemeIcon"); var ico = (byte[])ti.GetMethod("CrosshairIco", BF).Invoke(null, new object[] { System.Drawing.Color.FromArgb(0xcf, 0x3f, 0x3f) });
    foreach (int size in new[] { 16, 32, 48 })
      using (var ic = new System.Drawing.Icon(new System.IO.MemoryStream(ico), size, size)) using (var bm = ic.ToBitmap())
        Ok(ic.Width == size && bm.GetPixel(size / 2, size / 2).R > 180 && bm.GetPixel(size / 2, size / 2).G < 110 && bm.GetPixel(0, 0).A == 0, "the crosshair at " + size);
    Ok(((System.Drawing.Color)ti.GetMethod("Lift", BF).Invoke(null, new object[] { System.Drawing.Color.FromArgb(0x7a, 0x1f, 0x1f) })).R > 195, "a deep accent is lifted for the icon");
    // the window's frame has to be the color of the strip: the numbers tests/look.test.js gets from ui/look.js, give or take the last rounding
    Func<int, int, bool> toned = (c, want) => { var r = (System.Drawing.Color)form.GetMethod("ToneOf", BF).Invoke(null, new object[] { System.Drawing.Color.FromArgb(255, System.Drawing.Color.FromArgb(c)), System.Drawing.Color.FromArgb(0x00, 0x57, 0xb7), 0.6, false }); return Math.Abs(r.R - (want >> 16)) <= 1 && Math.Abs(r.G - (want >> 8 & 255)) <= 1 && Math.Abs(r.B - (want & 255)) <= 1; };
    Ok(toned(0x111416, 0x0f1419) && toned(0x0D0F10, 0x0b0f13), "the frame takes the color as the pages do");
    if (Environment.GetEnvironmentVariable("ICO_OUT") != null) System.IO.File.WriteAllBytes(Environment.GetEnvironmentVariable("ICO_OUT"), ico);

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
