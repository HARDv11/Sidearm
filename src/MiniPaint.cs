using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Text;
using System.IO;
using System.Runtime.InteropServices;

namespace Sidearm
{
    /// <summary>1.0: everything the mini-player shows, and the pictures of it. No window here, so the tests can draw it.</summary>
    internal sealed class MiniModel
    {
        public string Look = "compact";
        public bool Ghost, Over;                   // Over = the pointer is on it
        public bool Pinned = true, Turning;        // Turning = the record is in the hand
        public float Open, PillX, PillY;           // the island: 0 closed to 1 open, and where its capsule sits in the window (at 100 %)
        public int Hot = -1; public string HotOp = ""; // the zone under the pointer
        public int Volume = -1; public bool ShowVol; // shown for a moment after the wheel
        public string Hint = ""; public bool ShowHint;  // the ghost key, shown for a few seconds: it's the only way back
        public string Title = "", Artist = "", Album = "", Next = "";
        public bool Playing, Waiting, CanPrev = true, CanNext = true, Music; // Music = YouTube Music: like, shuffle and repeat work
        public double Pos, Dur, Offset;
        public bool Like; public string Repeat = "NONE";
        public Image Cover;
        public Color C1 = Color.FromArgb(0xD9, 0xB3, 0x6A), C2 = Color.FromArgb(0x3A, 0x3F, 0x55), C3 = Color.FromArgb(0xE8, 0xD9, 0xA8);
        public List<KeyValuePair<double, string>> Lines = new List<KeyValuePair<double, string>>(); // seconds, words
        public double Level;                       // 0-1, how loud it is now
        public float Spin;                         // the record's angle
        public double Fade = 1;                    // the scope's arc fades out by itself
        public int Wide = 1920;                    // the screen's width, for the pulse along its edge

        public int LineAt { get { int at = -1; for (int i = 0; i < Lines.Count && Lines[i].Key <= Pos + Offset + 0.05; i++) at = i; return at; } }
        public string Line(int i) { return i >= 0 && i < Lines.Count ? (Lines[i].Value.Length > 0 ? Lines[i].Value : "\u266A") : ""; }
        public double Frac { get { return Dur > 0 ? Math.Max(0, Math.Min(1, Pos / Dur)) : 0; } }
        /// <summary>Looks that only show something: clicks always go to the game.</summary>
        public bool Passive { get { return Look == "hud" || Look == "subs" || Look == "pulse" || Ghost; } }
    }

    internal sealed class MiniZone { public RectangleF R; public string Op, Tip; }

    internal static class MiniPaint
    {
        public static readonly string[] Looks = { "compact", "expanded", "island", "hud", "vinyl", "tab", "subs", "pulse" };

        // ───────────── fonts: Sidearm's own, read into memory so the updater can still replace the files ─────────────

        static PrivateFontCollection fonts;
        static FontFamily text, label;
        static void LoadFonts()
        {
            if (fonts != null) return;
            fonts = new PrivateFontCollection();
            foreach (var f in new[] { "NV_Bitter-Regular.ttf", "NV_Bitter-Bold.ttf", "NV_Bitter-Italic.ttf", "NV_Jost-Regular.ttf", "NV_Jost-Bold.ttf" })
                try
                {
                    var b = File.ReadAllBytes(Path.Combine(Program.UiDir, "fonts", f));
                    var p = Marshal.AllocCoTaskMem(b.Length); // GDI+ keeps reading it: never freed
                    Marshal.Copy(b, 0, p, b.Length);
                    fonts.AddMemoryFont(p, b.Length);
                }
                catch (Exception) { }
            foreach (var f in fonts.Families) { if (f.Name.IndexOf("Jost", StringComparison.OrdinalIgnoreCase) >= 0) label = f; else if (f.Name.IndexOf("Bitter", StringComparison.OrdinalIgnoreCase) >= 0) text = f; }
            if (text == null || label == null) Log.Info("Mini-player: Sidearm's fonts didn't load, using Segoe UI");
        }
        /// <summary>px is at 100 % scale. kind: t = Bitter, l = Jost, m = numbers.</summary>
        static Font F(char kind, float px, FontStyle st, float s)
        {
            LoadFonts();
            var fam = kind == 't' ? text : kind == 'l' ? label : null;
            if (fam != null && !fam.IsStyleAvailable(st)) st = fam.IsStyleAvailable(FontStyle.Regular) ? FontStyle.Regular : FontStyle.Bold;
            return fam != null ? new Font(fam, px * s, st, GraphicsUnit.Pixel) : new Font(kind == 'm' ? "Consolas" : "Segoe UI", px * s, st, GraphicsUnit.Pixel);
        }

        // ───────────── sizes ─────────────

        public static Size Want(MiniModel m, double scale)
        {
            float w, h;
            if (m.Look == "hud") { w = 460; h = 306; }
            else if (m.Look == "vinyl") { w = 2 * DiscX; h = 344; }
            else if (m.Look == "tab") { w = 76; h = 386; }
            else if (m.Look == "subs") { w = Math.Min(1180, (float)(m.Wide / scale) - 40); h = 106; }
            else if (m.Look == "pulse") return new Size(Math.Max(200, m.Wide), (int)Math.Round(56 * scale));
            else if (m.Ghost) { w = 440; h = 132; }
            else if (m.Look == "expanded") { w = 414; h = m.Lines.Count > 0 ? 366 : 268; }
            else if (m.Look == "island") { w = 460; h = 172; }
            else { w = 436; h = 104; }
            return new Size((int)Math.Round(w * scale), (int)Math.Round(h * scale));
        }

        // ───────────── colors from the cover (the same rule as ui/ytm.js) ─────────────

        public static Color[] Palette(Bitmap cover)
        {
            var w = new double[12]; var hs = new double[12]; var ss = new double[12]; double all = 0;
            using (var b = new Bitmap(28, 28))
            {
                using (var g = Graphics.FromImage(b)) g.DrawImage(cover, 0, 0, 28, 28);
                for (int y = 0; y < 28; y++)
                    for (int x = 0; x < 28; x++)
                    {
                        var c = b.GetPixel(x, y);
                        double h = c.GetHue(), l = c.GetBrightness(), mx = Math.Max(c.R, Math.Max(c.G, c.B)) / 255.0, mn = Math.Min(c.R, Math.Min(c.G, c.B)) / 255.0;
                        double chroma = mx - mn; // = saturation × (1 - |2l - 1|)
                        if (chroma < 0.08) continue;
                        int i = (int)(h / 30) % 12;
                        w[i] += chroma; hs[i] += h * chroma; ss[i] += chroma / Math.Max(0.01, 1 - Math.Abs(2 * l - 1)) * chroma; all += chroma;
                    }
            }
            if (all < 12) return new[] { Color.FromArgb(0xD6, 0xD8, 0xD2), Color.FromArgb(0x3B, 0x40, 0x46), Color.FromArgb(0xF0, 0xEC, 0xE2) };
            var order = new int[12]; for (int i = 0; i < 12; i++) order[i] = i;
            Array.Sort(order, (a, b) => w[b].CompareTo(w[a]));
            Func<int, double, double, Color> of = (i, l, d) => Hsl(hs[i] / w[i] + d, Math.Max(0.45, Math.Min(0.85, ss[i] / w[i])), l);
            int p = order[0], q = order[1], r = order[2];
            return new[] { of(p, 0.64, 0), w[q] > w[p] * 0.12 ? of(q, 0.33, 0) : of(p, 0.3, -35), w[r] > w[p] * 0.1 ? of(r, 0.72, 0) : of(p, 0.74, 28) };
        }
        static Color Hsl(double h, double s, double l)
        {
            h = (h + 720) % 360;
            double a = s * Math.Min(l, 1 - l);
            Func<int, int> f = n => { double k = (n + h / 30) % 12; return (int)Math.Round(255 * (l - a * Math.Max(-1, Math.Min(Math.Min(k - 3, 9 - k), 1)))); };
            return Color.FromArgb(f(0), f(8), f(4));
        }

        // ───────────── small parts ─────────────

        static Color A(int a, Color c) { return Color.FromArgb(Math.Max(0, Math.Min(255, a)), c); }
        static readonly Color W = Color.White;

        static GraphicsPath Round(RectangleF r, float rad)
        {
            var p = new GraphicsPath(); float d = Math.Min(rad * 2, Math.Min(r.Width, r.Height));
            if (d <= 0) { p.AddRectangle(r); return p; }
            p.AddArc(r.X, r.Y, d, d, 180, 90); p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
            p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90); p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            p.CloseFigure(); return p;
        }

