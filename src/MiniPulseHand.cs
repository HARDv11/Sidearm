using System;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;

namespace Sidearm
{
    /// <summary>
    /// 1.0: the pulse under the hand. Sideways winds, up or down moves it, and the pointer on it brings the card with the buttons and the next
    /// songs. The glow lets the game have every click until the pointer comes to its edge.
    /// </summary>
    internal sealed partial class MiniPlayer
    {
        double pulseU = 0.5, pulseV = 1, pulseAt = 0.5, pulseFromU, pulseFromV, pulseX, vuSpeed, hums; Point pulseMouse; DateTime sayUntil = DateTime.MinValue, nearAt = DateTime.MinValue; float hushed;
        bool IsBeat { get { return Model.Look == "pulse" && !Model.Ghost; } }
        bool IsPulse { get { return IsBeat && !Model.Aside; } }
        float PulseOTo { get { return IsPulse && (Model.Over || grab.Length > 0 || MenuOpen || DateTime.UtcNow < arcSeenAt.AddMilliseconds(650)) ? 1 : 0; } }
        /// <summary>Something on it still moves, although the song doesn't.</summary>
        bool PulseMoves { get { return IsBeat && (Model.PulseO != PulseOTo || grab.Length > 0 || Model.Slots.Any(x => x != 0)); } }

        void PulseStart()
        {
            if (!IsBeat) return; if (Model.Aside) Model.Pill.Form = "glow"; Model.PulseO = PulseOTo; Model.Say = 0; Model.Near = false; Model.Slots = new float[0]; Model.Took = ""; pulseAt = 0.5; if (!Model.Aside) Fire("queue", 1);
        }
        void PulsePlace()
        {
            if (!moving && grab != "plen")
            {
                pulseU = 0.5; pulseV = 1; int x, y; foreach (var part in (Places ?? "").Split(';')) { int k = part.IndexOf(','); if (part.StartsWith("pulse:", StringComparison.Ordinal) && k > 6 && int.TryParse(part.Substring(6, k - 6), out x) && int.TryParse(part.Substring(k + 1), out y)) { pulseU = Math.Max(0, Math.Min(1, x / 1000.0)); pulseV = Math.Max(0, Math.Min(1, y / 1000.0)); } }
                if (Model.Pill.Form != "level" && pulseV > 0.98) pulseV = 0.84; // only the levels stand on the very edge
            }
            var b = MiniPaint.PulseLay(Model, Area, pulseU, pulseV, pulseAt, Dpi); if (b != Bounds) Bounds = b;
        }

        void PulseStep(double gone, DateTime now)
        {
            var m = Model; Now(); bool full = Motion == "full"; float k = Motion == "off" ? 1 : (float)(1 - Math.Exp(-gone * 13)); m.Run = full; if (full) m.T = (m.T + gone * (m.Alive > 0.02f ? 1 : 0)) % 100000;
            m.Alive = Toward(m.Alive, m.Playing && !m.Waiting && full ? 1 : 0, gone / 0.4);
            // a knock: louder than the last moments were
            float v = (float)m.Level; hushed += (v - hushed) * (float)Math.Min(1, gone * 6); if (m.Playing && v > hushed * 1.12f + 0.015f && m.Beat < 0.5f) m.Beat = 1; else m.Beat *= (float)Math.Exp(-gone * 5.5);
            if (!full) m.Beat = 0; hums += (v - hums) * Math.Min(1, gone * 0.8); m.Hum = (float)hums;
            Listen();
            bool say = now < sayUntil; m.Say = Motion == "off" ? say ? 1 : 0 : Toward(m.Say, say && m.Pill.Peek ? 1 : 0, gone / 0.5);
            if (m.Pill.Form == "glow")
            {
                string w = m.Pill.When; float to = !m.Playing ? 0 : w == "new" ? say ? 1 : 0 : w == "loud" ? (float)Math.Max(0, Math.Min(1, (m.Hum / Math.Max(0.08f, m.Loudest) - 0.55) * 6)) : 1; m.GlowA += (to - m.GlowA) * (float)Math.Min(1, gone * 4); if (Math.Abs(to - m.GlowA) < 0.004f) m.GlowA = to;
                if (IsPulse) PulseNear(now);
            }
            if (m.Pill.Form == "vu") { float L = Math.Max(0, Math.Min(1, (float)(m.Alive * (0.12 + m.Level * 1.05) * (0.75 + m.Pill.Power / 240.0)))); for (int i = 0; i < 3; i++) { double d = gone / 3; vuSpeed += ((L - m.Vu) * 190 - vuSpeed * 17) * d; m.Vu += (float)(vuSpeed * d); } if (!full) { m.Vu = L; vuSpeed = 0; } }
            if (m.Over || grab.Length > 0) arcSeenAt = now;
            float o = PulseOTo; if (m.PulseO != o) { m.PulseO = Math.Abs(m.PulseO - o) < 0.01f ? o : m.PulseO + (o - m.PulseO) * k; ticks = true; }
            // the covers make room for the one in the hand
            int n = MiniPaint.NextCount(m), first = MiniPaint.ArcNowAt(m) + 1; if (m.Slots.Length != n) m.Slots = new float[n];
            for (int i = 0; i < n; i++) { int q = first + i; float to = m.SortFrom < 0 || q == m.SortFrom ? 0 : q > m.SortFrom && q <= m.SortTo ? -1 : q < m.SortFrom && q >= m.SortTo ? 1 : 0; m.Slots[i] = Math.Abs(m.Slots[i] - to) < 0.02f ? to : m.Slots[i] + (to - m.Slots[i]) * k; }
            if (m.VolOpen && now > arcVol && grab.Length == 0) { m.VolOpen = false; ticks = true; }
            if (PulseMoves ? timer.Interval > 30 && cost < 10 : ticks) { ticks = false; Pace(); }
        }
        /// <summary>The glow takes the mouse only while the pointer is at its edge (or on its card): a game's pointer in the middle never meets it.</summary>
        void PulseNear(DateTime now)
        {
            var p = MousePosition; var at = new PointF(p.X - Left, p.Y - Top); bool on = Model.PulseB.Contains(at) || Model.PulseO > 0.3f && RectangleF.Inflate(Model.PulseC, 0.7f * EmPx, 0.7f * EmPx).Contains(at) || grab.Length > 0;
            if (on) nearAt = now; bool near = on || Model.Near && now < nearAt.AddMilliseconds(700); if (near == Model.Near) return;
            Model.Near = near; if (near) { pulseAt = MiniPaint.PulseTall(Model) ? (p.Y - Area.Y) / (double)Area.Height : (p.X - Area.X) / (double)Area.Width; PulsePlace(); } else Model.Over = false; Apply();
        }

