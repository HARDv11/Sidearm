using System;
using System.Collections.Generic;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Linq;

namespace Sidearm
{
    /// <summary>One song of YouTube Music's queue, as its page sent it.</summary>
    internal sealed class MiniSong { public string Title = "", By = "", Art = ""; public bool Now; public Image Pic, TintOf; public Color Tint; }

    /// <summary>How the pill looks and which buttons it holds. Everything here is a setting (Settings.pill…).</summary>
    internal sealed class PillStyle
    {
        public static readonly string[] Forms = { "caps", "line", "two" }, Tones = { "cover", "black", "mica" }, Seeks = { "bg", "line", "rim", "no" };
        /// <summary>What a card's row may hold; "play" can't be taken out.</summary>
        public static readonly string[] Keys = { "prev", "back10", "play", "next", "like", "shuffle", "repeat", "timer", "vol", "link", "ghost", "home" };
        public static readonly string[] Ends = { "back10", "play", "next", "eq", "time" };
        public const string Main0 = "prev,back10,play,next", More0 = "like,shuffle,repeat,timer,vol", End0 = "back10,eq";
        public const int MainMax = 5, MoreMax = 6;

        // the strip and the ear (MiniSlim.cs) use the same class with their own forms
        public static readonly string[] StripForms = { "tape", "kar", "row", "live", "one", "two", "edge" }, StripSeeks = { "bg", "line", "wave" }, StripTexts = { "name", "line", "both" }, Rounds = { "round", "soft", "no" };
        public static readonly string[] EarForms = { "part", "full", "half" }, EarOuts = { "card", "slim", "keys" }, EarSeeks = { "line", "fill", "no" }, EarIdles = { "stay", "dim", "hide" }, EarKeys = { "play", "back10", "next", "prev", "like" };
        public const string StripMain0 = "back10,play,next", StripMore0 = "prev,like,shuffle,repeat,timer,vol"; public const int SlimMore = 7;
        public string Text = "name", Round = "soft", Out = "slim", Idle = "stay"; public bool Time = true, Wind, Peek = true; public int Wide = 25;
        // the cassette (MiniTape.cs): its shell, label, what the window shows, its keys, and whether it can be heard
        public static readonly string[] CasForms = { "play", "cas", "deck" }, Shells = { "dark", "tint", "clear", "cream", "red", "mint", "sun" }, Labels = { "cover", "paper", "stripe" }, Wins = { "time", "left", "cnt", "no" }, CasKeys = Keys.Concat(new[] { "flip" }).ToArray();
        public const string CasMain0 = "prev,back10,play,next,vol,flip"; public const int CasTop = 7;
        public string Shell = "dark", Label = "cover", Win = "time"; public bool DarkKeys, Sound = true;
        // the subtitles (MiniSubs.cs): what keeps them readable, their color, font and side, how many rows, how a line fills, and what a pause shows
        public static readonly string[] SubForms = { "col", "kar", "word", "tit", "one" }, SubTones = { "sh", "dark", "mica", "neon" }, Inks = { "white", "cover" }, Fonts = { "bitter", "jost" }, Aligns = { "center", "start", "end" }, Gaps = { "dots", "name", "no" }, Hits = { "me", "game" }, SubKeys = { "prev", "back10", "play", "next", "list", "like", "shuffle", "repeat", "timer", "link", "home" };
        public const string SubsMain0 = "prev,back10,play,next,list"; public const int SubsBig = 180;
        public string Ink = "white", Font = "bitter", Align = "center", Gap = "dots"; public int Rows = 5; public bool Fill = true, Tr;
        // the compact player (MiniCompact.cs): its size in em when it's a tile, the ticket's paper, the click wheel's body and what its ring does, how many buttons a face of the cube has and whether a new song turns it
        public static readonly string[] CmpForms = { "tile", "show", "cube", "tick", "whl" }, Papers = { "cream", "tint", "dark" }, Bodies = { "tint", "white", "black", "clear" }, RingDoes = { "seek", "vol" }, CmpKeys = { "prev", "play", "next", "back10", "like", "shuffle", "repeat", "timer", "home", "link", "ghost" };
        public const string CmpMain0 = "prev,back10,play,next"; public static readonly string Cube0 = string.Join(",", CmpKeys);
        public string Paper = "cream", Body = "tint", RingDo = "seek"; public int Face = 6; public bool Turn = true; public float W = 23, H = 8.6f;
        /// <summary>The cube's order: every button is in it, the first ones are on its face, and the pause is always there.</summary>
        public static string CubeOrder(string s, int face)
        {
            var a = Parts(Clean(s, CmpKeys, 99)); a.AddRange(CmpKeys.Where(k => !a.Contains(k))); int i = a.IndexOf("play");
            if (i >= face) { a[i] = a[face - 1]; a[face - 1] = "play"; } return string.Join(",", a);
        }
        // the bookmark (MiniMark.cs): the notes' paper is Paper, what stands beside the runner is Say, the notes themselves are End, and Peek shows the tapes' names
        public static readonly string[] MarkForms = { "spine", "shelf", "rib", "note", "line" }, NotePapers = { "mix", "tint" }, Says = { "ten", "line", "no" }, Peeks = { "tips", "all" }, NoteKeys = { "play", "back10", "next", "prev", "like", "w", "q" };
        public const string Notes0 = "play,back10,next,w,q"; public string Say = "ten";
        // the arc (MiniArc.cs): Idle "fold" = only its cover when left alone, Time = the clock on the cover; around the crosshair its outline, what the right bracket shows and what's said under it
        public static readonly string[] ArcForms = { "name", "words", "queue", "dial", "aim" }, ArcTones = { "cover", "mica", "black", "none" }, ArcSeeks = { "line", "fat", "tick", "wave" }, ArcRests = { "full", "fold" }, Rims = { "br", "ring", "dots" }, Rights = { "vol", "part", "no" }, Caps = { "name", "words", "no" }, ArcKeys = { "prev", "back10", "play", "next", "like", "vol", "list", "shuffle", "repeat", "timer", "link", "home" };
        public const string ArcMain0 = "prev,back10,play,next,like"; public string Rim = "br", Side = "vol", Cap = "name";
        // the pulse (MiniPulse.cs): how the levels, the line and the cover's outline are drawn, the glow's side of the screen and when it's there, the needles' face (Body is their case), how strongly it all moves; Peek says a new song's name
        public static readonly string[] PulseForms = { "level", "line", "orb", "glow", "vu" }, Bars = { "bars", "dots", "hill" }, Wires = { "wave", "heart", "strings" }, Orbs = { "blob", "rays", "ring" }, PulseInks = { "cover", "white" }, Edges = { "b", "t", "l", "r" }, Whens = { "on", "new", "loud" }, Dials = { "cream", "black", "cover" }, Cases = { "dark", "wood", "cover" }, PulseKeys = { "prev", "back10", "play", "next", "like", "vol", "shuffle", "repeat", "timer", "link", "home" };
        public const string PulseMain0 = "prev,back10,play,next,like,vol"; public string Bar = "bars", Wire = "wave", Orb = "blob", When = "on", Dial = "cream"; public int Power = 60;
        public string[] Known = Keys; public int MainTop = MainMax;
        public string FirstMain = Main0, FirstMore = More0; public int MoreTop = MoreMax; // what Reset goes back to, and how many the second row holds
        public string Form = "caps", Tone = "cover", Seek = "bg";
        public bool Big, Edge, Line, Next = true;  // the cover to the card's edges; winding along the whole width; the sung line; what's next
        public List<string> End = Parts(End0), Main = Parts(Main0), More = Parts(More0);
        public int Size = 100;