        /// <summary>One icon in a 24 × 24 box.</summary>
        static void Icon(Graphics g, string name, RectangleF box, Color c)
        {
            var st = g.Save();
            g.TranslateTransform(box.X, box.Y); g.ScaleTransform(box.Width / 24f, box.Height / 24f);
            using (var b = new SolidBrush(D(c.A, c)))
            using (var pen = new Pen(D(c.A, c), 1.9f) { StartCap = LineCap.Round, EndCap = LineCap.Round, LineJoin = LineJoin.Round })
                switch (name)
                {
                    case "play": g.FillPolygon(b, new[] { P(8, 5), P(8, 19), P(19, 12) }); break;
                    case "pause": g.FillRectangle(b, 7, 5, 3.5f, 14); g.FillRectangle(b, 13.5f, 5, 3.5f, 14); break;
                    case "prev": g.FillRectangle(b, 7, 5, 2, 14); g.FillPolygon(b, new[] { P(20, 5), P(20, 19), P(10, 12) }); break;
                    case "next": g.FillRectangle(b, 15, 5, 2, 14); g.FillPolygon(b, new[] { P(4, 5), P(4, 19), P(14, 12) }); break;
                    case "like":
                        using (var p = new GraphicsPath())
                        {
                            p.AddBezier(12, 20, 5, 15.6f, 2.8f, 12.5f, 2.8f, 9.4f); p.AddBezier(2.8f, 9.4f, 2.8f, 4.4f, 9.2f, 3.4f, 12, 8.2f);
                            p.AddBezier(12, 8.2f, 14.8f, 3.4f, 21.2f, 4.4f, 21.2f, 9.4f); p.AddBezier(21.2f, 9.4f, 21.2f, 12.5f, 19, 15.6f, 12, 20);
                            p.CloseFigure(); g.FillPath(b, p);
                        }
                        break;
                    case "shuffle":
                        g.DrawBezier(pen, 4, 7, 11, 7, 11, 17, 19, 17); g.DrawLines(pen, new[] { P(17, 14), P(20, 17), P(17, 20) });
                        g.DrawBezier(pen, 4, 17, 7.5f, 17, 8.6f, 15.8f, 9.8f, 14); g.DrawBezier(pen, 13.4f, 9.6f, 14.6f, 7.8f, 16, 7, 19, 7); g.DrawLines(pen, new[] { P(17, 4), P(20, 7), P(17, 10) });
                        break;
                    case "repeat":
                        g.DrawLines(pen, new[] { P(4, 11), P(4, 8), P(6, 6), P(19, 6) }); g.DrawLines(pen, new[] { P(16, 3), P(19, 6), P(16, 9) });
                        g.DrawLines(pen, new[] { P(20, 13), P(20, 16), P(18, 18), P(5, 18) }); g.DrawLines(pen, new[] { P(8, 15), P(5, 18), P(8, 21) });
                        break;
                    case "back": g.DrawLines(pen, new[] { P(20, 5), P(20, 12), P(17, 15), P(5, 15) }); g.DrawLines(pen, new[] { P(9, 11), P(5, 15), P(9, 19) }); break;
                    case "ghost":
                        using (var p = new GraphicsPath()) { p.AddArc(5, 4, 14, 14, 180, 180); p.AddLines(new[] { P(19, 20), P(16, 18), P(14, 20), P(12, 18), P(10, 20), P(8, 18), P(5, 20) }); p.CloseFigure(); g.DrawPath(pen, p); }
                        break;
                    case "close": g.DrawLine(pen, 6, 6, 18, 18); g.DrawLine(pen, 18, 6, 6, 18); break;
                    case "more": foreach (float x in new[] { 5f, 12f, 19f }) g.FillEllipse(b, x - 2.1f, 9.9f, 4.2f, 4.2f); break;
                    case "volume": g.FillPolygon(b, new[] { P(3, 9), P(7, 9), P(12, 4.5f), P(12, 19.5f), P(7, 15), P(3, 15) }); g.DrawArc(pen, 9.5f, 8, 8, 8, -55, 110); g.DrawArc(pen, 7, 4.5f, 15, 15, -52, 104); break;
                    case "pin": case "pinned": // a drawing pin: solid and upright when it holds, lying on its side when it doesn't
                        g.TranslateTransform(12, 12); g.RotateTransform(name == "pin" ? 45 : 0); g.TranslateTransform(-12, -12);
                        using (var p = new GraphicsPath()) { p.AddLines(new[] { P(8, 3.5f), P(16, 3.5f), P(15, 5.5f), P(15, 10), P(18, 14), P(6, 14), P(9, 10), P(9, 5.5f) }); p.CloseFigure(); if (name == "pinned") g.FillPath(b, p); g.DrawPath(pen, p); }
                        g.DrawLine(pen, 12, 14, 12, 21); break;
                }
            g.Restore(st);
        }
        static PointF P(float x, float y) { return new PointF(x, y); }

        static void Button(Graphics g, MiniModel m, List<MiniZone> z, string op, string icon, string tip, float cx, float cy, float d, float ic, bool solid, Color ink)
        {
            var r = new RectangleF(cx - d / 2, cy - d / 2, d, d);
            bool hot = m.Hot == z.Count;
            if (solid) using (var b = new SolidBrush(D(255, hot ? Color.FromArgb(0xE2, 0xE2, 0xE2) : W))) g.FillEllipse(b, r);
            else if (hot) using (var b = new SolidBrush(D(56, W))) g.FillEllipse(b, r);
            float nudge = icon == "play" ? ic * 0.04f : 0;
            Icon(g, icon, new RectangleF(cx - ic / 2 + nudge, cy - ic / 2, ic, ic), solid ? Color.FromArgb(0x11, 0x14, 0x16) : ink);
            z.Add(new MiniZone { R = r, Op = op, Tip = tip });
        }

        // ───────────── text: as outlines, not GDI+ strings. Those snap every letter to whole pixels, which gave "D ONMAI" ─────────────

        const float EM = 128;
        sealed class Ink { public GraphicsPath P; public float W; public long Used; }
        static readonly Dictionary<string, Ink> inks = new Dictionary<string, Ink>();
        static readonly Dictionary<string, string> fits = new Dictionary<string, string>();
        static Graphics ruler; static long inkClock;

        /// <summary>One string as a path at 128 px, its baseline at 0: scaled to any size it stays exact. The last 60 are kept.</summary>
        static Ink InkOf(string t, char kind, FontStyle st)
        {
            string key = kind + ((int)st).ToString() + t; Ink k;
            if (inks.TryGetValue(key, out k)) { k.Used = ++inkClock; return k; }
            if (inks.Count >= 60) { string old = null; long min = long.MaxValue; foreach (var i in inks) if (i.Value.Used < min) { min = i.Value.Used; old = i.Key; } inks[old].P.Dispose(); inks.Remove(old); }
            k = new Ink { P = new GraphicsPath(FillMode.Winding), Used = ++inkClock };
            using (var f = F(kind, EM, st, 1)) using (var sf = new StringFormat(StringFormat.GenericTypographic) { FormatFlags = StringFormatFlags.NoWrap | StringFormatFlags.MeasureTrailingSpaces })
            {
                if (ruler == null) { ruler = Graphics.FromImage(new Bitmap(1, 1)); ruler.TextRenderingHint = TextRenderingHint.AntiAlias; }
                k.W = ruler.MeasureString(t, f, 1000000, sf).Width;
                float up; using (var h = new GraphicsPath()) { h.AddString("H", f.FontFamily, (int)f.Style, EM, new PointF(0, 0), sf); up = h.GetBounds().Bottom; } // where the letters stand
                k.P.AddString(t, f.FontFamily, (int)f.Style, EM, new PointF(0, -up), sf);
            }
            return inks[key] = k;
        }
        static float Wide(string t, char kind, float px, FontStyle st) { return string.IsNullOrEmpty(t) ? 0 : InkOf(t, kind, st).W * px / EM; }

