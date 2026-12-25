using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Linq;

namespace Sidearm
{
    internal sealed partial class MiniModel
    {
        public string Press = "";                  // the cassette's key under the finger
        public float DropK = 1;                    // a new song: the next cassette drops in, 0-1
    }

    /// <summary>
    /// 1.0: the cassette, Knight's pick of 25 December (mockups/cassette.html): a bare cassette with keys, a pocket player with a volume wheel, or a
    /// deck with meters and a knob. The reels are turned by hand; side B is the paper card from the box, with the lyrics and the queue. It shares the
    /// buttons, pages and hand of the pill (MiniPillHand.cs): phase 0 is side A, 2 is side B, 1 is side A while its keys are changed. In em, 16 px at 100 %.
    /// </summary>
    internal static partial class MiniPaint
    {
        const float CasPad = 1.3f, PaperH = 12.2f;
        static readonly Color Paper = Color.FromArgb(0xF7, 0xF1, 0xE4), PaperInk = Color.FromArgb(0x2A, 0x23, 0x22), Red = Color.FromArgb(0xA8, 0x35, 0x2B), Dark = Color.FromArgb(0x17, 0x17, 0x1B);
        // what the lyrics and the queue are written with: white on the players, ink on the paper card
        static Color InkA = Color.White, InkB = Color.FromArgb(205, 255, 255, 255), Lit = Color.Empty;

        static float CasW(MiniModel m) { return m.Pill.Form == "cas" ? 18 : m.Pill.Form == "deck" ? 25 : 21; }
        static float CasInner(MiniModel m, bool b) { return b ? PaperH : m.Pill.Form == "play" ? 10.1f : 8.6f; }
        /// <summary>From the top to the tape, from the tape to the keys, the keys' height, and what's under them.</summary>
        static float[] CasGaps(MiniModel m) { return m.Pill.Form == "cas" ? new[] { 0.75f, 0.6f, 2.5f, 0.85f } : m.Pill.Form == "deck" ? new[] { 0.8f, 0.7f, 2.9f, 0.9f } : new[] { 0.9f, 0.7f, 2.9f, 1 }; }
        static float CasH(MiniModel m, bool b) { return CasInner(m, b) + CasGaps(m).Sum(); }
        static RectangleF CasKeys(MiniModel m, RectangleF r, float e)
        {
            var q = CasGaps(m); float left = m.Pill.Form == "cas" ? 1.35f : m.Pill.Form == "deck" ? 0.8f : 0.9f, right = m.Pill.Form == "play" ? 2.2f : left;
            return new RectangleF(r.X + left * e, r.Bottom - (q[2] + q[3]) * e, r.Width - (left + right) * e, q[2] * e);
        }
        /// <summary>Where the tape (or the paper) lies.</summary>
        static RectangleF CasDoor(MiniModel m, RectangleF r, float e)
        {
            var q = CasGaps(m); float x = m.Pill.Form == "play" ? 0.9f : 0.8f, w = m.Pill.Form == "play" ? 17.9f : CasW(m) - 1.6f;
            return new RectangleF(r.X + x * e, r.Y + q[0] * e, w * e, Math.Max(1, CasKeys(m, r, e).Y - q[1] * e - r.Y - q[0] * e));
        }
        static RectangleF CasTape(MiniModel m, RectangleF r, float e)
        {
            var d = CasDoor(m, r, e); if (m.Pill.Form == "cas") return d;
            if (m.Pill.Form == "deck") d.Width = 13.4f * e; return RectangleF.Inflate(d, -0.35f * e, -0.35f * e);
        }
        static RectangleF CasPage(MiniModel m, RectangleF r, float e) { var d = CasDoor(m, r, e); return RectangleF.FromLTRB(d.X, d.Y + 3.1f * e, d.Right, d.Bottom - 0.3f * e); }

