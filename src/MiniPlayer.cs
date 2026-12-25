using System;
using System.Collections.Generic;
using System.Drawing;
using System.Linq;
using System.Windows.Forms;

namespace Sidearm
{
    /// <summary>
    /// 1.0: the music over the game. A small see-through window drawn by the shell (MiniPaint), no web view: it costs a
    /// few megabytes and never takes the focus. Works over borderless and windowed games. Drag it anywhere, the wheel
    /// is the volume, right-click for the editor. It redraws only when what it shows has changed.
    /// </summary>
    internal sealed partial class MiniPlayer : LayeredForm
    {
        public readonly MiniModel Model = new MiniModel();
        readonly Timer timer = new Timer(), keep = new Timer { Interval = 1500 };
        readonly ToolTip tip = new ToolTip { InitialDelay = 500, ShowAlways = true };
        List<MiniZone> zones = new List<MiniZone>();
        DateTime posAt = DateTime.UtcNow, hudUntil = DateTime.MinValue, leftAt = DateTime.MinValue, overAt = DateTime.MinValue, stepAt = DateTime.UtcNow, seekHold = DateTime.MinValue, volUntil = DateTime.MinValue;
        double posBase, rate = 1;
        string drawn = "", down;
        Point press, start;
        bool moved, moving, transparent, ticks;
        double grabX, grabY;                        // where on the record it was taken, as a part of its size
        DateTime swapUntil = DateTime.MinValue;     // a new song: the disc goes back into its sleeve for a moment
        double handAt, handFrom, handTurn; // the record in the hand: the last angle, where the song was, how far it has been turned
        long frames, drawTicks; double cost; // cost: what a picture takes lately, in ms
        string songBy = ""; DateTime songAt = DateTime.UtcNow;
        public string Motion = "full";
        public Rectangle Area;                      // the screen it lives on
        public string Places = "";                  // where each look was dragged to: "compact:x,y;vinyl:x,y"
        public event Action<string, double> Command; // toggle, prev, next, seek, volume, like, shuffle, repeat, back, ghost, pin, close, menu
        public event Action PlacesChanged;
        public bool Edge = true;                    // the record hides behind a side of the screen when it's pulled there
        public Func<IntPtr> Under;                  // Sidearm's own window: the mini-player stays over it too
        public Func<double> Meter;                  // how loud Sidearm is now, 0-1; -1 when only the page can say
        public bool MenuOpen;                       // its own menu must stay above it

        public MiniPlayer()
        {
            Text = "Sidearm · mini-player";
            Area = Screen.PrimaryScreen.Bounds;
            timer.Tick += (s, e) => Step();
            keep.Tick += (s, e) => StayOnTop();
            hold.Tick += (s, e) => { hold.Stop(); if (grab == "wait") { if (IsArc || IsPulse) { ArcHeld(); return; } grab = "none"; Edit(true); } };
        }

        protected override CreateParams CreateParams
        {
            get { var cp = base.CreateParams;
                if (transparent) cp.ExStyle |= 0x20; // WS_EX_TRANSPARENT: clicks go to the game
                if (Model != null && Model.Pinned) cp.ExStyle |= 8; else cp.ExStyle &= ~8; // WS_EX_TOPMOST: a form shown without activation doesn't get it from TopMost
                return cp; }
        }

        // ───────────── over the other windows ─────────────

        /// <summary>Pinned stays over everything; unpinned is a window like any other.</summary>
        public void SetPin(bool on)
        {
            bool other = Model.Pinned != on;
            Model.Pinned = on;
            if (IsHandleCreated && (other || on)) Lift(on ? Native.HWND_TOPMOST : new IntPtr(-2));
            keep.Enabled = on && Visible;
            drawn = ""; Step();
        }
        void Lift(IntPtr after) { Native.SetWindowPos(Handle, after, 0, 0, 0, 0, Native.SWP_NOMOVE | Native.SWP_NOSIZE | Native.SWP_NOACTIVATE); }

        /// <summary>A game or another "always on top" window may have climbed over it: back up, but only when something really covers it.</summary>
        void StayOnTop()
        {
            if (!Model.Pinned || !Visible || MenuOpen || down != null || grab.Length > 0) return;
            if (Native.CoveredByOthers(Handle, Under != null ? Under() : IntPtr.Zero)) Lift(Native.HWND_TOPMOST);
        }
        /// <summary>Sidearm was just brought to the front: over it again at once.</summary>
        public void Raise() { StayOnTop(); }

