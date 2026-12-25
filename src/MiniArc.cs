using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Linq;

namespace Sidearm
{
    /// <summary>Where the arc stands and what it is there: K = a quarter in a corner (lt, rt, lb, rb), a half at an edge (l, r, t, b), a ring in the open (o) or around the crosshair (aim).
    /// X and Y are its middle on the screen; A and B its first and last angle; the radii (cover, buttons, seeking, text, all of it) and the box of the cover's picture are in em.</summary>
    internal sealed class ArcGeo
    {
        public string K = "o"; public double X, Y; public float A = -90, B = 270, Rc, Rb, Rw, Ro, Rp; public RectangleF Pic;
        public ArcGeo Copy() { return (ArcGeo)MemberwiseClone(); }
        public bool Ring { get { return K == "o" || K == "aim"; } }
        public int Dir { get { return B > A ? 1 : -1; } }
        public float Mid { get { return Ring ? -90 : (A + B) / 2; } }
    }

    internal sealed partial class MiniModel
    {
        public ArcGeo Arc = new ArcGeo(); public bool ArcStill = true; // where the arc is now, and whether it stands still
        public float ArcO = 1, ArcQ;               // how far it's opened, 0-1; which song of the queue is in the middle
        public int ArcHot = -1; public bool ArcWind; public PointF ArcDot; // the wheel around the crosshair: the button picked, winding by the ring, where the hand is (em from the middle)
    }

    /// <summary>
    /// 1.0: the arc, Knight's pick of 25 December (mockups/arc.html): a quarter in a corner of the screen, a half at its edge, a ring in the
    /// open, or two brackets around the crosshair that open into a wheel while a key is held. In em, 16 px at 100 %.
    /// </summary>
    internal static partial class MiniPaint
    {
        internal const float ArcPad = 0.6f, AimW = 24, AimUp = 10.2f, AimH = 23.4f, ArcStep = 3.15f;