        /// <summary>The string, or as much of it as fits with an ellipsis.</summary>
        static string Fit(string t, char kind, float px, FontStyle st, float max)
        {
            if (Wide(t, kind, px, st) <= max + 0.5f) return t;
            string key = kind + ((int)st).ToString() + (int)(max / px * 20) + "|" + t, r;
            if (fits.TryGetValue(key, out r)) return r;
            int lo = 0, hi = t.Length;
            using (var f = F(kind, EM, st, 1)) using (var sf = new StringFormat(StringFormat.GenericTypographic) { FormatFlags = StringFormatFlags.NoWrap | StringFormatFlags.MeasureTrailingSpaces })
                while (lo < hi) { int mid = (lo + hi + 1) / 2; if (ruler.MeasureString(t.Substring(0, mid).TrimEnd() + "\u2026", f, 1000000, sf).Width * px / EM <= max) lo = mid; else hi = mid - 1; }
            if (lo > 0 && char.IsHighSurrogate(t[lo - 1])) lo--;
            if (fits.Count > 200) fits.Clear();
            return fits[key] = t.Substring(0, lo).TrimEnd() + "\u2026";
        }

        /// <summary>Text centered in the height of r. px is the real size; edge draws a dark outline that wide around it; ink overrides the color (in the text's own 128 px space).</summary>
        static void Text(Graphics g, string t, char kind, float px, FontStyle st, Color c, RectangleF r, StringAlignment al = StringAlignment.Near, float edge = 0, Func<float, Brush> ink = null)
        {
            if (string.IsNullOrEmpty(t) || r.Width < px) return;
            t = Fit(t, kind, px, st, r.Width);
            var k = InkOf(t, kind, st); float z = px / EM, w = k.W * z;
            float x = al == StringAlignment.Center ? r.X + (r.Width - w) / 2 : al == StringAlignment.Far ? r.Right - w : r.X, y = r.Y + r.Height / 2 + px * 0.35f;
            var keep = g.Save();
            g.TranslateTransform(x, y); g.ScaleTransform(z, z);
            if (edge > 0) using (var pen = new Pen(D(c.A * 200 / 255, Color.Black), edge * 2 / z) { LineJoin = LineJoin.Round }) g.DrawPath(pen, k.P);
            using (var b = ink != null ? ink(k.W) : new SolidBrush(D(c.A, c))) g.FillPath(b, k.P);
            g.Restore(keep);
        }

        // a part that fades in or out as a whole (the island opening)
        static float see = 1;
        static Color D(int a, Color c) { return Color.FromArgb(Math.Max(0, Math.Min(255, (int)(a * see))), c); }

        public static string Time(double s)
        {
            int n = (int)Math.Max(0, Math.Floor(s)); int h = n / 3600, mi = n / 60 % 60, x = n % 60;
            return h > 0 ? h + ":" + mi.ToString("00") + ":" + x.ToString("00") : mi + ":" + x.ToString("00");
        }

        // ───────────── the pane: the cover itself, blurred wide and darkened, the way Mica takes your wallpaper ─────────────

        static Image softOf; static Bitmap soft;
        static Bitmap Soft(Image cover)
        {
            if (cover == softOf && soft != null) return soft;
            var made = Blur(cover, new RectangleF(0, 0, cover.Width, cover.Height));
            if (soft != null) soft.Dispose();
            softOf = cover; return soft = made;
        }

