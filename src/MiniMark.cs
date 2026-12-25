using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Linq;

namespace Sidearm
{
    internal sealed partial class MiniModel
    {
        public int High = 1080; public double Dpi = 1; // the bookmark: the screen's height in pixels, and its scale
        public string Took = ""; public float Out; // the tape or the note in the hand, and how far it's pulled out, in em
        public float Swing;                        // the ribbon's, in degrees
        public string Sheet = "", SheetWas = ""; public float SheetK = 1; // the note that is unrolled ("w" the lyrics, "q" the queue), the one before it, and how far
    }

    /// <summary>
    /// 1.0: the bookmark at the side of the screen, Knight's picks of 25 December (mockups/spine.html): a record's spine with its sleeve
    /// behind the edge, a shelf of tapes that is the queue, a ribbon that grows with the song, sticky notes, and a cover that runs along the edge.
    /// Look "tab"; Ph 1 = pulled out. In em, 16 px at 100 %.
    /// </summary>
    internal static partial class MiniPaint
    {
        const float SpineW = 4.4f, SpineH = 23, CardM = 18, FreeH = 21, RibW = 3.8f, RibSide = 19, TapeH = 2.7f, TapeStep = 2.88f, NoteStep = 3.45f, LineCard = 4.2f;
        internal const int TapesMost = 7;
        static readonly Color NoteInk = Color.FromArgb(0x20, 0x1A, 0x22);

        // ───────────── sizes ─────────────

        static float Opened(MiniModel m) { return Mix(m.PhWas > 0 ? 1 : 0, m.Ph > 0 ? 1 : 0, Ease(m.PillK)); }
        /// <summary>The songs that stand on the shelf: one that was, this one and those to come.</summary>
        internal static int FirstTape(MiniModel m) { return Math.Max(0, Math.Min(m.Queue.Count - TapesMost, m.Queue.FindIndex(q => q.Now) - 1)); }
        static int Tapes(MiniModel m) { return Math.Max(1, Math.Min(TapesMost, m.Queue.Count)); }
        static float Unroll(MiniModel m) { float n = m.Pill.End.Count, h = m.High / Em(m, m.Dpi) - 5.3f - (n - 1) * NoteStep; return Math.Max(8, Math.Min(13, h)); }
        /// <summary>As tall as it can get, in em.</summary>
        static float MarkH(MiniModel m)
        {
            switch (m.Pill.Form)
            {
                case "shelf": return Tapes(m) * TapeStep + 0.8f + 3;
                case "note": return 4.25f + m.Pill.End.Count * NoteStep + (m.Pill.End.Contains("w") || m.Pill.End.Contains("q") ? Unroll(m) - 3.1f : 0);
                case "rib": return RibLong(m, 1);
                case "line": return m.High / Em(m, m.Dpi);
            }
            return SpineH;
        }
        internal static float RibGrow(MiniModel m) { return Math.Max(5, Math.Min(13, m.High / Em(m, m.Dpi) - 15)); }
        static float RibLong(MiniModel m, double f) { return 12.4f + (float)f * RibGrow(m); }
        internal static SizeF MarkSize(MiniModel m) { string f = m.Pill.Form; return new SizeF(f == "spine" ? SpineW : f == "shelf" ? 15 : f == "note" ? 3.9f : f == "rib" ? RibW : 3.6f, f == "line" ? 3.6f : f == "rib" ? 12.4f : MarkH(m)); }
        internal static Size MarkWindow(MiniModel m, double scale)
        {
            float e = Em(m, scale); string f = m.Pill.Form; if (f == "line") return new Size((int)Math.Ceiling(23.6f * e), m.High);
            float w = f == "rib" ? 2 * RibSide + RibW : f == "shelf" ? 23 : f == "note" ? 21 : 23.4f, h = f == "rib" ? Math.Max(FreeH + 2, RibLong(m, 1) + 1) : MarkH(m) + 1.2f; return new Size((int)Math.Ceiling(w * e), (int)Math.Ceiling(h * e));
        }
        /// <summary>What of it is on the screen now: a click outside this folds it.</summary>
        internal static RectangleF MarkRect(MiniModel m, Size win, double scale)
        {
            float e = Em(m, scale), y = m.PillY * (float)scale, o = Opened(m), w, h = MarkH(m) * e;
            switch (m.Pill.Form)
            {
                case "rib": var rb = new RectangleF(m.PillX * (float)scale, y, RibW * e, RibLong(m, m.Frac) * e); return o > 0.01f ? RectangleF.Union(rb, FreeAt(m, win, e)) : rb;
                case "line": var kn = KnobAt(m, win, e); return o > 0.01f ? RectangleF.Union(kn, FreeAt(m, win, e)) : kn;
                case "shelf": w = 17.5f; break;
                case "note": w = m.Sheet.Length > 0 || m.SheetK < 1 ? 17 : 3.9f + 10.1f * o; h = NotesH(m) * e; break;
                default: w = SpineW + CardM * o; break;
            }
            return new RectangleF(m.Right ? win.Width - w * e : 0, y, w * e, h);
        }
        static RectangleF KnobAt(MiniModel m, Size win, float e) { float d = 3.6f * e, x = Math.Max(0, m.Out) * e; return new RectangleF(m.Right ? win.Width - d - x - 0.2f * e : 0.2f * e + x, (float)m.Frac * (win.Height - d), d, d); }
        /// <summary>The ribbon's and the runner's card, which stands beside them.</summary>
        static RectangleF FreeAt(MiniModel m, Size win, float e)
        {
            if (m.Pill.Form == "rib") return new RectangleF(m.Right ? (RibSide - 0.6f - CardM) * e : (RibSide + RibW + 0.6f) * e, e, CardM * e, FreeH * e);
            return new RectangleF(m.Right ? win.Width - (LineCard + CardM) * e : LineCard * e, Math.Max(0.3f * e, Math.Min(win.Height - (FreeH + 0.4f) * e, (float)m.Frac * (win.Height - 3.6f * e) - 6 * e)), CardM * e, FreeH * e);
        }

