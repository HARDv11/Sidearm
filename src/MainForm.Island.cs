using System;
using System.Collections.Generic;
using System.Collections.Specialized;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;
using System.IO;
using System.Linq;
using System.Net;
using System.Threading.Tasks;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;

namespace Sidearm
{
    /// <summary>
    /// 1.0: what the island (ui/island.js) hears from the shell: downloads, screenshots, copied links, Raven letters and
    /// requests, timers that ran out. And the pocket's shell half: files dropped in from Explorer, pictures fetched into
    /// data\pocket, and the drag out to other apps, done by Windows (a page's own drag isn't taken by Discord).
    /// </summary>
    internal sealed partial class MainForm
    {
        string PocketDir { get { return Path.Combine(Program.DataDir, "pocket"); } }

        /// <summary>One event for the island. The strip ignores it when the island is off; the old toast still shows.</summary>
        void IslandEvent(string kind, Dictionary<string, object> data)
        {
            if (!S.island) return;
            var m = new Dictionary<string, object>(data ?? new Dictionary<string, object>());
            m["type"] = "island";
            m["kind"] = kind;
            PostToUi(m);
        }

        // ───────────── the frosted panel ─────────────

        /// <summary>The piece of the page under the open panel, blurred down to 40 × 40 pixels. Taken once per opening, kept nowhere;
        /// the engine's own preview, because a DevTools picture at another scale makes the page flicker.</summary>
        async void SendIslandBack(Dictionary<string, object> m)
        {
            try
            {
                var tab = active; var v = tab != null ? tab.View : null;
                if (v == null || v.CoreWebView2 == null || !v.Visible || ui == null) return;
                var want = new Rectangle((int)Json.Num(m, "x", 0) + ui.Left - v.Left, (int)Json.Num(m, "y", 0) + ui.Top - v.Top, (int)Clamp(Json.Num(m, "w", 0), 1, 4000), (int)Clamp(Json.Num(m, "h", 0), 1, 4000));
                int id = (int)Json.Num(m, "id", 0), vw = Math.Max(1, v.Width);
                using (var ms = new MemoryStream())
                {
                    await v.CoreWebView2.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Jpeg, ms);
                    string img = await Task.Run(() =>
                    {
                        ms.Position = 0;
                        using (var page = Image.FromStream(ms, false, false))
                        {
                            float k = (float)page.Width / vw; // the preview may have another scale
                            using (var b = MiniPaint.Blur(page, new RectangleF(want.X * k, want.Y * k, want.Width * k, want.Height * k)))
                            using (var o = new MemoryStream()) { b.Save(o, ImageFormat.Png); return Convert.ToBase64String(o.ToArray()); }
                        }
                    });
                    PostToUi(new { type = "islandBack", id = id, img = "data:image/png;base64," + img });
                }
            }
            catch (Exception ex) { Log.Info("Island: no frosted background: " + ex.Message); } // stays black, as before
        }

        // ───────────── downloads (the page's own, not the download box) ─────────────

        int downloadSeq;

        void HookDownloads(Tab tab, CoreWebView2 core)
        {
            try { core.DownloadStarting += (s, e) => OnDownloadStarting(tab, e); }
            catch (Exception ex) { Log.Error("Downloads hook", ex); }
        }

        void OnDownloadStarting(Tab tab, CoreWebView2DownloadStartingEventArgs e)
        {
            if (!S.island) return; // the engine's own download bubble, as before
            var op = e.DownloadOperation;
            int id = ++downloadSeq;
            string path = e.ResultFilePath ?? "";
            string name = Path.GetFileName(path);
            e.Handled = true; // the island shows it instead of the engine's bubble
            long total = 0;
            try { total = (long)(op.TotalBytesToReceive ?? 0); } catch (Exception) { }
            Log.Info("Download started: " + Path.GetExtension(name) + (total > 0 ? ", " + (total / 1024) + " KB" : "") + " from " + HostOf(tab.Url));
            DateTime last = DateTime.MinValue;
            Action<string> send = state =>
            {
                long got = 0, all = 0;
                try { got = op.BytesReceived; all = (long)(op.TotalBytesToReceive ?? 0); } catch (Exception) { }
                IslandEvent("download", new Dictionary<string, object> {
                    { "id", id }, { "name", name }, { "state", state }, { "got", got }, { "total", all },
                    { "path", state == "done" ? op.ResultFilePath ?? path : "" } });
            };
            send("going");
            op.BytesReceivedChanged += (s, a) =>
            {
                if ((DateTime.UtcNow - last).TotalMilliseconds < 400) return; // a few updates a second is plenty
                last = DateTime.UtcNow;
                send("going");
            };
            op.StateChanged += (s, a) =>
            {
                var st = op.State;
                if (st == CoreWebView2DownloadState.Completed)
                {
                    lastSavedFile = Allow(op.ResultFilePath);
                    Log.Info("Download finished: " + Path.GetExtension(name));
                    send("done");
                }
                else if (st == CoreWebView2DownloadState.Interrupted)
                {
                    Log.Info("Download interrupted: " + op.InterruptReason);
                    send("failed");
                }
            };
        }

