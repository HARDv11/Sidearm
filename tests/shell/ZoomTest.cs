using System; using System.Reflection;
// 0.9.9: a zoom change made by the engine (a page just loaded, a tab off screen) is never saved as yours.
class Z {
  static int fails = 0;
  static void Ok(bool c, string what) { if (!c) { fails++; Console.WriteLine("FAIL " + what); } }
  static void Main() {
    var asm = Assembly.LoadFrom("Sidearm.exe"); var form = asm.GetType("Sidearm.MainForm");
    var your = form.GetMethod("IsYourZoom", BindingFlags.Static | BindingFlags.NonPublic);
    var now = new DateTime(2026, 12, 22, 12, 0, 0, DateTimeKind.Utc);
    Func<double, double, bool, int, bool> Y = (z, expected, onScreen, settlesInMs) =>
      (bool)your.Invoke(null, new object[] { z, expected, onScreen, now, now.AddMilliseconds(settlesInMs) });
    Ok(!Y(1.0, 1.5, true, 900), "back from a long holster: the engine's 100% isn't yours");
    Ok(!Y(1.0, 1.5, false, 0), "a tab off screen: not yours");
    Ok(!Y(1.0, 1.5, false, 900), "a background tab loading: not yours");
    Ok(Y(1.25, 1.5, true, -1), "Ctrl + scroll on a loaded page: yours");
    Ok(Y(1.25, 1.5, true, 0), "right when it has settled: yours");
    Ok(Y(1.5, 1.5, false, 900), "no real change: nothing to put back");
    Ok((bool)your.Invoke(null, new object[] { 1.1, 1.0, true, now, DateTime.MinValue }), "a tab that hasn't loaded anything yet: yours");
    Console.WriteLine(fails == 0 ? "all zoom checks passed" : fails + " failed");
    Environment.Exit(fails == 0 ? 0 : 1);
  }
}
