using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Linq;
using System.Runtime.InteropServices;

namespace Sidearm
{
    internal sealed partial class MiniModel
    {
        public float Cube;                         // the cube: how far it's turned, in degrees; a face each 90
        public float StubX, StubY, StubK, StubIn = 1; // the ticket: the stub in the hand (pixels), how far it has flown off, how far the new one is in
        public Image CoverOld;                     // the song before's cover: until the new one is here, the showcase shows the queue's small one
        public int Pick = -1; public float Ring;   // the click wheel: the song picked from the queue (-1: the player shows), and the ring's angle
    }

    /// <summary>
    /// 1.0: the compact player, Knight's picks of 25 December (mockups/compact.html): a tile that rebuilds itself as it's resized, a showcase
    /// of covers, a cube that is turned by hand, a ticket with a stub to tear off, and a click wheel. In em, 16 px at 100 %.
    /// </summary>
    internal static partial class MiniPaint
    {
        const float CubeE = 13;
        static readonly Color Panel = Color.FromArgb(12, 11, 16);

        /// <summary>What fits in a tile of this size.</summary>
        internal static string TileOf(MiniModel m) { float w = m.Pill.W, h = m.Pill.H; return w < 9.5f ? "dot" : h < 5.6f ? "bar" : w < 17 ? h < 16 ? "dot" : "tower" : h < 9.8f ? "card" : "full"; }
        internal static string TileName(MiniModel m) { switch (TileOf(m)) { case "dot": return "A square"; case "bar": return "A row"; case "card": return "A card"; case "tower": return "A column"; } return "With the lyrics"; }
        internal static SizeF CmpSize(MiniModel m)
        {
            switch (m.Pill.Form)
            {
                case "show": return new SizeF(14, 14);
                case "cube": return new SizeF(CubeE, CubeE);
                case "tick": return new SizeF(24, 9);
                case "whl": return new SizeF(12.6f, 21.9f);
            }
            float d = Math.Min(m.Pill.W, m.Pill.H); return TileOf(m) == "dot" ? new SizeF(d, d) : new SizeF(m.Pill.W, m.Pill.H);
        }
        const float ExtH = 14.5f;
        /// <summary>Around the body, in em: left, above, right, below; and what grows on the free side.</summary>
        static float[] CmpPads(MiniModel m)
        {
            float side = m.Edit ? Math.Max(0.5f, (23 - CmpSize(m).Width) / 2) : 0.5f, more = m.Pill.Form == "tick" ? ExtH : 0; if (m.Edit) more = Math.Max(more, ShelfH(m));
            switch (m.Pill.Form)
            {
                case "show": return new[] { side, 1.8f, side, 0.5f, more };
                case "cube": return new[] { Math.Max(2, side), 1.8f, Math.Max(2, side), 1.7f, more };
                case "tick": return new[] { 0.5f, 0.5f, 5, 2.5f, more };
            }
            return new[] { side, 0.4f, side, 0.5f, more };
        }
        internal static Size CmpWindow(MiniModel m, double scale) { float e = Em(m, scale); var p = CmpPads(m); var b = CmpSize(m); return new Size((int)Math.Ceiling((p[0] + b.Width + p[2]) * e), (int)Math.Ceiling((p[1] + b.Height + p[3] + p[4]) * e)); }
        /// <summary>Where the body stands in the window, in em.</summary>
        internal static PointF CmpAt(MiniModel m) { var p = CmpPads(m); return new PointF(p[0], p[1] + (m.PillUp ? p[4] : 0)); }
        static RectangleF CmpBody(MiniModel m, double scale) { float e = Em(m, scale); var b = CmpSize(m); return new RectangleF(m.PillX * (float)scale, m.PillY * (float)scale, b.Width * e, b.Height * e); }
        static RectangleF CmpExt(MiniModel m, RectangleF r, float e) { float k = Mix(m.PhWas > 0 ? 1 : 0, m.Ph > 0 ? 1 : 0, Ease(m.PillK)), h = ExtH * e * k; return new RectangleF(r.X + 0.8f * e, m.PillUp ? r.Y - h : r.Bottom, r.Width - 1.6f * e, h); }
        internal static RectangleF CmpRect(MiniModel m, double scale) { float e = Em(m, scale); var r = CmpBody(m, scale); if (m.Pill.Form != "tick") return r; var x = CmpExt(m, r, e); return x.Height > 1 ? RectangleF.Union(r, x) : r; }
        /// <summary>Which face of the cube looks at you, 0-3: the cover, the buttons, the lyrics, the queue.</summary>
        internal static int FaceOf(float turn) { return (((int)Math.Round(turn / 90) % 4) + 4) % 4; }

        // ───────────── lyrics and the queue, wherever the form has them ─────────────

        /// <summary>Where the tile's lower part begins, and whether it has the second row and the pages; in em.</summary>
        static float TileHead(MiniModel m) { return TileOf(m) == "tower" ? Math.Min(m.Pill.W, m.Pill.H - 10) + 7.3f : 7.6f; }
        static bool TileMore(MiniModel m) { string t = TileOf(m); return (t == "tower" || t == "full") && m.Pill.H - TileHead(m) >= 2.8f; }
        static bool TilePages(MiniModel m) { string t = TileOf(m); return (t == "tower" || t == "full") && m.Pill.H - TileHead(m) >= 9; }
        static float CmpPageEm(MiniModel m)
        {
            switch (m.Pill.Form) { case "cube": return CubeE - 0.6f; case "show": return 14 - 3.2f; case "tick": return ExtH - 3.2f; case "tile": return m.Pill.H - TileHead(m) - 2.8f - 3.1f; }
            return 0;
        }
        internal static bool CmpWords(MiniModel m) { return MarkWords(m) || m.Look == "compact" && (m.Pill.Form == "cube" ? FaceOf(m.Cube) == 2 : m.Tab == "words" && (m.Pill.Form == "tile" ? TilePages(m) : m.Ph == 2)); }
        /// <summary>It shows covers of the queue.</summary>
        internal static bool CmpQueue(MiniModel m) { return m.Look == "vinyl" && m.List || m.Look == "hud" && m.Pill.Form == "queue" || m.Look == "pulse" || MarkQueue(m) || m.Look == "compact" && (m.Pill.Form == "tile" ? TilePages(m) && m.Tab == "queue" : m.Pill.Form == "whl" ? m.Pick >= 0 : m.Pill.Form != "tick" || m.Ph == 2); }

