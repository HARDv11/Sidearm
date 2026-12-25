using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.Linq;
using System.Runtime.InteropServices;

namespace Sidearm
{
    /// <summary>
    /// 1.0: the record, in four forms: a sleeve with the disc looking out of it, a soft tray, a turntable whose needle shows the
    /// time, and a bare disc. Any of them can be tucked behind a side of the screen, half a disc with its buttons on the half you see.
    /// Everything is measured in U, a hundredth of the disc's diameter, so it can be made any size.
    /// </summary>
    internal static partial class MiniPaint
    {
        public static readonly string[] Forms = { "sleeve", "tray", "deck", "disc" }, Waxes = { "tint", "clear", "marble", "holo", "black" };
        public const int DiscMin = 120, DiscMax = 420;

        /// <summary>Where the record's parts are in its window, in pixels. Body is what you see at rest; the rest of the window is for shadows and what slides out.</summary>
        internal sealed class Rec
        {
            public float U, S, Cx, Cy, Grow; public Size Win; public RectangleF Body, List;
            public float R { get { return 50 * U; } }
        }

        static float TextPx(float u, float s) { return Math.Max(13 * s, 7.2f * u); }

        public static Rec Lay(MiniModel m, double scale)
        {
            float s = (float)scale, u = m.Disc / 100f * s, pad = (float)Math.Ceiling(Math.Max(15 * s, 9 * u)), w, h, l = pad, t = pad, r = pad, b = pad;
            var k = new Rec { U = u, S = s };
            if (m.Dock.Length > 0)
            {
                bool side = m.Dock == "l" || m.Dock == "r"; float pw = 262 * s, ph = 70 * s;
                w = (side ? 54 : 100) * u; h = (side ? 100 : 54) * u;
                if (m.Dock == "l") { l = 0; r = pw; } if (m.Dock == "r") { r = 0; l = pw; }
                if (!side) l = r = Math.Max(pad, (pw - w) / 2); if (m.Dock == "t") { t = 0; b = ph; } if (m.Dock == "b") { b = 0; t = ph; }
            }
            else if (m.Form == "tray")
            {
                w = h = 118 * u; k.Grow = Math.Max(1, TextPx(u, s) * 2.5f + Math.Max(4 * s, 2 * u) + Math.Max(36 * s, 21 * u) + 11 * u);
                if (m.Always) h += k.Grow; else if (m.Up) t += k.Grow; else b += k.Grow;
            }
            else if (m.Form == "deck") { w = 166 * u; h = 112 * u + Math.Max(48 * s, 27 * u); }
            else if (m.Form == "disc") w = h = 100 * u;
            else { w = 150 * u; h = 104 * u; }
            var ls = ListSize(m, scale); bool list = m.List || m.ListK > 0; float sh = 14 * s;
            if (list) { l = Math.Max(l, sh - m.ListAt.X); t = Math.Max(t, sh - m.ListAt.Y); r = Math.Max(r, m.ListAt.X + ls.Width + sh - w); b = Math.Max(b, m.ListAt.Y + ls.Height + sh - h); }
            l = (float)Math.Ceiling(l); t = (float)Math.Ceiling(t); w = (float)Math.Round(w); h = (float)Math.Round(h);
            k.Body = new RectangleF(l, t, w, h); k.Win = new Size((int)Math.Ceiling(l + w + r), (int)Math.Ceiling(t + h + b));
            if (list) k.List = new RectangleF(l + m.ListAt.X, t + m.ListAt.Y, ls.Width, ls.Height);
            float cx = 50, cy = 50;
            if (m.Dock == "l") cx = 4; else if (m.Dock == "t") cy = 4;
            else if (m.Dock.Length > 0) { }
            else if (m.Form == "tray") cx = cy = 59;
            else if (m.Form == "deck") cx = cy = 57;
            else if (m.Form != "disc") { float e = 1 - (1 - m.Slide) * (1 - m.Slide) * (1 - m.Slide); cy = 52; cx = m.Flip ? 50 + 40 * e : 100 - 40 * e; }
            k.Cx = l + cx * u; k.Cy = t + cy * u;
            return k;
        }

        /// <summary>The queue beside the record: up to five songs in sight.</summary>
        internal static SizeF ListSize(MiniModel m, double scale) { float e = (float)(16 * scale); return new SizeF((float)Math.Round(17.5f * e), (float)Math.Round((ListRows(m) * RowEm + 0.9f) * e)); }
        internal static int ListRows(MiniModel m) { return Math.Max(2, Math.Min(5, m.Queue.Count)); }

        // the tonearm: its pivot, its length, and the needle's way from the rim to the label
        const float ArmX = 147, ArmY = 19, ArmLen = 84, ArmOut = 47, ArmWay = 17;
        internal static float ArmAt(double frac)
        {
            double dx = 57 - ArmX, dy = 57 - ArmY, d = Math.Sqrt(dx * dx + dy * dy), r = ArmOut - frac * ArmWay;
            return (float)((Math.Atan2(dy, dx) - Math.Acos((d * d + ArmLen * ArmLen - r * r) / (2 * d * ArmLen))) * 180 / Math.PI);
        }
        /// <summary>How far into the song the needle is when it's this far from the middle.</summary>
        internal static double ArmFrac(double dist, double u) { return Math.Max(0, Math.Min(1, (ArmOut - dist / u) / ArmWay)); }

