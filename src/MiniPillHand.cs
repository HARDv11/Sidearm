using System;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;

namespace Sidearm
{
    /// <summary>
    /// 1.0: the pill under the hand. One rule for every phase: the cover moves it, sideways winds the song, down opens and up folds
    /// (the other way round in the lower half of the screen), and holding it still lets you change its buttons in place.
    /// </summary>
    internal sealed partial class MiniPlayer
    {
        public event Action<string> PillChanged;    // "rows" or "size": the shell saves Model.Pill
        readonly Timer hold = new Timer { Interval = 550 };
        readonly System.Collections.Generic.Stack<string> undo = new System.Collections.Generic.Stack<string>();
        string grab = "";                           // what's in the hand: "", wait, move, wind, seek, vol, size, swipe, dot, part, sort, none
        string grabOp = ""; Point grabAt; double grabPos; float grabNum; bool outside, backBusy;
        DateTime wideUntil = DateTime.MinValue, bubUntil = DateTime.MinValue, backAt = DateTime.MinValue, tenAt = DateTime.MinValue; int ten;

        bool IsPill { get { return Model.Steps && !Model.Passive; } }
        bool IsSubs { get { return IsPill && Model.Look == "subs"; } }
        /// <summary>The game shows through it, blurred.</summary>
        bool Frosted { get { return Model.Pill.Tone == "mica" && (IsPill || Model.Look == "subs"); } }
        bool SubsMove { get { return Model.Look == "subs" && Model.Shown != MiniPaint.ShownTo(Model); } }
        bool IsStrip { get { return IsPill && Model.Look == "strip"; } }
        bool IsEar { get { return IsPill && Model.Look == "ear"; } }
        bool IsTape { get { return IsPill && Model.Look == "cas"; } }
        // the cassette: a new one dropping in; the key held and which way it winds; the reel or the knob in the hand
        DateTime dropAt = DateTime.MinValue, keyAt; int ffwd; double turnAt, turnV; float turnS; RectangleF turned;
        /// <summary>The cassette's own sounds; Settings → Feel silences them with the rest.</summary>
        void Heard(string sound) { if (IsTape && Model.Pill.Sound) Sounds.Play(sound); }
        public Func<string, PillStyle> Styles;      // the settings of each look that opens in steps
        DateTime idleAt = DateTime.UtcNow.AddSeconds(3), flipUntil = DateTime.MinValue; int gap; // gap: the last bit of the song that was heard
        bool Idles { get { return (IsStrip || IsEar) && Model.Pill.Idle != "stay"; } }
        /// <summary>Left alone for a moment: it becomes a line, a sliver or dims.</summary>
        float HideTo { get { return Idles && Model.Ph == 0 && !Model.Over && grab.Length == 0 && !MenuOpen && DateTime.UtcNow > idleAt && DateTime.UtcNow > wideUntil ? 1 : 0; } }
        /// <summary>Its picture changes all the time by itself.</summary>
        bool Flows { get { if (IsTape) return Model.Playing && Motion == "full" && Model.Ph != 2; return IsStrip && Model.Playing && Motion == "full" && Model.HideK < 1 && (Model.Pill.Form == "tape" || Model.Pill.Form == "live" || Model.Pill.Form == "kar"); } }
        float EmPx { get { return MiniPaint.Em(Model, Dpi); } }
        bool PillMoves { get { return ArcMoves || PulseMoves || IsPill && (Model.PillK < 1 || Model.DropK < 1 || Model.HideK != HideTo || Model.WideK != WideTo || CmpMoves || MarkMoves || (Model.Ph == 2 && Model.Tab == "words" || MiniPaint.CmpWords(Model)) && Math.Abs(Model.WordsY - Math.Max(0, Model.LineAt)) > 0.01f || grab.Length > 0); } }
        float WideTo { get { return (IsEar ? Model.Pill.Peek : Model.Look == "island" && Model.Pill.Form == "caps") && Model.Ph == 0 && DateTime.UtcNow < wideUntil ? 1 : 0; } }

        public void SetPill(PillStyle p)
        {
            if (Model.Aside && Model.Look == "pulse") p.Form = "glow"; if (Model.Aside && Model.Look == "hud") { p.Form = "aim"; p.Cap = "name"; }
            if (p.Key == Model.Pill.Key) return;
            Model.Pill = p; if (p.Tone != "mica" && Model.Back != null) { var b = Model.Back; Model.Back = null; b.Dispose(); }
            if (Model.Ph > MiniPaint.TopPh(Model)) { Model.Ph = Model.PhWas = MiniPaint.TopPh(Model); Model.PillK = 1; }
            Hidden(Frosted);
            Apply();
        }
        /// <summary>The picture of the game behind the pill mustn't have the pill in it. It also stays out of recordings then, which the setting says.</summary>
        void Hidden(bool on) { if (IsHandleCreated) Native.HideFromCapture(Handle, on); }