        /// <summary>The arc for a place on the screen, given as parts of its width and height.</summary>
        internal static ArcGeo ArcAt(MiniModel m, Rectangle area, double u, double v, double scale)
        {
            float e = Em(m, scale), more = m.Pill.Form == "queue" ? 0.8f : m.Pill.Form == "words" ? 0.2f : 0, rim = 1.1f + (more > 0.5f ? 0.6f : 0);
            if (m.Pill.Form == "aim") return new ArcGeo { K = "aim", X = area.X + area.Width / 2.0, Y = area.Y + area.Height / 2.0, Rc = 2.9f, Rb = 5.9f, Rw = 8.6f, Ro = 7.4f, Rp = 9.7f, Pic = new RectangleF(-2.9f, -2.9f, 5.8f, 5.8f) };
            string h = u < 0.14 ? "l" : u > 0.86 ? "r" : "", w = v < 0.17 ? "t" : v > 0.83 ? "b" : ""; var g = new ArcGeo { K = h + w };
            if (g.K.Length == 2) { g.Rc = 5.6f; g.Rb = 8.3f; g.Rw = 10.6f; g.Ro = 12.3f; } else if (g.K.Length == 1) { g.Rc = 4.2f; g.Rb = 6.5f; g.Rw = 8.7f; g.Ro = 10.4f; } else { g.K = "o"; g.Rc = 3.4f; g.Rb = 5.5f; g.Rw = 7.6f; g.Ro = 9.2f; }
            g.Ro += more; g.Rp = g.Ro + rim;
            switch (g.K)
            {
                case "lt": g.A = 90; g.B = 0; break; case "rt": g.A = 180; g.B = 90; break; case "lb": g.A = 270; g.B = 360; break; case "rb": g.A = 180; g.B = 270; break;
                case "b": g.A = 180; g.B = 360; break; case "t": g.A = 180; g.B = 0; break; case "l": g.A = -90; g.B = 90; break; case "r": g.A = 270; g.B = 90; break;
            }
            double all = g.Rp * e; Func<double, double, double> inside = (x, n) => n < 2 * all ? n / 2 : Math.Max(all, Math.Min(n - all, x * n));
            g.X = area.X + (h == "l" ? 0 : h == "r" ? area.Width : inside(u, area.Width)); g.Y = area.Y + (w == "t" ? 0 : w == "b" ? area.Height : inside(v, area.Height));
            // the part of the cover that can be seen gets the whole picture
            float r = g.Rc; bool L = g.K.IndexOf('l') >= 0, R = g.K.IndexOf('r') >= 0, T = g.K.IndexOf('t') >= 0, B = g.K.EndsWith("b", StringComparison.Ordinal);
            g.Pic = RectangleF.FromLTRB(L ? 0 : -r, T ? 0 : -r, R ? 0 : r, B ? 0 : r);
            return g;
        }
        /// <summary>The window it needs: only what's on its own screen.</summary>
        internal static Rectangle ArcBounds(MiniModel m, ArcGeo to, Rectangle area, double scale)
        {
            float e = Em(m, scale); var g = m.Arc;
            if (g.K == "aim") return new Rectangle((int)Math.Round(g.X - AimW / 2 * e), (int)Math.Round(g.Y - AimUp * e), (int)Math.Ceiling(AimW * e), (int)Math.Ceiling(AimH * e));
            int r = (int)Math.Ceiling((Math.Max(g.Rp, to.Rp) + ArcPad) * e), x = (int)Math.Round(g.X), y = (int)Math.Round(g.Y);
            var b = Rectangle.Intersect(new Rectangle(x - r, y - r, 2 * r, 2 * r), area); return b.Width < 1 || b.Height < 1 ? new Rectangle(area.X, area.Y, 2 * r, 2 * r) : b;
        }
        internal static PointF ArcMid(MiniModel m, double scale) { return new PointF((float)(m.PillX * scale), (float)(m.PillY * scale)); }
        /// <summary>The radii as far as it's opened: folded, only the cover and a thin ring are left.</summary>
        internal static ArcGeo ArcNow(MiniModel m)
        {
            var g = m.Arc.Copy(); float o = m.ArcO; if (g.K == "aim") return g;
            g.Rb = Mix(g.Rc * 0.75f, g.Rb, o); g.Rw = Mix(g.Rc + 0.55f, g.Rw, o); g.Ro = Mix(g.Rc + 0.8f, g.Ro, o); g.Rp = Mix(g.Rc + 1.15f, g.Rp, o); return g;
        }
        /// <summary>Where the way through the song begins and ends: a little away from the edges of the screen.</summary>
        internal static void ArcEnds(ArcGeo g, out float a, out float b) { float p = g.Ring ? 0 : Math.Min(8, 45 / g.Rw) * g.Dir; a = g.A + p; b = g.B - p; }
        internal static float KeyAngle(MiniModel m, ArcGeo g, int i) { int n = m.Pill.Main.Count; return g.Ring ? -90 + (i - m.Pill.Main.IndexOf("play")) * 360f / n : g.A + (g.B - g.A) * (i + 0.5f) / n; }
        static float KeyWide(MiniModel m, ArcGeo g) { return Math.Min(g.K == "aim" ? 3.1f : 2.7f, (float)(Math.Abs(g.B - g.A) / m.Pill.Main.Count * Math.PI / 180 * g.Rb * 0.95)); }
        internal static PointF OnArc(PointF c, float r, double a) { a *= Math.PI / 180; return new PointF(c.X + r * (float)Math.Cos(a), c.Y + r * (float)Math.Sin(a)); }
        /// <summary>How far along it is: the song, or the volume while the arc shows that.</summary>
        internal static float ArcFrac(MiniModel m) { return m.VolOpen ? Math.Max(0, m.Volume) / 100f : (float)m.Frac; }
        internal static int ArcNowAt(MiniModel m) { return Math.Max(0, m.Queue.FindIndex(q => q.Now)); }
        /// <summary>Its own box, for the notes beside it.</summary>
        internal static RectangleF ArcRect(MiniModel m, Size win, double scale)
        {
            var c = ArcMid(m, scale); float r = ArcNow(m).Rp * Em(m, scale); return RectangleF.Intersect(new RectangleF(c.X - r, c.Y - r, 2 * r, 2 * r), new RectangleF(0, 0, win.Width, win.Height));
        }

        // ───────────── small parts ─────────────