        string PulseWords()
        {
            var m = Model; bool still = !m.Playing && m.Alive <= 0 && m.Beat < 0.02f;
            return "u" + m.PulseB + m.PulseC + m.PulseO.ToString("0.00") + m.Say.ToString("0.00") + m.Pill.Key + m.Volume + m.VolOpen + m.Sleep + "b" + m.BackAt + "q" + m.QueueAt + m.Bub + (int)m.BubAt.X + "," + (int)m.BubAt.Y + m.Drag + (int)m.DragAt.X + "," + (int)m.DragAt.Y + m.Took + m.SortFrom + "," + m.SortTo + "," + (int)m.SortY + string.Join(",", m.Slots.Select(x => x.ToString("0.00"))) + "g" + m.GlowA.ToString("0.00") + m.Near + (int)(m.Frac * 900) + "v" + m.Vu.ToString("0.000") + (still ? "" : "t" + m.T.ToString("0.00") + m.Alive.ToString("0.00") + m.Beat.ToString("0.00"));
        }

        // ───────────── the mouse ─────────────

        void PulseTo(double f, Point p)
        {
            f = Math.Max(0, Math.Min(1, f)); if (Model.VolOpen) { arcVol = DateTime.UtcNow.AddSeconds(3); Louder(f * 100, p); } else if (Model.Dur > 0) { Wound(f * Model.Dur); TimeNote(p); Step(); }
        }
        void PulseWind(Point p)
        {
            var b = Model.PulseB; float e = EmPx;
            switch (Model.Pill.Form)
            {
                case "orb": double a = Math.Atan2(p.Y - b.Y - b.Height / 2, p.X - b.X - b.Width / 2) * 180 / Math.PI, d = Shortest(a - arcLast); arcLast = a; arcPart = Math.Max(0, Math.Min(1, arcPart + d / 360)); PulseTo(arcPart, p); break;
                case "vu": float u; var c = MiniPaint.VuPivot(MiniPaint.VuFace(Model, 1, e), out u); PulseTo((Math.Atan2(p.X - c.X, Math.Max(4, c.Y - p.Y)) * 180 / Math.PI + 48) / 96, p); break;
                case "glow": PulseTo(MiniPaint.PulseTall(Model) ? 1 - (p.Y - b.Y - 2 * e) / (b.Height - 4 * e) : (p.X - b.X - 2 * e) / (b.Width - 4 * e), p); break;
                case "line": PulseTo((p.X - pulseX - b.X - 1.7 * e) / (b.Width - 3.4 * e), p); break;
                default: PulseTo((p.X - b.X) / b.Width, p); break;
            }
        }
        bool PulseDown(Point p)
        {
            arcTap = true; pulseFromU = pulseU; pulseFromV = pulseV; pulseMouse = p; pulseX = 0; var b = Model.PulseB; arcLast = Math.Atan2(p.Y - b.Y - b.Height / 2, p.X - b.X - b.Width / 2) * 180 / Math.PI; arcPart = MiniPaint.ArcFrac(Model);
            if (Model.Pill.Form == "line") { double at = b.X + 1.7 * EmPx + (b.Width - 3.4 * EmPx) * MiniPaint.ArcFrac(Model); if (Math.Abs(p.X - at) < 1.6 * EmPx) pulseX = p.X - at; } // taken by its cover
            if (grabOp == "pmin" && Model.Dur > 0) { grab = "awind"; PulseWind(p); return true; }
            if (grabOp == "plen") { grab = "plen"; return true; }
            return false;
        }
        bool PulsePull(int dx, int dy)
        {
            arcTap = false; bool can = Model.Dur > 0 || Model.VolOpen, tall = MiniPaint.PulseTall(Model); int i;
            if (grabOp.StartsWith("pn:", StringComparison.Ordinal) && int.TryParse(grabOp.Substring(3), out i)) { grab = "psort"; Model.SortFrom = Model.SortTo = i; }
            else if (grabOp == "pring") grab = can ? "awind" : "none";
            else if (grabOp == "plane") { bool along = tall ? Math.Abs(dy) >= Math.Abs(dx) : Math.Abs(dx) >= Math.Abs(dy); grab = along ? can ? "awind" : "none" : Model.Pill.Form == "glow" ? "none" : "amove"; }
            else grab = (grabOp == "pcover" || grabOp == "pbody" || grabOp == "pcard") && Model.Pill.Form != "glow" ? "amove" : "none";
            if (grab == "amove") moving = true; return true;
        }
        bool PulseMove(int dx, int dy, Point p)
        {
            switch (grab)
            {
                case "awind": PulseWind(p); return true;
                case "amove":
                    var was = Area; Area = Screen.FromPoint(MousePosition).Bounds; Model.Wide = Area.Width; double u = was.X + pulseFromU * was.Width + dx, v = was.Y + pulseFromV * was.Height + dy; if (was != Area) { pulseFromU = (u - dx - Area.X) / Area.Width; pulseFromV = (v - dy - Area.Y) / Area.Height; }
                    pulseU = Math.Max(0, Math.Min(1, (u - Area.X) / Area.Width)); pulseV = Math.Max(0, Math.Min(1, (v - Area.Y) / Area.Height)); PulsePlace(); Step(); return true;
                case "plen":
                    double mid = Area.X + pulseU * Area.Width; Model.Pill.Wide = Math.Max(24, Math.Min(100, (int)Math.Round(Math.Abs(MousePosition.X - mid) * 200 / Area.Width))); PulsePlace(); Bub(Model.Pill.Wide + " %", PointToClient(MousePosition), 400); Step(); return true;
                case "psort":
                    int first = MiniPaint.ArcNowAt(Model) + 1; Model.SortY = dx; Model.SortTo = Math.Max(first, Math.Min(first + MiniPaint.NextCount(Model) - 1, Model.SortFrom + (int)Math.Round(dx / (MiniPaint.NextStep * EmPx)))); Step(); return true;
                case "akey": HeldKey(p); return true;
            }
            return false;
        }
        void PulseRelease(string was, Point p)
        {
            switch (was)
            {
                case "awind": if (!Model.VolOpen) { seekHold = DateTime.UtcNow.AddSeconds(2); Fire("seek", Model.Pos); } break;
                case "amove": moving = false; Places = Remember(Places, "pulse", (int)Math.Round(pulseU * 1000), (int)Math.Round(pulseV * 1000)); var pc = PlacesChanged; if (pc != null) pc(); break;
                case "plen": var ch = PillChanged; if (ch != null) ch("long"); Apply(); break;
                case "psort": Model.Slots = new float[0]; break; // the common "sort" does the rest
                case "akey": SwapKeys(); break;
            }
        }
        bool PulseClick(string op, string v, Point p)
        {
            int i;
            switch (op)
            {
                case "pcover": Fire("toggle", 0); return true;
                case "k:vol": if (Model.Volume >= 0) { Model.VolOpen = !Model.VolOpen; arcVol = DateTime.UtcNow.AddSeconds(5); Pace(); } return true;
                case "pring":
                    if (Model.Dur > 0 || Model.VolOpen) { var b = Model.PulseB; double a = Math.Atan2(p.Y - b.Y - b.Height / 2, p.X - b.X - b.Width / 2) * 180 / Math.PI; PulseTo(((a + 90) % 360 + 360) % 360 / 360, p); PulseRelease("awind", p); } return true;
                case "plane": if (Model.Pill.Form == "line" && pulseX != 0) { Fire("toggle", 0); return true; } if (Model.Dur > 0 || Model.VolOpen) { PulseWind(p); PulseRelease("awind", p); } return true;
                case "pbody": case "pcard": return true;
            }
            if (op.StartsWith("pn:", StringComparison.Ordinal) && int.TryParse(v, out i)) { Fire("qplay", i); return true; }
            return false;
        }
    }
}
