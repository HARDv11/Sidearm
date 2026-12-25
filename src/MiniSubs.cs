using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Linq;

namespace Sidearm
{
    internal sealed partial class MiniModel
    {
        public bool Aside;                         // subtitles beside another look: only the words, clicks go to the game
        public List<string> Trans;                 // a translation for each of Lines; null = none, "" = that line has none
        public float Shown = -9;                   // the column: which line stands in the middle, with a fraction while it flows
    }

    /// <summary>
    /// 1.0: the subtitles, Knight's pick of 25 December (mockups/subs.html): the song's words over the game, in five forms. Closed they're
    /// only words; a click brings a card with the buttons, the winding and the timing, or the queue. Beside another look, or as a ghost,
    /// the window is just the words and lets every click through. In em, 16 px at 100 %.
    /// </summary>
    internal static partial class MiniPaint
    {
        const float SubCardW = 23.5f, SubGap = 0.5f, SubQueue = 10.6f;
        /// <summary>The words that move all the time and can be pulled up and down.</summary>
        internal static bool Flowing(MiniModel m) { return m.Pill.Form == "col" || m.Pill.Form == "tit"; }
        static float SubW(MiniModel m) { return m.Pill.Form == "col" ? 20 : m.Pill.Form == "word" ? 23 : 25; }
        static float SubH(MiniModel m)
        {
            if (Flowing(m)) return (m.Pill.Form == "tit" ? 13.5f : m.Pill.Rows == 3 ? 7.6f : m.Pill.Rows == 7 ? 14.5f : 11) * (m.Pill.Tr ? 1.25f : 1);
            return 5;
        }
        static float SubCard(int ph) { return ph == 0 ? 0 : 5.5f + (ph == 2 ? SubQueue : 2.6f); }
        static float SubFull(MiniModel m, int ph) { return SubH(m) + (ph > 0 ? SubGap + SubCard(ph) : 0); }
        /// <summary>The words alone, for a window that can't be clicked.</summary>
        internal static Size SubsWindow(MiniModel m, double scale)
        {
            // 10.9: the shelf with two rows, so the window needn't change while the buttons are moved
            float e = Em(m, scale); if (m.Passive) return new Size((int)Math.Ceiling(SubW(m) * e), (int)Math.Ceiling(SubH(m) * e));
            return new Size((int)Math.Ceiling((Math.Max(SubW(m), SubCardW) + 2 * SlimPad) * e), (int)Math.Ceiling((SubFull(m, 1) + 10.9f + 2 * SlimPad) * e));
        }
        static RectangleF SubWords(MiniModel m, Size win, double scale)
        {
            float e = Em(m, scale); if (m.Passive) return new RectangleF(0, 0, win.Width, win.Height);
            return new RectangleF(m.PillX * (float)scale, m.PillY * (float)scale, SubW(m) * e, SubH(m) * e);
        }
        static RectangleF SubCardAt(MiniModel m, Size win, double scale)
        {
            float e = Em(m, scale), w = SubCardW * e, h = Mix(SubCard(m.PhWas), SubCard(m.Ph), Ease(m.PillK)) * e, pad = SlimPad * e; var on = SubWords(m, win, scale);
            return new RectangleF(Math.Max(pad, Math.Min(win.Width - w - pad, on.X + (on.Width - w) / 2)), m.PillUp ? on.Y - SubGap * e - h : on.Bottom + SubGap * e, w, h);
        }
        /// <summary>The words and the card under (or above) them.</summary>
        static RectangleF SubsRect(MiniModel m, Size win, double scale) { var w = SubWords(m, win, scale); var c = SubCardAt(m, win, scale); return c.Height > 1 ? RectangleF.Union(w, c) : w; }
        // the card is laid out from the words outward: the winding is always next to them
        static RectangleF SubPart(MiniModel m, RectangleF c, float e, float from, float h) { return new RectangleF(c.X, m.PillUp ? c.Bottom - (from + h) * e : c.Y + from * e, c.Width, h * e); }
        static RectangleF SubKeys(MiniModel m, Size win, double scale) { float e = Em(m, scale); var r = SubPart(m, SubCardAt(m, win, scale), e, 2.5f, 3); return new RectangleF(r.X + 0.5f * e, r.Y + 0.15f * e, r.Width - e, r.Height - 0.3f * e); }

        // ───────────── the lines, and where the song is in them ─────────────

