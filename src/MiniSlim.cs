using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Linq;

namespace Sidearm
{
    internal sealed partial class MiniModel
    {
        public bool Right;                         // the ear: which side of the screen it's on
        public float Pull = -1, FromW = -1;        // the ear's width under the finger, and where it was let go, in em; -1 = no
        public float HideK;                        // left alone: 1 = a thin line, a sliver or dimmed
        public bool Run; public double Clock;      // long names run back and forth; Clock is what they run by, in seconds
        public float FlipX;                        // the strip's covers, pulled sideways, in pixels
        public float Past;                         // the tape, pulled past its end: seconds
        public float[] Heard; public float Loudest; // how loud each part of this song was, as far as it has been heard
        /// <summary>The players that open in steps and share their buttons, queue and lyrics.</summary>
        public bool Steps { get { return Look == "island" || Look == "strip" || Look == "ear" || Look == "cas" || Look == "subs" || Look == "compact" || Look == "tab" || Look == "hud" || Look == "pulse"; } }
    }

    /// <summary>
    /// 1.0: the strip and the ear, both Knight's picks of 25 December (mockups/strip.html, ear.html). The strip is a line of music, in
    /// seven forms; the ear looks out from the side of the screen and is pulled out by the finger. Their head stays where it is and the rest grows
    /// from it, upward in the lower half of the screen. What's inside (buttons, lyrics, queue, the shelf) is the pill's. In em, 16 px at 100 %.
    /// </summary>
    internal static partial class MiniPaint
    {
        const float XtH = 2.8f, SlimPad = 0.2f;
        static bool Tall(MiniModel m) { return m.Pill.Form == "tape" || m.Pill.Form == "kar" || m.Pill.Form == "row" || m.Pill.Form == "live"; }
        internal static float SlimH(MiniModel m)
        {
            if (m.Look == "cas") return CasH(m, false);
            if (m.Look == "subs") return SubH(m);
            if (m.Look == "ear") return m.Pill.Out == "card" ? 8.2f : m.Pill.Out == "slim" ? 4.8f : 3.6f;
            return Tall(m) ? 5 : m.Pill.Form == "two" ? 4 : m.Pill.Form == "edge" ? 2.5f : 3.2f;
        }
        internal static float SlimW(MiniModel m, float e)
        {
            if (m.Look == "cas") return CasW(m);
            if (m.Look == "subs") return SubW(m);
            if (m.Look == "ear") return m.Pill.Out == "card" ? 24.4f : m.Pill.Out == "slim" ? 14.6f : 4.4f + SlimMain(m).Count * 2.6f;
            return m.Pill.Form == "edge" ? m.Wide / e : Math.Max(12, Math.Min(m.Pill.Wide, m.Wide / e - 1));
        }
        internal static float EarW(MiniModel m) { return m.Pill.Form == "full" ? SlimH(m) : SlimH(m) / 2; }
        static float PeekW(MiniModel m) { return m.Pill.Out == "card" ? 11.5f : 9.8f; }
        /// <summary>Whether there is a second row of buttons.</summary>
        internal static bool HasMore(MiniModel m) { return m.Look != "cas" && m.Look != "subs" && m.Look != "compact" && m.Look != "tab" && m.Look != "hud" && m.Look != "pulse" && (m.Look != "ear" || m.Pill.Out == "card"); }
        internal static int MainMax(MiniModel m) { return m.Look == "compact" && m.Pill.Form == "cube" ? m.Pill.Face : m.Look == "cas" || m.Look == "subs" || m.Look == "hud" || m.Look == "pulse" ? PillStyle.CasTop : m.Look == "ear" && m.Pill.Out == "slim" ? 4 : 5; }
        static List<string> SlimMain(MiniModel m) { return m.Look == "cas" ? m.Pill.Main.Where(k => k != "vol" || m.Pill.Form == "cas").ToList() : m.Pill.Main.Take(MainMax(m)).ToList(); }
        /// <summary>The furthest it opens.</summary>
        internal static int TopPh(MiniModel m) { return m.Look == "hud" || m.Look == "pulse" ? 0 : m.Look == "tab" ? 1 : m.Look == "compact" && m.Pill.Form != "show" && m.Pill.Form != "tick" ? 0 : m.Look == "ear" && m.Pill.Out == "keys" ? 1 : 2; }
        internal static float SlimPh(MiniModel m, int ph)
        {
            if (m.Look == "cas") return CasH(m, ph == 2);
            if (m.Look == "subs") return SubFull(m, ph);
            float h = SlimH(m); if (ph == 0) return h;
            if (m.Look == "strip") return ph == 1 ? h + XtH : h + 17.4f; // 1 = while the buttons are changed
            return ph == 1 || m.Pill.Out == "keys" ? h + (HasMore(m) ? XtH : 0) : h + (HasMore(m) ? 17.4f : 14.4f);
        }
        static float EarAt(MiniModel m, int ph) { return ph > 0 ? SlimW(m, 1) : Mix(EarW(m) + PeekW(m) * m.WideK, m.Pill.Idle == "hide" ? 0.75f : EarW(m) + PeekW(m) * m.WideK, Ease(m.HideK)); }

        internal static Size SlimWindow(MiniModel m, double scale)
        {
            if (m.Look == "subs") return SubsWindow(m, scale);
            if (m.Look == "compact") return CmpWindow(m, scale);
            if (m.Look == "tab") return MarkWindow(m, scale);
            float e = Em(m, scale), h = Math.Max(SlimPh(m, 2), SlimPh(m, 1) + 11.4f) + 2 * SlimPad;
            if (m.Look == "cas") return new Size((int)Math.Ceiling((25 + 2 * CasPad) * e), (int)Math.Ceiling((SlimPh(m, 1) + 11.4f + CasPad) * e)); // side B, and side A with the shelf
            float w = m.Look == "ear" ? 25.6f : m.Pill.Form == "edge" ? m.Wide / e : SlimW(m, e) + 2 * SlimPad;
            return new Size((int)Math.Ceiling(w * e), (int)Math.Ceiling(h * e));
        }
        /// <summary>The closed one, in pixels.</summary>
        internal static SizeF SlimClosed(MiniModel m, double scale) { float e = Em(m, scale); if (m.Look == "compact" || m.Look == "tab") { var c = m.Look == "tab" ? MarkSize(m) : CmpSize(m); return new SizeF(c.Width * e, c.Height * e); } return new SizeF((m.Look == "ear" ? EarW(m) : SlimW(m, e)) * e, SlimH(m) * e); }

