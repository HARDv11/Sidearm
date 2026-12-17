using System; using System.Reflection;
// 0.9.8: music keeps playing in the background, media keys, prefixes with any characters.
class N {
  static int fails = 0;
  static void Ok(bool c, string what) { if (!c) { fails++; Console.WriteLine("FAIL " + what); } }
  static void Main() {
    var asm = Assembly.LoadFrom("Sidearm.exe"); var BF = BindingFlags.Static | BindingFlags.Public | BindingFlags.NonPublic;
    var form = asm.GetType("Sidearm.MainForm");

    // a tab you can hear is kept awake; a muted, quiet or closed one isn't
    var tabT = asm.GetType("Sidearm.Tab"); var keep = form.GetMethod("KeepAwake", BF);
    Func<bool, bool, bool, bool> K = (audible, muted, closed) => {
      var t = Activator.CreateInstance(tabT, true);
      tabT.GetField("Audible").SetValue(t, audible); tabT.GetField("Muted").SetValue(t, muted); tabT.GetField("Closed").SetValue(t, closed);
      return (bool)keep.Invoke(null, new[] { t });
    };
    Ok(K(true, false, false), "playing: kept awake");
    Ok(!K(false, false, false), "quiet: may sleep");
    Ok(!K(true, true, false), "muted: may sleep");
    Ok(!K(true, false, true), "closed: no");
    Ok(!(bool)keep.Invoke(null, new object[] { null }), "no tab: no");

    // media keys: one --enable-features, merged with the user's own
    var args = form.GetMethod("BrowserArgs", BF);
    Func<string, bool, string> A = (u, gpu) => (string)args.Invoke(null, new object[] { u, gpu });
    Ok(A(null, false) == "--enable-features=HardwareMediaKeyHandling", "default: media keys on");
    Ok(A("", true) == "--disable-gpu --enable-features=HardwareMediaKeyHandling", "with --disable-gpu");
    Ok(A("--disable-gpu", true) == "--disable-gpu --enable-features=HardwareMediaKeyHandling", "--disable-gpu once");
    string m = A("--enable-features=Foo,Bar --lang=uk", false);
    Ok(m == "--lang=uk --enable-features=HardwareMediaKeyHandling,Foo,Bar", "merged with the user's features: " + m);
    Ok(A("--enable-features=HardwareMediaKeyHandling", false) == "--enable-features=HardwareMediaKeyHandling", "not twice");
    string off = A("--disable-features=HardwareMediaKeyHandling", false);
    Ok(!off.Contains("--enable-features"), "switched off on purpose stays off: " + off);

    // prefixes: any characters but spaces, up to 12; invisible characters dropped
    var key = form.GetMethod("PrefixKey", BF); var clean = form.GetMethod("CleanText", BF);
    Func<string, string> P = s => (string)key.Invoke(null, new object[] { s });
    Func<string, string> C = s => (string)clean.Invoke(null, new object[] { s });
    Ok(P("yt") == "yt" && P("!YT") == "yt", "plain and with !");
    Ok(P("ютуб") == "ютуб", "Cyrillic");
    Ok(P("c#") == "c#" && P("♪") == "♪" && P("y.m") == "y.m", "symbols");
    Ok(P("\U0001F3B5") == "\U0001F3B5", "emoji");
    Ok(P("\u200Bym\uFEFF") == "ym", "zero-width and BOM dropped");
    Ok(P("\u00A0ym\u00A0") == "ym", "no-break spaces trimmed");
    Ok(P("y m") == null && P("y\tm") == null, "a space inside: refused");
    Ok(P("") == null && P("!") == null && P("\u200B") == null, "empty: refused");
    Ok(P("abcdefghijkl") == "abcdefghijkl" && P("abcdefghijklm") == null, "12 characters, not 13");
    Ok(P("\U0001F3B5\U0001F3B5\U0001F3B5\U0001F3B5\U0001F3B5\U0001F3B5") != null, "6 emoji count as 6, not 12");
    Ok(C("\uFEFFhttps://music.youtube.com/search?q={q}\u200B") == "https://music.youtube.com/search?q={q}", "the friend's address, with invisible characters around it");
    Ok(C("https://a\u00ADb.com/?q={q}") == "https://ab.com/?q={q}", "soft hyphen dropped");

    Console.WriteLine(fails == 0 ? "all 0.9.8 checks passed" : fails + " failed");
    Environment.Exit(fails == 0 ? 0 : 1);
  }
}
