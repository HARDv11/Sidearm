using System;
using System.Drawing;
using System.Linq;

namespace Sidearm
{
    /// <summary>1.0: the compact player under the hand: the tile's corner, the showcase's covers, the cube's turns, the ticket's stub and the click wheel's ring.</summary>
    internal sealed partial class MiniPlayer
    {
        bool IsCmp { get { return IsPill && Model.Look == "compact"; } }
        bool IsCube { get { return IsCmp && Model.Pill.Form == "cube"; } }
        float cubeFrom, cubeTo, flipTo, tileW, tileH; double cubeMs, ringBy; DateTime cubeAt;
        bool CmpMoves { get { return IsCmp && (Model.Cube != cubeTo && grab != "turn" || Model.StubK > 0 || Model.StubIn < 1 || (Model.StubX != 0 || Model.StubY != 0) && grab != "stub" || Model.FlipX != flipTo && grab != "cov"); } }

        void CmpStart() { cubeTo = Model.Cube = 0; flipTo = Model.StubX = Model.StubY = Model.StubK = 0; Model.StubIn = 1; Model.Pick = -1; Model.ScrollY = 0; }

        /// <summary>Another song: the cube turns once around, and the old cover isn't shown as the new one's.</summary>
        void CmpNew()
        {
            Model.CoverOld = Model.Cover; flipTo = 0;
            if (IsCube && Visible && Model.Pill.Turn && !Model.Edit && Motion == "full" && grab.Length == 0 && Model.Cube == cubeTo && MiniPaint.FaceOf(cubeTo) == 0) CubeGo(cubeTo + 360, 900);
        }

        void CubeGo(float to, double ms)
        {
            int face = MiniPaint.FaceOf(to); if (face == 2) Model.WordsY = -1; if (face == 3) { Fire("queue", 1); ShowNow(); }
            cubeFrom = Model.Cube; cubeTo = to; cubeAt = DateTime.UtcNow; cubeMs = ms; if (Motion == "off") Model.Cube = cubeTo = face * 90; Pace();
        }
        void CubeFace(int face) { CubeGo(cubeTo + (float)Shortest(face * 90 - cubeTo), Motion == "full" ? 480 : 240); }
        void ShowNow() { Model.ScrollY = Scrolled((Model.Queue.FindIndex(q => q.Now) - 1) * MiniPaint.RowEm); }

        void CmpStep(double gone, DateTime now)
        {
            if (grab != "turn" && Model.Cube != cubeTo)
            {
                double k = Math.Min(1, (now - cubeAt).TotalMilliseconds / cubeMs); Model.Cube = cubeFrom + (cubeTo - cubeFrom) * (float)(1 - Math.Pow(1 - k, 3)); ticks = true;
                if (k >= 1) Model.Cube = cubeTo = MiniPaint.FaceOf(cubeTo) * 90;
            }
            if (grab != "cov" && Model.FlipX != flipTo) { float by = flipTo - Model.FlipX; Model.FlipX = Motion == "off" || Math.Abs(by) < 1 ? flipTo : Model.FlipX + by * (float)Math.Min(1, gone * 14); ticks = true; }
            if (Model.StubK > 0)
            {
                Model.StubK = Motion == "off" ? 1 : (float)Math.Min(1, Model.StubK + gone / 0.42); ticks = true;
                if (Model.StubK >= 1) { Model.StubX = Model.StubY = Model.StubK = 0; Model.StubIn = Motion == "off" ? 1 : 0; }
            }
            else if (grab != "stub" && (Model.StubX != 0 || Model.StubY != 0)) { float k = (float)Math.Max(0, 1 - gone * 16); Model.StubX *= k; Model.StubY *= k; if (Motion == "off" || Math.Abs(Model.StubX) + Math.Abs(Model.StubY) < 1) Model.StubX = Model.StubY = 0; ticks = true; }
            else if (Model.StubIn < 1) { Model.StubIn = Toward(Model.StubIn, 1, gone / 0.3); ticks = true; }
        }

