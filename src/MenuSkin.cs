using System;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Windows.Forms;

namespace Sidearm
{
    /// <summary>1.0: a dark, roomy right-click menu with rounded corners (Windows 11), in place of the old grey one.</summary>
    internal sealed class MenuSkin : ToolStripRenderer
    {
        static readonly Color Back = Color.FromArgb(28, 29, 36), Line = Color.FromArgb(58, 60, 72), Hot = Color.FromArgb(54, 57, 70), Ink = Color.FromArgb(240, 240, 244);
        readonly Color mark; readonly float s;
        MenuSkin(Color mark, float s) { this.mark = mark; this.s = s; }

        public static ContextMenuStrip Menu(Color mark, double scale)
        {
            float s = (float)scale;
            var m = new ContextMenuStrip { ShowImageMargin = false, ShowCheckMargin = true, Renderer = new MenuSkin(mark, s), BackColor = Back, ForeColor = Ink, Font = new Font("Segoe UI", 14.5f * s, FontStyle.Regular, GraphicsUnit.Pixel), Padding = new Padding((int)(5 * s)), DropShadowEnabled = true };
            m.ItemAdded += (o, e) => { if (!(e.Item is ToolStripSeparator)) e.Item.Padding = new Padding((int)(4 * s), (int)(5 * s), (int)(10 * s), (int)(5 * s)); };
            m.HandleCreated += (o, e) => Native.StyleFrame(m.Handle, Line.R | Line.G << 8 | Line.B << 16, true);
            return m;
        }

        protected override void OnRenderToolStripBackground(ToolStripRenderEventArgs e) { e.Graphics.Clear(Back); }
        protected override void OnRenderToolStripBorder(ToolStripRenderEventArgs e) { using (var p = new Pen(Line)) e.Graphics.DrawRectangle(p, 0, 0, e.ToolStrip.Width - 1, e.ToolStrip.Height - 1); }
        protected override void OnRenderImageMargin(ToolStripRenderEventArgs e) { }
        protected override void OnRenderSeparator(ToolStripSeparatorRenderEventArgs e) { using (var p = new Pen(Line)) e.Graphics.DrawLine(p, 10 * s, e.Item.Height / 2, e.Item.Width - 10 * s, e.Item.Height / 2); }
        protected override void OnRenderMenuItemBackground(ToolStripItemRenderEventArgs e)
        {
            if (!e.Item.Selected || !e.Item.Enabled) return;
            float w = e.Item.Width - 1, h = e.Item.Height - 1, d = 12 * s;
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            using (var p = new GraphicsPath()) { p.AddArc(0, 0, d, d, 180, 90); p.AddArc(w - d, 0, d, d, 270, 90); p.AddArc(w - d, h - d, d, d, 0, 90); p.AddArc(0, h - d, d, d, 90, 90); p.CloseFigure(); using (var b = new SolidBrush(Hot)) e.Graphics.FillPath(b, p); }
        }
        protected override void OnRenderItemText(ToolStripItemTextRenderEventArgs e) { e.TextColor = e.Item.Enabled ? Ink : Color.FromArgb(140, Ink); base.OnRenderItemText(e); }
        protected override void OnRenderItemCheck(ToolStripItemImageRenderEventArgs e)
        {
            var r = e.ImageRectangle; float x = r.X + r.Width / 2f, y = e.Item.Height / 2f, q = 5 * s;
            e.Graphics.SmoothingMode = SmoothingMode.AntiAlias;
            using (var p = new Pen(mark, 2 * s) { StartCap = LineCap.Round, EndCap = LineCap.Round, LineJoin = LineJoin.Round }) e.Graphics.DrawLines(p, new[] { new PointF(x - q, y), new PointF(x - q * 0.2f, y + q * 0.75f), new PointF(x + q, y - q * 0.7f) });
        }
    }
}
