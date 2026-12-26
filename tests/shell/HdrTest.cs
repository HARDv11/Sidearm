using System; using System.Drawing; using System.Globalization; using System.Linq; using System.Windows.Forms; using Sidearm;
// 1.0: softening on an HDR monitor: which mode Windows reports, the arithmetic, and the dark sheet over a window.
static class HdrTest {
  static int fails = 0;
  static void Ok(bool c, string what) { if (!c) { fails++; Console.WriteLine("FAIL " + what); } }
  static byte[] B(int size, int at, int v) { var b = new byte[size]; BitConverter.GetBytes(v).CopyTo(b, at); return b; }
  static double Lin(double v) { return v <= 0.04045 ? v / 12.92 : Math.Pow((v + 0.055) / 1.055, 2.4); }
  [STAThread] static void Main() {
    // 24H2: the mode itself; before it: bit 1 = on, bit 2 = wide color on an SDR monitor
    Ok(Hdr.IsHdr(B(36, 32, 2), null) && !Hdr.IsHdr(B(36, 32, 1), B(32, 20, 3)) && !Hdr.IsHdr(B(36, 32, 0), B(32, 20, 3)), "the newer answer wins");
    Ok(Hdr.IsHdr(null, B(32, 20, 3)) && !Hdr.IsHdr(null, B(32, 20, 1)) && !Hdr.IsHdr(null, B(32, 20, 7)) && !Hdr.IsHdr(null, null), "the older answer");
    var sdr = new Hdr.Screen(); var hdr = new Hdr.Screen { On = true, White = 400 }; var low = new Hdr.Screen { On = true, White = 120 }; var mute = new Hdr.Screen { On = true };
    Ok(Hdr.Dim(sdr, 200) == 0 && Hdr.PaperEnd(sdr, 200, 140) == 1 && Hdr.Table(1) == "", "SDR: nothing at all");
    Ok(Hdr.Dim(mute, 200) == 0 && Hdr.PaperEnd(mute, 200, 140) == 1, "Windows didn't say how bright: nothing");
    Ok(Math.Abs(Hdr.Dim(hdr, 200) - 0.5) < 1e-9, "400 to 200 nits is half the light");
    Ok(Hdr.Dim(low, 200) == 0 && Hdr.PaperEnd(low, 200, 140) == 1, "Windows' slider already low: nothing left to do");
    double end = Hdr.PaperEnd(hdr, 200, 140); Ok(Math.Abs(200 * Lin(end) - 140) < 0.5, "white ends at 140 nits, got " + 200 * Lin(end));
    end = Hdr.PaperEnd(low, 200, 60); Ok(Math.Abs(120 * Lin(end) - 60) < 0.5, "and is counted from what Windows shows");
    for (double e = 0.4; e < 1; e += 0.1) { double last = -1; for (int i = 0; i <= 200; i++) { double y = Hdr.Bend(i / 200.0, e); Ok(y > last && y <= i / 200.0 + 1e-9, "the curve only bends down and keeps the order"); last = y; } Ok(Math.Abs(last - e) < 1e-9 && Hdr.Bend(e / 2, e) == e / 2, "its ends"); }
    var t = Hdr.Table(0.8).Split(' ').Select(x => double.Parse(x, CultureInfo.InvariantCulture)).ToArray(); Ok(t.Length == 33 && t[0] == 0 && t[32] == 0.8, "the filter's table");
    Ok(Hdr.Bend(Color.White, 1).ToArgb() == Color.White.ToArgb() && Hdr.Bend(Color.White, 0.8).R == 204, "the engine's own background");
    // the sheet
    var w = new Form { FormBorderStyle = FormBorderStyle.None, StartPosition = FormStartPosition.Manual, Bounds = new Rectangle(50, 60, 300, 200) }; w.Show();
    var s = new HdrShade(w); s.Set(0); Ok(!s.Visible, "nothing to dim: no sheet");
    s.Set(0.5); Application.DoEvents(); Ok(s.Visible && s.Bounds == w.Bounds && Math.Abs(s.Opacity - 0.5) < 0.01, "it covers the window: " + s.Bounds + " " + s.Opacity);
    w.Bounds = new Rectangle(90, 20, 420, 260); Application.DoEvents(); Ok(s.Bounds == w.Bounds, "and follows it");
    w.Opacity = 0.5; s.Set(0.5); Ok(Math.Abs(s.Opacity - 0.25) < 0.01, "a see-through window is dimmed less");
    w.Hide(); Application.DoEvents(); Ok(!s.Visible, "a holster hides it"); w.Show(); Application.DoEvents(); Ok(s.Visible, "and it comes back");
    s.Set(0); Ok(!s.Visible, "HDR off: gone"); w.Dispose(); s.Dispose();
    // the settings
    var c = new Settings(); Ok(c.Set("hdrLevel", 9999) && c.hdrLevel == 480 && c.Set("hdrWhite", 5) && c.hdrWhite == 60, "the sliders keep their range");
    Console.WriteLine(fails == 0 ? "all HDR checks passed" : fails + " failed"); Environment.Exit(fails == 0 ? 0 : 1);
  }
}