        static void CmpTabs(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e, bool less)
        {
            float w = (r.Width - (less ? 3.6f : 1.5f) * e) / 2, x = r.X + 0.6f * e; using (var pen = new Pen(D(36, W), Math.Max(1, e / 16))) g.DrawLine(pen, r.X, r.Y, r.Right, r.Y);
            foreach (string id in new[] { "queue", "words" })
            {
                var t = new RectangleF(x, r.Y + 0.35f * e, w, 2.3f * e); bool on = m.Tab == id; x += w + 0.3f * e;
                if (on || m.Hot == z.Count) using (var p = Round(t, 0.75f * e)) using (var b = new SolidBrush(D(on ? 40 : 20, W))) g.FillPath(b, p);
                Text(g, Lang.T(id == "words" ? "Lyrics" : "Up next"), 't', 0.95f * e, on ? FontStyle.Bold : FontStyle.Regular, on ? W : Soft1, t, StringAlignment.Center); z.Add(new MiniZone { R = t, Op = "tab:" + id, Tip = "" });
            }
            if (less) { var c = new RectangleF(r.Right - 2.7f * e, r.Y + 0.35f * e, 2.3f * e, 2.3f * e); CmpDisc(g, m, z, c, W); Icon(g, "down", RectangleF.Inflate(c, -0.45f * e, -0.45f * e), W); z.Add(new MiniZone { R = c, Op = "less", Tip = "Fold up" }); }
        }
        static void CmpDisc(Graphics g, MiniModel m, List<MiniZone> z, RectangleF c, Color ink) { if (m.Hot == z.Count) using (var b = new SolidBrush(D(50, ink))) g.FillEllipse(b, c); }
        static void CmpPage(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e, bool less)
        {
            CmpTabs(g, m, z, new RectangleF(r.X, r.Y, r.Width, 3 * e), e, less); Page(g, m, z, RectangleF.FromLTRB(r.X, r.Y + 2.9f * e, r.Right, r.Bottom - 0.3f * e), e);
        }

        // ───────────── small parts ─────────────

        /// <summary>A button in any ink; plate = what the pause (or every button over a cover) lies on.</summary>
        static void CmpKey(Graphics g, MiniModel m, List<MiniZone> z, string k, float cx, float cy, float d, float icon, float e, Color ink, Color plate, Color inPlate, bool all = false)
        {
            bool play = k == "play" || all, lit = k == "like" && m.Like || k == "repeat" && m.Repeat != "NONE" && m.Repeat != "" || k == "timer" && m.Sleep > 0 || k == "vol" && m.VolOpen, hot = m.Hot == z.Count, held = m.Drag == k; float was = see; if (held) see *= 0.25f;
            var r = new RectangleF(cx - d / 2, cy - d / 2, d, d); if (play) using (var b = new SolidBrush(D(plate.A, hot ? Blend(plate, inPlate, 0.12f) : plate))) g.FillEllipse(b, r); else if (hot || lit || m.Edit) using (var b = new SolidBrush(D(hot ? 56 : 32, ink))) g.FillEllipse(b, r);
            var c = play ? inPlate : ink; bool light = c.R + c.G + c.B > 380; KeyIcon(g, m, k, cx, cy, k == "back10" ? icon * 1.13f : icon, !Works(m, k) ? A(95, c) : lit && light ? m.C3 : c);
            if (m.Drag.Length > 0 && !held && m.Pill.Form == "cube" && r.Contains(m.DragAt)) using (var pen = new Pen(D(255, W), 0.15f * e)) g.DrawEllipse(pen, RectangleF.Inflate(r, 0.1f * e, 0.1f * e));
            if (m.Edit && m.Pill.Form != "cube" && k != "play" && !held)
            {
                float q = 0.95f * e, bx = r.Right - q * 0.8f, by = r.Y - q * 0.1f; using (var b = new SolidBrush(D(255, W))) g.FillEllipse(b, bx, by, q, q); using (var pen = new Pen(D(60, Color.Black), 1)) g.DrawEllipse(pen, bx, by, q, q); Icon(g, "close", new RectangleF(bx + q * 0.2f, by + q * 0.2f, q * 0.6f, q * 0.6f), Color.FromArgb(0x11, 0x14, 0x16));
            }
            see = was; z.Add(new MiniZone { R = r, Op = "k:" + k, Tip = m.Edit ? m.Pill.Form == "cube" ? "Drag it onto another one to swap them" : k == "play" ? "" : "Click to take it out, drag to move it" : TipOf(k) });
        }
        static void CmpRow(Graphics g, MiniModel m, List<MiniZone> z, List<string> keys, RectangleF r, float d, float e, Color ink, Color plate, Color inPlate)
        {
            if (m.Edit) using (var p = Round(r, 0.7f * e)) using (var pen = new Pen(D(140, ink), Math.Max(1, 0.09f * e)) { DashStyle = DashStyle.Dash }) g.DrawPath(pen, p);
            float gap = r.Width / Math.Max(1, keys.Count); d = Math.Min(d, gap); for (int i = 0; i < keys.Count; i++) CmpKey(g, m, z, keys[i], r.X + gap * (i + 0.5f), r.Y + r.Height / 2, d, Math.Min(1.5f * e, d * 0.62f), e, ink, plate, inPlate);
        }
        static void CmpKeysRow(Graphics g, MiniModel m, List<MiniZone> z, List<string> keys, RectangleF r, float d, float e) { CmpRow(g, m, z, keys, r, d, e, W, W, Color.FromArgb(0x17, 0x14, 0x1C)); }
        static void CmpSeek(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e, float small = 0.82f)
        {
            float side = (m.Dur >= 3600 ? 3.7f : 2.7f) * e * small / 0.82f; var bar = new RectangleF(r.X + side, r.Y + r.Height / 2 - 0.14f * e, r.Width - 2 * side, 0.28f * e);
            Text(g, Time(m.Pos), 'l', small * e, FontStyle.Regular, Soft1, new RectangleF(r.X, r.Y, side, r.Height)); Text(g, "-" + Time(m.Dur - m.Pos), 'l', small * e, FontStyle.Regular, Soft1, new RectangleF(bar.Right, r.Y, side, r.Height), StringAlignment.Far);
            Bar(g, m, bar, W, Color.FromArgb(66, W), true); if (!m.Edit) z.Add(new MiniZone { R = new RectangleF(bar.X, r.Y, bar.Width, r.Height), Op = "seek", Tip = "" });
        }
        static void CmpName(Graphics g, MiniModel m, RectangleF r, float e, Color ink, float big = 1)
        {
            RunText(g, m, m.Title, "", big * e, new RectangleF(r.X, r.Y, r.Width, big * 1.3f * e), FontStyle.Regular, ink); Text(g, m.Artist, 't', 0.875f * e, FontStyle.Regular, A(ink == W ? 205 : 190, ink), new RectangleF(r.X, r.Y + big * 1.28f * e, r.Width, 1.15f * e));
        }
        static void Edge(Graphics g, GraphicsPath p, float e) { using (var pen = new Pen(Color.FromArgb(38, W), Math.Max(1, e / 16))) g.DrawPath(pen, p); }
        static void Handle(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e)
        {
            var c = new RectangleF(r.X + r.Width / 2 - 1.3f * e, r.Y - 1.05f * e, 2.6f * e, 0.32f * e); using (var p = Round(new RectangleF(c.X - 1, c.Y, c.Width + 2, c.Height + 2), 0.2f * e)) using (var b = new SolidBrush(Color.FromArgb(110, 0, 0, 0))) g.FillPath(b, p); using (var p = Round(c, 0.16f * e)) using (var b = new SolidBrush(Color.FromArgb(m.HotOp == "cover" ? 255 : 205, W))) g.FillPath(b, p);
            var hit = new RectangleF(r.X + r.Width / 2 - 3 * e, r.Y - 1.7f * e, 6 * e, 1.6f * e); using (var b = new SolidBrush(Color.FromArgb(1, 0, 0, 0))) g.FillRectangle(b, hit); z.Add(new MiniZone { R = hit, Op = "cover", Tip = "Drag to move" });
        }