        /// <summary>A piece of a picture blurred down to 40 × 40 pixels, livelier and dark enough for white words: stretched, it's frosted glass.</summary>
        internal static Bitmap Blur(Image from, RectangleF r)
        {
            // the piece has to lie on the picture: pushed back in, cut if it's bigger
            r.Width = Math.Min(r.Width, from.Width); r.Height = Math.Min(r.Height, from.Height);
            r.X = Math.Max(0, Math.Min(from.Width - r.Width, r.X)); r.Y = Math.Max(0, Math.Min(from.Height - r.Height, r.Y));
            const int n = 40; var a = new float[n, n, 3]; var b = new float[n, n, 3];
            using (var small = new Bitmap(n, n))
            {
                using (var g = Graphics.FromImage(small)) { g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.DrawImage(from, new Rectangle(-1, -1, n + 2, n + 2), r.X, r.Y, r.Width, r.Height, GraphicsUnit.Pixel); }
                for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) { var c = small.GetPixel(x, y); a[x, y, 0] = c.R; a[x, y, 1] = c.G; a[x, y, 2] = c.B; }
            }
            for (int pass = 0; pass < 4; pass++)
            {
                bool across = pass % 2 == 0;
                for (int y = 0; y < n; y++) for (int x = 0; x < n; x++) for (int k = 0; k < 3; k++)
                {
                    float sum = 0; for (int d = -5; d <= 5; d++) sum += across ? a[Math.Max(0, Math.Min(n - 1, x + d)), y, k] : a[x, Math.Max(0, Math.Min(n - 1, y + d)), k];
                    b[x, y, k] = sum / 11;
                }
                var t = a; a = b; b = t;
            }
            var made = new Bitmap(n, n);
            for (int y = 0; y < n; y++) for (int x = 0; x < n; x++)
            {
                // livelier, then dark enough for white words on any cover
                float re = a[x, y, 0], gr = a[x, y, 1], bl = a[x, y, 2], l = re * 0.3f + gr * 0.59f + bl * 0.11f, dim = 0.62f * Math.Min(1, 105 / Math.Max(1, l));
                Func<float, int> f = v => (int)Math.Max(0, Math.Min(255, (l + (v - l) * 1.45f) * dim));
                made.SetPixel(x, y, Color.FromArgb(f(re), f(gr), f(bl)));
            }
            return made;
        }

        static void Glass(Graphics g, MiniModel m, GraphicsPath p, RectangleF r, float s)
        {
            if (m.Cover != null)
                using (var b = new TextureBrush(Soft(m.Cover), WrapMode.TileFlipXY))
                {
                    float k = Math.Max(r.Width, r.Height) / 40f; // fills the pane, cut in the middle
                    b.TranslateTransform(r.X + r.Width / 2 - 20 * k, r.Y + r.Height / 2 - 20 * k); b.ScaleTransform(k, k);
                    var q = g.InterpolationMode; g.InterpolationMode = InterpolationMode.HighQualityBilinear;
                    g.FillPath(b, p); g.InterpolationMode = q;
                }
            else
            {
                using (var b = new SolidBrush(Color.FromArgb(18, 19, 24))) g.FillPath(b, p);
                using (var b = new LinearGradientBrush(new RectangleF(r.X - 1, r.Y - 1, r.Width + 2, r.Height + 2), A(120, m.C1), A(150, m.C2), 35f)) g.FillPath(b, p);
            }
            using (var b = new SolidBrush(Color.FromArgb(46, 14, 15, 20))) g.FillPath(b, p);
            using (var pen = new Pen(Color.FromArgb(46, W), Math.Max(1, s))) g.DrawPath(pen, p);
        }

        // the cover's middle square, made once at the size it's shown: shrinking it in every picture was slow and grainy
        sealed class Cut { public Image Of; public int Px; public Bitmap B; }
        static readonly List<Cut> cuts = new List<Cut>();
        static Bitmap CoverAt(Image cover, int px)
        {
            for (int i = 0; i < cuts.Count; i++) if (cuts[i].Of == cover && cuts[i].Px == px) { var c = cuts[i]; cuts.RemoveAt(i); cuts.Add(c); return c.B; }
            var b = new Bitmap(px, px, System.Drawing.Imaging.PixelFormat.Format32bppPArgb); float side = Math.Min(cover.Width, cover.Height);
            using (var g = Graphics.FromImage(b)) { g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality; g.DrawImage(cover, new RectangleF(-1, -1, px + 2, px + 2), new RectangleF((cover.Width - side) / 2, (cover.Height - side) / 2, side, side), GraphicsUnit.Pixel); }
            if (cuts.Count >= 6) { cuts[0].B.Dispose(); cuts.RemoveAt(0); }
            cuts.Add(new Cut { Of = cover, Px = px, B = b }); return b;
        }

        /// <summary>made: the size to cut the picture for, when r changes from picture to picture.</summary>
        static void Cover(Graphics g, MiniModel m, RectangleF r, float rad, float made = 0)
        {
            using (var p = Round(r, rad))
            {
                if (m.Cover == null)
                {
                    using (var b = new LinearGradientBrush(new RectangleF(r.X - 1, r.Y - 1, r.Width + 2, r.Height + 2), m.C1, m.C2, 50f)) g.FillPath(b, p);
                    return;
                }
                int px = (int)Math.Ceiling(made > 0 ? made : r.Width);
                using (var b = new TextureBrush(CoverAt(m.Cover, px), WrapMode.TileFlipXY)) // a brush: a clip would leave jagged corners
                {
                    b.TranslateTransform(r.X, r.Y); b.ScaleTransform(r.Width / px, r.Height / px);
                    g.FillPath(b, p);
                }
            }
        }

        static void Bar(Graphics g, MiniModel m, RectangleF r, Color fill, Color rest, bool knob = false)
        {
            float rad = r.Height / 2;
            using (var p = Round(r, rad)) using (var b = new SolidBrush(D(rest.A, rest))) g.FillPath(b, p);
            float w = (float)(r.Width * m.Frac);
            if (w > r.Height) using (var p = Round(new RectangleF(r.X, r.Y, w, r.Height), rad)) using (var b = new SolidBrush(D(fill.A, fill))) g.FillPath(b, p);
            float k = r.Height * 1.5f; if (knob) using (var b = new SolidBrush(D(255, W))) g.FillEllipse(b, r.X + w - k, r.Y + rad - k, 2 * k, 2 * k);
        }

        // ───────────── layers: whatever stays the same from picture to picture is drawn once and only copied ─────────────

        sealed class Kept { public string Key; public Bitmap B; public List<MiniZone> Z; }
        static readonly List<Kept> layers = new List<Kept>();
        static Kept LayerOf(string key, Rectangle r, List<MiniZone> z, Action<Graphics, List<MiniZone>> draw)
        {
            key += "|" + r.X + "," + r.Y + "," + r.Width + "," + r.Height + "," + z.Count;
            for (int i = 0; i < layers.Count; i++) if (layers[i].Key == key) { var hit = layers[i]; layers.RemoveAt(i); layers.Add(hit); return hit; }
            var k = new Kept { Key = key, B = new Bitmap(Math.Max(1, r.Width), Math.Max(1, r.Height), System.Drawing.Imaging.PixelFormat.Format32bppPArgb), Z = new List<MiniZone>(z) };
            float was = see; see = 1;
            using (var g = Graphics.FromImage(k.B))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias; g.PixelOffsetMode = PixelOffsetMode.HighQuality; g.InterpolationMode = InterpolationMode.HighQualityBilinear;
                g.TranslateTransform(-r.X, -r.Y);
                draw(g, k.Z);
            }
            see = was; k.Z.RemoveRange(0, z.Count);
            if (layers.Count >= 6) { layers[0].B.Dispose(); layers.RemoveAt(0); }
            layers.Add(k); return k;
        }
        static void Layer(Graphics g, List<MiniZone> z, string key, Rectangle r, float alpha, Action<Graphics, List<MiniZone>> draw, Point? at0 = null)
        {
            var k = LayerOf(key, r, z, draw);
            z.AddRange(k.Z);
            if (at0 != null) r.Location = at0.Value;
            var q = g.InterpolationMode; g.InterpolationMode = InterpolationMode.NearestNeighbor; // pixel for pixel
            if (alpha > 0.995f) g.DrawImage(k.B, r, 0, 0, r.Width, r.Height, GraphicsUnit.Pixel);
            else using (var at = new System.Drawing.Imaging.ImageAttributes()) { at.SetColorMatrix(new System.Drawing.Imaging.ColorMatrix { Matrix33 = alpha }); g.DrawImage(k.B, r, 0, 0, r.Width, r.Height, GraphicsUnit.Pixel, at); }
            g.InterpolationMode = q;
        }
        /// <summary>What the song's words, colors and buttons depend on.</summary>
        static string SongKey(MiniModel m) { return m.Title + "\n" + m.Artist + "\n" + (m.Cover != null ? System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(m.Cover) : 0) + m.C1.ToArgb() + m.C2.ToArgb() + m.CanPrev + m.CanNext + m.Playing + m.Hot + m.Pinned; }

        // ───────────── the looks ─────────────

        public static List<MiniZone> Draw(Graphics g, MiniModel m, Size size, double scale)
        {
            var z = new List<MiniZone>(); float s = (float)scale; see = 1;
            g.CompositingQuality = CompositingQuality.HighSpeed; g.InterpolationMode = InterpolationMode.HighQualityBilinear; // everything is cut to its size beforehand
            switch (m.Look)
            {
                case "hud": Hud(g, m, size, s); break;
                case "vinyl": Vinyl(g, m, z, size, s); break;
                case "tab": SideTab(g, m, z, size, s); break;
                case "subs": Subs(g, m, size, s); break;
                case "pulse": Pulse(g, m, size); break;
                default:
                    if (m.Ghost) Ghosted(g, m, size, s);
                    else if (m.Look == "expanded") Expanded(g, m, z, size, s);
                    else if (m.Look == "island") Island(g, m, z, size, s);
                    else Compact(g, m, z, size, s);
                    break;
            }
            see = 1;
            if (m.ShowVol && m.Volume >= 0 && !m.Passive) Loudness(g, m, size, s);
            return z;
        }

        /// <summary>The wheel's answer: how loud it is now, over the middle for a second.</summary>
        static void Loudness(Graphics g, MiniModel m, Size size, float s)
        {
            bool tall = size.Width < 120 * s; float w = tall ? 60 * s : 190 * s, h = 36 * s, x = (size.Width - w) / 2, y = m.Look == "vinyl" ? 137 * s - h / 2 : (size.Height - h) / 2;
            if (m.Look == "vinyl") x = 144 * s - w / 2;
            using (var p = Round(new RectangleF(x, y, w, h), h / 2)) { using (var b = new SolidBrush(Color.FromArgb(235, 16, 17, 22))) g.FillPath(b, p); using (var pen = new Pen(Color.FromArgb(50, W), s)) g.DrawPath(pen, p); }
            if (tall) { Text(g, m.Volume + "%", 'l', 15 * s, FontStyle.Bold, W, new RectangleF(x, y, w, h), StringAlignment.Center); return; }
            Icon(g, "volume", new RectangleF(x + 12 * s, y + 9 * s, 18 * s, 18 * s), W);
            var r = new RectangleF(x + 40 * s, y + h / 2 - 2 * s, 96 * s, 4 * s);
            using (var p = Round(r, 2 * s)) using (var b = new SolidBrush(Color.FromArgb(60, W))) g.FillPath(b, p);
            if (m.Volume > 2) using (var p = Round(new RectangleF(r.X, r.Y, r.Width * m.Volume / 100f, r.Height), 2 * s)) using (var b = new SolidBrush(W)) g.FillPath(b, p);
            Text(g, m.Volume.ToString(), 'l', 15 * s, FontStyle.Bold, W, new RectangleF(x + 142 * s, y, 34 * s, h), StringAlignment.Far);
        }

        static void PinButton(Graphics g, MiniModel m, List<MiniZone> z, float x, float y, float d, float s)
        {
            Button(g, m, z, "pin", m.Pinned ? "pinned" : "pin", m.Pinned ? "Stays over other windows. Click to let them cover it" : "Keep over other windows", x, y, d, d * 0.56f, false, m.Pinned ? W : Color.FromArgb(150, W));
        }
        static readonly Color Soft1 = Color.FromArgb(205, 255, 255, 255), Off = Color.FromArgb(95, 255, 255, 255);

        static void Compact(Graphics g, MiniModel m, List<MiniZone> z, Size size, float s)
        {
            var r = new RectangleF(s, s, size.Width - 2 * s, size.Height - 2 * s);
            float th = (m.Over ? 7 : 4) * s; // the line along the bottom edge grows under the pointer, so it's easy to grab
            using (var p = Round(r, 18 * s))
            {
                Glass(g, m, p, r, s);
                var st = g.Save(); g.SetClip(p);
                using (var b = new SolidBrush(Color.FromArgb(50, W))) g.FillRectangle(b, r.X, r.Bottom - th, r.Width, th);
                using (var b = new SolidBrush(m.C1)) g.FillRectangle(b, r.X, r.Bottom - th, (float)(r.Width * m.Frac), th);
                g.Restore(st);
            }
            var c = new RectangleF(11 * s, 10 * s, 84 * s, 84 * s);
            Cover(g, m, c, 11 * s);
            z.Add(new MiniZone { R = c, Op = "back", Tip = "Back to Sidearm" });
            float x = 109 * s, w = 176 * s; string line = m.Line(m.LineAt); bool words = line.Length > 0;
            Text(g, m.Title, 't', 17.5f * s, FontStyle.Bold, W, new RectangleF(x, (words ? 14 : 27) * s, (m.Over ? w : w + 6 * s), 23 * s));
            Text(g, m.Artist, 't', 14 * s, FontStyle.Regular, Soft1, new RectangleF(x, (words ? 38 : 53) * s, w, 19 * s));
            if (words) Text(g, line, 't', 14.5f * s, FontStyle.Italic, W, new RectangleF(x, 64 * s, w, 20 * s));
            float cy = 55 * s;
            Button(g, m, z, "prev", "prev", "Previous", 309 * s, cy, 40 * s, 21 * s, false, m.CanPrev ? W : Off);
            Button(g, m, z, "toggle", m.Playing ? "pause" : "play", "Play or pause", 357 * s, cy, 48 * s, 22 * s, true, W);
            Button(g, m, z, "next", "next", "Next", 405 * s, cy, 40 * s, 21 * s, false, m.CanNext ? W : Off);
            if (m.Over || !m.Pinned) PinButton(g, m, z, 395 * s, 16 * s, 24 * s, s);
            if (m.Over) Button(g, m, z, "menu", "more", "Looks and more", 419 * s, 16 * s, 24 * s, 15 * s, false, W);
            z.Add(new MiniZone { R = new RectangleF(0, size.Height - 13 * s, size.Width, 13 * s), Op = "seek", Tip = "" });
        }

        static void Expanded(Graphics g, MiniModel m, List<MiniZone> z, Size size, float s)
        {
            var r = new RectangleF(s, s, size.Width - 2 * s, size.Height - 2 * s);
            using (var p = Round(r, 20 * s)) Glass(g, m, p, r, s);
            // the reticle, Sidearm's mark
            using (var pen = new Pen(m.C1, 1.6f * s))
            {
                float cx = 24 * s, cy = 21 * s, q = 5 * s;
                g.DrawEllipse(pen, cx - q, cy - q, 2 * q, 2 * q);
                foreach (var d in new[] { P(0, -1), P(0, 1), P(-1, 0), P(1, 0) }) g.DrawLine(pen, cx + d.X * q * 0.6f, cy + d.Y * q * 0.6f, cx + d.X * q * 1.7f, cy + d.Y * q * 1.7f);
            }
            Text(g, Lang.T("NOW PLAYING"), 'l', 12.5f * s, FontStyle.Bold, Soft1, new RectangleF(41 * s, 11 * s, 190 * s, 20 * s));
            PinButton(g, m, z, 262 * s, 21 * s, 28 * s, s);
            Button(g, m, z, "back", "back", "Back to Sidearm", 293 * s, 21 * s, 28 * s, 16 * s, false, W);
            Button(g, m, z, "ghost", "ghost", "Ghost: only the words, clicks go to the game", 324 * s, 21 * s, 28 * s, 16 * s, false, W);
            Button(g, m, z, "menu", "more", "Looks and more", 355 * s, 21 * s, 28 * s, 16 * s, false, W);
            Button(g, m, z, "close", "close", "Close", 386 * s, 21 * s, 28 * s, 15 * s, false, W);
            Cover(g, m, new RectangleF(16 * s, 43 * s, 128 * s, 128 * s), 14 * s);
            float x = 160 * s, tw = 238 * s;
            Text(g, m.Title, 't', 21 * s, FontStyle.Bold, W, new RectangleF(x, 52 * s, tw, 28 * s));
            Text(g, m.Artist, 't', 15.5f * s, FontStyle.Regular, Soft1, new RectangleF(x, 82 * s, tw, 21 * s));
            if (m.Album != m.Title) Text(g, m.Album, 't', 13.5f * s, FontStyle.Italic, Color.FromArgb(170, W), new RectangleF(x, 104 * s, tw, 19 * s));
            if (m.Music)
            {
                Button(g, m, z, "like", "like", "Like", x + 13 * s, 150 * s, 36 * s, 20 * s, false, m.Like ? m.C1 : Soft1);
                Button(g, m, z, "shuffle", "shuffle", "Shuffle", x + 55 * s, 150 * s, 36 * s, 19 * s, false, Soft1);
                Button(g, m, z, "repeat", "repeat", "Repeat", x + 97 * s, 150 * s, 36 * s, 19 * s, false, m.Repeat != "NONE" ? m.C1 : Soft1);
                if (m.Repeat == "ONE") Text(g, "1", 'l', 11 * s, FontStyle.Bold, m.C1, new RectangleF(x + 105 * s, 134 * s, 12 * s, 12 * s));
            }
            var bar = new RectangleF(18 * s, 187 * s, size.Width - 36 * s, 5 * s);
            Bar(g, m, bar, m.C1, Color.FromArgb(60, W), true);
            z.Add(new MiniZone { R = new RectangleF(bar.X, 178 * s, bar.Width, 23 * s), Op = "seek", Tip = "" });
            Text(g, Time(m.Pos), 'l', 13.5f * s, FontStyle.Regular, Soft1, new RectangleF(18 * s, 200 * s, 80 * s, 17 * s));
            Text(g, Time(m.Dur), 'l', 13.5f * s, FontStyle.Regular, Soft1, new RectangleF(size.Width - 98 * s, 200 * s, 80 * s, 17 * s), StringAlignment.Far);
            float y = 228 * s, mid = size.Width / 2f;
            Button(g, m, z, "prev", "prev", "Previous", mid - 66 * s, y, 44 * s, 25 * s, false, m.CanPrev ? W : Off);
            Button(g, m, z, "toggle", m.Playing ? "pause" : "play", "Play or pause", mid, y, 56 * s, 26 * s, true, W);
            Button(g, m, z, "next", "next", "Next", mid + 66 * s, y, 44 * s, 25 * s, false, m.CanNext ? W : Off);
            if (m.Lines.Count == 0) return;
            using (var pen = new Pen(Color.FromArgb(36, W), Math.Max(1, s))) g.DrawLine(pen, r.X, 266 * s, r.Right, 266 * s);
            int at = m.LineAt; float lw = size.Width - 32 * s;
            Text(g, m.Line(at - 1), 't', 14.5f * s, FontStyle.Regular, Color.FromArgb(150, W), new RectangleF(16 * s, 276 * s, lw, 22 * s), StringAlignment.Center);
            string now = m.Line(at); float px = Math.Max(15.5f * s, Math.Min(20 * s, 20 * s * lw / Math.Max(1, Wide(now, 't', 20 * s, FontStyle.Bold)))); // a long line shrinks before it's cut
            Text(g, now, 't', px, FontStyle.Bold, W, new RectangleF(16 * s, 301 * s, lw, 30 * s), StringAlignment.Center);
            Text(g, m.Line(at + 1), 't', 14.5f * s, FontStyle.Regular, Color.FromArgb(170, W), new RectangleF(16 * s, 334 * s, lw, 22 * s), StringAlignment.Center);
        }

        /// <summary>The ghost: the words and little else, everything lets clicks through.</summary>
        static void Ghosted(Graphics g, MiniModel m, Size size, float s)
        {
            var r = new RectangleF(s, s, size.Width - 2 * s, size.Height - 2 * s);
            using (var p = Round(r, 16 * s))
            {
                using (var b = new SolidBrush(Color.FromArgb(96, 10, 12, 13))) g.FillPath(b, p);
                using (var pen = new Pen(Color.FromArgb(60, W), Math.Max(1, s)) { DashStyle = DashStyle.Dash }) g.DrawPath(pen, p);
            }
            float e = 1.2f * s, lw = size.Width - 36 * s;
            Cover(g, m, new RectangleF(16 * s, 12 * s, 28 * s, 28 * s), 6 * s);
            Text(g, m.ShowHint ? Lang.T("Ghost: " + m.Hint + " brings the mini-player back") : m.Title + " \u00B7 " + m.Artist, 't', 14 * s, FontStyle.Regular, Color.FromArgb(230, W), new RectangleF(54 * s, 15 * s, size.Width - 130 * s, 22 * s), StringAlignment.Near, e);
            Text(g, Time(m.Pos), 'l', 14 * s, FontStyle.Regular, Color.FromArgb(215, W), new RectangleF(size.Width - 78 * s, 15 * s, 60 * s, 22 * s), StringAlignment.Far, e);
            int at = m.LineAt; string a = m.Line(at), b2 = m.Line(at + 1);
            if (m.Lines.Count == 0) { a = m.Title; b2 = m.Artist; }
            Text(g, a, 't', 22 * s, FontStyle.Bold, W, new RectangleF(18 * s, 48 * s, lw, 30 * s), StringAlignment.Near, 1.6f * s);
            Text(g, b2, 't', 16 * s, FontStyle.Regular, Color.FromArgb(205, W), new RectangleF(18 * s, 82 * s, lw, 23 * s), StringAlignment.Near, e);
            Bar(g, m, new RectangleF(18 * s, 116 * s, lw, 2.5f * s), A(235, m.C1), Color.FromArgb(70, W));
        }

        static void Bars(Graphics g, MiniModel m, float x, float cy, float h, float s, int n)
        {
            float[] shape = { 0.55f, 1f, 0.7f, 0.88f };
            for (int i = 0; i < n; i++)
            {
                float k = m.Playing ? 0.2f + 0.8f * shape[i] * (float)Math.Min(1, m.Level * 1.25 + 0.12 * ((i * 7 + (int)(m.Pos * 9)) % 4)) : 0.16f, bh = Math.Max(3 * s, h * Math.Min(1, k));
                var c = i == 2 ? m.C3 : m.C1;
                using (var p = Round(new RectangleF(x + i * 6 * s, cy - bh / 2, 3.4f * s, bh), 1.7f * s)) using (var b = new SolidBrush(D(255, c))) g.FillPath(b, p);
            }
        }

        static float Mix(float a, float b, float k) { return a + (b - a) * k; }
        static RectangleF Mix(RectangleF a, RectangleF b, float k) { return new RectangleF(Mix(a.X, b.X, k), Mix(a.Y, b.Y, k), Mix(a.Width, b.Width, k), Mix(a.Height, b.Height, k)); }

        /// <summary>The island's closed capsule, at 100 %.</summary>
        public static readonly SizeF Pill = new SizeF(264, 42);

        /// <summary>The window always has the open island's size and everything around the capsule is empty (clicks fall through),
        /// so opening is only a picture growing: a window that changed its size under the pointer jumped.</summary>
        static void Island(Graphics g, MiniModel m, List<MiniZone> z, Size size, float s)
        {
            float k = Math.Max(0, Math.Min(1, m.Open)); k = 1 - (1 - k) * (1 - k) * (1 - k); // quick, then settling
            var shut = new RectangleF(m.PillX * s + s, m.PillY * s + s, Pill.Width * s - 2 * s, Pill.Height * s - 2 * s);
            if (k <= 0)
            {
                Layer(g, z, "pill" + SongKey(m), Rectangle.Ceiling(RectangleF.Inflate(shut, 2 * s, 2 * s)), 1, (d, dz) => { IslandBody(d, m, shut, 0, s); Text(d, m.Title, 't', 14.5f * s, FontStyle.Regular, W, new RectangleF(shut.X + 44 * s, shut.Y, Pill.Width * s - 86 * s, shut.Height)); });
                Bars(g, m, shut.Right - 32 * s, shut.Y + shut.Height / 2, 18 * s, s, 3);
                return;
            }
            var r = Mix(shut, new RectangleF(s, s, size.Width - 2 * s, size.Height - 2 * s), k);
            IslandBody(g, m, r, k, s);
            if (k >= 1) { IslandOpen(g, m, z, size, s); return; }
            // on the way: the two faces as ready pictures, one fading into the other
            var clip = g.Save(); g.SetClip(r);
            see = Math.Max(0, 1 - k * 2.2f);
            if (see > 0.02f)
            {
                var face = Rectangle.Ceiling(new RectangleF(r.X + 44 * s, r.Y + r.Height / 2 - 14 * s, Pill.Width * s - 86 * s, 28 * s));
                Layer(g, z, "name" + m.Title, new Rectangle(0, 0, face.Width, face.Height), see, (d, dz) => Text(d, m.Title, 't', 14.5f * s, FontStyle.Regular, W, new RectangleF(0, 0, face.Width, face.Height)), face.Location);
                Bars(g, m, r.Right - 32 * s, r.Y + r.Height / 2, 18 * s, s, 3);
            }
            float up = Math.Max(0, (k - 0.5f) * 2); see = 1;
            if (up > 0.02f) Layer(g, z, "open" + SongKey(m) + (int)m.Pos + m.LineAt + m.Over, new Rectangle(0, 0, size.Width, size.Height), up, (d, dz) => IslandOpen(d, m, dz, size, s));
            g.Restore(clip);
        }

        /// <summary>The black shape and the cover in it, at any moment of the opening.</summary>
        static void IslandBody(Graphics g, MiniModel m, RectangleF r, float k, float s)
        {
            using (var p = Round(r, Mix(r.Height / 2, 28 * s, k)))
            {
                using (var b = new SolidBrush(Color.FromArgb(5, 5, 6))) g.FillPath(b, p);
                if (m.Cover != null && k > 0.02f)
                {
                    // open, the cover's own light comes up behind it
                    float q = Math.Max(r.Width, r.Height) / 40f;
                    using (var b = new TextureBrush(Soft(m.Cover), WrapMode.TileFlipXY)) { b.TranslateTransform(r.X + r.Width / 2 - 20 * q, r.Y + r.Height / 2 - 20 * q); b.ScaleTransform(q, q); g.FillPath(b, p); }
                    using (var b = new SolidBrush(Color.FromArgb((int)(255 * (1 - k * 0.62f)), 5, 5, 6))) g.FillPath(b, p);
                }
                using (var pen = new Pen(Color.FromArgb(34, W), Math.Max(1, s))) g.DrawPath(pen, p);
            }
            Cover(g, m, Mix(new RectangleF(r.X + 5 * s, r.Y + 5 * s, 30 * s, 30 * s), new RectangleF(r.X + 15 * s, r.Y + 14 * s, 76 * s, 76 * s), k), Mix(15, 13, k) * s, 76 * s);
        }

        /// <summary>The open island's words and buttons.</summary>
        static void IslandOpen(Graphics g, MiniModel m, List<MiniZone> z, Size size, float s)
        {
            float x = 106 * s, w = size.Width - 176 * s;
            z.Add(new MiniZone { R = new RectangleF(16 * s, 15 * s, 76 * s, 76 * s), Op = "back", Tip = "Back to Sidearm" });
            Text(g, m.Title, 't', 18 * s, FontStyle.Bold, W, new RectangleF(x, 16 * s, w, 24 * s));
            Text(g, m.Artist, 't', 14.5f * s, FontStyle.Regular, Soft1, new RectangleF(x, 41 * s, w, 20 * s));
            Text(g, m.Line(m.LineAt), 't', 14.5f * s, FontStyle.Italic, W, new RectangleF(x, 68 * s, size.Width - 124 * s, 20 * s));
            PinButton(g, m, z, size.Width - 56 * s, 27 * s, 28 * s, s);
            Button(g, m, z, "menu", "more", "Looks and more", size.Width - 27 * s, 27 * s, 28 * s, 16 * s, false, W);
            Text(g, Time(m.Pos), 'l', 13 * s, FontStyle.Regular, Soft1, new RectangleF(18 * s, 99 * s, 50 * s, 18 * s));
            Text(g, Time(m.Dur), 'l', 13 * s, FontStyle.Regular, Soft1, new RectangleF(size.Width - 68 * s, 99 * s, 50 * s, 18 * s), StringAlignment.Far);
            var bar = new RectangleF(68 * s, 106 * s, size.Width - 136 * s, 5 * s);
            Bar(g, m, bar, m.C1, Color.FromArgb(56, W), m.Over);
            z.Add(new MiniZone { R = new RectangleF(bar.X, 97 * s, bar.Width, 22 * s), Op = "seek", Tip = "" });
            float mid = size.Width / 2f, y = 141 * s;
            Button(g, m, z, "prev", "prev", "Previous", mid - 58 * s, y, 40 * s, 21 * s, false, m.CanPrev ? W : Off);
            Button(g, m, z, "toggle", m.Playing ? "pause" : "play", "Play or pause", mid, y, 44 * s, 20 * s, true, W);
            Button(g, m, z, "next", "next", "Next", mid + 58 * s, y, 40 * s, 21 * s, false, m.CanNext ? W : Off);
        }

        /// <summary>Two brackets around the game's crosshair, like a sight: the song on the left, the volume on the right. Up for a
        /// few seconds when the song changes, with its name under them; the middle stays clear.</summary>
        static void Hud(Graphics g, MiniModel m, Size size, float s)
        {
            if (m.Fade <= 0.01) return;
            int a = (int)(255 * Math.Min(1, m.Fade));
            float cx = size.Width / 2f, cy = 128 * s, r = 104 * s, half = 38;
            var box = new RectangleF(cx - r, cy - r, 2 * r, 2 * r);
            Action<float, float, float, Color> arc = (from, sweep, w, c) => { using (var pen = new Pen(c, w * s) { StartCap = LineCap.Round, EndCap = LineCap.Round }) if (Math.Abs(sweep) > 0.3f) g.DrawArc(pen, box, from, sweep); };
            arc(180 + half, -2 * half, 7, Color.FromArgb(a * 110 / 255, 0, 0, 0)); arc(-half, 2 * half, 7, Color.FromArgb(a * 110 / 255, 0, 0, 0));
            arc(180 + half, -2 * half, 3.4f, Color.FromArgb(a * 80 / 255, W)); arc(-half, 2 * half, 3.4f, Color.FromArgb(a * 80 / 255, W));
            arc(180 - half, (float)(2 * half * m.Frac), 4, A(a, m.C1));             // both fill upward
            if (m.Volume >= 0) arc(half, -2 * half * m.Volume / 100f, 4, A(a * 235 / 255, W));
            float e = 1.4f * s, tx = cx - r - 66 * s;
            Text(g, Time(m.Pos), 'l', 14 * s, FontStyle.Bold, Color.FromArgb(a, W), new RectangleF(tx, cy - 10 * s, 56 * s, 20 * s), StringAlignment.Far, e);
            if (m.Volume >= 0) Text(g, m.Volume + "%", 'l', 14 * s, FontStyle.Bold, Color.FromArgb(a, W), new RectangleF(cx + r + 12 * s, cy - 10 * s, 56 * s, 20 * s), StringAlignment.Near, e);
            // the song's plate, under the brackets
            float px = 18 * s, tw = Math.Min(size.Width - 90 * s, Math.Max(Wide(m.Title, 't', px, FontStyle.Bold), Wide(m.Artist, 't', 14.5f * s, FontStyle.Regular)) + 2 * s), w0 = tw + 76 * s;
            var pl = new RectangleF(cx - w0 / 2, 244 * s, w0, 58 * s);
            using (var p = Round(pl, 14 * s)) using (var b = new SolidBrush(Color.FromArgb(a * 175 / 255, 12, 13, 17))) g.FillPath(b, p);
            if (m.Fade > 0.5) Cover(g, m, new RectangleF(pl.X + 7 * s, pl.Y + 7 * s, 44 * s, 44 * s), 9 * s);
            Text(g, m.Title, 't', px, FontStyle.Bold, Color.FromArgb(a, W), new RectangleF(pl.X + 62 * s, pl.Y + 7 * s, tw, 24 * s));
            Text(g, m.Artist, 't', 14.5f * s, FontStyle.Regular, A(a, m.C3), new RectangleF(pl.X + 62 * s, pl.Y + 31 * s, tw, 20 * s));
        }

        // the record's middle and size at 100 %, for the drawing and the hand
        public const float DiscX = 144, DiscY = 137, DiscR = 134, LabelR = 62;
        static Bitmap disc;

        /// <summary>A whole record with its plate under it, wherever you put it. It turns while the music plays, and turning it by hand winds the song.</summary>
        static void Vinyl(Graphics g, MiniModel m, List<MiniZone> z, Size size, float s)
        {
            float cx = DiscX * s, cy = DiscY * s, r = DiscR * s, lr = LabelR * s;
            int px = (int)Math.Ceiling(2 * r) + 2;
            if (disc == null || disc.Width != px)
            {
                // the grooves and the light on them don't turn: drawn once
                if (disc != null) disc.Dispose();
                disc = new Bitmap(px, px, System.Drawing.Imaging.PixelFormat.Format32bppPArgb);
                using (var d = Graphics.FromImage(disc))
                {
                    d.SmoothingMode = SmoothingMode.AntiAlias; d.PixelOffsetMode = PixelOffsetMode.HighQuality; float o = px / 2f;
                    using (var b = new SolidBrush(Color.FromArgb(252, 0x14, 0x14, 0x16))) d.FillEllipse(b, o - r, o - r, 2 * r, 2 * r);
                    using (var pen = new Pen(Color.FromArgb(0x25, 0x25, 0x2A), 1.2f * s)) for (float q = lr + 5 * s; q < r - 9 * s; q += 4 * s) d.DrawEllipse(pen, o - q, o - q, 2 * q, 2 * q);
                    foreach (float t in new[] { 215f, 35f }) foreach (float w in new[] { 38f, 24f, 10f }) using (var b = new SolidBrush(Color.FromArgb(11, W))) d.FillPie(b, o - r, o - r, 2 * r, 2 * r, t - w / 2, w);
                    using (var pen = new Pen(Color.FromArgb(34, W), s)) d.DrawEllipse(pen, o - r + s, o - r + s, 2 * r - 2 * s, 2 * r - 2 * s);
                }
            }
            var q0 = g.InterpolationMode; g.InterpolationMode = InterpolationMode.NearestNeighbor;
            g.DrawImage(disc, new Rectangle((int)Math.Round(cx - px / 2f), (int)Math.Round(cy - px / 2f), px, px), 0, 0, px, px, GraphicsUnit.Pixel);
            var st = g.Save();
            g.TranslateTransform(cx, cy); g.RotateTransform(m.Spin);
            // a mark on the vinyl, so a slow turn can be seen and the hand has something to follow
            using (var pen = new Pen(Color.FromArgb(m.Turning ? 150 : 60, W), 2.4f * s) { StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawLine(pen, 0, -r + 14 * s, 0, -r + 34 * s);
            // the label is one round picture, only turned: cutting the circle out again for every angle was the slow part
            int lp = (int)Math.Ceiling(2 * lr) + 4;
            var face = LayerOf("label" + SongKey(m), new Rectangle(0, 0, lp, lp), new List<MiniZone>(), (d, dz) => Cover(d, m, new RectangleF(lp / 2f - lr, lp / 2f - lr, 2 * lr, 2 * lr), lr)).B;
            g.InterpolationMode = InterpolationMode.Bilinear;
            g.DrawImage(face, new RectangleF(-lp / 2f, -lp / 2f, lp, lp), new RectangleF(0, 0, lp, lp), GraphicsUnit.Pixel);
            g.Restore(st); g.InterpolationMode = q0;
            bool center = m.Hot >= 0 && m.HotOp == "toggle";
            if (m.Turning || center || !m.Playing) using (var b = new SolidBrush(Color.FromArgb(150, 8, 9, 12))) g.FillEllipse(b, cx - lr, cy - lr, 2 * lr, 2 * lr);
            if (m.Turning)
            {
                Text(g, Time(m.Pos), 'l', 30 * s, FontStyle.Bold, W, new RectangleF(cx - lr, cy - 24 * s, 2 * lr, 34 * s), StringAlignment.Center);
                Text(g, Time(m.Dur), 'l', 15 * s, FontStyle.Regular, Soft1, new RectangleF(cx - lr, cy + 13 * s, 2 * lr, 20 * s), StringAlignment.Center);
            }
            else if (center || !m.Playing) Icon(g, m.Playing ? "pause" : "play", new RectangleF(cx - 22 * s, cy - 22 * s, 44 * s, 44 * s), W);
            else { using (var b = new SolidBrush(Color.FromArgb(0x0D, 0x0F, 0x10))) g.FillEllipse(b, cx - 5 * s, cy - 5 * s, 10 * s, 10 * s); using (var pen = new Pen(Color.FromArgb(90, W), s)) g.DrawEllipse(pen, cx - 5 * s, cy - 5 * s, 10 * s, 10 * s); }
            // how far in: along the rim, on the side that shows
            var rim = new RectangleF(cx - r + 4 * s, cy - r + 4 * s, 2 * r - 8 * s, 2 * r - 8 * s);
            using (var pen = new Pen(Color.FromArgb(46, W), 4 * s) { StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawArc(pen, rim, 95, 170);
            using (var pen = new Pen(m.C1, 4 * s) { StartCap = LineCap.Round, EndCap = LineCap.Round }) if (m.Frac > 0.005) g.DrawArc(pen, rim, 95, (float)(170 * m.Frac));
            // the plate: what's on, and the buttons
            float o0 = 24 * s; var pl = new RectangleF(o0, 280 * s, size.Width - 2 * o0, 62 * s);
            Layer(g, z, "plate" + SongKey(m), Rectangle.Ceiling(RectangleF.Inflate(pl, 2 * s, 2 * s)), 1, (d, dz) =>
            {
                using (var p = Round(pl, 15 * s)) Glass(d, m, p, pl, s);
                float y = pl.Y + pl.Height / 2;
                Text(d, m.Title, 't', 16.5f * s, FontStyle.Bold, W, new RectangleF(pl.X + 14 * s, pl.Y + 9 * s, 144 * s, 23 * s));
                Text(d, m.Artist, 't', 14 * s, FontStyle.Regular, Soft1, new RectangleF(pl.X + 14 * s, pl.Y + 33 * s, 144 * s, 19 * s));
                Button(d, m, dz, "prev", "prev", "Previous", pl.Right - 58 * s, y, 36 * s, 20 * s, false, m.CanPrev ? W : Off);
                Button(d, m, dz, "next", "next", "Next", pl.Right - 23 * s, y, 36 * s, 20 * s, false, m.CanNext ? W : Off);
            });
            z.Add(new MiniZone { R = new RectangleF(cx - lr * 0.75f, cy - lr * 0.75f, lr * 1.5f, lr * 1.5f), Op = "toggle", Tip = "" });
            z.Add(new MiniZone { R = new RectangleF(0, 0, size.Width, 2 * DiscY * s), Op = "turn", Tip = "Turn it to wind the song. The middle or the plate moves it" });
        }

        /// <summary>A bookmark on the screen's left edge, like Raven's.</summary>
        static void SideTab(Graphics g, MiniModel m, List<MiniZone> z, Size size, float s)
        {
            var r = new RectangleF(-18 * s, s, size.Width + 17 * s, size.Height - 2 * s);
            using (var p = Round(r, 17 * s)) Glass(g, m, p, r, s);
            var c = new RectangleF(7 * s, 9 * s, 60 * s, 60 * s);
            Cover(g, m, c, 11 * s);
            z.Add(new MiniZone { R = c, Op = "back", Tip = "Back to Sidearm" });
            float top = 82 * s, h = 196 * s;
            var bar = new RectangleF(64 * s, top, 4 * s, h);
            using (var p = Round(bar, 2 * s)) using (var b = new SolidBrush(Color.FromArgb(56, W))) g.FillPath(b, p);
            if (m.Frac > 0.02) using (var p = Round(new RectangleF(bar.X, top, bar.Width, (float)(h * m.Frac)), 2 * s)) using (var b = new SolidBrush(m.C1)) g.FillPath(b, p);
            z.Add(new MiniZone { R = new RectangleF(58 * s, top, 16 * s, h), Op = "seek", Tip = "" });
            var st = g.Save();
            g.TranslateTransform(9 * s, top + h); g.RotateTransform(-90);
            Text(g, m.Title, 't', 17.5f * s, FontStyle.Bold, W, new RectangleF(0, 0, h, 25 * s), StringAlignment.Center);
            Text(g, m.Artist, 't', 14.5f * s, FontStyle.Regular, Soft1, new RectangleF(0, 26 * s, h, 20 * s), StringAlignment.Center);
            g.Restore(st);
            Button(g, m, z, "toggle", m.Playing ? "pause" : "play", "Play or pause", 37 * s, 311 * s, 46 * s, 21 * s, true, W);
            Button(g, m, z, "next", "next", "Next", 37 * s, 357 * s, 38 * s, 20 * s, false, m.CanNext ? W : Off);
        }

        /// <summary>Subtitles: only the words, the light moves along the line.</summary>
        static void Subs(Graphics g, MiniModel m, Size size, float s)
        {
            int at = m.LineAt; string now = m.Line(at), next = m.Line(at + 1);
            if (now.Length == 0) { if (next.Length == 0) return; now = "\u266A"; }
            float px = 33 * s, max = size.Width - 60 * s, w0 = Wide(now, 'l', px, FontStyle.Bold);
            if (w0 > max) { px = Math.Max(19 * s, px * max / w0); w0 = Math.Min(max, Wide(now, 'l', px, FontStyle.Bold)); }
            double s0 = at >= 0 ? m.Lines[at].Key : 0, e = at + 1 < m.Lines.Count ? m.Lines[at + 1].Key : s0 + 5;
            float k = at < 0 ? 0 : (float)Math.Max(0, Math.Min(1, (m.Pos + m.Offset - s0) / Math.Max(0.3, (Math.Min(e, s0 + 9) - s0) * 0.92)));
            var plate = new RectangleF((size.Width - w0) / 2 - 20 * s, 6 * s, w0 + 40 * s, 56 * s);
            var line = new RectangleF((size.Width - w0) / 2 - s, 6 * s, w0 + 4 * s, 55 * s);
            // the plate, the dark outline and the next line stand still; only the light on the words moves
            Layer(g, new List<MiniZone>(), "subs" + now + "\n" + next, new Rectangle(0, 0, size.Width, size.Height), 1, (d, dz) =>
            {
                using (var p = Round(plate, 14 * s)) using (var b = new SolidBrush(Color.FromArgb(120, 8, 9, 12))) d.FillPath(b, p);
                Text(d, now, 'l', px, FontStyle.Bold, Color.FromArgb(188, 190, 198), line, StringAlignment.Center, 1.8f * s);
                Text(d, next, 't', 20 * s, FontStyle.Italic, Color.FromArgb(225, W), new RectangleF(20 * s, 70 * s, size.Width - 40 * s, 30 * s), StringAlignment.Center, 1.5f * s);
            });
            Text(g, now, 'l', px, FontStyle.Bold, W, line, StringAlignment.Center, 0, w =>
            {
                // sung so far is white, the edge of the light carries the cover's color, the rest waits in grey
                var rest = Color.FromArgb(188, 190, 198); float a = Math.Max(0.001f, k - 0.08f), b1 = Math.Min(0.998f, Math.Max(a + 0.0005f, k)), c1 = Math.Min(0.999f, b1 + 0.02f);
                return new LinearGradientBrush(new RectangleF(-2, -EM * 1.5f, w + 4, EM * 3), W, rest, 0f) { InterpolationColors = new ColorBlend { Positions = new[] { 0, a, b1, c1, 1 }, Colors = new[] { k <= 0 ? rest : W, k <= 0 ? rest : W, k <= 0 || k >= 1 ? (k >= 1 ? W : rest) : m.C1, k >= 1 ? W : rest, k >= 1 ? W : rest } } };
            });
        }

        static Bitmap glow; static int glowKey;
        /// <summary>The screen's bottom edge breathes with the sound: one soft picture, stretched and dimmed by the level.</summary>
        static void Pulse(Graphics g, MiniModel m, Size size)
        {
            float lv = (float)Math.Max(0, Math.Min(1, m.Level)); int key = m.C1.ToArgb() ^ m.C2.ToArgb() * 3 ^ m.C3.ToArgb() * 7;
            const int gw = 240, gh = 32;
            if (glow == null || key != glowKey)
            {
                if (glow != null) glow.Dispose();
                glow = new Bitmap(gw, gh, System.Drawing.Imaging.PixelFormat.Format32bppArgb); glowKey = key;
                Func<int, int, double, int> mix = (a, b, t) => (int)(a + (b - a) * t);
                for (int x = 0; x < gw; x++)
                {
                    double u = x / (gw - 1.0) * 2, t = u < 1 ? u : u - 1; var a = u < 1 ? m.C2 : m.C1; var b = u < 1 ? m.C1 : m.C3;
                    double side = Math.Pow(Math.Sin(Math.PI * (x + 0.5) / gw), 0.6);
                    for (int y = 0; y < gh; y++) { double d = (y + 1.0) / gh; glow.SetPixel(x, y, Color.FromArgb((int)(255 * side * Math.Pow(d, 1.6)), mix(a.R, b.R, t), mix(a.G, b.G, t), mix(a.B, b.B, t))); }
                }
            }
            float h = size.Height * (0.22f + 0.78f * lv), dim = 0.35f + 0.65f * lv;
            using (var at = new System.Drawing.Imaging.ImageAttributes())
            {
                at.SetColorMatrix(new System.Drawing.Imaging.ColorMatrix { Matrix33 = dim }); at.SetWrapMode(WrapMode.TileFlipXY);
                var q = g.InterpolationMode; g.InterpolationMode = InterpolationMode.Bilinear;
                g.DrawImage(glow, new Rectangle(0, size.Height - (int)h, size.Width, (int)Math.Ceiling(h)), 0, 0, gw, gh, GraphicsUnit.Pixel, at);
                g.InterpolationMode = q;
            }
        }
    }
}