        static bool HasCard(MiniModel m) { return m.Pill.Form == "spine" || m.Pill.Form == "rib" || m.Pill.Form == "line"; }
        internal static bool MarkWords(MiniModel m) { return m.Look == "tab" && (HasCard(m) ? m.Ph > 0 && m.Tab == "words" : m.Pill.Form == "note" && m.Sheet == "w"); }
        internal static bool MarkQueue(MiniModel m) { return m.Look == "tab" && (m.Pill.Form == "shelf" || (HasCard(m) ? m.Ph > 0 && m.Tab == "queue" : m.Sheet == "q")); }
        static float MarkPageEm(MiniModel m) { return m.Pill.Form == "note" ? Unroll(m) - 0.6f : (m.Pill.Form == "spine" ? SpineH : FreeH) - 13.45f; }

        // ───────────── the card ─────────────

        static RectangleF CardAt(MiniModel m, Size win, float e, float scale)
        {
            if (m.Pill.Form != "spine") return FreeAt(m, win, e);
            float seen = Math.Max(3.2f, Math.Min(SpineW + CardM, SpineW + CardM * Opened(m) + m.Out)); return new RectangleF((m.Right ? win.Width - (seen - SpineW) * e : (seen - SpineW - CardM) * e), m.PillY * scale, CardM * e, SpineH * e);
        }
        static RectangleF MarkRow(RectangleF c, float e) { return new RectangleF(c.X + 0.6f * e, c.Y + 3.15f * e, c.Width - 1.2f * e, 2.7f * e); }
        internal static RectangleF MarkKeys(MiniModel m, Size win, double scale) { float e = Em(m, scale); return MarkRow(CardAt(m, win, e, (float)scale), e); }
        static void MarkCard(Graphics g, MiniModel m, List<MiniZone> z, Size win, GraphicsPath p, RectangleF c, float e)
        {
            Pane(g, m, win, p, c, 100); CmpName(g, m, new RectangleF(c.X + 0.8f * e, c.Y + 0.55f * e, c.Width - 1.6f * e, 0), e, W, 1.08f); CmpKeysRow(g, m, z, SlimMain(m), MarkRow(c, e), 2.45f * e, e); CmpSeek(g, m, z, new RectangleF(c.X + 0.8f * e, c.Y + 5.85f * e, c.Width - 1.6f * e, 1.7f * e), e);
            if (m.Edit) { float h = Math.Min(c.Height - 8.2f * e, (ShelfH(m) - 0.4f) * e); Shelf(g, m, z, new RectangleF(c.X + 0.5f * e, c.Y + 7.8f * e, c.Width - e, h), e); }
            else
            {
                var rest = m.Pill.Known.Where(k => !SlimMain(m).Contains(k)).Take(6).ToList(); CmpKeysRow(g, m, z, rest, new RectangleF(c.X + 0.6f * e, c.Y + 7.5f * e, c.Width - 1.2f * e, 2.7f * e), 2.45f * e, e);
                CmpPage(g, m, z, RectangleF.FromLTRB(c.X, c.Y + 10.25f * e, c.Right, c.Bottom), e, false);
            }
            Edge(g, p, e); z.Add(new MiniZone { R = c, Op = "card", Tip = "" });
        }