        void Fire(string op, double v) { var h = Command; if (h != null) h(op, v); }

        // ───────────── what it shows ─────────────

        static readonly string[] Winds = { "seek", "wind", "lines", "ring", "reel", "slide", "ff", "up", "along", "len", "run", "knobrun", "awind" }; // what the hand winds with
        /// <summary>The song as the shell knows it now.</summary>
        public void SetSong(MediaInfo x, bool music)
        {
            bool other = Model.Title != x.Title || songBy != x.Artist;
            songBy = x.Artist; Model.Waiting = x.Waiting; // told to play but silent so far: say so instead of running on
            Model.Title = x.Title; Model.Artist = x.Waiting ? Lang.T("Loading\u2026") : x.Artist; Model.Album = x.Album;
            Model.Playing = x.Playing; Model.Dur = x.Dur; Model.Music = music;
            Model.CanNext = x.CanNext || music; Model.CanPrev = x.CanPrev || music;
            if (grab != "vol") Model.Volume = x.Volume;
            // just wound: the page may still report the old moment for a second, which made the line jump back
            double told = x.Pos + (x.Playing ? (DateTime.UtcNow - x.At).TotalSeconds * x.Rate : 0); Now();
            bool inHand = !other && (Array.IndexOf(Winds, grab) >= 0 || Model.Turning || down == "seek" || down == "arm"); // the hand decides until it lets go
            if (!inHand && (other || DateTime.UtcNow > seekHold || Math.Abs(told - Model.Pos) < 2.5)) { posBase = x.Pos; posAt = x.At; rate = x.Rate; if (other) seekHold = DateTime.MinValue; }
            else { posBase = Model.Pos; posAt = DateTime.UtcNow; }
            if (other) { CmpNew(); songAt = DateTime.UtcNow; Model.FlipX = 0; dropAt = DateTime.UtcNow; }
            if (other || Model.Heard == null) Remembered();
            if (other) { hudUntil = DateTime.UtcNow.AddSeconds(4); sayUntil = DateTime.UtcNow.AddSeconds(5); wideUntil = DateTime.UtcNow.AddSeconds(2.6); if (Model.Playing && Motion != "off") swapUntil = DateTime.UtcNow.AddMilliseconds(520); }
            Apply();
        }

        public void SetLook(string look, bool ghost)
        {
            Model.Look = Array.IndexOf(MiniPaint.Looks, look) >= 0 ? look : "compact";
            if (Model.Steps && Styles != null) Model.Pill = Styles(look);
            Model.Shown = -9; if (Model.Look == "subs") Model.Tab = "queue"; // the card holds only the queue
            CmpStart(); MarkStart(); Model.Drag = ""; Model.VolOpen = false; Model.Pull = Model.FromW = -1; Model.HideK = Model.WideK = Model.Past = Model.FlipX = 0; idleAt = DateTime.UtcNow.AddSeconds(3);
            Model.Ghost = ghost; if (ghost) Model.Over = false; Model.Hot = -1; Model.HotOp = ""; Model.Ph = Model.PhWas = 0; Model.PillK = 1; Model.Edit = Model.VolOpen = false; Model.Drag = Model.Bub = ""; grab = ""; Hidden(Frosted); Model.Turning = false; Model.SizeFrom = 0; down = null;
            hudUntil = DateTime.UtcNow.AddSeconds(4); sayUntil = DateTime.UtcNow.AddSeconds(5); // so picking the arc shows it at once
            ArcStart(); PulseStart();
            Apply();
        }

        /// <summary>Something changed: size, place, click-through and pace, then a fresh picture.</summary>
        public void Apply()
        {
            Now();
            if (transparent != Model.Passive) { transparent = Model.Passive; if (IsHandleCreated) { UpdateStyles(); if (Model.Pinned) Lift(Native.HWND_TOPMOST); } }
            drawn = "";
            Place();
            Pace();
            Step();
        }

        void Now()
        {
            double p = posBase + (Model.Playing ? (DateTime.UtcNow - posAt).TotalSeconds * rate : 0);
            Model.Pos = Model.Dur > 0 ? Math.Min(p, Model.Dur) : p;
        }

        // ───────────── where ─────────────