        public static List<string> Parts(string s) { return (s ?? "").Split(',').Where(x => x.Length > 0).ToList(); }
        /// <summary>Only known names, each once, at most max.</summary>
        public static string Clean(string s, string[] known, int max) { return string.Join(",", Parts(s).Select(x => x.Trim()).Where(x => Array.IndexOf(known, x) >= 0).Distinct().Take(max)); }
        /// <summary>Both rows as they may be saved: nothing twice, the pause always there.</summary>
        public static void Fix(ref string main, ref string more, int top = MoreMax, int mainTop = MainMax, string[] known = null)
        {
            main = Clean(main, known ?? Keys, mainTop);
            var a = Parts(main); var b = Parts(Clean(more, known ?? Keys, 99)).Where(x => !a.Contains(x)).Take(top).ToList();
            if (!a.Contains("play") && !b.Contains("play")) { if (a.Count >= mainTop) a.RemoveAt(a.Count - 1); a.Insert(a.Count / 2, "play"); }
            main = string.Join(",", a); more = string.Join(",", b);
        }
        public string Key { get { return Rim + Side + Cap + Bar + Wire + Orb + When + Dial + Power + Say + Paper + Body + RingDo + Face + Turn + W + "x" + H + Ink + Font + Align + Gap + Rows + Fill + Tr + Shell + Label + Win + DarkKeys + Sound + Text + Round + Out + Idle + Time + Wind + Peek + Wide + Form + Tone + Seek + Big + Edge + Line + Next + Size + string.Join(",", End) + "/" + string.Join(",", Main) + "/" + string.Join(",", More); } }
    }

    internal sealed partial class MiniModel
    {
        public PillStyle Pill = new PillStyle();
        public int Ph, PhWas;                      // the pill: 0 closed, 1 the card, 2 with lyrics and the queue; and where it's coming from
        public float PillK = 1;                    // how far it has got, 0-1
        public float WideK;                        // a new song: it widens for a moment and names the artist
        public bool PillUp;                        // in the lower half of the screen it grows upward
        public bool Edit, VolOpen; public string Tab = "words";
        public string Drag = ""; public PointF DragAt; public bool DragOut; // a button in the hand while editing
        public string Bub = ""; public PointF BubAt;    // the white note by the finger: a time, "−20 s", the volume
        public float ScrollY, WordsY = -1;         // the queue's scroll and the lyrics', in em
        public int SortFrom = -1, SortTo = -1; public float SortY; // a song in the hand
        public float DotX;                         // the second drop, pulled sideways
        public int Sleep;                          // the sleep timer, in minutes; 0 = off
        public List<MiniSong> Queue = new List<MiniSong>();
        public bool List; public float ListK; public PointF ListAt; // the record's queue: open, how far, and where from the record's upper left
        public int QueueAt;                        // counts up when the queue or one of its pictures changes
        public Bitmap Back; public int BackAt;     // the game behind it, blurred (mica)
        public bool CanUndo;
    }

    /// <summary>
    /// 1.0: the pill, Knight's pick of 25 December (mockups/pill.html): one player in three phases. Closed it's a capsule you can wind by
    /// pulling sideways; open it's a compact card; pulled further it has the lyrics and the queue. The card's buttons are moved, taken
    /// out and put back on the pill itself. All lengths are in em, 16 px at 100 %.
    /// </summary>
    internal static partial class MiniPaint
    {
        internal const float PillH = 2.9f, CardW = 25, FullH = 24.5f, PadEm = 0.2f;
        internal static float Em(MiniModel m, double scale) { return (float)(16 * scale * m.Pill.Size / 100); }

        internal static float EndW(MiniModel m) { float w = 0; foreach (var k in m.Pill.End) w += k == "eq" ? 1.9f : k == "time" ? 3 : 2.4f; return w; }
        /// <summary>The capsule's width; the second drop beside it isn't in it.</summary>
        internal static float PillW(MiniModel m) { return (m.Pill.Form == "line" ? 18.5f : 12 + 6.5f * m.WideK) + EndW(m); }
        const float DotW = 3.3f;
        internal static float PillAll(MiniModel m) { return PillW(m) + (m.Pill.Form == "two" ? DotW : 0); }
        static float CoverEm(MiniModel m, int ph) { return 5.75f + (m.Pill.Line && ph < 2 ? 1.35f : 0); }
        static bool Second(MiniModel m) { return m.Pill.More.Count > 0 || m.Edit; }
        static float BarY(MiniModel m, int ph) { return (m.Pill.Big ? 1 : 0.7f) + CoverEm(m, ph); }
        static float HeadH(MiniModel m, int ph) { return BarY(m, ph) + (m.Pill.Edge ? 0.9f : 1.5f); }
        static float CardH(MiniModel m) { return HeadH(m, 1) + (Second(m) ? m.Edit ? 2.9f : 2.5f : 0) + (m.Edit ? 0.3f : m.Pill.Next ? 2.1f : 1.4f); }
        /// <summary>Phase's size in em.</summary>
        internal static SizeF PhaseSize(MiniModel m, int ph) { return ph == 0 ? new SizeF(PillW(m), PillH) : new SizeF(CardW, ph == 1 ? CardH(m) : FullH); }
        static float Ease(float k) { k = 1 - Math.Max(0, Math.Min(1, k)); return 1 - k * k * k; }

        /// <summary>Where the pill's shape is in its window right now, in pixels. The closed capsule's own corner is m.PillX, m.PillY (at 100 % of the screen's scale).</summary>
        internal static RectangleF PillRect(MiniModel m, Size win, double scale) { return m.Look != "island" ? SlimRect(m, win, scale) : Mix(PhaseRect(m, m.PhWas, win, scale), PhaseRect(m, m.Ph, win, scale), Ease(m.PillK)); }
        static RectangleF PhaseRect(MiniModel m, int ph, Size win, double scale)
        {
            float e = Em(m, scale), x = m.PillX * (float)scale, y = m.PillY * (float)scale, baseW = (PillAll(m) - 6.5f * (m.Pill.Form == "line" ? 0 : m.WideK)) * e;
            var z = PhaseSize(m, ph); float w = z.Width * e, h = z.Height * e, pad = PadEm * e;
            float left = Math.Max(pad, Math.Min(win.Width - (ph == 0 ? PillAll(m) * e : w) - pad, x + baseW / 2 - (ph == 0 ? PillAll(m) * e : w) / 2));
            float all = h + (ph == 1 && m.Edit ? ShelfH(m) * e : 0); // the shelf hangs under the card
            float top = m.PillUp ? y + PillH * e - all : y;
            return new RectangleF(left, Math.Max(pad, Math.Min(win.Height - all - pad, top)), w, h);
        }

