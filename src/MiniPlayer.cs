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
    /// is the volume, right-click for the looks. It redraws only when what it shows has changed.
    /// </summary>
    internal sealed class MiniPlayer : LayeredForm
    {
        public readonly MiniModel Model = new MiniModel();
        readonly Timer timer = new Timer();
        readonly ToolTip tip = new ToolTip { InitialDelay = 500, ShowAlways = true };
        List<MiniZone> zones = new List<MiniZone>();
        DateTime posAt = DateTime.UtcNow, hudUntil = DateTime.MinValue, leftAt = DateTime.MinValue;
        double posBase, rate = 1;
        string drawn = "", down;
        Point press, start;
        bool moving, transparent;
        long frames, drawTicks, slow;
        public string Motion = "full";
        public Rectangle Area;                      // the screen it lives on
        public string Places = "";                  // where each look was dragged to: "compact:x,y;vinyl:x,y"
        public event Action<string, double> Command; // toggle, prev, next, seek, volume, like, shuffle, repeat, back, ghost, close, menu
        public event Action PlacesChanged;

        public MiniPlayer()
        {
            Text = "Sidearm · mini-player";
            Area = Screen.PrimaryScreen.Bounds;
            timer.Tick += (s, e) => Step();
        }

        protected override CreateParams CreateParams
        {
            get { var cp = base.CreateParams; if (transparent) cp.ExStyle |= 0x20; return cp; } // WS_EX_TRANSPARENT: clicks go to the game
        }

        void Fire(string op, double v) { var h = Command; if (h != null) h(op, v); }

        // ───────────── what it shows ─────────────

        /// <summary>The song as the shell knows it now.</summary>
        public void SetSong(MediaInfo x, bool music)
        {
            bool other = Model.Title != x.Title || Model.Artist != x.Artist;
            Model.Title = x.Title; Model.Artist = x.Artist; Model.Album = x.Album;
            Model.Playing = x.Playing; Model.Dur = x.Dur; Model.Music = music;
            Model.CanNext = x.CanNext || music; Model.CanPrev = x.CanPrev || music;
            posBase = x.Pos; posAt = x.At; rate = x.Rate;
            if (other) hudUntil = DateTime.UtcNow.AddSeconds(4);
            Apply();
        }

        public void SetLook(string look, bool ghost)
        {
            Model.Look = Array.IndexOf(MiniPaint.Looks, look) >= 0 ? look : "compact";
            Model.Ghost = ghost; Model.Hover = false; Model.Hot = -1;
            hudUntil = DateTime.UtcNow.AddSeconds(4); // so picking the arc shows it at once
            Apply();
        }

        /// <summary>Something changed: size, place, click-through and pace, then a fresh picture.</summary>
        public void Apply()
        {
            Now();
            if (transparent != Model.Passive) { transparent = Model.Passive; if (IsHandleCreated) UpdateStyles(); }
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
                case "hud": p = new Point(area.X + (area.Width - size.Width) / 2, area.Y + area.Height / 2 - (int)Math.Round(112 * scale)); break; // the arc's middle on the crosshair
                case "vinyl": p = new Point(area.Right - size.Width, area.Y + area.Height / 5); break;
                case "tab": p = new Point(area.X, area.Y + area.Height / 5); break;
                case "subs": p = new Point(area.X + (area.Width - size.Width) / 2, area.Bottom - size.Height - area.Height / 14); break;
                case "pulse": p = new Point(area.X, area.Bottom - size.Height); break;
                default: p = new Point(area.Right - size.Width - gap, area.Y + gap); break;
            }
            foreach (var part in (places ?? "").Split(';'))
            {
                int c = part.IndexOf(':'), k = part.IndexOf(',');
                int x, y;
                if (c <= 0 || k < c || part.Substring(0, c) != look || !int.TryParse(part.Substring(c + 1, k - c - 1), out x) || !int.TryParse(part.Substring(k + 1), out y)) continue;
                if (look == "vinyl" || look == "tab") x = p.X; // these stay on their edge
                if (look == "hud" || look == "pulse" || look == "subs") continue;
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

        string PlaceKey { get { return Model.Look == "expanded" ? "compact" : Model.Look; } } // one corner for both

        void Place()
        {
            if (moving) return;
            Model.Wide = Area.Width;
            var size = MiniPaint.Want(Model, Dpi);
            var at = Home(PlaceKey, size, Area, Dpi, Places);
            if (Model.Look == "island" && Model.Hover) at = new Point(Math.Max(Area.X, Math.Min(Area.Right - size.Width, Left + Width / 2 - size.Width / 2)), Top); // opens where it is
            var b = new Rectangle(at, size);
            if (b != Bounds) Bounds = b;
        }

        // ───────────── pace ─────────────

        void Pace()
        {
            bool still = Motion != "full";
            int ms = 250; // a clock and a line of text need no more
            if (Model.Look == "subs" && !still) ms = 66;
            else if (Model.Look == "vinyl" && !still) ms = 42;
            else if (Model.Look == "pulse" || Model.Look == "island" && !Model.Ghost && !still) ms = 80;
            else if (Model.Look == "hud" && DateTime.UtcNow < hudUntil) ms = 50;
            if (slow > 40) ms = Math.Max(ms, 160); // this PC draws it slowly: fewer pictures
            timer.Interval = ms;
            bool hud = Model.Look == "hud" && DateTime.UtcNow < hudUntil.AddMilliseconds(200);
            timer.Enabled = Visible && (Model.Playing && Model.Look != "hud" || hud || Model.Hover);
        }

        void Step()
        {
            if (!Visible || IsDisposed) return;
            Now();
            if (Model.Look == "vinyl" && Model.Playing && Motion == "full") Model.Spin = (Model.Spin + 200f * timer.Interval / 1000f) % 360; // 33 turns a minute
            if (Model.Look == "hud")
            {
                double left = (hudUntil - DateTime.UtcNow).TotalMilliseconds;
                Model.Fade = Motion == "off" ? (left > 0 ? 1 : 0) : Math.Max(0, Math.Min(1, left / 500));
                if (left < -200) timer.Stop();
            }
            if (Model.Hover && Model.Look == "island" && leftAt != DateTime.MinValue && (DateTime.UtcNow - leftAt).TotalMilliseconds > 350 && !Bounds.Contains(MousePosition))
            {
                leftAt = DateTime.MinValue; Model.Hover = false; Model.Hot = -1; Place(); Pace();
            }
            Model.ShowHint = Model.Ghost && Model.Hint.Length > 0 && DateTime.UtcNow < hudUntil;
            var key = Key();
            if (key == drawn) return;
            drawn = key;
            Redraw();
        }

        /// <summary>Everything the picture depends on: the same key means the same picture, so it isn't drawn again.</summary>
        string Key()
        {
            var m = Model;
            string k = m.Look + m.Ghost + m.ShowHint + m.Hover + m.Hot + m.Playing + m.Like + m.Repeat + m.LineAt + m.Title + "|" + (m.Cover != null ? m.Cover.GetHashCode() : 0) + "|" + m.C1.ToArgb() + Width + "x" + Height;
            if (m.Look == "vinyl") return k + m.Spin + (int)(m.Frac * 200);
            if (m.Look == "hud") return k + m.Fade.ToString("0.00");
            if (m.Look == "pulse") return k + (int)(m.Level * 40);
            if (m.Look == "subs") return k + (Motion == "full" ? (int)(m.Pos * 15) : 0);
            if (m.Look == "island") k += (int)(m.Level * 12);
            return k + (int)m.Pos;
        }

        protected override void Render(Graphics g, Size size)
        {
            var w = System.Diagnostics.Stopwatch.StartNew();
            zones = MiniPaint.Draw(g, Model, size, Dpi);
            frames++; drawTicks += w.ElapsedTicks;
            if (w.ElapsedMilliseconds > 14) { if (++slow == 41) Pace(); } else if (slow > 0 && slow <= 40) slow--;
        }

        /// <summary>For the log: how many pictures and how long one took.</summary>
        public string Cost { get { return frames + " pictures, " + (frames > 0 ? (drawTicks * 1000.0 / System.Diagnostics.Stopwatch.Frequency / frames).ToString("0.0", System.Globalization.CultureInfo.InvariantCulture) : "0") + " ms each" + (slow > 40 ? ", slowed down" : ""); } }

        public void SetLevel(double v)
        {
            Model.Level = v > Model.Level ? v : Model.Level * 0.7 + v * 0.3;
        }

        protected override void OnVisibleChanged(EventArgs e) { base.OnVisibleChanged(e); drawn = ""; if (Visible) { Place(); Pace(); } else timer.Stop(); }

        // ───────────── the mouse ─────────────

        int Hit(Point p) { for (int i = 0; i < zones.Count; i++) if (zones[i].R.Contains(p)) return i; return -1; }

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
            leftAt = DateTime.MinValue;
            if (Model.Look == "island" && !Model.Hover && !moving) { Model.Hover = true; Place(); Pace(); drawn = ""; Step(); }
        }

        protected override void OnMouseLeave(EventArgs e)
        {
            base.OnMouseLeave(e);
            leftAt = DateTime.UtcNow;
            if (Model.Hot != -1) { Model.Hot = -1; Step(); }
        }

        protected override void OnMouseDown(MouseEventArgs e)
        {
            base.OnMouseDown(e);
            if (e.Button != MouseButtons.Left) return;
            int h = Hit(e.Location);
            down = h >= 0 ? zones[h].Op : "";
            press = MousePosition; start = Location;
            if (down == "seek") Seek(e.Location);
        }

        protected override void OnMouseMove(MouseEventArgs e)
        {
            base.OnMouseMove(e);
            if (down == "seek") { Seek(e.Location); return; }
            if (down != null)
            {
                var at = MousePosition;
                int dx = at.X - press.X, dy = at.Y - press.Y;
                if (!moving && Math.Abs(dx) + Math.Abs(dy) > 5) { moving = true; down = ""; }
                if (moving) Location = new Point(Model.Look == "vinyl" || Model.Look == "tab" ? start.X : start.X + dx, start.Y + dy);
                return;
            }
            int h = Hit(e.Location);
            if (h == Model.Hot) return;
            Model.Hot = h;
            Cursor = h >= 0 ? Cursors.Hand : Cursors.Default;
            tip.SetToolTip(this, h >= 0 && zones[h].Tip.Length > 0 ? Lang.T(zones[h].Tip) : null);
            Step();
        }

        protected override void OnMouseUp(MouseEventArgs e)
        {
            base.OnMouseUp(e);
            if (e.Button == MouseButtons.Right) { Fire("menu", 0); return; }
            if (e.Button != MouseButtons.Left) return;
            string was = down; down = null;
            if (moving)
            {
                moving = false;
                var scr = Screen.FromPoint(new Point(Left + Width / 2, Top + Height / 2)).Bounds; // dragged to another screen: it lives there now
                Area = scr;
                int x = Left; if (Model.Look == "island" && Model.Hover) x += (Width - MiniPaint.Want(new MiniModel { Look = "island" }, Dpi).Width) / 2;
                Places = Remember(Places, PlaceKey, x - scr.X, Top - scr.Y);
                Place();
                var pc = PlacesChanged; if (pc != null) pc();
                return;
            }
            if (was == "seek") { Now(); Fire("seek", Model.Pos); return; }
            int h = Hit(e.Location);
            if (!string.IsNullOrEmpty(was) && h >= 0 && zones[h].Op == was) Fire(was, 0);
        }

        protected override void OnMouseDoubleClick(MouseEventArgs e)
        {
            base.OnMouseDoubleClick(e);
            if (e.Button == MouseButtons.Left && Hit(e.Location) < 0 && (Model.Look == "compact" || Model.Look == "expanded")) Fire("size", 0);
        }

        protected override void OnMouseWheel(MouseEventArgs e) { base.OnMouseWheel(e); Fire("volume", e.Delta > 0 ? 5 : -5); }

        protected override void Dispose(bool disposing) { if (disposing) { timer.Dispose(); tip.Dispose(); } base.Dispose(disposing); }
    }
}