        static void Along(Graphics g, PointF c, float r, float a, float b, Color col, float w, bool round = true)
        {
            if (Math.Abs(b - a) < 0.05f || r < 1) return; float sweep = Math.Max(-359.9f, Math.Min(359.9f, b - a));
            using (var pen = new Pen(D(col.A, col), w)) { if (round) pen.StartCap = pen.EndCap = LineCap.Round; g.DrawArc(pen, c.X - r, c.Y - r, 2 * r, 2 * r, a, sweep); }
        }
        /// <summary>Small strokes across the arc, up to a part of it; as a wave they are as long as the song is loud there.</summary>
        static void ArcTicks(Graphics g, MiniModel m, PointF c, ArcGeo q, float e, float f, bool wave, Color col)
        {
            float a, b; ArcEnds(q, out a, out b); int n = Math.Max(8, (int)Math.Round(Math.Abs(b - a) / 360 * 2 * Math.PI * q.Rw / (wave ? 0.36 : 0.42)));
            using (var p = new GraphicsPath()) using (var pen = new Pen(D(col.A, col), 0.16f * e) { StartCap = LineCap.Round, EndCap = LineCap.Round })
            {
                for (int i = 0; i <= n && i <= f * n; i++)
                {
                    float t = a + (b - a) * i / n, l = wave ? Math.Max(0.12f, 0.95f * WaveAt(m, (double)i / n)) : i % 5 == 0 ? 0.7f : 0.35f;
                    p.StartFigure(); p.AddLine(OnArc(c, (q.Rw - l) * e, t), OnArc(c, (q.Rw + (wave ? l : 0.35f)) * e, t));
                }
                if (p.PointCount > 0) g.DrawPath(pen, p);
            }
        }
        static float WaveAt(MiniModel m, double f) { float v = LoudAt(m, f * m.Dur); return v >= 0 ? v : Made(m, f); }

        /// <summary>Words bent around the arc: every point of the letters is moved, so they stay sharp. x is where they start, from the middle.</summary>
        static void Bent(Graphics g, string t, FontStyle st, float px, float x, PointF c, float r, float mid, int dir, Color col, float edge = 0)
        {
            if (string.IsNullOrEmpty(t)) return;
            var ink = InkOf(t, 't', st); if (ink.P.PointCount == 0) return; float z = px / EM, half = r + dir * 0.35f * px; var pts = ink.P.PathPoints;
            for (int i = 0; i < pts.Length; i++) pts[i] = OnArc(c, r - dir * pts[i].Y * z, mid + dir * (x + pts[i].X * z) / half * 180 / Math.PI);
            using (var p = new GraphicsPath(pts, ink.P.PathTypes, FillMode.Winding))
            {
                if (edge > 0) using (var pen = new Pen(D(170, Color.Black), edge) { LineJoin = LineJoin.Round }) g.DrawPath(pen, p);
                using (var b = new SolidBrush(D(col.A, col))) g.FillPath(b, p);
            }
        }
        /// <summary>How much room there is for words, in pixels.</summary>
        static float BentRoom(ArcGeo q, float e) { return (float)(Math.Min(88, Math.Abs(q.B - q.A) / 2 - 1) * 2 * Math.PI / 180 * q.Ro * 0.93 * e); }
        static float BentAt(ArcGeo q) { return q.Dir > 0 ? q.Ro - 0.38f : q.Ro + 0.42f; }

        static void ArcCover(Graphics g, MiniModel m, PointF c, float r, RectangleF pic, float e)
        {
            using (var b = new SolidBrush(Color.FromArgb(90, 0, 0, 0))) g.FillEllipse(b, c.X - r - 0.14f * e, c.Y - r - 0.06f * e, 2 * r + 0.28f * e, 2 * r + 0.28f * e);
            var on = new RectangleF(c.X + pic.X * e, c.Y + pic.Y * e, pic.Width * e, pic.Height * e); var at = new RectangleF(c.X - r, c.Y - r, 2 * r, 2 * r);
            if (m.Cover == null) { using (var b = new LinearGradientBrush(RectangleF.Inflate(at, 1, 1), m.C1, m.C2, 50f)) g.FillEllipse(b, at); return; }
            float side = Math.Max(on.Width, on.Height); int px = (int)Math.Ceiling(Math.Max(m.Arc.Rc, 4) * 2 * e / (m.Arc.K.Length == 2 ? 2 : 1)); if (px < 4 || side < 1) return; // half a circle shows the middle of the picture
            using (var b = new TextureBrush(CoverAt(m.Cover, px), WrapMode.TileFlipXY)) { b.TranslateTransform(on.X + (on.Width - side) / 2, on.Y + (on.Height - side) / 2); b.ScaleTransform(side / px, side / px); g.FillEllipse(b, at); }
        }

