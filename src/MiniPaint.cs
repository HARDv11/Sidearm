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
        public bool Ghost, Hover;
        public int Hot = -1;                       // the zone under the pointer
        public string Hint = ""; public bool ShowHint;  // the ghost key, shown for a few seconds: it's the only way back
        public string Title = "", Artist = "", Album = "", Next = "";
        public bool Playing, CanPrev = true, CanNext = true, Music; // Music = YouTube Music: like, shuffle and repeat work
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
            if (m.Look == "hud") { w = 420; h = 270; }
            else if (m.Look == "vinyl") { w = 156; h = 224; }
            else if (m.Look == "tab") { w = 52; h = 262; }
            else if (m.Look == "subs") { w = 860; h = 104; }
            else if (m.Look == "pulse") return new Size(Math.Max(200, m.Wide), (int)Math.Round(34 * scale));
            else if (m.Ghost) { w = 374; h = 126; }
            else if (m.Look == "expanded") { w = 392; h = m.Lines.Count > 0 ? 326 : 236; }
            else if (m.Look == "island") { w = m.Hover ? 422 : 232; h = m.Hover ? 128 : 36; }
            else { w = 384; h = 90; }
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

        /// <summary>The glass: a dark pane washed with the cover's colors.</summary>
        static void Glass(Graphics g, MiniModel m, GraphicsPath p, RectangleF r, float s)
        {
            using (var b = new SolidBrush(Color.FromArgb(226, 18, 19, 24))) g.FillPath(b, p);
            using (var b = new LinearGradientBrush(new RectangleF(r.X - 1, r.Y - 1, r.Width + 2, r.Height + 2), A(120, m.C1), A(150, m.C2), 35f)) g.FillPath(b, p);
            using (var pen = new Pen(Color.FromArgb(44, W), Math.Max(1, s))) g.DrawPath(pen, p);
        }

        static void Cover(Graphics g, MiniModel m, RectangleF r, float rad)
        {
            using (var p = Round(r, rad))
            {
                if (m.Cover == null)
                {
                    using (var b = new LinearGradientBrush(new RectangleF(r.X - 1, r.Y - 1, r.Width + 2, r.Height + 2), m.C1, m.C2, 50f)) g.FillPath(b, p);
                    return;
                }
                // the middle square of the picture (a video's cover is 16:9), as a brush: a clip would leave jagged corners
                float side = Math.Min(m.Cover.Width, m.Cover.Height), k = r.Width / side;
                using (var b = new TextureBrush(m.Cover, WrapMode.Clamp))
                {
                    b.TranslateTransform(r.X - (m.Cover.Width - side) / 2 * k, r.Y - (m.Cover.Height - side) / 2 * k);
                    b.ScaleTransform(k, k);
                    g.FillPath(b, p);
                }
            }
        }

        static void Text(Graphics g, string t, Font f, Color c, RectangleF r, StringAlignment al = StringAlignment.Near, bool shadow = false)
        {
            if (string.IsNullOrEmpty(t)) return;
            using (var sf = new StringFormat(StringFormat.GenericTypographic) { Alignment = al, LineAlignment = StringAlignment.Center, Trimming = StringTrimming.EllipsisCharacter, FormatFlags = StringFormatFlags.NoWrap })
            {
                if (shadow)
                    using (var b = new SolidBrush(Color.FromArgb(c.A * 170 / 255, 0, 0, 0)))
                    {
                        float d = Math.Max(1, f.Size / 14);
                        foreach (var o in new[] { new PointF(d, d), new PointF(-d, d), new PointF(0, d * 2), new PointF(d, -d), new PointF(-d, -d) })
                            g.DrawString(t, f, b, new RectangleF(r.X + o.X, r.Y + o.Y, r.Width, r.Height), sf);
                    }
                using (var b = new SolidBrush(c)) g.DrawString(t, f, b, r, sf);
            }
        }
        static float Measure(Graphics g, string t, Font f)
        {
            using (var sf = new StringFormat(StringFormat.GenericTypographic) { FormatFlags = StringFormatFlags.NoWrap | StringFormatFlags.MeasureTrailingSpaces }) return g.MeasureString(t, f, 100000, sf).Width;
        }

        public static string Time(double s)
        {
            int n = (int)Math.Max(0, Math.Floor(s)); int h = n / 3600, mi = n / 60 % 60, x = n % 60;
            return h > 0 ? h + ":" + mi.ToString("00") + ":" + x.ToString("00") : mi + ":" + x.ToString("00");
        }

        /// <summary>One icon in a 24 × 24 box.</summary>
        static void Icon(Graphics g, string name, RectangleF box, Color c)
        {
            var st = g.Save();
            g.TranslateTransform(box.X, box.Y); g.ScaleTransform(box.Width / 24f, box.Height / 24f);
            using (var b = new SolidBrush(c))
            using (var pen = new Pen(c, 1.9f) { StartCap = LineCap.Round, EndCap = LineCap.Round, LineJoin = LineJoin.Round })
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
                }
            g.Restore(st);
        }
        static PointF P(float x, float y) { return new PointF(x, y); }

        static void Button(Graphics g, MiniModel m, List<MiniZone> z, string op, string icon, string tip, float cx, float cy, float d, float ic, bool solid, Color ink)
        {
            var r = new RectangleF(cx - d / 2, cy - d / 2, d, d);
            bool hot = m.Hot == z.Count;
            if (solid) using (var b = new SolidBrush(hot ? Color.FromArgb(0xE6, 0xE6, 0xE6) : W)) g.FillEllipse(b, r);
            else if (hot) using (var b = new SolidBrush(Color.FromArgb(46, W))) g.FillEllipse(b, r);
            float nudge = icon == "play" ? ic * 0.04f : 0;
            Icon(g, icon, new RectangleF(cx - ic / 2 + nudge, cy - ic / 2, ic, ic), solid ? Color.FromArgb(0x11, 0x14, 0x16) : ink);
            z.Add(new MiniZone { R = r, Op = op, Tip = tip });
        }

        static void Bar(Graphics g, MiniModel m, RectangleF r, Color fill, Color rest)
        {
            float rad = r.Height / 2;
            using (var p = Round(r, rad)) using (var b = new SolidBrush(rest)) g.FillPath(b, p);
            float w = (float)(r.Width * m.Frac);
            if (w > r.Height) using (var p = Round(new RectangleF(r.X, r.Y, w, r.Height), rad)) using (var b = new SolidBrush(fill)) g.FillPath(b, p);
        }

        // ───────────── the looks ─────────────

        public static List<MiniZone> Draw(Graphics g, MiniModel m, Size size, double scale)
        {
            var z = new List<MiniZone>(); float s = (float)scale;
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
            return z;
        }

        static void Compact(Graphics g, MiniModel m, List<MiniZone> z, Size size, float s)
        {
            var r = new RectangleF(s, s, size.Width - 2 * s, size.Height - 2 * s);
            using (var p = Round(r, 18 * s))
            {
                Glass(g, m, p, r, s);
                // progress runs along the bottom edge, inside the rounded corners
                var st = g.Save(); g.SetClip(p);
                using (var b = new SolidBrush(Color.FromArgb(46, W))) g.FillRectangle(b, r.X, r.Bottom - 3.5f * s, r.Width, 3.5f * s);
                using (var b = new SolidBrush(m.C1)) g.FillRectangle(b, r.X, r.Bottom - 3.5f * s, (float)(r.Width * m.Frac), 3.5f * s);
                g.Restore(st);
            }
            Cover(g, m, new RectangleF(13 * s, 13 * s, 60 * s, 60 * s), 10 * s);
            z.Add(new MiniZone { R = new RectangleF(13 * s, 13 * s, 60 * s, 60 * s), Op = "back", Tip = "Back to Sidearm" });
            float x = 85 * s, w = 158 * s; string line = m.Line(m.LineAt);
            using (var f = F('t', 15, FontStyle.Bold, s)) Text(g, m.Title, f, W, new RectangleF(x, (line.Length > 0 ? 14 : 22) * s, w, 20 * s));
            using (var f = F('t', 12.5f, FontStyle.Regular, s)) Text(g, m.Artist, f, Color.FromArgb(190, W), new RectangleF(x, (line.Length > 0 ? 34 : 43) * s, w, 17 * s));
            if (line.Length > 0) using (var f = F('t', 12.5f, FontStyle.Italic, s)) Text(g, line, f, Color.FromArgb(235, W), new RectangleF(x, 54 * s, w, 18 * s));
            float cy = 43 * s;
            Button(g, m, z, "prev", "prev", "Previous", 264 * s, cy, 34 * s, 18 * s, false, m.CanPrev ? W : Color.FromArgb(90, W));
            Button(g, m, z, "toggle", m.Playing ? "pause" : "play", "Play or pause", 308 * s, cy, 42 * s, 19 * s, true, W);
            Button(g, m, z, "next", "next", "Next", 352 * s, cy, 34 * s, 18 * s, false, m.CanNext ? W : Color.FromArgb(90, W));
            z.Add(new MiniZone { R = new RectangleF(0, size.Height - 10 * s, size.Width, 10 * s), Op = "seek", Tip = "" });
        }

        static void Expanded(Graphics g, MiniModel m, List<MiniZone> z, Size size, float s)
        {
            var r = new RectangleF(s, s, size.Width - 2 * s, size.Height - 2 * s);
            using (var p = Round(r, 20 * s))
            {
                Glass(g, m, p, r, s);
                var st = g.Save(); g.SetClip(p);
                using (var b = new SolidBrush(Color.FromArgb(46, 0, 0, 0))) g.FillRectangle(b, r.X, r.Y, r.Width, 30 * s);
                g.Restore(st);
            }
            // the reticle, Sidearm's mark
            using (var pen = new Pen(m.C1, 1.5f * s))
            {
                float cx = 20 * s, cy = 16 * s, q = 4.5f * s;
                g.DrawEllipse(pen, cx - q, cy - q, 2 * q, 2 * q);
                foreach (var d in new[] { P(0, -1), P(0, 1), P(-1, 0), P(1, 0) }) g.DrawLine(pen, cx + d.X * q * 0.6f, cy + d.Y * q * 0.6f, cx + d.X * q * 1.7f, cy + d.Y * q * 1.7f);
            }
            using (var f = F('l', 11, FontStyle.Bold, s)) Text(g, Lang.T("NOW PLAYING"), f, Color.FromArgb(210, W), new RectangleF(34 * s, s, 220 * s, 30 * s));
            Button(g, m, z, "back", "back", "Back to Sidearm", 312 * s, 16 * s, 26 * s, 14 * s, false, W);
            Button(g, m, z, "ghost", "ghost", "Ghost: only the words, clicks go to the game", 342 * s, 16 * s, 26 * s, 14 * s, false, W);
            Button(g, m, z, "close", "close", "Close", 372 * s, 16 * s, 26 * s, 13 * s, false, W);
            Cover(g, m, new RectangleF(17 * s, 45 * s, 84 * s, 84 * s), 12 * s);
            float tw = (m.Music ? 210 : 258) * s;
            using (var f = F('t', 18, FontStyle.Bold, s)) Text(g, m.Title, f, W, new RectangleF(115 * s, 62 * s, tw, 25 * s));
            using (var f = F('t', 13.5f, FontStyle.Regular, s)) Text(g, m.Artist + (m.Album.Length > 0 && m.Album != m.Title ? " \u00B7 " + m.Album : ""), f, Color.FromArgb(195, W), new RectangleF(115 * s, 88 * s, tw, 20 * s));
            if (m.Music) Button(g, m, z, "like", "like", "Like", 356 * s, 87 * s, 36 * s, 17 * s, false, m.Like ? m.C1 : Color.FromArgb(190, W));
            var bar = new RectangleF(17 * s, 144 * s, 358 * s, 4 * s);
            Bar(g, m, bar, m.C1, Color.FromArgb(52, W));
            using (var b = new SolidBrush(W)) g.FillEllipse(b, bar.X + (float)(bar.Width * m.Frac) - 6 * s, 140 * s, 12 * s, 12 * s);
            z.Add(new MiniZone { R = new RectangleF(bar.X, 136 * s, bar.Width, 20 * s), Op = "seek", Tip = "" });
            using (var f = F('m', 11, FontStyle.Regular, s))
            {
                Text(g, Time(m.Pos), f, Color.FromArgb(190, W), new RectangleF(17 * s, 155 * s, 80 * s, 15 * s));
                Text(g, Time(m.Dur), f, Color.FromArgb(190, W), new RectangleF(295 * s, 155 * s, 80 * s, 15 * s), StringAlignment.Far);
            }
            float y = 194 * s, mid = size.Width / 2f;
            if (m.Music) Button(g, m, z, "shuffle", "shuffle", "Shuffle", mid - 116 * s, y, 36 * s, 17 * s, false, Color.FromArgb(195, W));
            Button(g, m, z, "prev", "prev", "Previous", mid - 62 * s, y, 40 * s, 22 * s, false, m.CanPrev ? W : Color.FromArgb(90, W));
            Button(g, m, z, "toggle", m.Playing ? "pause" : "play", "Play or pause", mid, y, 52 * s, 23 * s, true, W);
            Button(g, m, z, "next", "next", "Next", mid + 62 * s, y, 40 * s, 22 * s, false, m.CanNext ? W : Color.FromArgb(90, W));
            if (m.Music)
            {
                Button(g, m, z, "repeat", "repeat", "Repeat", mid + 116 * s, y, 36 * s, 17 * s, false, m.Repeat != "NONE" ? m.C1 : Color.FromArgb(195, W));
                if (m.Repeat == "ONE") using (var f = F('l', 9, FontStyle.Bold, s)) Text(g, "1", f, m.C1, new RectangleF(mid + 124 * s, y - 16 * s, 10 * s, 11 * s));
            }
            if (m.Lines.Count == 0) return;
            using (var pen = new Pen(Color.FromArgb(32, W), Math.Max(1, s))) g.DrawLine(pen, r.X, 229 * s, r.Right, 229 * s);
            int at = m.LineAt;
            using (var f = F('t', 13.5f, FontStyle.Regular, s))
            {
                Text(g, m.Line(at - 1), f, Color.FromArgb(140, W), new RectangleF(18 * s, 238 * s, size.Width - 36 * s, 20 * s), StringAlignment.Center);
                Text(g, m.Line(at + 1), f, Color.FromArgb(140, W), new RectangleF(18 * s, 290 * s, size.Width - 36 * s, 20 * s), StringAlignment.Center);
            }
            using (var f = F('t', 17, FontStyle.Bold, s)) Text(g, m.Line(at), f, W, new RectangleF(14 * s, 261 * s, size.Width - 28 * s, 26 * s), StringAlignment.Center);
        }

        /// <summary>The ghost: the words and little else, everything lets clicks through.</summary>
        static void Ghosted(Graphics g, MiniModel m, Size size, float s)
        {
            var r = new RectangleF(s, s, size.Width - 2 * s, size.Height - 2 * s);
            using (var p = Round(r, 16 * s))
            {
                using (var b = new SolidBrush(Color.FromArgb(76, 10, 12, 13))) g.FillPath(b, p);
                using (var pen = new Pen(Color.FromArgb(60, W), Math.Max(1, s)) { DashStyle = DashStyle.Dash }) g.DrawPath(pen, p);
            }
            Cover(g, m, new RectangleF(18 * s, 14 * s, 20 * s, 20 * s), 5 * s);
            using (var f = F('t', 12, FontStyle.Regular, s)) Text(g, m.ShowHint ? Lang.T("Ghost: " + m.Hint + " brings the mini-player back") : m.Title + " \u00B7 " + m.Artist, f, Color.FromArgb(215, W), new RectangleF(46 * s, 14 * s, 250 * s, 20 * s), StringAlignment.Near, true);
            using (var f = F('m', 11, FontStyle.Regular, s)) Text(g, Time(m.Pos), f, Color.FromArgb(200, W), new RectangleF(296 * s, 14 * s, 60 * s, 20 * s), StringAlignment.Far, true);
            int at = m.LineAt; string a = m.Line(at), b2 = m.Line(at + 1);
            if (m.Lines.Count == 0) { a = m.Title; b2 = m.Artist; }
            using (var f = F('t', 19, FontStyle.Bold, s)) Text(g, a, f, Color.FromArgb(235, W), new RectangleF(18 * s, 42 * s, size.Width - 36 * s, 28 * s), StringAlignment.Near, true);
            using (var f = F('t', 14, FontStyle.Regular, s)) Text(g, b2, f, Color.FromArgb(185, W), new RectangleF(18 * s, 73 * s, size.Width - 36 * s, 20 * s), StringAlignment.Near, true);
            Bar(g, m, new RectangleF(18 * s, 106 * s, size.Width - 36 * s, 2 * s), A(225, m.C1), Color.FromArgb(56, W));
        }

        static void Bars(Graphics g, MiniModel m, float x, float cy, float h, float s, int n)
        {
            float[] shape = { 0.55f, 1f, 0.7f, 0.88f };
            for (int i = 0; i < n; i++)
            {
                float k = m.Playing ? 0.2f + 0.8f * shape[i] * (float)Math.Min(1, m.Level * 1.25 + 0.12 * ((i * 7 + (int)(m.Pos * 9)) % 4)) : 0.16f, bh = Math.Max(3 * s, h * Math.Min(1, k));
                using (var p = Round(new RectangleF(x + i * 6 * s, cy - bh / 2, 3 * s, bh), 1.5f * s)) using (var b = new SolidBrush(i == 2 ? m.C3 : m.C1)) g.FillPath(b, p);
            }
        }

        static void Island(Graphics g, MiniModel m, List<MiniZone> z, Size size, float s)
        {
            var r = new RectangleF(s, s, size.Width - 2 * s, size.Height - 2 * s);
            using (var p = Round(r, m.Hover ? 26 * s : r.Height / 2))
            {
                using (var b = new SolidBrush(Color.FromArgb(0xFF, 5, 5, 6))) g.FillPath(b, p);
                using (var pen = new Pen(Color.FromArgb(26, W), Math.Max(1, s))) g.DrawPath(pen, p);
            }
            if (!m.Hover)
            {
                Cover(g, m, new RectangleF(7 * s, 7 * s, 22 * s, 22 * s), 11 * s);
                using (var f = F('t', 12.5f, FontStyle.Regular, s)) Text(g, m.Title, f, W, new RectangleF(37 * s, 0, 160 * s, size.Height));
                Bars(g, m, size.Width - 27 * s, size.Height / 2f, 14 * s, s, 3);
                return;
            }
            Cover(g, m, new RectangleF(15 * s, 13 * s, 48 * s, 48 * s), 12 * s);
            z.Add(new MiniZone { R = new RectangleF(15 * s, 13 * s, 48 * s, 48 * s), Op = "back", Tip = "Back to Sidearm" });
            using (var f = F('t', 14.5f, FontStyle.Bold, s)) Text(g, m.Title, f, W, new RectangleF(75 * s, 17 * s, 290 * s, 20 * s));
            using (var f = F('t', 12.5f, FontStyle.Regular, s)) { string line = m.Line(m.LineAt); Text(g, line.Length > 0 ? line : m.Artist, f, Color.FromArgb(175, W), new RectangleF(75 * s, 38 * s, 290 * s, 18 * s)); }
            Bars(g, m, size.Width - 40 * s, 37 * s, 22 * s, s, 4);
            using (var f = F('m', 11, FontStyle.Regular, s))
            {
                Text(g, Time(m.Pos), f, Color.FromArgb(175, W), new RectangleF(15 * s, 66 * s, 44 * s, 16 * s));
                Text(g, Time(m.Dur), f, Color.FromArgb(175, W), new RectangleF(size.Width - 59 * s, 66 * s, 44 * s, 16 * s), StringAlignment.Far);
            }
            var bar = new RectangleF(62 * s, 72 * s, size.Width - 124 * s, 4 * s);
            Bar(g, m, bar, m.C1, Color.FromArgb(44, W));
            z.Add(new MiniZone { R = new RectangleF(bar.X, 64 * s, bar.Width, 18 * s), Op = "seek", Tip = "" });
            float mid = size.Width / 2f, y = 103 * s;
            Button(g, m, z, "prev", "prev", "Previous", mid - 50 * s, y, 34 * s, 17 * s, false, m.CanPrev ? W : Color.FromArgb(90, W));
            Button(g, m, z, "toggle", m.Playing ? "pause" : "play", "Play or pause", mid, y, 36 * s, 16 * s, true, W);
            Button(g, m, z, "next", "next", "Next", mid + 50 * s, y, 34 * s, 17 * s, false, m.CanNext ? W : Color.FromArgb(90, W));
        }

        /// <summary>An arc around the game's crosshair, for a few seconds when the song changes.</summary>
        static void Hud(Graphics g, MiniModel m, Size size, float s)
        {
            if (m.Fade <= 0.01) return;
            int a = (int)(255 * Math.Min(1, m.Fade));
            float cx = size.Width / 2f, cy = 112 * s, r = 78 * s;
            var box = new RectangleF(cx - r, cy - r, 2 * r, 2 * r);
            using (var pen = new Pen(Color.FromArgb(a * 44 / 255, W), 3 * s) { DashPattern = new[] { 0.7f, 1.4f } }) g.DrawEllipse(pen, box);
            float sweep = (float)(360 * Math.Max(0.004, m.Frac));
            using (var pen = new Pen(A(a / 4, m.C1), 9 * s) { StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawArc(pen, box, -90, sweep);
            using (var pen = new Pen(A(a, m.C1), 3.2f * s) { StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawArc(pen, box, -90, sweep);
            using (var f = F('l', 14, FontStyle.Bold, s)) Text(g, m.Title.ToUpper(), f, Color.FromArgb(a, W), new RectangleF(0, 204 * s, size.Width, 22 * s), StringAlignment.Center, true);
            using (var f = F('l', 12, FontStyle.Regular, s)) Text(g, m.Artist + " \u00B7 " + Time(m.Dur), f, A(a, m.C1), new RectangleF(0, 227 * s, size.Width, 20 * s), StringAlignment.Center, true);
        }

        /// <summary>A record sticking out of the screen's right edge; it turns while the music plays.</summary>
        static void Vinyl(Graphics g, MiniModel m, List<MiniZone> z, Size size, float s)
        {
            float cx = size.Width, cy = size.Height / 2f, r = 109 * s;
            using (var b = new SolidBrush(Color.FromArgb(250, 0x14, 0x14, 0x16))) g.FillEllipse(b, cx - r, cy - r, 2 * r, 2 * r);
            using (var pen = new Pen(Color.FromArgb(0x22, 0x22, 0x26), 1.2f * s)) for (float q = 46 * s; q < r - 3 * s; q += 4 * s) g.DrawEllipse(pen, cx - q, cy - q, 2 * q, 2 * q);
            foreach (float t in new[] { 20f, 200f })
                foreach (float w in new[] { 34f, 18f })
                    using (var b = new SolidBrush(Color.FromArgb(15, W))) g.FillPie(b, cx - r, cy - r, 2 * r, 2 * r, t - w / 2 + 160, w); // light on the grooves stays put
            var st = g.Save();
            g.TranslateTransform(cx, cy); g.RotateTransform(m.Spin);
            Cover(g, m, new RectangleF(-41 * s, -41 * s, 82 * s, 82 * s), 41 * s);
            g.Restore(st);
            using (var b = new SolidBrush(Color.FromArgb(0x0D, 0x0F, 0x10))) g.FillEllipse(b, cx - 4 * s, cy - 4 * s, 8 * s, 8 * s);
            using (var pen = new Pen(Color.FromArgb(28, W), s)) g.DrawEllipse(pen, cx - r + s, cy - r + s, 2 * r - 2 * s, 2 * r - 2 * s);
            // how far in: the arm's side of the rim
            using (var pen = new Pen(m.C1, 3 * s) { StartCap = LineCap.Round, EndCap = LineCap.Round }) if (m.Frac > 0.005) g.DrawArc(pen, cx - r + 2 * s, cy - r + 2 * s, 2 * r - 4 * s, 2 * r - 4 * s, 90, (float)(180 * m.Frac));
            foreach (var k in new[] { new { op = "prev", ic = "prev", tip = "Previous", y = -40 }, new { op = "toggle", ic = m.Playing ? "pause" : "play", tip = "Play or pause", y = 0 }, new { op = "next", ic = "next", tip = "Next", y = 40 } })
            {
                float bx = 24 * s, by = cy + k.y * s;
                using (var b = new SolidBrush(Color.FromArgb(165, 0, 0, 0))) g.FillEllipse(b, bx - 17 * s, by - 17 * s, 34 * s, 34 * s);
                using (var pen = new Pen(Color.FromArgb(40, W), s)) g.DrawEllipse(pen, bx - 17 * s, by - 17 * s, 34 * s, 34 * s);
                Button(g, m, z, k.op, k.ic, k.tip, bx, by, 34 * s, 15 * s, false, W);
            }
        }

        /// <summary>A bookmark on the screen's left edge, like Raven's.</summary>
        static void SideTab(Graphics g, MiniModel m, List<MiniZone> z, Size size, float s)
        {
            var r = new RectangleF(-16 * s, s, size.Width + 15 * s, size.Height - 2 * s);
            using (var p = Round(r, 14 * s)) Glass(g, m, p, r, s);
            Cover(g, m, new RectangleF(7 * s, 9 * s, 36 * s, 36 * s), 8 * s);
            z.Add(new MiniZone { R = new RectangleF(7 * s, 9 * s, 36 * s, 36 * s), Op = "back", Tip = "Back to Sidearm" });
            float top = 57 * s, h = 152 * s;
            using (var b = new SolidBrush(Color.FromArgb(52, W))) g.FillRectangle(b, 41 * s, top, 2.5f * s, h);
            using (var b = new SolidBrush(W)) g.FillRectangle(b, 41 * s, top, 2.5f * s, (float)(h * m.Frac));
            var st = g.Save();
            g.TranslateTransform(8 * s, top + h); g.RotateTransform(-90);
            using (var f = F('l', 12, FontStyle.Bold, s)) Text(g, m.Title.ToUpper(), f, W, new RectangleF(0, 0, h, 16 * s), StringAlignment.Center);
            using (var f = F('l', 10.5f, FontStyle.Regular, s)) Text(g, m.Artist, f, Color.FromArgb(190, W), new RectangleF(0, 15 * s, h, 15 * s), StringAlignment.Center);
            g.Restore(st);
            Button(g, m, z, "toggle", m.Playing ? "pause" : "play", "Play or pause", 24 * s, 235 * s, 34 * s, 15 * s, true, W);
        }

        /// <summary>Subtitles: only the words, the light moves along the line.</summary>
        static void Subs(Graphics g, MiniModel m, Size size, float s)
        {
            int at = m.LineAt; string now = m.Line(at), next = m.Line(at + 1);
            if (now.Length == 0) { if (next.Length == 0) return; now = "\u266A"; }
            float px = 23, max = size.Width - 40 * s;
            using (var probe = F('l', px, FontStyle.Bold, s)) { float w0 = Measure(g, now, probe); if (w0 > max) px = Math.Max(14, px * max / w0); }
            using (var f = F('l', px, FontStyle.Bold, s))
            {
                float w = Math.Min(max, Measure(g, now, f) + 4 * s), x = (size.Width - w) / 2f; var r = new RectangleF(x, 8 * s, w, 38 * s);
                using (var p = Round(new RectangleF(x - 14 * s, 4 * s, w + 28 * s, 46 * s), 7 * s)) using (var b = new SolidBrush(Color.FromArgb(135, 0, 0, 0))) g.FillPath(b, p);
                Text(g, now, f, Color.FromArgb(178, W), r, StringAlignment.Near, true);
                double s0 = at >= 0 ? m.Lines[at].Key : 0, e = at + 1 < m.Lines.Count ? m.Lines[at + 1].Key : s0 + 5;
                double k = at < 0 ? 0 : Math.Max(0, Math.Min(1, (m.Pos + m.Offset - s0) / Math.Max(0.3, (Math.Min(e, s0 + 9) - s0) * 0.92)));
                if (k > 0)
                {
                    // sung so far is white, the last bit carries the cover's color
                    var st = g.Save(); g.SetClip(new RectangleF(x - 2, 0, (float)(w * k) + 2, 54 * s)); Text(g, now, f, W, r); g.Restore(st);
                    if (k < 1) { st = g.Save(); float from = Math.Max(x - 2, x + (float)(w * k) - 46 * s); g.SetClip(new RectangleF(from, 0, x + (float)(w * k) - from, 54 * s)); Text(g, now, f, m.C1, r); g.Restore(st); }
                }
            }
            using (var f = F('t', 14, FontStyle.Italic, s)) Text(g, next, f, Color.FromArgb(205, W), new RectangleF(20 * s, 58 * s, size.Width - 40 * s, 24 * s), StringAlignment.Center, true);
        }

        /// <summary>The screen's bottom edge glows with the sound.</summary>
        static void Pulse(Graphics g, MiniModel m, Size size)
        {
            float lv = (float)Math.Max(0, Math.Min(1, m.Level)), h = size.Height;
            Func<int, float, ColorBlend> mix = (a, dim) => new ColorBlend { Positions = new[] { 0f, 0.2f, 0.5f, 0.8f, 1f }, Colors = new[] { A(0, m.C2), A((int)(a * dim), m.C2), A(a, m.C1), A((int)(a * dim), m.C3), A(0, m.C3) } };
            int rows = Math.Max(1, size.Height); var full = new Rectangle(0, 0, size.Width, size.Height);
            float glow = h * (0.35f + 0.65f * lv);
            using (var b = new LinearGradientBrush(new Rectangle(-1, 0, size.Width + 2, Math.Max(1, size.Height)), Color.Black, Color.Black, 0f))
            {
                var old = g.PixelOffsetMode; g.PixelOffsetMode = PixelOffsetMode.None; // rows sit exactly on the pixels
                for (int y = 0; y < rows; y += 2)
                {
                    float d = (rows - y) / glow; if (d > 1) continue;
                    int a = (int)((1 - d) * (1 - d) * (50 + 170 * lv));
                    if (a < 2) continue;
                    b.InterpolationColors = mix(a, 0.8f);
                    g.FillRectangle(b, full.X, y, full.Width, 2);
                }
                b.InterpolationColors = mix(90 + (int)(165 * lv), 0.9f);
                int t = Math.Max(2, size.Height / 9);
                g.FillRectangle(b, 0, size.Height - t, size.Width, t);
                g.PixelOffsetMode = old;
            }
        }
    }
}