        internal static RectangleF SlimRect(MiniModel m, Size win, double scale)
        {
            if (m.Look == "subs") return SubsRect(m, win, scale);
            if (m.Look == "compact") return CmpRect(m, scale);
            if (m.Look == "tab") return MarkRect(m, win, scale);
            if (m.Look == "hud") return ArcRect(m, win, scale); if (m.Look == "pulse") return m.PulseB;
            float e = Em(m, scale), k = Ease(m.PillK), full = SlimH(m) * e, yc = m.PillY * (float)scale, h = Mix(SlimPh(m, m.PhWas), SlimPh(m, m.Ph), k) * e;
            if (m.Look == "cas") h = Mix(SlimPh(m, m.PhWas), SlimPh(m, m.Ph), Ease(Math.Max(0, Math.Min(1, (m.PillK - 0.45f) / 0.55f)))) * e; // the paper unfolds once it has turned
            if (m.Look == "strip") h = Mix(h, 0.45f * e, Ease(m.HideK) * (1 - Mix(m.PhWas > 0 ? 1 : 0, m.Ph > 0 ? 1 : 0, k)));
            float y = m.PillUp ? yc + full - h : yc; y = Math.Max(0, Math.Min(win.Height - h, y));
            if (m.Look == "strip" || m.Look == "cas") return new RectangleF(m.PillX * (float)scale, y, SlimW(m, e) * e, h);
            float w = (m.Pull >= 0 ? m.Pull : Mix(m.FromW >= 0 ? m.FromW : EarAt(m, m.PhWas), EarAt(m, m.Ph), k)) * e;
            return new RectangleF(m.Right ? win.Width - w : 0, y, w, h);
        }
        static RectangleF HeadOf(MiniModel m, RectangleF r, float e) { float h = Math.Min(r.Height, SlimH(m) * e); return new RectangleF(r.X, m.PillUp ? r.Bottom - h : r.Y, r.Width, h); }
        /// <summary>The ear's inside doesn't move with its edge: it's laid out for the whole width from the side of the screen.</summary>
        static RectangleF InnerOf(MiniModel m, RectangleF r, float e) { if (m.Look != "ear") return r; float w = SlimW(m, e) * e; return new RectangleF(m.Right ? r.Right - w : r.X, r.Y, w, r.Height); }
        static RectangleF XtOf(MiniModel m, RectangleF r, float e)
        {
            var h = HeadOf(m, r, e); var i = InnerOf(m, r, e); float y = m.PillUp ? h.Y - (XtH - 0.15f) * e : h.Bottom + 0.15f * e;
            return new RectangleF(i.X + 0.6f * e, y, i.Width - 1.2f * e, 2.5f * e);
        }
        static RectangleF TabsOf(MiniModel m, RectangleF r, float e)
        {
            var h = HeadOf(m, r, e); var i = InnerOf(m, r, e); float x = HasMore(m) ? XtH * e : 0;
            return new RectangleF(i.X, m.PillUp ? h.Y - x - 3 * e : h.Bottom + x, i.Width, 3 * e);
        }
        static RectangleF SlimPage(MiniModel m, RectangleF r, float e)
        {
            var t = TabsOf(m, r, e);
            return m.PillUp ? RectangleF.FromLTRB(t.X, r.Y + 0.4f * e, t.Right, Math.Max(r.Y + 0.4f * e, t.Y - 0.1f * e)) : RectangleF.FromLTRB(t.X, t.Bottom + 0.1f * e, t.Right, Math.Max(t.Bottom + 0.1f * e, r.Bottom - 0.4f * e));
        }
        static float SlimPageEm(MiniModel m) { return m.Look == "vinyl" ? ListRows(m) * RowEm : m.Look == "compact" ? CmpPageEm(m) : m.Look == "tab" ? MarkPageEm(m) : m.Look == "cas" ? PaperH - 3.4f : m.Look == "subs" ? SubQueue - 0.4f : SlimPh(m, 2) - SlimH(m) - (HasMore(m) ? XtH : 0) - 3.5f; }

        // ───────────── the shape ─────────────

        static GraphicsPath Corners(RectangleF r, float tl, float tr, float br, float bl)
        {
            var p = new GraphicsPath(); float most = Math.Min(r.Width, r.Height);
            Action<float, float, float, float> arc = (x, y, rad, from) => { float d = 2 * Math.Min(rad, r.Height / 2); d = Math.Min(d, 2 * r.Width); if (d < 0.5f) p.AddLine(x, y, x, y); else p.AddArc(x == r.X ? x : x - d, y == r.Y ? y : y - d, d, d, from, 90); };
            if (most <= 0) { p.AddRectangle(r); return p; }
            arc(r.X, r.Y, tl, 180); arc(r.Right, r.Y, tr, 270); arc(r.Right, r.Bottom, br, 0); arc(r.X, r.Bottom, bl, 90);
            p.CloseFigure(); return p;
        }
        static GraphicsPath SlimPath(MiniModel m, RectangleF r, float e, float open)
        {
            float h = SlimH(m);
            if (m.Look == "ear")
            {
                float rr = m.Pill.Out == "card" ? 1.4f : 1, shut = Mix(m.Pill.Form == "half" ? h / 2 : rr, rr, Math.Min(1, m.WideK * 2)), rad = Mix(Mix(shut, m.Pill.Idle == "hide" ? 0.4f : shut, m.HideK), rr, Math.Min(1, open * 2)) * e;
                return m.Right ? Corners(r, rad, 0, 0, rad) : Corners(r, 0, rad, rad, 0);
            }
            if (m.Pill.Form == "edge") return m.PillUp ? Corners(r, open * e, open * e, 0, 0) : Corners(r, 0, 0, open * e, open * e);
            float a = m.Pill.Round == "round" ? Mix(h / 2, 1.6f, open) * e : m.Pill.Round == "soft" ? 0.9f * e : 0;
            return Round(r, Math.Min(a, r.Height / 2));
        }