        public void PillTo(int ph)
        {
            ph = Math.Min(ph, MiniPaint.TopPh(Model)); if (!IsPill || ph == Model.Ph) return;
            if (Model.PillK < 1 && ph == Model.PhWas) Model.PillK = 1 - Model.PillK; else Model.PillK = 0; // turned back halfway: from where it is
            if (Model.PillK > 0) Model.FromW = -1;
            Model.PhWas = Model.Ph; Model.Ph = ph; idleAt = DateTime.UtcNow.AddSeconds(2.6); Model.VolOpen = false; Model.Edit = false; Model.Hot = -1; Model.WordsY = -1;
            if (Motion == "off") Model.PillK = 1;
            outside = (Control.MouseButtons & MouseButtons.Left) != 0;
            if (ph == 2) Fire("queue", 1);
            drawn = ""; Pace(); Step();
        }
        /// <summary>The editor beside it asks for the closed player or the open one, to show what is being changed.</summary>
        public void See(int ph)
        {
            if (IsHud) { arcSee = ph > 0; Pace(); Step(); return; }
            if (IsCube && !Model.Edit) { int want = ph > 0 ? 90 : 0; CubeGo(want + 360 * (int)Math.Round((cubeTo - want) / 360.0), 600); return; }
            if (!IsPill || IsTape || ph == Model.Ph || ph > MiniPaint.TopPh(Model)) return; if (IsCmp && ph > 0) return;
            if (Model.Edit) Edit(false); PillTo(ph);
        }
        void Edit(bool on)
        {
            if (IsHud || IsBeat) return;
            if (IsCmp) { CmpEdit(on); return; }
            if (IsMark && on && !MarkEdits) return;
            if (on && Model.Ph != 1) { PillTo(1); Model.PillK = 1; }
            if (!on && Model.Edit && IsTape) { Model.Edit = false; Model.Ph = Model.PhWas = 0; Model.PillK = 1; Model.Hot = -1; drawn = ""; Pace(); Step(); return; }
            if (!on && Model.Edit && IsStrip) { Model.Edit = false; PillTo(2); return; }
            Model.Edit = on; Model.VolOpen = false; Model.Hot = -1; if (on) { undo.Clear(); Model.CanUndo = false; }
            drawn = ""; Pace(); Step();
        }
        string Rows { get { return string.Join(",", Model.Pill.Main) + "/" + string.Join(",", Model.Pill.More); } }
        void SetRows(string rows, bool keepOld)
        {
            var p = rows.Split('/'); string a = p[0], b = p[1]; PillStyle.Fix(ref a, ref b, Model.Pill.MoreTop, Model.Pill.MainTop, Model.Pill.Known); if (IsTape || IsSubs || IsCmp || IsMark || IsHud || IsBeat) b = ""; if (IsCube) a = PillStyle.CubeOrder(a, Model.Pill.Face);
            if (a + "/" + b == Rows) return;
            if (keepOld) undo.Push(Rows);
            Model.Pill.Main = PillStyle.Parts(a); Model.Pill.More = PillStyle.Parts(b); Model.CanUndo = undo.Count > 0;
            var ch = PillChanged; if (ch != null) ch("rows"); if (IsCmp) PlacePill(PillAt);
            drawn = ""; Step();
        }
        /// <summary>A button goes into a row (null: off the card).</summary>
        internal static string Moved(string rows, string key, bool? main, int at, int mainTop = PillStyle.MainMax, int moreTop = PillStyle.MoreMax)
        {
            var p = rows.Split('/'); var a = PillStyle.Parts(p[0]); var b = PillStyle.Parts(p[1]);
            if (main == null && key == "play") return rows;
            a.Remove(key); b.Remove(key);
            if (main != null)
            {
                var to = main.Value ? a : b;
                if (to.Count >= (main.Value ? mainTop : moreTop)) return rows; // full: nothing moves
                to.Insert(Math.Max(0, Math.Min(to.Count, at)), key);
            }
            return string.Join(",", a) + "/" + string.Join(",", b);
        }

        /// <summary>Note by the finger, above it; under the closed capsule when there's no room above.</summary>
        void Bub(string text, Point at, double ms)
        {
            var r = MiniPaint.PillRect(Model, Size, Dpi); float e = EmPx;
            Model.Bub = text; Model.BubAt = new PointF(at.X, Model.Ph == 0 && !IsMark ? Model.PillUp ? r.Y - 2.3f * e : r.Bottom + 0.4f * e : at.Y - 3 * e);
            bubUntil = DateTime.UtcNow.AddMilliseconds(ms); Pace();
        }
        void Wound(double to) { posBase = Math.Max(0, Math.Min(Model.Dur, to)); posAt = DateTime.UtcNow; Now(); }