        void OnDownloadCommand(Dictionary<string, object> m)
        {
            // cancelling needs the operation; the island only offers it while running. Kept simple: open and show.
            string path = Json.Str(m, "path") ?? "";
            string op = Json.Str(m, "op");
            if (!IsAllowedPath(path)) return;
            try
            {
                if (op == "open") System.Diagnostics.Process.Start(new System.Diagnostics.ProcessStartInfo(path) { UseShellExecute = true });
                else if (op == "show") System.Diagnostics.Process.Start("explorer.exe", "/select,\"" + path + "\"");
            }
            catch (Exception ex) { Log.Error("Open file", ex); }
        }

        /// <summary>
        /// The strip may only point at files Sidearm itself handed it: downloads, screenshots and pocket files. A
        /// path it sends back must be one of those, never an arbitrary one.
        /// </summary>
        readonly HashSet<string> islandPaths = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        bool IsAllowedPath(string path)
        {
            if (string.IsNullOrEmpty(path) || !Path.IsPathRooted(path) || !File.Exists(path)) return false;
            string full;
            try { full = Path.GetFullPath(path); } catch (Exception) { return false; }
            return islandPaths.Contains(full) || full.StartsWith(Path.GetFullPath(PocketDir) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase);
        }
        string Allow(string path)
        {
            try { if (!string.IsNullOrEmpty(path) && islandPaths.Add(Path.GetFullPath(path))) SavePocketTrust(); } catch (Exception) { }
            return path;
        }

        // ───────────── screenshots, copied links, timers, Raven ─────────────

        void IslandShot(string path, byte[] png)
        {
            if (!S.island) return;
            Allow(path);
            IslandEvent("shot", new Dictionary<string, object> {
                { "path", path }, { "name", Path.GetFileName(path) }, { "size", png != null ? png.Length : 0 }, { "thumb", Thumb(png, 96) } });
        }

        void IslandCopied(string text, bool cleaned)
        {
            IslandEvent("copied", new Dictionary<string, object> { { "text", Trim(text ?? "", 300) }, { "cleaned", cleaned } });
        }

        void IslandTimerDone(string what)
        {
            IslandEvent("timerdone", new Dictionary<string, object> { { "text", what } });
        }

        void IslandRaven(RavenStore.Friend f, RavenStore.Msg msg)
        {
            var ev = new Dictionary<string, object> { { "key", f.key }, { "name", f.Shown }, { "av", f.av }, { "text", Preview(msg) }, { "url", msg != null ? msg.url ?? "" : "" } };
            if (msg != null && msg.song != null && msg.song.Sid.Length > 0) ev["song"] = msg.id; // 1.0: "Listen together" right there
            if (msg != null && msg.px >= 0) { ev["thumb"] = raven.PicDataUrl(msg.pic) ?? ""; ev["x"] = msg.px; ev["y"] = msg.py; ev["w"] = msg.w; ev["h"] = msg.h; }
            IslandEvent("raven", ev);
        }

        void IslandRequest(RavenStore.Friend f)
        {
            IslandEvent("request", new Dictionary<string, object> { { "key", f.key }, { "name", f.name.Length > 0 ? f.name : "" }, { "av", f.av } });
        }