        static Color[] ShellOf(MiniModel m)
        {
            switch (m.Pill.Shell)
            {
                case "tint": return new[] { Blend(m.C1, W, 0.1f), Blend(m.C1, Color.Black, 0.34f), W };
                case "clear": return new[] { Color.FromArgb(120, 255, 255, 255), Color.FromArgb(58, 255, 255, 255), W };
                case "cream": return new[] { Color.FromArgb(0xF7, 0xF0, 0xE1), Color.FromArgb(0xD2, 0xC7, 0xB1), PaperInk };
                case "red": return new[] { Color.FromArgb(0xD0, 0x48, 0x3D), Color.FromArgb(0x8C, 0x24, 0x1F), W };
                case "mint": return new[] { Color.FromArgb(0x8F, 0xD3, 0xB8), Color.FromArgb(0x4C, 0x9B, 0x80), Color.FromArgb(0x10, 0x26, 0x1D) };
                case "sun": return new[] { Color.FromArgb(0xF3, 0xC2, 0x4A), Color.FromArgb(0xCF, 0x8F, 0x1F), Color.FromArgb(0x2C, 0x1C, 0x04) };
            }
            return new[] { Color.FromArgb(0x3B, 0x3B, 0x45), Color.FromArgb(0x1D, 0x1D, 0x23), W };
        }
        static void Down(Graphics g, GraphicsPath p, RectangleF r, Color a, Color b) { using (var q = new LinearGradientBrush(RectangleF.Inflate(r, 1, 1), a, b, 90f)) g.FillPath(q, p); }

        static void CasLook(Graphics g, MiniModel m, List<MiniZone> z, Size win, float s)
        {
            float e = Em(m, s), k = m.PillK; var r = SlimRect(m, win, s); bool was = m.PhWas == 2, now = m.Ph == 2, turning = was != now && k < 1, b = turning && k < 0.5f ? was : now;
            float cos = turning ? (float)Math.Abs(Math.Cos(Math.PI * (k < 0.5f ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k)))) : 1; // faster and faster to the edge, slower and slower after it
            var keep = g.Save();
            if (turning) { float mid = r.X + r.Width / 2; g.TranslateTransform(mid, 0); g.ScaleTransform(Math.Max(0.02f, cos), 1); g.TranslateTransform(-mid, 0); }
            float rad = (m.Pill.Form == "cas" ? 0.9f : m.Pill.Form == "deck" ? 0.6f : 1.1f) * e;
            string key = "cas" + SongKey(m) + m.Pill.Key + m.Press + m.Edit + m.Drag + m.VolOpen + m.Volume + m.Sleep + m.Like + m.Repeat + b + m.PillUp + (m.Dur > 0) + r;
            Action<Graphics, List<MiniZone>> shell = (q, y) => { CasShell(q, m, r, rad, e, b); CasButtons(q, m, y, CasKeys(m, r, e), e); };
            var all = new Rectangle(0, 0, win.Width, win.Height); if (turning || m.PillK < 1) shell(g, z); else Layer(g, z, key, all, 1, shell);
            if (b) CasPaper(g, m, z, r, e); else CasFront(g, m, z, r, e, turning);
            if (turning) using (var p = Round(r, rad)) using (var q = new SolidBrush(Color.FromArgb((int)(120 * (1 - cos)), 0, 0, 0))) g.FillPath(q, p);
            g.Restore(keep);
            if (turning) z.Clear();
            else if (m.Over && !m.Edit)
            {
                var c = new RectangleF(r.Right - 1.5f * e, m.PillUp ? r.Y : r.Bottom - 1.5f * e, 1.5f * e, 1.5f * e); float d = 0.45f * e, x = r.Right - d, y = m.PillUp ? r.Y + d : r.Bottom - d, l = (m.PillUp ? 1 : -1) * 0.6f * e;
                using (var pen = new Pen(D(m.Hot == z.Count ? 255 : 150, ShellOf(m)[2]), 0.16f * e) { StartCap = LineCap.Round, EndCap = LineCap.Round, LineJoin = LineJoin.Round }) g.DrawLines(pen, new[] { P(x - 0.6f * e, y), P(x, y), P(x, y + l) });
                z.Add(new MiniZone { R = c, Op = "size", Tip = "Pull to resize" });
            }
            if (m.Edit && m.Ph == 1 && !turning)
            {
                float w = 25 * e, h = (ShelfH(m) - 0.4f) * e, x = Math.Max(0, Math.Min(win.Width - w, r.X + (r.Width - w) / 2));
                Shelf(g, m, z, new RectangleF(x, m.PillUp ? r.Y - 0.4f * e - h : r.Bottom + 0.4f * e, w, h), e);
            }
            z.Add(new MiniZone { R = r, Op = "pill", Tip = "" });
            if (m.Drag.Length > 0) InHand(g, m, e);
            if (m.Bub.Length > 0) Note(g, m, win, e);
        }

