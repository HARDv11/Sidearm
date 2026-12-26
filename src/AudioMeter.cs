using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;

namespace Sidearm
{
    /// <summary>
    /// 1.0: how loud Sidearm's own sound is right now, asked from Windows (Core Audio's per-app meters), so the pulse and the
    /// island's bars keep time while Sidearm is holstered: a hidden page's own timers slow to one a second. Only sessions
    /// of the given processes count: Sidearm's own, or (AsmrMix) the game's. No web view, no recording: it reads one number.
    /// </summary>
    internal sealed class AudioMeter : IDisposable
    {
        readonly Func<HashSet<int>> pids;
        readonly List<IAudioMeterInformation> meters = new List<IAudioMeterInformation>();
        DateTime lookAt = DateTime.MinValue;
        double top = 0.05, slow;
        bool broken;

        public AudioMeter(Func<HashSet<int>> pids) { this.pids = pids; }

        DateTime readAt = DateTime.MinValue; double level = -1;
        /// <summary>One reading serves every window that asks within a few milliseconds.</summary>
        public double Level() { var now = DateTime.UtcNow; if ((now - readAt).TotalMilliseconds > 20) { level = Read(); readAt = now; } return level; }

        /// <summary>1.0: the plain peak, 0-1, for the mix with the game (AsmrMix does its own evening out); 0 when Windows can't say.</summary>
        public double Peak() { return Read(true); }

        /// <summary>0-1, evened out so quiet music moves as much as loud; -1 when Windows can't say.</summary>
        double Read(bool plain = false)
        {
            if (broken) return plain ? 0 : -1;
            try
            {
                var now = DateTime.UtcNow;
                if (now >= lookAt) { Look(); lookAt = now.AddSeconds(meters.Count > 0 ? 6 : 2); } // devices and sessions come and go
                if (meters.Count == 0) return plain ? 0 : -1;
                float max = 0;
                foreach (var m in meters) { float v; if (m.GetPeakValue(out v) != 0) { lookAt = DateTime.MinValue; continue; } if (v > max) max = v; }
                return plain ? max : Shape(max, ref top, ref slow);
            }
            catch (Exception ex) { broken = true; Log.Info("Sound level: Windows' meter isn't available: " + ex.Message); return plain ? 0 : -1; }
        }

        /// <summary>The peak against the loudest of late, with what stands out from the average (the beat) pushed forward.</summary>
        internal static double Shape(double peak, ref double top, ref double slow)
        {
            top = Math.Max(0.02, Math.Max(peak, top * 0.9985)); // forgets in ~20 s
            double v = peak / top;
            slow += (v - slow) * 0.06;
            return Math.Max(0, Math.Min(1, v * v * 0.55 + Math.Max(0, v - slow) * 1.5));
        }

        void Look()
        {
            Drop();
            var mine = pids();
            object en = null, dev = null, man = null, list = null;
            try
            {
                en = new MMDeviceEnumerator();
                IMMDevice d; if (((IMMDeviceEnumerator)en).GetDefaultAudioEndpoint(0, 1, out d) != 0 || d == null) return; // nothing to play on
                dev = d;
                var iid = typeof(IAudioSessionManager2).GUID;
                if (d.Activate(ref iid, 23, IntPtr.Zero, out man) != 0) return;
                IAudioSessionEnumerator all; if (((IAudioSessionManager2)man).GetSessionEnumerator(out all) != 0) return;
                list = all;
                int n; all.GetCount(out n);
                for (int i = 0; i < n; i++)
                {
                    IAudioSessionControl2 s; if (all.GetSession(i, out s) != 0 || s == null) continue;
                    uint pid; s.GetProcessId(out pid);
                    var m = mine.Contains((int)pid) ? s as IAudioMeterInformation : null; // the same object: released with the list below
                    if (m != null) meters.Add(m); else Marshal.ReleaseComObject(s);
                }
            }
            finally { foreach (var o in new[] { list, man, dev, en }) if (o != null) Marshal.ReleaseComObject(o); }
        }

        void Drop() { foreach (var m in meters) Marshal.ReleaseComObject(m); meters.Clear(); }
        public void Dispose() { try { Drop(); } catch (Exception) { } }

        [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class MMDeviceEnumerator { }
        [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IMMDeviceEnumerator { [PreserveSig] int EnumAudioEndpoints(int flow, int state, out IntPtr list); [PreserveSig] int GetDefaultAudioEndpoint(int flow, int role, out IMMDevice device); }
        [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IMMDevice { [PreserveSig] int Activate(ref Guid iid, int context, IntPtr how, [MarshalAs(UnmanagedType.IUnknown)] out object made); }
        [ComImport, Guid("77AA99A0-1BD6-484F-8BC7-2C654C9A9B6F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IAudioSessionManager2 { [PreserveSig] int GetAudioSessionControl(IntPtr id, int flags, out IntPtr control); [PreserveSig] int GetSimpleAudioVolume(IntPtr id, int flags, out IntPtr volume); [PreserveSig] int GetSessionEnumerator(out IAudioSessionEnumerator list); }
        [ComImport, Guid("E2F5BB11-0570-40CA-ACDD-3AA01277DEE8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IAudioSessionEnumerator { [PreserveSig] int GetCount(out int count); [PreserveSig] int GetSession(int i, out IAudioSessionControl2 session); }
        [ComImport, Guid("BFB7FF88-7239-4FC9-8FA2-07C950BE9C6D"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IAudioSessionControl2
        {
            [PreserveSig] int GetState(out int state);
            [PreserveSig] int GetDisplayName(out IntPtr name); [PreserveSig] int SetDisplayName(IntPtr name, IntPtr context);
            [PreserveSig] int GetIconPath(out IntPtr path); [PreserveSig] int SetIconPath(IntPtr path, IntPtr context);
            [PreserveSig] int GetGroupingParam(out Guid group); [PreserveSig] int SetGroupingParam(IntPtr group, IntPtr context);
            [PreserveSig] int RegisterAudioSessionNotification(IntPtr n); [PreserveSig] int UnregisterAudioSessionNotification(IntPtr n);
            [PreserveSig] int GetSessionIdentifier(out IntPtr id); [PreserveSig] int GetSessionInstanceIdentifier(out IntPtr id);
            [PreserveSig] int GetProcessId(out uint pid);
        }
        [ComImport, Guid("C02216F6-8C67-4B5B-9D00-D008E73E0064"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
        interface IAudioMeterInformation { [PreserveSig] int GetPeakValue(out float peak); }
    }
}
