using System;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;

namespace Sidearm
{
    /// <summary>
    /// 1.0: the pill under the hand. One rule for every phase: the cover moves it, sideways winds the song, down opens and up folds
    /// (the other way round in the lower half of the screen), and holding it still or a right click on the card lets you change its buttons.
    /// </summary>
    internal sealed partial class MiniPlayer
    {
        public event Action<string> PillChanged;    // "rows" or "size": the shell saves Model.Pill
        readonly Timer hold = new Timer { Interval = 550 };
        readonly System.Collections.Generic.Stack<string> undo = new System.Collections.Generic.Stack<string>();
        string grab = "";                           // what's in the hand: "", wait, move, wind, seek, vol, size, swipe, dot, part, sort, none
        string grabOp = ""; Point grabAt; double grabPos; float grabNum; bool outside, backBusy;
        DateTime wideUntil = DateTime.MinValue, bubUntil = DateTime.MinValue, backAt = DateTime.MinValue, tenAt = DateTime.MinValue; int ten;

        bool IsPill { get { return Model.Look == "island" && !Model.Ghost; } }
        float EmPx { get { return MiniPaint.Em(Model, Dpi); } }
        bool PillMoves { get { return IsPill && (Model.PillK < 1 || Model.WideK != WideTo || Model.Ph == 2 && Model.Tab == "words" && Math.Abs(Model.WordsY - Math.Max(0, Model.LineAt)) > 0.01f || grab.Length > 0); } }
        float WideTo { get { return Model.Pill.Form == "caps" && Model.Ph == 0 && DateTime.UtcNow < wideUntil ? 1 : 0; } }

        public void SetPill(PillStyle p)
        {
            if (p.Key == Model.Pill.Key) return;
            Model.Pill = p; if (p.Tone != "mica" && Model.Back != null) { var b = Model.Back; Model.Back = null; b.Dispose(); }
            Hidden(p.Tone == "mica" && IsPill);
            Apply();
        }
        /// <summary>The picture of the game behind the pill mustn't have the pill in it. It also stays out of recordings then, which the setting says.</summary>
        void Hidden(bool on) { if (IsHandleCreated) Native.HideFromCapture(Handle, on); }

        public void PillTo(int ph)
        {
            if (!IsPill || ph == Model.Ph) return;
            if (Model.PillK < 1 && ph == Model.PhWas) Model.PillK = 1 - Model.PillK; else Model.PillK = 0; // turned back halfway: from where it is
            Model.PhWas = Model.Ph; Model.Ph = ph; Model.VolOpen = false; Model.Edit = false; Model.Hot = -1; Model.WordsY = -1;
            if (Motion == "off") Model.PillK = 1;
            outside = (Control.MouseButtons & MouseButtons.Left) != 0;
            if (ph == 2) Fire("queue", 1);
            drawn = ""; Pace(); Step();
        }
        void Edit(bool on)
        {
            if (on && Model.Ph != 1) { PillTo(1); Model.PillK = 1; }
            Model.Edit = on; Model.VolOpen = false; Model.Hot = -1; if (on) { undo.Clear(); Model.CanUndo = false; }
            drawn = ""; Pace(); Step();
        }
        string Rows { get { return string.Join(",", Model.Pill.Main) + "/" + string.Join(",", Model.Pill.More); } }
        void SetRows(string rows, bool keepOld)
        {
            var p = rows.Split('/'); string a = p[0], b = p[1]; PillStyle.Fix(ref a, ref b);
            if (a + "/" + b == Rows) return;
            if (keepOld) undo.Push(Rows);
            Model.Pill.Main = PillStyle.Parts(a); Model.Pill.More = PillStyle.Parts(b); Model.CanUndo = undo.Count > 0;
            var ch = PillChanged; if (ch != null) ch("rows");
            drawn = ""; Step();
        }
        /// <summary>A button goes into a row (null: off the card).</summary>
        internal static string Moved(string rows, string key, bool? main, int at)
        {
            var p = rows.Split('/'); var a = PillStyle.Parts(p[0]); var b = PillStyle.Parts(p[1]);
            if (main == null && key == "play") return rows;
            a.Remove(key); b.Remove(key);
            if (main != null)
            {
                var to = main.Value ? a : b;
                if (to.Count >= (main.Value ? PillStyle.MainMax : PillStyle.MoreMax)) return rows; // full: nothing moves
                to.Insert(Math.Max(0, Math.Min(to.Count, at)), key);
            }
            return string.Join(",", a) + "/" + string.Join(",", b);
        }

