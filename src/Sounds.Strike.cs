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
        /// <summary>The loudest the bomb may get at volume 60, next to the timer's 0.23: heavy, but nobody jumps.</summary>
        const double StrikePeak = 0.36;

        /// <summary>A recording from ui\sounds at one volume, as a WAV; null when the file is missing or of another kind.</summary>
        internal static byte[] Recorded(string name, int volume)
        {
            string path = Path.Combine(Program.UiDir, "sounds", name + ".wav");
            if (!File.Exists(path)) return null;
            byte[] w = File.ReadAllBytes(path);
            int at = 12, data = -1, size = 0;
            while (at + 8 <= w.Length) // the parts of a WAV, up to the samples
            {
                int len = BitConverter.ToInt32(w, at + 4);
                if (len < 0) return null;
                if (w[at] == 'f' && w[at + 1] == 'm' && (at + 24 > w.Length || BitConverter.ToInt16(w, at + 8) != 1 || BitConverter.ToInt16(w, at + 22) != 16)) return null; // plain 16-bit only
                if (w[at] == 'd' && w[at + 1] == 'a') { data = at + 8; size = Math.Min(len, w.Length - data); break; }
                at += 8 + len + (len & 1);
            }
            if (data < 0) return null;
            double k = Math.Min(1, StrikePeak * Gain(volume));
            for (int i = data; i + 1 < data + size; i += 2)
            {
                short v = (short)(BitConverter.ToInt16(w, i) * k);
                w[i] = (byte)v; w[i + 1] = (byte)(v >> 8);
            }
            return w;
        }
    }
}