        // ───────────── the look ─────────────

        static void ArcLook(Graphics g, MiniModel m, List<MiniZone> z, Size win, float s)
        {
            float e = Em(m, s); var c = ArcMid(m, s); var q = ArcNow(m); Ran = false;
            if (q.K == "aim") { Aim(g, m, win, c, q, e); return; }
            bool still = m.ArcStill && m.Drag.Length == 0; var all = new Rectangle(0, 0, win.Width, win.Height);
            if (still) Layer(g, z, "arc" + SongKey(m) + m.Pill.Key + q.K + c.X + "," + c.Y + "," + q.Rp + "," + m.ArcO + m.Like + m.Repeat + (m.Sleep > 0) + m.VolOpen + m.BackAt + "q" + m.QueueAt + "," + m.ArcQ, all, 1, (a, b) => ArcBase(a, m, b, win, c, q, e));
            else ArcBase(g, m, z, win, c, q, e);
            ArcLive(g, m, c, q, e);
            if (m.Drag.Length > 0) InHand(g, m, e);
            if (m.Bub.Length > 0) Note(g, m, win, e);
        }

        /// <summary>Everything that stays the same while the song goes on.</summary>
        static void ArcBase(Graphics g, MiniModel m, List<MiniZone> z, Size win, PointF c, ArcGeo q, float e)
        {
            float o = m.ArcO, R = q.Rp * e; string form = m.Pill.Form; bool bare = m.Pill.Tone == "none"; var box = new RectangleF(c.X - R, c.Y - R, 2 * R, 2 * R);
            if (bare) using (var b = new SolidBrush(Color.FromArgb(2, 0, 0, 0))) g.FillEllipse(b, box); // still catches the pointer
            else { Shadow(g, box, R, 0.5f * e, 0.1f * e); using (var p = new GraphicsPath()) { p.AddEllipse(box); Pane(g, m, win, p, box, 40); Edge(g, p, e); } }
            float edge = bare ? 0.2f * e : 0;
            // the way through the song
            string look = form == "dial" ? "tick" : m.Pill.Seek; float a0, b0; ArcEnds(q, out a0, out b0);
            if (look == "tick" || look == "wave") { if (bare) ArcTicks(g, m, c, q, e, 1, look == "wave", Color.FromArgb(70, 0, 0, 0)); ArcTicks(g, m, c, q, e, 1, look == "wave", Color.FromArgb(100, W)); }
            else { float w = (look == "fat" ? 1.25f : 0.36f) * e; if (bare) Along(g, c, q.Rw * e, a0, b0, Color.FromArgb(100, 0, 0, 0), w + 0.16f * e); Along(g, c, q.Rw * e, a0, b0, Color.FromArgb(85, W), w); }
            // the cover; what can be clicked goes from the inside out
            ArcCover(g, m, c, q.Rc * e, q.Pic, e);
            Action<string, string, float, float> ring = (op, tip, from, to) => z.Add(new MiniZone { R = new RectangleF(0, 0, win.Width, win.Height), Op = op, Tip = tip, In = p => { double d = Math.Sqrt((p.X - c.X) * (p.X - c.X) + (p.Y - c.Y) * (p.Y - c.Y)) / e; return d >= from && d < to; } });
            float was = see;
            if (o > 0.4f)
            {
                see = was * Math.Max(0, Math.Min(1, o * 1.6f - 0.6f)); float w = KeyWide(m, q) * e;
                for (int i = 0; i < m.Pill.Main.Count; i++)
                {
                    string k = m.Pill.Main[i]; var p = OnArc(c, q.Rb * e, KeyAngle(m, q, i));
                    if (bare && k != "play") using (var b = new SolidBrush(D(90, Color.Black))) g.FillEllipse(b, p.X - w / 2, p.Y - w / 2, w, w);
                    CmpKey(g, m, z, k, p.X, p.Y, w, Math.Min(1.5f * e, w * 0.62f), e, W, W, Color.FromArgb(0x17, 0x14, 0x1C));
                    if (m.Took == k) using (var pen = new Pen(W, 0.14f * e)) g.DrawEllipse(pen, p.X - w / 2, p.Y - w / 2, w, w);
                }
                see = was; if (o < 0.95f) z.Clear();
            }
            float open = Math.Max(0, o * 2 - 1);
            if (open > 0)
            {
                see = was * open;
                if (form == "name")
                {
                    float px = 1.2f * e, room = BentRoom(q, e), gap = 0.5f * e, w1 = Wide(m.Title, 't', px, FontStyle.Bold), w2 = Wide(m.Artist, 't', px, FontStyle.Regular), k = Math.Max(0.76f, Math.Min(1, room / Math.Max(1, w1 + gap + w2))); px *= k; gap *= k;
                    string t = Fit(m.Title, 't', px, FontStyle.Bold, room), by = w1 * k > room * 0.86f ? "" : Fit(m.Artist, 't', px, FontStyle.Regular, room - w1 * k - gap); w1 = Wide(t, 't', px, FontStyle.Bold); w2 = by.Length > 0 ? Wide(by, 't', px, FontStyle.Regular) + gap : 0;
                    float x = -(w1 + w2) / 2; Bent(g, t, FontStyle.Bold, px, x, c, BentAt(q) * e, q.Mid, q.Dir, W, edge); if (w2 > 0) Bent(g, by, FontStyle.Regular, px, x + w1 + gap, c, BentAt(q) * e, q.Mid, q.Dir, Color.FromArgb(190, W), edge);
                }
                else if (form == "queue") ArcQueue(g, m, z, c, q, e, edge);
                see = was; if (open < 0.95f) z.Clear();
            }
            ring("cover", "Click to pause, drag to move", 0, q.Rc);
            ring("arcs", "", q.Rw - 1.15f, form == "words" ? q.Rp : Math.Min(q.Rw + 1.15f, form == "queue" ? q.Ro - 1.5f : 99));
            if (form == "queue") ring("arcq", "Turn it to choose a song", q.Ro - 1.5f, q.Rp);
            ring("pill", "", 0, q.Rp);
        }