        /// <summary>A small PNG preview as a data URL, for the island's cards and the pocket; "" if it can't be made.</summary>
        static string Thumb(byte[] image, int size)
        {
            if (image == null || image.Length == 0) return "";
            try
            {
                using (var ms = new MemoryStream(image))
                using (var src = Image.FromStream(ms))
                {
                    double k = Math.Min(1.0, (double)size / Math.Max(src.Width, src.Height));
                    int w = Math.Max(1, (int)(src.Width * k)), h = Math.Max(1, (int)(src.Height * k));
                    using (var bmp = new Bitmap(w, h))
                    {
                        using (var g = Graphics.FromImage(bmp))
                        {
                            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
                            g.DrawImage(src, 0, 0, w, h);
                        }
                        using (var outMs = new MemoryStream())
                        {
                            bmp.Save(outMs, ImageFormat.Png);
                            return "data:image/png;base64," + Convert.ToBase64String(outMs.ToArray());
                        }
                    }
                }
            }
            catch (Exception) { return ""; }
        }

        static string ThumbOfFile(string path)
        {
            try
            {
                string ext = Path.GetExtension(path).ToLowerInvariant();
                if (ext != ".png" && ext != ".jpg" && ext != ".jpeg" && ext != ".gif" && ext != ".bmp") return "";
                var info = new FileInfo(path);
                if (info.Length > 30 * 1024 * 1024) return "";
                return Thumb(File.ReadAllBytes(path), 96);
            }
            catch (Exception) { return ""; }
        }

        // ───────────── pocket ─────────────

        /// <summary>A file for the pocket: what the strip needs to show it.</summary>
        Dictionary<string, object> PocketFile(string path)
        {
            Allow(path);
            long size = 0;
            try { size = new FileInfo(path).Length; } catch (Exception) { }
            return new Dictionary<string, object> { { "k", "file" }, { "v", path }, { "t", Path.GetFileName(path) }, { "size", size }, { "thumb", ThumbOfFile(path) } };
        }

        /// <summary>Files dropped on the island from Explorer: the page can't know their paths, the shell can.</summary>
        void OnPocketFiles(CoreWebView2WebMessageReceivedEventArgs e)
        {
            var list = new List<object>();
            try
            {
                foreach (var o in e.AdditionalObjects)
                {
                    var f = o as CoreWebView2File;
                    if (f == null || string.IsNullOrEmpty(f.Path) || !File.Exists(f.Path)) continue; // folders aren't taken
                    if (list.Count >= 12) break;
                    list.Add(PocketFile(f.Path));
                }
            }
            catch (Exception ex) { Log.Error("Pocket files", ex); }
            if (list.Count > 0) Log.Info("Pocket: " + list.Count + " file" + (list.Count == 1 ? "" : "s") + " dropped in");
            PostToUi(new { type = "pocketAdd", items = list });
        }

        /// <summary>
        /// A picture's bytes from the strip (dragged out of a page, or a data: address): saved into data\pocket so it
        /// goes out again as a real file. Only pictures (checked by their first bytes), at most 25 MB.
        /// </summary>
        void PocketSave(string name, string data)
        {
            byte[] bytes = null; string ext = null;
            try
            {
                int comma = (data ?? "").IndexOf(',');
                if (comma < 0 || !data.StartsWith("data:", StringComparison.Ordinal) || data.Length > 36 * 1024 * 1024) return;
                bytes = Convert.FromBase64String(data.Substring(comma + 1));
                ext = PictureExt(bytes);
                if (ext == null || bytes.Length > 25 * 1024 * 1024) { Log.Info("Pocket: a dropped file wasn't a picture"); return; }
                Directory.CreateDirectory(PocketDir);
                string stem = Path.GetFileNameWithoutExtension(name ?? "");
                foreach (char c in Path.GetInvalidFileNameChars()) stem = stem.Replace(c, '_');
                stem = stem.Trim().Trim('.');
                if (stem.Length == 0 || stem.Length > 80) stem = "picture";
                string p = UniquePath(PocketDir, stem, ext, new HashSet<string>(StringComparer.OrdinalIgnoreCase));
                File.WriteAllBytes(p, bytes);
                Allow(p);
                Log.Info("Pocket: a picture saved (" + bytes.Length / 1024 + " KB)");
                PostToUi(new { type = "pocketAdd", items = new[] { PocketFile(p) } });
            }
            catch (Exception ex) { Log.Info("Pocket: couldn't save a picture (" + ex.Message + ")"); }
        }
        static string PictureExt(byte[] b)
        {
            if (b == null || b.Length < 12) return null;
            if (b[0] == 0x89 && b[1] == 0x50 && b[2] == 0x4E && b[3] == 0x47) return ".png";
            if (b[0] == 0xFF && b[1] == 0xD8 && b[2] == 0xFF) return ".jpg";
            if (b[0] == 0x47 && b[1] == 0x49 && b[2] == 0x46) return ".gif";
            if (b[0] == 0x42 && b[1] == 0x4D) return ".bmp";
            if (b[0] == 0x52 && b[1] == 0x49 && b[2] == 0x46 && b[3] == 0x46 && b[8] == 0x57 && b[9] == 0x45 && b[10] == 0x42 && b[11] == 0x50) return ".webp";
            return null;
        }