        internal static Size PillWindow(MiniModel m, double scale)
        {
            if (m.Look != "island") return SlimWindow(m, scale);
            float e = Em(m, scale); return new Size((int)Math.Ceiling((CardW + 2 * PadEm) * e), (int)Math.Ceiling((FullH + 2 * PadEm) * e));
        }

        // ───────────── the look ─────────────

        static void PillLook(Graphics g, MiniModel m, List<MiniZone> z, Size win, float s)
        {
            float e = Em(m, s), k = Ease(m.PillK); var r = PillRect(m, win, s); bool still = m.PillK >= 1;
            float open = Mix(m.PhWas > 0 ? 1 : 0, m.Ph > 0 ? 1 : 0, k);
            float cw = Mix(CoverEm(m, Math.Max(1, m.PhWas)), CoverEm(m, Math.Max(1, m.Ph)), k);
            PillBack(g, m, win, r, Mix(PillH / 2, 1.6f, open) * e, open, e);
            // the cover travels from the capsule into the card
            var small = new RectangleF(r.X + 0.38f * e, r.Y + 0.38f * e, 2.15f * e, 2.15f * e);
            var big = m.Pill.Big ? new RectangleF(r.X, r.Y, (cw + 1) * e, (cw + 1) * e) : new RectangleF(r.X + 0.8f * e, r.Y + 0.7f * e, cw * e, cw * e);
            var cr = Mix(small, big, open);
            if (m.Pill.Big && open > 0.02f) CornerCover(g, m, cr, Mix(1.07f, 1.6f, open) * e, open, (cw + 1) * e);
            else Cover(g, m, cr, Mix(1.07f, 0.7f, open) * e, still ? 0 : cw * e);

            if (open < 0.45f)
            {
                see = 1 - open / 0.45f;
                if (m.Pill.Form == "two") Dot(g, m, z, r, e, open);
                Closed(g, m, z, r, e, see);
                see = 1;
            }
            if (open > 0.4f)
            {
                see = Math.Min(1, (open - 0.4f) / 0.6f);
                var keep = g.Save(); if (!still) g.SetClip(r);
                Head(g, m, z, r, e, cw, still);
                float two = Mix(m.PhWas == 2 ? 1 : 0, m.Ph == 2 ? 1 : 0, k), was = see;
                if (two < 0.5f) { see = was * (1 - two * 2); Lower(g, m, z, r, e); }
                if (two > 0.3f) { see = was * Math.Min(1, (two - 0.3f) / 0.7f); Pages(g, m, z, r, e, still); }
                g.Restore(keep); see = 1;
                if (m.Edit && m.Ph == 1 && still) Shelf(g, m, z, new RectangleF(r.X, r.Bottom + 0.4f * e, r.Width, (ShelfH(m) - 0.4f) * e), e);
                if (still && !m.Edit) z.Add(new MiniZone { R = new RectangleF(r.Right - 1.5f * e, r.Bottom - 1.5f * e, 1.5f * e, 1.5f * e), Op = "size", Tip = "Pull to resize" });
                if (still && !m.Edit && m.Over) Grip3(g, r, e);
                if (!still) z.Clear();
            }
            z.Add(new MiniZone { R = r, Op = "pill", Tip = "" });
            if (m.Drag.Length > 0) InHand(g, m, e);
            if (m.Bub.Length > 0) Note(g, m, win, e);
        }

        static void Grip3(Graphics g, RectangleF r, float e)
        {
            using (var pen = new Pen(Color.FromArgb(150, W), 0.12f * e) { StartCap = LineCap.Round, EndCap = LineCap.Round })
                g.DrawArc(pen, r.Right - 1.75f * e, r.Bottom - 1.75f * e, 1.4f * e, 1.4f * e, 12, 66);
        }

        static void PillBack(Graphics g, MiniModel m, Size win, RectangleF r, float rad, float open, float e)
        {
            using (var p = Round(r, rad))
            {
                Pane(g, m, win, p, r, (int)(30 + 40 * open));
                if (m.Pill.Seek == "bg" && open < 0.4f && m.Dur > 0)
                {
                    // what's been played, as the capsule's own filling: one brush with a hard step, so its round ends stay smooth
                    float x = 2.7f * e + (float)m.Frac * (r.Width - 2.7f * e), at = Math.Max(0.001f, Math.Min(0.998f, x / r.Width)); int a = (int)(178 * (1 - open / 0.4f));
                    using (var b = new LinearGradientBrush(new RectangleF(r.X - 1, r.Y, r.Width + 2, r.Height), Color.Black, Color.Black, 0f))
                    {
                        b.InterpolationColors = new ColorBlend { Colors = new[] { A(a, Shade(m.C1)), A(a * 3 / 4, Shade(m.C1)), A(0, m.C1), A(0, m.C1) }, Positions = new[] { 0, at, Math.Min(0.999f, at + 0.0008f), 1f } };
                        g.FillPath(b, p);
                    }
                    float d = Math.Max(0, Math.Max(rad - x, x - (r.Width - rad))), half = (float)Math.Sqrt(Math.Max(0, rad * rad - d * d));
                    using (var pen = new Pen(A((int)(255 * (1 - open / 0.4f)), W), Math.Max(1.5f, 0.12f * e))) if (half > 1) g.DrawLine(pen, r.X + x, r.Y + rad - half, r.X + x, r.Y + rad + half);
                }
                using (var pen = new Pen(Color.FromArgb(38, W), Math.Max(1, e / 16))) g.DrawPath(pen, p);
            }
        }
        /// <summary>What a player lies on: the cover blurred, black, or the game behind it; dark = how much it is darkened.</summary>
        static void Pane(Graphics g, MiniModel m, Size win, GraphicsPath p, RectangleF r, int dark)
        {
            Bitmap pic = m.Pill.Tone == "mica" && m.Back != null ? m.Back : m.Pill.Tone != "black" && m.Cover != null ? Soft(m.Cover) : null;
            using (var b = new SolidBrush(Color.FromArgb(5, 5, 6))) g.FillPath(b, p);
            if (pic != null)
            {
                var on = pic == m.Back ? new RectangleF(0, 0, win.Width, win.Height) : r; // the game's picture lies where the game is
                float kx = on.Width / pic.Width, ky = on.Height / pic.Height; if (pic != m.Back) kx = ky = Math.Max(kx, ky);
                using (var b = new TextureBrush(pic, WrapMode.TileFlipXY)) { b.TranslateTransform(on.X + (on.Width - pic.Width * kx) / 2, on.Y + (on.Height - pic.Height * ky) / 2); b.ScaleTransform(kx, ky); g.FillPath(b, p); }
                using (var b = new SolidBrush(Color.FromArgb(pic == m.Back ? 84 : dark, 14, 14, 20))) g.FillPath(b, p);
            }
        }
        /// <summary>The cover's color, never so light that white words get lost on it.</summary>
        static Color Shade(Color c) { float l = c.R * 0.3f + c.G * 0.59f + c.B * 0.11f, k = l > 120 ? 120 / l : 1; return Color.FromArgb((int)(c.R * k), (int)(c.G * k), (int)(c.B * k)); }

