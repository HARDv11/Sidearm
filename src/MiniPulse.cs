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
        // the pulse: its body and its card in the window, in pixels; which side the card is on; how far the card is out, and the body's own state
        public RectangleF PulseB, PulseC; public bool PulseUp = true; public float PulseO, Say; // Say = the name of a new song, 0-1
        public double T; public float Alive, Beat, Hum, GlowA, Vu;  // the clock it moves by; playing 0-1; a knock in the music, dying away; the last seconds' loudness; the glow's strength; the left needle
        public int PulseSide; public bool Near;                          // the glow lets every click through until the pointer comes to its edge
        public float[] Slots = new float[0];       // the covers to come, where each is now while one is being moved
    }

    /// <summary>
    /// 1.0: the pulse, Knight's pick of 25 December (mockups/pulse.html): five players that move with the sound. A strip of levels, a living line
    /// with the cover riding on it, a cover that breathes, a glow along one edge, and two needles. Their buttons come out on a card. In em, 16 px at 100 %.
    /// </summary>
    internal static partial class MiniPaint
    {
        internal const float PulseCardW = 20.5f, NextStep = 3.24f; internal const int NextMost = 6;
        internal static bool PulseTall(MiniModel m) { return m.Pill.Form == "glow" && (m.Pill.Side == "l" || m.Pill.Side == "r"); }
        internal static int NextCount(MiniModel m) { return m.Queue.Count == 0 ? 0 : Math.Min(NextMost, m.Queue.Count - 1 - ArcNowAt(m)); }
        internal static float PulseCardH(MiniModel m) { bool q = NextCount(m) > 0; return m.Pill.Form == "vu" ? q ? 4.2f : 0 : q ? 9.1f : 5.8f; }

        /// <summary>The body's size in pixels on a screen.</summary>
        internal static SizeF PulseSize(MiniModel m, Rectangle area, double scale)
        {
            float e = Em(m, scale);
            switch (m.Pill.Form)
            {
                case "orb": return new SizeF(9 * e, 9 * e);
                case "vu": return new SizeF(Math.Min(19 * e, area.Width - 16), 11.9f * e);
                case "glow": return PulseTall(m) ? new SizeF(2.6f * e, area.Height) : new SizeF(area.Width, 2.6f * e);
                default: return new SizeF(Math.Max(12 * e, Math.Min(area.Width - (m.Pill.Wide >= 100 ? 0 : 16), area.Width * m.Pill.Wide / 100f)), (m.Pill.Form == "level" ? 4.2f : 4.8f) * e);
            }
        }
        /// <summary>1 = the levels stand on the bottom of the screen, -1 = they hang from its top, 0 = in the open.</summary>
        internal static int PulseEdge(MiniModel m, double v) { return m.Pill.Form != "level" ? 0 : v > 0.9 ? 1 : v < 0.1 ? -1 : 0; }
        /// <summary>Lays it out on a screen for a place given in parts of it: the body, the card beside it, and the window around both. at = along the edge, where the card of the glow comes out.</summary>
        internal static Rectangle PulseLay(MiniModel m, Rectangle area, double u, double v, double at, double scale)
        {
            float e = Em(m, scale), x, y; var z = PulseSize(m, area, scale); int edge = m.PulseSide = PulseEdge(m, v); string f = m.Pill.Form;
            if (f == "glow") { x = m.Pill.Side == "r" ? area.Width - z.Width : 0; y = m.Pill.Side == "b" ? area.Height - z.Height : 0; }
            else
            {
                float gap = f == "orb" ? -1.6f * e : 8, side = Math.Min(8, (area.Width - z.Width) / 2); x = Math.Max(side, Math.Min(area.Width - z.Width - side, (float)(u * area.Width) - z.Width / 2));
                y = edge > 0 ? area.Height - z.Height : edge < 0 ? 0 : Math.Max(gap, Math.Min(area.Height - z.Height - gap, (float)(v * area.Height) - z.Height / 2));
            }
            var body = new RectangleF(x, y, z.Width, z.Height); float cw = PulseCardW * e, ch = PulseCardH(m) * e, cx, cy; bool up = f == "glow" ? m.Pill.Side == "b" : y + z.Height / 2 > area.Height / 2f; m.PulseUp = up;
            if (PulseTall(m)) { cx = m.Pill.Side == "l" ? body.Right + 0.2f * e : body.X - cw - 0.2f * e; cy = Math.Max(8, Math.Min(area.Height - ch - 8, (float)(at * area.Height) - ch / 2)); }
            else
            {
                float gap = (f == "orb" ? -0.45f : f == "line" ? 0 : 0.5f) * e, mid = f == "glow" ? (float)(at * area.Width) : x + z.Width / 2; cx = Math.Max(8, Math.Min(area.Width - cw - 8, mid - cw / 2));
                cy = up ? y - ch - gap : body.Bottom + gap; if (cy < 6) cy = up ? 6 : cy; if (cy + ch > area.Height - 6) cy = area.Height - 6 - ch;
            }
            var card = new RectangleF(cx, cy, cw, ch); var all = f == "glow" ? PulseTall(m) ? new RectangleF(m.Pill.Side == "r" ? area.Width - 6 * e : 0, 0, 6 * e, area.Height) : new RectangleF(0, m.Pill.Side == "b" ? area.Height - 6 * e : 0, area.Width, 6 * e) : body;
            if (ch > 0 && !m.Aside) all = RectangleF.Union(all, RectangleF.Inflate(card, 0.6f * e, 0.7f * e)); if (f != "vu") all = RectangleF.Union(all, SayRect(m, body, e, up)); all.Inflate(f == "glow" ? 0 : 0.6f * e, f == "glow" ? 0 : 0.6f * e);
            var win = Rectangle.Intersect(Rectangle.FromLTRB((int)Math.Floor(all.Left) + area.X, (int)Math.Floor(all.Top) + area.Y, (int)Math.Ceiling(all.Right) + area.X, (int)Math.Ceiling(all.Bottom) + area.Y), area);
            float dx = area.X - win.X, dy = area.Y - win.Y; body.Offset(dx, dy); card.Offset(dx, dy); m.PulseB = body; m.PulseC = card; return win;
        }
        static RectangleF SayRect(MiniModel m, RectangleF b, float e, bool up)
        {
            float w = 24 * e, h = 1.7f * e, x = b.X + b.Width / 2 - w / 2, y = up ? b.Y + (m.Pill.Form == "orb" ? -0.9f : -1.8f) * e : b.Bottom + (m.Pill.Form == "orb" ? -0.6f : 0.3f) * e;
            if (m.Pill.Form == "glow") { if (PulseTall(m)) { w = 14 * e; x = m.Pill.Side == "l" ? b.Right + 0.6f * e : b.X - w - 0.6f * e; y = b.Y + b.Height / 2 - h / 2; } else y = up ? b.Y - 1.6f * e : b.Bottom; }
            return new RectangleF(x, y, w, h);
        }

        // ───────────── small parts ─────────────

        static float Sway(int i, double t) { return (float)Math.Abs(Math.Sin(t / 0.173 + i * 1.71) * 0.55 + Math.Sin(t / 0.097 + i * 2.93) * 0.3 + Math.Sin(t / 0.311 + i * 0.7) * 0.25); }
        /// <summary>How strongly it moves now: the setting, the song playing, and how loud it is.</summary>
        static float Power(MiniModel m) { return m.Pill.Power / 60f * m.Alive * (0.35f + 0.85f * (float)Math.Min(1, m.Level * 1.2)); }
        static Color PulseInk(MiniModel m, bool second) { return m.Pill.Ink == "white" ? W : second ? m.C3 : m.C1; }
        static LinearGradientBrush Across(MiniModel m, float x, float w) { return new LinearGradientBrush(new RectangleF(x - 1, 0, Math.Max(2, w + 2), 10), PulseInk(m, false), PulseInk(m, true), 0f); }

        /// <summary>The middles of its buttons, for the one in the hand.</summary>
        internal static PointF[] KeySpots(MiniModel m, double scale)
        {
            float e = Em(m, scale); int n = m.Pill.Main.Count; if (m.Look == "hud") { var c = ArcMid(m, scale); var q = ArcNow(m); return Enumerable.Range(0, n).Select(i => OnArc(c, q.Rb * e, KeyAngle(m, q, i))).ToArray(); }
            var r = PulseKeysAt(m, e); return Enumerable.Range(0, n).Select(i => new PointF(r.X + r.Width / n * (i + 0.5f), r.Y + r.Height / 2)).ToArray();
        }
        static RectangleF PulseKeysAt(MiniModel m, float e) { return m.Pill.Form == "vu" ? new RectangleF(m.PulseB.X + 0.45f * e, m.PulseB.Y + 8.75f * e, m.PulseB.Width - 0.9f * e, 2.7f * e) : new RectangleF(m.PulseC.X + 0.6f * e, m.PulseC.Y + 2.4f * e, m.PulseC.Width - 1.2f * e, 2.7f * e); }
        internal static float NextY(MiniModel m, float e) { return m.PulseC.Y + (m.Pill.Form == "vu" ? 0.75f : 5.7f) * e; }

        static void PulseName(Graphics g, MiniModel m, RectangleF r, float e, bool clock)
        {
            float tw = clock ? (m.Dur >= 3600 ? 7.6f : 5.4f) * e : 0, room = r.Width - tw, w = Math.Min(room, Wide(m.Title, 't', e, FontStyle.Bold) + 1);
            if (room - w < 2.5f * e && w > room * 0.7f) w = Math.Min(w, room); Text(g, m.Title, 't', e, FontStyle.Bold, W, new RectangleF(r.X, r.Y, w, r.Height));
            if (room - w > 2.5f * e) Text(g, m.Artist, 't', 0.875f * e, FontStyle.Regular, Soft1, new RectangleF(r.X + w + 0.55f * e, r.Y, room - w - 0.9f * e, r.Height));
        }
        static void PulseClock(Graphics g, MiniModel m, RectangleF r, float e, float alpha)
        {
            float was = see; see *= alpha; string t = m.VolOpen ? m.Volume + " %" : Time(m.Pos) + " / " + Time(m.Dur); Text(g, t, 'l', 0.875f * e, FontStyle.Regular, Soft1, r, StringAlignment.Far); see = was;
        }

        // ───────────── the look ─────────────

        static void PulseLook(Graphics g, MiniModel m, List<MiniZone> z, Size win, float s)
        {
            float e = Em(m, s); var b = m.PulseB; Ran = false; string f = m.Pill.Form;
            float o = m.PulseO; if (m.Aside) o = 0;
            if (o > 0.01f && PulseCardH(m) > 0)
            {
                var c = Rectangle.Round(RectangleF.Inflate(m.PulseC, 0.6f * e, 0.7f * e)); int off = (int)((1 - o) * 0.7f * e) * (m.PulseUp ? 1 : -1), had = z.Count; bool sorting = m.SortFrom >= 0 || m.Slots.Any(x => x != 0);
                string key = "pulse" + SongKey(m) + m.Pill.Key + m.Like + m.Repeat + (m.Sleep > 0) + m.VolOpen + m.BackAt + "q" + m.QueueAt + m.Took + m.Drag;
                if (sorting && o >= 1) PulseCard(g, m, z, win, m.PulseC, e); else Layer(g, z, key, c, o, (a, y) => PulseCard(a, m, y, win, m.PulseC, e), PulseTall(m) ? c.Location : new Point(c.X, c.Y + off));
                if (f != "vu") PulseClock(g, m, new RectangleF(m.PulseC.X, m.PulseC.Y + 0.7f * e, m.PulseC.Width - 1.1f * e, 1.5f * e), e, o);
                if (o < 0.95f) z.RemoveRange(had, z.Count - had);
            }
            switch (f)
            {
                case "line": Living(g, m, b, e); break;
                case "orb": Orb(g, m, b, e); break;
                case "glow": Glow(g, m, win, b, e); break;
                case "vu": Meters(g, m, z, win, b, e); break;
                default: Levels(g, m, b, e); break;
            }
            if (m.Say > 0.01f && o < 0.99f && f != "vu" && m.Pill.Peek)
            {
                see = m.Say * (1 - o); var r = SayRect(m, b, e, m.PulseUp); float w1 = Math.Min(r.Width, Wide(m.Title, 't', e, FontStyle.Bold) + 1), w2 = Wide(m.Artist, 't', 0.95f * e, FontStyle.Regular) + 1; bool two = w1 + w2 + 0.5f * e <= r.Width; if (!two) w2 = -0.5f * e;
                float x = PulseTall(m) ? m.Pill.Side == "l" ? r.X : r.Right - w1 - w2 - 0.5f * e : r.X + (r.Width - w1 - w2 - 0.5f * e) / 2;
                Text(g, m.Title, 't', e, FontStyle.Bold, W, new RectangleF(x, r.Y, w1, r.Height), StringAlignment.Near, 0.12f * e); if (two) Text(g, m.Artist, 't', 0.95f * e, FontStyle.Regular, Color.FromArgb(220, W), new RectangleF(x + w1 + 0.5f * e, r.Y, w2, r.Height), StringAlignment.Near, 0.1f * e); see = 1;
            }
            if (!m.Aside)
            {
                if (f == "level" || f == "line")
                {
                    var h = new RectangleF(b.Right - 0.9f * e, b.Y + b.Height / 2 - 1.3f * e, 1.5f * e, 2.6f * e);
                    if (o > 0.05f) { see = o; using (var p = Round(new RectangleF(h.X + 0.5f * e, h.Y + 0.45f * e, 0.34f * e, 1.7f * e), 0.17f * e)) { using (var pen = new Pen(D(110, Color.Black), 0.14f * e)) g.DrawPath(pen, p); using (var k = new SolidBrush(D(m.HotOp == "plen" ? 255 : 210, W))) g.FillPath(k, p); } see = 1; }
                    z.Add(new MiniZone { R = h, Op = "plen", Tip = "Pull to make it longer or shorter" });
                }
                if (f == "orb")
                {
                    float cx = b.X + b.Width / 2, cy = b.Y + b.Height / 2; Func<PointF, double> far = p => Math.Sqrt((p.X - cx) * (p.X - cx) + (p.Y - cy) * (p.Y - cy)) / e;
                    z.Add(new MiniZone { R = b, Op = "pcover", Tip = "Click to pause, drag to move", In = p => far(p) < 2.6 }); z.Add(new MiniZone { R = b, Op = "pring", Tip = "", In = p => far(p) < 4.6 });
                }
                else z.Add(new MiniZone { R = b, Op = f == "vu" ? "pbody" : "plane", Tip = "" });
            }
            if (m.Drag.Length > 0) InHand(g, m, e);
            if (m.Bub.Length > 0) Note(g, m, win, e);
        }

        static void PulseCard(Graphics g, MiniModel m, List<MiniZone> z, Size win, RectangleF c, float e)
        {
            Shadow(g, c, 1.3f * e, 0.55f * e, 0.12f * e); using (var p = Round(c, 1.3f * e)) { Pane(g, m, win, p, c, 60); Edge(g, p, e); }
            if (m.Pill.Form != "vu") { PulseName(g, m, new RectangleF(c.X + 1.1f * e, c.Y + 0.7f * e, c.Width - 2.2f * e, 1.5f * e), e, true); PulseKeys(g, m, z, e); }
            NextOnes(g, m, z, c, e); z.Add(new MiniZone { R = c, Op = "pcard", Tip = "" });
        }
        static void PulseKeys(Graphics g, MiniModel m, List<MiniZone> z, float e)
        {
            CmpKeysRow(g, m, z, m.Pill.Main, PulseKeysAt(m, e), 2.6f * e, e); int i = m.Pill.Main.IndexOf(m.Took); if (m.Took.Length == 0 || i < 0) return;
            var r = PulseKeysAt(m, e); float d = Math.Min(2.6f * e, r.Width / m.Pill.Main.Count), x = r.X + r.Width / m.Pill.Main.Count * (i + 0.5f), y = r.Y + r.Height / 2; using (var pen = new Pen(W, 0.14f * e)) g.DrawEllipse(pen, x - d / 2, y - d / 2, d, d);
        }
        /// <summary>The covers to come, in a row: a click plays one, pulling sorts them.</summary>
        static void NextOnes(Graphics g, MiniModel m, List<MiniZone> z, RectangleF c, float e)
        {
            int n = NextCount(m), first = ArcNowAt(m) + 1; float y = NextY(m, e), w = 2.7f * e, x0 = c.X + 0.8f * e;
            for (int pass = 0; pass < 2; pass++) for (int i = 0; i < n; i++)
            {
                int q = first + i; bool held = q == m.SortFrom; if (held != (pass == 1)) continue; float x = x0 + (i + (i < m.Slots.Length ? m.Slots[i] : 0)) * NextStep * e + (held ? m.SortY : 0), big = held ? 0.16f * e : 0; var r = new RectangleF(x - big, y - big, w + 2 * big, w + 2 * big);
                using (var p = Round(new RectangleF(r.X - 0.05f * e, r.Y + 0.02f * e, r.Width + 0.1f * e, r.Height + 0.1f * e), 0.6f * e)) using (var b = new SolidBrush(Color.FromArgb(80, 0, 0, 0))) g.FillPath(b, p);
                Thumb(g, m.Queue[q], r, 0.55f * e); if (held || m.Hot == z.Count) using (var p = Round(r, 0.55f * e)) using (var pen = new Pen(held ? W : Color.FromArgb(150, W), 0.14f * e)) g.DrawPath(pen, p);
                z.Add(new MiniZone { R = new RectangleF(x, y, w, w), Op = "pn:" + q, Tip = m.Queue[q].Title });
            }
        }

        // ───────────── the strip of levels ─────────────

        static void Levels(Graphics g, MiniModel m, RectangleF b, float e)
        {
            using (var catcher = new SolidBrush(Color.FromArgb(2, 0, 0, 0))) g.FillRectangle(catcher, b);
            string bar = m.Pill.Bar; int edge = m.PulseSide; float st = (bar == "dots" ? 0.62f : 0.5f) * e, f = ArcFrac(m), H = b.Height - 0.5f * e, k = Power(m), beat = m.Beat; int n = Math.Max(8, (int)(b.Width / st)); float hp = f * n, wide = 2.8f + n * 0.05f;
            Func<int, float> loud = i => { float o = WaveAt(m, (double)i / n), d = (i - hp) / wide, near = (float)Math.Exp(-d * d); return Math.Max(0.05f, Math.Min(1, o * 0.5f * (0.82f + 0.18f * m.Alive) + near * k * (0.18f + 0.8f * Sway(i % 9, m.T)) * (0.6f + 0.6f * beat))); };
            using (var on = Across(m, b.X, b.Width)) using (var off = new SolidBrush(Color.FromArgb(112, W)))
            {
                if (bar == "hill")
                {
                    var up = new PointF[n + 1]; var down = new PointF[n + 1]; float mid = edge > 0 ? b.Bottom : edge < 0 ? b.Y : b.Y + b.Height / 2;
                    for (int i = 0; i <= n; i++) { float a = loud(Math.Min(n - 1, i)) * H, x = b.X + b.Width * i / n; up[i] = new PointF(x, edge > 0 ? mid - a : edge < 0 ? mid + a : mid - a / 2); down[n - i] = new PointF(x, edge == 0 ? mid + a / 2 : mid); }
                    using (var p = new GraphicsPath())
                    {
                        p.AddCurve(up, 0.5f); if (edge == 0) p.AddCurve(down, 0.5f); else p.AddLine(down[0], down[n]); p.CloseFigure();
                        using (var pen = new Pen(Color.FromArgb(70, 0, 0, 0), 0.14f * e)) g.DrawPath(pen, p);
                        float at = b.X + b.Width * f; PartOf(g, p, RectangleF.FromLTRB(b.X - e, b.Y - e, at, b.Bottom + e), on); PartOf(g, p, RectangleF.FromLTRB(at, b.Y - e, b.Right + e, b.Bottom + e), off);
                    }
                    return;
                }
                using (var p1 = new GraphicsPath(FillMode.Winding)) using (var p2 = new GraphicsPath(FillMode.Winding))
                {
                    float w = (bar == "dots" ? 0.6f : 0.64f) * st;
                    for (int i = 0; i < n; i++)
                    {
                        float a = loud(i) * H, x = b.X + i * st + st / 2; var p = i < hp ? p1 : p2;
                        if (bar == "dots") { int c = Math.Max(1, (int)Math.Round(a / st)); for (int j = 0; j < c; j++) { float y = edge > 0 ? b.Bottom - st * (0.5f + j) : edge < 0 ? b.Y + st * (0.5f + j) : b.Y + b.Height / 2 + (j - (c - 1) / 2f) * st; p.AddEllipse(x - w / 2, y - w / 2, w, w); } continue; }
                        float y1 = edge > 0 ? b.Bottom - a : edge < 0 ? b.Y : b.Y + (b.Height - a) / 2; p.StartFigure(); p.AddLine(x, y1 + w / 2, x, Math.Max(y1 + w / 2 + 0.1f, y1 + a - w / 2));
                    }
                    if (bar == "dots") { if (p2.PointCount > 0) g.FillPath(off, p2); if (p1.PointCount > 0) g.FillPath(on, p1); return; }
                    using (var pen = new Pen(Color.FromArgb(70, 0, 0, 0), w + 0.12f * e) { StartCap = LineCap.Round, EndCap = LineCap.Round }) { if (p1.PointCount > 0) g.DrawPath(pen, p1); }
                    using (var pen = new Pen(off, w) { StartCap = LineCap.Round, EndCap = LineCap.Round }) if (p2.PointCount > 0) g.DrawPath(pen, p2);
                    using (var pen = new Pen(on, w) { StartCap = LineCap.Round, EndCap = LineCap.Round }) if (p1.PointCount > 0) g.DrawPath(pen, p1);
                }
            }
        }

        // ───────────── the living line ─────────────

        static void Living(Graphics g, MiniModel m, RectangleF b, float e)
        {
            using (var catcher = new SolidBrush(Color.FromArgb(2, 0, 0, 0))) g.FillRectangle(catcher, b);
            float k = Power(m), beat = m.Beat, x0 = b.X + 1.7f * e + (b.Width - 3.4f * e) * ArcFrac(m), y0 = b.Y + b.Height / 2, most = b.Height / 2 - 3; string kind = m.Pill.Wire;
            using (var pen = new Pen(Color.FromArgb(90, 0, 0, 0), 0.36f * e) { StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawLine(pen, x0, y0, b.Right - 0.3f * e, y0);
            using (var pen = new Pen(Color.FromArgb(150, W), 0.2f * e) { StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawLine(pen, x0, y0, b.Right - 0.3f * e, y0);
            float step = Math.Max(2, e / 5); int n = (int)((x0 - b.X - 0.3f * e) / step);
            if (n > 1) using (var ink = Across(m, b.X, x0 - b.X)) for (int j = 0; j < (kind == "strings" ? 3 : 1); j++)
            {
                var pts = new PointF[n + 1]; float w = (kind == "strings" ? 0.15f : 0.24f) * e;
                for (int i = 0; i <= n; i++)
                {
                    float x = b.X + 0.3f * e + i * step, u = (x0 - x) / e, q = Math.Min(1, u / 3) * Math.Min(1, (x - b.X) / (2 * e)), y;
                    if (kind == "heart")
                    {
                        double p = ((m.T - u * 0.075) % 0.52 + 0.52) % 0.52 / 0.52; double v = p < 0.06 ? -p / 0.06 * 0.25 : p < 0.12 ? -0.25 + (p - 0.06) / 0.06 * 1.25 : p < 0.19 ? 1 - (p - 0.12) / 0.07 * 1.6 : p < 0.25 ? -0.6 + (p - 0.19) / 0.06 * 0.6 : p > 0.42 && p < 0.6 ? 0.22 * Math.Sin((p - 0.42) / 0.18 * 3.14) : 0;
                        y = (float)(-v * 1.75 * e * k * q);
                    }
                    else y = (float)((Math.Sin(u * (1.15 + j * 0.33) - m.T / (0.15 + j * 0.04)) * 0.62 + Math.Sin(u * 2.6 - m.T / 0.09 + j) * 0.3 * Sway(j, m.T)) * e * 1.7 * k * q * (0.55 + 0.5 * beat) * (1 - j * 0.18));
                    pts[i] = new PointF(x, y0 + Math.Max(-most, Math.Min(most, y)));
                }
                using (var pen = new Pen(Color.FromArgb(80, 0, 0, 0), w + 0.14f * e) { LineJoin = LineJoin.Round, StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawLines(pen, pts);
                using (var pen = new Pen(ink, w) { LineJoin = LineJoin.Round, StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawLines(pen, pts);
            }
            float d = 2.9f * e * (1 + 0.1f * beat * Math.Min(1.5f, k)); var c = new RectangleF(x0 - d / 2, y0 - d / 2, d, d);
            using (var s1 = new SolidBrush(Color.FromArgb(80, 0, 0, 0))) g.FillEllipse(s1, RectangleF.Inflate(c, 0.26f * e, 0.26f * e)); using (var s1 = new SolidBrush(W)) g.FillEllipse(s1, RectangleF.Inflate(c, 0.14f * e, 0.14f * e)); Cover(g, m, c, d / 2, 2.9f * e);
            if (!m.Playing) Paused(g, c, e);
        }
        static void Paused(Graphics g, RectangleF c, float e) { using (var b = new SolidBrush(Color.FromArgb(119, 0, 0, 0))) g.FillEllipse(b, c); float d = c.Width * 0.5f; Icon(g, "play", new RectangleF(c.X + (c.Width - d) / 2, c.Y + (c.Height - d) / 2, d, d), W); }

        // ───────────── the cover that breathes ─────────────

        static void Orb(Graphics g, MiniModel m, RectangleF b, float e)
        {
            const int n = 72; float k = Power(m), beat = m.Beat, cx = b.X + b.Width / 2, cy = b.Y + b.Height / 2, r = 2.75f * e * (1 + 0.05f * beat * Math.Min(1.6f, k)), f = ArcFrac(m); var c = new PointF(cx, cy); double t = m.T; string kind = m.Pill.Orb;
            using (var catcher = new SolidBrush(Color.FromArgb(2, 0, 0, 0))) g.FillEllipse(catcher, b);
            Func<int, float> far = i => { double a = i * 2 * Math.PI / n; return Math.Min(4.4f * e, r + 0.62f * e + (kind == "blob" ? (float)(e * k * (0.34 * Math.Sin(3 * a + t / 0.42) + 0.28 * Math.Sin(5 * a - t / 0.3) * (0.4 + beat) + 0.2 * Math.Sin(2 * a - t / 0.61))) : 0)); };
            if (kind == "ring") for (int j = 0; j < 3; j++) { float p = (float)((t / 1.56 + j / 3.0) % 1); Along(g, c, r + 0.6f * e + p * 1.35f * e, -90, 270, Color.FromArgb((int)(140 * (1 - p) * Math.Min(1, k)), PulseInk(m, false)), 0.16f * e, false); }
            if (kind == "rays")
                using (var p1 = new GraphicsPath()) using (var p2 = new GraphicsPath())
                {
                    const int M = 48; for (int i = 0; i < M; i++) { float a = i * 360f / M - 90, q = r + 0.4f * e, l = 0.22f * e + 1.15f * e * Math.Min(1.4f, k) * Sway(i < M / 2 ? i : M - i, t) * (0.5f + 0.6f * beat); var p = (float)i / M < f ? p1 : p2; p.StartFigure(); p.AddLine(OnArc(c, q, a), OnArc(c, Math.Min(4.45f * e, q + l), a)); }
                    foreach (var p in new[] { p2, p1 }) if (p.PointCount > 0) { using (var pen = new Pen(Color.FromArgb(70, 0, 0, 0), 0.32f * e) { StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawPath(pen, p); using (var pen = new Pen(p == p1 ? PulseInk(m, true) : Color.FromArgb(128, W), 0.2f * e) { StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawPath(pen, p); }
                }
            else
            {
                var pts = new PointF[n + 1]; for (int i = 0; i <= n; i++) pts[i] = OnArc(c, far(i % n), i * 360.0 / n - 90);
                if (kind == "blob") using (var ink = new SolidBrush(Color.FromArgb(102, PulseInk(m, false)))) g.FillPolygon(ink, pts);
                using (var pen = new Pen(Color.FromArgb(70, 0, 0, 0), 0.36f * e) { LineJoin = LineJoin.Round }) g.DrawPolygon(pen, pts); using (var pen = new Pen(Color.FromArgb(112, W), 0.22f * e) { LineJoin = LineJoin.Round }) g.DrawPolygon(pen, pts);
                int to = (int)(f * n); var done = pts.Take(to + 1).ToList(); if (to < n) { float x = f * n - to; done.Add(new PointF(Mix(pts[to].X, pts[to + 1].X, x), Mix(pts[to].Y, pts[to + 1].Y, x))); }
                if (done.Count > 1) using (var pen = new Pen(PulseInk(m, true), 0.3f * e) { LineJoin = LineJoin.Round, StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawLines(pen, done.ToArray());
            }
            var on = new RectangleF(cx - r, cy - r, 2 * r, 2 * r); Cover(g, m, on, r, 5.5f * e); if (!m.Playing) Paused(g, on, e);
        }

        // ───────────── the glow along an edge ─────────────

        const int GlowN = 240, GlowD = 20; static Bitmap glowPic; static readonly float[,] glowAt = new float[5, GlowN]; static bool glowMade;
        /// <summary>One small picture, made anew each time from five soft lights and stretched along the edge.</summary>
        static void Glow(Graphics g, MiniModel m, Size win, RectangleF b, float e)
        {
            if (!m.Aside) using (var catcher = new SolidBrush(Color.FromArgb(2, 0, 0, 0))) g.FillRectangle(catcher, b);
            float a = m.GlowA * m.Pill.Power / 60f; bool tall = PulseTall(m); string side = m.Pill.Side;
            if (a > 0.01f)
            {
                if (!glowMade) { glowMade = true; for (int i = 0; i < 5; i++) for (int x = 0; x < GlowN; x++) { double d = ((x + 0.5) / GlowN - (i + 0.5) / 5) / 0.115; glowAt[i, x] = (float)Math.Exp(-d * d / 2); } }
                var col = new[] { m.C1, m.C2, m.C3, m.C1, m.C2 }; var dep = new float[5, GlowD];
                for (int i = 0; i < 5; i++)
                {
                    if (i % 3 == 1) col[i] = Blend(col[i], m.C1, 0.35f); // the darkest color alone hardly glows
                    float z = 0.45f + 0.35f * Sway(i * 2, m.T * 0.35) * (0.5f + (float)m.Level) + 0.35f * m.Beat * (i % 2 == 0 ? 1 : 0.6f), h = (0.45f + z * 0.75f) * 0.55f;
                    for (int y = 0; y < GlowD; y++) { double d = (y + 0.5) / GlowD / h; dep[i, y] = Math.Min(1, a * 0.9f * z * 1.25f) * (float)Math.Exp(-d * d) * (1 - (float)y / GlowD); }
                }
                if (glowPic == null) glowPic = new Bitmap(GlowN, GlowD, PixelFormat.Format32bppPArgb);
                var px = new int[GlowN * GlowD]; bool flip = side == "b" || side == "r"; // the row nearest the screen's edge
                for (int y = 0; y < GlowD; y++) for (int x = 0; x < GlowN; x++)
                {
                    float no = 1, sum = 0.0001f, r = 0, gr = 0, bl = 0; for (int i = 0; i < 5; i++) { float w = glowAt[i, x] * dep[i, y]; no *= 1 - w; sum += w; r += col[i].R * w; gr += col[i].G * w; bl += col[i].B * w; }
                    float al = 1 - no, k = al / sum; int A1 = (int)(al * 255 + 0.5f); px[(flip ? GlowD - 1 - y : y) * GlowN + x] = A1 << 24 | Math.Min(A1, (int)(r * k)) << 16 | Math.Min(A1, (int)(gr * k)) << 8 | Math.Min(A1, (int)(bl * k));
                }
                var bits = glowPic.LockBits(new Rectangle(0, 0, GlowN, GlowD), ImageLockMode.WriteOnly, PixelFormat.Format32bppPArgb); for (int y = 0; y < GlowD; y++) System.Runtime.InteropServices.Marshal.Copy(px, y * GlowN, new IntPtr(bits.Scan0.ToInt64() + y * bits.Stride), GlowN); glowPic.UnlockBits(bits);
                float deep = 6 * e; var q = g.InterpolationMode; g.InterpolationMode = InterpolationMode.Bilinear; var keep = g.Save();
                if (tall) { g.TranslateTransform(side == "l" ? 0 : win.Width - deep, 0); g.MultiplyTransform(new Matrix(0, 1, 1, 0, 0, 0)); } else g.TranslateTransform(b.X, side == "b" ? b.Bottom - deep : b.Y); // lying on its side: across becomes down
                using (var at = new ImageAttributes()) { at.SetWrapMode(WrapMode.TileFlipXY); g.DrawImage(glowPic, new Rectangle(0, 0, tall ? win.Height : (int)Math.Ceiling(b.Width), (int)Math.Ceiling(deep)), 0, 0, GlowN, GlowD, GraphicsUnit.Pixel, at); }
                g.Restore(keep); g.InterpolationMode = q;
            }
            if (m.Aside || m.Dur <= 0) return;
            float f = ArcFrac(m), len = 3.4f * e, thin = 0.32f * e, al2 = m.PulseO > 0.05f || m.Near ? 0.95f : m.GlowA > 0.05f ? 0.8f : 0.25f, mid = tall ? Mix(b.Bottom - 2 * e, b.Y + 2 * e, f) : Mix(b.X + 2 * e, b.Right - 2 * e, f);
            var dot = tall ? new RectangleF(side == "l" ? b.X + 0.24f * e : b.Right - 0.56f * e, mid - len / 2, thin, len) : new RectangleF(mid - len / 2, side == "t" ? b.Y + 0.24f * e : b.Bottom - 0.56f * e, len, thin);
            using (var p = Round(RectangleF.Inflate(dot, 0.12f * e, 0.12f * e), 0.28f * e)) using (var k = new SolidBrush(Color.FromArgb((int)(90 * al2), 0, 0, 0))) g.FillPath(k, p); using (var p = Round(dot, thin / 2)) using (var k = new SolidBrush(Color.FromArgb((int)(255 * al2), W))) g.FillPath(k, p);
        }

        // ───────────── two needles ─────────────

        internal static RectangleF VuFace(MiniModel m, int i, float e) { var b = m.PulseB; float w = (b.Width - 1.55f * e) / 2; return new RectangleF(b.X + 0.55f * e + i * (w + 0.45f * e), b.Y + 0.55f * e, w, 6.1f * e); }
        /// <summary>The needle's pivot, and the size of one unit of its face (a face is 120 × 72 of them).</summary>
        internal static PointF VuPivot(RectangleF f, out float u) { u = Math.Min(f.Width / 120, f.Height / 72); return new PointF(f.X + f.Width / 2, f.Y + f.Height / 2 + (78 - 36) * u); }
        static void Meters(Graphics g, MiniModel m, List<MiniZone> z, Size win, RectangleF b, float e)
        {
            Layer(g, z, "vu" + SongKey(m) + m.Pill.Key + m.Like + m.Repeat + (m.Sleep > 0) + m.VolOpen + (int)m.Dur + m.Took + m.Drag, Rectangle.Round(RectangleF.Inflate(b, 0.6f * e, 0.6f * e)), 1, (a, y) => VuBase(a, m, y, b, e));
            PulseClock(g, m, new RectangleF(b.X, b.Y + 6.95f * e, b.Width - 0.9f * e, 1.5f * e), e, 1);
            for (int i = 0; i < 2; i++)
            {
                var f = VuFace(m, i, e); float u; var c = VuPivot(f, out u); double a = i == 0 ? -50 + 100 * Math.Max(-0.03, Math.Min(1.04, m.Vu)) : -48 + 96 * ArcFrac(m); var keep = g.Save(); g.SetClip(f, CombineMode.Intersect);
                using (var p = Round(f, 0.45f * e)) { float glow = m.Alive * (0.16f + 0.2f * m.Beat); using (var q = new LinearGradientBrush(new RectangleF(f.X, f.Y - 1, f.Width, f.Height + 2), Color.FromArgb(0, 255, 157, 46), Color.FromArgb((int)(255 * glow), 255, 183, 77), 90f)) g.FillPath(q, p); }
                var tip = OnArc(c, 65 * u, a - 90); var dark = m.Pill.Dial == "cream" ? Color.FromArgb(0x2A, 0x23, 0x22) : m.Pill.Dial == "black" ? Color.FromArgb(0xF3, 0xEE, 0xE6) : W;
                using (var pen = new Pen(Color.FromArgb(60, 0, 0, 0), 1.9f * u)) g.DrawLine(pen, c.X + 1.6f * u, c.Y + 1.6f * u, tip.X + 1.6f * u, tip.Y + 1.6f * u); using (var pen = new Pen(i == 0 ? dark : Color.FromArgb(0xD2, 0x38, 0x2A), 1.8f * u)) g.DrawLine(pen, c, tip);
                using (var q = new SolidBrush(Color.FromArgb(0x1A, 0x17, 0x1D))) g.FillEllipse(q, c.X - 13 * u, c.Y - 13 * u, 26 * u, 26 * u);
                using (var p = new GraphicsPath()) using (var q = new LinearGradientBrush(new RectangleF(f.X, f.Y - 1, f.Width, f.Height * 0.62f), Color.FromArgb(64, W), Color.FromArgb(0, W), 90f)) { p.AddPolygon(new[] { f.Location, new PointF(f.Right, f.Y), new PointF(f.X + f.Width * 0.62f, f.Y + f.Height * 0.58f), new PointF(f.X, f.Y + f.Height * 0.4f) }); g.FillPath(q, p); }
                g.Restore(keep);
            }
        }
        static void VuBase(Graphics g, MiniModel m, List<MiniZone> z, RectangleF b, float e)
        {
            Shadow(g, b, 0.9f * e, 0.5f * e, 0.12f * e); string body = m.Pill.Body, face = m.Pill.Dial;
            using (var p = Round(b, 0.9f * e))
            {
                if (body == "wood")
                {
                    using (var q = new LinearGradientBrush(RectangleF.Inflate(b, 1, 1), Color.FromArgb(0x7A, 0x4A, 0x2A), Color.FromArgb(0x57, 0x30, 0x19), 90f)) g.FillPath(q, p); var keep = g.Save(); g.SetClip(b);
                    using (var d = new Pen(Color.FromArgb(34, 0, 0, 0), 1.2f)) using (var l = new Pen(Color.FromArgb(18, W), 1.2f)) for (float y = b.Y + 0.35f * e; y < b.Bottom; y += 0.62f * e) { float w = 0.22f * e * (float)Math.Sin(y * 0.7); g.DrawBezier(d, b.X, y, b.X + b.Width * 0.3f, y + w, b.X + b.Width * 0.6f, y - w * 2, b.Right, y + w); g.DrawBezier(l, b.X, y + 0.25f * e, b.X + b.Width * 0.4f, y + 0.25f * e - w, b.X + b.Width * 0.7f, y + 0.25f * e + w, b.Right, y + 0.25f * e); }
                    g.Restore(keep);
                }
                else using (var q = new SolidBrush(body == "cover" ? Blend(m.C2, Color.Black, 0.3f) : Color.FromArgb(0x26, 0x22, 0x2B))) g.FillPath(q, p);
                Edge(g, p, e);
            }
            for (int i = 0; i < 2; i++)
            {
                var f = VuFace(m, i, e); float u; var c = VuPivot(f, out u); var back = face == "cream" ? Color.FromArgb(0xEF, 0xE2, 0xC0) : face == "black" ? Color.FromArgb(0x15, 0x13, 0x1A) : Shade(m.C1); var ink = face == "cream" ? Color.FromArgb(0x2A, 0x23, 0x22) : face == "black" ? Color.FromArgb(0xF3, 0xEE, 0xE6) : W; var red = face == "cream" ? Color.FromArgb(0xD2, 0x38, 0x2A) : Color.FromArgb(0xFF, 0x6A, 0x58);
                using (var p = Round(f, 0.45f * e)) { using (var q = new SolidBrush(back)) g.FillPath(q, p); using (var pen = new Pen(Color.FromArgb(110, 0, 0, 0), 0.12f * e)) g.DrawPath(pen, p); }
                for (int k = 0; k <= 20; k++) { double a = -48 + 96.0 * k / 20 - 90; using (var pen = new Pen(i == 0 && k > 14 ? red : ink, (k % 5 == 0 ? 2 : 1.2f) * u)) g.DrawLine(pen, OnArc(c, 56 * u, a), OnArc(c, (k % 5 == 0 ? 65 : 61) * u, a)); }
                if (i == 0) Along(g, c, 56 * u, 19.2f - 90, 48 - 90, red, 3 * u, false);
                Action<string, double, Color> say = (t, a, col) => { var p = OnArc(c, (Math.Abs(a) > 30 ? 75 : 71) * u, a - 90); float w = (Math.Abs(a) > 30 ? 20 : 34) * u; Text(g, t, 't', 8.6f * u, FontStyle.Regular, col, new RectangleF(Math.Max(f.X + 2 * u, Math.Min(f.Right - w - 2 * u, p.X - w / 2)), p.Y - (Math.Abs(a) > 30 ? 9 : 5) * u, w, 10 * u), StringAlignment.Center); };
                if (i == 0) { say("\u221220", -44, ink); say("\u22127", -5, ink); say("0", 19, red); say("+3", 44, red); }
                else
                {
                    double min = m.Dur / 60, step = new[] { 1.0, 2, 5, 10, 20, 30, 60, 120 }.FirstOrDefault(x => min / x <= 4.2); if (step <= 0) step = Math.Max(1, Math.Round(min / 3)); say("0", -45, ink);
                    for (int k = 1; k * step < min * 0.82; k++) say((k * step).ToString(), -48 + 96 * k * step / min, ink); if (m.Dur > 0) say(Time(m.Dur), 43, ink);
                }
                Text(g, Lang.T(i == 0 ? "SOUND" : "MINUTES"), 't', 8.6f * u, FontStyle.Bold, ink, new RectangleF(f.X, c.Y - 33 * u, f.Width, 10 * u), StringAlignment.Center);
                if (i == 1) z.Add(new MiniZone { R = f, Op = "pmin", Tip = "Pull the needle to wind" });
            }
            PulseName(g, m, new RectangleF(b.X + 0.9f * e, b.Y + 6.95f * e, b.Width - 1.8f * e, 1.5f * e), e, true); PulseKeys(g, m, z, e);
        }
    }
}