        // ───────────── the look ─────────────

        static void CmpLook(Graphics g, MiniModel m, List<MiniZone> z, Size win, float s)
        {
            Ran = false; float e = Em(m, s); var r = CmpBody(m, s);
            switch (m.Pill.Form)
            {
                case "show": Showcase(g, m, z, win, r, e); break;
                case "cube": Cube(g, m, z, win, r, e); break;
                case "tick": Ticket(g, m, z, win, r, e); break;
                case "whl": Wheel(g, m, z, win, r, e); break;
                default: Tile(g, m, z, win, r, e); break;
            }
            if (m.Edit) { float h = (ShelfH(m) - 0.4f) * e, w = Math.Min(win.Width, 22.6f * e), below = m.Pill.Form == "cube" ? 0.6f : 0.4f, above = m.Pill.Form == "cube" || m.Pill.Form == "show" ? 1.8f : 0.4f; Shelf(g, m, z, new RectangleF(m.Pill.Form == "tick" ? r.X + (r.Width - w) / 2 : (win.Width - w) / 2, m.PillUp ? Math.Max(0, r.Y - above * e - h) : r.Bottom + below * e, w, h), e); }
            if (m.PillK < 1) z.Clear();
            z.Add(new MiniZone { R = r, Op = "pill", Tip = "" });
            if (m.Drag.Length > 0) InHand(g, m, e);
            if (m.Bub.Length > 0) Note(g, m, win, e);
        }

        // ───────────── the tile ─────────────