        /// <summary>The cover in the card's corner: rounded only where the card is.</summary>
        static void CornerCover(Graphics g, MiniModel m, RectangleF r, float rad, float open, float made)
        {
            using (var p = new GraphicsPath())
            {
                float d = Math.Min(rad * 2, r.Width), o = Math.Max(1, d * (1 - open)); // the right corners straighten as it opens
                p.AddArc(r.X, r.Y, d, d, 180, 90); p.AddArc(r.Right - o, r.Y, o, o, 270, 90); p.AddArc(r.Right - o, r.Bottom - o, o, o, 0, 90); p.AddArc(r.X, r.Bottom - o, o, o, 90, 90); p.CloseFigure();
                if (m.Cover == null) { using (var b = new LinearGradientBrush(RectangleF.Inflate(r, 1, 1), m.C1, m.C2, 50f)) g.FillPath(b, p); return; }
                int px = (int)Math.Ceiling(made);
                using (var b = new TextureBrush(CoverAt(m.Cover, px), WrapMode.TileFlipXY)) { b.TranslateTransform(r.X, r.Y); b.ScaleTransform(r.Width / px, r.Height / px); g.FillPath(b, p); }
            }
        }

        // ───────────── closed ─────────────

        static void Closed(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e, float alpha)
        {
            z.Add(new MiniZone { R = new RectangleF(r.X, r.Y, 2.8f * e, r.Height), Op = "cover", Tip = "Drag to move" });
            float x = r.Right - 0.7f * e;
            for (int i = m.Pill.End.Count - 1; i >= 0; i--)
            {
                string k = m.Pill.End[i];
                if (k == "eq") { x -= 1.7f * e; Bars(g, m, x + 0.1f * e, r.Y + r.Height / 2, 1.2f * e, e / 16, 4); x -= 0.2f * e; }
                else if (k == "time") { x -= 2.9f * e; Text(g, "-" + Time(m.Dur - m.Pos), 'l', 0.86f * e, FontStyle.Regular, Soft1, new RectangleF(x, r.Y, 2.8f * e, r.Height), StringAlignment.Far); x -= 0.1f * e; }
                else { x -= 2.4f * e; Key1(g, m, z, k, x + 1.3f * e, r.Y + r.Height / 2, 2.3f * e, e); }
            }
            float tx = r.X + 2.95f * e, y = r.Y - (m.Pill.Seek == "line" ? 0.14f * e : 0); var tr = new RectangleF(tx, y, x - tx - 0.2f * e, r.Height);
            string line = m.Line(m.LineAt);
            if (m.Pill.Form == "line" && line.Length > 0) Text(g, line, 't', 0.94f * e, FontStyle.Regular, W, tr);
            else
            {
                Text(g, m.Title, 't', 0.94f * e, FontStyle.Bold, W, tr);
                float w = Wide(m.Title, 't', 0.94f * e, FontStyle.Bold);
                if (m.WideK > 0.3f && m.Pill.Form != "line" && w < tr.Width - 2 * e) { float was = see; see *= (m.WideK - 0.3f) / 0.7f; Text(g, " \u00B7 " + m.Artist, 't', 0.94f * e, FontStyle.Regular, Soft1, new RectangleF(tr.X + w, tr.Y, tr.Width - w, tr.Height)); see = was; }
            }
            if (m.Pill.Seek == "line") Bar(g, m, new RectangleF(tx, r.Bottom - 0.5f * e, r.Width - 4.3f * e, 0.2f * e), m.C3, Color.FromArgb(66, W));
            if (m.Pill.Seek == "rim" && m.Dur > 0) Rim(g, RectangleF.Inflate(r, -0.1f * e, -0.1f * e), (float)m.Frac, m.C3, e);
        }

        /// <summary>The song's way around the capsule, from the middle of its top.</summary>
        static void Rim(Graphics g, RectangleF r, float f, Color c, float e)
        {
            float rad = r.Height / 2, flat = r.Width - 2 * rad, all = 2 * flat + 2 * (float)Math.PI * rad, left = f * all, cx = r.X + r.Width / 2;
            using (var p = Round(r, rad)) using (var pen = new Pen(D(56, W), 0.17f * e)) g.DrawPath(pen, p);
            using (var p = new GraphicsPath())
            {
                Action<float, float, float, float> line = (x1, y1, x2, y2) => { float n = Math.Abs(x2 - x1); if (left <= 0 || n <= 0) return; float t = Math.Min(1, left / n); p.AddLine(x1, y1, x1 + (x2 - x1) * t, y2); left -= n; };
                Action<float, float> arc = (x, from) => { float n = (float)Math.PI * rad; if (left <= 0) return; p.AddArc(x, r.Y, 2 * rad, 2 * rad, from, 180 * Math.Min(1, left / n)); left -= n; };
                line(cx, r.Y, r.Right - rad, r.Y); arc(r.Right - 2 * rad, 270); line(r.Right - rad, r.Bottom, r.X + rad, r.Bottom); arc(r.X, 90); line(r.X + rad, r.Y, cx, r.Y);
                if (p.PointCount > 1) using (var pen = new Pen(D(255, c), 0.19f * e) { StartCap = LineCap.Round, EndCap = LineCap.Round }) g.DrawPath(pen, p);
            }
        }

        /// <summary>The second drop: pause on a click, the previous or next song on a pull to the side, and a ring for how far the song is.</summary>
        static void Dot(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e, float open)
        {
            float d = PillH * e * (1 - open), cx = r.Right + (0.4f + PillH / 2) * e + m.DotX, cy = r.Y + PillH / 2 * e; var c = new RectangleF(cx - d / 2, cy - d / 2, d, d);
            if (d < 4) return;
            using (var b = new SolidBrush(D(m.Hot == z.Count ? 255 : 240, m.Hot == z.Count ? Color.FromArgb(44, 44, 52) : Color.FromArgb(8, 8, 10)))) g.FillEllipse(b, c);
            var ring = RectangleF.Inflate(c, -0.14f * e, -0.14f * e);
            if (ring.Width > 4) { using (var pen = new Pen(D(50, W), 0.17f * e)) g.DrawEllipse(pen, ring); if (m.Frac > 0.002) using (var pen = new Pen(D(255, m.C3), 0.17f * e)) g.DrawArc(pen, ring, -90, (float)(360 * m.Frac)); }
            Icon(g, m.Playing ? "pause" : "play", new RectangleF(cx - 0.65f * e, cy - 0.65f * e, 1.3f * e, 1.3f * e), W);
            z.Add(new MiniZone { R = c, Op = "dot", Tip = "Click: play or pause. Pull sideways: previous or next" });
        }