        void PillStep(double gone, DateTime now)
        {
            if (Model.PillK < 1) { Model.PillK = Motion == "off" ? 1 : (float)Math.Min(1, Model.PillK + gone / (Motion == "full" ? 0.3 : 0.18)); if (Model.PillK >= 1) { Model.PhWas = Model.Ph; ticks = true; } }
            if (Model.HideK != HideTo) { Model.HideK = Motion == "off" ? HideTo : Toward(Model.HideK, HideTo, gone / (HideTo > 0 ? 0.4 : 0.16)); ticks = true; }
            Model.Run = Motion == "full"; Model.Clock = (now - songAt).TotalSeconds;
            if (Model.FlipX != 0 && grab != "flip" && now > flipUntil) Model.FlipX = 0;
            if (IsStrip) Listen(); if (IsCmp) CmpStep(gone, now); if (IsMark) MarkStep(gone);
            if (IsTape)
            {
                Model.DropK = Motion == "off" ? 1 : (float)Math.Max(0, Math.Min(1, (now - dropAt).TotalSeconds / 0.34));
                if (grab == "wait" && !Model.Edit && (grabOp == "k:prev" || grabOp == "k:next") && Model.Dur > 0 && (now - keyAt).TotalMilliseconds > 280) { ffwd = grabOp == "k:next" ? 1 : -1; grab = "ff"; if (Model.Pill.Sound) Sounds.Loop("deckWhir"); }
                if (grab == "ff") { Wound(Model.Pos + ffwd * gone * 26); Model.Spin = (float)((Model.Spin + ffwd * gone * 900) % 360); Bub(MiniPaint.Time(Model.Pos) + " / " + MiniPaint.Time(Model.Dur), PointToClient(MousePosition), 400); }
                else if (Model.Playing && !Model.Waiting && Motion == "full" && grab != "reel" && grab != "slide") Model.Spin = (float)((Model.Spin + 75 * gone) % 360);
            }
            if (Model.PillK >= 1 && Model.Pull < 0) Model.FromW = -1;
            if (Model.WideK != WideTo) { Model.WideK = Motion == "off" ? WideTo : Toward(Model.WideK, WideTo, gone / 0.28); ticks = true; }
            if (Model.Bub.Length > 0 && now > bubUntil && grab.Length == 0) { Model.Bub = ""; ticks = true; }
            if (now > tenAt) ten = 0;
            if (Model.Ph == 2 || MiniPaint.CmpWords(Model)) { float to = Math.Max(0, Model.LineAt); Model.WordsY = Model.WordsY < 0 || Motion != "full" || Math.Abs(to - Model.WordsY) > 6 ? to : Math.Abs(to - Model.WordsY) < 0.01f ? to : Model.WordsY + (to - Model.WordsY) * (float)Math.Min(1, gone * 9); }
            if (PillMoves ? timer.Interval > 30 && cost < 10 : ticks) { ticks = false; Pace(); }
            // a click anywhere else folds it up; the window never has the focus, so the button itself is asked
            if (Model.Ph > 0 && !Model.Edit && !IsTape && !MenuOpen && grab.Length == 0)
            {
                bool pressed = Native.LeftButtonDown();
                if (pressed && !outside && !Model.Over && !Bounds.Contains(MousePosition)) PillTo(0);
                else if (pressed && !outside && !Model.Over) { var r = MiniPaint.PillRect(Model, Size, Dpi); r.Offset(Left, Top); if (!r.Contains(MousePosition)) PillTo(0); }
                outside = pressed;
            }
            if (Model.Pill.Tone == "mica" && !backBusy && (now - backAt).TotalMilliseconds > (moving ? 90 : 400)) SeeBehind();
        }

        /// <summary>The words flow; also where nothing can be clicked.</summary>
        void SubsStep(double gone, DateTime now)
        {
            Model.Run = Motion == "full"; Model.Clock = (now - songAt).TotalSeconds;
            if (!IsPill && Frosted && !backBusy && (now - backAt).TotalMilliseconds > 400) SeeBehind();
            if (grab == "lines") return;
            float to = MiniPaint.ShownTo(Model), by = to - Model.Shown;
            Model.Shown = Model.Shown < -5 || Motion != "full" || Math.Abs(by) < 0.002f || Math.Abs(by) > 12 ? to : Model.Shown + by * (float)Math.Min(1, gone * 9);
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
                + m.Drag + (int)m.DragAt.X + "," + (int)m.DragAt.Y + m.DragOut + m.ScrollY.ToString("0.0") + "," + m.WordsY.ToString("0.00") + m.SortFrom + "," + m.SortTo + "," + (int)m.SortY + "," + (int)m.DotX + "q" + m.QueueAt + "b" + m.BackAt + m.Next + m.Lines.Count + (m.Look == "compact" ? "c" + m.Cube.ToString("0.00") + "," + (int)m.StubX + "," + (int)m.StubY + "," + m.StubK.ToString("0.00") + m.StubIn.ToString("0.00") + "," + m.Pick + "," + (int)m.Ring : m.Look == "tab" ? "m" + m.Took + m.Out.ToString("0.00") + "," + m.Swing.ToString("0.0") + m.Sheet + m.SheetK.ToString("0.00") + (int)(m.Frac * m.High) : "") + (m.Look == "island" ? "" : m.Press + m.DropK.ToString("0.00") + "s" + m.HideK.ToString("0.00") + m.Pull.ToString("0.00") + m.FromW.ToString("0.0") + m.Right + (int)m.FlipX + "," + m.Past.ToString("0.0") + (MiniPaint.Ran && m.Run ? "r" + (int)(m.Clock * 25) : "") + (Flows || grab == "wind" || IsTape && grab.Length > 0 ? "w" + m.Spin.ToString("0.0") + "," + (int)(m.Pos * 25) + "," + (int)(m.Level * 20) : ""))
                + (small && m.Pill.End.Contains("eq") ? "l" + (int)(m.Level * 20) : "") + "f" + (int)(m.Frac * 500);
        }