        // ───────────── the vinyl, painted pixel by pixel once per size and color ─────────────

        static readonly Color[] Holo = { Color.FromArgb(0x7F, 0xE8, 0xFF), Color.FromArgb(0x8A, 0x7B, 0xFF), Color.FromArgb(0xFF, 0x8A, 0xD8), Color.FromArgb(0xFF, 0xE0, 0x8A), Color.FromArgb(0x8A, 0xFF, 0xC4), Color.FromArgb(0x7F, 0xC3, 0xFF), Color.FromArgb(0xC7, 0x8A, 0xFF), Color.FromArgb(0xFF, 0xB5, 0x9A) };
        /// <summary>A soft hill of light around one direction, 0-1.</summary>
        static float Hill(float deg, float at, float half) { float d = Math.Abs(((deg - at) % 360 + 540) % 360 - 180); return d >= half ? 0 : 1 - d / half; }

        /// <summary>The cover's colors are made light enough for words; as vinyl they may be deep and strong.</summary>
        static Color Rich(Color c)
        {
            float l = c.R * 0.3f + c.G * 0.59f + c.B * 0.11f; Func<byte, int> f = v => (int)Math.Max(0, Math.Min(255, (l + (v - l) * 1.45f) * 0.93f));
            return Color.FromArgb(f(c.R), f(c.G), f(c.B));
        }

        /// <summary>part: 'c' only the color (it turns), 'l' only grooves and light (they don't), 'a' both.</summary>
        internal static Bitmap Wax(int px, float rad, string kind, Color c1, Color c2, Color c3, char part)
        {
            c1 = Rich(c1); c2 = Rich(c2); var data = new int[px * px]; float mid = px / 2f, groove = rad / 50 * 1.7f;
            for (int y = 0; y < px; y++)
                for (int x = 0; x < px; x++)
                {
                    float dx = x + 0.5f - mid, dy = y + 0.5f - mid, d = (float)Math.Sqrt(dx * dx + dy * dy), cover = Math.Min(1, rad - d + 0.5f);
                    if (cover <= 0) continue;
                    float q = d / rad, deg = (float)(Math.Atan2(dy, dx) * 180 / Math.PI) + 90, re = 0, gr = 0, bl = 0, al = 0; if (deg < 0) deg += 360;
                    if (part != 'l')
                    {
                        al = 1;
                        if (kind == "black") { re = 25; gr = 25; bl = 29; }
                        else if (kind == "holo")
                        {
                            float f = deg / 45; int i = (int)f % 8; f -= (int)f; var a = Holo[i]; var b = Holo[(i + 1) % 8];
                            re = Mix(a.R, b.R, f); gr = Mix(a.G, b.G, f); bl = Mix(a.B, b.B, f);
                        }
                        else
                        {
                            re = c1.R; gr = c1.G; bl = c1.B;
                            if (kind == "clear") al = q < 0.3f ? 0.8f : Mix(0.8f, 0.5f, (q - 0.3f) / 0.7f);
                            else if (kind == "marble")
                            {
                                float v = Math.Min(1, (Hill(deg + 14 * (float)Math.Sin(q * 7), 118, 62) + Hill(deg - 16 * (float)Math.Sin(q * 6), 322, 66)) * 1.25f);
                                re = Mix(re, c2.R, v); gr = Mix(gr, c2.G, v); bl = Mix(bl, c2.B, v);
                                float ax = dx / rad + 0.52f, ay = dy / rad + 0.40f, bx = dx / rad - 0.52f, by = dy / rad - 0.32f;
                                float sp = Math.Max(1 - ((float)Math.Sqrt(ax * ax + ay * ay) - 0.16f) / 0.34f, 1 - ((float)Math.Sqrt(bx * bx + by * by) - 0.12f) / 0.34f);
                                sp = Math.Max(0, Math.Min(1, sp)); re = Mix(re, c3.R, sp); gr = Mix(gr, c3.G, sp); bl = Mix(bl, c3.B, sp);
                            }
                            else // the cover's color, lit from the upper left
                            {
                                float lx = dx / rad + 0.3f, ly = dy / rad + 0.4f, l = (float)Math.Sqrt(lx * lx + ly * ly) / 1.5f, to = l < 0.55f ? 255 : 0, t = l < 0.55f ? 0.14f * (1 - l / 0.55f) : 0.28f * Math.Min(1, (l - 0.55f) / 0.45f);
                                re = Mix(re, to, t); gr = Mix(gr, to, t); bl = Mix(bl, to, t);
                            }
                        }
                    }
                    if (part != 'c')
                    {
                        float dark = 0, light = 0;
                        if (q > 0.44f) { float w = d % groove / groove; dark = 0.2f * Math.Max(0, 1 - Math.Abs(w - 0.85f) / 0.25f); }
                        dark = Math.Max(dark, 0.3f * Math.Max(0, (q - 0.93f) / 0.07f));
                        light = Math.Max(0.34f * Hill(deg, 58, 22), 0.24f * Hill(deg, 240, 26)) * (kind == "black" ? 0.75f : 1);
                        if (d > rad - 1.6f) light = Math.Max(light, 0.24f);
                        // dark over the color, then light over both; kept premultiplied by al
                        re *= 1 - dark; gr *= 1 - dark; bl *= 1 - dark;
                        float a0 = al + dark * (1 - al), k0 = a0 > 0 ? al / a0 : 0; re *= k0; gr *= k0; bl *= k0;
                        float a1 = light + a0 * (1 - light); if (a1 > 0) { float k1 = light / a1; re = Mix(re, 255, k1); gr = Mix(gr, 255, k1); bl = Mix(bl, 255, k1); }
                        al = a1;
                    }
                    al *= cover;
                    data[y * px + x] = (int)(al * 255 + 0.5f) << 24 | (int)(re * al) << 16 | (int)(gr * al) << 8 | (int)(bl * al);
                }
            var made = new Bitmap(px, px, PixelFormat.Format32bppPArgb);
            var bits = made.LockBits(new Rectangle(0, 0, px, px), ImageLockMode.WriteOnly, PixelFormat.Format32bppPArgb);
            for (int y = 0; y < px; y++) Marshal.Copy(data, y * px, new IntPtr(bits.Scan0.ToInt64() + (long)y * bits.Stride), px);
            made.UnlockBits(bits);
            return made;
        }