        static float TileCover(MiniModel m) { switch (TileOf(m)) { case "dot": return Math.Min(m.Pill.W, m.Pill.H); case "tower": return Math.Min(m.Pill.W, m.Pill.H - 10); case "full": return 7.6f; } return m.Pill.H; }
        static List<string> TileKeys(MiniModel m)
        {
            var a = SlimMain(m); if (TileOf(m) != "bar") return a; int room = Math.Max(1, (int)((m.Pill.W - m.Pill.H - 6.5f) / 2.55f));
            var first = new[] { "play", "back10", "next", "prev" }.Concat(a).Distinct().Where(a.Contains).Take(room).ToList(); return a.Where(first.Contains).ToList();
        }
        /// <summary>Where the main buttons lie, for dropping one.</summary>
        internal static RectangleF CmpKeys(MiniModel m, RectangleF r, float e)
        {
            if (m.Pill.Form == "show") return new RectangleF(r.X + 0.6f * e, r.Bottom - 4.9f * e, r.Width - 1.2f * e, 2.7f * e);
            if (m.Pill.Form == "tick") return new RectangleF(r.X + 8.3f * e, r.Y + 3.65f * e, 10.4f * e, 2.4f * e);
            string t = TileOf(m); float ch = TileCover(m), h = m.Pill.H;
            if (t == "bar") { float w = TileKeys(m).Count * 2.55f; return new RectangleF(r.Right - (w + 0.3f) * e, r.Y + (h - 2.6f) / 2 * e, w * e, 2.6f * e); }
            if (t == "tower") return new RectangleF(r.X + 0.5f * e, r.Y + (ch + 2.95f) * e, r.Width - e, 2.7f * e);
            float top = t == "full" ? 7.6f : h; return new RectangleF(r.X + (ch + 0.5f) * e, r.Y + ((top - 6.75f) / 2 + 2.4f) * e, r.Width - (ch + 1) * e, 2.7f * e);
        }
        static void Tile(Graphics g, MiniModel m, List<MiniZone> z, Size win, RectangleF r, float e)
        {
            string t = TileOf(m); float ch = TileCover(m) * e, rad = Math.Min(1.1f * e, r.Height / 3);
            Shadow(g, r, rad, 0.5f * e, 0.15f * e);
            using (var p = Round(r, rad))
            {
                Pane(g, m, win, p, r, 84); var c = new RectangleF(r.X, r.Y, t == "tower" ? r.Width : ch, ch); CoverIn(g, m, c, p);
                if (t == "dot")
                {
                    var keys = ch >= 6.4f * e ? new[] { "back10", "play" } : new[] { "play" }; float d = Math.Min(2.6f * e, ch * 0.62f), at = r.X + r.Width / 2 - (keys.Length - 1) * 1.475f * e;
                    foreach (var k in keys) { CmpKey(g, m, z, k, at, r.Y + r.Height / 2, d, d * 0.58f, e, W, A(205, Panel), W, true); at += 2.95f * e; }
                }
                else
                {
                    var row = CmpKeys(m, r, e); float x = c.Right + 0.7f * e, w = r.Right - 0.7f * e - x, y = row.Y - 2.45f * e;
                    if (t == "tower") { x = r.X + 0.7f * e; w = r.Width - 1.4f * e; }
                    if (t == "bar") { x = c.Right + 0.7f * e; w = row.X - 0.3f * e - x; bool two = m.Pill.H >= 2.9f; if (w > e) { if (two) CmpName(g, m, new RectangleF(x, r.Y + (r.Height - 2.45f * e) / 2, w, 0), e, W); else RunText(g, m, m.Title, "", e, new RectangleF(x, r.Y, w, r.Height)); } }
                    else { CmpName(g, m, new RectangleF(x, y, w, 0), e, W); CmpSeek(g, m, z, new RectangleF(x, row.Bottom, w, 1.7f * e), e); }
                    CmpKeysRow(g, m, z, TileKeys(m), row, 2.45f * e, e);
                }
                if (t == "dot" || t == "bar")
                {
                    var l = new RectangleF(r.X, r.Bottom - 0.24f * e, r.Width, 0.24f * e); using (var b = new SolidBrush(Color.FromArgb(66, W))) PartOf(g, p, l, b); using (var b = new SolidBrush(W)) PartOf(g, p, new RectangleF(l.X, l.Y, (float)(l.Width * m.Frac), l.Height), b);
                    if (t == "bar" && !m.Edit) z.Add(new MiniZone { R = new RectangleF(r.X, r.Bottom - 0.5f * e, r.Width - 1.2f * e, 0.5f * e), Op = "seek", Tip = "" });
                }
                float head = TileHead(m);
                if (TileMore(m))
                {
                    var rest = m.Pill.Known.Where(k => !SlimMain(m).Contains(k)).Take(Math.Min(7, (int)((m.Pill.W - 1) / 2.6f))).ToList(); bool ed = m.Edit; m.Edit = false; CmpKeysRow(g, m, ed ? new List<MiniZone>() : z, rest, new RectangleF(r.X + 0.4f * e, r.Y + head * e, r.Width - 0.8f * e, 2.7f * e), 2.45f * e, e); m.Edit = ed;
                }
                if (TilePages(m)) CmpPage(g, m, z, RectangleF.FromLTRB(r.X, r.Y + (head + 2.8f) * e, r.Right, r.Bottom), e, false);
                Edge(g, p, e); z.Add(new MiniZone { R = c, Op = "cover", Tip = t == "dot" ? "" : "Drag to move" });
            }
            if (m.Over && !m.Edit)
            {
                float d = 0.45f * e, x = r.Right - d, y = r.Bottom - d; foreach (bool dark in new[] { true, false }) using (var pen = new Pen(dark ? Color.FromArgb(150, 0, 0, 0) : Color.FromArgb(m.HotOp == "tile" ? 255 : 190, W), (dark ? 0.32f : 0.16f) * e) { StartCap = LineCap.Round, EndCap = LineCap.Round, LineJoin = LineJoin.Round }) g.DrawLines(pen, new[] { P(x - 0.65f * e, y), P(x, y), P(x, y - 0.65f * e) });
                z.Add(new MiniZone { R = new RectangleF(r.Right - 1.4f * e, r.Bottom - 1.4f * e, 1.4f * e, 1.4f * e), Op = "tile", Tip = "Pull it: the tile rebuilds itself" });
            }
        }

        // ───────────── the showcase ─────────────

        static void Showcase(Graphics g, MiniModel m, List<MiniZone> z, Size win, RectangleF r, float e)
        {
            Handle(g, m, z, r, e); Shadow(g, r, 1.2f * e, 0.5f * e, 0.15f * e); float open = Mix(m.PhWas > 0 ? 1 : 0, m.Ph > 0 ? 1 : 0, Ease(m.PillK));
            using (var p = Round(r, 1.2f * e))
            {
                using (var b = new SolidBrush(Color.Black)) g.FillPath(b, p); int now = m.Queue.FindIndex(q => q.Now);
                for (int d = -1; d <= 1; d++)
                {
                    var c = new RectangleF(r.X + m.FlipX + d * r.Width, r.Y, r.Width, r.Height); var on = RectangleF.Intersect(c, r); if (on.Width < 1) continue;
                    var self = d == 0 && m.Clock < 3 && m.Cover == m.CoverOld ? m.Queue.Find(q => q.Title == m.Title && q.Pic != null) : null;
                    if (d == 0 && self == null) { var keep = g.Save(); g.SetClip(r, CombineMode.Intersect); CoverIn(g, m, c, p); g.Restore(keep); continue; }
                    var song = self != null ? self : now >= 0 && now + d >= 0 && now + d < m.Queue.Count ? m.Queue[now + d] : null; var was = g.Save(); g.SetClip(on, CombineMode.Intersect);
                    if (song != null && song.Pic != null) using (var b = new TextureBrush(song.Pic, WrapMode.TileFlipXY)) { float k = c.Width / song.Pic.Width; b.TranslateTransform(c.X, c.Y); b.ScaleTransform(k, k); g.FillPath(b, p); }
                    else { using (var b = new SolidBrush(m.C2)) g.FillPath(b, p); if (song != null) Text(g, song.Title, 't', 1.1f * e, FontStyle.Bold, W, RectangleF.Inflate(c, -e, 0), StringAlignment.Center); }
                    g.Restore(was);
                }
                var shade = new RectangleF(r.X, r.Bottom - 10.4f * e, r.Width, 10.4f * e);
                using (var b = new LinearGradientBrush(RectangleF.Inflate(shade, 0, 1), Color.Transparent, Color.Black, 90f)) { b.InterpolationColors = new ColorBlend { Positions = new[] { 0, 0.45f, 1 }, Colors = new[] { Color.FromArgb(0, 0, 0, 0), Color.FromArgb(175, 0, 0, 0), Color.FromArgb(225, 0, 0, 0) } }; PartOf(g, p, shade, b); }
                see = 1 - open; if (open < 1)
                {
                    var row = CmpKeys(m, r, e); var nm = new RectangleF(r.X + 0.8f * e, row.Y - 2.75f * e, r.Width - 1.6f * e, 2.6f * e); CmpName(g, m, nm, e, W, 1.1f); CmpKeysRow(g, m, z, SlimMain(m), row, 2.45f * e, e); CmpSeek(g, m, z, new RectangleF(nm.X, row.Bottom, nm.Width, 1.8f * e), e);
                    if (!m.Edit) z.Add(new MiniZone { R = nm, Op = "nm", Tip = "Lyrics and the queue" });
                }
                see = 1; if (open > 0.02f) { if (m.Ph > 0) z.RemoveAll(q => q.Op != "cover"); using (var b = new SolidBrush(Color.FromArgb((int)(226 * open), Panel))) g.FillPath(b, p); see = open; CmpPage(g, m, z, r, e, true); see = 1; }
                Edge(g, p, e);
            }
        }