        /// <summary>Puts the window where the capsule belongs: grown downward from it, or upward in the lower half of the screen.</summary>
        void PlacePill(Point at)
        {
            if (IsHud) { ArcPlace(); return; } if (IsBeat) { PulsePlace(); return; }
            if (Model.Look != "island") { PlaceSlim(at); return; }
            var size = MiniPaint.PillWindow(Model, Dpi); var pill = PillSize; int pad = (int)Math.Ceiling(MiniPaint.PadEm * EmPx);
            Model.PillUp = at.Y + pill.Height / 2 > Area.Y + Area.Height / 2;
            int x = Math.Max(Area.X, Math.Min(Area.Right - size.Width, at.X + pill.Width / 2 - size.Width / 2)), y = Math.Max(Area.Y, Math.Min(Area.Bottom - size.Height, Model.PillUp ? at.Y + pill.Height + pad - size.Height : at.Y - pad));
            Model.PillX = (float)((at.X - x) / Dpi); Model.PillY = (float)((at.Y - y) / Dpi);
            var b = new Rectangle(x, y, size.Width, size.Height);
            if (b != Bounds) Bounds = b;
        }
        /// <summary>The capsule without the widening for a new song.</summary>
        Size PillSize { get { if (Model.Look != "island") return Size.Round(MiniPaint.SlimClosed(Model, Dpi)); float w = Model.WideK; Model.WideK = 0; float all = MiniPaint.PillAll(Model); Model.WideK = w; return new Size((int)Math.Round(all * EmPx), (int)Math.Round(MiniPaint.PillH * EmPx)); } }
        void PlaceSlim(Point at)
        {
            var win = MiniPaint.SlimWindow(Model, Dpi); var c = PillSize; int pad = (int)Math.Ceiling((IsTape ? 1.2f : MiniPaint.PadEm) * EmPx), x, y;
            Model.PillUp = at.Y + c.Height / 2 > Area.Y + Area.Height / 2;
            if (IsEar) { Model.Right = at.X + c.Width / 2 > Area.X + Area.Width / 2; x = Model.Right ? Area.Right - win.Width : Area.X; }
            else if (Model.Look == "subs") { at.X = Math.Max(Area.X, Math.Min(Area.Right - c.Width, at.X)); x = Math.Max(Area.X, Math.Min(Area.Right - win.Width, at.X - (win.Width - c.Width) / 2)); }
            else if (IsCmp) { CmpPlace(at); return; }
            else if (IsMark) { MarkPlace(at); return; }
            else if (Model.Pill.Form == "edge") { at = new Point(Area.X, Model.PillUp ? Area.Bottom - c.Height : Area.Y); x = Area.X; }
            else { at.X = Math.Max(Area.X, Math.Min(Area.Right - c.Width, at.X)); x = at.X - pad; }
            y = Math.Max(Area.Y, Math.Min(Area.Bottom - win.Height, Model.PillUp ? at.Y + c.Height + pad - win.Height : at.Y - pad)); // as tall as it can get, and still on the screen
            Model.PillX = (float)((at.X - x) / Dpi); Model.PillY = (float)((at.Y - y) / Dpi);
            var b = new Rectangle(x, y, win.Width, win.Height); if (b != Bounds) Bounds = b;
        }
        /// <summary>Keeps how loud this moment of the song is: that's what the strip draws.</summary>
        void Listen()
        {
            if (!Model.Playing || Model.Dur <= 0 || Model.Level <= 0.005 || grab == "wind" || grab == "awind" || grab == "seek" || arcKey != 0) { gap = -1; return; }
            string of = Model.Title + "\n" + Model.Artist + "\n" + (int)Model.Dur; Loud l;
            if (!heard.TryGetValue(of, out l)) { if (heard.Count >= 40) heard.Remove(heard.OrderBy(p => p.Value.Used).First().Key); heard[of] = l = new Loud { V = new float[Math.Max(20, Math.Min(2400, (int)(Model.Dur * 2)))] }; }
            l.Used = DateTime.UtcNow.Ticks; Model.Heard = l.V; int i = Math.Max(0, Math.Min(l.V.Length - 1, (int)(Model.Pos / Model.Dur * l.V.Length))); float v = (float)Model.Level;
            if (gap >= 0 && i > gap && i - gap <= 4) for (int k = gap + 1; k < i; k++) l.V[k] = Math.Max(l.V[k], v); // slow pictures skip a few
            l.V[i] = gap == i ? Math.Max(l.V[i], v) : v; gap = i; if (v > l.Top) l.Top = v; Model.Loudest = l.Top;
        }
        sealed class Loud { public float[] V; public float Top; public long Used; }
        static readonly System.Collections.Generic.Dictionary<string, Loud> heard = new System.Collections.Generic.Dictionary<string, Loud>(); // the last 40 songs, until Sidearm is closed
        void Remembered() { Loud l; Model.Heard = null; Model.Loudest = 0; gap = -1; if (heard.TryGetValue(Model.Title + "\n" + Model.Artist + "\n" + (int)Model.Dur, out l)) { Model.Heard = l.V; Model.Loudest = l.Top; } }
        Point PillAt { get { if (IsEar) return new Point(Model.Right ? Area.Right - PillSize.Width : Area.X, Top + (int)Math.Round(Model.PillY * Dpi)); return new Point(Left + (int)Math.Round(Model.PillX * Dpi), Top + (int)Math.Round(Model.PillY * Dpi)); } }