        // ───────────── the card ─────────────

        internal static string TipOf(string k)
        {
            switch (k) { case "prev": return "Previous"; case "next": return "Next"; case "play": return "Play or pause"; case "back10": return "10 seconds back"; case "flip": return "The other side: lyrics and the queue"; case "like": return "Like"; case "shuffle": return "Shuffle"; case "repeat": return "Repeat"; case "timer": return "Sleep timer"; case "vol": return "Volume"; case "list": return "The queue"; case "link": return "Copy the song's link"; case "ghost": return "Ghost: only the words, clicks go to the game"; default: return "Back to Sidearm"; }
        }
        static bool Works(MiniModel m, string k) { return k == "prev" ? m.CanPrev : k == "next" ? m.CanNext : k == "like" || k == "shuffle" || k == "repeat" ? m.Music : k != "back10" || m.Dur > 0; }
        static void KeyIcon(Graphics g, MiniModel m, string k, float cx, float cy, float size, Color c)
        {
            Icon(g, k == "play" ? m.Playing ? "pause" : "play" : k == "vol" ? "volume" : k == "home" ? "back" : k, new RectangleF(cx - size / 2, cy - size / 2, size, size), c);
            if (k == "back10") Text(g, "10", 'l', size * 0.36f, FontStyle.Bold, c, new RectangleF(cx - size, cy - size * 0.44f, size * 2, size), StringAlignment.Center);
            if (k == "repeat" && m.Repeat == "ONE") Text(g, "1", 'l', size * 0.4f, FontStyle.Bold, c, new RectangleF(cx - size, cy - size / 2, size * 2, size), StringAlignment.Center);
        }
        /// <summary>One of the card's or the capsule's buttons, around a middle.</summary>
        static void Key1(Graphics g, MiniModel m, List<MiniZone> z, string k, float cx, float cy, float d, float e, bool solid = false)
        {
            var r = new RectangleF(cx - d / 2, cy - d / 2, d, d); bool hot = m.Hot == z.Count, lit = k == "like" && m.Like || k == "repeat" && m.Repeat != "NONE" && m.Repeat != "" || k == "timer" && m.Sleep > 0 || k == "vol" && m.VolOpen || k == "list" && m.Ph == 2, held = m.Drag == k;
            float was = see; if (held) see *= 0.25f;
            if (solid) using (var b = new SolidBrush(D(255, hot ? Color.FromArgb(0xE2, 0xE2, 0xE2) : W))) g.FillEllipse(b, r);
            else if (hot || lit) using (var b = new SolidBrush(D(hot ? 56 : 30, W))) g.FillEllipse(b, r);
            float ic = k == "play" ? d * 0.56f : k == "back10" ? Math.Min(1.8f * e, d * 0.74f) : Math.Min(1.55f * e, d * 0.62f);
            KeyIcon(g, m, k, cx, cy, ic, solid ? Color.FromArgb(0x11, 0x14, 0x16) : !Works(m, k) ? Off : lit ? m.C3 : W);
            if (m.Edit && k != "play" && !held)
            {
                float q = 1.05f * e, bx = r.Right - q * 0.8f, by = r.Y - q * 0.1f;
                using (var b = new SolidBrush(D(255, W))) g.FillEllipse(b, bx, by, q, q);
                Icon(g, "close", new RectangleF(bx + q * 0.2f, by + q * 0.2f, q * 0.6f, q * 0.6f), Color.FromArgb(0x11, 0x14, 0x16));
            }
            see = was;
            z.Add(new MiniZone { R = r, Op = "k:" + k, Tip = m.Edit ? k == "play" ? "" : "Click to take it out, drag to move it" : TipOf(k) });
        }

        static RectangleF MainRow(MiniModel m, RectangleF r, float e, float cw) { float x = r.X + (m.Pill.Big ? cw + 1.4f : cw + 1.2f) * e; return new RectangleF(x, r.Y + (0.7f + cw - 2.85f) * e, r.Right - 0.5f * e - x, 2.9f * e); }
        static RectangleF MoreRow(MiniModel m, RectangleF r, float e) { return new RectangleF(r.X + 0.6f * e, r.Y + (HeadH(m, 1) + (m.Edit ? 0.25f : 0)) * e, r.Width - 1.2f * e, 2.5f * e); }
        /// <summary>Which row the pointer is over, and the place in it a button would take; null outside both.</summary>
        internal static Tuple<bool, int> DropAt(MiniModel m, Size win, double scale, PointF p, string held)
        {
            float e = Em(m, scale); var r = PillRect(m, win, scale);
            if (m.Look != "island")
            {
                if (m.Look == "compact" && m.Pill.Form == "cube") { int cell = CubeCell(m, CmpBody(m, scale), e, p); return cell < 0 ? null : Tuple.Create(true, cell); }
                var on = m.Look == "compact" ? CmpKeys(m, CmpBody(m, scale), e) : m.Look == "tab" ? MarkKeys(m, win, scale) : m.Look == "subs" ? SubKeys(m, win, scale) : SlimRow(m, r, e); var xt = XtOf(m, r, e); bool top = !HasMore(m) || Math.Abs(p.Y - on.Y - on.Height / 2) < Math.Abs(p.Y - xt.Y - xt.Height / 2); var at1 = top ? on : xt;
                if (p.X < at1.X - 2 * e || p.X > at1.Right + 2 * e || p.Y < at1.Y - 1.4f * e || p.Y > at1.Bottom + 1.4f * e) return null;
                int n = (top ? SlimMain(m) : m.Pill.More).Count(x => x != held); return Tuple.Create(top, Math.Max(0, Math.Min(n, (int)Math.Round((p.X - at1.X) / at1.Width * n))));
            }
            var a = MainRow(m, r, e, CoverEm(m, 1)); var b = MoreRow(m, r, e);
            bool main = p.Y < (a.Bottom + b.Y) / 2; var row = main ? a : b;
            if (p.X < r.X - e || p.X > r.Right + e || p.Y < r.Y - e || p.Y > b.Bottom + 1.2f * e) return null;
            var list = (main ? m.Pill.Main : m.Pill.More).Where(x => x != held).ToList(); int at = 0;
            if (list.Count > 0) at = (int)Math.Round((p.X - row.X) / row.Width * list.Count);
            return Tuple.Create(main, Math.Max(0, Math.Min(list.Count, at)));
        }

