using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;

namespace Sidearm
{
    /// <summary>
    /// 1.0: the arc under the hand. Its cover moves it, and where it's put decides what it is; along the arc winds; the covers outside turn like
    /// an old telephone's dial. Around the crosshair it lets every click through: a key held opens the wheel, and the mouse is heard past the game.
    /// </summary>
    internal sealed partial class MiniPlayer
    {
        public Action<string> ArcSet;               // "form" or "cap" was changed on the player itself
        double arcU = 1, arcV = 1;                  // where it was put, as parts of the screen
        ArcGeo arcTo = new ArcGeo();
        double arcLast, arcPart, arcSum; float arcTurn, arcFrom; bool arcTap; // the hand's last angle, how far along it is, how far it has turned
        DateTime arcPicked = DateTime.MinValue, arcVol = DateTime.MinValue, arcSeenAt = DateTime.MinValue;
        int arcKey; bool arcSee; double arcX, arcY; Point arcWas; bool rawOn; // the wheel: the key that holds it, and where the hand has gone since

        bool IsHud { get { return Model.Look == "hud" && !Model.Ghost; } }
        bool IsArc { get { return IsHud && IsPill; } }
        bool IsAim { get { return IsHud && !Model.Aside && Model.Pill.Form == "aim"; } }
        float ArcOTo { get { return IsAim ? arcKey != 0 || arcSee ? 1 : 0 : Model.Aside ? 0 : Model.Pill.Idle != "fold" || Model.Over || grab.Length > 0 || MenuOpen || DateTime.UtcNow < arcSeenAt.AddMilliseconds(500) ? 1 : 0; } }
        bool ArcMoves { get { return IsHud && (!Model.ArcStill || Model.ArcO != ArcOTo || Model.Pill.Form == "queue" && Model.ArcQ != arcTurn || arcKey != 0 || grab.Length > 0); } }

        void ArcStart()
        {
            ArcKeyUp(false); arcSee = false; Model.ArcHot = -1; Model.ArcWind = false; Model.Took = ""; if (!IsHud) return;
            if (Model.Aside) { var p = Model.Pill; p.Form = "aim"; p.Cap = "name"; }
            Model.ArcO = ArcOTo; Model.ArcQ = arcTurn = MiniPaint.ArcNowAt(Model); if (!Model.Aside) Model.Fade = 1;
            Model.Arc = new ArcGeo { K = "" }; if (Model.Pill.Form == "queue") Fire("queue", 1);
        }

        /// <summary>"hud:x,y" in the list of places, in thousandths of the screen.</summary>
        internal static void ArcPut(string places, out double u, out double v)
        {
            u = v = 1; int x, y;
            foreach (var part in (places ?? "").Split(';')) { int k = part.IndexOf(','); if (part.StartsWith("hud:", StringComparison.Ordinal) && k > 4 && int.TryParse(part.Substring(4, k - 4), out x) && int.TryParse(part.Substring(k + 1), out y)) { u = Math.Max(0, Math.Min(1, x / 1000.0)); v = Math.Max(0, Math.Min(1, y / 1000.0)); } }
        }

        void ArcPlace()
        {
            if (!moving) ArcPut(Places, out arcU, out arcV);
            arcTo = MiniPaint.ArcAt(Model, Area, arcU, arcV, Dpi);
            if (Model.Arc.K.Length == 0 || (Model.Arc.K == "aim") != (arcTo.K == "aim") || Motion == "off" || !Visible) Model.Arc = arcTo.Copy();
            Model.ArcStill = Same(Model.Arc, arcTo); ArcWindow();
        }
        static bool Same(ArcGeo a, ArcGeo b) { return a.K == b.K && a.X == b.X && a.Y == b.Y && a.Rc == b.Rc && a.Rb == b.Rb && a.Rw == b.Rw && a.Ro == b.Ro && a.Rp == b.Rp && a.Pic == b.Pic; }
        void ArcWindow()
        {
            var a = Model.Arc; a.X = Math.Max(Area.X, Math.Min(Area.Right, a.X)); a.Y = Math.Max(Area.Y, Math.Min(Area.Bottom, a.Y)); // on this screen, not on the one beside it
            var b = MiniPaint.ArcBounds(Model, arcTo, Area, Dpi); Model.PillX = (float)((a.X - b.X) / Dpi); Model.PillY = (float)((a.Y - b.Y) / Dpi); if (b != Bounds) Bounds = b;
        }