        /// <summary>A soft shadow under a shape: a few wider and wider, fainter and fainter copies.</summary>
        static void Shadow(Graphics g, RectangleF r, float rad, float blur, float drop)
        {
            r.Offset(0, drop);
            for (int i = 6; i >= 1; i--) { float e = blur * i / 6 - blur * 0.25f; using (var p = Round(RectangleF.Inflate(r, e, e), rad + e)) using (var b = new SolidBrush(Color.FromArgb(16, 0, 0, 0))) g.FillPath(b, p); }
        }

        static string ArtKey(MiniModel m) { return "|" + (m.Cover != null ? System.Runtime.CompilerServices.RuntimeHelpers.GetHashCode(m.Cover) : 0) + "," + m.C1.ToArgb() + "," + m.C2.ToArgb() + "," + m.C3.ToArgb(); }

        /// <summary>The disc, turned. Only what really turns is turned: the label, and the color when it has a pattern.</summary>
        static void Disc(Graphics g, MiniModel m, float cx, float cy, float u, float s, bool shadow)
        {
            float r = 50 * u, made = m.SizeFrom > 0 ? m.SizeFrom / 100f * s : u; // being resized: the picture made before is stretched, the exact one comes when it's let go
            float k = u / made, mr = 50 * made; bool turns = m.Wax == "marble" || m.Wax == "holo";
            int px = (int)Math.Ceiling(2 * mr) + 4; var none = new List<MiniZone>(); var box = new Rectangle(0, 0, px, px);
            string key = m.Wax + (m.Wax == "tint" || m.Wax == "clear" || m.Wax == "marble" ? ArtKey(m) : "");
            var q0 = g.InterpolationMode;
            if (shadow)
            {
                int pad = (int)(9 * u), sp = (int)(2 * r) + 2 * pad; var at = new Rectangle((int)Math.Round(cx - sp / 2f), (int)Math.Round(cy - sp / 2f), sp, sp);
                Layer(g, none, "discshade", new Rectangle(0, 0, sp, sp), 1, (d, dz) => { using (var hole = new GraphicsPath()) { hole.AddEllipse(pad + 1, pad + 1, 2 * r - 2, 2 * r - 2); d.SetClip(hole, CombineMode.Exclude); Shadow(d, new RectangleF(pad, pad, 2 * r, 2 * r), r, 6 * u, 2 * u); } }, at.Location);
            }
            Action<Bitmap> flat = b =>
            {
                if (k == 1) { g.InterpolationMode = InterpolationMode.NearestNeighbor; g.DrawImage(b, new Rectangle((int)Math.Round(cx - px / 2f), (int)Math.Round(cy - px / 2f), px, px), 0, 0, px, px, GraphicsUnit.Pixel); }
                else { g.InterpolationMode = InterpolationMode.Bilinear; g.DrawImage(b, cx - px * k / 2, cy - px * k / 2, px * k, px * k); }
            };
            if (!turns) flat(LayerOf("wax" + key, box, none, null, () => Wax(px, mr, m.Wax, m.C1, m.C2, m.C3, 'a')).B);
            // the label is one round picture, only turned: cutting the circle out again for every angle was the slow part
            float lr = 21 * made; int lp = turns ? px : (int)Math.Ceiling(2 * lr) + 4;
            var face = LayerOf("face" + (turns ? key : "") + ArtKey(m), new Rectangle(0, 0, lp, lp), none, (d, dz) =>
            {
                if (turns) using (var w = Wax(px, mr, m.Wax, m.C1, m.C2, m.C3, 'c')) d.DrawImage(w, box, 0, 0, px, px, GraphicsUnit.Pixel);
                Cover(d, m, new RectangleF(lp / 2f - lr, lp / 2f - lr, 2 * lr, 2 * lr), lr);
                using (var pen = new Pen(Color.FromArgb(60, 0, 0, 0), Math.Max(1, made * 0.8f))) d.DrawEllipse(pen, lp / 2f - lr, lp / 2f - lr, 2 * lr, 2 * lr);
            }).B;
            var st = g.Save();
            g.TranslateTransform(cx, cy); g.RotateTransform(m.Spin); g.ScaleTransform(k, k);
            g.InterpolationMode = InterpolationMode.Bilinear;
            g.DrawImage(face, new RectangleF(-lp / 2f, -lp / 2f, lp, lp), new RectangleF(0, 0, lp, lp), GraphicsUnit.Pixel);
            g.Restore(st);
            if (turns) flat(LayerOf("light" + m.Wax, box, none, null, () => Wax(px, mr, m.Wax, m.C1, m.C2, m.C3, 'l')).B);
            g.InterpolationMode = q0;
            using (var b = new SolidBrush(Color.FromArgb(0x14, 0x13, 0x1A))) g.FillEllipse(b, cx - 2 * u, cy - 2 * u, 4 * u, 4 * u);
        }

