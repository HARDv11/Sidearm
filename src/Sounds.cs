using System;
using System.Collections.Generic;
using System.IO;
using System.Media;

namespace Sidearm
{
    /// <summary>
    /// 1.0: Sidearm's sounds, synthesized in memory (only a new letter is a recording, ui\sounds): a few KB of 16-bit PCM each, made on
    /// first use and kept. A new sound cuts the one before, which is right for interface ticks. The volume is baked
    /// into the samples, so there is no mixer. <see cref="On"/> covers the interface sounds; the timer's chime is an
    /// alarm and plays whenever a timer ends, at the same volume.
    /// </summary>
    internal static partial class Sounds
    {
        public const int Rate = 22050;
        /// <summary>The interface sounds (Settings → Feel → Sounds). Timers ring regardless.</summary>
        public static bool On = true;
        /// <summary>1.0: ASMR mode is on: no interface sounds meanwhile (timers still ring).</summary>
        public static bool Quiet;
        /// <summary>0-100. 60 is the loudness the timer chime always had; interface sounds sit far below it.</summary>
        public static int Volume = 60;

        /// <summary>Every sound by name, with its group (for switching groups off later) and how loud it is at volume 60.</summary>
        public static readonly string[] Names = { "timer", "tick", "tickLow", "on", "off", "note", "warn", "shutter", "done", "deckKey", "deckUp", "deckKnob", "deckSwitch", "letter", "codeKey", "codeDone" };

        static readonly Dictionary<string, byte[]> cache = new Dictionary<string, byte[]>();
        static SoundPlayer player;
        static DateTime last = DateTime.MinValue;
        static string lastName;

        public static void Play(string name)
        {
            if (name != "timer" && (!On || Quiet)) return;
            if (Volume <= 0) return;
            // nothing repeats faster than ~80 ms: a key held down or a burst of events stays one sound
            var now = DateTime.UtcNow;
            if (name == lastName && (now - last).TotalMilliseconds < (name == "letter" ? 1500 : 80)) return; // a pile of letters is one sound
            last = now; lastName = name;
            try
            {
                byte[] wav;
                string key = name + "@" + Volume;
                lock (cache)
                    if (!cache.TryGetValue(key, out wav)) { wav = name.StartsWith("strike-", StringComparison.Ordinal) ? Track(name, Volume) : Wav(Make(name, Volume)); if (wav == null) return; cache[key] = wav; }
                if (player != null) player.Dispose();
                player = new SoundPlayer(new MemoryStream(wav));
                player.Play(); // async: returns at once
            }
            catch (Exception ex) { Log.Error("Sound " + name, ex); if (name == "timer") try { SystemSounds.Exclamation.Play(); } catch (Exception) { } }
        }

        /// <summary>One sound over and over until Hush: the tape running while a key is held.</summary>
        public static void Loop(string name)
        {
            if (!On || Quiet || Volume <= 0) return;
            try { if (player != null) player.Dispose(); player = new SoundPlayer(new MemoryStream(Wav(Make(name, Volume)))); player.PlayLooping(); }
            catch (Exception ex) { Log.Error("Sound " + name, ex); }
        }
        /// <summary>Stops this sound if it is the one that plays.</summary>
        public static void Hush(string name) { if (lastName == name) Hush(); }
        public static void Hush() { try { if (player != null) player.Stop(); } catch (Exception) { } }

        /// <summary>The volume as a gain: 60 → 1 (the old chime), 100 → about 2.8, squared so the slider feels even.</summary>
        public static double Gain(int volume)
        {
            double v = Math.Max(0, Math.Min(100, volume)) / 60.0;
            return v * v;
        }