        /// <summary>The place for a look on a screen: where you left it if that's still on the screen, else its own corner.</summary>
        internal static Point Home(string look, Size size, Rectangle area, double scale, string places)
        {
            int gap = (int)Math.Round(28 * scale);
            Point p;
            switch (look)
            {
                case "island": p = new Point(area.X + (area.Width - size.Width) / 2, area.Y + (int)(12 * scale)); break;
                case "strip": p = new Point(area.X + (area.Width - size.Width) / 2, area.Y + (int)(18 * scale)); break;
                case "cas": p = new Point(area.Right - size.Width - (int)(28 * scale), area.Y + (int)(64 * scale)); break;
                case "rib": p = new Point(area.X + (area.Width - size.Width) * 4 / 5, area.Y); break;
                case "ear": p = new Point(area.X, area.Y + area.Height / 5); break;
                case "tab": p = new Point(area.X, area.Y + area.Height / 5); break;
                case "subs": p = new Point(area.X + (area.Width - size.Width) / 2, area.Bottom - size.Height - area.Height / 14); break;
                default: p = new Point(area.Right - size.Width - gap, area.Y + gap); break;
            }
            foreach (var part in (places ?? "").Split(';'))
            {
                int c = part.IndexOf(':'), k = part.IndexOf(',');
                int x, y;
                if (c <= 0 || k < c || part.Substring(0, c) != look || !int.TryParse(part.Substring(c + 1, k - c - 1), out x) || !int.TryParse(part.Substring(k + 1), out y)) continue;
                if (look == "subs") { x -= size.Width / 2; y -= size.Height / 2; } // kept by their middle: they grow and shrink around it
                // kept relative to the screen, and always reachable
                p = new Point(Math.Max(area.X, Math.Min(area.Right - size.Width, area.X + x)), Math.Max(area.Y, Math.Min(area.Bottom - size.Height, area.Y + y)));
            }
            return p;
        }

        /// <summary>Remembers one look's place in the list (relative to its screen).</summary>
        internal static string Remember(string places, string look, int x, int y)
        {
            var keep = (places ?? "").Split(';').Where(p => p.Length > 0 && !p.StartsWith(look + ":", StringComparison.Ordinal)).ToList();
            keep.Add(look + ":" + x + "," + y);
            return string.Join(";", keep);
        }

        const string Sides = "lrtb";
        /// <summary>The side the record is tucked behind ("" for none), and how far along it. Kept in the same list as "edge:side,along".</summary>
        internal static string EdgeOf(string places, out int along)
        {
            along = 0; int n;
            foreach (var part in (places ?? "").Split(';'))
            {
                int k = part.IndexOf(',');
                if (part.StartsWith("edge:", StringComparison.Ordinal) && k > 5 && int.TryParse(part.Substring(5, k - 5), out n) && n >= 0 && n < 4 && int.TryParse(part.Substring(k + 1), out along)) return Sides[n].ToString();
            }
            return "";
        }
        internal static string Untuck(string places) { return string.Join(";", (places ?? "").Split(';').Where(p => p.Length > 0 && !p.StartsWith("edge:", StringComparison.Ordinal))); }

        /// <summary>Which side the pointer is pushing the record behind. Not a side that another screen continues: there it only crosses over.</summary>
        internal static string Tuck(Point p, Rectangle area, bool already, double scale, Func<Point, bool> screenAt)
        {
            int[] gap = { p.X - area.X, area.Right - 1 - p.X, p.Y - area.Y, area.Bottom - 1 - p.Y }; int best = 0;
            for (int i = 1; i < 4; i++) if (gap[i] < gap[best]) best = i;
            if (gap[best] >= (already ? 70 : 26) * scale) return "";
            var beyond = best == 0 ? new Point(area.X - 20, p.Y) : best == 1 ? new Point(area.Right + 20, p.Y) : best == 2 ? new Point(p.X, area.Y - 20) : new Point(p.X, area.Bottom + 20);
            return screenAt(beyond) ? "" : Sides[best].ToString();
        }
        static bool ScreenAt(Point p) { return Screen.AllScreens.Any(s => s.Bounds.Contains(p)); }

