using System;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;

namespace Sidearm
{
    /// <summary>1.0: the record's queue, which opens beside it, and its ten seconds back.</summary>
    internal sealed partial class MiniPlayer
    {
        float backSpin; // how far the disc still has to turn back, in degrees

        bool IsRecord { get { return Model.Look == "vinyl"; } }
        static bool OfList(string op) { return op == "panel" || op.StartsWith("q:", StringComparison.Ordinal) || op.StartsWith("qh:", StringComparison.Ordinal); }

        /// <summary>Where the queue stands, from the record's upper left: toward the middle of the screen, and all of it in sight.</summary>
        PointF ListAt(Point at, SizeF body)
        {
            var z = MiniPaint.ListSize(Model, Dpi); float gap = (float)(10 * Dpi), x, y;
            if (Model.Dock == "t" || Model.Dock == "b") { x = (body.Width - z.Width) / 2; y = Model.Dock == "t" ? body.Height + gap : -z.Height - gap; }
            else
            {
                bool left = Model.Dock == "r" || Model.Dock != "l" && at.X + body.Width / 2 > Area.X + Area.Width / 2;
                x = left ? -z.Width - gap : body.Width + gap; y = (body.Height - z.Height) / 2;
            }
            x = Math.Max(Area.X, Math.Min(Area.Right - z.Width, at.X + x)) - at.X; y = Math.Max(Area.Y, Math.Min(Area.Bottom - z.Height, at.Y + y)) - at.Y;
            return new PointF((float)Math.Round(x), (float)Math.Round(y));
        }

        void OpenList(bool on)
        {
            Model.List = on; Model.SortFrom = Model.SortTo = -1; Model.SortY = 0;
            if (Motion == "off") Model.ListK = on ? 1 : 0;
            if (on) Fire("queue", 0); // the covers are fetched now
            Model.ScrollY = Scrolled((Model.Queue.FindIndex(q => q.Now) - 1) * MiniPaint.RowEm);
            Model.Hot = -1; Apply();
        }

        /// <summary>The panel's way in and out, the disc's way back, and how long a word stands on it.</summary>
        void ListStep(double gone, DateTime now)
        {
            float to = Model.List ? 1 : 0;
            if (Model.ListK != to) { Model.ListK = Motion == "off" ? to : Toward(Model.ListK, to, gone / 0.18); if (Model.ListK == 0) Place(); }
            if (backSpin > 0) { float d = Motion == "full" ? Math.Min(backSpin, (float)(gone * 620)) : backSpin; backSpin -= d; Model.Spin = (Model.Spin - d + 720) % 360; }
            if (Model.Bub.Length > 0 && now > bubUntil) { Model.Bub = ""; Pace(); }
        }
        bool ListMoves { get { return IsRecord && (Model.ListK != (Model.List ? 1 : 0) || backSpin > 0 || Model.Bub.Length > 0); } }

        /// <summary>Said on the disc for a moment; ten seconds are 150 degrees of it.</summary>
        void RecordBack(int s)
        {
            ten = DateTime.UtcNow < tenAt ? ten + s : s; tenAt = DateTime.UtcNow.AddMilliseconds(900);
            backSpin = Math.Min(720, backSpin + (float)(s / SecondsATurn * 360));
            Model.Bub = "\u2212" + ten + " " + Lang.T("s"); bubUntil = tenAt; Pace(); Step();
        }

        bool ListMove()
        {
            if (down == null || !OfList(down)) return false;
            int dy = MousePosition.Y - press.Y, i; float em = (float)(16 * Dpi);
            if (grab.Length == 0 && Math.Abs(MousePosition.X - press.X) + Math.Abs(dy) > 6)
            {
                if (down.StartsWith("qh:", StringComparison.Ordinal) && int.TryParse(down.Substring(3), out i)) { grab = "sort"; Model.SortFrom = Model.SortTo = i; }
                else { grab = "scroll"; grabNum = Model.ScrollY; }
                Model.Hot = -1;
            }
            if (grab == "sort") { Model.SortY = dy; Model.SortTo = Math.Max(0, Math.Min(Model.Queue.Count - 1, Model.SortFrom + (int)Math.Round(dy / (MiniPaint.RowEm * em)))); }
            else if (grab == "scroll") Model.ScrollY = Scrolled(grabNum - dy / em);
            if (grab.Length > 0) Step();
            return true;
        }

        bool ListUp(string op, Point at)
        {
            if (string.IsNullOrEmpty(op) || !OfList(op)) return false;
            string was = grab; grab = ""; int i, h = Hit(at);
            if (was == "sort") Sorted();
            else if (was.Length == 0 && h >= 0 && zones[h].Op == op && op.StartsWith("q:", StringComparison.Ordinal) && int.TryParse(op.Substring(2), out i)) Fire("qplay", i);
            if (!Bounds.Contains(MousePosition)) { Model.Over = false; leftAt = DateTime.UtcNow; }
            Model.Hot = -1; drawn = ""; Pace(); Step(); return true;
        }

        /// <summary>The song in the hand is put down.</summary>
        void Sorted()
        {
            int from = Model.SortFrom, to = Model.SortTo; Model.SortFrom = Model.SortTo = -1; Model.SortY = 0;
            if (from < 0 || from == to || from >= Model.Queue.Count) return;
            var l = Model.Queue.ToList(); var q = l[from]; l.RemoveAt(from); l.Insert(to, q); Model.Queue = l; Model.QueueAt++; Fire("qmove", from * 1000 + to);
        }
    }
}