        /// <summary>How far in, along the part of the rim that is in sight.</summary>
        static void Rim(Graphics g, MiniModel m, Rec k, float mid, float half)
        {
            float r = 47.4f * k.U, w = Math.Max(2.6f * k.S, 2.2f * k.U); var box = new RectangleF(k.Cx - r, k.Cy - r, 2 * r, 2 * r);
            Action<Color, float, float> arc = (c, pw, sweep) => { using (var pen = new Pen(c, pw) { StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawArc(pen, box, mid - half, sweep); };
            arc(Color.FromArgb(110, 0, 0, 0), w * 1.5f, 2 * half); arc(Color.FromArgb(80, W), w * 0.9f, 2 * half);
            if (m.Frac > 0.004) arc(W, w, (float)(2 * half * m.Frac));
        }

        /// <summary>Previous, ten seconds back, play, next, together, in as much room as there is.</summary>
        static void Keys(Graphics g, MiniModel m, List<MiniZone> z, float cx, float cy, float room, float u, float s)
        {
            float b, p, gap, w = KeysWide(room, u, s, out b, out p, out gap), x = cx - w / 2;
            Button(g, m, z, "prev", "prev", "Previous", x + b / 2, cy, b, b * 0.58f, false, m.CanPrev ? W : Off); x += b + gap;
            Button(g, m, z, "back10", "back10", "10 seconds back", x + b / 2, cy, b, b * 0.66f, false, m.Dur > 0 ? W : Off); x += b + gap;
            Button(g, m, z, "toggle", m.Playing ? "pause" : "play", "", x + p / 2, cy, p, p * 0.52f, true, W); x += p + gap;
            Button(g, m, z, "next", "next", "Next", x + b / 2, cy, b, b * 0.58f, false, m.CanNext ? W : Off);
        }
        static float KeysWide(float room, float u, float s, out float b, out float p, out float gap)
        {
            p = Math.Min(Math.Max(36 * s, 21 * u), room * 0.3f); gap = (room < 130 * s ? 1.2f : 2.4f) * u; b = Math.Min(Math.Max(30 * s, 17 * u), (room - p - 3 * gap) / 3); return 3 * b + p + 3 * gap;
        }
        static float KeysWide(float room, float u, float s) { float b, p, gap; return KeysWide(room, u, s, out b, out p, out gap); }

        /// <summary>Opens the queue: a small round button where the form has a free corner.</summary>
        static void ListKey(Graphics g, MiniModel m, List<MiniZone> z, float cx, float cy, float d)
        {
            if (!m.Music && !m.List) return;
            using (var br = new SolidBrush(D(m.List ? 255 : 170, m.List ? W : Color.FromArgb(11, 10, 16)))) g.FillEllipse(br, cx - d / 2, cy - d / 2, d, d);
            Button(g, m, z, "list", "list", "The queue", cx, cy, d, d * 0.56f, false, m.List ? Color.FromArgb(0x11, 0x14, 0x16) : W);
        }

        /// <summary>The queue beside the record, with covers: click a song to play it, pull its handle to sort, pull the rest to scroll.</summary>
        static void RecordList(Graphics g, MiniModel m, List<MiniZone> z, Rec k, Rectangle all)
        {
            if (k.List.IsEmpty || m.ListK <= 0) return;
            float s = k.S, e = 16 * s, c = 0.9f * e; var r = k.List; var none = new List<MiniZone>();
            Action<Graphics> plate = d =>
            {
                Shadow(d, r, c, 9 * s, 3 * s);
                using (var p = Round(r, c))
                {
                    using (var b = new LinearGradientBrush(RectangleF.Inflate(r, 1, 1), Blend(m.C2, Color.FromArgb(16, 14, 20), 0.62f), Blend(m.C2, Color.FromArgb(16, 14, 20), 0.86f), 90f)) d.FillPath(b, p);
                    using (var pen = new Pen(Color.FromArgb(52, W), Math.Max(1, s))) d.DrawPath(pen, p);
                }
            };
            Action<Graphics, List<MiniZone>> songs = (d, dz) => { var i = RectangleF.Inflate(r, 0, -0.45f * e); var st = d.Save(); d.SetClip(i, CombineMode.Intersect); Songs(d, m, dz, i, e); d.Restore(st); };
            string key = "reclist" + r + ArtKey(m);
            if (m.ListK < 1) { Layer(g, none, key + m.QueueAt + m.ScrollY + m.Queue.Count(q => q.Pic != null) + m.Playing, all, Math.Min(1, m.ListK), (d, dz) => { plate(d); songs(d, dz); }); return; }
            Layer(g, none, key, all, 1, (d, dz) => plate(d));
            songs(g, z);
            z.Add(new MiniZone { R = r, Op = "panel", Tip = "" });
        }

        static void Vinyl(Graphics g, MiniModel m, List<MiniZone> z, Size size, float s)
        {
            var k = Lay(m, s); float u = k.U, px = TextPx(u, s), show = m.Always ? 1 : m.Show; var o = k.Body; bool live = m.Over || m.Always;
            var all = new Rectangle(0, 0, size.Width, size.Height);
            string words = m.Title + "\n" + m.Artist + ArtKey(m) + m.CanPrev + m.CanNext + m.Playing + m.Hot + m.Music + m.List + (m.Dur > 0);
            Action<Graphics, float, float, float, StringAlignment> name = (d, x, y, w, al) =>
            {
                Text(d, m.Title, 't', px, FontStyle.Bold, W, new RectangleF(x, y, w, px * 1.3f), al);
                Text(d, m.Artist, 't', px * 0.9f, FontStyle.Regular, Soft1, new RectangleF(x, y + px * 1.25f, w, px * 1.2f), al);
            };
            if (m.Dock.Length > 0) Docked(g, m, z, k, all, words, show);
            else switch (m.Form)
            {
                case "tray":
                {
                    float grow = m.Always ? 0 : k.Grow * m.Show; var c = new RectangleF(o.X, m.Up ? o.Y - grow : o.Y, o.Width, o.Height + grow); float rad = 17 * u;
                    // while it grows the case is drawn anew, open or closed it's a kept picture
                    Action<Graphics> box = d =>
                    {
                        Shadow(d, c, rad, 9 * u, 3 * u);
                        using (var p = Round(c, rad))
                        {
                            using (var b = new LinearGradientBrush(RectangleF.Inflate(c, 1, 1), Blend(m.C2, W, 0.22f), Blend(m.C2, Color.Black, 0.14f), 90f)) d.FillPath(b, p);
                            using (var pen = new Pen(Color.FromArgb(56, W), Math.Max(1, s))) d.DrawPath(pen, p);
                        }
                        for (int i = 0; i < 5; i++) using (var b = new SolidBrush(Color.FromArgb(24, 0, 0, 0))) { float q = 53 * u - i * 0.6f * u; d.FillEllipse(b, k.Cx - q, k.Cy - q + i * 0.35f * u, 2 * q, 2 * q); }
                    };
                    if (grow == 0 || m.Show == 1) Layer(g, new List<MiniZone>(), "tray" + (grow > 0) + m.Up + ArtKey(m), all, 1, (d, dz) => box(d)); else box(g);
                    Disc(g, m, k.Cx, k.Cy, u, s, false);
                    float top = m.Up ? c.Y + 6 * u : k.Cy + 56 * u, x = o.X + 10 * u, w = o.Width - 20 * u, bar = Math.Max(4 * s, 2 * u), by = top + px * 2.5f + 2 * u;
                    var line = new RectangleF(x, by, w, bar);
                    if (show > 0.02f)
                    {
                        Layer(g, live ? z : new List<MiniZone>(), "trayinfo" + words + m.Up, all, m.Always ? 1 : Math.Max(0, show * 2 - 1), (d, dz) => { name(d, x, top, w, StringAlignment.Center); Keys(d, m, dz, k.Cx, by + bar + 3 * u + Math.Max(36 * s, 21 * u) / 2, o.Width - 12 * u, u, s); });
                        Layer(g, live ? z : new List<MiniZone>(), "traylist" + words, all, show, (d, dz) => ListKey(d, m, dz, o.Right - 13.5f * u, o.Y + 13.5f * u, Math.Max(26 * s, 17 * u)));
                        if (show > 0.9f) Bar(g, m, line, W, Color.FromArgb(70, W));
                        if (live) z.Add(new MiniZone { R = RectangleF.Inflate(line, 0, 6 * s), Op = "seek", Tip = "" });
                    }
                    Turnable(z, k, null);
                    break;
                }
                case "deck":
                {
                    Layer(g, z, "deck" + words, all, 1, (d, dz) =>
                    {
                        Shadow(d, o, 8 * u, 9 * u, 3 * u);
                        using (var p = Round(o, 8 * u))
                        {
                            using (var b = new LinearGradientBrush(RectangleF.Inflate(o, 1, 1), Blend(m.C2, W, 0.13f), Blend(m.C2, Color.Black, 0.34f), 60f)) d.FillPath(b, p);
                            using (var pen = new Pen(Color.FromArgb(50, W), Math.Max(1, s))) d.DrawPath(pen, p);
                        }
                        using (var b = new SolidBrush(Color.FromArgb(50, 0, 0, 0))) d.FillEllipse(b, k.Cx - 51.5f * u, k.Cy - 50.5f * u, 103 * u, 103 * u);
                        float y = o.Y + 109 * u, h = o.Bottom - 3 * u - y, tw = KeysWide(98 * u, u, s), x = o.X + 9 * u;
                        name(d, x, y + h / 2 - px * 1.25f, o.Width - tw - 19 * u, StringAlignment.Near);
                        Keys(d, m, dz, o.Right - 6 * u - tw / 2, y + h / 2, 98 * u, u, s); ListKey(d, m, dz, o.X + 119 * u, o.Y + 97 * u, Math.Max(26 * s, 17 * u));
                    });
                    Disc(g, m, k.Cx, k.Cy, u, s, false);
                    float turn = m.Playing || m.Turning ? ArmAt(m.Frac) : 96, ax = o.X + ArmX * u, ay = o.Y + ArmY * u;
                    using (var b = new SolidBrush(Color.FromArgb(80, 0, 0, 0))) g.FillEllipse(b, ax - 12 * u, ay - 12 * u, 24 * u, 24 * u);
                    using (var b = new SolidBrush(Color.FromArgb(0xD9, 0xD5, 0xCF))) g.FillEllipse(b, ax - 8.5f * u, ay - 8.5f * u, 17 * u, 17 * u);
                    var st = g.Save(); g.TranslateTransform(ax, ay); g.RotateTransform(turn); g.ScaleTransform(u, u);
                    using (var pen = new Pen(Color.FromArgb(70, 0, 0, 0), 3.4f) { StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawLine(pen, 0, 1.6f, 80, 1.6f);
                    using (var pen = new Pen(Color.FromArgb(0xEE, 0xEA, 0xE4), 3) { StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawLine(pen, -12, 0, 78, 0);
                    using (var b = new SolidBrush(Color.FromArgb(0x8F, 0x8A, 0x86))) g.FillRectangle(b, -17, -4, 9, 8);
                    using (var p = Round(new RectangleF(74, -4, 15, 8), 2)) { using (var b = new SolidBrush(Color.FromArgb(0x24, 0x21, 0x2A))) g.FillPath(b, p); using (var pen = new Pen(m.HotOp == "arm" ? W : Color.FromArgb(0xEE, 0xEA, 0xE4), m.HotOp == "arm" ? 2 : 1)) g.DrawPath(pen, p); }
                    g.Restore(st);
                    using (var b = new SolidBrush(Color.FromArgb(0x24, 0x21, 0x2A))) g.FillEllipse(b, ax - 4 * u, ay - 4 * u, 8 * u, 8 * u);
                    double an = turn * Math.PI / 180; float ex = ax + (float)Math.Cos(an) * 90 * u, ey = ay + (float)Math.Sin(an) * 90 * u;
                    z.Add(new MiniZone { R = RectangleF.FromLTRB(Math.Min(ax, ex) - 8 * u, Math.Min(ay, ey) - 8 * u, Math.Max(ax, ex) + 8 * u, Math.Max(ay, ey) + 8 * u), In = p => FromLine(p, ax, ay, ex, ey) < Math.Max(8 * s, 6 * u), Op = "arm", Tip = "Move the needle to wind the song" });
                    Turnable(z, k, null);
                    break;
                }
                case "disc":
                    Disc(g, m, k.Cx, k.Cy, u, s, true);
                    Rim(g, m, k, -90, 75);
                    if (show > 0.02f)
                        Layer(g, live ? z : new List<MiniZone>(), "discinfo" + words, all, show, (d, dz) =>
                        {
                            float q = 41 * u; using (var b = new SolidBrush(Color.FromArgb(196, 11, 10, 16))) d.FillEllipse(b, k.Cx - q, k.Cy - q, 2 * q, 2 * q);
                            float half = Math.Max(36 * s, 21 * u) / 2 + 2 * u, tw = 60 * u;
                            Text(d, m.Title, 't', px, FontStyle.Bold, W, new RectangleF(k.Cx - tw / 2, k.Cy - half - px * 1.35f, tw, px * 1.3f), StringAlignment.Center);
                            float ld = Math.Max(24 * s, 15 * u), ly = k.Cy + 40 * u - ld / 2; bool both = !(m.Music || m.List) || ly - ld / 2 > k.Cy + half + px * 1.2f; // a small disc has no room for the artist and the queue's button
                            if (both) Text(d, m.Artist, 't', px * 0.9f, FontStyle.Regular, Soft1, new RectangleF(k.Cx - tw / 2, k.Cy + half, tw, px * 1.3f), StringAlignment.Center);
                            Keys(d, m, dz, k.Cx, k.Cy, 86 * u, u, s); ListKey(d, m, dz, k.Cx, ly, ld);
                        });
                    Turnable(z, k, null);
                    break;
                default:
                {
                    var c = new RectangleF(m.Flip ? o.X + 46 * u : o.X, o.Y, 104 * u, 104 * u); c.X = (float)Math.Round(c.X); float rad = 2 * u;
                    Disc(g, m, k.Cx, k.Cy, u, s, true);
                    if (m.Slide < 0.98f) Rim(g, m, k, m.Flip ? 180 : 0, 54);
                    Layer(g, new List<MiniZone>(), "sleeve" + m.Flip + ArtKey(m), all, 1, (d, dz) =>
                    {
                        Shadow(d, c, rad, 8 * u, 2.5f * u);
                        Cover(d, m, c, rad);
                        using (var p = Round(c, rad)) using (var pen = new Pen(Color.FromArgb(48, W), Math.Max(1, s))) d.DrawPath(pen, p);
                    });
                    if (show > 0.02f)
                        Layer(g, live ? z : new List<MiniZone>(), "sleeveinfo" + m.Flip + words, all, show, (d, dz) =>
                        {
                            float b3 = Math.Max(36 * s, 21 * u), y = c.Bottom - 6 * u - b3, need = b3 + px * 2.5f + 12 * u;
                            using (var p = Round(c, rad)) using (var b = new LinearGradientBrush(new RectangleF(c.X, c.Bottom - need * 1.5f, c.Width, need * 1.5f + 1), Color.FromArgb(0, 11, 10, 16), Color.FromArgb(236, 11, 10, 16), 90f))
                            {
                                b.InterpolationColors = new ColorBlend { Positions = new[] { 0, 0.55f, 1 }, Colors = new[] { Color.FromArgb(0, 11, 10, 16), Color.FromArgb(200, 11, 10, 16), Color.FromArgb(238, 11, 10, 16) } };
                                d.SetClip(new RectangleF(c.X, c.Bottom - need * 1.5f + 1, c.Width, need * 1.5f)); d.FillPath(b, p); d.ResetClip();
                            }
                            name(d, c.X + 7 * u, y - px * 2.5f - 2 * u, c.Width - 14 * u, StringAlignment.Near);
                            Keys(d, m, dz, c.X + c.Width / 2, y + b3 / 2, c.Width - 8 * u, u, s); float ld = Math.Max(26 * s, 17 * u); ListKey(d, m, dz, m.Flip ? c.Right - 4 * u - ld / 2 : c.X + 4 * u + ld / 2, c.Y + 4 * u + ld / 2, ld);
                        });
                    Turnable(z, k, p => !c.Contains(p));
                    break;
                }
            }
            if (m.Dock.Length == 0) Grip(g, m, z, k);
            RecordList(g, m, z, k, all);
            if (m.Turning || m.Bub.Length > 0)
            {
                // the hand is winding: where in the song it is now
                string t = !m.Turning ? m.Bub : Time(m.Pos) + (m.Dock.Length > 0 ? "" : " / " + Time(m.Dur)); float tp = 17 * s, w = Wide(t, 'l', tp, FontStyle.Bold) + 28 * s;
                var pill = new RectangleF(Math.Max(2, Math.Min(size.Width - w - 2, o.X + (o.Width - w) / 2)), k.Cy - 17 * s, w, 34 * s);
                using (var p = Round(pill, 17 * s)) using (var b = new SolidBrush(Color.FromArgb(235, 16, 17, 22))) g.FillPath(b, p);
                Text(g, t, 'l', tp, FontStyle.Bold, W, pill, StringAlignment.Center);
            }
        }

        static Color Blend(Color a, Color b, float t) { return Color.FromArgb((int)Mix(a.R, b.R, t), (int)Mix(a.G, b.G, t), (int)Mix(a.B, b.B, t)); }
        static float FromLine(PointF p, float ax, float ay, float bx, float by)
        {
            float dx = bx - ax, dy = by - ay, t = Math.Max(0, Math.Min(1, ((p.X - ax) * dx + (p.Y - ay) * dy) / (dx * dx + dy * dy))), x = p.X - ax - t * dx, y = p.Y - ay - t * dy;
            return (float)Math.Sqrt(x * x + y * y);
        }

        /// <summary>The disc's outer part winds the song, its middle moves the player.</summary>
        static void Turnable(List<MiniZone> z, Rec k, Func<PointF, bool> also)
        {
            float r = k.R; var box = RectangleF.Intersect(new RectangleF(k.Cx - r, k.Cy - r, 2 * r, 2 * r), new RectangleF(0, 0, k.Win.Width, k.Win.Height));
            z.Add(new MiniZone { R = box, Op = "turn", Tip = "Turn it to wind the song. The middle moves the player", In = p => { float x = p.X - k.Cx, y = p.Y - k.Cy, d = (float)Math.Sqrt(x * x + y * y); return d > r * 0.6f && d < r * 1.02f && (also == null || also(p)); } });
        }

        static void Grip(Graphics g, MiniModel m, List<MiniZone> z, Rec k)
        {
            if (!m.Over && m.SizeFrom == 0 || m.Turning) return;
            float s = k.S, u = k.U, d = 28 * s, x = k.Body.Right, y = k.Body.Bottom + (m.Form == "tray" && !m.Always && !m.Up ? k.Grow * m.Show : 0);
            if (m.Form == "disc") { x = k.Cx + 37 * u; y = k.Cy + 37 * u; }
            else if (m.Form == "tray") { x -= 4 * u; y -= 4 * u; }
            else if (m.Form == "sleeve" && !m.Flip) { x = m.Slide > 0.5f ? k.Body.X + 104 * u : k.Cx + 37 * u; y = m.Slide > 0.5f ? y : k.Cy + 37 * u; }
            var r = new RectangleF(x - d / 2, y - d / 2, d, d);
            using (var b = new SolidBrush(Color.FromArgb(3, 0, 0, 0))) g.FillEllipse(b, r); // a fully clear pixel would let the click through
            foreach (var c in new[] { Color.FromArgb(150, 0, 0, 0), W }) using (var pen = new Pen(c, (c == W ? 3 : 5) * s) { StartCap = LineCap.Round, EndCap = LineCap.Round, LineJoin = LineJoin.Round })
                using (var p = new GraphicsPath()) { float a = 9 * s, q = 5 * s; p.AddLine(x + q, y - a, x + q, y - q); p.AddArc(x - 3 * q, y - 3 * q, 4 * q, 4 * q, 0, 90); p.AddLine(x - q, y + q, x - a, y + q); g.DrawPath(pen, p); }
            z.Add(new MiniZone { R = r, Op = "size", Tip = "Pull to change the size" });
        }

        /// <summary>Half a disc at a side of the screen: everything lies on the half in sight, the name slides out when the pointer comes.</summary>
        static void Docked(Graphics g, MiniModel m, List<MiniZone> z, Rec k, Rectangle all, string words, float show)
        {
            float u = k.U, s = k.S, mid = m.Dock == "l" ? 0 : m.Dock == "r" ? 180 : m.Dock == "t" ? 90 : -90;
            Disc(g, m, k.Cx, k.Cy, u, s, true);
            Rim(g, m, k, mid, 72);
            Layer(g, z, "dock" + m.Dock + words, all, 1, (d, dz) =>
            {
                // five along the half in sight: they get smaller before they touch
                float ring = 35 * u, step = 33, chord = 2 * ring * (float)Math.Sin(step * Math.PI / 360), b = Math.Min(Math.Max(28 * s, 17 * u), chord * 0.88f), p = Math.Min(Math.Max(34 * s, 20 * u), chord * 1.12f), turn = m.Dock == "r" || m.Dock == "t" ? step : -step;
                Func<float, PointF> at = a => { double q = (mid + a) * Math.PI / 180, r = ring; return new PointF(k.Cx + (float)(Math.Cos(q) * r), k.Cy + (float)(Math.Sin(q) * r)); };
                Action<string, string, string, float, bool> one = (op, icon, tip, a, can) =>
                {
                    var c = at(a); using (var br = new SolidBrush(Color.FromArgb(184, 11, 10, 16))) d.FillEllipse(br, c.X - b / 2, c.Y - b / 2, b, b);
                    Button(d, m, dz, op, icon, tip, c.X, c.Y, b, b * 0.58f, false, can ? W : Off);
                };
                one("prev", "prev", "Previous", 2 * turn, m.CanPrev); one("back10", "back10", "10 seconds back", turn, m.Dur > 0);
                var o = at(0); Button(d, m, dz, "toggle", m.Playing ? "pause" : "play", "", o.X, o.Y, p, p * 0.52f, true, W);
                one("next", "next", "Next", -turn, m.CanNext); var lq = at(-2 * turn); ListKey(d, m, dz, lq.X, lq.Y, b);
            });
            if (show > 0.02f && k.List.IsEmpty)
            {
                float px = 15 * s, w = Math.Min(240 * s, Math.Max(Wide(m.Title, 't', px, FontStyle.Bold), Wide(m.Artist, 't', 13.5f * s, FontStyle.Regular)) + 30 * s), h = 54 * s, off = (1 - show) * 10 * s; var o = k.Body;
                var r = m.Dock == "l" ? new RectangleF(o.Right + 8 * s, k.Cy - h / 2, w, h) : m.Dock == "r" ? new RectangleF(o.X - 8 * s - w, k.Cy - h / 2, w, h) : new RectangleF(k.Cx - w / 2, m.Dock == "t" ? o.Bottom + 8 * s : o.Y - 8 * s - h, w, h);
                var go = m.Dock == "l" ? new Point((int)-off, 0) : m.Dock == "r" ? new Point((int)off, 0) : new Point(0, (int)(m.Dock == "t" ? -off : off));
                Layer(g, new List<MiniZone>(), "dockname" + m.Dock + m.Title + "\n" + m.Artist, all, show, (d, dz) =>
                {
                    using (var p = Round(r, 12 * s)) { using (var b = new SolidBrush(Color.FromArgb(240, 23, 20, 28))) d.FillPath(b, p); using (var pen = new Pen(Color.FromArgb(48, W), Math.Max(1, s))) d.DrawPath(pen, p); }
                    Text(d, m.Title, 't', px, FontStyle.Bold, W, new RectangleF(r.X + 14 * s, r.Y + 7 * s, w - 26 * s, 21 * s));
                    Text(d, m.Artist, 't', 13.5f * s, FontStyle.Regular, Soft1, new RectangleF(r.X + 14 * s, r.Y + 28 * s, w - 26 * s, 19 * s));
                }, go);
            }
            Turnable(z, k, null);
        }
    }
}