        static void CasShell(Graphics g, MiniModel m, RectangleF r, float rad, float e, bool b)
        {
            var c = ShellOf(m); Shadow(g, r, rad, 1.1f * e, 0.35f * e);
            using (var p = Round(r, rad))
            {
                if (m.Pill.Shell == "clear") { var old = g.CompositingMode; g.CompositingMode = CompositingMode.SourceCopy; using (var q = new SolidBrush(Color.FromArgb(1, 0, 0, 0))) g.FillPath(q, p); g.CompositingMode = old; } // the shadow doesn't show through it
                Down(g, p, r, c[0], c[1]);
                if (m.Pill.Form == "cas" && !b) // the thicker edge where a cassette opens to the head
                    using (var q = new SolidBrush(Color.FromArgb(38, 0, 0, 0))) { float x = r.X + e, w = r.Width - 2 * e, y = r.Bottom - 3.55f * e; g.FillPolygon(q, new[] { P(x + w * 0.03f, y), P(x + w * 0.97f, y), P(x + w, r.Bottom), P(x, r.Bottom) }); }
                using (var pen = new Pen(Color.FromArgb(52, W), Math.Max(1, e / 14))) g.DrawPath(pen, p);
            }
            if (m.Pill.Form == "cas")
                foreach (float x in new[] { r.X + 0.5f * e, r.Right - 0.5f * e }) foreach (float y in new[] { r.Y + 0.5f * e, r.Bottom - 0.5f * e })
                    {
                        using (var q = new SolidBrush(Color.FromArgb(0xC9, 0xC5, 0xCD))) g.FillEllipse(q, x - 0.28f * e, y - 0.28f * e, 0.56f * e, 0.56f * e);
                        using (var pen = new Pen(Color.FromArgb(150, 0, 0, 0), 0.1f * e)) g.DrawLine(pen, x - 0.17f * e, y + 0.17f * e, x + 0.17f * e, y - 0.17f * e);
                    }
            else if (!b) { var d = RectangleF.Inflate(CasTape(m, r, e), 0.35f * e, 0.35f * e); using (var p = Round(d, 0.7f * e)) using (var q = new SolidBrush(Color.FromArgb(86, 0, 0, 0))) g.FillPath(q, p); }
            if (m.Pill.Form == "play")
                using (var q = new SolidBrush(m.Playing ? Color.FromArgb(0xFF, 0x5A, 0x48) : Color.FromArgb(0x4A, 0x15, 0x12)))
                { float x = r.Right - 1.4f * e, y = r.Bottom - 2.5f * e; if (m.Playing) using (var h = new SolidBrush(Color.FromArgb(60, 0xFF, 0x5A, 0x48))) g.FillEllipse(h, x - 0.3f * e, y - 0.3f * e, 1.2f * e, 1.2f * e); g.FillEllipse(q, x, y, 0.6f * e, 0.6f * e); }
        }