        static void MarkLook(Graphics g, MiniModel m, List<MiniZone> z, Size win, float s)
        {
            Ran = false; float e = Em(m, s);
            switch (m.Pill.Form)
            {
                case "shelf": Tapes(g, m, z, win, e, s); break;
                case "rib": Ribbon(g, m, z, win, e, s); break;
                case "note": Notes(g, m, z, win, e, s); break;
                case "line": Runner(g, m, z, win, e); break;
                default: Spine(g, m, z, win, e, s); break;
            }
            if (m.PillK < 1 || m.SheetK < 1 || m.Swing != 0) z.Clear();
            if (m.Drag.Length > 0) InHand(g, m, e);
            if (m.Bub.Length > 0) Note(g, m, win, e);
        }
        /// <summary>Drawn along a line that goes up (or down) the screen: r is the upright box, the drawing gets it lying.</summary>
        static void Upright(Graphics g, RectangleF r, bool up, Action<RectangleF> draw)
        {
            var st = g.Save(); if (up) { g.TranslateTransform(r.X, r.Bottom); g.RotateTransform(-90); } else { g.TranslateTransform(r.Right, r.Y); g.RotateTransform(90); }
            draw(new RectangleF(0, 0, r.Height, r.Width)); g.Restore(st);
        }
        static void NameUp(Graphics g, MiniModel m, RectangleF r, bool up, float e)
        {
            Upright(g, r, up, b =>
            {
                float y = (b.Height - 2.8f * e) / 2, px = Math.Max(0.84f * e, Math.Min(1.12f * e, 1.1f * e * (b.Width - 0.3f * e) / Math.Max(1, Wide(m.Title, 't', 1.12f * e, FontStyle.Bold)))); var al = StringAlignment.Center;
                Text(g, m.Title, 't', px, FontStyle.Bold, Color.FromArgb(110, 0, 0, 0), new RectangleF(b.X + e / 16, y + e / 12, b.Width, 1.5f * e), al); Text(g, m.Title, 't', px, FontStyle.Bold, W, new RectangleF(b.X, y, b.Width, 1.5f * e), al);
                Text(g, m.Artist, 't', 0.875f * e, FontStyle.Regular, Color.FromArgb(220, W), new RectangleF(b.X, y + 1.5f * e, b.Width, 1.25f * e), al);
            });
        }
        static Color Body0(MiniModel m) { return m.Pill.Tone == "black" ? Color.FromArgb(0x1A, 0x18, 0x20) : m.C1; }
        /// <summary>Light across a rounded thing: darker at both sides, a gleam near one.</summary>
        static void Sheen(Graphics g, GraphicsPath p, RectangleF r, int edge, float gleam)
        {
            using (var b = new LinearGradientBrush(RectangleF.Inflate(r, 1, 1), Color.Black, Color.Black, 0f)) { b.InterpolationColors = new ColorBlend { Positions = new[] { 0, gleam, 0.45f, 1 }, Colors = new[] { Color.FromArgb(edge, 0, 0, 0), Color.FromArgb(40, 255, 255, 255), Color.FromArgb(0, 0, 0, 0), Color.FromArgb(edge * 2 / 3, 0, 0, 0) } }; g.FillPath(b, p); }
        }

        // ───────────── the spine ─────────────