        static void ArcQueue(Graphics g, MiniModel m, List<MiniZone> z, PointF c, ArcGeo q, float e, float edge)
        {
            if (m.Queue.Count == 0)
            {
                string t = Lang.T(m.Music ? "The queue is empty" : "The queue comes from YouTube Music"); float px = Math.Min(e, e * BentRoom(q, e) / Math.Max(1, Wide(t, 't', e, FontStyle.Regular)));
                Bent(g, t, FontStyle.Regular, px, -Wide(t, 't', px, FontStyle.Regular) / 2, c, BentAt(q) * e, q.Mid, q.Dir, Color.FromArgb(210, W), edge); return;
            }
            float step = (float)(ArcStep / q.Ro * 180 / Math.PI), was = see; int near = Math.Max(0, Math.Min(m.Queue.Count - 1, (int)Math.Round(m.ArcQ)));
            for (int far = 5; far >= 0; far--) foreach (int i in far == 0 ? new[] { near } : new[] { near - far, near + far }) // the middle one lies on top
            {
                if (i < 0 || i >= m.Queue.Count) continue; float d = i - m.ArcQ, a = Math.Abs(d); float al = Math.Min(1, 3.4f - a); if (al <= 0.02f) continue;
                float at = q.Mid + q.Dir * d * step * (1 + 0.12f * Math.Min(1, a) / Math.Max(1, a)); if (!q.Ring && Math.Abs(at - q.Mid) > Math.Abs(q.B - q.A) / 2 + 14) continue;
                var p = OnArc(c, q.Ro * e, at); float w = 2.7f * e * (1.28f - 0.28f * Math.Min(1, a)); var r = new RectangleF(p.X - w / 2, p.Y - w / 2, w, w); see = was * al;
                using (var b = new SolidBrush(D(80, Color.Black))) using (var k = Round(new RectangleF(r.X - 0.08f * e, r.Y, w + 0.16f * e, w + 0.16f * e), 0.65f * e)) g.FillPath(b, k);
                if (al >= 0.98f || m.Queue[i].Pic == null) Thumb(g, m.Queue[i], r, 0.6f * e);
                else using (var at1 = new System.Drawing.Imaging.ImageAttributes()) { at1.SetColorMatrix(new System.Drawing.Imaging.ColorMatrix { Matrix33 = see }); var t = m.Queue[i].Pic; g.DrawImage(t, Rectangle.Round(r), 0, 0, t.Width, t.Height, GraphicsUnit.Pixel, at1); }
                bool hot = m.Hot == z.Count; if (m.Queue[i].Now || hot) using (var k = Round(RectangleF.Inflate(r, 0.08f * e, 0.08f * e), 0.66f * e)) using (var pen = new Pen(D(hot && !m.Queue[i].Now ? 150 : 255, W), 0.16f * e)) g.DrawPath(pen, k);
            }
            see = was;
            for (int far = 0; far <= 3; far++) foreach (int i in far == 0 ? new[] { near } : new[] { near - far, near + far }) // and is the first to be clicked
            {
                if (i < 0 || i >= m.Queue.Count) continue; var p = OnArc(c, q.Ro * e, q.Mid + q.Dir * (i - m.ArcQ) * step); float w = 2.8f * e;
                z.Add(new MiniZone { R = new RectangleF(p.X - w / 2, p.Y - w / 2, w, w), Op = "qc:" + i, Tip = m.Queue[i].Title });
            }
        }