        static void Row(Graphics g, MiniModel m, List<MiniZone> z, List<string> keys, RectangleF r, float e, bool main)
        {
            float cy = r.Y + r.Height / 2;
            if (m.Edit)
            {
                using (var p = Round(r, 0.7f * e)) using (var pen = new Pen(D(140, W), Math.Max(1, 0.09f * e)) { DashStyle = DashStyle.Dash }) g.DrawPath(pen, p);
                if (keys.Count == 0) Text(g, Lang.T("Drag a button here"), 't', 0.875f * e, FontStyle.Regular, Soft1, r, StringAlignment.Center);
            }
            if (m.VolOpen && keys.Contains("vol") && !m.Edit)
            {
                Key1(g, m, z, "vol", r.X + 1.3f * e, cy, 2.4f * e, e);
                var b = new RectangleF(r.X + 3.2f * e, cy - 0.17f * e, r.Width - 6 * e, 0.34f * e); float v = Math.Max(0, m.Volume) / 100f, kn = 0.5f * e;
                using (var p = Round(b, b.Height / 2)) using (var q = new SolidBrush(D(66, W))) g.FillPath(q, p);
                if (v > 0.02f) using (var p = Round(new RectangleF(b.X, b.Y, b.Width * v, b.Height), b.Height / 2)) using (var q = new SolidBrush(D(255, W))) g.FillPath(q, p);
                using (var q = new SolidBrush(D(255, W))) g.FillEllipse(q, b.X + b.Width * v - kn, cy - kn, 2 * kn, 2 * kn);
                Text(g, Math.Max(0, m.Volume).ToString(), 'l', 0.9f * e, FontStyle.Regular, Soft1, new RectangleF(b.Right + 0.4f * e, r.Y, 2.2f * e, r.Height), StringAlignment.Far);
                z.Add(new MiniZone { R = new RectangleF(b.X, r.Y, b.Width, r.Height), Op = "vol", Tip = "" });
                return;
            }
            float d = main ? 2.6f * e : 2.4f * e, step = keys.Count > 1 ? (r.Width - d - 0.2f * e) / (keys.Count - 1) : 0;
            for (int i = 0; i < keys.Count; i++) { bool play = keys[i] == "play"; Key1(g, m, z, keys[i], keys.Count == 1 ? r.X + r.Width / 2 : r.X + d / 2 + 0.1f * e + i * step, cy, play ? main ? 2.8f * e : 2.3f * e : d, e, play); }
        }

        /// <summary>The name, the main buttons and the way through the song: the same in both open phases.</summary>
        static void Head(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e, float cw, bool still)
        {
            int ph = m.Ph == 0 ? m.PhWas : m.Ph; float x = r.X + (m.Pill.Big ? cw + 1.8f : cw + 1.6f) * e, w = r.Right - 0.8f * e - x;
            z.Add(new MiniZone { R = m.Pill.Big ? new RectangleF(r.X, r.Y, (cw + 1) * e, (cw + 1) * e) : new RectangleF(r.X + 0.8f * e, r.Y + 0.7f * e, cw * e, cw * e), Op = "cover", Tip = "Drag to move" });
            Text(g, m.Title, 't', 1.15f * e, FontStyle.Bold, W, new RectangleF(x, r.Y + 0.6f * e, w, 1.5f * e));
            float tw = m.Pill.Edge ? 3 * e : 0;
            Text(g, m.Artist, 't', 0.875f * e, FontStyle.Regular, Soft1, new RectangleF(x, r.Y + 2.02f * e, w - tw, 1.15f * e));
            if (m.Pill.Edge) Text(g, "-" + Time(m.Dur - m.Pos), 'l', 0.8f * e, FontStyle.Regular, Soft1, new RectangleF(r.Right - 3.8f * e, r.Y + 2.02f * e, 3 * e, 1.15f * e), StringAlignment.Far);
            if (m.Pill.Line && ph == 1) Text(g, m.Line(m.LineAt), 't', 0.875f * e, FontStyle.Italic, W, new RectangleF(x, r.Y + 3.2f * e, w, 1.2f * e));
            Row(g, m, z, m.Pill.Main, MainRow(m, r, e, cw), e, true);
            float was = see; if (m.Edit) see *= 0.4f;
            float y = r.Y + (cw + (m.Pill.Big ? 1 : 0.7f)) * e; RectangleF b;
            if (m.Pill.Edge)
            {
                b = new RectangleF(r.X, y, r.Width, 0.32f * e);
                using (var q = new SolidBrush(D(66, W))) g.FillRectangle(q, b);
                using (var q = new SolidBrush(D(255, W))) { g.FillRectangle(q, b.X, b.Y, (float)(b.Width * m.Frac), b.Height); if (m.Over) g.FillRectangle(q, b.X + (float)(b.Width * m.Frac) - 0.14f * e, b.Y - 0.2f * e, 0.28f * e, b.Height + 0.4f * e); }
            }
            else
            {
                Text(g, Time(m.Pos), 'l', 0.8f * e, FontStyle.Regular, Soft1, new RectangleF(r.X + 0.8f * e, y, 3 * e, 1.5f * e));
                Text(g, Time(m.Dur), 'l', 0.8f * e, FontStyle.Regular, Soft1, new RectangleF(r.Right - 3.8f * e, y, 3 * e, 1.5f * e), StringAlignment.Far);
                float side = m.Dur >= 3600 ? 4 * e : 3.3f * e;
                b = new RectangleF(r.X + side, y + 0.62f * e, r.Width - 2 * side, 0.26f * e);
                Bar(g, m, b, W, Color.FromArgb(66, W), true);
            }
            see = was;
            if (!m.Edit) z.Add(new MiniZone { R = new RectangleF(b.X, y - (m.Pill.Edge ? 0.3f : 0) * e, b.Width, (m.Pill.Edge ? 1.1f : 1.5f) * e), Op = "seek", Tip = "" });
        }

        static void Lower(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e)
        {
            if (Second(m)) Row(g, m, z, m.Pill.More, MoreRow(m, r, e), e, false);
            if (m.Edit) return;
            float h = m.Pill.Next ? 2.1f : 1.4f, y = r.Y + (HeadH(m, 1) + (Second(m) ? 2.5f : 0)) * e; var line = new RectangleF(r.X, y, r.Width, h * e);
            bool hot = m.Hot == z.Count;
            if (m.Pill.Next)
            {
                using (var pen = new Pen(D(36, W), Math.Max(1, e / 16))) g.DrawLine(pen, r.X, y, r.Right, y);
                string n = m.Next.Length > 0 ? Lang.T("Next:") + " " + m.Next : m.Music || m.Lines.Count > 0 ? Lang.T("Lyrics and the queue") : "";
                Text(g, n, 't', 0.875f * e, FontStyle.Regular, hot ? W : Soft1, new RectangleF(r.X + 0.9f * e, y, r.Width - 4.6f * e, line.Height));
            }
            float cx = m.Pill.Next ? r.Right - 2.5f * e : r.X + r.Width / 2;
            Icon(g, m.PillUp ? "up" : "down", new RectangleF(cx - 0.65f * e, y + line.Height / 2 - 0.65f * e, 1.3f * e, 1.3f * e), hot ? W : Soft1);
            z.Add(new MiniZone { R = new RectangleF(line.X, line.Y, line.Width - 1.5f * e, line.Height), Op = "more", Tip = "Lyrics and the queue" });
        }