        internal sealed class SubLine { public double A, E; public string T = "", Tr = ""; public bool Sung; public int At = -1; }
        static object subsOf, subsTr; static double subsDur; static List<SubLine> subs = new List<SubLine>();
        /// <summary>The song's lines with their ends; a pause is a line of its own, also the one before the first words.</summary>
        internal static List<SubLine> SubsOf(MiniModel m)
        {
            if (m.Lines.Count == 0) return new List<SubLine>();
            var tr = m.Pill.Tr ? m.Trans : null; if (subsOf == m.Lines && subsTr == tr && subsDur == m.Dur) return subs;
            var a = new List<SubLine>(); if (m.Lines[0].Key > 1.5) a.Add(new SubLine());
            for (int i = 0; i < m.Lines.Count; i++)
            {
                string t = m.Lines[i].Value.Trim(); bool sung = t.Any(char.IsLetterOrDigit);
                a.Add(new SubLine { A = m.Lines[i].Key, T = sung ? t : "", Sung = sung, At = i, Tr = sung && tr != null && i < tr.Count ? tr[i] ?? "" : "" });
            }
            for (int i = 0; i < a.Count; i++) a[i].E = i + 1 < a.Count ? Math.Max(a[i].A + 0.05, a[i + 1].A) : Math.Max(m.Dur, a[i].A + 6);
            subsOf = m.Lines; subsTr = tr; subsDur = m.Dur; return subs = a;
        }
        internal static int SubAt(List<SubLine> a, double t) { int i = 0; while (i + 1 < a.Count && a[i + 1].A <= t + 0.05) i++; return i; }
        static double Lasts(SubLine l) { return Math.Max(0.3, Math.Min(l.E - l.A, 1.2 + l.T.Length * 0.13)); }
        static float SungPart(SubLine l, double t) { return l.Sung ? (float)Math.Max(0, Math.Min(1, (t - l.A) / Lasts(l))) : 0; }

        /// <summary>The column's place: it creeps while a line is sung and glides to the next one just before it starts. Calm: a line at a time.</summary>
        internal static float ShownTo(MiniModel m)
        {
            var a = SubsOf(m); if (a.Count == 0) return 0;
            double t = Math.Max(0, m.Pos + m.Offset); int i = SubAt(a, t); if (!m.Run) return i;
            double len = a[i].E - a[i].A, k = Math.Max(0, Math.Min(1, (t - a[i].A) / len)), mv = Math.Min(0.9, len * 0.4), q = i + 1 < a.Count ? Math.Max(0, Math.Min(1, (t - (a[i].E - mv)) / mv)) : 0;
            return (float)(i + 0.16 * k + 0.84 * q * q * q * (q * (6 * q - 15) + 10));
        }

        // ───────────── how they lie ─────────────

        sealed class SubRow { public string T; public float W; public int From, N; }  // From: how many of the line's letters come before
        sealed class SubBox { public List<SubRow> Rows, Tr; public float Y, H; }
        static string laidKey = ""; static object laidOf; static List<SubBox> laid;

        /// <summary>Breaks a line at its spaces. Measured as strings: outlines are only made for what is drawn.</summary>
        static List<SubRow> Broken(string t, Font f, StringFormat sf, float px, float max)
        {
            Func<string, float> wide = x => ruler.MeasureString(x, f, 1000000, sf).Width * px / EM;
            var a = new List<SubRow>(); string row = ""; float w = 0, gap = wide(" "); int from = 0, all = 0;
            Action end = () => { if (row.Length == 0) return; a.Add(new SubRow { T = row, W = wide(row), From = from, N = row.Length }); };
            foreach (var one in t.Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries))
            {
                string word = one; float ww = wide(word); if (row.Length > 0 && w + gap + ww > max) { end(); from = all; row = ""; w = 0; }
                while (row.Length == 0 && ww > max && word.Length > 1) { int n = Math.Max(1, Math.Min(word.Length - 1, (int)(word.Length * max / ww))); row = word.Substring(0, n); end(); all += n; from = all; row = ""; word = word.Substring(n); ww = wide(word); }
                row += (row.Length > 0 ? " " : "") + word; w += (w > 0 ? gap : 0) + ww; all += word.Length + 1;
            }
            end(); return a;
        }
        static List<SubBox> Laid(MiniModel m, List<SubLine> a, float px, float max, char kind, float gap)
        {
            string key = px + "," + max + kind + gap; if (laidOf == a && laidKey == key) return laid;
            InkOf("H", kind, FontStyle.Bold); var made = new List<SubBox>(); float y = 0;
            using (var f = F(kind, EM, FontStyle.Bold, 1)) using (var fi = F(kind, EM, FontStyle.Italic, 1)) using (var sf = new StringFormat(StringFormat.GenericTypographic) { FormatFlags = StringFormatFlags.NoWrap | StringFormatFlags.MeasureTrailingSpaces })
                foreach (var l in a)
                {
                    var b = new SubBox { Rows = Broken(l.T, f, sf, px, max), Tr = Broken(l.Tr, fi, sf, px * 0.66f, max), Y = y };
                    b.H = Math.Max(1, b.Rows.Count) * px * 1.15f + b.Tr.Count * px * 0.8f; y += b.H + gap; made.Add(b);
                }
            laidOf = a; laidKey = key; return laid = made;
        }

        // ───────────── one row of words ─────────────