        /// <summary>Puts the record's visible part at a point; its window around it is bigger.</summary>
        void PutRecord(Point at, bool free)
        {
            var o = MiniPaint.Lay(Model, Dpi).Body; int w = (int)o.Width, h = (int)o.Height;
            if (!free || Model.Dock.Length > 0) { at.X = Math.Max(Area.X, Math.Min(Area.Right - w, at.X)); at.Y = Math.Max(Area.Y, Math.Min(Area.Bottom - h, at.Y)); }
            if (Model.Dock == "l") at.X = Area.X; else if (Model.Dock == "r") at.X = Area.Right - w; else if (Model.Dock == "t") at.Y = Area.Y; else if (Model.Dock == "b") at.Y = Area.Bottom - h;
            if (!free)
            {
                Model.Flip = Model.Side == "left" || Model.Side != "right" && at.X + w / 2 > Area.X + Area.Width / 2; // the disc looks toward the middle of the screen
                Model.Up = Model.Form == "tray" && at.Y + h + MiniPaint.Lay(Model, Dpi).Grow > Area.Bottom;
            }
            if (Model.List || Model.ListK > 0) Model.ListAt = ListAt(at, new SizeF(w, h));
            var k = MiniPaint.Lay(Model, Dpi);
            var b = new Rectangle(new Point(at.X - (int)k.Body.X, at.Y - (int)k.Body.Y), k.Win);
            if (b != Bounds) Bounds = b;
        }
        Point RecordAt { get { var o = MiniPaint.Lay(Model, Dpi).Body; return new Point(Left + (int)o.X, Top + (int)o.Y); } }

        /// <summary>How it looks: the form, the color, the words, the side the disc looks out to, the size.</summary>
        public void SetRecord(string form, string wax, bool always, string side, int disc, bool edge)
        {
            var m = Model;
            if (m.Form == form && m.Wax == wax && m.Always == always && m.Side == side && m.Disc == disc && Edge == edge) return;
            m.Form = form; m.Wax = wax; m.Always = always; m.Side = side; Edge = edge; if (down != "size") m.Disc = disc;
            Apply();
        }

        /// <summary>As big as the screen allows: every form still fits.</summary>
        int Fits(double d) { return (int)Math.Round(Math.Max(MiniPaint.DiscMin, Math.Min(Math.Min(MiniPaint.DiscMax, Math.Min(Area.Width / 1.8, Area.Height / 1.75) / Dpi), d))); }

        void Place()
        {
            if (moving || grab == "tile") return;
            Model.Wide = Area.Width; Model.High = Area.Height; Model.Dpi = Dpi;
            Point at;
            if (Model.Look == "vinyl")
            {
                int along = 0; Model.Dock = Edge ? EdgeOf(Places, out along) : "";
                if (down != "size") Model.Disc = Fits(Model.Disc);
                var o = MiniPaint.Lay(Model, Dpi).Body;
                PutRecord(Model.Dock.Length > 0 ? new Point(Area.X + along, Area.Y + along) : Home("vinyl", Size.Round(o.Size), Area, Dpi, Places), false);
                return;
            }
            if (IsHud) { ArcPlace(); return; } if (IsBeat) { PulsePlace(); return; }
            var size = MiniPaint.Want(Model, Dpi);
            if (IsPill) { PlacePill(Home(PlaceKey, PillSize, Area, Dpi, Places)); return; }
            at = Home(Model.Look, size, Area, Dpi, Places);
            var b = new Rectangle(at, size);
            if (b != Bounds) Bounds = b;
        }

        // ───────────── pace ─────────────

        void Pace()
        {
            bool still = Motion != "full";
            int ms = 250; // a clock and a line of text need no more
            if (Model.Look == "subs" && !still) ms = MiniPaint.Flowing(Model) ? 30 : 45;
            else if (Model.Look == "vinyl" && (!still || Model.Turning)) ms = Model.Turning ? 15 : 30; // Windows' timers step in 15.6 ms: 33 was really 47
            else if (IsBeat) ms = Model.Playing || Model.Alive > 0 || Model.Say > 0 ? still ? 100 : 30 : 200;
            else if (IsHud && !Model.Aside) ms = !still && Model.Playing && (Model.Pill.Form == "words" || Model.Pill.Form == "aim" && Model.Pill.Cap == "words") ? 40 : 150;
            else if (Flows) ms = Model.Pill.Form == "kar" ? 50 : 40;
            else if ((IsStrip || IsEar || IsCmp || IsMark) && !still && MiniPaint.Ran && Model.HideK < 1) ms = 40;
            else if (Idles && Model.Ph == 0 && Model.HideK < 1) ms = 200;
            else if (IsStrip && Model.Playing) ms = 200;
            else if (Model.Look == "island" && IsPill && !still && Model.Ph == 0) ms = Model.Pill.End.Contains("eq") ? 45 : 200;
            else if (Model.Look == "hud" && DateTime.UtcNow < hudUntil) ms = 30;
            if (PillMoves || RecordMoves) ms = 15;
            if (cost > 10) ms = Math.Max(ms, (int)Math.Min(90, cost * 3)); // a slow PC: at most a third of the time goes into drawing, and it recovers by itself
            timer.Interval = ms;
            bool hud = Model.Look == "hud" && DateTime.UtcNow < hudUntil.AddMilliseconds(200);
            bool was = timer.Enabled;
            timer.Enabled = Visible && (Model.Playing && !(IsHud && Model.Aside) || hud || IsHud && !Model.Aside || IsPulse || PillMoves || RecordMoves || IsPill && (Model.Ph > 0 || Model.Bub.Length > 0 || Model.Pill.Tone == "mica" || Idles && Model.HideK < 1 || Model.FlipX != 0) || SubsMove || IsBeat && (Model.Alive > 0 || Model.GlowA > 0 || Model.Say > 0) || DateTime.UtcNow < volUntil.AddMilliseconds(300));
            if (timer.Enabled && !was) stepAt = DateTime.UtcNow; // the time it stood still isn't part of the movement
        }
        // the disc sliding in or out of its sleeve, the words and buttons coming or going
        float SlideTo { get { return Model.Form == "sleeve" && Model.Dock.Length == 0 && (!Model.Playing || DateTime.UtcNow < swapUntil) ? 1 : 0; } }
        float ShowTo { get { return !Model.Ghost && (Model.Over || down != null || MenuOpen) ? 1 : 0; } }
        bool RecordMoves { get { return Model.Look == "vinyl" && (Model.Slide != SlideTo || Model.Show != ShowTo || DateTime.UtcNow < swapUntil) || ListMoves; } }
        static float Toward(float v, float to, double step) { return (float)(v < to ? Math.Min(to, v + step) : Math.Max(to, v - step)); }