        /// <summary>The samples of one sound at one volume. Unknown names are a short soft tick.</summary>
        public static short[] Make(string name, int volume)
        {
            double g = Gain(volume);
            switch (name)
            {
                // two rounds of E6 then A6 with a bell decay: the chime timers always had
                case "timer": return Notes(new[] { 1318.5, 1760.0, 0, 1318.5, 1760.0 }, new[] { 0.16, 0.34, 0.12, 0.16, 0.42 }, 7.5, 0.32 * g);
                // 1.0 (Knight, 22 Dec): tactile, "real" sounds instead of beeps, made the way physical things ring:
                // a click is a burst of noise through a few quickly dying resonances, wood and kalimba are their partials
                case "tick": return Pen(g);                                  // a pen's click
                case "tickLow": return Mix(0.08, b => Wood(b, 0, 520, 1.0, 0.055 * g));   // a knuckle on a wooden desk
                case "on": return Mix(0.12, b => { Click(b, 0, 2600, 0.09 * g, 3); Click(b, 0.055, 3600, 0.07 * g, 4); });  // a switch flipped down
                case "off": return Mix(0.12, b => { Click(b, 0, 3600, 0.07 * g, 5); Click(b, 0.055, 2400, 0.09 * g, 6); });  // and back up
                case "note": return Mix(0.28, b => { Kalimba(b, 0, 659.3, 0.065 * g); Kalimba(b, 0.09, 987.8, 0.06 * g); });   // a letter: two kalimba tines
                case "done": return Mix(0.29, b => { Kalimba(b, 0, 523.3, 0.08 * g); Kalimba(b, 0.07, 659.3, 0.08 * g); Kalimba(b, 0.14, 784.0, 0.09 * g); });
                case "warn": return Mix(0.2, b => { Wood(b, 0, 196, 1.0, 0.16 * g); Wood(b, 0.1, 174.6, 1.0, 0.13 * g); });   // two dull knocks
                case "shutter": return Mix(0.16, b => { Click(b, 0, 4200, 0.12 * g, 7); Swish(b, 0.012, 0.05, 0.035 * g); Click(b, 0.075, 3000, 0.1 * g, 8); }); // a camera: blades, spring, blades
                // the cassette deck (Knight, 24 Dec): a long lever goes down, hits the chassis and latches; the spring lets it up again
                case "deckKey": return Mix(0.2, b => { Click(b, 0, 1500, 0.1 * g, 21); Wood(b, 0.018, 142, 1.3, 0.17 * g); Click(b, 0.02, 2100, 0.17 * g, 22); Swish(b, 0.03, 0.04, 0.012 * g); Click(b, 0.062, 3300, 0.07 * g, 23); });
                case "deckUp": return Mix(0.14, b => { Click(b, 0, 2700, 0.07 * g, 24); Wood(b, 0.012, 210, 1.1, 0.07 * g); Click(b, 0.034, 1800, 0.06 * g, 25); });
                case "deckKnob": return Mix(0.07, b => { Click(b, 0, 1900, 0.11 * g, 26); Wood(b, 0.002, 330, 1.0, 0.045 * g); }); // a detent
                case "deckSwitch": return Mix(0.1, b => { Click(b, 0, 2300, 0.12 * g, 27); Click(b, 0.016, 3700, 0.08 * g, 28); Wood(b, 0.016, 420, 1.0, 0.03 * g); });
                case "letter": return Recorded("letter", g) ?? Make("note", volume); // 1.0: a new Raven letter: a wax seal, then a tap on glass
                // the secret on the arrow keys: a key pressed, the code accepted; what it calls is recorded (Sounds.Strike.cs)
                case "codeKey": return Mix(0.09, b => { Click(b, 0, 1700, 0.1 * g, 31); Wood(b, 0.003, 390, 1.0, 0.05 * g); });
                case "codeDone": return Mix(0.24, b => { Click(b, 0, 1700, 0.1 * g, 31); Wood(b, 0.003, 390, 1.0, 0.05 * g); Click(b, 0.07, 2300, 0.11 * g, 32); Wood(b, 0.074, 520, 1.0, 0.06 * g); });
                case "deckWhir": return Whir(0.05 * g);
                default: return Notes(new[] { 1760.0 }, new[] { 0.03 }, 90, 0.06 * g);
            }
        }

        /// <summary>A real recording, ui\sounds\name.wav (16-bit mono at Rate), at this gain; null if it can't be read.</summary>
        static short[] Recorded(string name, double g)
        {
            try
            {
                var b = File.ReadAllBytes(Path.Combine(Program.UiDir, "sounds", name + ".wav"));
                int at = 0, size = 0; bool fits = false;
                for (int p = 12; p + 8 <= b.Length;) // chunk by chunk: a file may carry more than sound (a program's notes about it), and that must not be played
                {
                    string id = System.Text.Encoding.ASCII.GetString(b, p, 4); int len = BitConverter.ToInt32(b, p + 4);
                    if (len < 0) break;
                    if (id == "fmt " && len >= 16) fits = BitConverter.ToInt16(b, p + 10) == 1 && BitConverter.ToInt32(b, p + 12) == Rate && BitConverter.ToInt16(b, p + 22) == 16;
                    if (id == "data") { at = p + 8; size = Math.Min(len, b.Length - at); break; }
                    p += 8 + len + (len & 1);
                }
                if (!fits || size < 2) throw new InvalidDataException("not 16-bit mono at " + Rate);
                var o = new short[size / 2];
                for (int i = 0; i < o.Length; i++) o[i] = Clip(BitConverter.ToInt16(b, at + i * 2) / 32768.0 * g);
                return o;
            }
            catch (Exception ex) { Log.Error("Sound " + name + ".wav", ex); return null; }
        }