        /// <summary>Note by the finger, above it; under the closed capsule when there's no room above.</summary>
        void Bub(string text, Point at, double ms)
        {
            var r = MiniPaint.PillRect(Model, Size, Dpi); float e = EmPx;
            Model.Bub = text; Model.BubAt = new PointF(at.X, Model.Ph == 0 ? Model.PillUp ? r.Y - 2.3f * e : r.Bottom + 0.4f * e : at.Y - 3 * e);
            bubUntil = DateTime.UtcNow.AddMilliseconds(ms); Pace();
        }
        void Wound(double to) { posBase = Math.Max(0, Math.Min(Model.Dur, to)); posAt = DateTime.UtcNow; Now(); }

        void PillStep(double gone, DateTime now)
        {
            if (Model.PillK < 1) { Model.PillK = Motion == "off" ? 1 : (float)Math.Min(1, Model.PillK + gone / (Motion == "full" ? 0.3 : 0.18)); if (Model.PillK >= 1) { Model.PhWas = Model.Ph; ticks = true; } }
            if (Model.WideK != WideTo) { Model.WideK = Motion == "off" ? WideTo : Toward(Model.WideK, WideTo, gone / 0.28); ticks = true; }
            if (Model.Bub.Length > 0 && now > bubUntil && grab.Length == 0) { Model.Bub = ""; ticks = true; }
            if (now > tenAt) ten = 0;
            if (Model.Ph == 2) { float to = Math.Max(0, Model.LineAt); Model.WordsY = Model.WordsY < 0 || Motion != "full" || Math.Abs(to - Model.WordsY) > 6 ? to : Math.Abs(to - Model.WordsY) < 0.01f ? to : Model.WordsY + (to - Model.WordsY) * (float)Math.Min(1, gone * 9); }
            if (PillMoves ? timer.Interval > 30 && cost < 10 : ticks) { ticks = false; Pace(); }
            // a click anywhere else folds it up; the window never has the focus, so the button itself is asked
            if (Model.Ph > 0 && !Model.Edit && !MenuOpen && grab.Length == 0)
            {
                bool pressed = Native.LeftButtonDown();
                if (pressed && !outside && !Model.Over && !Bounds.Contains(MousePosition)) PillTo(0);
                else if (pressed && !outside && !Model.Over) { var r = MiniPaint.PillRect(Model, Size, Dpi); r.Offset(Left, Top); if (!r.Contains(MousePosition)) PillTo(0); }
                outside = pressed;
            }
            if (Model.Pill.Tone == "mica" && !backBusy && (now - backAt).TotalMilliseconds > (grab == "move" ? 90 : 400)) SeeBehind();
        }

        /// <summary>The game behind the window, taken small and blurred away from the drawing, twice or so a second.</summary>
        void SeeBehind()
        {
            backBusy = true; var r = Bounds; Hidden(true);
            System.Threading.Tasks.Task.Run(() =>
            {
                try { using (var b = Native.ScreenPiece(r, 80)) return b != null ? MiniPaint.Blur(b, new RectangleF(0, 0, b.Width, b.Height)) : null; }
                catch (Exception) { return null; }
            }).ContinueWith(t =>
            {
                backBusy = false; backAt = DateTime.UtcNow;
                if (IsDisposed || Model.Pill.Tone != "mica") { if (t.Result != null) t.Result.Dispose(); return; }
                if (t.Result == null) return; // some games can't be seen: the cover's colors stay
                var old = Model.Back; Model.Back = t.Result; Model.BackAt++; if (old != null) old.Dispose();
                Step();
            }, System.Threading.Tasks.TaskScheduler.FromCurrentSynchronizationContext());
        }

        string PillKey()
        {
            var m = Model; bool small = m.Ph == 0 || m.PillK < 1;
            return "p" + m.Ph + m.PhWas + "," + m.PillK.ToString("0.000") + m.WideK.ToString("0.00") + m.PillUp + m.Edit + m.VolOpen + m.Tab + m.Volume + "," + m.Sleep + m.Pill.Key + m.Bub + (int)m.BubAt.X + "," + (int)m.BubAt.Y
                + m.Drag + (int)m.DragAt.X + "," + (int)m.DragAt.Y + m.DragOut + m.ScrollY.ToString("0.0") + "," + m.WordsY.ToString("0.00") + m.SortFrom + "," + m.SortTo + "," + (int)m.SortY + "," + (int)m.DotX + "q" + m.QueueAt + "b" + m.BackAt + m.Next + m.Lines.Count
                + (small && m.Pill.End.Contains("eq") ? "l" + (int)(m.Level * 20) : "") + "f" + (int)(m.Frac * 500);
        }