        // ───────────── the mouse ─────────────

        void PillDown(MouseEventArgs e)
        {
            int h = Hit(e.Location); grabOp = h >= 0 ? zones[h].Op : ""; grab = grabOp.Length == 0 ? "none" : "wait";
            press = MousePosition; grabAt = PillAt; Now(); grabPos = Model.Pos; grabNum = Model.Pill.Size; Model.Past = 0; idleAt = DateTime.UtcNow.AddSeconds(2.6);
            if (!Model.Pinned) Lift(IntPtr.Zero);
            if (grabOp == "seek" && Model.Dur > 0) { grab = "seek"; PillWind(e.Location); }
            else if (grabOp == "vol") { grab = "vol"; PillVolume(e.Location); }
            else if (grabOp == "size") grab = "size";
            else if (IsCmp && CmpDown(e) || IsMark && MarkDown(e.Location) || IsArc && ArcDown(e.Location) || IsPulse && PulseDown(e.Location)) { }
            else if (grabOp == "wide") { grab = "wide"; grabNum = Model.Pill.Wide; }
            else if (grabOp == "thumb") { grab = "thumb"; grabNum = Model.Volume; }
            else if (grabOp == "knob" || grabOp.StartsWith("reel", StringComparison.Ordinal)) { grab = grabOp == "knob" ? "knob" : "reel"; turned = zones[h].R; turnAt = Around(e.Location); turnV = Model.Volume; }
            else if (IsTape && !Model.Edit && grabOp.StartsWith("k:", StringComparison.Ordinal)) { Model.Press = grabOp.Substring(2); keyAt = DateTime.UtcNow; Heard(grabOp == "k:flip" ? "deckSwitch" : "deckKey"); Step(); }
            else if (!Model.Edit && grabOp.Length > 0 && !grabOp.StartsWith("q", StringComparison.Ordinal)) hold.Start();
            Pace();
        }