        static void CasButtons(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e)
        {
            bool dark = m.Pill.DarkKeys; var on = ShellOf(m)[2];
            if (m.VolOpen && !m.Edit)
            {
                CasKey(g, m, z, "vol", new RectangleF(r.X, r.Y, 2.6f * e, r.Height), e);
                var bar = new RectangleF(r.X + 3.4f * e, r.Y + r.Height / 2 - 0.2f * e, r.Width - 6 * e, 0.4f * e); float x = bar.X + bar.Width * Math.Max(0, m.Volume) / 100f;
                using (var p = Round(bar, bar.Height)) using (var q = new SolidBrush(Color.FromArgb(110, 0, 0, 0))) g.FillPath(q, p);
                using (var p = Round(new RectangleF(bar.X, bar.Y, Math.Max(bar.Height, x - bar.X), bar.Height), bar.Height)) using (var q = new SolidBrush(on)) { g.FillPath(q, p); g.FillEllipse(q, x - 0.55f * e, r.Y + r.Height / 2 - 0.55f * e, 1.1f * e, 1.1f * e); }
                Text(g, Math.Max(0, m.Volume).ToString(), 'l', 0.95f * e, FontStyle.Bold, on, new RectangleF(bar.Right + 0.3f * e, r.Y, r.Right - bar.Right - 0.3f * e, r.Height), StringAlignment.Far);
                z.Add(new MiniZone { R = new RectangleF(bar.X, r.Y, bar.Width, r.Height), Op = "vol", Tip = "" }); return;
            }
            var keys = SlimMain(m); float gap = 0.32f * e, all = keys.Sum(k => k == "play" ? 1.35f : 1), one = (r.Width - gap * (keys.Count - 1)) / Math.Max(1, all), at = r.X;
            if (m.Edit) using (var p = Round(RectangleF.Inflate(r, 0.3f * e, 0.35f * e), 0.4f * e)) using (var pen = new Pen(Color.FromArgb(170, on), Math.Max(1, 0.09f * e)) { DashStyle = DashStyle.Dash }) g.DrawPath(pen, p);
            foreach (var k in keys) { float w = one * (k == "play" ? 1.35f : 1); CasKey(g, m, z, k, new RectangleF(at, r.Y, w, r.Height), e); at += w + gap; }
        }
        static void CasKey(Graphics g, MiniModel m, List<MiniZone> z, string k, RectangleF r, float e)
        {
            bool dark = m.Pill.DarkKeys, lit = k == "like" && m.Like || k == "repeat" && m.Repeat != "NONE" && m.Repeat != "" || k == "timer" && m.Sleep > 0 || k == "vol" && m.VolOpen;
            bool down = m.Press == k || lit || k == "play" && m.Playing || k == "flip" && m.Ph == 2, hot = m.Hot == z.Count; float was = see; if (m.Drag == k) see *= 0.25f;
            var top = new RectangleF(r.X, r.Y + (down ? 0.19f * e : 0), r.Width, r.Height); var foot = top; foot.Y = r.Y + 0.25f * e;
            using (var p = Round(foot, 0.4f * e)) using (var q = new SolidBrush(D(255, dark ? Color.FromArgb(0x12, 0x11, 0x16) : Color.FromArgb(0x8F, 0x89, 0x7C)))) g.FillPath(q, p);
            Color a = dark ? Color.FromArgb(0x4B, 0x49, 0x54) : Color.FromArgb(0xF8, 0xF3, 0xE8), b = dark ? Color.FromArgb(0x2C, 0x2A, 0x33) : Color.FromArgb(0xD6, 0xCF, 0xC0); if (down) a = b; if (hot && !down) { a = Blend(a, W, dark ? 0.12f : 0.6f); b = Blend(b, W, dark ? 0.08f : 0.3f); }
            using (var p = Round(top, 0.4f * e)) Down(g, p, top, D(255, a), D(255, b));
            var ink = !Works(m, k) ? dark ? Color.FromArgb(110, W) : Color.FromArgb(90, 0, 0, 0) : lit ? dark ? Color.FromArgb(0xFF, 0xB1, 0x4A) : Color.FromArgb(0xB3, 0x27, 0x1D) : dark ? W : Color.FromArgb(0x22, 0x1F, 0x22);
            KeyIcon(g, m, k, top.X + top.Width / 2, top.Y + top.Height / 2, Math.Min(top.Width * 0.8f, k == "back10" ? 1.65f * e : 1.4f * e), ink);
            if (m.Edit && k != "play" && m.Drag != k)
            {
                float q = 1.05f * e, bx = top.Right - q * 0.7f, by = top.Y - q * 0.35f; using (var w = new SolidBrush(W)) g.FillEllipse(w, bx, by, q, q); using (var pen = new Pen(Color.FromArgb(70, 0, 0, 0), 1)) g.DrawEllipse(pen, bx, by, q, q);
                Icon(g, "close", new RectangleF(bx + q * 0.2f, by + q * 0.2f, q * 0.6f, q * 0.6f), Color.FromArgb(0x11, 0x14, 0x16));
            }
            see = was; z.Add(new MiniZone { R = r, Op = "k:" + k, Tip = m.Edit ? k == "play" ? "" : "Click to take it out, drag to move it" : k == "prev" ? "Previous; hold to wind back" : k == "next" ? "Next; hold to wind on" : TipOf(k) });
        }

