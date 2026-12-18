using System; using System.Reflection; using System.Text.RegularExpressions;
class T3 { static void Main() {
  int fails = 0;
  var asm = Assembly.LoadFrom("Sidearm.exe");
  asm.GetType("Sidearm.Program").GetField("UiDir", BindingFlags.Static|BindingFlags.Public|BindingFlags.NonPublic).SetValue(null, Environment.GetEnvironmentVariable("SIDEARM_UI"));
  var lang = asm.GetType("Sidearm.Lang");
  lang.GetMethod("Load").Invoke(null, new object[]{"uk"});
  var T = lang.GetMethod("T");
  foreach (var s in new[]{"Copied link","Recycled “Some page” (5-tab cap)","Open link in Chrome (private)","Ask Claude about “word”","Ghost mode  (Alt+G)","This page is in German","Not a known string","Saved to Downloads: cat.png (kept as WEBP)"})
  {
    var got = (string)T.Invoke(null, new object[]{s});
    Console.WriteLine(s + "  =>  " + got);
    // every string here has a Ukrainian line except "Not a known string", which must come back as it is
    bool known = s != "Not a known string", ok = known ? got != s && Regex.IsMatch(got, "[\u0400-\u04FF]") : got == s;
    if (!ok) { fails++; Console.WriteLine("FAIL " + (known ? "not translated: " : "changed: ") + s); }
  }
  Console.WriteLine(fails == 0 ? "Ukrainian strings: all passed" : fails + " failed");
  Environment.Exit(fails == 0 ? 0 : 1);
}}