        void ArcStep(double gone, DateTime now)
        {
            Model.Run = Motion == "full"; float k = Motion == "off" ? 1 : (float)(1 - Math.Exp(-gone * (grab == "amove" ? 24 : 14)));
            if (!Model.ArcStill)
            {
                var a = Model.Arc; var t = arcTo; if (a.K != t.K) { a.K = t.K; a.A = t.A; a.B = t.B; } // the angles jump, the rest flows over
                Func<float, float, float> on = (x, to) => Math.Abs(x - to) < 0.012f ? to : x + (to - x) * k; Func<double, double, double> far = (x, to) => Math.Abs(x - to) < 0.6 ? to : x + (to - x) * k;
                a.X = far(a.X, t.X); a.Y = far(a.Y, t.Y); a.Rc = on(a.Rc, t.Rc); a.Rb = on(a.Rb, t.Rb); a.Rw = on(a.Rw, t.Rw); a.Ro = on(a.Ro, t.Ro); a.Rp = on(a.Rp, t.Rp);
                a.Pic = RectangleF.FromLTRB(on(a.Pic.Left, t.Pic.Left), on(a.Pic.Top, t.Pic.Top), on(a.Pic.Right, t.Pic.Right), on(a.Pic.Bottom, t.Pic.Bottom)); if (k >= 1) Model.Arc = a = t.Copy();
                if (Math.Abs(a.Pic.X - t.Pic.X) + Math.Abs(a.Pic.Y - t.Pic.Y) + Math.Abs(a.Pic.Right - t.Pic.Right) + Math.Abs(a.Pic.Bottom - t.Pic.Bottom) < 0.05f) a.Pic = t.Pic;
                Model.ArcStill = Same(a, t); ArcWindow(); ticks = true;
            }
            float o = ArcOTo; if (Model.ArcO != o) { Model.ArcO = Math.Abs(Model.ArcO - o) < 0.006f ? o : Model.ArcO + (o - Model.ArcO) * k; ticks = true; }
            if (Model.Over || grab.Length > 0) arcSeenAt = now;
            if (Model.Pill.Form == "queue" && grab != "aturn")
            {
                if (now > arcPicked) arcTurn = MiniPaint.ArcNowAt(Model);
                if (Model.ArcQ != arcTurn) { Model.ArcQ = Math.Abs(Model.ArcQ - arcTurn) < 0.004f ? arcTurn : Model.ArcQ + (arcTurn - Model.ArcQ) * (float)Math.Min(1, k * 0.8); ticks = true; }
            }
            if (Model.VolOpen && now > arcVol && grab.Length == 0) { Model.VolOpen = false; ticks = true; }
            if (arcKey != 0) { if (!rawOn) { var p = MousePosition; ArcMouse(p.X - arcWas.X, p.Y - arcWas.Y); arcWas = p; } if (!Native.KeyDown(arcKey)) ArcKeyUp(true); }
            if (ArcMoves ? timer.Interval > 30 && cost < 10 : ticks) { ticks = false; Pace(); }
        }