        /// <summary>The cassette without its reels and what's in its window.</summary>
        static void CasLabel(Graphics g, MiniModel m, RectangleF t, float e)
        {
            using (var p = Round(t, 0.6f * e))
            {
                var keep = g.Save(); g.SetClip(p); string how = m.Pill.Label; // a clip of a cached picture: its corners are smoothed below
                if (how == "cover") Cover(g, m, new RectangleF(t.X, t.Y - (t.Width - t.Height) / 2, t.Width, t.Width), 0);
                else using (var q = new SolidBrush(Paper)) g.FillRectangle(q, t);
                if (how == "paper") using (var pen = new Pen(Color.FromArgb(85, 0x7A, 0x9B, 0xD0), Math.Max(1, 0.07f * e))) for (float y = t.Y + 1.4f * e; y < t.Bottom; y += 1.4f * e) g.DrawLine(pen, t.X, y, t.Right, y);
                if (how == "stripe") { float y = t.Y + t.Height * 0.44f; foreach (var c in new[] { Tuple.Create(m.C1, 0.14f), Tuple.Create(m.C3, 0.14f), Tuple.Create(m.C2, 0.3f) }) { using (var q = new SolidBrush(c.Item1)) g.FillRectangle(q, t.X, y, t.Width, t.Height * c.Item2); y += t.Height * c.Item2; } }
                g.Restore(keep);
            }
            var st = new RectangleF(t.X + 0.5f * e, t.Y + 0.45f * e, t.Width - e, 1.9f * e); bool deck = m.Pill.Form == "deck";
            if (m.Pill.Label == "cover") using (var p = Round(st, 0.3f * e)) using (var q = new SolidBrush(Paper)) g.FillPath(q, p);
            Text(g, "A", 't', e, FontStyle.Bold, Red, new RectangleF(st.X + 0.5f * e, st.Y, 1.2f * e, st.Height));
            float x = st.X + 1.7f * e, w = st.Right - 0.4f * e - x, tw = Math.Min(w, Wide(m.Title, 't', 1.05f * e, FontStyle.Bold) + 0.6f * e); if (!deck && m.Artist.Length > 0 && w - tw < 3 * e) tw = w; // the artist only where it fits
            Text(g, m.Title, 't', 1.05f * e, FontStyle.Bold, PaperInk, new RectangleF(x, st.Y, tw, st.Height)); if (!deck && w > tw) Text(g, m.Artist, 't', 0.85f * e, FontStyle.Italic, Color.FromArgb(185, PaperInk), new RectangleF(x + tw, st.Y, w - tw, st.Height));
            var wi = CasWindow(m, t, e); using (var p = Round(wi, wi.Height / 2)) using (var q = new SolidBrush(Color.FromArgb(m.Pill.Shell == "clear" ? 165 : 242, Dark))) g.FillPath(q, p);
        }
        static RectangleF CasWindow(MiniModel m, RectangleF t, float e) { float h = (m.Pill.Form == "deck" ? 4.4f : 4.8f) * e; return new RectangleF(t.X + t.Width * 0.08f, t.Bottom - 0.75f * e - h, t.Width * 0.84f, h); }

        static void Reel(Graphics g, MiniModel m, float cx, float cy, float rad, double full)
        {
            float r = rad * (float)Math.Sqrt(0.36 + 0.6 * full), hub = rad * 0.52f;
            using (var b = new SolidBrush(Color.FromArgb(0x5A, 0x3A, 0x2D))) g.FillEllipse(b, cx - r, cy - r, 2 * r, 2 * r);
            using (var b = new SolidBrush(Color.FromArgb(0xF3, 0xEC, 0xDF))) g.FillEllipse(b, cx - hub, cy - hub, 2 * hub, 2 * hub);
            using (var b = new SolidBrush(Dark)) { for (int i = 0; i < 3; i++) g.FillPie(b, cx - hub, cy - hub, 2 * hub, 2 * hub, m.Spin + i * 120, 34); float h = hub * 0.36f; g.FillEllipse(b, cx - h, cy - h, 2 * h, 2 * h); }
        }