        sealed class Halo { public Bitmap B; public float Pad; public long Used; }
        static readonly Dictionary<string, Halo> halos = new Dictionary<string, Halo>();
        /// <summary>What makes the words readable over a game: a soft shadow, or a glow in the cover's color. Drawn once at half size and kept.</summary>
        static Halo HaloOf(string t, char kind, FontStyle st, float px, float s, bool neon, Color c)
        {
            string key = t + "\n" + kind + (int)st + "," + px + "," + s + (neon ? "n" + c.ToArgb() : ""); Halo h;
            if (halos.TryGetValue(key, out h)) { h.Used = ++inkClock; return h; }
            if (halos.Count >= 40) { var old = halos.OrderBy(q => q.Value.Used).First(); old.Value.B.Dispose(); halos.Remove(old.Key); }
            float pad = neon ? px * 0.9f + 2 : 7 * s; var ink = InkOf(t, kind, st); int w = Math.Max(1, (int)Math.Ceiling((ink.W * px / EM + 2 * pad) / 2)), hh = Math.Max(1, (int)Math.Ceiling((px * 1.4f + 2 * pad) / 2));
            var a = new float[w * hh]; var b = new Bitmap(w, hh, PixelFormat.Format32bppPArgb);
            using (var g = Graphics.FromImage(b)) { g.SmoothingMode = SmoothingMode.AntiAlias; g.PixelOffsetMode = PixelOffsetMode.HighQuality; g.ScaleTransform(0.5f, 0.5f); g.TranslateTransform(pad, pad + px * 1.05f); g.ScaleTransform(px / EM, px / EM); g.FillPath(Brushes.White, ink.P); }
            var bits = b.LockBits(new Rectangle(0, 0, w, hh), ImageLockMode.ReadWrite, PixelFormat.Format32bppPArgb); var raw = new byte[bits.Stride * hh]; System.Runtime.InteropServices.Marshal.Copy(bits.Scan0, raw, 0, raw.Length);
            for (int y = 0; y < hh; y++) for (int x = 0; x < w; x++) a[y * w + x] = raw[y * bits.Stride + x * 4 + 3] / 255f;
            var near = Smear(a, w, hh, Math.Max(1, (int)Math.Round((neon ? 1.2f : 0.9f) * s))); var far = Smear(a, w, hh, Math.Max(1, (int)Math.Round(neon ? px * 0.1f : 1.9f * s))); var wide = neon ? Smear(a, w, hh, Math.Max(2, (int)Math.Round(px * 0.24f))) : null;
            for (int y = 0; y < hh; y++) for (int x = 0; x < w; x++)
            {
                int i = y * w + x, o = y * bits.Stride + x * 4; float k = Math.Min(1, near[i] * 1.7f) * 0.82f, q = Math.Min(1, far[i] * (neon ? 1.7f : 1.9f)) * (neon ? 0.95f : 0.72f); if (neon) q = 1 - (1 - q) * (1 - Math.Min(1, wide[i] * 1.8f) * 0.75f);
                float all = 1 - (1 - k) * (1 - q), col = neon ? (1 - k) * q : 0; // black over the glow
                raw[o] = (byte)(c.B * col); raw[o + 1] = (byte)(c.G * col); raw[o + 2] = (byte)(c.R * col); raw[o + 3] = (byte)(255 * all);
            }
            System.Runtime.InteropServices.Marshal.Copy(raw, 0, bits.Scan0, raw.Length); b.UnlockBits(bits);
            return halos[key] = new Halo { B = b, Pad = pad, Used = ++inkClock };
        }
        /// <summary>Two passes of a box blur, each way.</summary>
        static float[] Smear(float[] a, int w, int h, int r)
        {
            for (int pass = 0; pass < 2; pass++)
                foreach (bool down in new[] { false, true })
                {
                    var b = new float[a.Length]; int n = down ? h : w, m = down ? w : h, step = down ? w : 1, line = down ? 1 : w; float k = 1f / (2 * r + 1);
                    for (int j = 0; j < m; j++)
                    {
                        float sum = 0; int at = j * line; for (int i = 0; i <= Math.Min(r, n - 1); i++) sum += a[at + i * step];
                        for (int i = 0; i < n; i++) { b[at + i * step] = sum * k; if (i + r + 1 < n) sum += a[at + (i + r + 1) * step]; if (i - r >= 0) sum -= a[at + (i - r) * step]; }
                    }
                    a = b;
                }
            return a;
        }
        static Color SubOn(MiniModel m) { return m.Pill.Ink == "cover" ? m.C3 : W; }
        static Color SubOff(MiniModel m) { return m.Pill.Ink == "cover" ? A(170, m.C3) : A(165, W); }
        static char SubFont(MiniModel m) { return m.Pill.Font == "jost" ? 'l' : 't'; }