        /// <summary>Everything the arc's picture depends on.</summary>
        string ArcWords()
        {
            var m = Model; var a = m.Arc; bool words = m.Pill.Form == "words" || m.Pill.Form == "aim" && m.Pill.Cap == "words";
            return "h" + a.K + a.X.ToString("0.0") + "," + a.Y.ToString("0.0") + "," + a.Rc.ToString("0.00") + a.Rp.ToString("0.00") + "," + a.Pic.X.ToString("0.0") + a.Pic.Right.ToString("0.0") + "," + m.ArcO.ToString("0.000") + "," + m.ArcQ.ToString("0.000") + "q" + m.QueueAt + m.Pill.Key + m.Volume + m.VolOpen + m.Sleep + "b" + m.BackAt + m.Bub + (int)m.BubAt.X + "," + (int)m.BubAt.Y + m.Drag + (int)m.DragAt.X + "," + (int)m.DragAt.Y + m.Took
                + m.ArcHot + m.ArcWind + (int)(m.ArcDot.X * 8) + "," + (int)(m.ArcDot.Y * 8) + "f" + m.Fade.ToString("0.00") + (int)(m.Frac * 900) + (words ? "w" + (int)(MiniPaint.SungOf(m, m.LineAt) * 40) + "," + m.Lines.Count + (m.LineAt >= 0 && m.Pos + m.Offset - m.Lines[m.LineAt].Key < 0.25 ? (int)(m.Pos * 25) : 0) : "");
        }

        // ───────────── the mouse ─────────────

        float ArcFar(Point p, out double angle) { var c = MiniPaint.ArcMid(Model, Dpi); double x = (p.X - c.X) / EmPx, y = (p.Y - c.Y) / EmPx; angle = Math.Atan2(y, x) * 180 / Math.PI; return (float)Math.Sqrt(x * x + y * y); }
        void ArcTo01(double f, Point p)
        {
            f = Math.Max(0, Math.Min(1, f));
            if (Model.VolOpen) { arcVol = DateTime.UtcNow.AddSeconds(3); Louder(f * 100, p); } else { Wound(f * Model.Dur); TimeNote(p); Step(); }
        }
        /// <summary>Along the arc: at an edge the place under the hand counts, on a ring how far it has turned.</summary>
        void ArcAlong(Point p, bool there)
        {
            double a; ArcFar(p, out a); var g = Model.Arc;
            if (g.Ring && !there) { double d = Shortest(a - arcLast); arcLast = a; arcPart = Math.Max(0, Math.Min(1, arcPart + d / 360)); ArcTo01(arcPart, p); return; }
            if (g.Ring) { ArcTo01(((a + 90) % 360 + 360) % 360 / 360, p); return; }
            float from, to; MiniPaint.ArcEnds(g, out from, out to); ArcTo01(0.5 + Shortest(a - (from + to) / 2) / (to - from), p);
        }

        bool ArcDown(Point p)
        {
            arcTap = true; double a; ArcFar(p, out a); arcLast = a; arcSum = 0; arcFrom = Model.ArcQ;
            if (grabOp != "arcs" || !(Model.VolOpen && Model.Volume >= 0) && Model.Dur <= 0) return false;
            grab = "awind"; arcPart = MiniPaint.ArcFrac(Model); if (!Model.Arc.Ring) ArcAlong(p, true); return true;
        }
        bool ArcPull(Point p)
        {
            arcTap = false;
            if (grabOp.StartsWith("qc:", StringComparison.Ordinal) || grabOp == "arcq") grab = Model.Queue.Count > 1 ? "aturn" : "none";
            else if (grabOp == "cover" || grabOp == "pill") { grab = "amove"; moving = true; }
            else grab = "none";
            return true;
        }
        bool ArcMove(Point p)
        {
            double a;
            switch (grab)
            {
                case "awind": if (Math.Abs(MousePosition.X - press.X) + Math.Abs(MousePosition.Y - press.Y) > 4) arcTap = false; if (!arcTap) ArcAlong(p, false); return true;
                case "aturn":
                    ArcFar(p, out a); arcSum += Shortest(a - arcLast); arcLast = a; double step = MiniPaint.ArcStep / Model.Arc.Ro * 180 / Math.PI;
                    Model.ArcQ = arcTurn = (float)Math.Max(-0.4, Math.Min(Model.Queue.Count - 0.6, arcFrom - arcSum * Model.Arc.Dir / step)); Step(); return true;
                case "amove":
                    Area = Screen.FromPoint(MousePosition).Bounds; Model.Wide = Area.Width; arcU = Math.Max(0, Math.Min(1, (MousePosition.X - Area.X) / (double)Area.Width)); arcV = Math.Max(0, Math.Min(1, (MousePosition.Y - Area.Y) / (double)Area.Height)); ArcPlace(); Step(); return true;
                case "akey": HeldKey(p); return true;
            }
            return false;
        }
        /// <summary>A button held still is taken into the hand; let go over another one, they change places.</summary>
        void ArcHeld() { if (!grabOp.StartsWith("k:", StringComparison.Ordinal)) return; grab = "akey"; Model.Drag = grabOp.Substring(2); Model.DragOut = false; Model.DragAt = PointToClient(MousePosition); Pace(); Step(); }