        /// <summary>The song's cover on a part of the body: cut straight inside, round where the body is.</summary>
        static void CoverIn(Graphics g, MiniModel m, RectangleF c, GraphicsPath body, float alpha = 1)
        {
            var keep = g.Save(); g.SetClip(c, CombineMode.Intersect);
            if (m.Cover == null) using (var b = new LinearGradientBrush(RectangleF.Inflate(c, 1, 1), m.C1, m.C2, 50f)) g.FillPath(b, body);
            else
            {
                int px = Math.Max(8, (int)Math.Ceiling(c.Width));
                using (var b = new TextureBrush(CoverAt(m.Cover, px), WrapMode.TileFlipXY)) { b.TranslateTransform(c.X, c.Y); b.ScaleTransform(c.Width / px, c.Height / px); g.FillPath(b, body); }
            }
            g.Restore(keep);
        }
        static void PartOf(Graphics g, GraphicsPath body, RectangleF part, Brush b) { if (part.Width <= 0 || part.Height <= 0) return; var keep = g.Save(); g.SetClip(part, CombineMode.Intersect); g.FillPath(b, body); g.Restore(keep); }

        // ───────────── text that runs, words that fill ─────────────

        internal static bool Ran; // something ran back and forth in the last picture: it wants the next one soon
        /// <summary>A bold and a plain piece on one line. Too long, it runs back and forth (or ends in an ellipsis when the motion is calm).</summary>
        static void RunText(Graphics g, MiniModel m, string bold, string plain, float px, RectangleF r, FontStyle st2 = FontStyle.Regular, Color? ink = null)
        {
            var W1 = ink ?? W;
            float a = Wide(bold, 't', px, FontStyle.Bold), all = a + Wide(plain, 't', px, st2), over = all - r.Width;
            if (over <= 1 || !m.Run)
            {
                Text(g, bold, 't', px, FontStyle.Bold, W1, r);
                if (plain.Length > 0 && r.Width - a > 2 * px) Text(g, plain, 't', px, st2, Soft1, new RectangleF(r.X + a, r.Y, r.Width - a, r.Height));
                return;
            }
            Ran = true; over += 0.3f * px;
            double one = Math.Max(4, over / (px * 1.2)), t = m.Clock / one % 2; if (t > 1) t = 2 - t; t = Math.Max(0, Math.Min(1, (t - 0.18) / 0.64)); // it rests at both ends
            float x = r.X - over * (float)(t * t * (3 - 2 * t)); var keep = g.Save(); g.SetClip(r, CombineMode.Intersect);
            Text(g, bold, 't', px, FontStyle.Bold, W1, new RectangleF(x, r.Y, a + px * 3, r.Height)); if (plain.Length > 0) Text(g, plain, 't', px, st2, Soft1, new RectangleF(x + a, r.Y, all + px * 3, r.Height));
            g.Restore(keep);
        }

        /// <summary>How much of a line has been sung, 0-1: a long pause after it isn't part of it.</summary>
        internal static float SungOf(MiniModel m, int i)
        {
            if (i < 0 || i >= m.Lines.Count) return 0;
            double a = m.Lines[i].Key, b = i + 1 < m.Lines.Count ? m.Lines[i + 1].Key : a + 6, len = Math.Max(0.3, Math.Min(b - a, 1.2 + m.Lines[i].Value.Length * 0.13));
            return (float)Math.Max(0, Math.Min(1, (m.Pos + m.Offset - a) / len));
        }
        static void Sung(Graphics g, string t, float px, RectangleF r, float k, Color on, Color rest, StringAlignment al = StringAlignment.Near)
        {
            float w = Wide(t, 't', px, FontStyle.Bold); if (w > r.Width) px = Math.Max(px * 0.6f, px * r.Width / w); // shrinks before it's cut
            Text(g, t, 't', px, FontStyle.Bold, on, r, al, 0, len =>
            {
                float a = Math.Max(0.001f, Math.Min(0.997f, k)), b = Math.Min(0.999f, a + 0.05f); var c0 = D(on.A, k <= 0 ? rest : on); var c1 = D(rest.A, k >= 1 ? on : rest);
                return new LinearGradientBrush(new RectangleF(-2, -EM * 1.5f, len + 4, EM * 3), c0, c1, 0f) { InterpolationColors = new ColorBlend { Positions = new[] { 0, a, b, 1 }, Colors = new[] { c0, c0, c1, c1 } } };
            });
        }

        // ───────────── how loud the song is, as it was heard ─────────────

        /// <summary>A bar's height at a place in the song, 0-1; -1 = not heard yet.</summary>
        internal static float LoudAt(MiniModel m, double at)
        {
            if (m.Heard == null || m.Dur <= 0 || at < 0 || at >= m.Dur) return -1;
            float v = m.Heard[Math.Min(m.Heard.Length - 1, (int)(at / m.Dur * m.Heard.Length))]; return v <= 0 ? -1 : Math.Max(0.06f, v / Math.Max(0.05f, m.Loudest));
        }
        static float Made(MiniModel m, double f) // a shape of its own for a song nobody has listened to yet
        {
            int k = (m.Title.Length * 7 + (m.Title.Length > 0 ? m.Title[0] : 0)) % 13; double i = f * 110, v = 0.18 + 0.5 * Math.Pow(Math.Abs(Math.Sin(f * 9.4 + k * 2)), 2) + 0.3 * Math.Abs(Math.Sin(i * 2.3 + k) * Math.Cos(i * 0.7 + k * 3));
            return (float)Math.Min(0.95, v * Math.Min(1, Math.Min(f, 1 - f) * 9));
        }
        static void Sticks(Graphics g, List<RectangleF> a, Color c) { if (a.Count > 0) using (var b = new SolidBrush(D(c.A, c))) g.FillRectangles(b, a.ToArray()); }