        /// <summary>What moves with the song.</summary>
        static void ArcLive(Graphics g, MiniModel m, PointF c, ArcGeo q, float e)
        {
            float f = ArcFrac(m), a, b, o = m.ArcO; ArcEnds(q, out a, out b); float at = a + (b - a) * f; string form = m.Pill.Form, look = form == "dial" ? "tick" : m.Pill.Seek; var col = m.VolOpen ? m.C3 : W; bool bare = m.Pill.Tone == "none";
            if (look == "tick" || look == "wave") ArcTicks(g, m, c, q, e, f, look == "wave", col);
            else { Along(g, c, q.Rw * e, a, at, col, (look == "fat" ? 1.25f : 0.36f) * e); if (look == "line") { var p = OnArc(c, q.Rw * e, at); float k = 0.5f * e; using (var h = new SolidBrush(W)) g.FillEllipse(h, p.X - k, p.Y - k, 2 * k, 2 * k); } }
            if (form == "dial")
            {
                using (var pen = new Pen(m.C3, 0.2f * e) { StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawLine(pen, OnArc(c, (q.Rc + 0.35f) * e, at), OnArc(c, (q.Rw + 0.75f) * e, at));
                if (o > 0.5f && (m.VolOpen || m.Dur > 0))
                {
                    see = o * 2 - 1; double min = m.Dur / 60, step = m.VolOpen ? 25 : new[] { 1.0, 2, 5, 10, 20, 30, 60, 120, 300 }.FirstOrDefault(x => min / x <= 5.01), top = m.VolOpen ? 100 : min; if (step <= 0) step = top / 4;
                    for (int i = 0; i * step <= top * (q.Ring ? 0.955 : 1); i++) { var p = OnArc(c, (q.Ro - 0.15f) * e, a + (b - a) * (float)Math.Max(q.Ring ? 0 : 0.055, Math.Min(q.Ring ? 1 : 0.945, i * step / top))); Text(g, m.VolOpen ? ((int)(i * step)).ToString() : i * step + ":00", 't', 1.15f * e, FontStyle.Bold, W, new RectangleF(p.X - 2 * e, p.Y - 0.8f * e, 4 * e, 1.6f * e), StringAlignment.Center, bare ? 0.1f * e : 0); }
                    see = 1;
                }
            }
            if (m.Pill.Time || form == "dial")
            {
                using (var h = new SolidBrush(Color.FromArgb(119, 0, 0, 0))) g.FillEllipse(h, c.X - q.Rc * e, c.Y - q.Rc * e, 2 * q.Rc * e, 2 * q.Rc * e);
                float k = q.K.Length == 2 ? 0.92f : 1; Text(g, m.VolOpen ? m.Volume + " %" : Time(m.Pos), 'l', 1.3f * e, FontStyle.Bold, W, new RectangleF(c.X + (q.Pic.X + q.Pic.Width / 2) * k * e - 2.6f * e, c.Y + (q.Pic.Y + q.Pic.Height / 2) * k * e - e, 5.2f * e, 2 * e), StringAlignment.Center);
            }
            if (form == "words" && o > 0.5f)
            {
                int i = m.LineAt; string t = m.Lines.Count == 0 ? m.Title : i < 0 ? "\u266A" : m.Line(i); float sung = m.Lines.Count == 0 ? 1 : SungOf(m, i), age = i < 0 ? 1 : (float)Math.Min(1, Math.Max(0.15, (m.Pos + m.Offset - m.Lines[i].Key) * 5));
                var ws = t.Split(' '); float px = 1.4f * e, room = BentRoom(q, e), gap = Wide("n", 't', px, FontStyle.Bold) * 0.5f, w = -gap; var wide = ws.Select(x => Wide(x, 't', px, FontStyle.Bold)).ToArray(); foreach (var x in wide) w += x + gap;
                float k = Math.Min(1, room / Math.Max(1, w)), x0 = -w * k / 2, seen = 0; see = (o * 2 - 1) * (m.Run ? age : 1); int len = Math.Max(1, t.Length);
                for (int j = 0; j < ws.Length; j++) { Bent(g, ws[j], FontStyle.Bold, px * k, x0, c, BentAt(q) * e, q.Mid, q.Dir, sung * len > seen + 0.01f ? W : Color.FromArgb(125, W), bare ? 0.2f * e : 0); x0 += (wide[j] + gap) * k; seen += ws[j].Length + 1; }
                see = 1;
            }
        }

        // ───────────── around the crosshair ─────────────

        /// <summary>Two brackets around the game's crosshair and a word under them; while the key is held, a wheel of buttons with the song's ring outside.</summary>
        static void Aim(Graphics g, MiniModel m, Size win, PointF c, ArcGeo q, float e)
        {
            float o = m.ArcO, f = ArcFrac(m), fade = (float)m.Fade; if (fade <= 0.01f && o <= 0.01f) return; string rim = m.Pill.Rim, side = m.Pill.Side;
            if (o < 0.99f && fade > 0.01f)
            {
                see = fade * (1 - o); float r = q.Ro * e, w = 0.34f * e, right = side == "vol" ? Math.Max(0, m.Volume) / 100f : side == "part" ? 1 - f : 0; var dark = Color.FromArgb(110, 0, 0, 0); var rest = Color.FromArgb(85, W);
                if (rim == "ring")
                {
                    Along(g, c, r, -90, 270, dark, w * 2); Along(g, c, r, -90, 270, rest, w); Along(g, c, r, -90, -90 + 360 * f, m.C3, w);
                    if (side != "no") { Along(g, c, r - 0.62f * e, -90, 270, Color.FromArgb(70, 0, 0, 0), w * 1.6f); Along(g, c, r - 0.62f * e, -90, -90 + 360 * right, W, w); }
                }
                else
                {
                    // both fill upward, like a sight
                    Action<float, float, float, Color, float> part = (a, b, k, col, wide) =>
                    {
                        if (rim != "dots") { Along(g, c, r, a, a + (b - a) * k, col, wide); return; }
                        int n = 21; using (var p = new GraphicsPath()) using (var pen = new Pen(D(col.A, col), wide == w ? 0.26f * e : 0.46f * e)) { for (int i = 0; i < n; i++) { if (i >= k * n) break; float t = a + (b - a) * i / (n - 1); p.StartFigure(); p.AddLine(OnArc(c, r - 0.36f * e, t), OnArc(c, r + 0.36f * e, t)); } if (p.PointCount > 0) g.DrawPath(pen, p); }
                    };
                    part(128, 232, 1, dark, w * 2); part(128, 232, 1, rest, w); part(128, 232, f, m.C3, w);
                    if (side != "no") { part(52, -52, 1, dark, w * 2); part(52, -52, 1, rest, w); part(52, -52, right, W, w); }
                }
                string cap = m.Aside ? "name" : m.Pill.Cap; float y = c.Y + 8.7f * e; var line = new RectangleF(0, y, win.Width, 1.5f * e);
                if (cap == "words" && m.Lines.Count > 0) { string t = m.Line(m.LineAt); float px = Math.Max(0.8f * e, Math.Min(1.1f * e, 1.1f * e * win.Width / Math.Max(1, Wide(t, 't', 1.1f * e, FontStyle.Bold)))); Text(g, t, 't', px, FontStyle.Bold, W, line, StringAlignment.Center, 0.12f * e); }
                else if (cap != "no") { Text(g, m.Title, 't', 1.05f * e, FontStyle.Bold, W, line, StringAlignment.Center, 0.12f * e); Text(g, m.Artist, 't', 0.9f * e, FontStyle.Regular, Color.FromArgb(215, W), new RectangleF(0, y + 1.4f * e, win.Width, 1.3f * e), StringAlignment.Center, 0.1f * e); }
                see = 1;
            }
            if (o <= 0.01f) return;
            see = o; float R = Mix(8.2f, q.Rp, o) * e; using (var b = new SolidBrush(D(224, Color.FromArgb(12, 11, 16)))) g.FillEllipse(b, c.X - R, c.Y - R, 2 * R, 2 * R); using (var pen = new Pen(D(38, W), Math.Max(1, e / 16))) g.DrawEllipse(pen, c.X - R, c.Y - R, 2 * R, 2 * R);
            Along(g, c, q.Rw * e, -90, 270, Color.FromArgb(85, W), 0.36f * e); Along(g, c, q.Rw * e, -90, -90 + 360 * f, m.C3, (m.ArcWind ? 0.6f : 0.36f) * e);
            int all = m.Pill.Main.Count;
            if (m.ArcHot >= 0 && m.ArcHot < all) using (var p = new GraphicsPath()) using (var b = new SolidBrush(D(38, W)))
            {
                float at = KeyAngle(m, q, m.ArcHot), h = 180f / all - 1.5f, r1 = 3.4f * e, r2 = 7.9f * e; p.AddArc(c.X - r2, c.Y - r2, 2 * r2, 2 * r2, at - h, 2 * h); p.AddArc(c.X - r1, c.Y - r1, 2 * r1, 2 * r1, at + h, -2 * h); p.CloseFigure(); g.FillPath(b, p);
            }
            float w0 = KeyWide(m, q) * e, rb = Mix(q.Rc * 0.75f, q.Rb, Ease(o)) * e; var none = new List<MiniZone>();
            for (int i = 0; i < all; i++)
            {
                string k = m.Pill.Main[i]; var p = OnArc(c, rb, KeyAngle(m, q, i)); bool hot = i == m.ArcHot; float d = hot ? w0 * 1.18f : w0; var ink = Color.FromArgb(0x17, 0x14, 0x1C); int was = m.Hot; m.Hot = -1;
                CmpKey(g, m, none, k, p.X, p.Y, d, Math.Min(1.6f * e, d * 0.62f), e, W, W, ink, hot); m.Hot = was;
            }
            see = 1; float cr = q.Rc * e * Ease((o - 0.2f) / 0.8f); if (cr > 1) ArcCover(g, m, c, cr, q.Pic, e);
            see = o; var name = new RectangleF(0, c.Y + 9.95f * e, win.Width, 1.5f * e); bool pick = m.ArcHot >= 0 && m.ArcHot < all && !m.ArcWind;
            Text(g, m.ArcWind ? Time(m.Pos) + " / " + Time(m.Dur) : pick ? Lang.T(TipOf(m.Pill.Main[m.ArcHot])) : m.Title, 't', 1.05f * e, FontStyle.Bold, W, name, StringAlignment.Center, 0.12f * e);
            Text(g, m.ArcWind ? Lang.T("Winding") : pick ? Lang.T("Let go") : m.Artist, 't', 0.9f * e, FontStyle.Regular, Color.FromArgb(215, W), new RectangleF(0, name.Y + 1.4f * e, win.Width, 1.3f * e), StringAlignment.Center, 0.1f * e);
            var dot = new PointF(c.X + m.ArcDot.X * e, c.Y + m.ArcDot.Y * e); if (m.ArcDot.X != 0 || m.ArcDot.Y != 0) { using (var b = new SolidBrush(D(150, Color.Black))) g.FillEllipse(b, dot.X - 0.42f * e, dot.Y - 0.42f * e, 0.84f * e, 0.84f * e); using (var b = new SolidBrush(D(255, W))) g.FillEllipse(b, dot.X - 0.3f * e, dot.Y - 0.3f * e, 0.6f * e, 0.6f * e); }
            see = 1;
        }
    }
}