        // ───────────── the cube ─────────────

        static void Face(Graphics g, MiniModel m, List<MiniZone> z, Size win, RectangleF r, float e, int i)
        {
            using (var p = Round(r, 0.7f * e))
            {
                Pane(g, m, win, p, r, 84);
                if (i == 0)
                {
                    CoverIn(g, m, r, p); var low = new RectangleF(r.X, r.Bottom - 4.7f * e, r.Width, 4.7f * e); using (var b = new LinearGradientBrush(RectangleF.Inflate(low, 0, 1), Color.FromArgb(0, 0, 0, 0), Color.FromArgb(210, 0, 0, 0), 90f)) PartOf(g, p, low, b);
                    CmpName(g, m, new RectangleF(r.X + 0.8f * e, r.Bottom - 3.1f * e, r.Width - 1.6f * e, 0), e, W);
                }
                else if (i == 1)
                {
                    var keys = m.Pill.Main.Take(m.Pill.Face).ToList(); int cols = m.Pill.Face == 4 ? 2 : 3, rows = (m.Pill.Face + cols - 1) / cols; float d = (m.Pill.Face == 4 ? 4.4f : m.Pill.Face == 6 ? 3.6f : 3.1f) * e, w = (r.Width - e) / cols, h = (r.Height - 2.5f * e) / rows;
                    for (int j = 0; j < keys.Count; j++) CmpKey(g, m, z, keys[j], r.X + 0.5f * e + (j % cols + 0.5f) * w, r.Y + 0.5f * e + (j / cols + 0.5f) * h, d, m.Pill.Face == 4 ? 2 * e : 1.5f * e, e, W, W, Color.FromArgb(0x17, 0x14, 0x1C));
                    CmpSeek(g, m, z, new RectangleF(r.X + 0.7f * e, r.Bottom - 1.95f * e, r.Width - 1.4f * e, 1.7f * e), e);
                }
                else { var page = RectangleF.Inflate(r, -0.1f * e, -0.3f * e); var keep = g.Save(); g.SetClip(page, CombineMode.Intersect); if (i == 2) Words(g, m, z, page, e); else Songs(g, m, z, page, e); g.Restore(keep); }
                Edge(g, p, e);
            }
        }
        /// <summary>Which of the cube's buttons is under the point; -1 when none is.</summary>
        internal static int CubeCell(MiniModel m, RectangleF r, float e, PointF p)
        {
            int cols = m.Pill.Face == 4 ? 2 : 3, rows = (m.Pill.Face + cols - 1) / cols; float x = p.X - r.X - 0.5f * e, y = p.Y - r.Y - 0.5f * e, w = (r.Width - e) / cols, h = (r.Height - 2.5f * e) / rows;
            return x < 0 || y < 0 || x >= w * cols || y >= h * rows ? -1 : (int)(y / h) * cols + (int)(x / w);
        }
        static void Cube(Graphics g, MiniModel m, List<MiniZone> z, Size win, RectangleF r, float e)
        {
            Handle(g, m, z, r, e); int near = FaceOf(m.Cube); float off = m.Cube - 90 * (float)Math.Round(m.Cube / 90);
            if (Math.Abs(off) < 0.05f) { Shadow(g, r, 0.7f * e, 0.4f * e, 0.12f * e); Face(g, m, z, win, r, e, near); } else Turned(g, m, win, r, e);
            if (!m.Edit)
                for (int i = 0; i < 4; i++)
                {
                    float cx = r.X + r.Width / 2 + (i - 1.5f) * 2.2f * e, cy = r.Bottom + 0.9f * e, d = (i == near ? 0.72f : 0.5f) * e; var hit = new RectangleF(cx - 1.1f * e, cy - 0.7f * e, 2.2f * e, 1.4f * e); using (var b = new SolidBrush(Color.FromArgb(1, 0, 0, 0))) g.FillRectangle(b, hit);
                    using (var b = new SolidBrush(Color.FromArgb(110, 0, 0, 0))) g.FillEllipse(b, cx - d / 2 - 1, cy - d / 2, d + 2, d + 2); using (var b = new SolidBrush(Color.FromArgb(i == near || m.Hot == z.Count ? 255 : 135, W))) g.FillEllipse(b, cx - d / 2, cy - d / 2, d, d);
                    z.Add(new MiniZone { R = hit, Op = "face:" + i, Tip = i == 0 ? "The cover" : i == 1 ? "Buttons" : i == 2 ? "Lyrics" : "Up next" });
                }
        }