        /// <summary>A picture's address dropped in: fetched into data\pocket, so it can go out again as a file.</summary>
        async void PocketFetch(string url, string referer)
        {
            if (!IsWebUrl(url)) return;
            string path = null;
            try
            {
                path = await Task.Run(() =>
                {
                    Directory.CreateDirectory(PocketDir);
                    using (var res = OpenFollowing(url, referer, null))
                    {
                        if ((int)res.StatusCode >= 400) { Log.Info("Pocket: picture fetch answered " + (int)res.StatusCode); return null; }
                        string type = (res.ContentType ?? "").Split(';')[0].Trim().ToLowerInvariant();
                        if (!type.StartsWith("image/", StringComparison.Ordinal)) { Log.Info("Pocket: the address gave " + type + ", not a picture"); return null; }
                        if (res.ContentLength > 25 * 1024 * 1024) return null;
                        var parts = NameFor(res.Headers["Content-Disposition"], null, res.ResponseUri.AbsolutePath, type);
                        string p = UniquePath(PocketDir, parts[0], parts[1], new HashSet<string>(StringComparer.OrdinalIgnoreCase));
                        using (var src = res.GetResponseStream())
                        using (var dst = File.Create(p))
                        {
                            var buf = new byte[81920]; long n = 0; int r;
                            while ((r = src.Read(buf, 0, buf.Length)) > 0)
                            {
                                n += r;
                                if (n > 25 * 1024 * 1024) throw new IOException("too big");
                                dst.Write(buf, 0, r);
                            }
                        }
                        Native.MarkFromInternet(p, url);
                        return p;
                    }
                });
            }
            catch (Exception ex) { Log.Info("Pocket: couldn't fetch a picture (" + ex.Message + ")"); }
            PostToUi(new { type = "pocketFetched", url = url, item = path != null ? PocketFile(path) : null });
        }

        /// <summary>
        /// The drag out of the pocket, by Windows: files as files (Discord uploads them), links as links, text as text.
        /// Started while the mouse button is still down in the strip; Windows takes it from there.
        /// </summary>
        void OnPocketDrag(Dictionary<string, object> m)
        {
            if ((MouseButtons & MouseButtons.Left) == 0) return; // let go already: no drag
            object raw; m.TryGetValue("items", out raw);
            var data = new DataObject();
            var files = new StringCollection();
            var texts = new List<string>();
            string link = null;
            foreach (var o in raw as System.Collections.IEnumerable ?? new object[0])
            {
                var d = o as Dictionary<string, object>;
                if (d == null) continue;
                string k = Json.Str(d, "k"), v = Json.Str(d, "v") ?? "";
                if (k == "file") { if (IsAllowedPath(v)) files.Add(v); }
                else if (k == "link" || k == "image") { if (IsWebUrl(v)) { texts.Add(v); if (link == null) link = v; } }
                else if (v.Length > 0) texts.Add(v.Length > 20000 ? v.Substring(0, 20000) : v);
            }
            if (files.Count == 0 && texts.Count == 0) return;
            if (files.Count > 0) data.SetFileDropList(files);
            if (texts.Count > 0) data.SetText(string.Join("\r\n", texts), TextDataFormat.UnicodeText);
            if (link != null)
            {
                // browsers and chat apps read a dragged link from this format too
                data.SetData("UniformResourceLocatorW", new MemoryStream(System.Text.Encoding.Unicode.GetBytes(link + "\0")));
            }
            try
            {
                pocketDragging = true;
                var effect = DoDragDrop(data, DragDropEffects.Copy | DragDropEffects.Link);
                Log.Info("Pocket: dragged out " + (files.Count > 0 ? files.Count + " file(s)" : "text") + (effect == DragDropEffects.None ? ", not taken" : ""));
            }
            catch (Exception ex) { Log.Error("Pocket drag", ex); }
            finally { pocketDragging = false; }
            PostToUi(new { type = "pocketDragEnd" });
        }
        bool pocketDragging;