        /// <summary>The tape: the song goes by under the needle, and the covers of its neighbors lie at its ends.</summary>
        static void Tape(Graphics g, MiniModel m, RectangleF r, float e)
        {
            float mid = r.X + r.Width / 2, pps = 9 * e / 16, past = Math.Max(-14, Math.Min(14, m.Past)), cy = r.Y + r.Height / 2, h = r.Height - 0.6f * e; Func<double, float> x = a => (float)(mid + (a - m.Pos - past) * pps);
            var keep = g.Save(); g.SetClip(r, CombineMode.Intersect);
            if (m.Dur > 0)
            {
                float x0 = Math.Max(r.X, x(0)), x1 = Math.Min(r.Right, x(m.Dur)); using (var b = new SolidBrush(D(88, Color.Black))) if (x1 > x0) g.FillRectangle(b, x0, r.Y + 0.15f * e, x1 - x0, r.Height - 0.3f * e);
                var old = new List<RectangleF>(); var yet = new List<RectangleF>(); double from = Math.Max(0, Math.Floor((m.Pos + past - r.Width / 2 / pps - 1) * 2) / 2), to = Math.Min(m.Dur, m.Pos + past + r.Width / 2 / pps + 1);
                for (double a = from; a < to; a += 0.5) { float v = LoudAt(m, a), bh = v < 0 ? 0.14f * e : Math.Max(0.14f * e, v * h); (a < m.Pos ? old : yet).Add(new RectangleF(x(a) - 0.08f * e, cy - bh / 2, 0.16f * e, bh)); }
                Sticks(g, old, m.C3); Sticks(g, yet, Color.FromArgb(165, W));
                var ticks = new List<RectangleF>(); foreach (var l in m.Lines) if (l.Key - m.Offset > from && l.Key - m.Offset < to) ticks.Add(new RectangleF(x(l.Key - m.Offset), r.Y + 0.15f * e, Math.Max(1, 0.09f * e), 0.32f * e)); // where a line of the words begins
                Sticks(g, ticks, Color.FromArgb(190, W));
                int now = m.Queue.FindIndex(q => q.Now); float side = r.Height - 0.4f * e;
                for (int d = -1; d <= 1; d += 2)
                {
                    float px = d < 0 ? x(0) - side - 0.35f * e : x(m.Dur) + 0.35f * e; int i = now + d; if (px > r.Right || px + side < r.X || now < 0 || i < 0 || i >= m.Queue.Count) continue;
                    Thumb(g, m.Queue[i], new RectangleF(px, r.Y + 0.2f * e, side, side), 0.35f * e);
                }
            }
            g.Restore(keep);
            using (var b = new SolidBrush(D(255, W))) { g.FillRectangle(b, mid - 0.06f * e, r.Y, 0.12f * e, r.Height); g.FillPolygon(b, new[] { P(mid - 0.32f * e, r.Y), P(mid + 0.32f * e, r.Y), P(mid, r.Y + 0.4f * e) }); }
        }
        static void Thumb(Graphics g, MiniSong q, RectangleF pic, float rad)
        {
            using (var p = Round(pic, rad))
                if (q.Pic == null) using (var b = new SolidBrush(D(50, W))) g.FillPath(b, p);
                else using (var b = new TextureBrush(q.Pic, WrapMode.TileFlipXY)) { float k = pic.Height / q.Pic.Height; b.TranslateTransform(pic.X, pic.Y); b.ScaleTransform(k, k); g.FillPath(b, p); }
        }

        /// <summary>The live one: a bar for every bit of the song, as loud as it was heard; what's to come is dots.</summary>
        static void Live(Graphics g, MiniModel m, RectangleF r, float e)
        {
            int n = Math.Max(8, (int)((r.Width - e) / (0.31f * e))), at = m.Dur > 0 ? (int)(m.Frac * n) : 0; float step = (r.Width - e) / n, cy = r.Y + r.Height / 2, h = r.Height - 0.5f * e, dot = 0.18f * e;
            var old = new List<RectangleF>(); var yet = new List<RectangleF>();
            for (int i = 0; i < n; i++)
            {
                float v = LoudAt(m, (i + 0.5) / n * m.Dur), y = i == at ? Mix(0.2f, 1, (float)Math.Min(1, m.Level * 1.2)) * h : v < 0 ? dot : Math.Max(dot, v * h);
                if (m.Playing && i < at && at - i < 7) y = Math.Min(h, y + (float)m.Level * (7 - at + i) * 0.07f * e);
                (i <= at ? old : yet).Add(new RectangleF(r.X + e / 2 + i * step, cy - y / 2, dot, y));
            }
            Sticks(g, old, m.C3); Sticks(g, yet, Color.FromArgb(130, W));
        }

        static void Wave(Graphics g, MiniModel m, RectangleF r, float e)
        {
            int n = (int)Math.Max(20, Math.Min(400, r.Width / (0.22f * e))); float step = r.Width / n, cy = r.Y + r.Height / 2; var old = new List<RectangleF>(); var yet = new List<RectangleF>();
            for (int i = 0; i < n; i++) { double f = (i + 0.5) / n; float v = LoudAt(m, f * m.Dur), y = Math.Max(0.1f, v < 0 ? Made(m, f) * 0.8f : v * 0.9f) * r.Height; (f <= m.Frac ? old : yet).Add(new RectangleF(r.X + i * step, cy - y / 2, Math.Max(1, step * 0.45f), y)); }
            Sticks(g, old, Color.FromArgb(130, m.C3)); Sticks(g, yet, Color.FromArgb(52, W));
        }