        // ───────────── lyrics and the queue ─────────────

        internal const float RowEm = 3.3f, LineEm = 2.15f;
        static RectangleF PageRect(MiniModel m, RectangleF r, float e) { float y = r.Y + (HeadH(m, 2) + 3.2f) * e; return new RectangleF(r.X, y, r.Width, r.Bottom - 0.4f * e - y); }
        internal static float PageEm(MiniModel m) { return m.Look != "island" ? SlimPageEm(m) : FullH - HeadH(m, 2) - 3.6f; }

        static void Pages(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e, bool still)
        {
            Tabs(g, m, z, new RectangleF(r.X, r.Y + (HeadH(m, 2) + 0.2f) * e, r.Width, 3 * e), e);
            Page(g, m, z, PageRect(m, r, e), e);
        }
        static void Page(Graphics g, MiniModel m, List<MiniZone> z, RectangleF page, float e)
        {
            if (page.Height < 2) return;
            var keep = g.Save(); g.SetClip(page, CombineMode.Intersect);
            if (m.Tab == "words") Words(g, m, z, page, e); else Songs(g, m, z, page, e);
            g.Restore(keep);
        }
        static void Tabs(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e)
        {
            float y = r.Y, w = (r.Width - 4.6f * e) / 2;
            using (var pen = new Pen(D(36, InkA), Math.Max(1, e / 16))) g.DrawLine(pen, r.X, y, r.Right, y);
            for (int i = 0; i < 2; i++)
            {
                string id = i == 0 ? "words" : "queue"; var t = new RectangleF(r.X + 0.6f * e + i * (w + 0.3f * e), y + 0.35f * e, w, 2.3f * e); bool on = m.Tab == id;
                if (on || m.Hot == z.Count) using (var p = Round(t, 0.7f * e)) using (var b = new SolidBrush(D(on ? 40 : 20, InkA))) g.FillPath(b, p);
                Text(g, Lang.T(i == 0 ? "Lyrics" : "Up next"), 't', 0.95f * e, on ? FontStyle.Bold : FontStyle.Regular, on ? InkA : InkB, t, StringAlignment.Center);
                z.Add(new MiniZone { R = t, Op = "tab:" + id, Tip = "" });
            }
            float ux = r.Right - 1.9f * e, uy = y + 1.5f * e;
            if (m.Hot == z.Count) using (var b = new SolidBrush(D(56, InkA))) g.FillEllipse(b, ux - 1.2f * e, uy - 1.2f * e, 2.4f * e, 2.4f * e);
            Icon(g, m.PillUp ? "down" : "up", new RectangleF(ux - 0.7f * e, uy - 0.7f * e, 1.4f * e, 1.4f * e), InkA);
            z.Add(new MiniZone { R = new RectangleF(ux - 1.2f * e, uy - 1.2f * e, 2.4f * e, 2.4f * e), Op = "less", Tip = m.Look == "cas" ? "Side A" : "Fold up" });
        }

        static void Words(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e)
        {
            if (m.Lines.Count == 0) { Text(g, Lang.T(m.Music ? "No timed lyrics for this song" : "Lyrics come from YouTube Music"), 't', 0.95f * e, FontStyle.Regular, InkB, new RectangleF(r.X, r.Y, r.Width, 4 * e), StringAlignment.Center); return; }
            float at = m.WordsY < 0 ? Math.Max(0, m.LineAt) : m.WordsY, mid = r.Y + r.Height * 0.42f, step = LineEm * e, was = see;
            for (int i = Math.Max(0, (int)(at - 6)); i < m.Lines.Count; i++)
            {
                float cy = mid + (i - at) * step; if (cy < r.Y - step) continue; if (cy > r.Bottom + step) break;
                float edge = Math.Min(1, Math.Min(cy - r.Y, r.Bottom - cy) / (1.6f * step)), near = Math.Max(0, 1 - Math.Abs(i - at)); // softer toward both ends
                var box = new RectangleF(r.X + 1.1f * e, cy - step / 2, r.Width - 2.2f * e, step); bool hot = m.Hot == z.Count, now = i == m.LineAt;
                see = was * Math.Max(0, Math.Min(1, edge + 0.15f));
                Text(g, m.Line(i), 't', 1.1f * e, now ? FontStyle.Bold : FontStyle.Regular, A(now ? 255 : (int)((hot ? 200 : 135) + 60 * near), InkA), box);
                var hit = RectangleF.Intersect(box, r); if (hit.Height > 4) z.Add(new MiniZone { R = hit, Op = "line:" + i, Tip = "" });
            }
            see = was;
        }

        static void Songs(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e)
        {
            if (m.Queue.Count == 0) { Text(g, Lang.T(m.Music ? "The queue is empty" : "The queue comes from YouTube Music"), 't', 0.95f * e, FontStyle.Regular, InkB, new RectangleF(r.X, r.Y, r.Width, 4 * e), StringAlignment.Center); return; }
            float h = RowEm * e; int held = m.SortFrom;
            for (int pass = 0; pass < 2; pass++)
                for (int i = 0; i < m.Queue.Count; i++)
                {
                    if (pass == 0 && i == held || pass == 1 && i != held) continue; // the one in the hand lies on top
                    float slot = i; if (held >= 0 && i != held) { if (i > held && i <= m.SortTo) slot--; else if (i < held && i >= m.SortTo) slot++; }
                    float y = r.Y + slot * h - m.ScrollY * e + (i == held ? m.SortY : 0); if (y > r.Bottom || y + h < r.Y) continue;
                    var q = m.Queue[i]; var box = new RectangleF(r.X + 0.6f * e, y + 0.08f * e, r.Width - 1.2f * e, h - 0.16f * e);
                    int hot = m.Hot; bool over = hot == z.Count || hot == z.Count + 1;
                    if (i == held || q.Now || over && held < 0) using (var p = Round(box, 0.8f * e)) using (var b = new SolidBrush(i == held ? D(250, Lit.IsEmpty ? Color.FromArgb(74, 69, 96) : Color.FromArgb(0xFF, 0xFA, 0xF0)) : D(q.Now ? 40 : 22, InkA))) g.FillPath(b, p);
                    for (int d = 0; d < 6; d++) using (var b = new SolidBrush(D(over ? 220 : 140, InkA))) g.FillEllipse(b, box.X + (0.85f + d % 2 * 0.5f) * e, box.Y + box.Height / 2 + (d / 2 - 1) * 0.5f * e - 0.11f * e, 0.22f * e, 0.22f * e);
                    var pic = new RectangleF(box.X + 2.4f * e, box.Y + (box.Height - 2.5f * e) / 2, 2.5f * e, 2.5f * e);
                    using (var p = Round(pic, 0.45f * e))
                        if (q.Pic == null) using (var b = new SolidBrush(D(40, InkA))) g.FillPath(b, p);
                        else using (var b = new TextureBrush(q.Pic, WrapMode.TileFlipXY)) { float k = pic.Height / q.Pic.Height; b.TranslateTransform(pic.X, pic.Y); b.ScaleTransform(k, k); g.FillPath(b, p); }
                    float tx = pic.Right + 0.7f * e, tw = box.Right - (q.Now ? 2.6f : 0.6f) * e - tx;
                    Text(g, q.Title, 't', 0.95f * e, FontStyle.Bold, InkA, new RectangleF(tx, box.Y + 0.3f * e, tw, 1.35f * e)); Text(g, q.By, 't', 0.84f * e, FontStyle.Regular, InkB, new RectangleF(tx, box.Y + 1.6f * e, tw, 1.2f * e));
                    if (q.Now) Icon(g, m.Playing ? "volume" : "pause", new RectangleF(box.Right - 2 * e, box.Y + box.Height / 2 - 0.6f * e, 1.2f * e, 1.2f * e), Lit.IsEmpty ? m.C3 : Lit);
                    var hit = RectangleF.Intersect(box, r); float gx = Math.Min(hit.Right, box.X + 2.2f * e); if (hit.Height < 3) continue;
                    z.Add(new MiniZone { R = RectangleF.FromLTRB(hit.X, hit.Y, gx, hit.Bottom), Op = "qh:" + i, Tip = "Drag to sort" });
                    z.Add(new MiniZone { R = RectangleF.FromLTRB(gx, hit.Y, hit.Right, hit.Bottom), Op = "q:" + i, Tip = "" });
                }
        }