        static void Spine(Graphics g, MiniModel m, List<MiniZone> z, Size win, float e, float s)
        {
            var c = CardAt(m, win, e, s); var r = new RectangleF(m.Right ? c.X - SpineW * e : c.Right, c.Y, SpineW * e, c.Height); float o = Opened(m), rad = 1.1f * e;
            Shadow(g, new RectangleF(m.Right ? r.X : -2 * e, r.Y, m.Right ? win.Width - r.X + 2 * e : r.Right + 2 * e, r.Height), rad, 0.45f * e, 0.12f * e);
            if (c.X < win.Width - 1 && c.Right > 1) using (var p = new GraphicsPath()) { p.AddRectangle(c); MarkCard(g, m, z, win, p, c, e); }
            using (var p = m.Right ? Corners(r, rad, 0, 0, rad) : Corners(r, 0, rad, rad, 0))
            {
                if (m.Pill.Tone == "mica" && m.Back != null) Pane(g, m, win, p, r, 60); else using (var b = new SolidBrush(Body0(m))) g.FillPath(b, p);
                Sheen(g, p, r, 80, 0.18f); float at = r.Bottom - (float)m.Frac * r.Height; using (var b = new SolidBrush(Color.FromArgb(148, Panel))) PartOf(g, p, new RectangleF(r.X, r.Y, r.Width, at - r.Y), b);
                using (var b = new SolidBrush(W)) PartOf(g, p, new RectangleF(r.X, at - e / 16, r.Width, Math.Max(1.5f, e / 8)), b); Edge(g, p, e);
            }
            RectangleF cv = Rectangle.Round(new RectangleF(r.X + 0.45f * e, r.Y + 0.45f * e, 3.5f * e, 3.5f * e)); Cover(g, m, cv, 0.6f * e); z.Add(new MiniZone { R = cv, Op = "cover", Tip = "Drag to move" });
            var keys = SlimMain(m).Where(k => k != "prev").Take(3).ToList(); float y = r.Bottom - 0.4f * e - keys.Count * 2.45f * e, top = y; bool ed = m.Edit; m.Edit = false; var zs = ed ? new List<MiniZone>() : z;
            foreach (var k in keys) { CmpKey(g, m, zs, k, r.X + r.Width / 2, y + 1.22f * e, 2.3f * e, 1.4f * e, e, W, W, Color.FromArgb(0x17, 0x14, 0x1C)); y += 2.45f * e; }
            m.Edit = ed; var nm = RectangleF.FromLTRB(r.X, cv.Bottom + 0.3f * e, r.Right, top - 0.2f * e); NameUp(g, m, nm, m.Right, e);
            z.Add(new MiniZone { R = r, Op = "spine", Tip = o > 0.5f ? "" : "Up and down winds; pull it out for the lyrics and the queue" });
        }

        // ───────────── the shelf ─────────────

        static Color TintOf(MiniSong q, int i)
        {
            if (q.Pic != null && q.TintOf != q.Pic) { q.TintOf = q.Pic; var b = q.Pic as Bitmap; q.Tint = b != null ? Palette(b)[0] : Color.Empty; }
            return q.Tint.IsEmpty ? new[] { Color.FromArgb(0xB8, 0x6A, 0x55), Color.FromArgb(0x5F, 0x7F, 0xA8), Color.FromArgb(0x7D, 0x8E, 0x58), Color.FromArgb(0x8A, 0x68, 0xA8) }[i % 4] : q.Tint;
        }
        static void Tapes(Graphics g, MiniModel m, List<MiniZone> z, Size win, float e, float s)
        {
            float o = Opened(m), y = m.PillY * s; int first = FirstTape(m), n = Tapes(m), held = m.SortFrom; bool all = m.Pill.Peek; var ghosts = new List<Action>();
            for (int j = 0; j < n; j++)
            {
                int i = first + j; bool has = i < m.Queue.Count; var song = has ? m.Queue[i] : null; bool on = !has || song.Now; float h = (on ? 3.5f : TapeH) * e;
                float shut = all ? on ? 17.5f : 15 : on ? 15 : 3 + i * 7 % 4 * 0.35f, w = Mix(shut, on ? 17.5f : 15, o) + (m.Took == "t" + i ? m.Out : 0), dy = 0;
                if (held >= 0 && i != held) { if (i > held && i <= m.SortTo) dy = -TapeStep * e; else if (i < held && i >= m.SortTo) dy = TapeStep * e; } else if (i == held) dy = m.SortY;
                var r = new RectangleF(m.Right ? win.Width - w * e : 0, y + dy, w * e, h); int k = i; Action draw = () => Tape(g, m, z, r, song, k, on, w, e); if (i == held) ghosts.Add(draw); else draw(); y += h + 0.18f * e;
                if (on && o > 0.02f)
                {
                    var keys = SlimMain(m).Where(q => q != "play" && q != "back10").ToList(); foreach (var q in m.Pill.Known) if (keys.Count < 6 && !SlimMain(m).Contains(q)) keys.Add(q);
                    float kh = 2.8f * e * o; var kr = new RectangleF(m.Right ? win.Width - 17.5f * e : 0, y, 17.5f * e, kh); using (var p = m.Right ? Corners(kr, 0.45f * e, 0, 0, 0.45f * e) : Corners(kr, 0, 0.45f * e, 0.45f * e, 0)) using (var b = new SolidBrush(Color.FromArgb(212, Panel))) g.FillPath(b, p);
                    if (o > 0.7f) { see = (o - 0.7f) / 0.3f; CmpKeysRow(g, m, z, keys, RectangleF.Inflate(kr, -0.3f * e, 0), 2.4f * e, e); see = 1; } y += kh + 0.18f * e * o;
                }
            }
            foreach (var d in ghosts) d();
        }
        static void Tape(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, MiniSong song, int i, bool on, float w, float e)
        {
            var a = on ? m.C1 : TintOf(song, i); float rad = 0.45f * e; Shadow(g, r, rad, 0.25f * e, 0.12f * e);
            using (var p = m.Right ? Corners(r, rad, 0, 0, rad) : Corners(r, 0, rad, rad, 0))
            {
                using (var b = new SolidBrush(a)) g.FillPath(b, p);
                using (var b = new LinearGradientBrush(RectangleF.Inflate(r, 1, 1), Color.Black, Color.Black, 90f)) { b.InterpolationColors = new ColorBlend { Positions = new[] { 0, 0.22f, 0.72f, 1 }, Colors = new[] { Color.FromArgb(61, W), Color.FromArgb(0, W), Color.FromArgb(0, 0, 0, 0), Color.FromArgb(102, 0, 0, 0) } }; g.FillPath(b, p); }
                if (on) { float at = r.X + r.Width * (float)m.Frac; using (var b = new SolidBrush(Color.FromArgb(128, Panel))) PartOf(g, p, RectangleF.FromLTRB(at, r.Y, r.Right, r.Bottom), b); using (var b = new SolidBrush(W)) PartOf(g, p, new RectangleF(at - e / 16, r.Y, Math.Max(1.5f, e / 8), r.Height), b); }
                else using (var b = new SolidBrush(Color.FromArgb(m.HotOp == "tape:" + i ? 40 : 84, Panel))) g.FillPath(b, p);
            }
            float d = (on ? 2.8f : 2.1f) * e; RectangleF cv = Rectangle.Round(new RectangleF(m.Right ? r.X + 0.35f * e : r.Right - 0.35f * e - d, r.Y + (r.Height - d) / 2, d, d)); if (on) Cover(g, m, cv, 0.3f * e); else Thumb(g, song, cv, 0.3f * e);
            float l = m.Right ? cv.Right + 0.4f * e : r.X + 0.6f * e, t = m.Right ? r.Right - 0.5f * e : cv.X - 0.4f * e;
            if (on) foreach (var k in new[] { "play", "back10" }) { t -= 2.45f * e; CmpKey(g, m, z, k, t + 1.22f * e, r.Y + r.Height / 2, 2.3f * e, 1.4f * e, e, W, W, Color.FromArgb(0x17, 0x14, 0x1C)); }
            float was = see; see *= Math.Max(0, Math.Min(1, (w - 5.5f) / 3)); float x = t - l; if (x > e && see > 0.02f)
            {
                float y = r.Y + (r.Height - 2.3f * e) / 2; Text(g, on ? m.Title : song.Title, 't', 0.95f * e, FontStyle.Bold, W, new RectangleF(l, y, x, 1.3f * e)); Text(g, on ? m.Artist : song.By, 't', 0.8f * e, FontStyle.Regular, Color.FromArgb(215, W), new RectangleF(l, y + 1.2f * e, x, 1.1f * e));
            }
            see = was; z.Add(new MiniZone { R = r, Op = on ? "tapeon" : "tape:" + i, Tip = on ? "Sideways winds, up and down moves the shelf" : "Pull it out to play it, up or down to sort" });
        }