        /// <summary>The songs to come, one after another: click one, or pull the row to the left.</summary>
        static void NextCovers(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e)
        {
            int now = m.Queue.FindIndex(q => q.Now); float d = 2.1f * e, x = r.X + 0.5f * e + m.FlipX, y = r.Y + (r.Height - 0.25f * e - d) / 2;
            if (m.Queue.Count <= now + 1) { Text(g, Lang.T(m.Queue.Count > 0 ? "The last song of the queue" : m.Music ? "The queue is empty" : "The queue comes from YouTube Music"), 't', 0.84f * e, FontStyle.Regular, Soft1, new RectangleF(r.X + 0.7f * e, r.Y, r.Width - e, r.Height - 0.2f * e)); return; }
            var keep = g.Save(); g.SetClip(r, CombineMode.Intersect);
            for (int i = now + 1; i < m.Queue.Count && x < r.Right; i++, x += 2.5f * e)
            {
                if (x + d < r.X) continue;
                var c = new RectangleF(x, y, d, d); Thumb(g, m.Queue[i], c, 0.35f * e);
                if (m.Hot == z.Count) using (var p = Round(c, 0.35f * e)) using (var pen = new Pen(D(255, W), 0.12f * e)) g.DrawPath(pen, p);
                var hit = RectangleF.Intersect(c, r); if (hit.Width > 2) z.Add(new MiniZone { R = hit, Op = "nx:" + i, Tip = m.Queue[i].Title });
            }
            g.Restore(keep);
        }

        // ───────────── the look ─────────────

        static void SlimLook(Graphics g, MiniModel m, List<MiniZone> z, Size win, float s)
        {
            Ran = false;
            if (m.Look == "ear" && m.Pill.Idle == "dim" && m.HideK > 0.01f && m.Ph == 0)
            {
                // dimmed as one picture: drawn aside first
                var r = Rectangle.Ceiling(RectangleF.Inflate(SlimRect(m, win, s), 1, 1));
                using (var b = new Bitmap(Math.Max(1, r.Width), Math.Max(1, r.Height), System.Drawing.Imaging.PixelFormat.Format32bppPArgb))
                {
                    using (var q = Graphics.FromImage(b)) { q.SmoothingMode = SmoothingMode.AntiAlias; q.PixelOffsetMode = PixelOffsetMode.HighQuality; q.InterpolationMode = InterpolationMode.HighQualityBilinear; q.TranslateTransform(-r.X, -r.Y); SlimBody(q, m, z, win, s); }
                    using (var at = new System.Drawing.Imaging.ImageAttributes()) { at.SetColorMatrix(new System.Drawing.Imaging.ColorMatrix { Matrix33 = 1 - 0.62f * m.HideK }); g.DrawImage(b, r, 0, 0, r.Width, r.Height, GraphicsUnit.Pixel, at); }
                }
            }
            else SlimBody(g, m, z, win, s);
            float e = Em(m, s);
            if (m.Drag.Length > 0) InHand(g, m, e);
            if (m.Bub.Length > 0) Note(g, m, win, e);
        }

        static void SlimBody(Graphics g, MiniModel m, List<MiniZone> z, Size win, float s)
        {
            float e = Em(m, s), k = Ease(m.PillK); var r = SlimRect(m, win, s); bool still = m.PillK >= 1 && m.Pull < 0, ear = m.Look == "ear";
            float open = ear ? Math.Max(0, Math.Min(1, (r.Width / e - EarW(m)) / (SlimW(m, e) - EarW(m)))) : Mix(m.PhWas > 0 ? 1 : 0, m.Ph > 0 ? 1 : 0, k), two = Mix(m.PhWas == 2 ? 1 : 0, m.Ph == 2 ? 1 : 0, k);
            if (ear && m.Pull < 0 && m.Ph == 0 && m.PhWas == 0 && m.FromW < 0) open = 0; // widened for a new song, not opened
            using (var p = SlimPath(m, r, e, open))
            {
                Pane(g, m, win, p, r, ear || m.Pill.Form == "edge" ? 70 : 58);
                float gone = Ease(m.HideK) * (1 - open);
                if (!ear && gone > 0.98f)
                {
                    using (var b = new SolidBrush(Color.FromArgb(190, 8, 8, 10))) g.FillPath(b, p); using (var b = new SolidBrush(m.C3)) PartOf(g, p, new RectangleF(r.X, r.Y, (float)(r.Width * m.Frac), r.Height), b);
                    z.Add(new MiniZone { R = r, Op = "head", Tip = "" }); return;
                }
                var head = HeadOf(m, r, e); float was = see;
                if (ear) EarHead(g, m, z, r, head, p, e, open, still); else StripHead(g, m, z, head, p, e);
                if (gone > 0.02f && (!ear || m.Pill.Idle == "hide")) using (var b = new SolidBrush(Color.FromArgb((int)(255 * gone), ear ? m.C3 : Color.FromArgb(8, 8, 10)))) g.FillPath(b, p);
                if (r.Height > head.Height + 2)
                {
                    var keep = g.Save(); g.SetClip(r, CombineMode.Intersect);
                    see = was * Math.Min(1, open * 1.2f);
                    if (HasMore(m)) Row(g, m, z, m.Pill.More, XtOf(m, r, e), e, false);
                    if (two > 0.2f) { see = was * Math.Min(1, (two - 0.2f) / 0.8f); Tabs(g, m, z, TabsOf(m, r, e), e); Page(g, m, z, SlimPage(m, r, e), e); }
                    g.Restore(keep);
                }
                see = was;
                using (var pen = new Pen(Color.FromArgb(38, W), Math.Max(1, e / 16))) g.DrawPath(pen, p);
            }
            if (m.Edit && m.Ph == 1 && still)
            {
                float w = Math.Min(win.Width, (ear ? 24.4f : Math.Min(25, SlimW(m, e))) * e), h = (ShelfH(m) - 0.4f) * e; var i = InnerOf(m, r, e);
                Shelf(g, m, z, new RectangleF(ear ? m.Right ? win.Width - w : 0 : i.X + (i.Width - w) / 2, m.PillUp ? r.Y - 0.4f * e - h : r.Bottom + 0.4f * e, w, h), e);
            }
            if (!still) z.Clear();
            z.Add(new MiniZone { R = r, Op = "pill", Tip = "" });
        }