        // ── tactile sounds: written into a float buffer, then turned into samples ──
        static short[] Mix(double seconds, Action<double[]> draw)
        {
            var buf = new double[(int)(seconds * Rate)];
            draw(buf);
            var outp = new short[buf.Length];
            int fade = (int)(0.01 * Rate);
            for (int i = 0; i < buf.Length; i++)
            {
                double v = buf[i];
                if (i > buf.Length - fade) v *= (buf.Length - i) / (double)fade; // no click at the very end
                outp[i] = Clip(v);
            }
            return outp;
        }
        /// <summary>Tape at speed: air through the shell, beating with the reels. A second of it, joined end to end.</summary>
        static short[] Whir(double amp)
        {
            var rnd = new Random(31); int n = Rate, over = Rate / 10; var a = new double[n + over]; double lp = 0, hp = 0;
            for (int i = 0; i < a.Length; i++) { double w = rnd.NextDouble() * 2 - 1; lp += (w - lp) * 0.32; hp += (lp - hp) * 0.09; a[i] = lp - hp; }
            var o = new short[n];
            for (int i = 0; i < n; i++)
            {
                double v = a[i]; if (i < over) { double k = (double)i / over; v = v * k + a[n + i] * (1 - k); }
                o[i] = Clip(v * (0.55 + 0.45 * Math.Sin(2 * Math.PI * 34 * i / Rate)) * amp * 3);
            }
            return o;
        }
        /// <summary>A plastic click: a 2 ms burst of noise ringing a few resonances that die in ~15 ms.</summary>
        static void Click(double[] b, double at, double f, double amp, int seed)
        {
            var rnd = new Random(seed);
            int s0 = (int)(at * Rate), len = (int)(0.03 * Rate);
            double[] ratios = { 1, 1.47, 2.09 }, gains = { 1, 0.6, 0.35 }, decays = { 260, 340, 420 };
            double lp = 0;
            for (int i = 0; i < len && s0 + i < b.Length; i++)
            {
                double t = (double)i / Rate, v = 0;
                for (int k = 0; k < ratios.Length; k++) v += Math.Sin(2 * Math.PI * f * ratios[k] * t + k) * gains[k] * Math.Exp(-t * decays[k]);
                if (i < Rate * 0.002) { lp = lp * 0.4 + (rnd.NextDouble() * 2 - 1) * 0.6; v += lp * 1.4; } // the hit itself
                b[s0 + i] += v * amp * 0.38; // a click is all transient: kept well under the timer
            }
        }
        /// <summary>A pen: the press and, a moment later, the spring catching.</summary>
        static short[] Pen(double g) { return Mix(0.07, b => { Click(b, 0, 3100, 0.1 * g, 1); Click(b, 0.028, 4300, 0.05 * g, 2); }); }
        /// <summary>A knock on wood: a low partial and two quickly fading higher ones, with a soft thump.</summary>
        static void Wood(double[] b, double at, double f, double hard, double amp)
        {
            int s0 = (int)(at * Rate), len = (int)(0.12 * Rate);
            double[] ratios = { 1, 2.57, 4.9 }, gains = { 1, 0.35 * hard, 0.12 * hard }, decays = { 38, 90, 160 };
            for (int i = 0; i < len && s0 + i < b.Length; i++)
            {
                double t = (double)i / Rate, v = 0;
                double attack = Math.Min(1, i / (0.0015 * Rate));
                for (int k = 0; k < ratios.Length; k++) v += Math.Sin(2 * Math.PI * f * ratios[k] * t) * gains[k] * Math.Exp(-t * decays[k]);
                b[s0 + i] += v * attack * amp;
            }
        }
        /// <summary>A kalimba tine: the note, a bright metallic partial that's gone in a few ms, a soft pluck.</summary>
        static void Kalimba(double[] b, double at, double f, double amp)
        {
            int s0 = (int)(at * Rate), len = (int)(0.22 * Rate);
            for (int i = 0; i < len && s0 + i < b.Length; i++)
            {
                double t = (double)i / Rate;
                double attack = Math.Min(1, i / (0.002 * Rate));
                double v = Math.Sin(2 * Math.PI * f * t) * Math.Exp(-t * 14)
                         + Math.Sin(2 * Math.PI * f * 5.4 * t) * 0.22 * Math.Exp(-t * 120)
                         + Math.Sin(2 * Math.PI * f * 2 * t) * 0.08 * Math.Exp(-t * 40);
                b[s0 + i] += v * attack * amp;
            }
        }
        /// <summary>A short swish of soft noise (a camera's spring).</summary>
        static void Swish(double[] b, double at, double length, double amp)
        {
            var rnd = new Random(11);
            int s0 = (int)(at * Rate), len = (int)(length * Rate);
            double lp = 0;
            for (int i = 0; i < len && s0 + i < b.Length; i++)
            {
                double x = (double)i / len, env = Math.Sin(Math.PI * x);
                lp = lp * 0.7 + (rnd.NextDouble() * 2 - 1) * 0.3;
                b[s0 + i] += lp * env * amp * 3;
            }
        }