        // ───────────── the ribbon ─────────────

        static void Ribbon(Graphics g, MiniModel m, List<MiniZone> z, Size win, float e, float s)
        {
            float x = m.PillX * s, y = m.PillY * s, len = RibLong(m, m.Frac) * e, o = Opened(m); var r = new RectangleF(x, y - 0.6f * e, RibW * e, len + 0.6f * e); var st = g.Save();
            if (m.Swing != 0) { g.TranslateTransform(x + r.Width / 2, y); g.RotateTransform(m.Swing); g.TranslateTransform(-x - r.Width / 2, -y); }
            using (var p = new GraphicsPath())
            {
                p.AddPolygon(new[] { P(r.X, r.Y), P(r.Right, r.Y), P(r.Right, r.Bottom), P(r.X + r.Width / 2, r.Bottom - 1.5f * e), P(r.X, r.Bottom) });
                for (int i = 4; i >= 1; i--) using (var pen = new Pen(Color.FromArgb(14, 0, 0, 0), i * 0.22f * e) { LineJoin = LineJoin.Round }) g.DrawPath(pen, p);
                if (m.Pill.Tone == "mica" && m.Back != null && m.Swing == 0) Pane(g, m, win, p, r, 60); else using (var b = new SolidBrush(m.Pill.Tone == "black" ? Color.FromArgb(0x24, 0x21, 0x2B) : m.C1)) g.FillPath(b, p);
                float one = Math.Max(2, e / 4); using (var pen = new Pen(Color.FromArgb(13, 0, 0, 0), one / 2)) for (float q = r.X + one; q < r.Right; q += one) g.DrawLine(pen, q, r.Y, q, r.Bottom - 1.5f * e * (1 - Math.Abs(q - r.X - r.Width / 2) / (r.Width / 2)));
                Sheen(g, p, r, 68, 0.22f);
                using (var pen = new Pen(Color.FromArgb(125, W), Math.Max(1, e / 16)) { DashPattern = new[] { 5f, 4f } }) foreach (float q in new[] { r.X + 0.3f * e, r.Right - 0.3f * e }) g.DrawLine(pen, q, r.Y, q, r.Bottom - 0.5f * e);
            }
            float by = y + len - 2.2f * e - 4.9f * e; CmpKey(g, m, z, "back10", x + r.Width / 2, by + 1.2f * e, 2.4f * e, 1.45f * e, e, W, W, Color.FromArgb(0x17, 0x14, 0x1C)); CmpKey(g, m, z, "play", x + r.Width / 2, by + 3.7f * e, 2.4f * e, 1.45f * e, e, W, W, Color.FromArgb(0x17, 0x14, 0x1C));
            NameUp(g, m, RectangleF.FromLTRB(r.X, y + 1.2f * e, r.Right, by - 0.1f * e), true, e);
            using (var b = new SolidBrush(Color.FromArgb(m.HotOp == "cover" ? 230 : 120, W))) for (int i = -1; i <= 1; i++) g.FillEllipse(b, x + r.Width / 2 + i * 0.6f * e - 0.13f * e, y + 0.45f * e, 0.26f * e, 0.26f * e);
            g.Restore(st); z.Add(new MiniZone { R = new RectangleF(x, y, r.Width, 1.2f * e), Op = "cover", Tip = "Drag to move" }); z.Add(new MiniZone { R = new RectangleF(x, y, r.Width, len), Op = "rib", Tip = "Pull down or up to wind, sideways for the next or the previous song" });
            Free(g, m, z, win, e, o);
        }
        static void Free(Graphics g, MiniModel m, List<MiniZone> z, Size win, float e, float o)
        {
            if (o <= 0.02f) return; var c = FreeAt(m, win, e); var st = g.Save(); if (o < 1) { float cx = m.Right ? c.Right : c.X, cy = c.Y + 4 * e, k = 0.88f + 0.12f * o; g.TranslateTransform(cx, cy); g.ScaleTransform(k, k); g.TranslateTransform(-cx, -cy); }
            Action<Graphics, List<MiniZone>> all = (q, y) => { Shadow(q, c, 1.2f * e, 0.45f * e, 0.12f * e); using (var p = Round(c, 1.2f * e)) MarkCard(q, m, y, win, p, c, e); };
            if (o >= 1) all(g, z);
            else using (var b = new Bitmap(win.Width, Math.Max(1, (int)(c.Height + 2 * e)), System.Drawing.Imaging.PixelFormat.Format32bppPArgb)) // fades in as one picture
            {
                int top = (int)(c.Y - e); using (var q = Graphics.FromImage(b)) { q.SmoothingMode = SmoothingMode.AntiAlias; q.PixelOffsetMode = PixelOffsetMode.HighQuality; q.InterpolationMode = InterpolationMode.HighQualityBilinear; q.TranslateTransform(0, -top); all(q, new List<MiniZone>()); }
                using (var at = new System.Drawing.Imaging.ImageAttributes()) { at.SetColorMatrix(new System.Drawing.Imaging.ColorMatrix { Matrix33 = o }); g.DrawImage(b, new Rectangle(0, top, b.Width, b.Height), 0, 0, b.Width, b.Height, GraphicsUnit.Pixel, at); }
            }
            g.Restore(st);
        }

