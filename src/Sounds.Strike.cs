using System;

namespace Sidearm
{
    /// <summary>
    /// 1.0: the sound of the secret on the arrow keys (ui/strike.js): one track as long as the picture, because a new sound
    /// cuts the one before. The moments are the same as sidearmStrikeTimes in ui/strike.js (tests/strike.test.js compares).
    /// Made like the others: noise through filters and dying resonances, no recordings.
    /// </summary>
    internal static partial class Sounds
    {
        //                                        land  jet   drop  stick boom mend end
        static readonly double[] StrikeFull = { 0.55, 1.55, 2.35, 2.62, 3.4, 5.7, 7.5 };
        static readonly double[] StrikeCalm = { 0.3, 9, 1.3, 2.1, 2.5, 3.4, 4.8 };

        /// <summary>The loudest the bomb may get at volume 60, next to the timer's 0.23: heavy, but nobody jumps.</summary>
        const double StrikePeak = 0.34;

        static short[] Strike(string motion, double g)
        {
            if (motion == "off") return Level(1.5, 0.2 * g, b => Boom(b, 0.02, 0.6, 1.2, 40));
            bool full = motion != "calm";
            var t = full ? StrikeFull : StrikeCalm;
            return Level(t[6] - 0.2, (full ? StrikePeak : 0.2) * g, b =>
            {
                Wood(b, t[0], 210, 1.2, 0.22); Click(b, t[0] + 0.004, 1700, 0.2, 51);                    // the beacon lands, bounces, locks
                if (full) { Click(b, t[0] + 0.15, 2300, 0.09, 52); Click(b, t[0] + 0.3, 3100, 0.06, 53); }
                for (double at = t[0] + 0.36; at < t[2] - 0.1; at += full ? 0.42 : 0.5) Blip(b, at, 0.045);
                if (full) Flyover(b, t[1], 1.35, 0.3);
                if (full) Whistle(b, t[2] - 0.3, t[3], 0.06);
                Wood(b, t[3], 74, 1.6, full ? 0.75 : 0.3); Wood(b, t[3] + 0.004, 158, 1.8, full ? 0.4 : 0.14); // it sticks: a thud, and the case rings
                if (full) { Click(b, t[3], 900, 0.5, 54); Ring(b, t[3] + 0.01, 0.12); Grit(b, t[3] + 0.03, 0.6, 0.1, 55); }
                Boom(b, t[4], full ? 1 : 0.35, full ? 2.5 : 1.3, full ? 36 : 44);
                if (full) { Grit(b, t[4] + 0.45, 1.7, 0.13, 56); Gather(b, t[5], 1.35, 0.13); Click(b, t[5] + 1.4, 1900, 0.12, 57); Wood(b, t[5] + 1.4, 260, 1.0, 0.1); }
            });
        }

        /// <summary>Drawn at any size, then folded softly under the wanted peak, so the loud part is round and not cut off.</summary>
        static short[] Level(double seconds, double peak, Action<double[]> draw)
        {
            return Mix(seconds, b => { draw(b); double p = Math.Min(0.9, peak); for (int i = 0; i < b.Length; i++) b[i] = Math.Tanh(b[i] * 1.25) * p; });
        }