        void Step()
        {
            if (!Visible || IsDisposed) return;
            Now();
            var now = DateTime.UtcNow; double gone = Math.Min(0.1, (now - stepAt).TotalSeconds); stepAt = now;
            if (Model.Look == "vinyl" && Model.Playing && !Model.Waiting && !Model.Turning && Motion == "full") Model.Spin = (float)((Model.Spin + 40 * gone) % 360); // calm: a real 33 looked frantic this small
            if (Model.Look == "vinyl")
            {
                ListStep(gone, now);
                if (RecordMoves)
                {
                    bool jump = Motion == "off";
                    Model.Slide = jump ? SlideTo : Toward(Model.Slide, SlideTo, gone / 0.42); Model.Show = jump ? ShowTo : Toward(Model.Show, ShowTo, gone / 0.17); moved = true;
                }
                else if (moved) { moved = false; Pace(); }
            }
            if (IsHud) ArcStep(gone, now); if (IsBeat) PulseStep(gone, now); if (IsHud && Model.Pill.Seek == "wave") Listen();
            if (IsHud && Model.Aside)
            {
                double left = (hudUntil - now).TotalMilliseconds;
                Model.Fade = Motion == "off" ? (left > 0 ? 1 : 0) : Math.Max(0, Math.Min(1, left / 500));
                if (left < -200) timer.Stop();
            }
            if (IsPill) PillStep(gone, now);
            if (Model.Look == "subs") SubsStep(gone, now);
            if (Meter != null && (IsBeat || IsHud && Model.Pill.Seek == "wave" || Model.Look == "island" || Model.Look == "strip" || Model.Look == "cas" && Model.Pill.Form == "deck")) { double v = Model.Playing ? Meter() : 0; if (v >= 0) Model.Level = v > Model.Level ? Model.Level * 0.35 + v * 0.65 : Model.Level * 0.86 + v * 0.14; }
            Model.ShowHint = Model.Ghost && Model.Hint.Length > 0 && now < hudUntil;
            Model.ShowVol = now < volUntil;
            var key = Key();
            if (key == drawn) return;
            drawn = key; bool ran = MiniPaint.Ran;
            var w = System.Diagnostics.Stopwatch.StartNew();
            Redraw(); if (ran != MiniPaint.Ran) ticks = true;
            frames++; drawTicks += w.ElapsedTicks;
            double was = cost; cost = cost * 0.9 + w.Elapsed.TotalMilliseconds * 0.1;
            if ((int)(was / 4) != (int)(cost / 4) && Math.Max(was, cost) > 10) Pace();
        }