        static short[] Notes(double[] notes, double[] lengths, double decay, double amp)
        {
            int total = 0;
            foreach (var l in lengths) total += (int)(l * Rate);
            var samples = new short[total];
            int pos = 0;
            for (int n = 0; n < notes.Length; n++)
            {
                int len = (int)(lengths[n] * Rate);
                for (int i = 0; i < len; i++, pos++)
                {
                    if (notes[n] == 0) continue;
                    double t = (double)i / Rate;
                    double attack = Math.Min(1.0, i / (0.006 * Rate)); // a soft start: no click, closer to a mallet than a beep
                    double release = Math.Min(1.0, (len - i) / (0.006 * Rate)); // no click at the end of a note
                    double env = attack * release * Math.Exp(-t * decay);
                    // warm: mostly the note itself, a little of the octave, a quickly fading 4th partial for the "wood"
                    double v = Math.Sin(2 * Math.PI * notes[n] * t) * 0.8 + Math.Sin(2 * Math.PI * notes[n] * 2 * t) * 0.12 + Math.Sin(2 * Math.PI * notes[n] * 4 * t) * 0.08 * Math.Exp(-t * 60);
                    samples[pos] = Clip(v * env * amp);
                }
            }
            return samples;
        }

        /// <summary>A short burst of noise: a camera shutter.</summary>
        static short[] Noise(double length, double decay, double amp)
        {
            var rnd = new Random(7); // the same shutter every time
            int len = (int)(length * Rate);
            var samples = new short[len];
            double prev = 0;
            for (int i = 0; i < len; i++)
            {
                double t = (double)i / Rate;
                double n = rnd.NextDouble() * 2 - 1;
                prev = prev * 0.55 + n * 0.45; // a little softer than white noise
                double click = i < Rate * 0.004 || (i > Rate * 0.03 && i < Rate * 0.034) ? 1.6 : 1; // two blades
                samples[i] = Clip(prev * Math.Exp(-t * decay) * amp * click);
            }
            return samples;
        }

        static short Clip(double v)
        {
            if (v > 1) v = 1; if (v < -1) v = -1;
            return (short)(v * short.MaxValue);
        }

        /// <summary>16-bit mono PCM in a WAV header.</summary>
        public static byte[] Wav(short[] samples) { return WavAt(samples, Rate); }
        static byte[] WavAt(short[] samples, int rate)
        {
            using (var ms = new MemoryStream())
            using (var w = new BinaryWriter(ms))
            {
                int data = samples.Length * 2;
                w.Write(new[] { 'R', 'I', 'F', 'F' }); w.Write(36 + data);
                w.Write(new[] { 'W', 'A', 'V', 'E', 'f', 'm', 't', ' ' }); w.Write(16);
                w.Write((short)1); w.Write((short)1); w.Write(rate); w.Write(rate * 2); w.Write((short)2); w.Write((short)16);
                w.Write(new[] { 'd', 'a', 't', 'a' }); w.Write(data);
                foreach (var s in samples) w.Write(s);
                w.Flush();
                return ms.ToArray();
            }
        }
    }
}