        // ───────────── the strip ─────────────

        static float KeyD(MiniModel m) { return m.Look == "strip" ? Tall(m) ? 2.2f : m.Pill.Form == "edge" ? 2.1f : 2.45f : m.Pill.Out == "slim" ? 2.15f : m.Pill.Out == "keys" ? 2.45f : 2.5f; }
        /// <summary>Where the main row stands.</summary>
        static RectangleF SlimRow(MiniModel m, RectangleF r, float e)
        {
            if (m.Look == "cas") return CasKeys(m, r, e);
            var h = HeadOf(m, r, e); int n = Math.Max(1, SlimMain(m).Count); float d = KeyD(m);
            if (m.Look == "strip") { float w = (n * (d + 0.1f) + 0.2f) * e, rh = Tall(m) ? 2.7f * e : h.Height; return new RectangleF(h.Right - w - (m.Pill.Form == "edge" ? 0.5f : 0.3f) * e, h.Y + (rh - (d + 0.1f) * e) / 2, w, (d + 0.1f) * e); }
            var i = Inside(m, r, e);
            if (m.Pill.Out == "card") return new RectangleF(i.X + 0.5f * e, h.Y + 3.35f * e, i.Width - 0.8f * e, 2.7f * e);
            return m.Pill.Out == "slim" ? new RectangleF(i.X + 0.3f * e, h.Y + 1.95f * e, i.Width - 0.6f * e, 2.2f * e) : new RectangleF(i.X + 0.2f * e, h.Y + (h.Height - 2.5f * e) / 2, i.Width - 0.4f * e, 2.5f * e);
        }
        static void Keys(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e)
        {
            var keys = SlimMain(m); float d = KeyD(m) * e, step = keys.Count > 1 ? (r.Width - d - 0.1f * e) / (keys.Count - 1) : 0;
            if (m.Edit) using (var p = Round(r, 0.7f * e)) using (var pen = new Pen(D(140, W), Math.Max(1, 0.09f * e)) { DashStyle = DashStyle.Dash }) g.DrawPath(pen, p);
            for (int i = 0; i < keys.Count; i++) Key1(g, m, z, keys[i], keys.Count == 1 ? r.X + r.Width / 2 : r.X + d / 2 + 0.05f * e + i * step, r.Y + r.Height / 2, d, e, keys[i] == "play");
        }

        static void StripHead(Graphics g, MiniModel m, List<MiniZone> z, RectangleF h, GraphicsPath body, float e)
        {
            string form = m.Pill.Form; bool edge = form == "edge", tall = Tall(m); float full = SlimH(m) * e; if (h.Height < full) h = new RectangleF(h.X, m.PillUp ? h.Bottom - full : h.Y, h.Width, full);
            float cw = edge ? 2.6f * e : full, song = edge ? h.X : h.X + cw, sw = h.Right - song, end = song + (float)m.Frac * sw;
            if (!tall && m.Dur > 0)
            {
                if (m.Pill.Seek == "bg")
                {
                    using (var b = new SolidBrush(D(165, Shade(m.C1)))) PartOf(g, body, RectangleF.FromLTRB(h.X, h.Y, end, h.Bottom), b);
                    using (var b = new SolidBrush(D(255, W))) PartOf(g, body, new RectangleF(end - 0.06f * e, h.Y, 0.12f * e, h.Height), b);
                }
                else if (m.Pill.Seek == "line")
                {
                    var l = new RectangleF(h.X, m.PillUp ? h.Y : h.Bottom - 0.22f * e, h.Width, 0.22f * e);
                    using (var b = new SolidBrush(D(66, W))) PartOf(g, body, l, b); using (var b = new SolidBrush(D(255, W))) PartOf(g, body, new RectangleF(l.X, l.Y, end - l.X, l.Height), b);
                }
                else Wave(g, m, new RectangleF(song, h.Y, sw, h.Height), e);
            }
            var c = edge ? new RectangleF(h.X + 0.5f * e, h.Y + 0.35f * e, 1.8f * e, 1.8f * e) : new RectangleF(h.X, h.Y, full, full);
            if (edge) Cover(g, m, c, 0.3f * e); else CoverIn(g, m, c, body);
            z.Add(new MiniZone { R = c, Op = "cover", Tip = "Drag to move" });
            var row = SlimRow(m, h, e); Keys(g, m, z, row, e);
            float x = h.X + cw + (tall ? 0.7f : edge ? 0.2f : 0.6f) * e, to = row.X - 0.3f * e, hh = tall ? 2.7f * e : h.Height;
            if (m.Pill.Time && m.Dur > 0) { to -= (m.Dur >= 3600 ? 4 : 3) * e; Text(g, "-" + Time(m.Dur - m.Pos), 'l', 0.84f * e, FontStyle.Regular, Soft1, new RectangleF(to, h.Y, row.X - 0.4f * e - to, hh), StringAlignment.Far); to -= 0.3f * e; }
            var tr = new RectangleF(x, h.Y, Math.Max(1, to - x), hh); string line = m.Line(m.LineAt), by = m.Artist.Length > 0 ? " \u00B7 " + m.Artist : "";
            if (tall) RunText(g, m, m.Title, by, 0.95f * e, tr);
            else if (form == "two")
            {
                var a = new RectangleF(tr.X, h.Y + 0.55f * e, tr.Width, 1.5f * e); var b = new RectangleF(tr.X, h.Y + 2.05f * e, tr.Width, 1.3f * e); string text = m.Pill.Text;
                RunText(g, m, m.Title, text == "both" ? by : "", e, a);
                Text(g, text == "name" || line.Length == 0 ? m.Artist : line, 't', 0.875f * e, text == "name" || line.Length == 0 ? FontStyle.Regular : FontStyle.Italic, text == "both" ? W : Soft1, b);
            }
            else if (m.Pill.Text == "name" || line.Length == 0) RunText(g, m, m.Title, by, 0.95f * e, tr);
            else RunText(g, m, m.Pill.Text == "both" ? m.Title : "", (m.Pill.Text == "both" ? " \u00B7 " : "") + line, 0.95f * e, tr);

            var lane = LaneOf(m, h, e);
            if (form == "tape") Tape(g, m, lane, e);
            else if (form == "live") Live(g, m, lane, e);
            else if (form == "row") NextCovers(g, m, z, lane, e);
            else if (form == "kar")
            {
                using (var pen = new Pen(D(30, W), Math.Max(1, e / 16))) g.DrawLine(pen, lane.X, lane.Y, lane.Right, lane.Y);
                int i = m.LineAt; string t = line.Length > 0 && line != "\u266A" ? line : m.Lines.Count == 0 ? Lang.T(m.Music ? "No timed lyrics for this song" : "Lyrics come from YouTube Music") : "";
                var lr = new RectangleF(lane.X + 0.7f * e, lane.Y, lane.Width - 1.4f * e, lane.Height - 0.2f * e);
                if (m.Lines.Count == 0) Text(g, t, 't', 0.875f * e, FontStyle.Regular, Soft1, lr);
                else if (t.Length > 0) Sung(g, t, 1.25f * e, lr, SungOf(m, i), W, Color.FromArgb(120, W));
                else { string soon = m.Line(i + 1); if (soon.Length > 0) Text(g, soon, 't', 1.1f * e, FontStyle.Italic, Color.FromArgb(130, W), lr); } // a pause: what comes next
            }
            if ((form == "kar" || form == "row") && m.Dur > 0) using (var b = new SolidBrush(D(255, m.C3))) PartOf(g, body, new RectangleF(song, h.Bottom - 0.2f * e, end - song, 0.2f * e), b);
            if (form == "row") z.Add(new MiniZone { R = lane, Op = "lane", Tip = "" });
            if (!edge && !m.Edit) { z.Add(new MiniZone { R = new RectangleF(h.Right - 0.45f * e, h.Y, 0.45f * e, h.Height), Op = "wide", Tip = "Pull for the width" }); if (m.Over) using (var b = new SolidBrush(D(150, W))) PartOf(g, body, new RectangleF(h.Right - 0.24f * e, h.Y + h.Height * 0.28f, 0.12f * e, h.Height * 0.44f), b); }
            z.Add(new MiniZone { R = h, Op = "head", Tip = "" });
        }
        /// <summary>The tall strip's lower half.</summary>
        internal static RectangleF LaneOf(MiniModel m, RectangleF head, float e) { return new RectangleF(head.X + 5 * e, head.Y + 2.7f * e, head.Width - 5 * e, 2.3f * e); }