        /// <summary>Everything the picture depends on: the same key means the same picture, so it isn't drawn again.</summary>
        string Key()
        {
            var m = Model;
            string k = m.Look + m.Ghost + m.ShowHint + m.Over + m.Pinned + m.Hot + m.HotOp + (m.ShowVol ? m.Volume : -1) + m.Turning + m.Playing + m.Like + m.Repeat + m.LineAt + m.Title + "|" + (m.Cover != null ? m.Cover.GetHashCode() : 0) + "|" + m.C1.ToArgb() + Width + "x" + Height;
            if (m.Look == "vinyl") return k + m.Spin.ToString("0.0") + "," + (int)(m.Frac * 400) + "," + (m.Turning ? (int)m.Pos : 0) + m.Form + m.Wax + m.Disc + m.Always + m.Dock + m.Flip + m.Up + m.SizeFrom + "," + m.Slide.ToString("0.00") + m.Show.ToString("0.00") + m.Bub + m.List + (m.ListK > 0 ? m.ListK.ToString("0.00") + m.ScrollY.ToString("0.00") + "," + m.SortFrom + "," + m.SortTo + "," + m.SortY + "," + m.QueueAt : "");
            if (IsHud) return k + ArcWords() + (int)m.Pos;
            if (IsBeat) return k + PulseWords() + (int)m.Pos;
            if (m.Look == "subs") k += m.Pill.Key + (int)(m.Pos * (Motion == "full" ? 40 : 4)) + "," + m.Shown.ToString("0.000") + "," + m.Offset + m.BackAt + (m.Clock < 6) + (m.Trans != null ? m.Trans.GetHashCode() : 0);
            if (IsPill) k += PillKey();
            return k + (int)m.Pos;
        }

        protected override void Render(Graphics g, Size size)
        {
            zones = MiniPaint.Draw(g, Model, size, Dpi);
        }

        /// <summary>For the log: how many pictures and how long one took.</summary>
        public string Cost { get { return frames + " pictures, " + (frames > 0 ? (drawTicks * 1000.0 / System.Diagnostics.Stopwatch.Frequency / frames).ToString("0.0", System.Globalization.CultureInfo.InvariantCulture) : "0") + " ms each" + ", lately " + cost.ToString("0.0", System.Globalization.CultureInfo.InvariantCulture); } }

        public void SetLevel(double v)
        {
            if (Meter != null && Meter() >= 0) return; // Windows knows better, and in time
            Model.Level = v > Model.Level ? v : Model.Level * 0.7 + v * 0.3;
        }

        protected override void OnVisibleChanged(EventArgs e) { base.OnVisibleChanged(e); drawn = ""; stepAt = DateTime.UtcNow; keep.Enabled = Visible && Model.Pinned; if (Visible) { Place(); if (Model.Steps) Hidden(Frosted); Pace(); if (Model.Pinned) Lift(Native.HWND_TOPMOST); } else timer.Stop(); }

        // ───────────── the mouse ─────────────

        int Hit(Point p) { int c = zones.FindIndex(z => z.Op == "size" && z.Has(p)); if (c >= 0) return c; for (int i = 0; i < zones.Count; i++) if (zones[i].Has(p)) return i; return -1; }

        /// <summary>The pointer's angle around the record's middle, in degrees.</summary>
        double Angle(Point p) { var k = MiniPaint.Lay(Model, Dpi); return Math.Atan2(p.Y - k.Cy, p.X - k.Cx) * 180 / Math.PI; }
        internal const double SecondsATurn = 24;
        internal static double Shortest(double d) { return ((d + 540) % 360 + 360) % 360 - 180; }

        /// <summary>The record follows the hand; one whole turn is 24 seconds of the song, either way.</summary>
        void Turn(Point p)
        {
            double a = Angle(p), d = Shortest(a - handAt);
            handAt = a; handTurn += d;
            double to = Math.Max(0, Math.Min(Model.Dur, handFrom + handTurn / 360 * SecondsATurn));
            handTurn = (to - handFrom) / SecondsATurn * 360; // at either end it doesn't wind up any further
            Model.Spin = (float)(((Model.Spin + d) % 360 + 360) % 360);
            posBase = to; posAt = DateTime.UtcNow; Model.Pos = to;
            Step();
        }

        /// <summary>The needle under the hand: nearer the label is later in the song.</summary>
        void MoveArm(Point p)
        {
            var k = MiniPaint.Lay(Model, Dpi); double x = p.X - k.Cx, y = p.Y - k.Cy;
            posBase = MiniPaint.ArmFrac(Math.Sqrt(x * x + y * y), k.U) * Model.Dur; posAt = DateTime.UtcNow;
            Step();
        }

        /// <summary>Pulled by its corner: the upper left stays where it is.</summary>
        void Resize(int d)
        {
            d = Fits(d); if (d == Model.Disc) return;
            var at = RecordAt; Model.Disc = d;
            PutRecord(at, true); drawn = ""; Step();
        }

