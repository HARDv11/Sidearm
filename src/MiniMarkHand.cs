using System;
using System.Drawing;
using System.Linq;

namespace Sidearm
{
    /// <summary>1.0: the bookmark under the hand: along the side winds (or moves it by its cover), away from the side pulls out what's behind the edge.</summary>
    internal sealed partial class MiniPlayer
    {
        bool IsMark { get { return IsPill && Model.Look == "tab"; } }
        float swingV; int markPh;
        bool MarkMoves { get { return IsMark && (Model.SheetK < 1 || grab != "swing" && (Model.Swing != 0 || swingV != 0) || grab.Length == 0 && Model.Out != 0); } }
        /// <summary>The ribbon hangs from the top and the others stand at a side: two places.</summary>
        string PlaceKey { get { return Model.Look == "tab" && Model.Pill.Form == "rib" ? "rib" : Model.Look; } }
        void MarkStart() { Model.Took = Model.Sheet = Model.SheetWas = ""; Model.SheetK = 1; Model.Out = Model.Swing = swingV = 0; if (Model.Look == "tab") Model.Tab = "queue"; }

        void MarkStep(double gone)
        {
            if (Model.Ph == 0 && Model.Sheet.Length > 0) Unroll("");
            if (Model.SheetK < 1) { Model.SheetK = Motion == "off" ? 1 : (float)Math.Min(1, Model.SheetK + gone / 0.34); if (Model.SheetK >= 1) Model.SheetWas = ""; ticks = true; }
            if (grab.Length == 0 && Model.Out != 0) { Model.Out = Motion == "off" || Math.Abs(Model.Out) < 0.05f ? 0 : Model.Out * (float)Math.Max(0, 1 - gone * 14); if (Model.Out == 0) Model.Took = ""; ticks = true; }
            if (grab != "swing" && (Model.Swing != 0 || swingV != 0))
            {
                for (int i = 0; i < 4; i++) { double dt = gone / 4; swingV += (float)((-Model.Swing * 70 - swingV * 5) * dt); Model.Swing += (float)(swingV * dt); }
                if (Motion != "full" || Math.Abs(Model.Swing) < 0.15f && Math.Abs(swingV) < 2) Model.Swing = swingV = 0; ticks = true;
            }
        }

        void Unroll(string k)
        {
            if (k == Model.Sheet) return; Model.SheetWas = Model.Sheet; Model.Sheet = k; Model.SheetK = Motion == "off" ? 1 : 0; Model.Hot = -1;
            if (k == "w") Model.WordsY = -1; if (k == "q") { Model.Tab = "queue"; Fire("queue", 1); ShowNow(); } if (k.Length > 0 && Model.Ph == 0) PillTo(1); Pace();
        }
        void MarkOpen(bool on) { PillTo(on ? 1 : 0); if (on) { Fire("queue", 1); if (Model.Tab == "queue") ShowNow(); } }

        void MarkPlace(Point at)
        {
            float e = EmPx; Model.High = Area.Height; Model.Dpi = Dpi; var win = MiniPaint.MarkWindow(Model, Dpi); var c = PillSize; int x, y, pad = (int)Math.Ceiling(0.5f * e);
            if (Model.Pill.Form == "rib")
            {
                at.X = Math.Max(Area.X, Math.Min(Area.Right - c.Width, at.X)); int hang = (int)Math.Round(19 * e); Model.Right = at.X + (int)(22.6f * e) > Area.Right; // the card stands on the side with room
                x = at.X - hang; y = Area.Y; Model.PillX = (float)(hang / Dpi); Model.PillY = 0;
            }
            else
            {
                Model.Right = at.X + c.Width / 2 > Area.X + Area.Width / 2; x = Model.Right ? Area.Right - win.Width : Area.X; Model.PillX = (float)((Model.Right ? win.Width - c.Width : 0) / Dpi);
                if (Model.Pill.Form == "line") { y = Area.Y; Model.PillY = 0; }
                else { at.Y = Math.Max(Area.Y, Math.Min(Area.Bottom - (win.Height - pad), at.Y)); y = at.Y - pad; Model.PillY = (float)(pad / Dpi); }
            }
            var b = new Rectangle(x, y, win.Width, win.Height); if (b != Bounds) Bounds = b;
        }