        // ───────────── the sticky notes ─────────────

        static float OutOf(MiniModel m, string k) { return Math.Max(k == m.Sheet ? Ease(m.SheetK) : k == m.SheetWas ? 1 - Ease(m.SheetK) : 0, 0); }
        static bool Unrolls(string k) { return k == "w" || k == "q"; }
        static float NoteH(MiniModel m, string k) { float o = OutOf(m, k), p = m.Took == k ? Math.Max(0, Math.Min(1, m.Out / 8)) : 0; return Unrolls(k) ? 3.1f + Math.Max(o, p) * (Unroll(m) - 3.1f) : 3.1f; }
        static float NotesH(MiniModel m) { return 4.25f + m.Pill.End.Sum(k => NoteH(m, k) + 0.35f) - 0.35f; }
        static Color NoteColor(MiniModel m, string k, int i)
        {
            if (m.Pill.Paper == "tint") return Blend(Color.FromArgb(0xFF, 0xF6, 0xEA), m.C1, 0.28f + i * 0.08f);
            switch (k) { case "play": return Color.FromArgb(0xFF, 0xD9, 0xA0); case "back10": return Color.FromArgb(0xF6, 0xB8, 0xB0); case "next": return Color.FromArgb(0xB9, 0xE0, 0xC8); case "prev": return Color.FromArgb(0xC9, 0xC4, 0xF0); case "like": return Color.FromArgb(0xF7, 0xB7, 0xCC); case "w": return Color.FromArgb(0xFF, 0xF2, 0xB3); }
            return Color.FromArgb(0xB8, 0xDC, 0xF2);
        }
        static void Notes(Graphics g, MiniModel m, List<MiniZone> z, Size win, float e, float s)
        {
            float y = m.PillY * s, o = m.Sheet.Length > 0 ? 0 : Opened(m); Func<float, float, float, RectangleF> box = (w, h, top) => new RectangleF(m.Right ? win.Width - w * e : 0, top, w * e, h * e); Func<RectangleF, GraphicsPath> leaf = q => m.Right ? Corners(q, 0.5f * e, 0, 0, 0.5f * e) : Corners(q, 0, 0.5f * e, 0.5f * e, 0);
            var c = box(3.9f + 10.1f * o, 3.9f, y); Shadow(g, c, 0.5f * e, 0.25f * e, 0.12f * e);
            using (var p = leaf(c))
            {
                using (var b = new SolidBrush(Color.FromArgb(0xF7, 0xF2, 0xEC))) g.FillPath(b, p); var pic = new RectangleF(m.Right ? c.X : c.Right - 3.9f * e, y, 3.9f * e, 3.9f * e); CoverIn(g, m, pic, p); var l = new RectangleF(pic.X, pic.Bottom - 0.27f * e, pic.Width, 0.27f * e);
                using (var b = new SolidBrush(Color.FromArgb(136, 0, 0, 0))) PartOf(g, p, l, b); using (var b = new SolidBrush(W)) PartOf(g, p, new RectangleF(l.X, l.Y, (float)(l.Width * m.Frac), l.Height), b);
                if (o > 0.3f) { see = (o - 0.3f) / 0.7f; CmpName(g, m, new RectangleF(m.Right ? pic.Right + 0.6f * e : 0.6f * e, y + 0.7f * e, 9 * e, 0), e, NoteInk); see = 1; }
                z.Add(new MiniZone { R = c, Op = "cover", Tip = "Drag to move" });
            }
            y += 4.25f * e;
            for (int i = 0; i < m.Pill.End.Count; i++)
            {
                string k = m.Pill.End[i]; float open = OutOf(m, k), h = NoteH(m, k), pull = m.Took == k ? Math.Max(0, Math.Min(13.7f, m.Out)) : 0, w = Math.Min(17, 3.3f + 13.7f * open + pull); var r = box(w, h, y); y += (h + 0.35f) * e; Shadow(g, r, 0.5f * e, 0.22f * e, 0.12f * e); bool sheet = Unrolls(k), lit = m.HotOp == "note:" + k;
                using (var p = leaf(r))
                {
                    var col = NoteColor(m, k, i); using (var b = new SolidBrush(lit ? Blend(col, W, 0.35f) : col)) g.FillPath(b, p); using (var b = new LinearGradientBrush(RectangleF.Inflate(r, 1, 1), Color.FromArgb(0, 0, 0, 0), Color.FromArgb(16, 0, 0, 0), 90f)) g.FillPath(b, p);
                    float hx = m.Right ? r.X : r.Right - 3.3f * e; var hd = new RectangleF(hx, r.Y, 3.3f * e, 3.1f * e); bool on = k == "like" && m.Like;
                    if (sheet) { if (k == "q") Icon(g, "list", new RectangleF(hd.X + 0.9f * e, hd.Y + 0.8f * e, 1.5f * e, 1.5f * e), NoteInk); else Text(g, "\u266A", 't', 1.9f * e, FontStyle.Bold, NoteInk, new RectangleF(hd.X, hd.Y - 0.1f * e, hd.Width, hd.Height), StringAlignment.Center); }
                    else KeyIcon(g, m, k, hd.X + hd.Width / 2, hd.Y + hd.Height / 2, k == "back10" ? 1.7f * e : 1.5f * e, on ? Color.FromArgb(0xC2, 0x2E, 0x55) : Works(m, k) ? NoteInk : Color.FromArgb(110, NoteInk));
                    var inner = RectangleF.FromLTRB(m.Right ? hd.Right : r.X, r.Y, m.Right ? r.Right : hd.X, r.Bottom);
                    if (inner.Width > 1.5f * e)
                    {
                        var keep = g.Save(); g.SetClip(inner, CombineMode.Intersect); see = Math.Min(1, inner.Width / (8 * e)); InkA = NoteInk; InkB = Color.FromArgb(180, NoteInk); Lit = Color.FromArgb(0xA8, 0x3C, 0x30);
                        try
                        {
                            var page = new RectangleF(m.Right ? inner.X : inner.Right - 13.7f * e, r.Y + 0.3f * e, 13.7f * e, Math.Max(1, r.Height - 0.6f * e));
                            if (k == "w") Words(g, m, open >= 1 ? z : new List<MiniZone>(), page, e); else if (k == "q") Songs(g, m, open >= 1 ? z : new List<MiniZone>(), page, e); else Text(g, Lang.T(TipOf(k)), 't', e, FontStyle.Bold, NoteInk, new RectangleF(page.X + 0.3f * e, r.Y, page.Width, r.Height));
                        }
                        finally { InkA = W; InkB = Soft1; Lit = Color.Empty; see = 1; g.Restore(keep); }
                    }
                    z.Add(new MiniZone { R = r, Op = "note:" + k, Tip = open > 0 ? "" : k == "w" ? "Lyrics" : k == "q" ? "Up next" : TipOf(k) });
                }
            }
        }