        /// <summary>Puts the window where the capsule belongs: grown downward from it, or upward in the lower half of the screen.</summary>
        void PlacePill(Point at)
        {
            var size = MiniPaint.PillWindow(Model, Dpi); var pill = PillSize; int pad = (int)Math.Ceiling(MiniPaint.PadEm * EmPx);
            Model.PillUp = at.Y + pill.Height / 2 > Area.Y + Area.Height / 2;
            int x = Math.Max(Area.X, Math.Min(Area.Right - size.Width, at.X + pill.Width / 2 - size.Width / 2)), y = Math.Max(Area.Y, Math.Min(Area.Bottom - size.Height, Model.PillUp ? at.Y + pill.Height + pad - size.Height : at.Y - pad));
            Model.PillX = (float)((at.X - x) / Dpi); Model.PillY = (float)((at.Y - y) / Dpi);
            var b = new Rectangle(x, y, size.Width, size.Height);
            if (b != Bounds) Bounds = b;
        }
        /// <summary>The capsule without the widening for a new song.</summary>
        Size PillSize { get { float w = Model.WideK; Model.WideK = 0; float all = MiniPaint.PillAll(Model); Model.WideK = w; return new Size((int)Math.Round(all * EmPx), (int)Math.Round(MiniPaint.PillH * EmPx)); } }
        Point PillAt { get { return new Point(Left + (int)Math.Round(Model.PillX * Dpi), Top + (int)Math.Round(Model.PillY * Dpi)); } }

        // ───────────── the mouse ─────────────

        void PillDown(MouseEventArgs e)
        {
            int h = Hit(e.Location); grabOp = h >= 0 ? zones[h].Op : ""; grab = grabOp.Length == 0 ? "none" : "wait";
            press = MousePosition; grabAt = PillAt; Now(); grabPos = Model.Pos; grabNum = Model.Pill.Size;
            if (!Model.Pinned) Lift(IntPtr.Zero);
            if (grabOp == "seek" && Model.Dur > 0) { grab = "seek"; PillWind(e.Location); }
            else if (grabOp == "vol") { grab = "vol"; PillVolume(e.Location); }
            else if (grabOp == "size") grab = "size";
            else if (!Model.Edit && grabOp.Length > 0 && !grabOp.StartsWith("q", StringComparison.Ordinal)) hold.Start();
            Pace();
        }

        void PillWind(Point p)
        {
            var z = zones.FirstOrDefault(x => x.Op == "seek"); if (z == null) return;
            Wound(Math.Max(0, Math.Min(1, (p.X - z.R.X) / z.R.Width)) * Model.Dur);
            Bub(MiniPaint.Time(Model.Pos) + " / " + MiniPaint.Time(Model.Dur), p, 400); Step();
        }
        void PillVolume(Point p)
        {
            var z = zones.FirstOrDefault(x => x.Op == "vol"); if (z == null || Model.Volume < 0) return;
            int v = (int)Math.Round(100 * Math.Max(0, Math.Min(1, (p.X - z.R.X) / z.R.Width))); if (v != Model.Volume) { int by = v - Model.Volume; Model.Volume = v; Fire("volume", by); }
            Step();
        }

