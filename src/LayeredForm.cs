using System;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;
using System.Windows.Forms;

namespace Sidearm
{
    /// <summary>
    /// 0.9.5: a borderless top window drawn with per-pixel alpha (UpdateLayeredWindow): smooth, anti-aliased edges
    /// instead of a window Region's jagged ones, and fully clear pixels let clicks through to whatever is below.
    /// Subclasses draw in Render(); call Redraw() whenever something changes. WM_PAINT is never used.
    /// </summary>
    internal abstract class LayeredForm : Form
    {
        protected LayeredForm()
        {
            FormBorderStyle = FormBorderStyle.None;
            ShowInTaskbar = false;
            TopMost = true;
            StartPosition = FormStartPosition.Manual;
        }

        protected override CreateParams CreateParams
        {
            get
            {
                var cp = base.CreateParams;
                cp.ExStyle |= 0x00080000 | Native.WS_EX_TOOLWINDOW | 0x08000000; // WS_EX_LAYERED, tool window, WS_EX_NOACTIVATE
                return cp;
            }
        }

        protected override bool ShowWithoutActivation { get { return true; } }

        protected double Dpi { get { return IsHandleCreated ? Native.Scale(Handle) : 1.0; } }

        /// <summary>Draw everything onto a clear, premultiplied 32-bit canvas of the window's size.</summary>
        protected abstract void Render(Graphics g, Size size);

        protected override void OnPaintBackground(PaintEventArgs e) { }
        protected override void OnPaint(PaintEventArgs e) { }
        protected override void OnResize(EventArgs e) { base.OnResize(e); Redraw(); }
        protected override void OnVisibleChanged(EventArgs e) { base.OnVisibleChanged(e); if (Visible) Redraw(); }
        protected override void OnHandleCreated(EventArgs e) { base.OnHandleCreated(e); Redraw(); }

        // One canvas for the window's whole life, in memory Windows can show as it is: a new bitmap and a copy of it for every
        // picture was half the cost of a moving mini-player.
        Bitmap canvas; IntPtr canvasDc, canvasDib, canvasOld;

        bool Canvas()
        {
            if (canvas != null && canvas.Width == Width && canvas.Height == Height) return true;
            FreeCanvas();
            canvasDc = CreateCompatibleDC(IntPtr.Zero);
            var head = new BITMAPINFOHEADER { biSize = 40, biWidth = Width, biHeight = -Height, biPlanes = 1, biBitCount = 32 }; // minus: the first row on top
            IntPtr bits;
            canvasDib = CreateDIBSection(canvasDc, ref head, 0, out bits, IntPtr.Zero, 0);
            if (canvasDib == IntPtr.Zero) { FreeCanvas(); return false; }
            canvasOld = SelectObject(canvasDc, canvasDib);
            canvas = new Bitmap(Width, Height, Width * 4, PixelFormat.Format32bppPArgb, bits);
            return true;
        }

        void FreeCanvas()
        {
            if (canvas != null) { canvas.Dispose(); canvas = null; }
            if (canvasOld != IntPtr.Zero) SelectObject(canvasDc, canvasOld);
            if (canvasDib != IntPtr.Zero) Native.DeleteObject(canvasDib);
            if (canvasDc != IntPtr.Zero) DeleteDC(canvasDc);
            canvasOld = canvasDib = canvasDc = IntPtr.Zero;
        }

        public void Redraw()
        {
            if (!IsHandleCreated || IsDisposed || Width < 1 || Height < 1) return;
            try
            {
                if (!Canvas()) return;
                using (var g = Graphics.FromImage(canvas))
                {
                    g.Clear(Color.Transparent);
                    g.SmoothingMode = System.Drawing.Drawing2D.SmoothingMode.AntiAlias;
                    g.InterpolationMode = System.Drawing.Drawing2D.InterpolationMode.HighQualityBicubic;
                    g.PixelOffsetMode = System.Drawing.Drawing2D.PixelOffsetMode.HighQuality;
                    g.CompositingQuality = System.Drawing.Drawing2D.CompositingQuality.HighQuality;
                    g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
                    Render(g, canvas.Size);
                    g.Flush(System.Drawing.Drawing2D.FlushIntention.Sync);
                }
                var size = new SIZE { cx = canvas.Width, cy = canvas.Height };
                var src = new POINT();
                var dst = new POINT { x = Left, y = Top };
                var blend = new BLENDFUNCTION { BlendOp = 0, BlendFlags = 0, SourceConstantAlpha = 255, AlphaFormat = 1 };
                UpdateLayeredWindow(Handle, IntPtr.Zero, ref dst, ref size, canvasDc, ref src, 0, ref blend, 2); // ULW_ALPHA
            }
            catch (Exception ex) { Log.Error("Layered window draw", ex); }
        }

        protected override void Dispose(bool disposing) { FreeCanvas(); base.Dispose(disposing); }

        [StructLayout(LayoutKind.Sequential)] struct POINT { public int x, y; }
        [StructLayout(LayoutKind.Sequential)] struct SIZE { public int cx, cy; }
        [StructLayout(LayoutKind.Sequential, Pack = 1)] struct BLENDFUNCTION { public byte BlendOp, BlendFlags, SourceConstantAlpha, AlphaFormat; }

        [DllImport("user32.dll", SetLastError = true)]
        static extern bool UpdateLayeredWindow(IntPtr hwnd, IntPtr hdcDst, ref POINT pptDst, ref SIZE psize, IntPtr hdcSrc, ref POINT pprSrc, int crKey, ref BLENDFUNCTION pblend, int dwFlags);
        [StructLayout(LayoutKind.Sequential)]
        struct BITMAPINFOHEADER { public int biSize, biWidth, biHeight; public short biPlanes, biBitCount; public int biCompression, biSizeImage, biXPelsPerMeter, biYPelsPerMeter, biClrUsed, biClrImportant; }
        [DllImport("gdi32.dll")] static extern IntPtr CreateDIBSection(IntPtr dc, ref BITMAPINFOHEADER info, uint usage, out IntPtr bits, IntPtr section, uint offset);
        [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
        [DllImport("gdi32.dll")] static extern bool DeleteDC(IntPtr dc);
        [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc, IntPtr obj);
    }
}