        static byte[] cubeRaw; static Bitmap cubeTo;
        /// <summary>The cube on its way: each face is drawn once and laid out column by column, as it would be seen from 44 em away. GDI+ has no perspective of its own.</summary>
        static void Turned(Graphics g, MiniModel m, Size win, RectangleF r, float e)
        {
            var at = Rectangle.Round(r); int pad = (int)Math.Ceiling(1.9f * e), up = (int)Math.Ceiling(0.6f * e), w = at.Width + 2 * pad, h = at.Height + 2 * up; if (w < 4 || h < 4) return;
            if (cubeTo == null || cubeTo.Width != w || cubeTo.Height != h) { if (cubeTo != null) cubeTo.Dispose(); cubeTo = new Bitmap(w, h, PixelFormat.Format32bppPArgb); }
            int stride = w * 4; if (cubeRaw == null || cubeRaw.Length != stride * h) cubeRaw = new byte[stride * h]; else Array.Clear(cubeRaw, 0, cubeRaw.Length);
            double half = CubeE / 2, far = 44;
            for (int f = 0; f < 4; f++)
            {
                double a = ((f * 90 - m.Cube) % 360 + 540) % 360 - 180; if (a < -180) a += 360; double si = Math.Sin(a * Math.PI / 180), co = Math.Cos(a * Math.PI / 180); if (co <= half / (far + half)) continue;
                int face = f; string key = "cube" + f + SongKey(m) + m.Pill.Key + (f == 1 ? m.Like + m.Repeat + m.Sleep + (int)m.Pos : f == 2 ? m.WordsY.ToString("0.0") + m.Lines.Count + "," + m.LineAt : f == 3 ? m.ScrollY.ToString("0.0") + "q" + m.QueueAt : "") + (m.Pill.Tone == "mica" ? "b" + m.BackAt : "");
                bool run = m.Run; m.Run = false; var kept = LayerOf(key, at, new List<MiniZone>(), (q, y) => Face(q, m, y, win, at, e, face)); m.Run = run;
                int sw = kept.B.Width, sh = kept.B.Height; var bits = kept.B.LockBits(new Rectangle(0, 0, sw, sh), ImageLockMode.ReadOnly, PixelFormat.Format32bppPArgb); int ss = bits.Stride; var src = new byte[ss * sh]; Marshal.Copy(bits.Scan0, src, 0, src.Length); kept.B.UnlockBits(bits);
                float light = 1 - (float)Math.Min(0.6, Math.Abs(a) / 130);
                for (int x = 0; x < w; x++)
                {
                    double X = (x + 0.5 - w / 2.0) / e, u = (far * half * si - X * (far + half - half * co)) / (X * si - far * co); if (u < -half || u > half) continue;
                    double k = far / (far + u * si - half * co + half); float sx = (float)((u + half) * e - 0.5); int x0 = (int)Math.Floor(sx); float fx = sx - x0; int xa = Math.Max(0, Math.Min(sw - 1, x0)) * 4, xb = Math.Max(0, Math.Min(sw - 1, x0 + 1)) * 4;
                    for (int y = 0; y < h; y++)
                    {
                        float sy = (float)((y + 0.5 - h / 2.0) / k + sh / 2.0 - 0.5); int y0 = (int)Math.Floor(sy); if (y0 < -1 || y0 >= sh) continue; float fy = sy - y0; int o = y * stride + x * 4; if (cubeRaw[o + 3] == 255) continue;
                        float c00 = y0 < 0 ? 0 : (1 - fx) * (1 - fy), c10 = y0 < 0 ? 0 : fx * (1 - fy), c01 = y0 + 1 >= sh ? 0 : (1 - fx) * fy, c11 = y0 + 1 >= sh ? 0 : fx * fy; int ra = Math.Max(0, y0) * ss, rb = Math.Min(sh - 1, y0 + 1) * ss;
                        for (int c = 0; c < 4; c++) { float v = src[ra + xa + c] * c00 + src[ra + xb + c] * c10 + src[rb + xa + c] * c01 + src[rb + xb + c] * c11; byte n = (byte)(c < 3 ? v * light : v + 0.5f); if (n > cubeRaw[o + c]) cubeRaw[o + c] = n; }
                    }
                }
            }
            var to = cubeTo.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.WriteOnly, PixelFormat.Format32bppPArgb); for (int y = 0; y < h; y++) Marshal.Copy(cubeRaw, y * stride, new IntPtr(to.Scan0.ToInt64() + (long)y * to.Stride), stride); cubeTo.UnlockBits(to);
            var was = g.InterpolationMode; g.InterpolationMode = InterpolationMode.NearestNeighbor; g.DrawImage(cubeTo, new Rectangle(at.X - pad, at.Y - up, w, h), 0, 0, w, h, GraphicsUnit.Pixel); g.InterpolationMode = was;
        }

        // ───────────── the ticket ─────────────