        /// <summary>Words around a middle line; k = how much of them has been sung (0 the resting color, 1 the bright one).</summary>
        static void SubText(Graphics g, MiniModel m, string t, float px, FontStyle st, float x, float cy, float sx, float sy, float k, float s, float dim = 1)
        {
            if (t.Length == 0 || see * dim < 0.02f) return; char kind = SubFont(m); var ink = InkOf(t, kind, st); var keep = g.Save(); float was = see; see *= dim;
            g.TranslateTransform(x, cy); g.ScaleTransform(sx, sy);
            if (m.Pill.Tone == "sh" || m.Pill.Tone == "neon")
            {
                var h = HaloOf(t, kind, st, px, s, m.Pill.Tone == "neon", m.C1); var here = g.Save(); g.TranslateTransform(-h.Pad, px * 0.35f - px * 1.05f - h.Pad + s); g.ScaleTransform(2, 2);
                using (var at = new ImageAttributes()) { at.SetColorMatrix(new ColorMatrix { Matrix33 = see }); g.DrawImage(h.B, new Rectangle(0, 0, h.B.Width, h.B.Height), 0, 0, h.B.Width, h.B.Height, GraphicsUnit.Pixel, at); }
                g.Restore(here);
            }
            g.TranslateTransform(0, px * 0.35f); g.ScaleTransform(px / EM, px / EM); Color on = SubOn(m), off = SubOff(m);
            if (k <= 0 || k >= 1) using (var b = new SolidBrush(D(k <= 0 ? off.A : on.A, k <= 0 ? off : on))) g.FillPath(b, ink.P);
            else
            {
                float a = Math.Max(0.001f, Math.Min(0.997f, k)), z = Math.Min(0.999f, a + 0.04f); Color c0 = D(on.A, on), c1 = D(off.A, off);
                using (var b = new LinearGradientBrush(new RectangleF(-2, -EM * 1.5f, ink.W + 4, EM * 3), c0, c1, 0f) { InterpolationColors = new ColorBlend { Positions = new[] { 0, a, z, 1 }, Colors = new[] { c0, c0, c1, c1 } } }) g.FillPath(b, ink.P);
            }
            see = was; g.Restore(keep);
        }
        static float Aligned(MiniModel m, float x, float w, float mine) { string al = m.Pill.Form == "tit" ? "center" : m.Pill.Align; return al == "start" ? x : al == "end" ? x + w - mine : x + (w - mine) / 2; }

        /// <summary>A pause: three dots that light up in the last three seconds before the words, the song's name, or nothing.</summary>
        static void Pause(Graphics g, MiniModel m, SubLine l, double t, float x, float w, float cy, float px, float scale, float s)
        {
            if (m.Pill.Gap == "name")
            {
                float q = Shrunk(m, m.Title, px, FontStyle.Bold, w), mine = Wide(m.Title, SubFont(m), q, FontStyle.Bold); SubText(g, m, m.Title, q, FontStyle.Bold, Aligned(m, x, w, mine * scale), cy, scale, scale, 0, s); return;
            }
            if (m.Pill.Gap != "dots") return;
            float d = 0.42f * px * scale, step = 0.82f * px * scale, all = d + 2 * step, at = Aligned(m, x, w, all);
            for (int j = 0; j < 3; j++)
            {
                bool on = t >= l.A && l.E - t <= 3 - j; var c = on ? SubOn(m) : SubOff(m); float cx = at + j * step;
                using (var b = new SolidBrush(D(110, m.Pill.Tone == "neon" ? m.C1 : Color.Black))) g.FillEllipse(b, cx - 1.5f * s, cy - d / 2 - 0.8f * s, d + 3 * s, d + 3 * s);
                using (var b = new SolidBrush(D(c.A, c))) g.FillEllipse(b, cx, cy - d / 2, d, d);
            }
        }
        /// <summary>The size at which a line fits, never below 45 %.</summary>
        static float Shrunk(MiniModel m, string t, float px, FontStyle st, float max) { float w = Wide(t, SubFont(m), px, st); return w <= max ? px : px * Math.Max(0.45f, max / w); }

        static void SubPlate(Graphics g, MiniModel m, Size win, RectangleF r, float e)
        {
            if (m.Pill.Tone != "dark" && m.Pill.Tone != "mica") return;
            using (var p = Round(r, 0.8f * e)) if (m.Pill.Tone == "mica") Pane(g, m, win, p, r, 58); else using (var b = new SolidBrush(Color.FromArgb(196, 11, 11, 16))) g.FillPath(b, p);
        }

        // ───────────── the words ─────────────