        // ───────────── editing: the shelf under the card ─────────────

        static int Cols(MiniModel m) { return m.Look == "tab" ? 5 : m.Look == "subs" || m.Look == "compact" ? 7 : m.Look != "strip" ? 8 : Math.Max(3, Math.Min(8, (int)((Math.Min(25, SlimW(m, 16)) - 0.8f) / 3))); }
        internal static List<string> OnShelf(MiniModel m) { return m.Pill.Known.Where(k => !(k == "vol" && m.Look == "cas" && m.Pill.Form != "cas") && !m.Pill.Main.Take(MainMax(m)).Contains(k) && !(HasMore(m) && m.Pill.More.Contains(k))).ToList(); }
        static float ShelfH(MiniModel m) { int n = OnShelf(m).Count; return 0.4f + 1.7f + Math.Max(1, (n + Cols(m) - 1) / Cols(m)) * 2.8f + 3.2f; }

        static void Shelf(Graphics g, MiniModel m, List<MiniZone> z, RectangleF r, float e)
        {
            var off = OnShelf(m); int cols = Cols(m);
            using (var p = Round(r, 1.2f * e)) { using (var b = new SolidBrush(Color.FromArgb(244, 22, 23, 30))) g.FillPath(b, p); using (var pen = new Pen(Color.FromArgb(38, W), Math.Max(1, e / 16))) g.DrawPath(pen, p); }
            Text(g, Lang.T(off.Count == 0 ? "Every button is on the card" : "Click or drag to put it on the card"), 't', 0.84f * e, FontStyle.Regular, Soft1, new RectangleF(r.X + 0.9f * e, r.Y + 0.25f * e, r.Width - 1.8f * e, 1.4f * e));
            for (int i = 0; i < off.Count; i++)
            {
                float cx = r.X + (1.9f + i % cols * 3) * e, cy = r.Y + (3.1f + i / cols * 2.8f) * e, d = 2.5f * e; bool hot = m.Hot == z.Count;
                using (var b = new SolidBrush(Color.FromArgb(hot ? 70 : 30, W))) g.FillEllipse(b, cx - d / 2, cy - d / 2, d, d);
                KeyIcon(g, m, off[i], cx, cy, off[i] == "back10" ? 1.8f * e : 1.4f * e, W);
                z.Add(new MiniZone { R = new RectangleF(cx - d / 2, cy - d / 2, d, d), Op = "s:" + off[i], Tip = TipOf(off[i]) });
            }
            string[] ops = { "menu", "undo", "reset", "done" }, names = { "More\u2026", "Undo", "Reset", "Done" }; float w = (r.Width - 2.1f * e) / 4, y = r.Bottom - 2.8f * e;
            for (int i = 0; i < 4; i++)
            {
                var b1 = new RectangleF(r.X + 0.6f * e + i * (w + 0.3f * e), y, w, 2.2f * e); bool hot = m.Hot == z.Count, main = ops[i] == "done", dead = ops[i] == "undo" && !m.CanUndo;
                using (var p = Round(b1, 0.7f * e)) using (var b = new SolidBrush(main ? hot ? Color.FromArgb(0xE2, 0xE2, 0xE2) : W : Color.FromArgb(hot && !dead ? 60 : 28, W))) g.FillPath(b, p);
                Text(g, Lang.T(names[i]), 't', 0.88f * e, main ? FontStyle.Bold : FontStyle.Regular, main ? Color.FromArgb(0x11, 0x14, 0x16) : dead ? Off : W, RectangleF.Inflate(b1, -0.2f * e, 0), StringAlignment.Center);
                z.Add(new MiniZone { R = b1, Op = "e:" + ops[i], Tip = "" });
            }
        }

        static void InHand(Graphics g, MiniModel m, float e)
        {
            float d = 2.9f * e, x = m.DragAt.X, y = m.DragAt.Y; bool no = m.DragOut && m.Drag != "play" && !(m.Look == "compact" && m.Pill.Form == "cube");
            using (var b = new SolidBrush(no ? Color.FromArgb(200, 69, 58) : W)) g.FillEllipse(b, x - d / 2, y - d / 2, d, d);
            KeyIcon(g, m, m.Drag, x, y, m.Drag == "back10" ? 1.9f * e : 1.5f * e, no ? W : Color.FromArgb(0x11, 0x14, 0x16));
        }

        static void Note(Graphics g, MiniModel m, Size win, float e)
        {
            float w = Wide(m.Bub, 'l', 0.95f * e, FontStyle.Bold) + 1.4f * e, h = 1.9f * e, x = Math.Max(0, Math.Min(win.Width - w, m.BubAt.X - w / 2)), y = Math.Max(0, Math.Min(win.Height - h, m.BubAt.Y));
            using (var p = Round(new RectangleF(x, y, w, h), 0.55f * e)) using (var b = new SolidBrush(W)) g.FillPath(b, p);
            Text(g, m.Bub, 'l', 0.95f * e, FontStyle.Bold, Color.FromArgb(0x11, 0x14, 0x16), new RectangleF(x, y, w, h), StringAlignment.Center);
        }
    }
}