        static void CasFront(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e, bool turning)
        {
            var t = CasTape(m, r, e); var on = ShellOf(m)[2]; float drop = (1 - Ease(m.DropK)) * -t.Height * 1.05f; var keep = g.Save();
            if (drop != 0) { g.SetClip(RectangleF.Inflate(t, 0.35f * e, 0.35f * e), CombineMode.Intersect); g.TranslateTransform(0, drop); }
            var box = Rectangle.Ceiling(RectangleF.Inflate(t, 1, 1)); box.Location = new Point((int)Math.Floor(t.X) - 1, (int)Math.Floor(t.Y) - 1); box.Width += 2; box.Height += 2;
            if (turning) CasLabel(g, m, t, e); else Layer(g, z, "caslb" + m.Title + "\n" + m.Artist + ArtKey(m) + m.Pill.Form + m.Pill.Label + m.Pill.Shell + e, box, 1, (q, y) => CasLabel(q, m, t, e));
            var w = CasWindow(m, t, e); float rad = w.Height / 2 - 0.25f * e, cy = w.Y + w.Height / 2, x0 = w.X + w.Height / 2, x1 = w.Right - w.Height / 2;
            Reel(g, m, x0, cy, rad, 1 - m.Frac); Reel(g, m, x1, cy, rad, m.Frac);
            string say = m.Dur <= 0 || m.Pill.Win == "no" ? "" : m.Pill.Win == "left" ? "-" + Time(m.Dur - m.Pos) : m.Pill.Win == "cnt" ? ((int)(m.Pos * 2.3) % 1000).ToString("000") : Time(m.Pos); var mid = RectangleF.FromLTRB(x0 + rad, w.Y, x1 - rad, w.Bottom);
            if (m.Pill.Win == "cnt" && say.Length > 0) { float cw = 1.1f * e; for (int i = 0; i < 3; i++) { var c = new RectangleF(mid.X + mid.Width / 2 + (i - 1.5f) * (cw + 0.08f * e), cy - 0.75f * e, cw, 1.5f * e); using (var b = new SolidBrush(Color.Black)) g.FillRectangle(b, c); using (var pen = new Pen(Color.FromArgb(60, W), 1)) g.DrawRectangle(pen, c.X, c.Y, c.Width, c.Height); Text(g, say.Substring(i, 1), 'l', 1.05f * e, FontStyle.Bold, W, RectangleF.Inflate(c, 0.6f * e, 0), StringAlignment.Center); } }
            else Text(g, say, 'l', 0.95f * e, FontStyle.Regular, W, mid, StringAlignment.Center);
            g.Restore(keep);
            if (m.Dur > 0 && !m.Edit)
            {
                for (int i = 0; i < 2; i++) { float x = i == 0 ? x0 : x1; z.Add(new MiniZone { R = new RectangleF(x - rad, cy - rad, 2 * rad, 2 * rad), Op = "reel" + i, Tip = "Turn it to wind the song" }); }
                z.Add(new MiniZone { R = w, Op = "win", Tip = "" });
            }
            z.Add(new MiniZone { R = t, Op = "cover", Tip = "Drag to move" });

            if (m.Pill.Form == "play" && m.Volume >= 0) // the volume wheel at its side: its ridges run with it
            {
                var c = new RectangleF(r.Right - 1.75f * e, r.Y + 1.5f * e, 1.35f * e, 8.6f * e);
                using (var p = Round(c, 0.4f * e)) using (var b = new LinearGradientBrush(RectangleF.Inflate(c, 1, 1), Color.FromArgb(0x8D, 0x8A, 0x92), Color.FromArgb(0x77, 0x74, 0x7C), 0f) { InterpolationColors = new ColorBlend { Positions = new[] { 0, 0.45f, 1 }, Colors = new[] { Color.FromArgb(0x8D, 0x8A, 0x92), Color.FromArgb(0xDE, 0xDB, 0xE2), Color.FromArgb(0x77, 0x74, 0x7C) } } }) g.FillPath(b, p);
                float step = 0.46f * e, off = m.Volume / 100f * 6 * e % step; using (var b = new SolidBrush(Color.FromArgb(150, 0, 0, 0))) for (float y = c.Y + 0.3f * e + step - off; y < c.Bottom - 0.3f * e; y += step) g.FillRectangle(b, c.X, y, c.Width, 0.14f * e);
                foreach (bool up in new[] { true, false }) { var h = new RectangleF(c.X, up ? c.Y : c.Bottom - 1.6f * e, c.Width, 1.6f * e); using (var p = Round(h, 0.4f * e)) using (var b = new LinearGradientBrush(RectangleF.Inflate(h, 1, 1), Color.FromArgb(up ? 190 : 0, 0, 0, 0), Color.FromArgb(up ? 0 : 190, 0, 0, 0), 90f)) g.FillPath(b, p); }
                z.Add(new MiniZone { R = RectangleF.Inflate(c, 0.35f * e, 0.3f * e), Op = "thumb", Tip = "Volume" });
            }
            if (m.Pill.Form == "deck")
            {
                float x = r.X + 15 * e, w2 = r.Right - 0.8f * e - x, y = r.Y + 0.8f * e; RunText(g, m, m.Title, "", 1.05f * e, new RectangleF(x, y, w2, 1.4f * e), FontStyle.Regular, on); Text(g, m.Artist, 't', 0.875f * e, FontStyle.Regular, Color.FromArgb(205, on), new RectangleF(x, y + 1.35f * e, w2, 1.2f * e));
                for (int i = 0; i < 2; i++)
                {
                    var c = new RectangleF(x + i * (w2 / 2 + 0.2f * e), y + 3 * e, w2 / 2 - 0.2f * e, 2.6f * e); using (var p = Round(c, 0.3f * e)) using (var b = new SolidBrush(Color.FromArgb(0xF6, 0xE7, 0xBD))) g.FillPath(b, p);
                    var k2 = g.Save(); g.SetClip(c, CombineMode.Intersect); float px = c.X + c.Width / 2, py = c.Bottom + 0.5f * e, len = 2.55f * e; var arc = new RectangleF(px - len, py - len, 2 * len, 2 * len);
                    using (var pen = new Pen(Color.FromArgb(0x55, 0x4A, 0x40), 0.08f * e)) g.DrawArc(pen, arc, 225, 60); using (var pen = new Pen(Red, 0.2f * e)) g.DrawArc(pen, arc, 285, 35);
                    double a = (-42 + 80 * Math.Min(1, m.Level * (i == 0 ? 1.1 : 0.98))) * Math.PI / 180; using (var pen = new Pen(PaperInk, 0.1f * e)) g.DrawLine(pen, px, py, px + (float)Math.Sin(a) * len * 1.05f, py - (float)Math.Cos(a) * len * 1.05f); g.Restore(k2);
                }
                Text(g, Time(m.Pos) + " / " + Time(m.Dur), 'l', 0.82f * e, FontStyle.Regular, Color.FromArgb(205, on), new RectangleF(x, y + 5.9f * e, w2 - 3.1f * e, 2.6f * e));
                if (m.Volume >= 0)
                {
                    float d = 2.7f * e, cx = x + w2 - d / 2, ky = y + 7.2f * e; double a = (-135 + m.Volume * 2.7) * Math.PI / 180;
                    using (var b = new SolidBrush(Color.FromArgb(90, 0, 0, 0))) g.FillEllipse(b, cx - d / 2, ky - d / 2 + 0.2f * e, d, d); using (var b = new SolidBrush(Color.FromArgb(0x8B, 0x87, 0x92))) g.FillEllipse(b, cx - d / 2, ky - d / 2, d, d);
                    using (var pen = new Pen(Color.FromArgb(90, 0, 0, 0), 0.13f * e)) for (int i = 0; i < 26; i++) { double q = (a + i * Math.PI / 13); g.DrawLine(pen, cx + (float)Math.Sin(q) * d * 0.4f, ky - (float)Math.Cos(q) * d * 0.4f, cx + (float)Math.Sin(q) * d * 0.49f, ky - (float)Math.Cos(q) * d * 0.49f); }
                    float f = d * 0.38f; using (var b = new SolidBrush(Color.FromArgb(0xE9, 0xE6, 0xEC))) g.FillEllipse(b, cx - f, ky - f, 2 * f, 2 * f);
                    using (var pen = new Pen(Color.FromArgb(0xC8, 0x45, 0x3A), 0.22f * e) { StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawLine(pen, cx + (float)Math.Sin(a) * f * 0.4f, ky - (float)Math.Cos(a) * f * 0.4f, cx + (float)Math.Sin(a) * f * 0.82f, ky - (float)Math.Cos(a) * f * 0.82f);
                    z.Add(new MiniZone { R = new RectangleF(cx - d / 2, ky - d / 2, d, d), Op = "knob", Tip = "Volume" });
                }
            }
        }

        static void CasPaper(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e)
        {
            var d = CasDoor(m, r, e); using (var p = Round(d, 0.5f * e)) using (var b = new SolidBrush(Paper)) g.FillPath(b, p);
            var keep = g.Save(); g.SetClip(d, CombineMode.Intersect); InkA = PaperInk; InkB = Color.FromArgb(165, PaperInk); Lit = Red;
            try { Tabs(g, m, z, new RectangleF(d.X, d.Y, d.Width, 3 * e), e); Page(g, m, z, CasPage(m, r, e), e); }
            finally { InkA = W; InkB = Soft1; Lit = Color.Empty; g.Restore(keep); }
        }
    }
}
