using System;
using System.IO;

namespace Sidearm
{
    /// <summary>
    /// 1.0: the sound of the secret on the arrow keys (ui/strike.js): real recordings, mixed into one track as long as the
    /// picture (tools/strike-sound.sh), because a new sound cuts the one before. One track for each kind of motion.
    /// </summary>
    internal static partial class Sounds
    {
        /// <summary>The loudest the bomb may get at volume 60, about the timer's 0.23: it is heavy by its depth, not by its level.</summary>
        const double StrikePeak = 0.24;

        /// <summary>A recording from ui\sounds at one volume, as a WAV; null when the file is missing or of another kind.</summary>
        internal static byte[] Track(string name, int volume)
        {
            string path = Path.Combine(Program.UiDir, "sounds", name + ".wav");
            if (!File.Exists(path)) return null;
            byte[] w = File.ReadAllBytes(path);
            int at = 12, data = -1, size = 0, rate = 0;
            while (at + 8 <= w.Length) // the parts of a WAV, up to the samples
            {
                int len = BitConverter.ToInt32(w, at + 4);
                if (len < 0) return null;
                if (w[at] == 'f' && w[at + 1] == 'm' && (at + 24 > w.Length || BitConverter.ToInt16(w, at + 8) != 1 || BitConverter.ToInt16(w, at + 22) != 16)) return null; // plain 16-bit only
                if (w[at] == 'f' && w[at + 1] == 'm') rate = BitConverter.ToInt32(w, at + 12);
                if (w[at] == 'd' && w[at + 1] == 'a') { data = at + 8; size = Math.Min(len, w.Length - data); break; }
                at += 8 + len + (len & 1);
            }
            if (data < 0 || rate <= 0) return null;
            double k = Math.Min(1, StrikePeak * Gain(volume));
            var samples = new short[size / 2]; // only the sound goes on: programs leave notes of their own in such files
            for (int i = 0; i < samples.Length; i++) samples[i] = (short)(BitConverter.ToInt16(w, data + i * 2) * k);
            return WavAt(samples, rate);
        }
    }
}
