using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;

namespace Sidearm
{
    /// <summary>
    /// 1.0: Knight's crosshair as the program's icon. It is drawn here rather than kept as a file, because its color is
    /// yours: the accent, or any other (Workshop → Theme → Icon). The other icons are files in ui\icons.
    /// </summary>
    static class ThemeIcon
    {
        static readonly int[] Sizes = { 16, 20, 24, 32, 40, 48, 64 };

        /// <summary>The shapes on a 255-unit square, as in Knight's drawing (art/drop-off/New Gen/Frame 3.svg).</summary>
        static GraphicsPath Shape()
        {
            var p = new GraphicsPath(FillMode.Winding);
            Action<float[]> add = xy =>
            {
                var pts = new PointF[xy.Length / 2];
                for (int i = 0; i < pts.Length; i++) pts[i] = new PointF(xy[i * 2], xy[i * 2 + 1]);
                p.AddPolygon(pts);
            };
            add(new[] { 128.2f, 100.8f, 155.5f, 128.2f, 128.2f, 155.5f, 100.8f, 128.2f });
            add(new[] { 84.4f, 117.2f, 84.4f, 136.4f, 35.2f, 136.4f, 16f, 117.2f });
            add(new[] { 170.6f, 117.2f, 219.8f, 117.2f, 239f, 136.4f, 170.6f, 136.4f });
            add(new[] { 118.6f, 80.3f, 118.6f, 31f, 137.8f, 11.9f, 137.8f, 80.3f });
            add(new[] { 118.6f, 174.7f, 137.8f, 174.7f, 137.8f, 224f, 118.6f, 243.1f });
            float[] corner = { 66.5f, 100.8f, 66.5f, 70f, 73.5f, 63f, 104.2f, 63f, 104.2f, 77f, 80.5f, 77f, 80.5f, 100.8f };
            for (int k = 0; k < 4; k++)
            {
                var c = (float[])corner.Clone();
                for (int i = 0; i < c.Length; i += 2)
                {
                    if ((k & 1) != 0) c[i] = 255f - c[i];
                    if ((k & 2) != 0) c[i + 1] = 253.6f - c[i + 1];
                }
                add(c);
            }
            return p;
        }

        /// <summary>One picture. Small ones get thicker lines, or the corners fade to nothing at 16 pixels.</summary>
        internal static Bitmap Crosshair(int size, Color color)
        {
            var bmp = new Bitmap(size, size, PixelFormat.Format32bppArgb);
            using (var g = Graphics.FromImage(bmp))
            using (var p = Shape())
            using (var fill = new SolidBrush(color))
            {
                g.SmoothingMode = SmoothingMode.AntiAlias;
                float k = size / 236f;
                g.TranslateTransform(size / 2f, size / 2f); g.ScaleTransform(k, k); g.TranslateTransform(-127.5f, -127.5f);
                g.FillPath(fill, p);
                float thicker = size <= 16 ? 8 : size <= 20 ? 6 : size <= 24 ? 5 : size <= 32 ? 3 : 0;
                if (thicker > 0) using (var pen = new Pen(color, thicker)) g.DrawPath(pen, p);
                if (size >= 32) // the lit edge of the drawing
                    using (var pen = new Pen(Color.FromArgb(64, 255, 235, 225), 9)) { g.SetClip(p); g.DrawPath(pen, p); }
            }
            return bmp;
        }

        /// <summary>
        /// The accent as an icon's color: a deep one (Medieval's dark red) is lifted, or it would sink into a dark taskbar.
        /// The Workshop shows the same: brighter() in ui/workshop.js.
        /// </summary>
        internal static Color Lift(Color c)
        {
            float l = (Math.Max(c.R, Math.Max(c.G, c.B)) + Math.Min(c.R, Math.Min(c.G, c.B))) / 510f;
            if (l >= .5f || l <= 0) return c;
            float k = .5f / l;
            return Color.FromArgb(Math.Min(255, (int)Math.Round(c.R * k)), Math.Min(255, (int)Math.Round(c.G * k)), Math.Min(255, (int)Math.Round(c.B * k)));
        }

        /// <summary>The crosshair as an .ico in memory, with every size Windows asks for.</summary>
        internal static byte[] CrosshairIco(Color color)
        {
            var frames = new List<byte[]>();
            foreach (int s in Sizes) using (var b = Crosshair(s, color)) frames.Add(Frame(b));
            using (var ms = new MemoryStream())
            using (var w = new BinaryWriter(ms))
            {
                w.Write((short)0); w.Write((short)1); w.Write((short)frames.Count);
                int at = 6 + 16 * frames.Count;
                for (int i = 0; i < frames.Count; i++)
                {
                    w.Write((byte)Sizes[i]); w.Write((byte)Sizes[i]); w.Write((short)0);
                    w.Write((short)1); w.Write((short)32); w.Write(frames[i].Length); w.Write(at);
                    at += frames[i].Length;
                }
                foreach (var f in frames) w.Write(f);
                w.Flush();
                return ms.ToArray();
            }
        }

        /// <summary>One frame of an .ico: a 32-bit bitmap, bottom row first, then the old one-bit mask.</summary>
        static byte[] Frame(Bitmap b)
        {
            int s = b.Width, line = (s + 31) / 32 * 4;
            using (var ms = new MemoryStream())
            using (var w = new BinaryWriter(ms))
            {
                w.Write(40); w.Write(s); w.Write(s * 2); w.Write((short)1); w.Write((short)32);
                w.Write(0); w.Write(s * s * 4 + line * s); w.Write(0L); w.Write(0L);
                for (int y = s - 1; y >= 0; y--) for (int x = 0; x < s; x++) w.Write(b.GetPixel(x, y).ToArgb());
                for (int y = s - 1; y >= 0; y--)
                {
                    var row = new byte[line];
                    for (int x = 0; x < s; x++) if (b.GetPixel(x, y).A == 0) row[x / 8] |= (byte)(128 >> (x % 8));
                    w.Write(row);
                }
                w.Flush();
                return ms.ToArray();
            }
        }
    }
}