        static void SubsWords(Graphics g, MiniModel m, Size win, RectangleF r, float e)
        {
            float s = e / 16; var a = SubsOf(m); double t = Math.Max(0, m.Pos + m.Offset);
            if (a.Count == 0)
            {
                // a song without timed lyrics: its name, for a moment where nothing can be clicked
                if (m.Passive && m.Clock > 6 || m.Title.Length == 0) return;
                float q = Shrunk(m, m.Title, 1.5f * e, FontStyle.Bold, r.Width - 2 * e), w1 = Wide(m.Title, SubFont(m), q, FontStyle.Bold), cy1 = r.Y + r.Height / 2; string why = Lang.T(m.Music ? "No timed lyrics for this song" : "Lyrics come from YouTube Music"); float w2 = Wide(why, SubFont(m), 0.95f * e, FontStyle.Italic), w3 = Math.Max(w1, w2) + 2 * e;
                SubPlate(g, m, win, new RectangleF(Aligned(m, r.X, r.Width, w3), cy1 - 2 * e, w3, 4 * e), e);
                SubText(g, m, m.Title, q, FontStyle.Bold, Aligned(m, r.X + e, r.Width - 2 * e, w1), cy1 - 0.7f * e, 1, 1, 1, s); SubText(g, m, why, 0.95f * e, FontStyle.Italic, Aligned(m, r.X + e, r.Width - 2 * e, w2), cy1 + 0.95f * e, 1, 1, 0, s); return;
            }
            int i = SubAt(a, t); var l = a[i]; float k = m.Pill.Fill ? SungPart(l, t) : l.Sung ? 1 : 0;
            if (Flowing(m)) { Column(g, m, win, r, e, a, i, k, t); return; }
            var box = RectangleF.Inflate(r, -0.8f * e, 0); float cy = r.Y + r.Height / 2;
            if (m.Pill.Form == "word") { OneWord(g, m, win, r, e, l, t); return; }
            bool kar = m.Pill.Form == "kar"; float into = m.Run ? (float)Math.Max(0, Math.Min(1, (t - l.A) / 0.22)) : 1; into = 1 - (1 - into) * (1 - into);
            string under = m.Pill.Tr && l.Tr.Length > 0 ? l.Tr : kar && !m.Pill.Tr && i + 1 < a.Count ? a[i + 1].T : ""; float px = (kar ? 1.65f : 1.4f) * e, pu = e;
            // one row while it fits or nearly does, then two smaller ones
            List<SubRow> rows = null; float w = l.Sung ? Wide(l.T, SubFont(m), px, FontStyle.Bold) : 0; if (w > box.Width * 1.35f) { px *= 0.74f; rows = Laid(m, a, px, box.Width, SubFont(m), 0)[i].Rows; if (rows.Count > 2) { px *= 2f / rows.Count; rows = Laid(m, a, px, box.Width, SubFont(m), 0)[i].Rows; } } else if (l.Sung) { px = Shrunk(m, l.T, px, FontStyle.Bold, box.Width); rows = new List<SubRow> { new SubRow { T = l.T, W = Wide(l.T, SubFont(m), px, FontStyle.Bold), N = l.T.Length } }; }
            int n = rows != null ? rows.Count : 1; float rh = px * 1.2f, uh = under.Length > 0 ? 1.45f * e : 0, all = n * rh + uh, y = cy - all / 2; pu = under.Length > 0 ? Shrunk(m, under, pu, FontStyle.Italic, box.Width) : pu;
            if (l.Sung || m.Pill.Gap != "no" || under.Length > 0)
            {
                float pw = Math.Max(rows != null ? rows.Max(q => q.W) : m.Pill.Gap == "name" ? Math.Min(box.Width, Wide(m.Title, SubFont(m), px, FontStyle.Bold)) : 3 * e, under.Length > 0 ? Wide(under, SubFont(m), pu, FontStyle.Italic) : 0) + 1.6f * e;
                SubPlate(g, m, win, new RectangleF(Aligned(m, r.X, r.Width, pw), y - 0.35f * e, pw, all + 0.7f * e), e);
            }
            float was = see; see = was * into; float drop = (1 - into) * 0.35f * px;
            if (!l.Sung) Pause(g, m, l, t, box.X, box.Width, y + rh / 2 + drop, px, 1, s);
            else { int letters = Math.Max(1, l.T.Length); for (int j = 0; j < n; j++) SubText(g, m, rows[j].T, px, FontStyle.Bold, Aligned(m, box.X, box.Width, rows[j].W), y + (j + 0.5f) * rh + drop, 1, 1, Math.Max(0, Math.Min(1, (k * letters - rows[j].From) / Math.Max(1, rows[j].N))), s); }
            see = was; if (under.Length > 0) SubText(g, m, under, pu, FontStyle.Italic, Aligned(m, box.X, box.Width, Wide(under, SubFont(m), pu, FontStyle.Italic)), y + n * rh + uh / 2, 1, 1, 0, s, 0.8f + 0.2f * into);
        }