        void HeldKey(Point p)
        {
            string to = ""; float near = 1.8f * EmPx; var at = MiniPaint.KeySpots(Model, Dpi); Model.DragAt = p;
            for (int i = 0; i < at.Length; i++) { float d = (float)Math.Sqrt((at[i].X - p.X) * (at[i].X - p.X) + (at[i].Y - p.Y) * (at[i].Y - p.Y)); if (d < near && Model.Pill.Main[i] != Model.Drag) { near = d; to = Model.Pill.Main[i]; } }
            Model.Took = to; Step();
        }
        void SwapKeys()
        {
            string a = Model.Drag, b = Model.Took; Model.Drag = Model.Took = ""; if (b.Length == 0) return;
            SetRows(string.Join(",", Model.Pill.Main.Select(k => k == a ? b : k == b ? a : k)) + "/", false);
        }

        void ArcRelease(string was, Point p)
        {
            switch (was)
            {
                case "awind": if (arcTap && Model.Arc.Ring) ArcAlong(p, true); if (!Model.VolOpen) { seekHold = DateTime.UtcNow.AddSeconds(2); Fire("seek", Model.Pos); } break;
                case "aturn": int i = Math.Max(0, Math.Min(Model.Queue.Count - 1, (int)Math.Round(arcTurn))); arcTurn = i; if (!Model.Queue[i].Now) { arcPicked = DateTime.UtcNow.AddSeconds(3); Fire("qplay", i); } break;
                case "amove": moving = false; Places = Remember(Places, "hud", (int)Math.Round(arcU * 1000), (int)Math.Round(arcV * 1000)); var pc = PlacesChanged; if (pc != null) pc(); break;
                case "akey": SwapKeys(); break;
            }
        }
        bool ArcClick(string op, string v)
        {
            int i;
            switch (op)
            {
                case "cover": Fire("toggle", 0); return true;
                case "pill": case "arcs": case "arcq": return true;
                case "k:vol": if (Model.Volume >= 0) { Model.VolOpen = !Model.VolOpen; arcVol = DateTime.UtcNow.AddSeconds(5); Pace(); } return true;
                case "k:list": ArcNext(); return true;
            }
            if (op.StartsWith("qc:", StringComparison.Ordinal) && int.TryParse(v, out i)) { if (i < Model.Queue.Count && !Model.Queue[i].Now) { arcTurn = i; arcPicked = DateTime.UtcNow.AddSeconds(3); Fire("qplay", i); } return true; }
            return false;
        }
        /// <summary>The next thing on the outer arc: the name, the words, the queue, the minutes.</summary>
        void ArcNext()
        {
            var p = Model.Pill; var all = PillStyle.ArcForms; bool aim = p.Form == "aim";
            if (aim) p.Cap = p.Cap == "words" ? "name" : "words"; else p.Form = all[(Array.IndexOf(all, p.Form) + 1) % 4];
            var h = ArcSet; if (h != null) h(aim ? "cap" : "form"); if (p.Form == "queue") { Model.ArcQ = arcTurn = MiniPaint.ArcNowAt(Model); Fire("queue", 1); } Apply();
        }