        bool MarkEdits { get { return Model.Pill.Form == "spine" || Model.Pill.Form == "rib" || Model.Pill.Form == "line"; } }
        void RunTo(int y) { if (Model.Dur <= 0) return; float d = 3.6f * EmPx; Wound(Math.Max(0, Math.Min(1, (y - d / 2) / (Height - d))) * Model.Dur); }
        void TimeNote(Point p) { Bub(MiniPaint.Time(Model.Pos) + " / " + MiniPaint.Time(Model.Dur), p, 400); }

        bool MarkDown(Point p) { markPh = Model.Ph; if (grabOp != "run" || Model.Dur <= 0) return false; grab = "run"; RunTo(p.Y); TimeNote(p); Step(); return true; }

        /// <summary>The first pull decides; false leaves it to the common rules (the queue's rows).</summary>
        bool MarkPull(int dx, int dy)
        {
            if (Model.Edit) { if (grabOp != "cover") { grab = "none"; return true; } }
            else if (grabOp.StartsWith("q", StringComparison.Ordinal)) return false;
            bool down1 = Math.Abs(dy) > Math.Abs(dx), dur = Model.Dur > 0; string op = grabOp.StartsWith("k:", StringComparison.Ordinal) && Model.Pill.Form == "spine" && Model.Ph == 0 ? "spine" : grabOp;
            if (op == "cover") { grab = "stand"; moving = true; }
            else if (op == "spine") grab = !down1 ? "out" : dur ? "up" : "none";
            else if (op == "card") grab = !down1 && Model.Pill.Form == "spine" ? "out" : "none";
            else if (op == "tapeon") { grab = down1 ? "stand" : dur ? "along" : "none"; moving = down1; }
            else if (op.StartsWith("tape:", StringComparison.Ordinal)) { int i = int.Parse(op.Substring(5)); if (down1) { grab = "tapes"; Model.SortFrom = Model.SortTo = i; } else { grab = "out"; Model.Took = "t" + i; } }
            else if (op == "rib") grab = !down1 ? "swing" : dur ? "len" : "none";
            else if (op.StartsWith("note:", StringComparison.Ordinal)) { if (down1) { grab = "stand"; moving = true; } else { grab = "out"; Model.Took = op.Substring(5); } }
            else if (op == "knob") { grab = !down1 ? "out" : dur ? "knobrun" : "none"; }
            else grab = "none";
            return true;
        }

        bool MarkMove(int dx, int dy, Point p)
        {
            float em = EmPx; string form = Model.Pill.Form;
            switch (grab)
            {
                case "stand":
                    Area = System.Windows.Forms.Screen.FromPoint(MousePosition).Bounds; Model.Wide = Area.Width;
                    if (form == "rib") PlacePill(new Point(grabAt.X + dx, Area.Y)); else PlacePill(new Point(MousePosition.X > Area.X + Area.Width / 2 ? Area.Right - PillSize.Width : Area.X, grabAt.Y + dy)); Step(); return true;
                case "out":
                    float o = (Model.Right ? -dx : dx) / em; Model.Out = form == "spine" ? markPh > 0 ? Math.Min(0, o) : Math.Max(-1.2f, Math.Min(18, o)) : form == "shelf" ? Math.Max(-2, Math.Min(5, o)) : form == "line" ? Math.Max(0, Math.Min(6, o)) : Math.Max(0, o); Step(); return true;
                case "up": Wound(grabPos - dy / (23 * em) * Model.Dur); TimeNote(p); Step(); return true;
                case "along": Wound(grabPos + dx / (17 * em) * Model.Dur); TimeNote(p); Step(); return true;
                case "len": Wound(grabPos + dy / (MiniPaint.RibGrow(Model) * em) * Model.Dur); TimeNote(p); Step(); return true;
                case "swing": Model.Swing = (float)Math.Max(-32, Math.Min(32, -Math.Atan2(dx, 10 * em) * 180 / Math.PI)); swingV = 0; Step(); return true;
                case "run": RunTo(p.Y); TimeNote(p); Step(); return true;
                case "knobrun": Wound(grabPos + dy / (Height - 3.6f * em) * Model.Dur); TimeNote(p); Step(); return true;
                case "tapes": int first = MiniPaint.FirstTape(Model); Model.SortY = dy; Model.SortTo = Math.Max(first, Math.Min(Math.Min(Model.Queue.Count, first + MiniPaint.TapesMost) - 1, Model.SortFrom + (int)Math.Round(dy / (2.88f * em)))); Step(); return true;
            }
            return false;
        }