        /// <summary>One big word at a time; each takes as long as it is long.</summary>
        static void OneWord(Graphics g, MiniModel m, Size win, RectangleF r, float e, SubLine l, double t)
        {
            float cy = r.Y + r.Height / 2, s = e / 16; if (!l.Sung) { if (m.Pill.Gap != "no") { float pw = m.Pill.Gap == "name" ? Math.Min(r.Width, Wide(m.Title, SubFont(m), 1.6f * e, FontStyle.Bold) + 1.6f * e) : 5 * e; SubPlate(g, m, win, new RectangleF(Aligned(m, r.X, r.Width, pw), cy - 1.6f * e, pw, 3.2f * e), e); } Pause(g, m, l, t, r.X + 0.8f * e, r.Width - 1.6f * e, cy, 1.6f * e, 1, s); return; }
            var w = l.T.Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries); double all = w.Sum(x => x.Length + 1), f = (t - l.A) / Lasts(l), at = 0, began = 0; int j = 0;
            while (j < w.Length - 1 && f >= (at + w[j].Length + 1) / all) { at += w[j].Length + 1; j++; }
            began = l.A + at / all * Lasts(l); string word = w[j].TrimEnd(',', '.', ';', ':'); if (word.Length == 0) word = w[j];
            float px = Shrunk(m, word, 3.5f * e, FontStyle.Bold, r.Width - 2 * e), mine = Wide(word, SubFont(m), px, FontStyle.Bold), k = m.Run ? (float)Math.Max(0, Math.Min(1, (t - began) / 0.2)) : 1, q = k - 1, big = 0.72f + 0.28f * (1 + 2.7f * q * q * q + 1.7f * q * q);
            float x0 = Aligned(m, r.X + e, r.Width - 2 * e, mine); SubPlate(g, m, win, new RectangleF(x0 - 0.8f * e, cy - 2.3f * e, mine + 1.6f * e, 4.6f * e), e);
            float was = see; see = was * (0.3f + 0.7f * k); SubText(g, m, word, px, FontStyle.Bold, x0 + mine * (1 - big) / 2, cy, big, big, 1, s); see = was;
        }

        /// <summary>The flowing column, and the credits: the same column lying back into the distance.</summary>
        static void Column(Graphics g, MiniModel m, Size win, RectangleF r, float e, List<SubLine> a, int now, float k, double t)
        {
            bool tit = m.Pill.Form == "tit"; float px = (tit ? 1.75f : 1.4f) * e, s = e / 16, gap = (tit ? 0.5f : 0.55f) * e; var box = RectangleF.Inflate(r, -0.8f * e, 0); var lay = Laid(m, a, px, box.Width, SubFont(m), gap);
            float shown = Math.Max(0, Math.Min(a.Count - 1, m.Shown < -5 ? ShownTo(m) : m.Shown)); int j0 = (int)shown, j1 = Math.Min(a.Count - 1, j0 + 1); Func<int, float> mid = j => lay[j].Y + lay[j].H / 2;
            float at = mid(j0) + (mid(j1) - mid(j0)) * (shown - j0), was = see; SubPlate(g, m, win, r, e); var keep = g.Save(); g.SetClip(r, CombineMode.Intersect);
            for (int j = Math.Max(0, j0 - 9); j < a.Count && j < j0 + 10; j++)
            {
                float d = j - shown, ad = Math.Abs(d), big = tit ? 1 : 1 - 0.2f * Math.Min(1, ad) - 0.05f * Math.Min(3, Math.Max(0, ad - 1)), op = tit ? 1 : Math.Max(0.15f, 1 - 0.2f * Math.Min(1, ad) - 0.16f * Math.Max(0, ad - 1));
                float top = (tit ? 0.8f * r.Height : r.Height / 2) + mid(j) - at - lay[j].H / 2 * big; if (top > r.Height || !tit && top + lay[j].H < 0) continue;
                float y = top; bool sung = a[j].Sung; int letters = Math.Max(1, a[j].T.Length), rows = lay[j].Rows.Count, all = sung ? rows + lay[j].Tr.Count : 1;
                for (int q = 0; q < all; q++)
                {
                    bool tr = sung && q >= rows; float h = (tr ? 0.8f : 1.15f) * px * big, c = y + h / 2, sx = big, sy = big, cx = 1, half = h / 2; y += h; float cy = c;
                    if (tit)
                    {
                        // the plane leans back by 38° around its lower edge, seen from 18 em away
                        double far = r.Height - c, z = 18 * e / (18 * e + far * 0.616); if (z <= 0.05 || far > 60 * e) continue;
                        cy = (float)(r.Height / 2 + (r.Height - far * 0.788 - r.Height / 2) * z); sx = (float)z; sy = (float)(z * z * 0.788); cx = (float)z; half *= sy;
                    }
                    float veil = tit ? (cy / r.Height - 0.06f) / 0.49f : Math.Min(cy - half * 0.7f, r.Height - cy - half * 0.7f) / (0.22f * r.Height); see = was * op * Math.Max(0, Math.Min(1, veil)); if (see < 0.02f) continue;
                    float bx = tit ? r.X + r.Width / 2 - box.Width / 2 * cx : box.X, bw = tit ? box.Width * cx : box.Width;
                    if (!sung) { Pause(g, m, a[j], t, bx, bw, r.Y + cy, px, sx, s); continue; }
                    var row = tr ? lay[j].Tr[q - rows] : lay[j].Rows[q]; float done = j == now ? Math.Max(0, Math.Min(1, (k * letters - row.From) / Math.Max(1, row.N))) : tit && j < now ? 1 : 0;
                    SubText(g, m, row.T, tr ? px * 0.66f : px, tr ? FontStyle.Italic : FontStyle.Bold, Aligned(m, bx, bw, row.W * sx), r.Y + cy, sx, sy, tr ? j == now ? 1 : 0 : done, s, tr ? 0.9f : 1);
                }
            }
            see = was; g.Restore(keep);
        }

        // ───────────── the look ─────────────

        static void SubsLook(Graphics g, MiniModel m, List<MiniZone> z, Size win, float s)
        {
            float e = Em(m, s); var r = SubWords(m, win, s); bool live = !m.Passive, still = m.PillK >= 1; float open = Mix(m.PhWas > 0 ? 1 : 0, m.Ph > 0 ? 1 : 0, Ease(m.PillK));
            if (live) using (var b = new SolidBrush(Color.FromArgb(1, 0, 0, 0))) g.FillRectangle(b, r); // the gaps between the words take the click too
            if (open > 0.02f || live && m.Over) using (var p = Round(RectangleF.Inflate(r, -e / 16, -e / 16), 0.8f * e)) using (var pen = new Pen(Color.FromArgb((int)(open > 0.02f ? 105 * open : 45), W), Math.Max(1, 0.09f * e)) { DashStyle = DashStyle.Dash }) g.DrawPath(pen, p);
            SubsWords(g, m, win, r, e);
            if (!live)
            {
                if (!m.ShowHint) return;
                string say = Lang.T("Ghost: " + m.Hint + " brings the mini-player back"); float hw = Math.Min(r.Width, Wide(say, 't', 0.875f * e, FontStyle.Regular) + 1.4f * e); var h = new RectangleF(r.X + (r.Width - hw) / 2, r.Y, hw, 1.8f * e);
                using (var p = Round(h, 0.6f * e)) using (var b = new SolidBrush(Color.FromArgb(215, 14, 14, 20))) g.FillPath(b, p); Text(g, say, 't', 0.875f * e, FontStyle.Regular, W, RectangleF.Inflate(h, -0.5f * e, 0), StringAlignment.Center); return;
            }
            if (open > 0.02f)
            {
                var c = SubCardAt(m, win, s);
                using (var p = Round(c, 1.2f * e))
                {
                    Pane(g, m, win, p, c, 84); var keep = g.Save(); if (!still) g.SetClip(c, CombineMode.Intersect); see = Math.Min(1, open * 1.2f); SubsCard(g, m, z, win, s, c, e); see = 1; g.Restore(keep);
                    using (var pen = new Pen(Color.FromArgb((int)(38 * open), W), Math.Max(1, e / 16))) g.DrawPath(pen, p);
                }
                if (m.Edit && m.Ph == 1 && still) { float h = (ShelfH(m) - 0.4f) * e; Shelf(g, m, z, new RectangleF(c.X, m.PillUp ? c.Y - 0.4f * e - h : c.Bottom + 0.4f * e, c.Width, h), e); }
                if (!still) z.Clear();
                z.Add(new MiniZone { R = c, Op = "pill", Tip = "" });
            }
            if (m.Over || m.Ph > 0)
            {
                // its corner, on the side the words can grow to
                var q = new RectangleF(r.Right - 1.6f * e, m.PillUp ? r.Y : r.Bottom - 1.6f * e, 1.6f * e, 1.6f * e); float d = 0.4f * e, x = r.Right - d, y = m.PillUp ? r.Y + d : r.Bottom - d, l = (m.PillUp ? 1 : -1) * 0.75f * e;
                foreach (bool dark in new[] { true, false }) using (var pen = new Pen(dark ? Color.FromArgb(150, 0, 0, 0) : Color.FromArgb(m.HotOp == "size" ? 255 : 200, W), (dark ? 0.34f : 0.18f) * e) { StartCap = LineCap.Round, EndCap = LineCap.Round, LineJoin = LineJoin.Round }) g.DrawLines(pen, new[] { P(x - 0.75f * e, y), P(x, y), P(x, y + l) });
                z.Add(new MiniZone { R = q, Op = "size", Tip = "Pull to resize" });
            }
            z.Add(new MiniZone { R = r, Op = "words", Tip = "" });
            if (m.Drag.Length > 0) InHand(g, m, e);
            if (m.Bub.Length > 0) Note(g, m, win, e);
        }

        static void SubsCard(Graphics g, MiniModel m, List<MiniZone> z, Size win, float s, RectangleF c, float e)
        {
            var r = SubPart(m, c, e, 0, 2.5f); float side = m.Dur >= 3600 ? 4.2f * e : 3.4f * e; var bar = new RectangleF(r.X + side, r.Y + r.Height / 2 - 0.15f * e, r.Width - 2 * side, 0.3f * e);
            Text(g, Time(m.Pos), 'l', 0.82f * e, FontStyle.Regular, Soft1, new RectangleF(r.X + 0.7f * e, r.Y, side, r.Height)); Text(g, "-" + Time(m.Dur - m.Pos), 'l', 0.82f * e, FontStyle.Regular, Soft1, new RectangleF(bar.Right, r.Y, side - 0.7f * e, r.Height), StringAlignment.Far);
            var a = SubsOf(m); if (m.Dur > 0) using (var b = new SolidBrush(D(145, W))) for (int i = 1; i < a.Count; i++) if (!a[i].Sung && a[i].E - a[i].A > 3) g.FillRectangle(b, bar.X + (float)Math.Max(0, Math.Min(1, (a[i].A - m.Offset) / m.Dur)) * bar.Width - 0.06f * e, r.Y + r.Height / 2 - 0.4f * e, 0.12f * e, 0.8f * e); // where nobody sings
            Bar(g, m, bar, W, Color.FromArgb(66, W), true); if (!m.Edit) z.Add(new MiniZone { R = new RectangleF(bar.X, r.Y, bar.Width, r.Height), Op = "seek", Tip = "" });

            var row = SubKeys(m, win, s); var keys = SlimMain(m); float d = 2.5f * e, step = keys.Count > 1 ? (row.Width - d - 0.1f * e) / (keys.Count - 1) : 0;
            if (m.Edit) using (var p = Round(row, 0.7f * e)) using (var pen = new Pen(D(140, W), Math.Max(1, 0.09f * e)) { DashStyle = DashStyle.Dash }) g.DrawPath(pen, p);
            for (int i = 0; i < keys.Count; i++) Key1(g, m, z, keys[i], keys.Count == 1 ? row.X + row.Width / 2 : row.X + d / 2 + 0.05f * e + i * step, row.Y + row.Height / 2, d, e, keys[i] == "play");

            float two = Mix(m.PhWas == 2 ? 1 : 0, m.Ph == 2 ? 1 : 0, Ease(m.PillK)), was = see; var low = SubPart(m, c, e, 5.5f, two > 0.5f ? SubQueue : 2.6f); float line = m.PillUp ? low.Bottom : low.Y;
            using (var pen = new Pen(D(36, W), Math.Max(1, e / 16))) g.DrawLine(pen, c.X, line, c.Right, line);
            see = was * Math.Abs(two * 2 - 1);
            if (two > 0.5f) { var page = RectangleF.Inflate(RectangleF.Intersect(low, c), 0, -0.2f * e); if (page.Height > 2) { var keep = g.Save(); g.SetClip(page, CombineMode.Intersect); Songs(g, m, z, page, e); g.Restore(keep); } }
            else if (m.Lines.Count == 0) Text(g, Lang.T(m.Music ? "No timed lyrics for this song" : "Lyrics come from YouTube Music"), 't', 0.875f * e, FontStyle.Regular, Soft1, RectangleF.Inflate(low, -0.8f * e, 0), StringAlignment.Center);
            else
            {
                for (int i = 0; i < 2; i++)
                {
                    var b1 = new RectangleF(i == 0 ? low.X + 0.7f * e : low.Right - 4 * e, low.Y + 0.33f * e, 3.3f * e, 1.95f * e); bool hot = m.Hot == z.Count;
                    using (var p = Round(b1, b1.Height / 2)) using (var b = new SolidBrush(D(hot ? 66 : 32, W))) g.FillPath(b, p);
                    Text(g, (i == 0 ? "\u2212" : "+") + (0.5).ToString("0.0"), 'l', 0.92f * e, FontStyle.Bold, W, b1, StringAlignment.Center); z.Add(new MiniZone { R = b1, Op = i == 0 ? "off:-1" : "off:1", Tip = i == 0 ? "The words come later" : "The words come sooner" });
                }
                string by = Math.Abs(m.Offset).ToString("0.0"); Text(g, Math.Abs(m.Offset) < 0.05 ? Lang.T("The words are on time") : Lang.T(m.Offset > 0 ? "Words sooner by" : "Words later by") + " " + by + " " + Lang.T("s"), 't', 0.875f * e, FontStyle.Regular, Soft1, new RectangleF(low.X + 4.2f * e, low.Y, low.Width - 8.4f * e, low.Height), StringAlignment.Center);
            }
            see = was;
        }
    }
}
