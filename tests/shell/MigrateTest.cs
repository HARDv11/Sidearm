using System; using System.Reflection; using System.IO;
class M { static void Main() {
  var asm = Assembly.LoadFrom("Sidearm.exe"); var BF = BindingFlags.Static|BindingFlags.Public|BindingFlags.NonPublic;
  var prog = asm.GetType("Sidearm.Program"); string root = Path.GetFullPath("mig/Downloads");
  prog.GetField("AppDir", BF).SetValue(null, root + "/Sidearm-0.7.0-share-uk/Sidearm");
  prog.GetField("DataDir", BF).SetValue(null, root + "/Sidearm-0.7.0-share-uk/Sidearm/data");
  var mg = asm.GetType("Sidearm.Migrate");
  var found = (string)mg.GetMethod("FindEarlier", BF).Invoke(null, null);
  Console.WriteLine("found: " + found);
  var copy = mg.GetMethod("Copy", BF); var args = new object[]{ found, root + "/Sidearm-0.7.0-share-uk/Sidearm/data", 0, 0L };
  copy.Invoke(null, args); Console.WriteLine("files " + args[2]);
  string to = root + "/Sidearm-0.7.0-share-uk/Sidearm/data";
  foreach (var f in Directory.GetFiles(to, "*", SearchOption.AllDirectories)) Console.WriteLine("  " + f.Substring(root.Length));
  // run.sh lays out 0.6.1 with settings, cookies, a cache file and a log: only settings and cookies come over
  int fails = 0;
  Action<bool, string> Check = (ok, what) => { if (!ok) { fails++; Console.WriteLine("FAIL " + what); } };
  Check(found != null && found.Replace('\\', '/').Contains("Sidearm-0.6.1-share-uk/Sidearm/data"), "found the 0.6.1 copy");
  Check((int)args[2] == 2, "copied 2 files");
  Check(File.Exists(to + "/settings.json"), "settings.json came over");
  Check(File.Exists(to + "/webview/EBWebView/Default/Network/Cookies"), "cookies came over");
  Check(!File.Exists(to + "/webview/EBWebView/Default/Cache/x"), "the cache stayed behind");
  Check(!File.Exists(to + "/sidearm.log"), "the old log stayed behind");
  Console.WriteLine(fails == 0 ? "migrate: all passed" : fails + " failed");
  Environment.Exit(fails == 0 ? 0 : 1);
}}