        void PillMove(MouseEventArgs e)
        {
            int dx = MousePosition.X - press.X, dy = MousePosition.Y - press.Y; float em = EmPx;
            if (grab == "wait" && Math.Abs(dx) + Math.Abs(dy) > 6)
            {
                hold.Stop(); bool down1 = Math.Abs(dy) > Math.Abs(dx); int i;
                if (Model.Edit && (grabOp.StartsWith("k:", StringComparison.Ordinal) || grabOp.StartsWith("s:", StringComparison.Ordinal))) { grab = "part"; Model.Drag = grabOp.Substring(2); }
                else if (grabOp == "cover") { grab = "move"; moving = true; }
                else if (grabOp == "dot") grab = "dot";
                else if (grabOp.StartsWith("qh:", StringComparison.Ordinal) && int.TryParse(grabOp.Substring(3), out i)) { grab = "sort"; Model.SortFrom = Model.SortTo = i; }
                else if (grabOp.StartsWith("q:", StringComparison.Ordinal)) { grab = "scroll"; grabNum = Model.ScrollY; }
                else if (Model.Edit) { grab = "move"; moving = true; }
                else if (down1) grab = "swipe";
                else if (Model.Ph == 0 && Model.Pill.Seek != "no" && Model.Dur > 0) grab = "wind";
                else { grab = "move"; moving = true; }
                Model.Hot = -1;
            }
            switch (grab)
            {
                case "seek": PillWind(e.Location); break;
                case "vol": PillVolume(e.Location); break;
                case "wind": Wound(grabPos + dx / (MiniPaint.PillW(Model) * em) * Model.Dur); Bub(MiniPaint.Time(Model.Pos) + " / " + MiniPaint.Time(Model.Dur), e.Location, 400); Step(); break;
                case "move":
                    Area = Screen.FromPoint(MousePosition).Bounds; var pz = PillSize;
                    PlacePill(new Point(Math.Max(Area.X, Math.Min(Area.Right - pz.Width, grabAt.X + dx)), Math.Max(Area.Y, Math.Min(Area.Bottom - pz.Height, grabAt.Y + dy)))); Step(); break;
                case "size": Model.Pill.Size = Math.Max(60, Math.Min(160, (int)Math.Round(grabNum * (1 + (dx + (Model.PillUp ? -dy : dy)) / 2.0 / (MiniPaint.CardW * 16 * Dpi * grabNum / 100))))); PlacePill(grabAt); Bub(Model.Pill.Size + " %", e.Location, 400); Step(); break;
                case "dot": Model.DotX = Math.Max(-1.6f * em, Math.Min(1.6f * em, dx)); Step(); break;
                case "scroll": Model.ScrollY = Scrolled(grabNum - dy / em); Step(); break;
                case "part":
                    Model.DragAt = e.Location; Model.DragOut = MiniPaint.DropAt(Model, Size, Dpi, e.Location, Model.Drag) == null; Step(); break;
                case "sort":
                    Model.SortY = dy; Model.SortTo = Math.Max(0, Math.Min(Model.Queue.Count - 1, Model.SortFrom + (int)Math.Round(dy / (MiniPaint.RowEm * em)))); Step(); break;
                case "":
                    int h = Hit(e.Location); if (h == Model.Hot) return;
                    Model.Hot = h; Model.HotOp = h >= 0 ? zones[h].Op : "";
                    Cursor = h < 0 ? Cursors.Default : Model.HotOp == "cover" ? Cursors.SizeAll : Model.HotOp == "size" ? Model.PillUp ? Cursors.SizeNESW : Cursors.SizeNWSE : Cursors.Hand;
                    tip.SetToolTip(this, h >= 0 && zones[h].Tip.Length > 0 ? Lang.T(zones[h].Tip) : null);
                    Step(); break;
            }
        }
        float Scrolled(float y) { return Math.Max(0, Math.Min(Math.Max(0, Model.Queue.Count * MiniPaint.RowEm - MiniPaint.PageEm(Model)), y)); }

        void PillRelease(MouseEventArgs e)
        {
            hold.Stop(); string was = grab, op = grabOp; grab = grabOp = ""; int dx = MousePosition.X - press.X, dy = MousePosition.Y - press.Y; int h = Hit(e.Location);
            switch (was)
            {
                case "seek": case "wind": seekHold = DateTime.UtcNow.AddSeconds(2); Fire("seek", Model.Pos); break;
                case "move":
                    moving = false; var at = PillAt; Places = Remember(Places, "island", at.X - Area.X, at.Y - Area.Y); var pc = PlacesChanged; if (pc != null) pc(); break;
                case "size": var ch = PillChanged; if (ch != null) ch("size"); Apply(); break;
                case "swipe": if (Math.Abs(dy) > 14 * Dpi) PillTo(Math.Max(0, Math.Min(2, Model.Ph + ((dy > 0) != Model.PillUp ? 1 : -1)))); break;
                case "dot": Model.DotX = 0; if (Math.Abs(dx) > EmPx) Fire(dx > 0 ? "next" : "prev", 0); break;
                case "sort":
                    int from = Model.SortFrom, to = Model.SortTo; Model.SortFrom = Model.SortTo = -1; Model.SortY = 0;
                    if (from >= 0 && from != to && from < Model.Queue.Count) { var q = Model.Queue[from]; var l = Model.Queue.ToList(); l.RemoveAt(from); l.Insert(to, q); Model.Queue = l; Model.QueueAt++; Fire("qmove", from * 1000 + to); }
                    break;
                case "part":
                    string key = Model.Drag; var d = MiniPaint.DropAt(Model, Size, Dpi, e.Location, key); Model.Drag = "";
                    SetRows(Moved(Rows, key, d != null ? (bool?)d.Item1 : null, d != null ? d.Item2 : 0), true); break;
                case "wait": if (op == "pill" || h >= 0 && zones[h].Op == op) PillClick(op, e.Location); break;
            }
            Model.Hot = -1; drawn = ""; Pace(); Step();
        }