        double Around(Point p) { return Math.Atan2(p.Y - turned.Y - turned.Height / 2, p.X - turned.X - turned.Width / 2) * 180 / Math.PI; }
        /// <summary>How far the reel or the knob was turned since the last time, in degrees.</summary>
        double Turned(Point p) { double a = Around(p), d = ((a - turnAt + 540) % 360 + 360) % 360 - 180; turnAt = a; return d; }
        void Louder(double v, Point p)
        {
            if (Model.Volume < 0) return;
            int to = (int)Math.Round(Math.Max(0, Math.Min(100, v))); if (to != Model.Volume) { int by = to - Model.Volume; Model.Volume = to; Fire("volume", by); }
            Bub(Lang.T("Volume") + " " + to, p, 500); Step();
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
                else if (IsMark && MarkPull(dx, dy) || IsArc && ArcPull(e.Location) || IsPulse && PulsePull(dx, dy)) { }
                else if (grabOp == "cover") { grab = "move"; moving = true; }
                else if (grabOp == "dot") grab = "dot";
                else if (IsCmp && CmpPull(dx, dy, e.Location)) { }
                else if (grabOp.StartsWith("qh:", StringComparison.Ordinal) && int.TryParse(grabOp.Substring(3), out i)) { grab = "sort"; Model.SortFrom = Model.SortTo = i; }
                else if (grabOp.StartsWith("q:", StringComparison.Ordinal)) { grab = "scroll"; grabNum = Model.ScrollY; }
                else if (IsSubs) { if (down1 && Model.Ph > 0 && !Model.Edit && grabOp == "words" && MiniPaint.Flowing(Model) && Model.Lines.Count > 0 && Model.Dur > 0) { grab = "lines"; grabNum = Model.Shown; } else { grab = "move"; moving = true; } }
                else if (Model.Edit) { grab = "move"; moving = true; }
                else if (IsTape) { if (grabOp == "win") { grab = "slide"; turnS = Model.Spin; } else { grab = "move"; moving = true; } }
                else if (IsEar && !down1) { grab = "pull"; grabNum = MiniPaint.PillRect(Model, Size, Dpi).Width / em; }
                else if (IsEar && Model.Ph == 0) { grab = Model.Pill.Wind && Model.Dur > 0 ? "wind" : "move"; moving = grab == "move"; }
                else if (IsStrip && !down1) { bool lane = grabOp == "lane" || grabOp.StartsWith("nx:", StringComparison.Ordinal); if (lane && Model.Queue.Count > 0) { grab = "flip"; } else if (Model.Dur > 0) grab = "wind"; else { grab = "move"; moving = true; } }
                else if (down1) grab = "swipe";
                else if (Model.Ph == 0 && Model.Pill.Seek != "no" && Model.Dur > 0) grab = "wind";
                else { grab = "move"; moving = true; }
                Model.Hot = -1;
            }
            if (IsCmp && CmpMove(dx, dy, e.Location) || IsMark && MarkMove(dx, dy, e.Location) || IsArc && ArcMove(e.Location) || IsPulse && PulseMove(dx, dy, e.Location)) return;
            switch (grab)
            {
                case "seek": PillWind(e.Location); break;
                case "vol": PillVolume(e.Location); break;
                case "pull":
                    float most = MiniPaint.SlimW(Model, em), to1 = grabNum + (Model.Right ? -dx : dx) / em; if (to1 > most) to1 = most + (to1 - most) * 0.12f; // it gives a little, and no more
                    Model.WideK = 0; Model.HideK = 0; Model.Pull = Math.Max(Model.Ph > 0 ? MiniPaint.EarW(Model) : 0.75f, Math.Min(25.5f, to1)); Step(); break;
                case "lines": // the column under the finger: the song goes to the line in the middle
                    var sl = MiniPaint.SubsOf(Model); if (sl.Count == 0) break;
                    Model.Shown = Math.Max(0, Math.Min(sl.Count - 1, grabNum - dy / (2.3f * em))); Wound(sl[(int)Math.Round(Model.Shown)].A - Model.Offset + 0.02); Bub(MiniPaint.Time(Model.Pos) + " / " + MiniPaint.Time(Model.Dur), e.Location, 400); Step(); break;
                case "reel": double by = Turned(e.Location); Model.Spin = (float)((Model.Spin + by) % 360); Wound(Model.Pos + by / 360 * 12); Bub(MiniPaint.Time(Model.Pos) + " / " + MiniPaint.Time(Model.Dur), e.Location, 400); Step(); break;
                case "slide": Wound(grabPos + dx / (MiniPaint.SlimW(Model, em) * em) * Model.Dur); Model.Spin = (float)((turnS + dx * 4 / Dpi) % 360); Bub(MiniPaint.Time(Model.Pos) + " / " + MiniPaint.Time(Model.Dur), e.Location, 400); Step(); break;
                case "knob": turnV = Math.Max(0, Math.Min(100, turnV + Turned(e.Location) / 2.7)); Louder(turnV, e.Location); break;
                case "thumb": Louder(grabNum - dy / (em / 11), e.Location); break;
                case "flip": Model.FlipX = dx < 0 ? dx : dx * 0.4f; Step(); break;
                case "wide":
                    Model.Pill.Wide = Math.Max(19, Math.Min(60, (int)Math.Round(grabNum + dx / em))); PlacePill(grabAt); Step(); break;
                case "wind":
                    double want = !IsPill || Model.Look == "island" ? grabPos + dx / (MiniPaint.PillW(Model) * em) * Model.Dur : IsEar ? grabPos - dy / (MiniPaint.SlimH(Model) * em * 1.6) * Model.Dur
                        : Model.Pill.Form == "tape" ? grabPos - dx / (9 * em / 16) : grabPos + dx / ((MiniPaint.SlimW(Model, em) - 5) * em) * Model.Dur;
                    Wound(want); Model.Past = IsStrip && Model.Pill.Form == "tape" ? (float)(want - Model.Pos) : 0; Bub(MiniPaint.Time(Model.Pos) + " / " + MiniPaint.Time(Model.Dur), e.Location, 400); Step(); break;
                case "move":
                    Area = Screen.FromPoint(MousePosition).Bounds; Model.Wide = Area.Width; var pz = PillSize; if (IsEar) { PlacePill(new Point(MousePosition.X > Area.X + Area.Width / 2 ? Area.Right - pz.Width : Area.X, Math.Max(Area.Y, Math.Min(Area.Bottom - pz.Height, grabAt.Y + dy)))); Step(); break; }
                    PlacePill(new Point(Math.Max(Area.X, Math.Min(Area.Right - pz.Width, grabAt.X + dx)), Math.Max(Area.Y, Math.Min(Area.Bottom - pz.Height, grabAt.Y + dy)))); Step(); break;
                case "size":
                    if (IsSubs) { Model.Pill.Size = Math.Max(60, Math.Min(PillStyle.SubsBig, (int)Math.Round(grabNum + (dx + (Model.PillUp ? -dy : dy)) * 100 / (MiniPaint.SlimW(Model, em) * 16 * Dpi)))); Place(); Bub(Model.Pill.Size + " %", e.Location, 400); Step(); break; } // around their middle
                    Model.Pill.Size = Math.Max(60, Math.Min(160, (int)Math.Round(grabNum * (1 + (dx + (Model.PillUp ? -dy : dy)) / 2.0 / ((IsTape ? MiniPaint.SlimW(Model, em) : MiniPaint.CardW) * 16 * Dpi * grabNum / 100))))); PlacePill(grabAt); Bub(Model.Pill.Size + " %", e.Location, 400); Step(); break;
                case "dot": Model.DotX = Math.Max(-1.6f * em, Math.Min(1.6f * em, dx)); Step(); break;
                case "scroll": Model.ScrollY = Scrolled(grabNum - dy / em); Step(); break;
                case "part":
                    Model.DragAt = e.Location; Model.DragOut = MiniPaint.DropAt(Model, Size, Dpi, e.Location, Model.Drag) == null; Step(); break;
                case "sort":
                    Model.SortY = dy; Model.SortTo = Math.Max(0, Math.Min(Model.Queue.Count - 1, Model.SortFrom + (int)Math.Round(dy / (MiniPaint.RowEm * em)))); Step(); break;
                case "":
                    int h = Hit(e.Location); if (h == Model.Hot) return;
                    Model.Hot = h; Model.HotOp = h >= 0 ? zones[h].Op : "";
                    Cursor = h < 0 ? Cursors.Default : Model.HotOp == "cover" || Model.HotOp == "pcover" || Model.HotOp == "pbody" ? Cursors.SizeAll : Model.HotOp == "wide" || Model.HotOp == "plen" ? Cursors.SizeWE : Model.HotOp == "tile" ? Cursors.SizeNWSE : Model.HotOp == "size" ? Model.PillUp ? Cursors.SizeNESW : Cursors.SizeNWSE : Cursors.Hand;
                    tip.SetToolTip(this, h >= 0 && zones[h].Tip.Length > 0 ? Lang.T(zones[h].Tip) : null);
                    Step(); break;
            }
        }
        float Scrolled(float y) { return Math.Max(0, Math.Min(Math.Max(0, Model.Queue.Count * MiniPaint.RowEm - MiniPaint.PageEm(Model)), y)); }