        /// <summary>The window around the body: with room for what grows, turns or flies off, as far as the screen has it.</summary>
        void CmpPlace(Point at)
        {
            var c = PillSize; float e = EmPx; bool grip = Model.Pill.Form == "show" || Model.Pill.Form == "cube"; int above = grip ? (int)(1.75f * e) : 0, below = Model.Pill.Form == "cube" ? (int)(1.65f * e) : 0; // the handle and the dots stay on the screen
            at.X = Math.Max(Area.X, Math.Min(Area.Right - c.Width, at.X)); at.Y = Math.Max(Area.Y + above, Math.Min(Area.Bottom - c.Height - below, at.Y));
            Model.PillUp = at.Y + c.Height / 2 > Area.Y + Area.Height / 2;
            var win = MiniPaint.CmpWindow(Model, Dpi); var on = MiniPaint.CmpAt(Model);
            int x = Math.Max(Area.X, Math.Min(Area.Right - win.Width, at.X - (int)Math.Round(on.X * e))), y = Math.Max(Area.Y, Math.Min(Area.Bottom - win.Height, at.Y - (int)Math.Round(on.Y * e)));
            Model.PillX = (float)((at.X - x) / Dpi); Model.PillY = (float)((at.Y - y) / Dpi);
            var b = new Rectangle(x, y, win.Width, win.Height); if (b != Bounds) Bounds = b;
        }

        /// <summary>A right click here changes the buttons; anywhere else it opens the menu.</summary>
        bool CmpCard(Point p) { int h = Hit(p); return Model.Edit || h >= 0 && zones[h].Op.StartsWith("k:", StringComparison.Ordinal) && CmpEdits; }
        bool CmpEdits { get { return Model.Pill.Form != "whl" && !(Model.Pill.Form == "tile" && MiniPaint.TileOf(Model) == "dot"); } }
        void CmpEdit(bool on)
        {
            if (on && !CmpEdits) return;
            var at = PillAt; if (on) { Model.Ph = Model.PhWas = 0; Model.PillK = 1; undo.Clear(); Model.CanUndo = false; if (IsCube) CubeFace(1); }
            Model.Edit = on; Model.Hot = -1; PlacePill(at); drawn = ""; Pace(); Step();
        }
        /// <summary>Two of the cube's buttons change places. The pause never leaves the face.</summary>
        void CubeSwap(string key, int cell)
        {
            var a = Model.Pill.Main.ToList(); int i = a.IndexOf(key); if (i < 0 || cell < 0 || cell >= a.Count || i == cell || a[cell] == "play" && i >= Model.Pill.Face) return;
            a[i] = a[cell]; a[cell] = key; SetRows(string.Join(",", a) + "/", true);
        }

        // ───────────── the mouse ─────────────

        void RingTake(Point p) { grab = "ring"; turned = MiniPaint.CmpRing(Model, MiniPaint.CmpRect(Model, Dpi), EmPx); turnAt = Around(p); turnV = Model.Volume; ringBy = 0; }
        bool CmpDown(System.Windows.Forms.MouseEventArgs e)
        {
            if (grabOp == "tile") { grab = "tile"; tileW = Model.Pill.W; tileH = Model.Pill.H; return true; }
            if (grabOp == "ring") { RingTake(e.Location); return true; }
            return false;
        }

        /// <summary>The first pull decides what's in the hand; false leaves it to the common rules.</summary>
        bool CmpPull(int dx, int dy, Point p)
        {
            bool down1 = Math.Abs(dy) > Math.Abs(dx), song = grabOp.StartsWith("q", StringComparison.Ordinal); if (Model.Edit) return false;
            switch (Model.Pill.Form)
            {
                case "cube": if (!down1) { grab = "turn"; grabNum = cubeTo = Model.Cube; return true; } if (song) return false; grab = "none"; return true;
                case "show": if (Model.Ph > 0) { if (song) return false; grab = "none"; } else grab = down1 ? "open" : "cov"; return true;
                case "tick": if (grabOp == "stub") { grab = "stub"; return true; } break;
                case "whl": if (grabOp.StartsWith("k:", StringComparison.Ordinal) || grabOp == "list") { RingTake(p); return true; } break;
            }
            if (song) return false;
            grab = "move"; moving = true; return true;
        }