        static void Boom(double[] b, double at, double amp, double tail, double low)
        {
            var rnd = new Random(500); int s0 = (int)(at * Rate); double lp = 0, lp2 = 0, br = 0, ph = 0;
            for (int i = 0; s0 + i < b.Length; i++)
            {
                double t = (double)i / Rate, w = rnd.NextDouble() * 2 - 1; if (t > tail * 1.6) break;
                double cut = 0.02 + 0.5 * Math.Exp(-t * 9) + 0.05 * Math.Exp(-t * 1.6);                   // bright for a moment, then only the low part
                lp += (w - lp) * cut; lp2 += (lp - lp2) * Math.Min(1, cut * 1.8); br = br * 0.995 + w * 0.05;
                ph += 2 * Math.PI * (low + 62 * Math.Exp(-t * 11)) / Rate;                                // the push: a falling low tone
                double rise = Math.Min(1, t / 0.004), body = Math.Exp(-t * 2.6 / tail), roll = 0.75 + 0.25 * Math.Sin(t * 21 + Math.Sin(t * 7) * 2);
                b[s0 + i] += amp * rise * (Math.Sin(ph) * 1.1 * Math.Exp(-t * 3.4) + Math.Sin(ph * 2) * 0.35 * Math.Exp(-t * 5) + lp2 * 2.6 * body * roll + br * 0.7 * body * roll);
            }
        }
        /// <summary>A jet going over: noise that opens as it comes and sinks as it goes.</summary>
        static void Flyover(double[] b, double at, double len, double amp)
        {
            var rnd = new Random(61); int s0 = (int)(at * Rate), n = (int)(len * Rate); double lp = 0, hp = 0, ph = 0;
            for (int i = 0; i < n && s0 + i < b.Length; i++)
            {
                double k = (double)i / n, env = Math.Pow(Math.Sin(Math.PI * Math.Pow(k, 0.8)), 2), w = rnd.NextDouble() * 2 - 1;
                lp += (w - lp) * (0.06 + 0.24 * env * (1 - k * 0.6)); hp += (lp - hp) * 0.02; ph += 2 * Math.PI * (330 - 190 * k) / Rate;
                b[s0 + i] += amp * env * ((lp - hp) * 1.9 + Math.Sin(ph) * 0.07);
            }
        }
        /// <summary>What falls: air around it, with a tone that sinks.</summary>
        static void Whistle(double[] b, double from, double to, double amp)
        {
            var rnd = new Random(62); int s0 = (int)(from * Rate), n = (int)((to - from) * Rate); double ph = 0, lp = 0;
            for (int i = 0; i < n && s0 + i < b.Length; i++)
            {
                double k = (double)i / n; ph += 2 * Math.PI * (1350 - 700 * k) / Rate; lp += (rnd.NextDouble() * 2 - 1 - lp) * 0.3;
                b[s0 + i] += amp * k * k * Math.Min(1, (1 - k) * 30) * (Math.Sin(ph) * 0.7 + lp * 2.4);
            }
        }
        static void Blip(double[] b, double at, double amp)
        {
            int s0 = (int)(at * Rate), n = (int)(0.07 * Rate);
            for (int i = 0; i < n && s0 + i < b.Length; i++) { double t = (double)i / Rate; b[s0 + i] += amp * Math.Min(1, i / 40.0) * Math.Exp(-t * 46) * (Math.Sin(2 * Math.PI * 988 * t) + 0.3 * Math.Sin(2 * Math.PI * 2470 * t) * Math.Exp(-t * 90)); }
        }
        /// <summary>A thick steel case, struck.</summary>
        static void Ring(double[] b, double at, double amp)
        {
            int s0 = (int)(at * Rate), n = (int)(0.8 * Rate); double[] f = { 311, 497, 742, 1183 }, d = { 6, 8, 12, 20 }, a = { 1, 0.7, 0.5, 0.25 };
            for (int i = 0; i < n && s0 + i < b.Length; i++) { double t = (double)i / Rate, v = 0; for (int k = 0; k < 4; k++) v += Math.Sin(2 * Math.PI * f[k] * t + k) * a[k] * Math.Exp(-t * d[k]); b[s0 + i] += amp * Math.Min(1, i / 30.0) * v; }
        }
        /// <summary>Bits coming down: small knocks, thick at first and rarer later.</summary>
        static void Grit(double[] b, double at, double len, double amp, int seed)
        {
            var rnd = new Random(seed); double t = 0;
            while (t < len) { Click(b, at + t, 700 + rnd.NextDouble() * 2300, amp * (1 - t / len) * (0.3 + rnd.NextDouble()), rnd.Next()); t += 0.012 + rnd.NextDouble() * (0.03 + 0.12 * t / len); }
        }
        /// <summary>The page coming together: paper drawn in, growing until it stops.</summary>
        static void Gather(double[] b, double at, double len, double amp)
        {
            var rnd = new Random(63); int s0 = (int)(at * Rate), n = (int)(len * Rate); double lp = 0, hp = 0, rough = 0;
            for (int i = 0; i < n && s0 + i < b.Length; i++)
            {
                double k = (double)i / n, w = rnd.NextDouble() * 2 - 1; if (i % 190 == 0) rough = 0.45 + 0.55 * rnd.NextDouble();
                lp += (w - lp) * (0.18 + 0.4 * k); hp += (lp - hp) * 0.16; b[s0 + i] += amp * k * k * Math.Min(1, (1 - k) * 16) * rough * (lp - hp) * 2.2;
            }
        }
    }
}