        void Seek(Point p)
        {
            var z = zones.FirstOrDefault(x => x.Op == "seek");
            if (z == null || Model.Dur <= 0) return;
            double to = Math.Max(0, Math.Min(1, (p.X - z.R.X) / z.R.Width)) * Model.Dur;
            posBase = to; posAt = DateTime.UtcNow;
            Step();
        }

        protected override void OnMouseEnter(EventArgs e)
        {
            base.OnMouseEnter(e);
            if (!Model.Over) { Model.Over = true; overAt = DateTime.UtcNow; }
            Pace(); Step();
        }

        protected override void OnMouseLeave(EventArgs e)
        {
            base.OnMouseLeave(e);
            if (down != null || grab.Length > 0) return;
            leftAt = DateTime.UtcNow; idleAt = leftAt.AddSeconds(2.6);
            Model.Over = false; Model.Hot = -1; Model.HotOp = "";
            Pace(); Step();
        }

        protected override void OnMouseDown(MouseEventArgs e)
        {
            base.OnMouseDown(e);
            if (e.Button != MouseButtons.Left) return;
            if (IsPill) { PillDown(e); return; }
            int h = Hit(e.Location);
            down = h >= 0 ? zones[h].Op : "";
            press = MousePosition; start = Location;
            if (Model.Look == "vinyl") { var o = MiniPaint.Lay(Model, Dpi).Body; grabX = Math.Max(0, Math.Min(1, (e.X - o.X) / o.Width)); grabY = Math.Max(0, Math.Min(1, (e.Y - o.Y) / o.Height)); }
            if (down == "size") { Model.SizeFrom = Model.Disc; return; }
            if (down == "arm")
            {
                if (Model.Dur <= 0) { down = ""; return; }
                Now(); handFrom = Model.Pos; Model.Turning = true; Pace(); Step();
            }
            if (!Model.Pinned) Lift(IntPtr.Zero); // a click brings an unpinned one to the front
            if (down == "seek") Seek(e.Location);
            if (down == "turn")
            {
                if (Model.Dur <= 0) { down = ""; return; }
                Now(); handAt = Angle(e.Location); handFrom = Model.Pos; handTurn = 0; Model.Turning = true; Pace(); Step();
            }
        }

        protected override void OnMouseMove(MouseEventArgs e)
        {
            base.OnMouseMove(e);
            if (IsPill) { PillMove(e); return; }
            if (IsRecord && ListMove()) return;
            if (down == "seek") { Seek(e.Location); return; }
            if (down == "turn") { Turn(e.Location); return; }
            if (down == "arm") { if (Math.Abs(MousePosition.X - press.X) + Math.Abs(MousePosition.Y - press.Y) > 3) MoveArm(e.Location); return; }
            if (down == "size") { var q = MousePosition; Resize(Model.SizeFrom + (int)((q.X - press.X + q.Y - press.Y) / 2.6 / Dpi)); return; }
            if (down != null)
            {
                var at = MousePosition;
                int dx = at.X - press.X, dy = at.Y - press.Y;
                if (!moving && Math.Abs(dx) + Math.Abs(dy) > 5) { moving = true; down = ""; }
                if (moving && Model.Look == "vinyl") { DragRecord(at); return; }
                if (moving) Location = new Point(start.X + dx, start.Y + dy);
                return;
            }
            int h = Hit(e.Location);
            if (h == Model.Hot) return;
            Model.Hot = h; Model.HotOp = h >= 0 ? zones[h].Op : "";
            Cursor = h < 0 ? Cursors.Default : zones[h].Op == "size" ? Cursors.SizeNWSE : zones[h].Op == "turn" ? Cursors.SizeAll : Cursors.Hand;
            tip.SetToolTip(this, h >= 0 && zones[h].Tip.Length > 0 ? Lang.T(zones[h].Tip) : null);
            Step();
        }

        void DragRecord(Point p)
        {
            Area = Screen.FromPoint(p).Bounds;
            Model.Dock = Edge ? Tuck(p, Area, Model.Dock.Length > 0, Dpi, ScreenAt) : "";
            var o = MiniPaint.Lay(Model, Dpi).Body;
            PutRecord(new Point(p.X - (int)(o.Width * grabX), p.Y - (int)(o.Height * grabY)), true);
            Step();
        }