        void PillRelease(MouseEventArgs e)
        {
            hold.Stop(); string was = grab, op = grabOp; grab = grabOp = ""; Model.Press = ""; int dx = MousePosition.X - press.X, dy = MousePosition.Y - press.Y; int h = Hit(e.Location);
            if (IsCmp) CmpRelease(was, dx, dy); if (IsMark) MarkRelease(was, dx, dy); if (IsArc) ArcRelease(was, e.Location); if (IsPulse) PulseRelease(was, e.Location);
            switch (was)
            {
                case "pull":
                    float w0 = Model.Pull, moved0 = w0 - grabNum; Model.Pull = -1; int go = Model.Ph == 0 ? moved0 > 1.4f ? 1 : 0 : moved0 < -1.4f ? 0 : Model.Ph;
                    if (go == Model.Ph) { Model.PhWas = go; Model.PillK = 0; } else PillTo(go); Model.PillK = Motion == "off" ? 1 : 0; Model.FromW = w0;
                    if (go == 0 && moved0 < -0.6f && Model.Pill.Idle == "hide") idleAt = DateTime.UtcNow; break;
                case "flip":
                    int c1 = (int)Math.Round(-Model.FlipX / (2.5f * EmPx)), now1 = Model.Queue.FindIndex(q => q.Now); c1 = Math.Min(c1, Model.Queue.Count - 1 - now1);
                    if (dx > 2 * EmPx) { Model.FlipX = 0; Fire("prev", 0); } else if (c1 > 0) { Model.FlipX = -c1 * 2.5f * EmPx; flipUntil = DateTime.UtcNow.AddSeconds(1.5); Fire("qplay", now1 + c1); } else Model.FlipX = 0;
                    break;
                case "wide": var cw = PillChanged; if (cw != null) cw("wide"); Apply(); break;
                case "ff": Sounds.Hush(); Heard("deckUp"); seekHold = DateTime.UtcNow.AddSeconds(2); Fire("seek", Model.Pos); break;
                case "reel": case "slide": case "lines":
                case "seek": case "wind":
                    if (Math.Abs(Model.Past) > 6) { bool on1 = Model.Past > 0; Model.Past = 0; Fire(on1 ? "next" : "prev", 0); break; }
                    Model.Past = 0; seekHold = DateTime.UtcNow.AddSeconds(2); Fire("seek", Model.Pos); break;
                case "move":
                    moving = false; var at = PillAt; var mine = IsSubs ? PillSize : Size.Empty; Places = Remember(Places, Model.Look, IsEar ? Model.Right ? Area.Width : 0 : at.X - Area.X + mine.Width / 2, at.Y - Area.Y + mine.Height / 2); var pc = PlacesChanged; if (pc != null) pc(); break;
                case "size": var ch = PillChanged; if (ch != null) ch("size"); Apply(); break;
                case "swipe": if (Math.Abs(dy) > 14 * Dpi) { int dir = (dy > 0) != Model.PillUp ? 1 : -1; PillTo(IsStrip ? dir > 0 ? 2 : 0 : Math.Max(IsEar ? 1 : 0, Math.Min(2, Model.Ph + dir))); } break;
                case "dot": Model.DotX = 0; if (Math.Abs(dx) > EmPx) Fire(dx > 0 ? "next" : "prev", 0); break;
                case "sort": case "tapes": case "psort":
                    int from = Model.SortFrom, to = Model.SortTo; Model.SortFrom = Model.SortTo = -1; Model.SortY = 0;
                    if (from >= 0 && from != to && from < Model.Queue.Count) { var q = Model.Queue[from]; var l = Model.Queue.ToList(); l.RemoveAt(from); l.Insert(to, q); Model.Queue = l; Model.QueueAt++; Fire("qmove", from * 1000 + to); }
                    break;
                case "part":
                    string key = Model.Drag; var d = MiniPaint.DropAt(Model, Size, Dpi, e.Location, key); Model.Drag = ""; if (IsCube) { if (d != null) CubeSwap(key, d.Item2); break; }
                    SetRows(Moved(Rows, key, d != null ? (bool?)d.Item1 : null, d != null ? d.Item2 : 0, MiniPaint.MainMax(Model), Model.Pill.MoreTop), true); break;
                case "wait": if (op == "pill" || h >= 0 && zones[h].Op == op) PillClick(op, e.Location); break;
            }
            Model.Hot = -1; drawn = ""; Pace(); Step();
        }