        /// <summary>Copies a pocket item the Windows way: a file as a file (paste it into Discord), else as text.</summary>
        void OnPocketCopy(Dictionary<string, object> m)
        {
            string k = Json.Str(m, "k"), v = Json.Str(m, "v") ?? "";
            try
            {
                if (k == "file")
                {
                    if (!IsAllowedPath(v)) return;
                    var files = new StringCollection { v };
                    var data = new DataObject();
                    data.SetFileDropList(files);
                    string ext = Path.GetExtension(v).ToLowerInvariant();
                    if (ext == ".png" || ext == ".jpg" || ext == ".jpeg" || ext == ".bmp")
                        using (var img = Image.FromFile(v)) data.SetImage(new Bitmap(img));
                    Clipboard.SetDataObject(data, true);
                }
                else if (v.Length > 0) Clipboard.SetText(v);
            }
            catch (Exception ex) { Log.Error("Pocket copy", ex); }
        }

        void OnPocketForget(Dictionary<string, object> m)
        {
            // a picture fetched into data\pocket goes when it leaves the pocket; your own files are never touched
            string v = Json.Str(m, "v") ?? "";
            try
            {
                string full = Path.GetFullPath(v);
                if (full.StartsWith(Path.GetFullPath(PocketDir) + Path.DirectorySeparatorChar, StringComparison.OrdinalIgnoreCase) && File.Exists(full)) File.Delete(full);
            }
            catch (Exception) { }
        }

        /// <summary>The strip's pocket list after a restart: the shell re-allows the files that still exist.</summary>
        void OnPocketKnown(Dictionary<string, object> m)
        {
            object raw; m.TryGetValue("paths", out raw);
            var gone = new List<string>();
            foreach (var o in raw as System.Collections.IEnumerable ?? new object[0])
            {
                string p = o as string;
                if (string.IsNullOrEmpty(p)) continue;
                if (Path.IsPathRooted(p) && File.Exists(p) && pocketTrusted.Contains(SafeFull(p))) Allow(p);
                else if (!File.Exists(p)) gone.Add(p);
            }
            if (gone.Count > 0) PostToUi(new { type = "pocketGone", paths = gone });
        }

        /// <summary>Files the pocket held when Sidearm last closed (data\pocket.txt), so a page can't plant others.</summary>
        HashSet<string> pocketTrusted = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        void LoadPocketTrust()
        {
            try
            {
                string f = Path.Combine(Program.DataDir, "pocket.txt");
                if (File.Exists(f)) foreach (var l in File.ReadAllLines(f)) if (l.Length > 0) pocketTrusted.Add(SafeFull(l));
            }
            catch (Exception) { }
        }
        static string SafeFull(string p) { try { return Path.GetFullPath(p); } catch (Exception) { return p; } }
        void SavePocketTrust()
        {
            try { File.WriteAllLines(Path.Combine(Program.DataDir, "pocket.txt"), islandPaths.Where(File.Exists).Take(200).ToArray()); }
            catch (Exception) { }
        }

        void OnPocketMessage(string type, Dictionary<string, object> m)
        {
            switch (type)
            {
                case "pocketDrag": OnPocketDrag(m); break;
                case "pocketCopy": OnPocketCopy(m); break;
                case "pocketFetch": PocketFetch(Json.Str(m, "url"), Json.Str(m, "referer")); break;
                case "pocketSave": PocketSave(Json.Str(m, "name"), Json.Str(m, "data")); break;
                case "pocketForget": OnPocketForget(m); break;
                case "pocketKnown": OnPocketKnown(m); break;
                case "pocketOpen": OnDownloadCommand(m); break;
            }
        }
    }
}