        // ───────────── the ear ─────────────

        /// <summary>Beside the cover.</summary>
        static RectangleF Inside(MiniModel m, RectangleF r, float e) { var i = InnerOf(m, r, e); float h = SlimH(m) * e; return new RectangleF(m.Right ? i.X : i.X + h, r.Y, i.Width - h, r.Height); }

        static void EarHead(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, RectangleF h, GraphicsPath body, float e, float open, bool still)
        {
            float full = SlimH(m) * e, ew = EarW(m) * e, tuck = m.Pill.Form == "full" ? 0 : full / 2 * (1 - open), was = see; bool R = m.Right;
            var c = new RectangleF(R ? r.Right - full + tuck : r.X - tuck, h.Y, full, full); CoverIn(g, m, c, body);
            if (open > 0.05f)
            {
                see = was * Math.Min(1, open);
                z.Add(new MiniZone { R = c, Op = "cover", Tip = "Drag to move" });
                var i = Inside(m, r, e); var keep = g.Save(); g.SetClip(r, CombineMode.Intersect);
                if (m.Pill.Out == "card")
                {
                    float x = i.X + 0.8f * e, w = i.Width - 3.4f * e, cx = i.Right - 1.6f * e, cy = h.Y + 1.75f * e;
                    if (m.Hot == z.Count) using (var b = new SolidBrush(D(56, W))) g.FillEllipse(b, cx - 1.1f * e, cy - 1.1f * e, 2.2f * e, 2.2f * e);
                    Icon(g, (m.Ph == 2) != m.PillUp ? "up" : "down", new RectangleF(cx - 0.7f * e, cy - 0.7f * e, 1.4f * e, 1.4f * e), W);
                    z.Add(new MiniZone { R = new RectangleF(cx - 1.1f * e, cy - 1.1f * e, 2.2f * e, 2.2f * e), Op = m.Ph == 2 ? "less" : "more", Tip = m.Ph == 2 ? "Fold up" : "Lyrics and the queue" });
                    RunText(g, m, m.Title, "", 1.05f * e, new RectangleF(x, h.Y + 0.55f * e, w, 1.4f * e)); Text(g, m.Artist, 't', 0.875f * e, FontStyle.Regular, Soft1, new RectangleF(x, h.Y + 1.9f * e, w, 1.2f * e));
                    Keys(g, m, z, SlimRow(m, r, e), e);
                    float side = m.Dur >= 3600 ? 3.4f * e : 2.6f * e, y = h.Y + 6.2f * e; var bar = new RectangleF(x + side, y + 0.75f * e, i.Width - 1.5f * e - 2 * side, 0.26f * e);
                    Text(g, Time(m.Pos), 'l', 0.8f * e, FontStyle.Regular, Soft1, new RectangleF(x, y, side, 1.75f * e)); Text(g, "-" + Time(m.Dur - m.Pos), 'l', 0.8f * e, FontStyle.Regular, Soft1, new RectangleF(bar.Right, y, side, 1.75f * e), StringAlignment.Far);
                    Bar(g, m, bar, W, Color.FromArgb(66, W), true); if (!m.Edit) z.Add(new MiniZone { R = new RectangleF(bar.X, y, bar.Width, 1.75f * e), Op = "seek", Tip = "" });
                }
                else
                {
                    if (m.Pill.Out == "slim") RunText(g, m, m.Title, "", 0.95f * e, new RectangleF(i.X + 0.7f * e, h.Y + 0.35f * e, i.Width - 1.4f * e, 1.5f * e));
                    Keys(g, m, z, SlimRow(m, r, e), e);
                    if (m.Pill.Out == "slim" && m.Dur > 0)
                    {
                        var l = new RectangleF(i.X, h.Bottom - 0.22f * e, i.Width, 0.22f * e);
                        using (var b = new SolidBrush(D(66, W))) PartOf(g, body, l, b); using (var b = new SolidBrush(D(255, W))) PartOf(g, body, new RectangleF(l.X, l.Y, (float)(l.Width * m.Frac), l.Height), b);
                        if (!m.Edit) z.Add(new MiniZone { R = new RectangleF(l.X, h.Bottom - 0.6f * e, l.Width, 0.6f * e), Op = "seek", Tip = "" });
                    }
                }
                g.Restore(keep); z.Add(new MiniZone { R = h, Op = "head", Tip = "" });
            }
            else
            {
                if (m.WideK > 0.02f)
                {
                    float pw = PeekW(m) * e; see = was * m.WideK; var t = new RectangleF((R ? r.Right - ew - pw : r.X + ew) + 0.8f * e, h.Y + h.Height / 2 - 1.35f * e, pw - 1.6f * e, 1.4f * e);
                    using (var b = new SolidBrush(Color.FromArgb(40, 0, 0, 0))) PartOf(g, body, RectangleF.FromLTRB(R ? r.X : r.X + ew, r.Y, R ? r.Right - ew : r.Right, r.Bottom), b);
                    if (r.Width > ew + 3 * e) { var keep = g.Save(); g.SetClip(r, CombineMode.Intersect); Text(g, m.Title, 't', e, FontStyle.Bold, W, t, R ? StringAlignment.Far : StringAlignment.Near); t.Y += 1.35f * e; Text(g, m.Artist, 't', 0.84f * e, FontStyle.Regular, Soft1, t, R ? StringAlignment.Far : StringAlignment.Near); g.Restore(keep); }
                }
            }
            if (open < 0.6f) { see = was * (1 - open / 0.6f) * (m.Pill.Idle == "hide" ? 1 - m.HideK : 1); EarFace(g, m, z, r, h, body, e, open, still); }
            see = was;
        }