        static int[] ticks;
        static Color[] PaperOf(MiniModel m) { return m.Pill.Paper == "dark" ? new[] { Color.FromArgb(0x1C, 0x1A, 0x22), Color.FromArgb(0xF3, 0xEE, 0xE6) } : m.Pill.Paper == "tint" ? new[] { Blend(m.C1, Color.FromArgb(0xFF, 0xF6, 0xEA), 0.6f), Color.FromArgb(0x20, 0x1A, 0x22) } : new[] { Color.FromArgb(0xF4, 0xEA, 0xD6), Color.FromArgb(0x2B, 0x22, 0x1C) }; }
        /// <summary>A piece of paper with bites out of the corners where it's perforated.</summary>
        static GraphicsPath Bitten(RectangleF r, float rad, float bite, bool atRight)
        {
            var p = new GraphicsPath(); float d = 2 * rad, b = 2 * bite;
            if (atRight) { p.AddArc(r.X, r.Y, d, d, 180, 90); p.AddArc(r.Right - bite, r.Y - bite, b, b, 180, -90); p.AddArc(r.Right - bite, r.Bottom - bite, b, b, 270, -90); p.AddArc(r.X, r.Bottom - d, d, d, 90, 90); }
            else { p.AddArc(r.X - bite, r.Y - bite, b, b, 90, -90); p.AddArc(r.Right - d, r.Y, d, d, 270, 90); p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90); p.AddArc(r.X - bite, r.Bottom - bite, b, b, 0, -90); }
            p.CloseFigure(); return p;
        }
        static void Ticket(Graphics g, MiniModel m, List<MiniZone> z, Size win, RectangleF r, float e)
        {
            var pc = PaperOf(m); var x = CmpExt(m, r, e); float open = x.Height / (ExtH * e);
            if (x.Height > 2) using (var p = m.PillUp ? Corners(x, e, e, 0, 0) : Corners(x, 0, 0, e, e))
            {
                Pane(g, m, win, p, x, 84); var keep = g.Save(); g.SetClip(x, CombineMode.Intersect); see = Math.Min(1, open); CmpPage(g, m, z, m.PillUp ? new RectangleF(x.X, x.Y, x.Width, ExtH * e) : new RectangleF(x.X, x.Bottom - ExtH * e, x.Width, ExtH * e), e, true); see = 1; g.Restore(keep); Edge(g, p, e);
            }
            var a = new RectangleF(r.X, r.Y, r.Width - 4.6f * e, r.Height); var b1 = new RectangleF(a.Right, r.Y, 4.6f * e, r.Height); bool whole = m.StubX == 0 && m.StubY == 0 && m.StubK == 0;
            Shadow(g, whole && m.StubIn >= 1 ? r : a, 0.7f * e, 0.5f * e, 0.25f * e);
            using (var p = Bitten(a, 0.7f * e, 0.6f * e, true)) using (var b = new SolidBrush(pc[0])) g.FillPath(b, p);
            using (var pen = new Pen(A(115, pc[1]), 0.13f * e) { DashStyle = DashStyle.Dash }) g.DrawLine(pen, a.Right - 0.07f * e, r.Y + 0.75f * e, a.Right - 0.07f * e, r.Bottom - 0.75f * e);
            RectangleF c = Rectangle.Round(new RectangleF(r.X + 1.1f * e, r.Y + 1.2f * e, 6.6f * e, 6.6f * e)); Cover(g, m, c, 0.4f * e); z.Add(new MiniZone { R = c, Op = "cover", Tip = "Drag to move" });
            var row = CmpKeys(m, r, e); var nm = new RectangleF(row.X + 0.2f * e, r.Y + 0.75f * e, row.Width - 0.2f * e, 2.8f * e); CmpName(g, m, nm, e, pc[1], 1.15f); if (!m.Edit) z.Add(new MiniZone { R = nm, Op = "nm", Tip = "Lyrics and the queue" });
            CmpRow(g, m, z, SlimMain(m), row, 2.2f * e, e, pc[1], pc[1], pc[0]);
            // the barcode is the way through the song
            if (ticks == null) { int v = 7; ticks = Enumerable.Range(0, 74).Select(i => { v = (v * 73 + 41) % 97; return 1 + v % 3; }).ToArray(); }
            var bar = new RectangleF(nm.X, r.Bottom - 2.55f * e, nm.Width, 1.9f * e); float one = bar.Width / ticks.Sum(), at = bar.X; var old = new List<RectangleF>(); var yet = new List<RectangleF>(); for (int i = 0; i < ticks.Length; i++) { float w = ticks[i] * one; if (i % 2 == 0) { ((at - bar.X) / bar.Width <= m.Frac ? old : yet).Add(new RectangleF(at, bar.Y, w, bar.Height)); } at += w; }
            Sticks(g, yet, A(62, pc[1])); Sticks(g, old, pc[1]); if (!m.Edit) z.Add(new MiniZone { R = bar, Op = "seek", Tip = "" });
            // the stub: the next song. Pulled far enough, it comes off
            float gone = Ease(m.StubK), fresh = Ease(m.StubIn), dx = Math.Min(4.4f * e, m.StubX) + m.StubK * 2.4f * e, dy = Math.Min(3 * e, m.StubY) + m.StubK * 2.2f * e, pull = (Math.Max(0, m.StubX) + Math.Max(0, m.StubY) * 0.6f) / e; bool off = pull >= 2.9f || m.StubK > 0;
            if (m.StubK >= 1) return; see = (1 - m.StubK) * fresh;
            var st = g.Save(); if (!off) { dx = dy = 0; } g.TranslateTransform(b1.X + dx - (1 - fresh) * 3 * e, b1.Bottom + dy); g.RotateTransform(off ? 14 + pull * 1.3f + gone * 24 : Math.Min(14, pull * 4.8f)); g.TranslateTransform(-b1.X, -b1.Bottom);
            using (var p = Bitten(b1, 0.7f * e, 0.6f * e, false)) using (var b = new SolidBrush(D(255, pc[0]))) g.FillPath(b, p);
            Icon(g, "next", new RectangleF(b1.X + b1.Width / 2 - 0.75f * e, b1.Bottom - 2.3f * e, 1.5f * e, 1.5f * e), pc[1]);
            string next = m.Next; int now = m.Queue.FindIndex(q => q.Now); if (now >= 0 && now + 1 < m.Queue.Count) next = m.Queue[now + 1].Title;
            g.TranslateTransform(b1.X + b1.Width / 2 - 1.3f * e, b1.Y + 6.4f * e); g.RotateTransform(-90); float len = 5.6f * e; Text(g, Lang.T("Next up"), 't', 0.8f * e, FontStyle.Regular, A(185, pc[1]), new RectangleF(0, 0, len, 1.2f * e)); Text(g, next, 't', 0.95f * e, FontStyle.Bold, pc[1], new RectangleF(0, 1.2f * e, len, 1.4f * e)); g.Restore(st); see = 1;
            if (!m.Edit) z.Add(new MiniZone { R = b1, Op = "stub", Tip = "Tear it off for the next song" });
        }

        // ───────────── the click wheel ─────────────

        static void Wheel(Graphics g, MiniModel m, List<MiniZone> z, Size win, RectangleF r, float e)
        {
            string how = m.Pill.Body; var dark = Color.FromArgb(0x4A, 0x45, 0x50); Color a, b0, ink, disc;
            if (how == "white") { a = Color.FromArgb(0xFA, 0xF8, 0xF4); b0 = Color.FromArgb(0xD6, 0xD2, 0xCC); ink = dark; disc = W; }
            else if (how == "black") { a = Color.FromArgb(0x3A, 0x37, 0x42); b0 = Color.FromArgb(0x1B, 0x19, 0x20); ink = Color.FromArgb(0xF3, 0xEE, 0xE6); disc = Color.FromArgb(0x0F, 0x0E, 0x13); }
            else if (how == "clear") { a = Color.FromArgb(105, W); b0 = Color.FromArgb(58, W); ink = W; disc = Color.FromArgb(184, Panel); }
            else { a = Blend(m.C1, W, 0.12f); b0 = Blend(m.C1, Color.Black, 0.18f); ink = dark; disc = Color.FromArgb(0xF7, 0xF2, 0xEC); }
            Shadow(g, r, 1.5f * e, 0.6f * e, 0.2f * e);
            using (var p = Round(r, 1.5f * e))
            {
                if (how == "clear") { var old = g.CompositingMode; g.CompositingMode = CompositingMode.SourceCopy; using (var q = new SolidBrush(Color.FromArgb(1, 0, 0, 0))) g.FillPath(q, p); g.CompositingMode = old; }
                Down(g, p, r, a, b0); using (var pen = new Pen(Color.FromArgb(how == "black" ? 50 : 130, W), Math.Max(1, 0.09f * e))) g.DrawPath(pen, p);
            }
            var scr = new RectangleF(r.X + 0.8f * e, r.Y + 0.8f * e, r.Width - 1.6f * e, 8.4f * e);
            using (var p = Round(scr, 0.6f * e))
            {
                Pane(g, m, win, p, scr, 84); using (var pen = new Pen(Color.FromArgb(90, 0, 0, 0), 0.14f * e)) g.DrawPath(pen, p);
                if (m.Pick >= 0 && m.Queue.Count > 0)
                {
                    int first = Math.Max(0, Math.Min(m.Queue.Count - 3, m.Pick - 1));
                    for (int i = first; i < Math.Min(m.Queue.Count, first + 3); i++)
                    {
                        var q = m.Queue[i]; var li = new RectangleF(scr.X, scr.Y + (i - first) * 2.8f * e, scr.Width, 2.8f * e); bool on = i == m.Pick; var c = on ? Color.FromArgb(0x17, 0x14, 0x1C) : W; if (on) using (var b = new SolidBrush(W)) PartOf(g, p, li, b);
                        Thumb(g, q, new RectangleF(li.X + 0.5f * e, li.Y + 0.3f * e, 2.2f * e, 2.2f * e), 0.3f * e); float tx = li.X + 3.2f * e, tw = li.Right - 0.5f * e - tx; Text(g, q.Title, 't', 0.92f * e, FontStyle.Bold, c, new RectangleF(tx, li.Y + 0.2f * e, tw, 1.3f * e)); Text(g, q.By, 't', 0.8f * e, FontStyle.Regular, A(205, c), new RectangleF(tx, li.Y + 1.4f * e, tw, 1.1f * e));
                        z.Add(new MiniZone { R = li, Op = "pick:" + i, Tip = "" });
                    }
                }
                else
                {
                    RectangleF c = Rectangle.Round(new RectangleF(scr.X + 0.6f * e, scr.Y + 1.05f * e, 4.6f * e, 4.6f * e)); Cover(g, m, c, 0.35f * e); float tx = c.Right + 0.6f * e, tw = scr.Right - 0.5f * e - tx;
                    RunText(g, m, m.Title, "", e, new RectangleF(tx, c.Y + 0.9f * e, tw, 1.35f * e)); Text(g, m.Artist, 't', 0.84f * e, FontStyle.Regular, Soft1, new RectangleF(tx, c.Y + 2.3f * e, tw, 1.2f * e)); CmpSeek(g, m, z, new RectangleF(scr.X + 0.5f * e, scr.Bottom - 2.1f * e, scr.Width - e, 1.7f * e), e, 0.72f);
                }
            }
            z.Add(new MiniZone { R = scr, Op = "cover", Tip = m.Pick >= 0 ? "" : "Drag to move" });
            var wh = CmpRing(m, r, e); float cx = wh.X + wh.Width / 2, cy = wh.Y + wh.Height / 2;
            using (var b = new SolidBrush(disc)) g.FillEllipse(b, wh); using (var pen = new Pen(Color.FromArgb(45, 0, 0, 0), 0.12f * e)) g.DrawEllipse(pen, RectangleF.Inflate(wh, -0.06f * e, -0.06f * e));
            double an = (m.Ring - 45) * Math.PI / 180; using (var b = new SolidBrush(A(48, ink))) g.FillEllipse(b, cx + 4 * e * (float)Math.Cos(an) - 0.5f * e, cy + 4 * e * (float)Math.Sin(an) - 0.5f * e, e, e); // the dent for the finger
            CmpKey(g, m, z, "back10", cx, cy - 4 * e, 2.6f * e, 1.5f * e, e, ink, ink, disc); CmpKey(g, m, z, "next", cx + 4 * e, cy, 2.6f * e, 1.5f * e, e, ink, ink, disc); CmpKey(g, m, z, "prev", cx - 4 * e, cy, 2.6f * e, 1.5f * e, e, ink, ink, disc);
            var lr = new RectangleF(cx - 1.3f * e, cy + 2.7f * e, 2.6f * e, 2.6f * e); CmpDisc(g, m, z, lr, ink); Icon(g, "list", RectangleF.Inflate(lr, -0.55f * e, -0.55f * e), ink); z.Add(new MiniZone { R = lr, Op = "list", Tip = "The queue" });
            var mid = new RectangleF(cx - 2.2f * e, cy - 2.2f * e, 4.4f * e, 4.4f * e); using (var p = new GraphicsPath()) { p.AddEllipse(mid); Down(g, p, mid, how == "clear" ? Color.FromArgb(70, W) : a, how == "clear" ? Color.FromArgb(45, W) : b0); } using (var pen = new Pen(Color.FromArgb(55, 0, 0, 0), 0.1f * e)) g.DrawEllipse(pen, mid);
            CmpDisc(g, m, z, mid, ink); KeyIcon(g, m, "play", cx, cy, 1.9f * e, ink); z.Add(new MiniZone { R = mid, Op = "k:play", Tip = "Play or pause" });
            z.Add(new MiniZone { R = wh, Op = "ring", Tip = "", In = q => (q.X - cx) * (q.X - cx) + (q.Y - cy) * (q.Y - cy) <= wh.Width * wh.Width / 4 });
        }
        internal static RectangleF CmpRing(MiniModel m, RectangleF r, float e) { return new RectangleF(r.X + r.Width / 2 - 5.5f * e, r.Y + 10.1f * e, 11 * e, 11 * e); }
    }
}