        // ───────────── the runner ─────────────

        static void Runner(Graphics g, MiniModel m, List<MiniZone> z, Size win, float e)
        {
            float o = Opened(m), w = 0.32f * e, x = m.Right ? win.Width - w : 0; using (var b = new SolidBrush(Color.FromArgb(128, Panel))) g.FillRectangle(b, x, 0, w, win.Height); using (var b = new SolidBrush(m.C3)) g.FillRectangle(b, x, 0, w, (float)m.Frac * win.Height);
            if (m.Dur > 0) using (var b = new SolidBrush(Color.FromArgb(176, W))) for (int i = 1; i < m.Lines.Count; i += 4) { float y = (float)((m.Lines[i].Key - m.Offset) / m.Dur) * win.Height; g.FillRectangle(b, m.Right ? win.Width - 0.7f * e : 0, y, 0.7f * e, Math.Max(1.5f, e / 8)); }
            var kn = KnobAt(m, win, e); float cy = kn.Y + kn.Height / 2;
            if (o < 0.5f && m.Pill.Say == "ten") { float d = 2.5f * e, cx = m.Right ? kn.X - 0.3f * e - d / 2 : kn.Right + 0.3f * e + d / 2; using (var b = new SolidBrush(Color.FromArgb(201, Panel))) g.FillEllipse(b, cx - d / 2, cy - d / 2, d, d); CmpKey(g, m, z, "back10", cx, cy, d, 1.45f * e, e, W, W, Panel); }
            if (o < 0.5f && m.Pill.Say == "line" && m.Line(m.LineAt).Length > 0)
            {
                string t = m.Line(m.LineAt); float tw = Math.Min(14, Wide(t, 't', 0.95f * e, FontStyle.Bold) / e + 0.4f) * e, bw = tw + 1.6f * e; var b1 = new RectangleF(m.Right ? kn.X - 0.4f * e - bw : kn.Right + 0.4f * e, cy - e, bw, 2 * e); using (var p = Round(b1, e)) using (var b = new SolidBrush(Color.FromArgb(190, Panel))) g.FillPath(b, p);
                Text(g, t, 't', 0.95f * e, FontStyle.Bold, W, new RectangleF(b1.X + 0.8f * e, b1.Y, tw + e / 8, b1.Height));
            }
            Free(g, m, z, win, e, o); Shadow(g, kn, kn.Width / 2, 0.35f * e, 0.12f * e);
            using (var p = Round(kn, kn.Width / 2)) CoverIn(g, m, kn, p); var ring = RectangleF.Inflate(kn, -0.09f * e, -0.09f * e); using (var b = new SolidBrush(Color.FromArgb(m.HotOp == "knob" ? 120 : 92, Panel))) g.FillEllipse(b, ring); using (var pen = new Pen(W, 0.18f * e)) g.DrawEllipse(pen, ring); KeyIcon(g, m, "play", kn.X + kn.Width / 2, cy, 1.5f * e, W);
            z.Insert(0, new MiniZone { R = kn, Op = "knob", Tip = "Click: play or pause. Up and down winds, pull it out for the rest" });
            z.Add(new MiniZone { R = new RectangleF(m.Right ? win.Width - 0.7f * e : 0, 0, 0.7f * e, win.Height), Op = "run", Tip = "" });
        }
    }
}