        void PillClick(string op, Point at)
        {
            int c = op.IndexOf(':'), i; string v = c > 0 ? op.Substring(c + 1) : "";
            if (op.StartsWith("k:", StringComparison.Ordinal))
            {
                if (Model.Edit) { SetRows(Moved(Rows, v, null, 0), true); return; }
                if (v == "vol") { if (Model.Volume >= 0) Model.VolOpen = !Model.VolOpen; return; }
                if (v == "back10") { Back10(at); return; }
                Fire(v == "play" ? "toggle" : v == "home" ? "back" : v, 0); return;
            }
            if (op.StartsWith("s:", StringComparison.Ordinal)) { bool more = Model.Pill.More.Count < PillStyle.MoreMax; SetRows(Moved(Rows, v, !more, 99), true); return; }
            if (op.StartsWith("line:", StringComparison.Ordinal) && int.TryParse(v, out i) && i < Model.Lines.Count) { Wound(Model.Lines[i].Key - Model.Offset + 0.05); seekHold = DateTime.UtcNow.AddSeconds(2); Fire("seek", Model.Pos); return; }
            if (op.StartsWith("q:", StringComparison.Ordinal) && int.TryParse(v, out i)) { Fire("qplay", i); return; }
            switch (op)
            {
                case "tab:words": Model.Tab = "words"; Model.WordsY = -1; break;
                case "tab:queue": Model.Tab = "queue"; Model.ScrollY = Scrolled((Model.Queue.FindIndex(q => q.Now) - 1) * MiniPaint.RowEm); break;
                case "more": PillTo(2); break;
                case "less": PillTo(1); break;
                case "dot": Fire("toggle", 0); break;
                case "e:done": Edit(false); break;
                case "e:menu": Fire("menu", 0); break;
                case "e:undo": if (undo.Count > 0) SetRows(undo.Pop(), false); Model.CanUndo = undo.Count > 0; break;
                case "e:reset": SetRows(PillStyle.Main0 + "/" + PillStyle.More0, true); break;
                case "pill": case "cover": if (Model.Ph == 0) PillTo(1); break;
            }
        }

        /// <summary>Ten seconds back; clicks in a row add up.</summary>
        void Back10(Point at)
        {
            if (Model.Dur <= 0) return;
            ten = DateTime.UtcNow < tenAt ? ten + 10 : 10; tenAt = DateTime.UtcNow.AddMilliseconds(900);
            Now(); Wound(Model.Pos - 10); seekHold = DateTime.UtcNow.AddSeconds(2); Fire("skip", -10);
            Bub("\u2212" + ten + " " + Lang.T("s"), at, 900);
        }

        /// <summary>The key did it: the players show it too.</summary>
        public void Skipped(int s)
        {
            if (Model.Dur <= 0) return;
            Now(); Wound(Model.Pos + s); seekHold = DateTime.UtcNow.AddSeconds(2);
            if (IsPill) { ten = DateTime.UtcNow < tenAt ? ten - s : -s; tenAt = DateTime.UtcNow.AddMilliseconds(900); var r = MiniPaint.PillRect(Model, Size, Dpi); Bub("\u2212" + ten + " " + Lang.T("s"), new Point((int)(r.X + r.Width / 2), (int)(r.Y + 3 * EmPx)), 900); }
            Step();
        }

        bool PillWheel(MouseEventArgs e)
        {
            var z = Hit(e.Location); string op = z >= 0 ? zones[z].Op : "";
            if (Model.Ph == 2 && Model.Tab == "queue" && op.StartsWith("q", StringComparison.Ordinal)) { Model.ScrollY = Scrolled(Model.ScrollY - e.Delta / 120f * MiniPaint.RowEm); Step(); return true; }
            return false;
        }
    }
}