        /// <summary>What's on the ear while it's closed: how far the song is, and one or two buttons.</summary>
        static void EarFace(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, RectangleF h, GraphicsPath body, float e, float open, bool still)
        {
            float ew = EarW(m) * e, x = m.Right ? r.Right - ew : r.X, f = (float)m.Frac; bool half = m.Pill.Form == "half"; var on = new RectangleF(x, h.Y, ew, h.Height);
            if (m.Pill.Seek == "fill" && m.Dur > 0)
            {
                float y = h.Y + (1 - f) * h.Height; using (var b = new SolidBrush(D(150, Color.FromArgb(12, 11, 16)))) PartOf(g, body, RectangleF.FromLTRB(on.X, h.Y, on.Right, y), b);
                using (var b = new SolidBrush(D(255, W))) PartOf(g, body, new RectangleF(on.X, y - 0.06f * e, on.Width, 0.12f * e), b);
            }
            else if (m.Pill.Seek == "line" && m.Dur > 0 && half && m.WideK < 0.05f)
            {
                var c = RectangleF.Inflate(new RectangleF(m.Right ? r.Right - ew : r.X - ew, h.Y, 2 * ew, h.Height), -0.17f * e, -0.17f * e);
                using (var pen = new Pen(D(80, W), 0.3f * e)) g.DrawArc(pen, c, m.Right ? 90 : 90, m.Right ? 180 : -180); if (f > 0.004f) using (var pen = new Pen(D(255, W), 0.3f * e)) g.DrawArc(pen, c, 90, (m.Right ? 180 : -180) * f);
            }
            else if (m.Pill.Seek == "line" && m.Dur > 0)
            {
                var l = new RectangleF(m.Right ? r.Right - ew : r.X + ew - 0.32f * e, h.Y, 0.32f * e, h.Height);
                using (var b = new SolidBrush(D(66, W))) PartOf(g, body, l, b); using (var b = new SolidBrush(D(255, W))) PartOf(g, body, new RectangleF(l.X, l.Bottom - l.Height * f, l.Width, l.Height * f), b);
            }
            var keys = m.Pill.End.Take(m.Pill.Out == "card" ? 2 : 1).ToList(); if (open > 0.05f && !still && m.Pull < 0 && m.Ph > 0) keys.Clear();
            float d = (m.Pill.Out == "card" ? half ? 2.7f : 2.9f : m.Pill.Out == "slim" ? half ? 1.8f : 2 : half ? 1.4f : 1.7f) * e, gap = 0.45f * e, cx = x + ew / 2 + (half ? m.Right ? 0.2f * e : -0.2f * e : m.Pill.Seek == "line" ? m.Right ? 0.12f * e : -0.12f * e : 0);
            bool wide = m.Pill.Form == "full", card = m.Pill.Out == "card"; float all = keys.Count * d + (keys.Count - 1) * gap;
            for (int i = 0; i < keys.Count; i++)
            {
                float kx = wide ? cx - all / 2 + d / 2 + i * (d + gap) : cx, ky = !card || half && true ? h.Y + h.Height / 2 + (wide ? 0 : -all / 2 + d / 2 + i * (d + gap)) : wide ? h.Bottom - 0.55f * e - d / 2 : h.Bottom - 0.55f * e - all + d / 2 + i * (d + gap);
                using (var b = new SolidBrush(D(205, Color.FromArgb(12, 11, 16)))) g.FillEllipse(b, kx - d / 2, ky - d / 2, d, d);
                Key1(g, m, z, keys[i], kx, ky, d, e);
            }
        }
    }
}
