using System; using System.Linq; using System.Reflection;
// 1.0: the Motion setting (Settings → Feel) and Sidearm's synthesized sounds
class MotionSoundTest {
  static int fails = 0;
  static void Check(string what, bool ok, object got = null) { if (!ok) { fails++; Console.WriteLine("FAIL " + what + (got != null ? "  got " + got : "")); } }
  static void Main() {
    var asm = Assembly.LoadFrom("Sidearm.exe"); var BF = BindingFlags.Static | BindingFlags.Instance | BindingFlags.Public | BindingFlags.NonPublic;
    // ── motion: what each setting means ──
    var resolve = asm.GetType("Sidearm.MainForm").GetMethod("ResolveMotion", BF);
    Func<string, bool, bool, string> R = (m, win, noGpu) => (string)resolve.Invoke(null, new object[] { m, win, noGpu });
    Check("auto follows Windows: on", R("auto", true, false) == "full");
    Check("auto follows Windows: off", R("auto", false, false) == "off");
    Check("auto without the GPU is calm", R("auto", true, true) == "calm");
    Check("a choice wins over Windows", R("full", false, true) == "full" && R("calm", true, false) == "calm" && R("off", true, false) == "off");
    // ── settings: defaults, refused values, ranges ──
    var st = asm.GetType("Sidearm.Settings");
    object cfg = Activator.CreateInstance(st);
    Func<string, object> G = k => st.GetProperty(k).GetValue(cfg, null);
    Check("defaults", (string)G("motion") == "auto" && (bool)G("sounds") && (int)G("soundVolume") == 60, G("motion") + " " + G("sounds") + " " + G("soundVolume"));
    var set = st.GetMethod("Set");
    Check("motion takes calm", (bool)set.Invoke(cfg, new object[] { "motion", "calm" }) && (string)G("motion") == "calm");
    Check("motion refuses nonsense", !(bool)set.Invoke(cfg, new object[] { "motion", "wobbly" }) && (string)G("motion") == "calm");
    set.Invoke(cfg, new object[] { "soundVolume", 250 });
    Check("volume clamped to 100", (int)G("soundVolume") == 100, G("soundVolume"));
    set.Invoke(cfg, new object[] { "soundVolume", -5 });
    Check("volume clamped to 0", (int)G("soundVolume") == 0, G("soundVolume"));
    Check("the gesture line: embers by default, takes a look, refuses nonsense and an action", (string)G("gestureTrail") == "ember" && (bool)set.Invoke(cfg, new object[] { "gestureTrail", "rune" })
        && !(bool)set.Invoke(cfg, new object[] { "gestureTrail", "back" }) && (string)G("gestureTrail") == "rune");
    st.GetProperty("motion").SetValue(cfg, "sideways", null); st.GetMethod("Normalize").Invoke(cfg, null);
    Check("a hand-edited motion goes back to auto", (string)G("motion") == "auto", G("motion"));
    // ── the island: the panel opens with morph or holster; each event has its own animation ──
    Check("island defaults", (bool)G("island") && (string)G("islandAnim") == "morph" && (string)G("islandAnimRaven") == "seal" && (string)G("islandAnimShot") == "shell", G("islandAnim") + " " + G("islandAnimRaven"));
    Check("an event takes an extra", (bool)set.Invoke(cfg, new object[] { "islandAnimDownload", "crt" }) && (string)G("islandAnimDownload") == "crt");
    Check("an event refuses nonsense", !(bool)set.Invoke(cfg, new object[] { "islandAnimCopied", "explode" }) && (string)G("islandAnimCopied") == "ink");
    Check("the panel refuses the extras", !(bool)set.Invoke(cfg, new object[] { "islandAnim", "seal" }) && (string)G("islandAnim") == "morph");
    st.GetProperty("islandAnim").SetValue(cfg, "crt", null); st.GetProperty("islandAnimTimer").SetValue(cfg, "boom", null); st.GetMethod("Normalize").Invoke(cfg, null);
    Check("hand-edited island animations are reset", (string)G("islandAnim") == "morph" && (string)G("islandAnimTimer") == "lock" && (string)G("islandAnimDownload") == "crt", G("islandAnim") + " " + G("islandAnimTimer"));
    // ── sounds ──
    var snd = asm.GetType("Sidearm.Sounds");
    var make = snd.GetMethod("Make", BF); var wav = snd.GetMethod("Wav", new[] { typeof(short[]) });
    asm.GetType("Sidearm.Program").GetField("UiDir", BF).SetValue(null, Environment.GetEnvironmentVariable("SIDEARM_UI"));
    var names = (string[])snd.GetField("Names", BF).GetValue(null);
    Func<string, int, short[]> M = (n, v) => (short[])make.Invoke(null, new object[] { n, v });
    Func<short[], int> Peak = a => a.Max(x => Math.Abs((int)x));
    foreach (var n in names) {
      var a = M(n, 60);
      Check(n + ": has sound", a.Length > 200 && Peak(a) > 500, a.Length + " samples, peak " + Peak(a));
      Check(n + ": short (UI sounds under 0.3 s)", n == "timer" || a.Length < 0.3 * 22050, a.Length);
      Check(n + ": silent at 0", Peak(M(n, 0)) == 0);
      Check(n + ": louder at 100 than at 30", Peak(M(n, 100)) > Peak(M(n, 30)) * 2);
      var w = (byte[])wav.Invoke(null, new object[] { a });
      Check(n + ": a WAV", System.Text.Encoding.ASCII.GetString(w, 0, 4) == "RIFF" && BitConverter.ToInt32(w, 4) == w.Length - 8 && BitConverter.ToInt32(w, 40) == a.Length * 2);
    }
    // the timer kept its loudness at the default volume (0.9.8 peaked at 0.232); interface sounds sit well below it
    int timer = Peak(M("timer", 60));
    Check("timer as loud as before (~0.23)", Math.Abs(timer / 32767.0 - 0.232) < 0.02, timer / 32767.0);
    foreach (var n in new[] { "tick", "tickLow", "on", "off", "note" })
      Check(n + ": at least 9 dB under the timer", Peak(M(n, 60)) * 2.8 < timer, Peak(M(n, 60)));
    Check("letter: the recording was read", snd.GetMethod("Recorded", BF).Invoke(null, new object[] { "letter", 1.0 }) != null);
    { // notes that some program put into the file, before the sound and after it, are not played
      string ui = Environment.GetEnvironmentVariable("SIDEARM_UI"), dir = System.IO.Path.Combine(ui, "sounds"), odd = System.IO.Path.Combine(dir, "odd-test.wav");
      var w = System.IO.File.ReadAllBytes(System.IO.Path.Combine(dir, "letter.wav")); var junk = new byte[] { (byte)'n', (byte)'o', (byte)'t', (byte)'e', 3, 0, 0, 0, 99, 99, 99, 0 };
      try {
        System.IO.File.WriteAllBytes(odd, w.Take(36).Concat(junk).Concat(w.Skip(36)).Concat(junk).ToArray());
        var x = (short[])snd.GetMethod("Recorded", BF).Invoke(null, new object[] { "odd-test", 1.0 }); var y = (short[])snd.GetMethod("Recorded", BF).Invoke(null, new object[] { "letter", 1.0 });
        Check("only the sound of the file is played", x != null && y != null && x.SequenceEqual(y));
      } finally { System.IO.File.Delete(odd); }
    }
    Check("a recording that isn't there: null, no crash", snd.GetMethod("Recorded", BF).Invoke(null, new object[] { "nothing", 1.0 }) == null);
    Check("letter: louder than the old note, under the timer", Peak(M("letter", 60)) > Peak(M("note", 60)) && Peak(M("letter", 60)) < timer, Peak(M("letter", 60)));
    // ── the secret on the arrow keys: recordings from ui\sounds, never harsh, and not for the pages to ask for ──
    asm.GetType("Sidearm.Program").GetField("UiDir", BF).SetValue(null, Environment.GetEnvironmentVariable("SIDEARM_UI"));
    var rec = snd.GetMethod("Track", BF);
    Func<string, int, byte[]> F = (n, v) => (byte[])rec.Invoke(null, new object[] { n, v });
    Func<byte[], double> Top = w => { int m = 0; for (int i = 100; i + 1 < w.Length; i += 2) m = Math.Max(m, Math.Abs((int)BitConverter.ToInt16(w, i))); return m / 32768.0; };
    foreach (var n in new[] { "strike-full", "strike-calm", "strike-off" }) {
      var a = F(n, 60); Check(n + ": is there", a != null && a.Length > 50000); if (a == null) continue;
      Check(n + ": heavier than the timer at most by half", Top(a) > 0.1 && Top(a) < 0.36, Top(a));
      Check(n + ": silent at 0, never cut off at 100", Top(F(n, 0)) == 0 && Top(F(n, 100)) < 0.92, Top(F(n, 100)));
      Check(n + ": a clean WAV at its own rate", BitConverter.ToInt32(a, 24) == 32000 && BitConverter.ToInt32(a, 40) == a.Length - 44);
      Check(n + ": not in the list", Array.IndexOf(names, n) < 0);
    }
    Check("a sound that isn't there is no sound", F("nothing", 60) == null);
    if (Environment.GetEnvironmentVariable("SOUNDS") != null) foreach (var n in new[] { "codeKey", "codeDone" })
      System.IO.File.WriteAllBytes(System.IO.Path.Combine(Environment.GetEnvironmentVariable("SOUNDS"), n + ".wav"), (byte[])wav.Invoke(null, new object[] { M(n, 60) }));
    Console.WriteLine(fails == 0 ? "motion and sounds: all passed" : fails + " FAILED");
    Environment.Exit(fails == 0 ? 0 : 1);
  }
}