        bool CmpMove(int dx, int dy, Point p)
        {
            float em = EmPx;
            switch (grab)
            {
                case "tile":
                    Model.Pill.W = Math.Max(4.6f, Math.Min(30, (float)Math.Round(tileW + dx / em, 1))); Model.Pill.H = Math.Max(3.2f, Math.Min(28, (float)Math.Round(tileH + dy / em, 1)));
                    PlacePill(grabAt); Bub(Lang.T(MiniPaint.TileName(Model)), p, 500); Step(); return true;
                case "turn": Model.Cube = cubeTo = grabNum - dx / (13 * em) * 90; Step(); return true;
                case "cov":
                    int now = Model.Queue.FindIndex(q => q.Now), to = now + (dx < 0 ? 1 : -1); bool any = now >= 0 && to >= 0 && to < Model.Queue.Count; float w = 14 * em;
                    Model.FlipX = Math.Max(-w, Math.Min(w, any ? dx : dx * 0.3f)); flipUntil = DateTime.UtcNow.AddSeconds(5); Step(); return true;
                case "stub": Model.StubX = Math.Max(0, dx); Model.StubY = Math.Max(0, dy); Step(); return true;
                case "ring":
                    double by = Turned(p); Model.Ring = (float)((Model.Ring + by) % 360); ringBy += by;
                    if (Model.Pick >= 0) { int n = (int)(ringBy / 40); if (n != 0) { ringBy -= n * 40; Model.Pick = Math.Max(0, Math.Min(Model.Queue.Count - 1, Model.Pick + n)); } }
                    else if (Model.Pill.RingDo == "vol") { turnV = Math.Max(0, Math.Min(100, turnV + by / 2.7)); Louder(turnV, p); }
                    else if (Model.Dur > 0) { Wound(Model.Pos + by / 360 * 30); Bub(MiniPaint.Time(Model.Pos) + " / " + MiniPaint.Time(Model.Dur), p, 400); }
                    Step(); return true;
            }
            return false;
        }

        void CmpRelease(string was, int dx, int dy)
        {
            float em = EmPx; var ch = PillChanged;
            switch (was)
            {
                case "tile":
                    if (ch != null) ch("tile"); var at = PillAt; Places = Remember(Places, "compact", at.X - Area.X, at.Y - Area.Y); var pc = PlacesChanged; if (pc != null) pc(); Fire("queue", 1); break;
                case "turn":
                    float by = Model.Cube - grabNum, n = Math.Abs(by) < 22.5f ? 0 : Math.Sign(by) * Math.Max(1, (float)Math.Round(Math.Abs(by) / 90)); CubeGo(((float)Math.Round(grabNum / 90) + n) * 90, Motion == "full" ? 380 : 200); break;
                case "cov":
                    int now = Model.Queue.FindIndex(q => q.Now), to = now + (dx < 0 ? 1 : -1); flipTo = 0; if (Math.Abs(dx) < 3 * em) break;
                    if (now >= 0 && to >= 0 && to < Model.Queue.Count) { flipTo = dx < 0 ? -14 * em : 14 * em; flipUntil = DateTime.UtcNow.AddSeconds(2); Fire("qplay", to); } else Fire(dx < 0 ? "next" : "prev", 0); break;
                case "stub": if ((Math.Max(0, dx) + Math.Max(0, dy) * 0.6f) / em >= 2.9f) Tear(); break;
                case "open": if (Math.Abs(dy) > 14 * Dpi) PillTo(2); break;
                case "ring": if (Model.Pick < 0 && Model.Pill.RingDo == "seek" && Math.Abs(ringBy) > 2) { seekHold = DateTime.UtcNow.AddSeconds(2); Fire("seek", Model.Pos); } break;
            }
        }
        void Tear() { Model.StubK = 0.001f; Fire("next", 0); }

        /// <summary>True when the click is the compact player's own.</summary>
        bool CmpClick(string op, string v)
        {
            int i;
            if (op.StartsWith("k:", StringComparison.Ordinal)) { if (Model.Edit) return IsCube; if (op == "k:play" && Model.Pick >= 0) { Fire("qplay", Model.Pick); Model.Pick = -1; return true; } return false; }
            if (IsCube && op.StartsWith("s:", StringComparison.Ordinal)) { var a = Model.Pill.Main; int c = Model.Pill.Face - 1; if (a[c] == "play") c--; CubeSwap(v, c); return true; }
            if (op.StartsWith("face:", StringComparison.Ordinal) && int.TryParse(v, out i)) { CubeFace(i); return true; }
            if (op.StartsWith("pick:", StringComparison.Ordinal) && int.TryParse(v, out i)) { Model.Pick = -1; Fire("qplay", i); return true; }
            switch (op)
            {
                case "stub": Tear(); return true;
                case "nm": PillTo(Model.Ph == 0 ? 2 : 0); return true;
                case "list": Model.Pick = Model.Pick >= 0 || Model.Queue.Count == 0 ? -1 : Math.Max(0, Model.Queue.FindIndex(q => q.Now)); Fire("queue", 1); return true;
                case "tab:queue": Fire("queue", 1); return false;
                case "pill": case "cover": return true; // they only move it
            }
            return false;
        }
    }
}