        void PillClick(string op, Point at)
        {
            int c = op.IndexOf(':'), i; string v = c > 0 ? op.Substring(c + 1) : "";
            if (IsCmp && CmpClick(op, v) || IsMark && MarkClick(op, v) || IsArc && ArcClick(op, v) || IsPulse && PulseClick(op, v, at)) return;
            if (op.StartsWith("k:", StringComparison.Ordinal))
            {
                if (Model.Edit) { SetRows(Moved(Rows, v, null, 0), true); return; }
                if (v == "vol" && !Model.Pill.More.Contains("vol") && Model.Look != "island" && !IsTape) { Fire("volume", Model.Volume > 0 ? -Model.Volume : 50); return; } // no room for a slider there: it mutes
                if (v == "vol") { if (Model.Volume >= 0) Model.VolOpen = !Model.VolOpen; return; }
                if (v == "list") { PillTo(Model.Ph == 2 ? 1 : 2); if (Model.Ph == 2) Model.ScrollY = Scrolled((Model.Queue.FindIndex(q => q.Now) - 1) * MiniPaint.RowEm); return; }
                if (v == "flip") { PillTo(Model.Ph == 2 ? 0 : 2); return; }
                if (v == "back10") { if (IsTape) Model.Spin -= 90; Back10(at); return; }
                Fire(v == "play" ? "toggle" : v == "home" ? "back" : v, 0); return;
            }
            if (op.StartsWith("s:", StringComparison.Ordinal)) { bool more = MiniPaint.HasMore(Model) && Model.Pill.More.Count < Model.Pill.MoreTop; SetRows(Moved(Rows, v, !more, 99, MiniPaint.MainMax(Model), Model.Pill.MoreTop), true); return; }
            if (op.StartsWith("line:", StringComparison.Ordinal) && int.TryParse(v, out i) && i < Model.Lines.Count) { Wound(Model.Lines[i].Key - Model.Offset + 0.05); seekHold = DateTime.UtcNow.AddSeconds(2); Fire("seek", Model.Pos); return; }
            if (op.StartsWith("q:", StringComparison.Ordinal) && int.TryParse(v, out i)) { Fire("qplay", i); return; }
            if (op.StartsWith("nx:", StringComparison.Ordinal) && int.TryParse(op.Substring(3), out i)) { Fire("qplay", i); return; }
            if (op.StartsWith("off:", StringComparison.Ordinal) && int.TryParse(v, out i)) { Model.Offset = Math.Round(Math.Max(-8, Math.Min(8, Model.Offset + i * 0.5)) * 10) / 10; Fire("lyrshift", i * 0.5); return; }
            if (IsSubs && (op == "words" || op == "pill")) { if (op == "words" && !Model.Edit) PillTo(Model.Ph == 0 ? 1 : 0); return; }
            if (Model.Look != "island" && !Model.Edit && (op == "pill" || op == "head" || op == "cover" || op == "lane"))
            {
                if (IsTape) return; // its label only moves it
                if (IsStrip) { if (op != "pill" || Model.Ph == 0) PillTo(Model.Ph == 0 ? 2 : 0); }
                else if (Model.Ph == 0) PillTo(1); else if (op == "cover") PillTo(0); else if (op == "head") PillTo(Model.Ph == 1 ? 2 : 1);
                return;
            }
            switch (op)
            {
                case "tab:words": Model.Tab = "words"; Model.WordsY = -1; break;
                case "tab:queue": Model.Tab = "queue"; Model.ScrollY = Scrolled((Model.Queue.FindIndex(q => q.Now) - 1) * MiniPaint.RowEm); break;
                case "more": PillTo(2); break;
                case "less": if (IsTape) Heard("deckSwitch"); PillTo(IsStrip || IsTape || IsCmp ? 0 : 1); break;
                case "dot": Fire("toggle", 0); break;
                case "e:done": Edit(false); break;
                case "e:menu": Fire("menu", 0); break;
                case "e:undo": if (undo.Count > 0) SetRows(undo.Pop(), false); Model.CanUndo = undo.Count > 0; break;
                case "e:reset": SetRows(Model.Pill.FirstMain + "/" + Model.Pill.FirstMore, true); break;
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
            if (IsCmp && Model.Pick >= 0) { Model.Pick = Math.Max(0, Math.Min(Model.Queue.Count - 1, Model.Pick - Math.Sign(e.Delta))); Step(); return true; }
            if ((IsCmp || IsMark || Model.Ph == 2 && Model.Tab == "queue") && op.StartsWith("q", StringComparison.Ordinal)) { Model.ScrollY = Scrolled(Model.ScrollY - e.Delta / 120f * MiniPaint.RowEm); Step(); return true; }
            if ((ModifierKeys & Keys.Control) != 0)
            {
                int to = Math.Max(60, Math.Min(IsSubs ? PillStyle.SubsBig : 160, Model.Pill.Size + (e.Delta > 0 ? 5 : -5))); if (to == Model.Pill.Size) return true;
                var at = PillAt; Model.Pill.Size = to; if (IsSubs) Place(); else PlacePill(at); var ch = PillChanged; if (ch != null) ch("size"); Bub(to + " %", e.Location, 900); drawn = ""; Step(); return true;
            }
            return false;
        }
    }
}