        void MarkRelease(string was, int dx, int dy)
        {
            string form = Model.Pill.Form;
            switch (was)
            {
                case "stand": moving = false; Stood(); break;
                case "out":
                    float o = Model.Out;
                    if (form == "shelf") { int i; if (o > 2.6f && int.TryParse(Model.Took.TrimStart('t'), out i)) Fire("qplay", i); }
                    else if (form == "note") { string k = Model.Took; if (k == "w" || k == "q") { if (o > 3) { Unroll(k); Model.SheetK = Math.Min(0.6f, o / 14); Model.Out = 0; } else if (o <= 0 && Model.Sheet == k) PillTo(0); } else if (o > 2) MarkKey(k); }
                    else if (form == "line" && (MousePosition.X > Area.X + Area.Width / 2) != Model.Right) { PlacePill(new Point(Model.Right ? Area.X : Area.Right, Area.Y)); Model.Out = 0; Stood(); }
                    else if (Model.Ph == 0 && o > 2) { MarkOpen(true); if (form == "spine") { Model.PillK = Math.Min(0.95f, 1 - (float)Math.Pow(1 - o / 18, 1 / 3.0)); Model.Out = 0; } } // goes on from where the hand let go
                    else if (Model.Ph > 0 && o < -2) { MarkOpen(false); Model.PillK = Math.Min(0.95f, 1 - (float)Math.Pow(1 + Math.Max(-17.9f, o) / 18, 1 / 3.0)); Model.Out = 0; }
                    break;
                case "swing": if (Math.Abs(Model.Swing) > 9) Fire(dx > 0 ? "next" : "prev", 0); break;
                case "up": case "along": case "len": case "run": case "knobrun": seekHold = DateTime.UtcNow.AddSeconds(2); Fire("seek", Model.Pos); break;
                case "tapes": break; // the common "sort" does the rest
            }
        }
        /// <summary>It stays where it was put.</summary>
        void Stood() { var at = PillAt; Places = Remember(Places, PlaceKey, Model.Pill.Form == "rib" ? at.X - Area.X : Model.Right ? Area.Width : 0, Model.Pill.Form == "line" ? 0 : at.Y - Area.Y); var pc = PlacesChanged; if (pc != null) pc(); }
        void MarkKey(string k) { if (k == "back10") { var r = MiniPaint.MarkRect(Model, Size, Dpi); Back10(new Point((int)(r.X + r.Width / 2), (int)(r.Y + 5 * EmPx))); } else Fire(k == "play" ? "toggle" : k, 0); }

        bool MarkClick(string op, string v)
        {
            int i; if (Model.Edit) return false;
            if (op.StartsWith("tape:", StringComparison.Ordinal) && int.TryParse(v, out i)) { Fire("qplay", i); return true; }
            if (op.StartsWith("note:", StringComparison.Ordinal)) { if (v == "w" || v == "q") { if (Model.Sheet == v) PillTo(0); else Unroll(v); } else MarkKey(v); return true; }
            switch (op)
            {
                case "spine": case "rib": case "tapeon": MarkOpen(Model.Ph == 0); return true;
                case "cover": if (Model.Pill.Form == "note") { if (Model.Sheet.Length > 0) PillTo(0); else MarkOpen(Model.Ph == 0); } else if (Model.Pill.Form == "spine") MarkOpen(Model.Ph == 0); return true;
                case "knob": Fire("toggle", 0); return true;
                case "card": case "pill": return true;
                case "tab:queue": Fire("queue", 1); return false;
            }
            return false;
        }
    }
}
