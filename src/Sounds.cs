using System;
using System.Collections.Generic;
using System.IO;
using System.Media;

namespace Sidearm
{
    /// <summary>
    /// 1.0: Sidearm's sounds, synthesized in memory (no sound files to ship): a few KB of 16-bit PCM each, made on
    /// first use and kept. A new sound cuts the one before, which is right for interface ticks. The volume is baked
    /// into the samples, so there is no mixer. <see cref="On"/> covers the interface sounds; the timer's chime is an
    /// alarm and plays whenever a timer ends, at the same volume.
    /// </summary>
    internal static class Sounds
    {
        public const int Rate = 22050;
        /// <summary>The interface sounds (Settings → Feel → Sounds). Timers ring regardless.</summary>
        public static bool On = true;
        /// <summary>0-100. 60 is the loudness the timer chime always had; interface sounds sit far below it.</summary>
        public static int Volume = 60;

        /// <summary>Every sound by name, with its group (for switching groups off later) and how loud it is at volume 60.</summary>
        public static readonly string[] Names = { "timer", "tick", "tickLow", "on", "off", "note", "warn", "shutter", "done" };

        static readonly Dictionary<string, byte[]> cache = new Dictionary<string, byte[]>();
        static SoundPlayer player;
        static DateTime last = DateTime.MinValue;
        static string lastName;

        public static void Play(string name)
        {
            if (name != "timer" && !On) return;
            if (Volume <= 0) return;
            // nothing repeats faster than ~80 ms: a key held down or a burst of events stays one sound
            var now = DateTime.UtcNow;
            if (name == lastName && (now - last).TotalMilliseconds < 80) return;
            last = now; lastName = name;
            try
            {
                byte[] wav;
                string key = name + "@" + Volume;
                lock (cache)
                    if (!cache.TryGetValue(key, out wav)) { wav = Wav(Make(name, Volume)); cache[key] = wav; }
                if (player != null) player.Dispose();
                player = new SoundPlayer(new MemoryStream(wav));
                player.Play(); // async: returns at once
            }
            catch (Exception ex) { Log.Error("Sound " + name, ex); if (name == "timer") try { SystemSounds.Exclamation.Play(); } catch (Exception) { } }
        }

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
                case "tick": return Notes(new[] { 1046.5 }, new[] { 0.05 }, 70, 0.1 * g);
                case "tickLow": return Notes(new[] { 784.0 }, new[] { 0.05 }, 70, 0.1 * g);
                case "on": return Notes(new[] { 659.3, 987.8 }, new[] { 0.05, 0.08 }, 30, 0.09 * g);
                case "off": return Notes(new[] { 987.8, 659.3 }, new[] { 0.05, 0.08 }, 30, 0.09 * g);
                case "note": return Notes(new[] { 659.3, 987.8 }, new[] { 0.07, 0.16 }, 14, 0.11 * g);
                case "warn": return Notes(new[] { 220.0, 196.0 }, new[] { 0.07, 0.11 }, 14, 0.14 * g);
                case "done": return Notes(new[] { 523.3, 659.3, 784.0 }, new[] { 0.06, 0.06, 0.16 }, 12, 0.11 * g);
                case "shutter": return Noise(0.06, 70, 0.16 * g);
                default: return Notes(new[] { 1760.0 }, new[] { 0.03 }, 90, 0.06 * g);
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
        public static byte[] Wav(short[] samples)
        {
            using (var ms = new MemoryStream())
            using (var w = new BinaryWriter(ms))
            {
                int data = samples.Length * 2;
                w.Write(new[] { 'R', 'I', 'F', 'F' }); w.Write(36 + data);
                w.Write(new[] { 'W', 'A', 'V', 'E', 'f', 'm', 't', ' ' }); w.Write(16);
                w.Write((short)1); w.Write((short)1); w.Write(Rate); w.Write(Rate * 2); w.Write((short)2); w.Write((short)16);
                w.Write(new[] { 'd', 'a', 't', 'a' }); w.Write(data);
                foreach (var s in samples) w.Write(s);
                w.Flush();
                return ms.ToArray();
            }
        }
    }
}
