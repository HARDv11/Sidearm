using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

namespace Sidearm
{
    /// <summary>
    /// 1.0: small pictures of the mini-player for its editor (ui/mini.html): drawn by the same code as the player itself,
    /// with the song that plays now, so a choice looks on its tile as it will over the game.
    /// </summary>
    internal static partial class MiniPaint
    {
        /// <summary>The player as <paramref name="s"/> sets it, cut to what's drawn and made to fit w × h. ph: 0 closed, 1 open.</summary>
        internal static Bitmap Preview(Settings s, MiniModel song, int ph, int w, int h)
        {
            bool ran = Ran; // the player on the screen asks this about its own last picture
            var m = PreviewModel(s, song, ph); var size = Want(m, 1);
            try
            {
                using (var all = new Bitmap(size.Width, size.Height, PixelFormat.Format32bppPArgb))
                {
                    using (var g = Graphics.FromImage(all)) { g.SmoothingMode = SmoothingMode.AntiAlias; g.PixelOffsetMode = PixelOffsetMode.HighQuality; Draw(g, m, size, 1); }
                    var r = Seen(all); var to = new Bitmap(w, h, PixelFormat.Format32bppPArgb);
                    if (r.Width == 0) return to;
                    if (r.Width > 5 * r.Height) r = Rectangle.Intersect(r, new Rectangle(m.Pill.Form == "edge" ? r.X + r.Width / 2 - 5 * r.Height / 2 : r.X, r.Y, 5 * r.Height, r.Height)); // a long strip: only a part of it
                    double k = Math.Min(1.6, Math.Min((double)w / r.Width, (double)h / r.Height)); float dw = (float)(r.Width * k), dh = (float)(r.Height * k);
                    using (var g = Graphics.FromImage(to)) { g.InterpolationMode = InterpolationMode.HighQualityBicubic; g.PixelOffsetMode = PixelOffsetMode.HighQuality; g.DrawImage(all, new RectangleF((w - dw) / 2, (h - dh) / 2, dw, dh), r, GraphicsUnit.Pixel); }
                    return to;
                }
            }
            finally { Ran = ran; if (m.Back != null) m.Back.Dispose(); }
        }

        /// <summary>The song's own words and cover with another look on, standing where that look would stand in its window.</summary>
        static MiniModel PreviewModel(Settings s, MiniModel song, int ph)
        {
            var m = new MiniModel
            {
                Look = s.miniLook, Title = song.Title, Artist = song.Artist, Album = song.Album, Next = song.Next, Playing = true, Music = true, Volume = 70, Level = 0.7, Spin = 20, Cover = song.Cover, C1 = song.C1, C2 = song.C2, C3 = song.C3,
                Pos = 83, Dur = 214, Wide = 900, High = 640, Dpi = 1, Run = true, Clock = 9, Lines = SampleLines(), Queue = new List<MiniSong>(song.Queue), Tab = "queue", Slide = 0
            };
            if (m.Look == "vinyl") { m.Form = s.miniForm; m.Wax = s.miniWax; m.Disc = 187; m.Always = s.miniShow == "always" && ph == 1; m.Show = m.Always ? 1 : 0; return m; }
            if (!m.Steps && m.Look != "subs") return m;
            m.Pill = s.Style(m.Look); m.Pill.Size = 100; m.Ph = m.PhWas = Math.Min(ph, TopPh(m)); m.Shown = -9;
            if (m.Pill.Tone == "mica" && m.Cover != null) m.Back = Blur(m.Cover, new RectangleF(0, 0, m.Cover.Width, m.Cover.Height));
            if (m.Look == "strip" || m.Look == "island") { m.Loudest = 0.6f; m.Heard = new float[428]; for (int i = 0; i < 260; i++) m.Heard[i] = 0.1f + 0.5f * (float)Math.Abs(Math.Sin(i * 0.05) * Math.Cos(i * 1.7)); }
            if (m.Look == "hud")
            {
                var area = new Rectangle(0, 0, m.Wide, m.High); m.Arc = ArcAt(m, area, 0.5, 1, 1); m.ArcQ = ArcNowAt(m); m.ArcO = m.Arc.K == "aim" ? ph : m.Pill.Idle == "fold" && ph == 0 ? 0 : 1; if (m.Arc.K == "aim" && ph == 1) m.ArcHot = 0;
                var b = ArcBounds(m, m.Arc, area, 1); m.PillX = (float)(m.Arc.X - b.X); m.PillY = (float)(m.Arc.Y - b.Y); return m;
            }
            if (m.Look == "pulse") { m.Alive = m.Beat = m.GlowA = 1; m.T = 3.1; m.Vu = 0.7f; m.PulseO = ph; m.Pos = 125; m.Wide = PulseTall(m) ? 300 : 420; m.High = 340; if (m.Pill.Form == "level" || m.Pill.Form == "line") m.Pill.Wide = 80; return m; }
            var win = PillWindow(m, 1); var c = SlimClosed(m, 1); float e = Em(m, 1);
            switch (m.Look)
            {
                case "island": m.PillX = (win.Width - PillAll(m) * e) / 2; m.PillY = PadEm * e; break;
                case "subs": m.PillX = (win.Width - c.Width) / 2; m.PillY = PadEm * e; break;
                case "cas": m.PillX = m.PillY = 1.2f * e; break;
                case "compact": var at = CmpAt(m); m.PillX = at.X * e; m.PillY = at.Y * e; break;
                case "tab": m.PillX = m.Pill.Form == "rib" ? 19 * e : 0; m.PillY = m.Pill.Form == "rib" || m.Pill.Form == "line" ? 0 : 0.5f * e; break;
                case "ear": m.PillY = PadEm * e; break;
                default: if (m.Pill.Form != "edge") m.PillX = m.PillY = PadEm * e; break;
            }
            return m;
        }

        internal static List<KeyValuePair<double, string>> SampleLines()
        {
            var all = new List<KeyValuePair<double, string>>(); double at = 70;
            foreach (var w in new[] { "The words of the song", "go by right here", "line after line", "as they are sung", "and then some more" }) { all.Add(new KeyValuePair<double, string>(at, Lang.T(w))); at += 6; }
            return all;
        }

        /// <summary>The smallest box around everything that isn't see-through.</summary>
        static Rectangle Seen(Bitmap b)
        {
            var d = b.LockBits(new Rectangle(0, 0, b.Width, b.Height), ImageLockMode.ReadOnly, PixelFormat.Format32bppPArgb);
            var row = new int[b.Width]; int x0 = b.Width, x1 = -1, y0 = b.Height, y1 = -1;
            try
            {
                for (int y = 0; y < b.Height; y++)
                {
                    System.Runtime.InteropServices.Marshal.Copy(new IntPtr(d.Scan0.ToInt64() + (long)y * d.Stride), row, 0, row.Length);
                    int a = 0, z = row.Length - 1; while (a < row.Length && ((uint)row[a] >> 24) < 60) a++; if (a == row.Length) continue; // shadows don't count
                    while (((uint)row[z] >> 24) < 60) z--;
                    if (a < x0) x0 = a; if (z > x1) x1 = z; if (y < y0) y0 = y; y1 = y;
                }
            }
            finally { b.UnlockBits(d); }
            return x1 < 0 ? Rectangle.Empty : Rectangle.FromLTRB(Math.Max(0, x0 - 2), Math.Max(0, y0 - 2), Math.Min(b.Width, x1 + 3), Math.Min(b.Height, y1 + 3));
        }
    }
}