        protected override void OnMouseUp(MouseEventArgs e)
        {
            base.OnMouseUp(e);
            if (e.Button == MouseButtons.Right) { if (Model.Edit) Edit(false); Fire("menu", 0); return; }
            if (e.Button != MouseButtons.Left) return;
            if (IsPill) { PillRelease(e); return; }
            string was = down; down = null; if (IsRecord && ListUp(was, e.Location)) return;
            if (was == "size")
            {
                Model.SizeFrom = 0; var at = RecordAt;
                if (Model.Dock.Length == 0) Places = Remember(Places, "vinyl", at.X - Area.X, at.Y - Area.Y);
                Fire("disc", Model.Disc); Apply();
                var ch = PlacesChanged; if (ch != null) ch();
                return;
            }
            if (moving && Model.Look == "vinyl")
            {
                moving = false; var at = RecordAt; int ax = at.X - Area.X, ay = at.Y - Area.Y;
                Places = Untuck(Places);
                if (Model.Dock.Length > 0) Places = Remember(Places, "edge", Sides.IndexOf(Model.Dock[0]), Model.Dock == "l" || Model.Dock == "r" ? ay : ax);
                else Places = Remember(Places, "vinyl", ax, ay);
                Apply();
                var ch = PlacesChanged; if (ch != null) ch();
                return;
            }
            if (moving)
            {
                moving = false;
                var scr = Screen.FromPoint(new Point(Left + Width / 2, Top + Height / 2)).Bounds; // dragged to another screen: it lives there now
                Area = scr;
                int x = Left, y = Top;
                Places = Remember(Places, Model.Look, x - scr.X, y - scr.Y);
                Place();
                var pc = PlacesChanged; if (pc != null) pc();
                return;
            }
            if (was == "seek" || was == "turn" || was == "arm")
            {
                Now(); Model.Turning = false;
                if (was == "seek" || was == "turn" && Math.Abs(handTurn) > 3 || was == "arm" && Math.Abs(Model.Pos - handFrom) > 1) { seekHold = DateTime.UtcNow.AddSeconds(2.5); Fire("seek", Model.Pos); }
                if (!Bounds.Contains(MousePosition)) { Model.Over = false; leftAt = DateTime.UtcNow; }
                Pace(); Step(); return;
            }
            int h = Hit(e.Location);
            if (!string.IsNullOrEmpty(was) && h >= 0 && zones[h].Op == was)
            {
                if (IsRecord && was == "list") OpenList(!Model.List);
                else if (IsRecord && was == "back10") { if (Model.Dur > 0) { Now(); Wound(Model.Pos - 10); seekHold = DateTime.UtcNow.AddSeconds(2); Fire("skip", -10); RecordBack(10); } }
                else Fire(was, 0);
            }
        }

        protected override void OnMouseWheel(MouseEventArgs e) 
        {
            base.OnMouseWheel(e);
            if (Model.Look == "vinyl" && (ModifierKeys & Keys.Control) != 0)
            {
                int d = Fits(Model.Disc + (e.Delta > 0 ? 12 : -12)); if (d == Model.Disc) return;
                Model.Disc = d; Fire("disc", d); Apply(); return;
            }
            if (IsRecord) { int h = Hit(e.Location); if (h >= 0 && OfList(zones[h].Op)) { Model.ScrollY = Scrolled(Model.ScrollY - Math.Sign(e.Delta) * MiniPaint.RowEm); Step(); return; } }
            if (IsPill && PillWheel(e)) return;
            Fire("volume", e.Delta > 0 ? 5 : -5);
        }

        /// <summary>A picture came in: draw again.</summary>
        public void Nudge() { drawn = ""; Step(); }

        /// <summary>The volume moved: it's shown for a moment.</summary>
        public void ShowVolume(int v)
        {
            Model.Volume = v; volUntil = DateTime.UtcNow.AddMilliseconds(1200);
            if (Model.Look == "hud") hudUntil = DateTime.UtcNow.AddSeconds(2);
            if (IsPill && !Model.VolOpen) { var r = MiniPaint.PillRect(Model, Size, Dpi); Bub(v + " %", new Point((int)(r.X + r.Width / 2), (int)(r.Y + 3 * EmPx)), 1000); }
            Pace(); Step();
        }

        protected override void Dispose(bool disposing) { if (disposing) { ArcKeyUp(false); hold.Dispose(); if (Model.Back != null) { Model.Back.Dispose(); Model.Back = null; } timer.Dispose(); keep.Dispose(); tip.Dispose(); } base.Dispose(disposing); }
    }
}