        // ───────────── the wheel around the crosshair ─────────────

        /// <summary>The key went down: the wheel is there until it's let go. The game keeps the mouse, so its movement is read past the game.</summary>
        public void ArcKeyDown(int vk)
        {
            if (!IsAim || !Visible || arcKey != 0) return;
            arcKey = vk; arcX = arcY = arcSum = 0; arcWas = MousePosition; Model.ArcHot = -1; Model.ArcWind = false; Model.ArcDot = PointF.Empty; rawOn = Native.HearMouse(Handle, true); Pace(); Step();
        }
        void ArcKeyUp(bool act)
        {
            if (arcKey == 0) return; arcKey = 0; if (rawOn) Native.HearMouse(Handle, false); rawOn = false; int hot = Model.ArcHot; bool wound = Model.ArcWind; Model.ArcHot = -1; Model.ArcWind = false; Model.ArcDot = PointF.Empty;
            if (!act) return;
            if (wound) { seekHold = DateTime.UtcNow.AddSeconds(2); Fire("seek", Model.Pos); }
            else if (hot >= 0 && hot < Model.Pill.Main.Count)
            {
                string k = Model.Pill.Main[hot];
                if (k == "list") ArcNext(); else if (k == "vol") Fire("volume", Model.Volume > 0 ? -Model.Volume : 50); else if (k == "back10") { if (Model.Dur > 0) { Wound(Model.Pos - 10); seekHold = DateTime.UtcNow.AddSeconds(2); Fire("skip", -10); } } else Fire(k == "play" ? "toggle" : k == "home" ? "back" : k, 0);
            }
            Pace(); Step();
        }
        /// <summary>The hand moved by this much: toward a button picks it, and around the outer ring winds.</summary>
        void ArcMouse(int dx, int dy)
        {
            if (arcKey == 0 || dx == 0 && dy == 0) return;
            float e = EmPx; arcX += dx / e; arcY += dy / e; double r = Math.Sqrt(arcX * arcX + arcY * arcY); if (r > 9) { arcX *= 9 / r; arcY *= 9 / r; r = 9; }
            double a = Math.Atan2(arcY, arcX) * 180 / Math.PI; Model.ArcDot = new PointF((float)arcX, (float)arcY);
            if (Model.ArcWind && r > 6.8 && Model.Dur > 0) { double d = Shortest(a - arcLast); arcLast = a; arcPart = Math.Max(0, Math.Min(1, arcPart + d / 360)); Wound(arcPart * Model.Dur); Step(); return; }
            if (Model.ArcWind) { Model.ArcWind = false; seekHold = DateTime.UtcNow.AddSeconds(2); Fire("seek", Model.Pos); arcSum = 0; }
            if (r > 8.2 && Model.Dur > 0) { arcSum += Shortest(a - arcLast); if (Math.Abs(arcSum) > 16) { Model.ArcWind = true; Model.ArcHot = -1; Now(); arcPart = Model.Frac; arcLast = a; Step(); return; } } else arcSum = 0; // a flick to the rim is still a pick; going around it winds
            arcLast = a; int best = -1, n = Model.Pill.Main.Count; double most = 999;
            if (r > 2.6) for (int i = 0; i < n; i++) { double d = Math.Abs(Shortest(a - MiniPaint.KeyAngle(Model, Model.Arc, i))); if (d < most) { most = d; best = i; } }
            Model.ArcHot = best; Step();
        }
        protected override void WndProc(ref Message m)
        {
            if (m.Msg == 0xFF && arcKey != 0) { int x, y; if (Native.MouseMoved(m.LParam, out x, out y)) ArcMouse(x, y); } // WM_INPUT
            base.WndProc(ref m);
        }
    }
}
