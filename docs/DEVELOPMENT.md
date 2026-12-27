# Sidearm — developer guide

Sidearm is a pocket browser for Windows that you draw over a borderless game with Alt + `, use for ten seconds, and holster. This guide covers the architecture, the message protocol, settings, the gotchas and testing (the changelog is in `CHANGELOG.md`): read the sections you need before touching the code.

## What it is

Sidearm is a small, always-on-top browser window for quick lookups mid-game. It doesn't replace your main browser: it's what you reach for when opening that browser would mean alt-tabbing out of a match. Tagline, used on the start page and tray: *Switching to your sidearm is faster than opening a browser.*

It is a C# WinForms shell around Microsoft's WebView2 (the Chromium engine built into Windows), with every visible surface written in plain HTML, CSS and JavaScript. **Current version: 0.9.7 · Recon** (Розвідка in Ukrainian).

**Non-negotiables**

- **Light first.** Sleep when holstered, free what isn't in use, and count every MB. A little extra memory is fine for real speed, never bloat.
- **Out of the game's way.** Draw and holster in one key, no focus stealing, nothing global that a game might need except the draw key (and Alt + G only while Sidearm is on screen).
- **Keyboard-first, mouse-friendly.** Every feature has a key, and the start page's Field manual lists all of them. A new feature isn't done until it's in the Field manual.
- **Restylable.** Colors live in CSS variables; a non-programmer can repaint `ui\sidearm.css`.
- **Honest.** Pages are untrusted; Sidearm never ships closed-source code (it loads the user's own copy of Modern for Wikipedia); no password manager (logins already persist in the profile).
- **Ukrainian first.** The default translation target is Ukrainian; no Russian services (Yandex was removed for this reason).

## Quick start

There is no .NET SDK or NuGet in the build, so it uses Mono's C# compiler against .NET Framework 4.8, which ships with Windows 10 and 11. Building works on Linux; running needs Windows.

1. **Build.** `./build.sh` in the project root runs `mcs -sdk:4.5 -platform:x64 -target:winexe` over `src/*.cs` and copies the DLLs, `ui/` and `assets/README.txt` into `build/Sidearm/`. A clean build prints only `built build/Sidearm`. It needs `mcs` (Mono), `llvm-rc` and Python 3 with `pefile`.
2. **Test.** `tests/run.sh` (add `ui` for headless screenshots; see Testing below).
3. **Package.** `tools/release.sh` puts the release files in `build/release/` (see Releases and updates below):
   - `Sidearm-<ver>-en.zip`: English, the build plus a `defaults.json` holding `{"language":"en"}`;
   - `Sidearm-<ver>-ua.zip`: Ukrainian, the build plus `{"language":"uk"}`;
   - a `.sha256` checksum for each.
   The updater takes either zip: it skips `defaults.json`, and each copy's language lives in `data\settings.json`. No spaces in the names (GitHub turns them into dots).
   The source code needs no zip of ours: GitHub attaches "Source code (zip / tar.gz)" to every release by itself.
4. **Never include `data\`** in a zip or a commit: it holds cookies and sign-ins. The script refuses if it finds one.

**Read the log after a release.** `data\sidearm.log` logs one line per event, and every version logs its name on the `starting` line, so you can tell which build produced which errors.

**WebView2 SDK.** `lib/` holds `Microsoft.Web.WebView2.Core.dll`, `.WinForms.dll` and `WebView2Loader.dll` (SDK 1.0.3856.49). Tested against WebView2 runtime 155.0.

## Architecture

*[Architecture diagram: shell (MainForm) hosting the strip view, tab views, Glance; pages talk to the shell through web messages]*

The shell is the only thing that touches Windows, the disk or the network on Sidearm's behalf. The views draw and report, and pages are treated as untrusted: they can only ask for a short whitelist of actions (see Message protocol).

**Life of a draw.** The draw key arrives as `WM_HOTKEY`. The shell remembers the game's window (for ghost mode), shows itself, resumes the suspended views and focuses the bar. It also starts a spare tab engine 1.5 s later. Esc or a click back into the game holsters: views are hidden and suspended 10 s later, the spare is thrown away, and tabs unload after 15 minutes. Pressing the hotkey twice within 450 ms searches the clipboard.

**Life of a page.** `NavigationStarting` resets the tab's counters and timer. `WebResourceRequested` runs every request through `FilterEngine.ShouldBlock`. The page script sends its classes and ids for cosmetic hiding and reports its language. `NavigationCompleted` logs the load time and Sidearm's share of it.

**Raven since 0.9.** Messages between friends' Sidearms go through the post office in `server/` (a Cloudflare Worker, one SQLite Durable Object per inbox). The engine, `ui/raven-core.js`, runs inside the strip page: WebCrypto keys, signed requests, AES-GCM, one WebSocket. With Raven on, the strip view is never suspended, because it holds the connection. The shell keeps the files (`RavenStore`, `data\raven\`) and draws the windows: the side tabs (`RavenTabs`, painted by WinForms, no web view) and the chat (`RavenWindow`, `ui/raven.html`, made on first use like the quick bar).

**Screenshots, drawing and the download box since 0.9.5.** Alt + S asks the page script for its picker (`shot-pick` with a one-time token); the page answers with the part you chose and what to do (`shot`), and the shell takes the picture through DevTools (`Page.captureScreenshot`, with `captureBeyondViewport` for the whole page). A picture to draw on opens `ui/draw.html` in a tab: the drawing is a list of items in the picture's own pixels, rendered on canvases; the shell only stores (`DrawStore`, `data\notes\drawings\`), copies, saves and sends. Alt + drag on a page draws the box in `inject.js`, which finds the pictures, file links and videos in it; the shell hands back a token only if Alt is really held, and downloads the ticked files itself (`MainForm.Downloads.cs`, the site's cookies from the engine). The scroll joystick and shape gestures (`ui/shapes.js`, pasted into the page script) live entirely in the page.

**Two more windows since 0.7.** The quick bar (`QuickBar`, `ui/quick.html`) and the video pop-out (`VideoWindow`) are top-level windows with their own web views in the same engine environment, so they share cookies, logins and recent searches. The quick bar is created on first use, suspended 30 s after it hides and dropped with the tabs after a long holster; the pop-out lives until it's closed, through holsters.

## Repository layout

The shell is one `MainForm` split into partial classes by concern. The UI is static files served from `https://sidearm.example/` (a WebView2 virtual host mapped to `ui\`).

| Path | What lives there |
| --- | --- |
| `src/Program.cs` | Entry point, version string and assembly details, single instance (mutex + `Local\Sidearm.Draw` event; `.ProvingGround.` names in the test copy), data folder (`AppDir\data`, else `%LOCALAPPDATA%\Sidearm`), WebView2 runtime check, `--tray` start, the test copy («Полігон») |
| `src/MainForm.cs` | Window, init, draw / holster (`DrawAsync`), sleep and unload, hotkeys, `HandleShortcut` (modifiers from the key event, no keyboard polling), UI-strip messages (`OnUiMessage`), layout, native window move, tray, quit |
| `src/MainForm.Tabs.cs` | `Tab` class, open / activate / close / recycle (LRU at `maxTabs`), session save and restore, view creation and `ConfigureContent`, page messages (`OnContentMessage`), context menu, per-site zoom, `PushTabs` |
| `src/MainForm.Pages.cs` | Ad blocking hooks and timing, reader, fog, per-site options, `PageInfo`, the injected page script and its config, settings page backend, `ApplySetting` |
| `src/Hdr.cs`, `src/MainForm.Hdr.cs` | 1.0: softer on an HDR monitor: what Windows says about each monitor, the arithmetic, the dark sheet over a window (`HdrShade`), the curve for pages |
| `src/MainForm.Theme.cs` | Light / dark / system, bottom tabs view, `GoHome`, `CurrentPageUrl` |
| `src/MainForm.Glance.cs` | Glance panel, image requests (copy, save, pop out, reverse search, WebP fallback) |
| `src/MainForm.Feel.cs` | Ghost mode, sound, gestures, clean-link copy, quick copy, amnesia |
| `ui/island.js` | 1.0: the island, a capsule centred in the strip: music from the now-playing model, downloads, timers, event bursts (`{type:'island', kind}` from the shell: download, shot, copied, raven, request, timerdone, plus the strip's toasts as notes), each with its own animation from `islandAnims`; the pocket (localStorage `sidearm.pocket`; files live in data\\pocket or are allowed paths); wheel volume, swipes, the hold-for-actions wheel. The open panel is frosted: it asks `islandBack`, the shell answers once with the page under it blurred to 40 × 40 pixels (`SendIslandBack`, `MiniPaint.Blur`), because CSS can't blur across web views. Uses `window.SidearmStrip` from app.js |
| `src/MainForm.Media.cs` | 1.0: the now-playing model: each tab's report from `inject.js` (media session + main media element), the one "now playing" sent to the strip as `nowPlaying`, and play/pause/next/previous/seek back to the page |
| `ui/player.js`, `ui/player.css`, `src/MainForm.Player.cs` | 1.0: Sidearm's controls over any page's main video, pasted into the page script at `/*SIDEARM_PLAYER*/` (the CSS as a string inside it, `PlayerScript`). A shadow root laid over the video; every error in it gives the site its own buttons back (`guard`, `player-err`). `CFG.player` = `PlayerCfg()`; its look is `player:…` in `screens`. The page sends `player-on/off/set/err` and `asmr`; the shell sends `player` with `cfg`, `motion` or `cover`. Volume over 100 % needs Web Audio, which is only used where the sound isn't cross-origin (`canBoost`), or the video would go silent. The shell file also has the pause key, the lock pause and `media-stale` |
| `ui/asmr.html`, `ui/asmr.js`, `ui/asmr.css`, `src/AsmrStation.cs`, `src/MainForm.Asmr.cs` | 1.0: the ASMR station. `AsmrStation` = the queue, the mix's settings and the angry games (`data\asmr.json`), `AsmrMix` = how far ASMR steps aside for a loudness; neither has a window (`tests/shell/AsmrTest.cs`). `MainForm.Asmr` plays the queue in a tab of its own (`Tab.Station`), silences the others without touching their own mute (`Silenced`, `Tab.Silent`), keeps its tab awake (`Tab.Stay`), reads the game's peak ten times a second while both sound (`AudioMeter.Peak`), and hears from Windows which window came to the front (`SetWinEventHook`, out of context, only once there is an angry game or the station was opened). Page ↔ shell: `asmr-get`, `asmr-op` / `asmr`, `asmr-level`, `asmr-say`; the page that plays gets `duck` |
| `ui/ytm.js` | 1.0: YouTube Music's looks (shell, and scope, cinema, radio from `ytm-rooms.js`), pasted into the page script at `/*SIDEARM_YTM*/`; null on every other site. A shadow root over the site's own player: it reads the `<video>`, the queue's elements and Google's `next`/`browse` for timed lyrics, and presses the site's own buttons. After 6 errors it removes itself. Tells the shell `ytm-lyrics`, `ytm-state`, `ytm-level` (only while the mini-player needs them), `ytm-look` and `ytm-sound` (the deck's keys); hears `{t:'ytm'}` Ads are dealt with in `inject.js` ("YouTube ads"): at music.youtube.com `fetch` answers from `/youtubei/v1/player` lose their ad fields; if two songs in a row then have nothing to play for 10 s, that is given up until the tab is new (`sidearm.keepads` in sessionStorage, a line in the log). |
| `ui/ytm-shell.js` | 1.0: the shell look's five forms (`sh*` settings) and its styles. `src/MainForm.cs` pastes it into `ui/ytm.js` at `/*SIDEARM_YTM_SHELL*/`, so it isn't a script of its own. Its blurred background is a 64 px picture made once per song, and the shelf only keeps the covers in sight, moved with transforms: nothing is blurred while it moves. Tells the shell `ytm-shell` (the form, the order of the buttons) and `ytm-do` (sleep timer, copy the link) |
| `ui/ytm-rooms.js` | 1.0: the scope, the cinema and the cassette (`aim*`, `kino*`, `deck*` settings; `ROOM0` has their first values). Pasted into `ui/ytm.js` at `/*SIDEARM_YTM_ROOMS*/`, before the shell. `lookShell(kind)` hosts a room: the room builds its scene and gives the shell's buttons, line, name and lyrics their places. `coming()` is the queue as the rooms see it, `comeNext()` puts it in a new order, `hands()` is the one handler for every drag. Class names start with `z-` and the styles sit in `@scope`, so they can't meet the site's or the shell's (state classes on the root need `:scope`). The font `Caveat.ttf` is the handwriting |
| `ui/mini.html`, `mini.js`, `mini.css` | 1.0: the mini-player's editor. `LOOKS` in `mini.js` lists what each look offers; a new setting needs a line there. Hosted by `src/MiniPanel.cs`, its messages are in `src/MainForm.MiniPanel.cs`, the pictures on the tiles in `src/MiniPreview.cs`. `tests/ui/mini-editor.json` holds every choice, and `MiniTest` checks it against the shell's lists (`node tests/ui/mini-ui-test.js en --write` after a change). The window is dropped as it closes: shown again after hiding, its WebView2 came up dead. |
| `src/MiniRecord.cs`, `src/MiniRecordHand.cs` | 1.0: the record look: forms `sleeve`, `tray`, `deck`, `disc`, and `Dock` (half behind a side of the screen). Everything is in U = 1/100 of the disc. `Lay()` says where the parts are (its `Body` is what is kept in `miniPlaces`; the window around it holds shadows and what slides out). `Wax()` paints the vinyl pixel by pixel once per size and color; only the label turns, or the whole disc when its color has a pattern. The side it is behind is kept in `miniPlaces` as `edge:side,along` The queue (`List`, `ListK` = how far open) is a panel beside the body, inside the same window: `ListAt` in the hand file picks the side and keeps it on the screen. |
| `src/MiniPill.cs`, `src/MiniPillHand.cs` | 1.0: the pill (`miniLook` is still called `island`). `PillStyle` = its settings (`pill*`), cleaned by `Clean` and `Fix`; `MiniPaint` part: phases 0 capsule, 1 card, 2 lyrics and queue, `PillK` is how far the way from `PhWas` to `Ph` is. The window always has the largest size and only the picture grows, upward in the lower half of the screen (`PillUp`). `MiniPlayer` part: one press is a wind, a move, a swipe, a sort or a button carried in the editor (`grab`). Frosted glass takes the screen under the window every 400 ms, 80 px small, with the window excluded from capture. The queue comes from `ytm-queue`, only while this look is on; its small covers are fetched when it is opened |
| `src/MiniSlim.cs` | 1.0: the strip and the ear (`strip*`, `ear*` settings, `Settings.Style(look)`). They share the pill's `PillStyle`, buttons, pages, shelf and hand (`MiniModel.Steps`); here are their shapes, heads and the strip's lanes. The head stays put and the rest grows from it. `Pull` is the ear's width under the finger, `FromW` where it was let go, `HideK` how far it has thinned out. `MiniPlayer.Listen` keeps the loudness of the last 40 songs in memory for the tape, the live line and the wave. Text too long for its place runs back and forth (`RunText`, full motion only) |
| `src/MiniTape.cs` | 1.0: the cassette (`cas*` settings, look `cas`): its shell, label, window, reels, keys and side B, all in ems of the player. It is one of the `Steps` looks, so pages, the shelf and most of the hand come from the pill; `PillStyle.Known` adds its `flip` key. `Ph` 2 is side B, `PillK` turns it, `DropK` drops a new cassette in, `Spin` is the reels, `Press` the key held down. `Lit` / `InkA` / `InkB` recolor the shared tabs and pages for paper. Winding with a held key loops `Sounds.Loop("deckWhir")` until `Hush` |
| `src/MiniCompact.cs`, `src/MiniCompactHand.cs` | 1.0: the compact player (`cmp*` settings, look `compact`), in ems: tile, showcase, cube, ticket, click wheel. `TileOf` picks the tile's layout from its size. The cube at rest is one face; on its way `Turned` draws each face once and lays it out column by column with its own perspective (GDI+ has none), about 10 ms a picture under Mono. `cmpCube` always holds all eleven buttons (`PillStyle.CubeOrder`), the first `cmpFace` are on the face. The hand's part (turns, the stub, the ring, the corner) is in `MiniCompactHand.cs`, called from `MiniPillHand.cs` |
| `src/MiniMark.cs`, `src/MiniMarkHand.cs` | 1.0: the bookmark (`mark*` settings, look `tab`), in ems: spine, shelf, ribbon, sticky notes, runner. `Ph` 1 = pulled out; a note's unrolled sheet is `Model.Sheet`. `Model.High` and `Model.Dpi` (the screen's) decide how long the ribbon, the notes and the runner's line are. The ribbon keeps its place as `rib:`, the others as `tab:`. The runner's window is as tall as the screen, but only its thin line and the cover take clicks |
| `src/MiniSubs.cs` | 1.0: the subtitles (`subs*` settings, look `subs`), in ems. `SubsOf` turns `Model.Lines` into lines with ends, with the pause before the first words as a line of its own; `ShownTo` is where the column stands. As the main look it's one of the `Steps` (`Ph` 1 = the card, 2 = with the queue); beside another look (`Aside`) or as a ghost its window is only the words. Its place is kept by its middle. The shadow and the glow are small blurred pictures of each row (`HaloOf`), the words themselves outlines. `MainForm.TranslateSubs` asks for a translation once a song |
| `src/MiniArc.cs`, `src/MiniArcHand.cs` | 1.0: the arc (`arc*` settings, look `hud`), in ems. Where it stands decides its shape (corner, edge, free). Around the crosshair (`aim`) its window lets every click through; the wheel shows while `arcHotkey` is held |
| `src/MiniPulse.cs`, `src/MiniPulseHand.cs` | 1.0: the pulse (`pulse*` settings), five forms fed by the level from `AudioMeter`. `tests/shell/ArcPulseTest.cs` draws and handles both |
| `src/MiniPaint.cs`, `src/MiniPlayer.cs`, `src/MainForm.Mini.cs` | 1.0: the mini-player. `MiniPaint` draws a `MiniModel` with GDI+ (no window, so `tests/shell/MiniTest.cs` draws every look; `SHOTS=<folder>` saves them); `MiniPlayer` is the `LayeredForm` (places, drag, wheel, pace, click-through for ghost, arc, subtitles and pulse); `MainForm.Mini.cs` feeds it from `NowPlaying` and the ytm messages. It redraws only when `Key()` changes and logs its cost when it closes. Text is drawn as outlines (`InkOf`), not strings: GDI+ snaps letters to whole pixels. Subtitles, pulse and arc beside another look are more `MiniPlayer`s (`miniExtras`). `src/AudioMeter.cs` reads how loud Sidearm's own sessions are from Core Audio (page timers sleep while holstered); `src/MenuSkin.cs` is the dark right-click menu |
| `src/MainForm.Island.cs` | 1.0: what feeds the island: downloads (DownloadStarting, progress throttled), screenshots, copied links, Raven, timers as `island` events; the pocket's native Windows drag (`pocketDrag` → DoDragDrop with files, text and links), copy, picture fetch into data\\pocket, files dropped from Explorer (CoreWebView2File) and the list of paths the strip may open (data\\pocket.txt) |
| `src/MainForm.Handoff.cs` | Send to a browser (Zen, Chrome, Edge…, private flags, fallback to the default browser), Ask AI providers, Gemini fill-in |
| `src/MainForm.Extras.cs` | Translate (page proxy), accent on the window frame, load timing, spare tab, warm start, background memory level |
| `src/MainForm.Trace.cs` | 0.9.8: the test copy's detailed log (navigation, messages, JS errors, memory); nothing runs in a real copy |
| `src/MainForm.Tools.cs` | 0.7: quick bar glue and its hotkey, timers, exchange-rate push, video pop-out, in-place translation batches, uBlock Origin Lite switching |
| `src/QuickBar.cs`, `src/VideoWindow.cs` | The quick bar window (borderless, topmost, hides on focus loss and hands focus back) and the video pop-out window (tool window, opacity in its system menu) |
| `src/MainForm.Paint.cs` | 0.8: makes sure the strip paints after a draw (`NudgeAfterShow`, the `painted` handshake, `KickView`) |
| `src/MainForm.Home.cs` | 0.8: the start page's notes (`data\notes.txt`, `AppendNote` for `n …`) and pinned sites (`data\pins.json`, `PinPage`). 1.0: its layout (`data\home.json`; `CleanHomeLayout` checks only the shape) and what its blocks ask for |
| `src/Shortcuts.cs` | 0.8.1: `Sidearm.lnk` on the desktop and in Start (IShellLink), and moving them along when a new copy starts in another folder. Sidearm is a tool window with no taskbar button, so these are how it gets pinned |
| `src/CrashCheck.cs` | 0.8.1: a `running.txt` note in `data\` while Sidearm runs; if it's still there at the next start, Windows' crash record (Application Error / .NET Runtime) is copied into the log |
| `src/ClipHistory.cs`, `src/MainForm.Clips.cs` | 0.9: clipboard history (`cb`, Alt + V). Memory only; no clipboard listener, see the gotcha |
| `src/FloatWindow.cs`, `src/PageWindow.cs`, `src/MainForm.Pop.cs` | 0.9: what the pop-outs share (opacity, ghost), the page pop-out window, and moving a tab's view into it and back. 0.9.5: no Windows caption; `FloatBar` is Sidearm's own strip (drag, ↩, ghost, ×, wheel = opacity, right-click menu) and the thin frame resizes |
| `src/LayeredForm.cs` | 0.9.5: a top window drawn with per-pixel alpha (`UpdateLayeredWindow`): smooth edges, clear pixels click through. Raven's side tabs and the mini-player use it. One DIB-backed canvas per window, reused for every picture; `MiniPaint.Layer` keeps the parts that don't change (the plate, the closed capsule, the outlined words) |
| `src/MainForm.Shots.cs`, `src/DrawStore.cs` | 0.9.5: screenshots (picker token, DevTools capture, copy / save / draw), the drawing page's backend, and the drawings kept in `data\notes\drawings\` |
| `src/MainForm.Downloads.cs` | 0.9.5: the Alt + drag box: the token, the folder, and the downloads (3 at a time, site cookies, `.part` until whole, never overwrites) |
| `src/GlanceRail.cs` | 0.9: Glance's round buttons, painted by WinForms; also the wing icon (a tiny SVG path reader) |
| `src/RavenStore.cs`, `src/MainForm.Raven.cs`, `src/MainForm.RavenUi.cs`, `src/RavenTabs.cs`, `src/RavenWindow.cs` | 0.9: Raven's files, its logic in the shell, the side tabs and the chat window |
| `src/MainForm.RavenAway.cs`, `ui/sounds/letter.wav` | 1.0: letters while holstered or in ghost mode. They're gathered for 0.9 s into one sound and one tray notification (`AwayText`), and a click opens the chat (`balloonKey`). `ShowQuietBalloon` calls `Shell_NotifyIcon` itself for `NIIF_NOSOUND`, with the window and id NotifyIcon keeps private, else Windows' ding plays over ours. Windows hides notifications over games while Do not disturb is on (its automatic rules); the sound still plays. `tools/letter_sound.py` makes the wav |
| `ui/raven-core.js`, `ui/raven.html`, `ui/raven.js`, `ui/avatars/` | 0.9: Raven's engine (also runs in Node for tests), its window, and the five avatars (WebP for pages, a 144 px PNG for the side tabs) |
| `ui/draw.html`, `draw.js`, `draw.css`, `ui/draw/` | 0.9.5: the drawing page and its tool pictures (the pen and the brush are the project's own art) |
| `ui/gesture-trail.js` | 1.0: how a gesture's line looks (`SidearmTrail`): smoothing, eight looks, particles, the finish. Only drawing: recognition gets the raw points. Pasted into the page script like shapes.js, at `/*SIDEARM_TRAIL*/`; a new look needs a `DRAW` entry, `GestureTrails` in Settings.cs and an option in settings.html |
| `ui/shapes.js` | 0.9.5: shape recognition ($1-style, 32 points) for gestures and the magic pen; also loaded by Node tests and the settings page's recorder |
| `ui/picture.js` | 0.9.5: squeezes a picture into a sharp WebP under Raven's limit (~240 KB), for the drawing page and the chat |
| `server/` | 0.9: the post office (see `server/README.md`); deployed by `.github/workflows/deploy-post-office.yml` on every push that touches it |
| `src/Updater.cs`, `src/MainForm.Update.cs` | 0.8: update check against GitHub Releases, download + SHA-256 check, file swap with `.old` copies, rollback, and the toast / Settings glue |
| `src/Rates.cs`, `src/Sounds.cs`, `src/Ublock.cs` | NBU exchange rates with a fallback and a disk cache; the synthesized sounds (1.0: the timer chime plus interface sounds, master volume); uBlock Origin Lite download, unpack and enable |
| `src/FilterEngine.cs`, `Adblock.cs` | ABP-syntax filter engine (host fast path, token index, cosmetic rules by class / id) and list download and weekly update |
| `src/Lookup.cs` | Word look-up: dictionaryapi.dev (time-boxed), Wiktionary, Wikipedia summary, Google translate with fallbacks, `TranslateBatch` for in-place translation, cache, 40/min limit |
| `src/CleanLinks.cs` | Strips tracking parameters and unwraps redirect links |
| `src/Extensions.cs` | Finds Modern for Wikipedia in the user's browsers and loads it |
| `src/Settings.cs`, `Sites.cs`, `Native.cs`, `ImageWindow.cs` | Settings model and migrations (also `Json` and `Log` helpers), per-site choices, P/Invoke, the pop-out image window |
| `src/Lang.cs`, `ui/i18n.js`, `ui/lang/uk.js` | Interface language: one Ukrainian dictionary (exact strings, `{1}` templates, and a `page` section for `inject.js` and the reader) used by the shell and Sidearm's pages; `defaults.json` next to the exe sets first-run values for the shared zip |
| `ui/chrome.html`, `app.js`, `query.js` | The strip: command bar, palette, tabs (patched in place), ticker, timer readout, shield panel. `query.js` resolves input (prefixes, calculator, units, money, timers, URLs) and knows the sites for Tab search (`SITES`, `siteMatches`, `onSite`). A search on a ready site is kept among the recent ones as `Steam ⇥ words`, one on a prefix as `y words`. `chrome.html?view=tabs` is the bottom tab strip |
| `ui/quick.html`, `quick.js` | The quick bar page (same `query.js`, shares recent searches through `sidearm.recent.v1`) |
| `ui/pop.html` | Host page for YouTube and Twitch embeds in the video pop-out (they refuse to play without a referrer or `parent`) |
| `ui/inject.js` | Runs in every page: keys, look-up card, cosmetic hiding, fog, force dark, Glance links, gestures (directions and shapes), image viewer, page language, video detection, in-place translation; 0.9.5: the scroll joystick, the Alt + drag box and its list, the screenshot picker |
| `ui/look.js` | Accent, second color, gradient tint, `wash` (both colors over the start page), `paper` (the pages' own color for `tone`), grain and `tone` (surfaces, lines and words in the accent's hue, exactly as light as they were) from the user's colors, shared by all of Sidearm's pages. `PLAIN` repeats the themes' own values, `tests/look.test.js` checks that; `Toned` in MainForm.Extras.cs does the window's frame. The Workshop's Color tab sends `home-look-set` |
| `ui/newtab.html` | Start page: the blocks (below) and the Field manual |
| `ui/home-layout.js` | 1.0, the Workshop: the start page's layout as plain data (rows of one or two blocks, styles, the look, four ready layouts) and every change to it. No DOM, runs in Node |
| `ui/blocks.js` | 1.0: the blocks themselves, `SidearmBlocks.add(type, { name, about, icon, styles, opts, on, make })`, plus the themes and fonts. An option is a switch, or one of several choices, and can belong to some styles only. All looks of the notes share data\notes.txt: `# Name` starts a folder, `[x] ` is a task that's done. A new block, style or theme goes here; the editor, its small pictures and the cleaning pick it up by themselves |
| `ui/home.js`, `ui/home.css` | 1.0: puts the layout on the page, hands blocks their data from the shell (in the editor, samples from `B.samples` for every kind there is nothing of yet; `B.none` decides, writing always goes to the real data), one shared clock (none while the page is hidden) |
| `ui/themes/<name>.css`, `ui/themes/<name>/` | 1.0: a Workshop theme's colors, letters, ornaments and pictures. To add one: `B.themes` in blocks.js (backdrops, the blocks' styles, its icon), `SKINS` in look.js, this stylesheet (tokens at `:root[data-skin][data-theme], .skin-x.skin-x`, the block rules in `@scope`, so the Workshop can show a theme inside another), `PALS` in inject.js (cards over websites), `Skins` and `Pick` in MainForm.Theme.cs (what Windows draws). Then `node tests/ui/home-ui-test.js uk dark <name>`. With Alpha nothing may change by a pixel |
| `ui/screens.js`, `ui/screens.css` | 1.0: the looks of the other screens. `SidearmScreens.all` lists them with each theme's usual one; the chosen look is `data-look` on the page's root, kept in the setting `screens` (`settings:lock,…`, empty = the theme's). It draws the brush button and its small pictures, for the page and for Workshop → Screens |
| `ui/settings-looks.js`, `ui/settings-looks.css` | 1.0: the looks of Settings. They move the page's real rows and controls about, so a new setting needs nothing here; every rule is under `:root[data-look="…"]`, and the list stays as it was |
| `ui/raven-looks.js`, `ui/raven-looks.css` | 1.0: Raven's looks. raven.js draws the chat and the list; a look may put its own `top`, `thread`, `hand` or `list` in place of a part (the comment at the top of the file) |
| `ui/search-looks.js`, `ui/search-looks.css` | 1.0: the card, the fan and the command line for the strip's list (app.js, `paintLook`) and the quick bar. In the strip their boxes float over the page: `data-spot` marks them and app.js sends them to the shell as the `spots` of a layout cut |
| `ui/notes.html`, `ui/notes.js`, `ui/notes.css`, `ui/notes-model.js` | 1.0: the notes on a page of their own, in three looks. Still the one `notes.txt`: `# Name` starts a folder, an empty line ends a note, `[x] ` / `[ ] ` are ticks. notes-model.js reads and writes the text and must give back an untouched file byte for byte (line ends aside) |
| `ui/draw-looks.css` | 1.0: the drawing page's pencil case and capsule; draw.css alone is the column at the side. The room around the sheet is the padding of `.dw-wrap`: `fit()` reads it |
| `ui/strike-code.js`, `ui/strike.js`, `ui/sounds/`, `src/MainForm.Strike.cs`, `src/Sounds.Strike.cs`, `tools/strike-sound.sh` | 1.0: the secret on the arrow keys (↑ → ↓ ↓ ↓). The code and its plate are pasted into the page script at `/*SIDEARM_STRIKE*/`; the shell takes a picture of the page and draws over it from an isolated world (DevTools), because the picture may show frames of other sites that the page may not read. The sound is CC0 recordings mixed by the tool; `tests/strike.test.js` checks that the blast is heard when it is seen. Not in the field manual on purpose |
| `ui/draw-tool.js` | 1.0: the live tool on the drawing page, a small solid drawn on its own canvas (`#hand`) once a frame; springs for the lean, the hair and the height; nothing runs at rest. draw.js draws the line first and then calls `holdTool()`. `dipTips()` in draw.js swaps the tip's color in the toolbar's pictures: if a tip's fill in `ui/draw/brush.svg` or `marker.svg` changes, change `TIPS` too. `tests/ui/draw-tool-ui-test.js` |
| `ui/manual.js` | 1.0: the field manual, every command in one list. A new key or command goes here: the start page's manual, the block "Keys and tips" and the page of keys all read it. `combo()` finds the keys in a line for the drawn keyboard |
| `ui/keys.html`, `ui/keys.js`, `ui/keys.css` | 1.0: the page of keys in three looks: list, keyboard, by the moment |
| `ui/cards-model.js`, `ui/cards.html`, `ui/cards.js`, `ui/cards.css` | 1.0: Raven's cards. The model says which card a letter is (`kinds`, `frames`, `deck()`), the page shows it as an album or a table. The shell answers `cards-*` only to this page (`OnCardsMessage` in MainForm.Home.cs) |
| `src/Together.cs`, `src/MainForm.Together.cs` | 1.0: listening together and pings. `Together.cs` has no windows in it: the song, the state, when a follower winds (`TogetherFollow`). `MainForm.Together.cs` is both sides at work: who shares, who follows, their tab, the daily limit |
| `ui/together.js`, `ui/together.css`, `ui/ping.js` | 1.0: a song and a ping in Raven's window, the bar "together with", the chips over the message box; and pointing at a spot on the drawing page |
| `ui/live.js` | 1.0: the live backdrops (`B.live` in blocks.js), fetched only by a page that wears one. The relief and the light are shaders (WebGL 2; without it the page takes the still `topo` or `glow`), the patterns are plain canvas lines that draw only what is new. Frames are asked for by the pointer, a scroll or a change and stop when all has settled (`SidearmLive.running()`); hidden = none; calm or no motion = a still picture |
| `ui/contours.svg` | The Contours backdrop, drawn by `node tools/contours.js 7 > ui/contours.svg` |
| `ui/icons/`, `src/ThemeIcon.cs` | 1.0: the program's icons to pick from. Files, except the crosshair, which is drawn in any color and is the usual one since 1.0 (`assets/sidearm.ico`, the exe's own icon, is the same in brass). `B.icons` in blocks.js and `Icons` in MainForm.Theme.cs list them |
| `ui/workshop.js`, `ui/workshop.css` | 1.0: the editor, loaded only when you press the pencil or E: dragging, the seam between two blocks, the sheet, undo |
| `ui/settings.html`, `settings.js` | Settings page (talks to the shell with `settings-*` messages) |
| `ui/reader.js`, `ui/vendor/` | Reader overlay around Mozilla Readability 0.6.0 |
| `ui/sidearm.css`, `ui/fonts/` | The whole theme; NV Bitter, NV Jost, Sourcerer (OFL). The .woff2 ones are the start page's extra fonts (`home.css`), loaded only when picked |
| `assets/` | Icon, exe config, README.txt (copied next to the exe), the version-resource template `sidearm.rc.in`, the app manifest, `pe_stamp.py` |
| `seed/` | Old starter filter lists, kept for offline development only: not shipped since 0.7 (`Adblock` still uses `seed\` beside the exe if one exists) |
| `tools/` | `uk_add.py` (add Ukrainian strings), `release.sh` (the zips and checksum for a GitHub release) |

## Message protocol

Everything talks through WebView2 web messages: pages call `chrome.webview.postMessage(obj)`, the shell answers with `PostWebMessageAsJson`. Strip messages use the key `type`; page messages use the key `t`. The shell checks the sender every time: the strip only from `https://sidearm.example/chrome.html`, settings messages only from `settings.html`, and page requests only from the active tab or the Glance.

**Strip → shell** (`OnUiMessage` in `MainForm.cs`)

| type | Fields | Does |
| --- | --- | --- |
| `ready` |  | Strip loaded: shell sends `init`, `tabs` and running `timers` (the bottom strip gets its own copy) |
| `layout` | `chrome`, `full` (device px), `cut` | Strip height at rest and with the palette or panel open; the shell resizes the strip view and clips it to the panel |
| `navigate` | `url`, `newTab` | Go. `https://sidearm.example/ai?q=` is the Ask AI prefix and is intercepted |
| `tab` | `op`: activate, close, new, home, reopen, cycle, move; `id`, `dir`, `to` | Tab actions |
| `nav` | `op`: back, forward, reload, stop | Navigation on the active tab |
| `page` | `op`: reader, fog, translate, popout, ublock, ads, fogAuto, dark, lookup, trAuto; `on` | Shield panel actions and per-site switches |
| `mute` | `id`, optional `on` | Mute or toggle a tab |
| `zoom` | `op`: in, out, reset | Page zoom, remembered per site |
| `glance` | `op`: promote, newtab, zen, zenPrivate, close | Glance controls in the ticker |
| `zen` | `url`, `private` | Send to the chosen browser (the name is historical) |
| `copy` | `text`, `clean` | Clipboard; `clean` runs it through `CleanLinks` |
| `timer` | `op`: start (`seconds`, `label`) or cancel (`id`, none = all) | Timers from the bar and the strip's countdown readout |
| `cmd` | `name`: reopen, settings, unmute, ghost, translate, popout | Toast actions and buttons |
| `dragStart`, `opacity`, `pin`, `holster`, `clipSearch`, `focusContent`, `log` |  | Window chores (`dragStart` is sent once the pointer has moved 3 px with the button down) |

**Shell → strip**: `init` (theme, bangs, hotkeys, browser and AI names, look, tabs position), `tabs` (tab list with audio state, page info for the shield panel, Glance), `mem`, `focusBar`, `runQuery`, `drawn`, `holstered`, `toast` (with an optional action button), `pinned`, `opacity`, `ghost`, `amnesia`, `room` (window height, so the panel never runs off the bottom).

**Page → shell** (`OnContentMessage` in `MainForm.Tabs.cs`)

| t | From | Does |
| --- | --- | --- |
| `cosmetic` | any tab | Sends the classes and ids on the page; shell answers with `cosmetic-css` hiding rules |
| `reader-size`, `img` | any tab / active or Glance | Saves reader text size; image viewer actions |
| `tr-batch` | any tab, only while in-place translation is on for it | Up to 60 texts / 6,000 characters, at most 400 batches a page; answered with `tr-result` |
| `esc`, `focusBar`, `home` | active or Glance | Holster or close Glance, jump to the bar, start page |
| `glance`, `glance-close` | active or Glance | Open or close a Glance |
| `strike` | active or Glance | `n` arrows of the secret code (3-5), `x`, `y` = the pointer; at most one strike at a time. The bar sends `{type:'strike', n}`, which comes back to the page as `strike-show` |
| `gesture` | active or Glance | `a` = one action name from `Settings.GestureActions`; throttled |
| `pagelang` | active | Page language for translation offers |
| `hasvideo` | active | A video started playing: offers Pop out in the panel and the context menu |
| `tr-state` | active | In-place translation on / off, and whether Google stopped answering |
| `lookup` | active or Glance | Word look-up; answered with `lookup-result` |
| `claude`, `search` | active | Ask AI or search a selected word; throttled to one per 1.5 s |
| `fog-done`, `reader-none` | active | Results to show as toasts |
| `settings-get`, `-set`, `-bangs`, `-action` | settings page only | Settings changes |
| `home-layout-set` (`layout`), `home-run` (`text`, `newTab`), `home-media` (`a`: toggle, next, prev, seek with `v` seconds), `home-words` (`on`: a block shows lyrics, so YouTube Music should fetch them), `home-timer` (`op`, `seconds`, `label`, `id`) | start page only | 1.0: keep the layout; what the search, music and timer blocks do. The shell sends `home-layout`, `home-now`, `home-timers`, `home-rates`, `home-mem` and `home-words` |
| `home-get`, `notes-set`, `pins-set` | start page only (`IsStartPage`) | 0.8: read the notes and pins, save the notes box, save the pin list (cleaned: http(s) only, at most 12) |
| `lookup-off` | active | 0.8: Alt held over a word on a site where look-up is switched off; the shell offers to turn it back on |
| `yt-ad` | any tab | 0.8: the YouTube ad skipper did its thing (logged once) |

**Shell → page**: `cfg` (look-up, `siteOff`, gestures), `alt` (`down`: Alt relayed from the command bar, 0.8), `notes` / `pins` (start page), `theme`, `dim` (behind a Glance), `lookup-result`, `lookup-sel`, `lookup-cancel`, `cosmetic-css`, `fog`, `dark`, and `settings` / `settings-msg` for the settings page.

**Since 0.7.** Shell → strip also sends `timers` (`now`, `list` of `id`, `label`, `ends` in ms) and `rates` (the NBU snapshot); `init` carries `rates`, `currency` and `quickHotkey`. Shell → page adds `tr-inplace` (`on`, `to`) and `tr-result` (`id`, `texts`, or null when Google refused). The quick bar page talks to `QuickBar.cs` with `type: "quick"` and an `op`: `ready`, `layout` (`h`, device px), `go` (`url`, `newTab`), `zen`, `copy`, `timer`, `esc`, `settings`; the shell answers with `init`, `show`, `rates` and `timers`. The video pop-out takes only `esc`, plus `open` (`url`) from `pop.html`.

**Since 0.8.1.** Strip → shell also sends `away` (the pointer reached the strip); shell → page relays it as `away`.

**Since 0.9.**
- Strip → shell: `clip` (`op`: restore with `id`, clear, get), `raven` (the engine's events: `identity`, `online`, `incoming`, `request`, `log`, and `result` with the `req` of a question), `ravenSend` (`key`, `text`, `withPage`: the bar's @name). `page` takes `op: "popPage"`; `cmd` takes `ravenRequests`.
- Shell → strip: `clips` (`list` of `id`, `kind`, `text` (first 300 characters), `chars`, `thumb`, `w`, `h`, `at`), `prefill` (`text`: Alt + V opens the bar on `cb `), `raven-friends` (`list` of `key`, `name`, `av`) and `raven` with an `op` for the engine: `start` (`server`, `identity`, `friends`), `stop`, and questions with a `req`: `friends` (`friends`, `push`), `invite`, `readCode` (`code`), `request` (`code`, `profile`), `send` (`to`, `id`, `body`), `delete`. Messages starting `{"type":"raven` or `{"type":"clips"` never go to the bottom tab strip.
- Start page → shell: `raven-open` (`key`, or `*` for all chats); shell → start page: `raven-home` (`raven`: `on`, `title`, `requests`, `total`, `list`).
- `raven.html` ↔ `RavenWindow` (only from that page): page sends `ready`, `close`, `mode` (`mode`, `key`, `focus`), `read`, `send` (`key`, `text`, `url`, `title`), `link`, `copy`, `invite`, `readCode`, `add` (`code`, `alias`), `accept`, `reject`, `remove`, `rename`, `pin`, `settings`, `layout` (`h`); the shell sends `state`, `chat` (`key`, `msgs`), `show` (`mode`, `key`, `page`), `invite`, `code`, `added`, `accepted`, `error`.
- Quick bar → shell: `op: "clip"` (`id`); shell → quick bar: `clips`, `raven-friends`.
- Raven's messages themselves (what the post office carries) are described in `ui/raven-core.js` and `server/README.md`.

**Listening together and pings (1.0).** The post office knows nothing about them.
- Between friends: a song is a `msg` with its link and `song` (`sid`, `vid`, `site`: ytm or yt, `title`, `artist`, `dur`); a ping is a `pic` whose circle is part of the picture, with `ping` (`x`, `y` from 0 to 1). Older versions show a link and a picture. The players talk with `hello` messages that carry `tg` (`op`: join, state, leave, over), which older versions ignore. `tg` counts only when it arrives live, never from the waiting letters, and the address of a song is always built here from its id.
- Whoever sent the song leads. A state goes out only when something changes (song, pause, speed, a jump), at least 3.5 s apart and at most 220 a day to one friend, out of the 300 letters the post office takes. The follower works out the difference between the two clocks from the times in `join` and `state`, and winds when it is more than 0.7 s off.
- `raven.html` → shell: `tgSong` (`key`, `text`), `tgJoin` (`key`, `id`), `tgBack`, `tgStop`, `ping` (`key`); shell → `raven.html`: `tg`, also inside `state` (`page`, `now`, `guest`, `host`). Drawing page: `draw-load` with `then: "ping:KEY"` or `"ping:KEY:x:y"`, and `draw-send` with `ping`, `url`, `title`. Raven's cards: `cards-tg`. Strip → shell: `cmd` `tgJoin`, `tgStop`, `tgBack`; shell → strip: `islandTg` (`tg`, the same view, or null when nobody listens; `tab` says which tab has the shared song).
- Shell → page: `media-load` (YouTube Music: play this id in the player that is there), `media` with `rate`; the page's media report has `vid`.

**Since 0.9.5.**
- Page → shell: `shot-open` (`token`: the picker is up), `shot` (`token`, `kind`: area / visible / full, `op`: draw / copy / save / send, `x`, `y`, `w`, `h` in CSS px of the viewport, `sx`, `sy` scroll, `dpr`), `dl-select` (`n`; answered with `dl-token` + `folder` only while Alt is down), `dl-folder` (`token`; opens a folder picker, answered with `dl-folder`), `dl` (`token`, `items` of `url` + `name`, `page`; once per token, ≤ 300; progress comes back as `dl-progress`: `done`, `failed`, `total`, `finished`), `joy-speed` (`v` 1-10). Shell → page: `shot-pick` (`token`, `raven`), `cfg` also carries `myGestures`, `joy` (`on`, `speed`, `key`) and `selColor`. `gesture` takes the new actions (`popPage`, `shot`, `draw`, `clips`, `send`, `raven`, `ghost`, `mute`, `reader`, `translate`; `joystick` stays in the page).
- Drawing page (`draw.html`, `IsDrawPage`) → shell: `draw-get` (`shot` token or `id`), `draw-save` (`id`, `req`, `title`, `doc`, `png`, `bg` the first time, `thumb`, `w`, `h`), `draw-copy` (`png`), `draw-export` (`png`, `title`), `draw-send` (`key`, `data` WebP, `w`, `h`, `text`), `draw-delete`, `draw-folder`, `draw-close`. Shell → drawing page: `draw-load` (`id`, `fresh`, `title`, `bg`, `doc`, `then`: "", send or send:KEY, `cfg`: accent, theme, Raven friends), `draw-saved`, `draw-done`, `draw-sent`, `draw-error`.
- Start page → shell: `drawings-get` (`all`), `drawings-open` (`id`, or null for a blank sheet); shell → start page: `drawings` (`list` of `id`, `title`, `updated`, `shot`, `thumb`, and `total`).
- `raven.html` → shell: `drag` (move the window), `dock` (back beside Sidearm), `pic` (`name`; answered with `pic` + `data`), `picOpen`, `sendPic` (`key`, `data`, `w`, `h`, `text`), `shot` (`key`: the camera). Messages carry `pic`, `w`, `h`.
- Strip: `page` takes `op: "shot"`; `cmd` takes `showSaved`, `shot`, `draw`.
- Raven's pictures on the wire: a message with `t: "pic"` (`img` data URL, `w`, `h`) sealed like any other, sent with `pic: true`; the post office lists it without its contents and the engine asks for it (`get` → `one`). See `server/README.md`.

**Since 0.8.** Strip → shell also sends `painted` (answer to `drawn`, from an animation frame), `alt` (`down`) and `note` (`text`); `cmd` takes `update` and `lookupOn`. The quick bar sends `op: "painted"` after `show` (which now carries `ox`, where the pointer is) and `op: "note"`.

The page script's config is baked in at injection: `InjectScript()` replaces `/*SIDEARM_CFG*/{}` in `inject.js` with JSON, and (0.9.5) `/*SIDEARM_SHAPES*/` with `ui/shapes.js` up to its `/*EXPORT*/` line, so the recognizer is a local of the page script and leaves no global on the page. Changing a setting re-registers the script for future pages and posts `cfg` to open ones.

## Settings and data files

Everything the user can change lives in `data\settings.json`, and the settings page edits the same file. Property names on `Settings` are lowercase on purpose because they are what the user sees in the file.

- **Adding a setting:** give it a property and a default in the constructor, then validate it in `Settings.Load`. If it has a side effect, handle it in `ApplySetting`. Finally add a row to `settings.html`. Simple controls use `data-bool`, `data-range` (+ `data-scale`), `data-num`, `data-choice`, `data-select` and `data-text`, and `settings.js` wires those up generically.
- **Migrations:** `defaultsVersion` (currently 7; 7 moved ↓→ / ↓← from your browser to the start page / a new tab, unless they'd been changed). When an update must change an existing user's value (new prefixes, a renamed field like `zenPath` → `browserPath`), bump `CurrentDefaults` and branch on the old number in `Load`.
- **Motion and sound (1.0).** `motion` (auto / full / calm / off) is resolved by `MainForm.ResolveMotion` (auto: Windows' animation effects, `SPI_GETCLIENTAREAANIMATION`; off there = off; `disableGpu` = calm) and goes out in `init` as `motion`. The strip sets `data-motion` on its root and saves `sidearm.motion` in localStorage; `look.js` puts it on every other own page and follows changes. `sidearm.css` holds the motion tokens (`--t-fast` .09 s, `--t-med` .16 s, `--t-slow` .24 s, `--ease-out`, `--ease-spring`): every transition and animation uses them, and `data-motion="off"` stops all of them, `calm` stops keyframe animations except the tab spinner. Page scripts (`inject.js`) don't follow it yet. `Sounds` (was `Chime`) synthesizes each sound once per volume (16-bit PCM, a few KB) and plays it async; `sounds` switches the interface sounds, the timer chime always rings; `soundVolume` 0-100, 60 = the old chime's loudness, squared to a gain. Nothing repeats faster than 80 ms.
- **HDR (1.0).** `Hdr.Query` asks the display driver (`DisplayConfigGetDeviceInfo`) which monitors are in HDR and their SDR white level (`DISPLAYCONFIG_SDR_WHITE_LEVEL`, 1000 = 80 nits). It is asked again on a display change and every 4 s while a window is up, because nothing tells when Windows' slider moves. Two steps, in nits: `HdrShade`, a black see-through owned window over each of Sidearm's windows, brings everything to `hdrLevel`; and `soften` in inject.js bends the light tones of pages in tabs down to `hdrWhite` with an SVG filter on the root (`Tab.Soft` is the curve a page has now). The strip, Raven and the quick bar get only the first step; the drawn windows (mini-player, side tabs) and the engine's own menus get neither. `CaptureTrue` takes the curve off for a DevTools screenshot; the sheet is a separate window and is kept out of screen capture. Without HDR there is no sheet and no filter. Log: `HDR: DISPLAY1 HDR, white 320 nits; …`. Tests: tests/shell/HdrTest.cs, tests/ui/hdr-ui-test.js.
- **Outside edits:** a `FileSystemWatcher` reloads the file when it's edited by hand and applies the changes live. It ignores Sidearm's own saves for 2 seconds (`Settings.LastSelfSave`).

| File in data\ | Holds |
| --- | --- |
| `settings.json` | All settings, window position, `videoBounds` of the pop-out |
| `session.json` | Open tabs and the active one (empty in amnesia mode) |
| `sites.json` | Per-site choices: `allowAds`, `autoFog`, `forceDark`, `readerSize`, `noLookup`, `autoTranslate` |
| `zoom.json` | Per-site zoom (`wikipedia.org`); per-host entries from before 0.8 still win for their host |
| `notes.txt` | 0.8: the start page's notes box (amnesia mode doesn't touch it) |
| `home.json` | 1.0: the start page's layout, `{ v, rows: [{ b: [ids], r }], blocks: { id: { style, … } }, look }`; missing = the page as it always was |
| `pins.json` | 0.8: pinned sites, `[{ title, url, icon }]`; missing = the two examples |
| `raven\identity.json` | 0.9: Raven's keys (two P-256 key pairs as JWK, made by `raven-core.js`). Whoever has this file can write as you. Not DPAPI-protected on purpose: CryptUnprotectData is what password stealers call, and scanners judge by it |
| `raven\friends.json` | 0.9: friends (`key`, `dh`, `name`, `alias`, `av`, `pinned`, `status`: friend / waiting / request, the four words, `unread`) |
| `raven\history.json` | 0.9: the last 200 messages with each friend (0.9.5: `pic`, `w`, `h` for a picture) |
| `raven\pics\` | 0.9.5: pictures from and to friends, one file each, named by the message id; removed with the message, the friend, or Delete |
| `notes\drawings\` | 0.9.5: drawings: `<id>.json` (the items, to keep editing), `<id>.bg.png` (the screenshot under them, written once), `<id>.png` (the finished picture), `<id>.jpg` (thumbnail), `index.json` (id, title, time, size) |
| `update\` | 0.8: `pending.json` while a fresh update is unconfirmed, `failed.txt` after a failed install, the download while it runs |
| `rates.json` | The last exchange rates (`date`, `source`, hryvnias per unit) |
| `filters\` | Downloaded filter lists (EasyList, EasyPrivacy, EasyList Cookie), refreshed weekly; downloaded on first start since 0.7 |
| `extensions\` | The imported copy of Modern for Wikipedia, and `ublock-lite\` when uBlock Origin Lite was picked |
| `webview\` | The browser profile: cookies, cache, logins, extension state |
| `sidearm.log` | One line per event; rolled to `.old` past 1 MB |

The strip mirrors a few values into the UI origin's localStorage for pages that load before the shell can answer: `sidearm.theme`, `.look`, `.bangs`, `.hotkey`, `.ghostkey`, `.quickkey`, `.gestures`, `.browser` and `.ai` (start page and settings read them), plus `sidearm.recent.v1` (recent searches).

## Gotchas

Each of these cost a build to learn. Read them before changing the area they touch.

**WebView2 and WinForms**

- **A visible view refuses to suspend.** WinForms doesn't tell the engine about visibility while the form is hidden, so `TrySuspendAsync` failed every time in 0.1. `SetViewVisible` sets the controller's `IsVisible` directly, through reflection on the private `_coreWebView2Controller` field. Always hide a view through it before suspending.
- **A hidden control never initializes** unless its handle exists: read `v.Handle` before `EnsureCoreWebView2Async`.
- **Keys:** accelerator keys (Ctrl or Alt combos, F-keys, Esc) reach the shell through the WinForms `KeyDown` event and `HandleShortcut`. Plain keys don't, so single-key features (Home, `/`, Esc in pages) live in `inject.js`. Reader and fog are Alt + R and Alt + F, and mute is Alt + M, so they never fire while typing.
- **Context menu:** `ContextMenuRequested` only fires if the page didn't cancel `contextmenu`. Gestures use this to swallow the menu after a stroke; on Windows, `contextmenu` arrives after `mouseup`. The built-in item named `copyLinkLocation` is swapped for a clean-link copy.
- **The strip is a separate view laid over the page.** To show the palette or panel, it reports its full height (`layout`) and the shell grows the view; anything taller than the window must scroll inside it (`room`). Report heights in device pixels (CSS px × devicePixelRatio).
- **Zero-height views don't get animation frames.** The bottom tab strip starts hidden, so its layout uses `setTimeout`, not `requestAnimationFrame`.
- **Every network request passes through the UI thread** (`WebResourceRequested`) while ad blocking is on. Keep `CheckRequest` cheap; its cost per page is measured and shown in the shield panel.
- **Connections are kept separate per site**, so warming one up from the strip doesn't help the page. Preconnect was tried and dropped.
- **Ghost mode** turns on WS_EX_LAYERED plus WS_EX_TRANSPARENT through `CreateParams` + `UpdateStyles`. Set `Opacity` first (it makes the window layered), then add click-through. Untested risk: if pages render blank under a layered window, switch to a DWM-thumbnail overlay.
- A web view can't be see-through over another web view (they're separate windows). When the strip grows for the shield panel, `ClipStrip` cuts its window region down to the bar plus the panel, so the page shows beside it. The palette is full width, so it isn't clipped.
- Translation of the interface: English stays in the code. `ui/i18n.js` translates Sidearm's own pages as they render (text nodes and title/placeholder, skipping tab titles and page content), and the shell's toasts and menus go through `Lang.T`. A new string only needs an entry in `ui/lang/uk.js`; strings with a variable part go in `templates` with {1}, {2}.
- **Never poll the keyboard.** `GetAsyncKeyState` is what keyloggers use, and with the clipboard, hotkeys and the Run key it made VBA32 call 0.6.1 `Trojan.MSIL.InfoStealer.gen`. Shortcuts take modifiers from the key event (`KeyData`, plus `Control.ModifierKeys`); the window move posts `WM_NCLBUTTONDOWN` + `HTCAPTION` after `ReleaseCapture` and lets Windows run it (snap happens on `WM_EXITSIZEMOVE`).
- **Patch the strip, don't rebuild it.** `tabs` arrives several times a second on busy pages; re-creating tabs, favicons and the reload icon each time made the strip flicker. `renderTabs` keeps one node per tab id and skips identical lists.
- **Focus checks see the engine's processes.** Clicking into a web view can deactivate the form, so "did focus leave?" means the foreground process is neither Sidearm nor one of `env.GetProcessInfos()` (the quick bar uses the same test).
- **Extensions load from their folder and keep it.** WebView2 rejects folder names starting with `_` (except `_locales`), and an extension's files can't change while it's loaded: remove it, replace the folder, add it again (`Ublock.Update`).
- **Show the window before waking its views (0.8).** A view made visible inside a hidden window may keep an empty rectangle until something forces a layout, especially with `--disable-gpu`. `DrawAsync` and `SummonQuick` now show first, then call `SetViewVisible`, then `NotifyParentWindowPositionChanged`; the strip answers `drawn` with `painted` from `requestAnimationFrame`, and no answer in 350 ms means `KickView(…, hard)` (visibility flick plus a 1 px resize).
- **The page script runs before `<html>` exists.** `document.documentElement` is null at that point: listen on `window` (0.8's first Alt relay broke the whole script this way).
- **Alt only reaches the page with keyboard focus.** After a draw the focus is in the command bar, so the strip relays Alt (`alt` message) and the page does the look-up if the pointer is over it.
- **Renaming a running exe is allowed; overwriting it isn't.** The updater renames every replaced file to `.old`, moves the new one in, and only deletes the `.old` files after the new version has run 30 s. It closes the page engine first so nothing in `ui\` is held open.
- **Never dispose a view inside an engine event, or mid-suspend (0.8.1).** Disposing a WebView2 while the engine is still busy with it (a new-window request being answered, a `TrySuspendAsync` in flight) crashed the whole process in `EmbeddedBrowserWebView.dll` with an access violation, with nothing in our log. Close views only through `RetireView`: it hides the view and takes it off the window at once, and disposes it a moment later, after any suspend has finished. A page's new window always gets a fresh engine, never the spare.
- **The engine's own link bubble can get stuck** when the pointer leaves the page for the strip (a separate window), so `IsStatusBarEnabled` is off and `inject.js` shows its own bubble; the strip sends `away` when the pointer reaches it.
- **A page may close only a tab it opened (0.9).** `window.close()` raises `WindowCloseRequested`. After an unload or a restart a tab has a one-entry history, and Chromium lets any script close such a window: a game's interactive web map closed its own tab that way. Now only a tab made for a page's new-window request, in its first engine, honors it; every close and every refusal is logged.
- **Moving a view between windows (0.9).** A pop-out takes the tab's own `WebView2` control: `content.Controls.Remove`, then the pop-out's `Controls.Add`. WinForms re-parents the window; in case it ever makes a new handle, `RepairParent` points the controller's `ParentWindow` at it. Before a pop-out closes, the view is taken out (`Release`), or closing the form would dispose it inside the close.
- **Raven keeps the strip awake (0.9).** The engine and its WebSocket live in the strip page, so `SleepAll` skips the strip view while Raven runs. It's one idle page; nothing else changes.
- **The post office needs CORS (0.9).** Sidearm's pages are on `https://sidearm.example`, so the browser asks first (OPTIONS) before a call with the `X-Sidearm-*` headers. The Worker answers with `Access-Control-Allow-*` and exposes `Date` (a client whose clock is off by more than 5 minutes fixes itself from it once). Node doesn't do CORS, so `tests/ui/raven-ui-test.js` runs the engine inside the real strip page to check it.
- **No clipboard listener (0.9).** `AddClipboardFormatListener` plus clipboard reads is a stealer pattern for scanners. Clipboard history compares `GetClipboardSequenceNumber` on a 700 ms timer, only while Sidearm or the quick bar is up, and reads the clipboard only when the number moved while Sidearm was in front.
- **A Region can't anti-alias (0.9.5).** Raven's side tabs were a Region-shaped form, so their rounded edges were jagged. `LayeredForm` draws the whole window into a 32-bit bitmap and hands it to `UpdateLayeredWindow` (`ULW_ALPHA`): smooth edges, and fully clear pixels let clicks through. `WM_PAINT` is never used there; call `Redraw()`.
- **Hiding the chat used to bring the side tab back (0.9.0).** Hiding Raven's window raises `VisibleChanged`, which redraws the tabs, and Sidearm was still visible at that moment. `HideRavenWindows` now hides the chat first under a `ravenHiding` flag, and `OnVisibleChanged` hides both whenever Sidearm hides.
- **Pages can't start a screenshot or a download by themselves (0.9.5).** `shot` is taken only from the tab that was sent `shot-pick`, with its token, within 5 minutes. `dl-select` gets a token only while Alt is down (`Control.ModifierKeys`, read once, not polled), and a token is good for one batch of up to 300 files into the download folder. A web page could fake the messages; the token is what it can't fake.
- **DevTools screenshots on any page (0.9.5).** `CallDevToolsProtocolMethodAsync("Page.captureScreenshot")` works with DevTools switched off. Coordinates are CSS pixels of the page (add the scroll); `clip.scale` 1 gives the screen's own sharpness. A whole page is `captureBeyondViewport` with `Page.getLayoutMetrics`' `cssContentSize`, scaled to stay under 16,000 px tall and ~40 million pixels.
- **The drawing page keeps the screenshot as an `<img>`, the ink on one canvas (0.9.5).** The ink canvas is capped at 16 million pixels (a long page draws at lower resolution on screen); copying, saving and sending re-draw every item at full size, so the result is always sharp. The eraser only takes ink away (its own layer).
- **Esc on Sidearm's own pages (0.9.5).** `inject.js` holsters on Esc unless the page already handled it (`defaultPrevented`). Its listener is on `window`, so a page that wants Esc listens on `document` (it runs first) and calls `preventDefault`.
- **Embeds want a parent page.** YouTube refuses an embed opened as the top page (no referrer) and Twitch needs `parent=`, so the pop-out loads them inside `ui/pop.html`.

- **The engine changes the zoom too (1.0).** A zoom from Ctrl + scroll lasts only until the next navigation, and when a load changes the zoom, WebView2 raises the same `ZoomFactorChanged`, right after `ContentLoading`. `IsYourZoom` tells them apart: for 1 s after `ContentLoading`, or while the tab is off screen, a change isn't saved. `KeepZoom` puts the site's zoom back (after a load, on waking) and `HoldZoom` sets the current one again before each navigation. Log: `Zoom put back to …`.

**State and data**

- **Never overwrite the session before it was loaded.** Tabs load lazily on first draw, so quitting from the tray before drawing used to save an empty tab list (fixed in 0.6: `SaveSession` returns while `initTask` is null).
- **Sidearm saves settings.json too.** Re-reading after an outside edit must copy every property (`CopyFrom`), or new keys get lost.
- **A page's own scripts share `chrome.webview` with the page script (0.9.8).** `inject.js` runs in the page's world, so a site could post `img`, `glance`, `esc`… itself. The shell now bakes a per-run key into the page script's config; `inject.js` keeps it in its closure, takes `postMessage` before the page's scripts run, and sends `{ k, m }`. `OnContentMessage` unwraps that and drops anything without the key, except on Sidearm's own pages and the reader's two reports. Never send the key back to a page, and never assign it onto an existing object (a planted setter could read it): use a literal.
- **Our pages inside someone's frame (0.9.8).** The sender's address isn't enough for `home-get`, `settings-*` and `draw-*`: the tab's top page must be ours too (`IsOwnTop`), because the shell's answers go to the top page. Web pages get only `/fonts/` from `sidearm.example` (`OnResourceRequested`).
- **Pages are untrusted.** Only the settings page may send `settings-*`. Page requests that open things (`claude`, `search`, `zen` gestures) are throttled, and gesture actions come from a whitelist.
- **GDI+ can't read WebP or AVIF.** Copy, save and pop-out fall back to the original file (or a Glance). Fandom thumbnails are rewritten to `format=original`.
- **Google Translate's free endpoint returns 429** under bursts: keep the browser user agent and the fallbacks in `Lookup.cs`.

**Tooling**

- **Mono, not dotnet:** `mcs` compiles C# up to about version 7 and nothing can be fetched from NuGet, so stick to the framework and the three WebView2 DLLs.
- **Headless Chromium** for UI tests needs `--headless=new`. The tests look for the browser in the `CHROMIUM` environment variable (Playwright's own Chromium works).
- **CSS edits are dangerous:** a replace once matched the light-theme block instead of the base and wiped most of `sidearm.css`. Check counts before replacing, and keep a backup copy.
- **A page that cancels `pointerdown` gets no mouse events at all (0.9.8).** That's the Pointer Events spec: no `mousedown`, `mousemove` or `mouseup` for that press. Web maps do it, so the joystick and gestures, listening for mouse events, never saw the press. `inject.js` listens for `pointerdown`/`pointerup` (mouse only) in the capture phase on the window first, and for the mouse event as the fallback (a second button pressed while one is held fires only `mousedown`); `onButton` makes sure each press is handled once. On the pointer event it calls only `stopPropagation`, never `preventDefault`: that would cancel the mouse event that follows, which is where the engine's autoscroll is stopped.
- **The joystick's drag on a map is made-up input (0.9.8).** `panBy` dispatches untrusted pointer and mouse events (left button) to the element under the joystick, and moves the made-up pointer the opposite way to the scroll, with no limit (off-screen coordinates are fine: map libraries only use differences). So `onButton`, `onMouseMove` and the mouse tracker ignore events whose `isTrusted` is false, and while it drags, the real `pointermove`/`mousemove` are stopped at the window: otherwise the map would jump to the real cursor. A made-up press and release make no `click`.
- **Chromium reads only the last `--enable-features` (0.9.8).** Sidearm's own features are merged into the one in `browserArguments` (`BrowserArgs`); a feature in `--disable-features` stays off.
- **Sleep and sound (0.9.8).** Every path that puts a tab to sleep or closes its engine (the background-tab timer, `SleepAll` on holster, `UnloadAll`, the tab cap, `SetMemoryLow`) asks `KeepAwake(tab)` first. A new one must too, or background music stutters or stops.
- **Windows paths in tests that run on Linux (0.9.8).** `files.txt` and `pending.json` keep paths with `\`. Mono on Linux takes `\` as part of a file name, and `Path.IsPathRooted("C:\x")` is false there. `Updater.Local` turns a list path into a path on this system, and `Updater.IsFullPath` refuses drive letters, `\\server` and `/x` on both. Without them the updater's dropped-file tests passed on Windows (`tools/test-windows.ps1`) and failed in `tests/run.sh` on Linux, where the release is built.
- **Ukrainian strings:** add them with `python3 tools/uk_add.py new.json` (see the script's header) rather than editing `ui/lang/uk.js` by hand.
- **Windows resources come from llvm-rc.** `mcs -win32res` takes the icon, version details and manifest from `build/res/sidearm.res`; `assets/pe_stamp.py` (needs `pefile`) then sets the build time and PE checksum, which Mono leaves at zero.

## Testing

WebView2 doesn't run on Linux, so the shell itself is only exercised on Windows. Everything else is tested on Linux before shipping.

| What | How | Expect |
| --- | --- | --- |
| Command bar logic | `tests/query.test.js` (prefixes, calculator, units, URL detection) and `tests/money-timer.test.js` (28 money and timer cases, with and without rates) against `ui/query.js` | all pass |
| Clean links | A Mono test that compiles `src/CleanLinks.cs` with 18 cases (utm, fbclid, YouTube `si`, Google and Facebook redirects, Amazon `/ref=`) | all pass |
| Shell logic by reflection | A Mono test that loads `Sidearm.exe`: `TranslateUrl` / `OriginalOf`, `Lang.T` on new strings, settings validation, `VideoEmbedUrl`, `TranslateBatch` with a fake `Lookup.Fetch`, NBU and ER-API parsing with a fake `Rates.Fetch`, the chime WAV, `Clock` | all pass |
| Filter engine, look-up parsing | Mono harnesses with the real lists and canned API responses | correct block / allow; about 0.5 s to build the engine |
| The strip, quick bar, start page, settings, page script | Playwright-core with headless Chromium (`CHROMIUM`, `--headless=new`), serving `ui/` from `python3 -m http.server` on 127.0.0.1 (localStorage needs a real origin) with a stub `window.chrome.webview` that records `postMessage` and replays shell messages; run once in English and once with `sidearm.lang = uk` | screenshots look right; zero DOM mutations in `#tabs` over 20 busy `tabs` messages; the recorded messages match the protocol |
| Raven end to end | `tests/raven.test.mjs` against `wrangler dev --local` (the `server/` folder): two Sidearms pair with a code, compare words, talk both ways, offline delivery, acks, refusals, too-long messages | all pass |
| Raven's files and settings | `tests/shell/RavenTest.cs` by reflection: the store's save / load / caps / cleaning, call sign and quick-reply cleaning, setting fallbacks, the wing's SVG path | all pass |
| Shapes | `tests/shapes.test.js`: circles both ways, squares, triangles, ticks, Z and zigzags drawn by a shaky hand from different starts; straight flicks and L-strokes that must not be shapes; a custom gesture; the magic pen's line, arrow, ellipse, box and triangle | all pass |
| Drawings, pictures, new settings | `tests/shell/DrawTest.cs`: `DrawStore` (ids, files, the screenshot written once, PNG only, delete), Raven's picture files, your own gestures cleaned, the 0.9.5 gesture migration, joystick and box-color validation. `UpdaterTest` adds the clean-exit cases | all pass |
| Drawing page and the page script's new parts | `tests/ui/draw-ui-test.js` (en, uk light): picker → area → copy; Alt + drag box and list; joystick hold and click; circle / triangle / square / ↓→ / ↓← gestures; a blank sheet with every tool, save and its stamp; a screenshot marked up and sent (WebP size) | no page errors; the recorded messages match |
| Raven's window, start-page block, settings, @name, `cb` | `tests/ui/raven-ui-test.js` (en, uk, light): screenshots of every mode, the messages each button sends, and the real engine in the strip page against the local post office (CORS) | no page errors; engine online, invite made |
| The exe itself | `pefile`: resources 3, 14, 16, 24 present, version strings filled in, `verify_checksum()` true | all true |

Run everything with `tests/run.sh` (add `ui` for the headless screenshots; see `tests/README.md`). GitHub runs the same (`.github/workflows/tests.yml`: build, `tests/run.sh ui` with the runner's Chrome, Raven against a local post office) on every pull request and on pushes to `main` and `1.0`, and attaches the UI screenshots to the run as `ui-shots`. Every test exits non-zero when something fails, so a red check means a real failure. The stub is three lines: `window.__sent=[]`, a `postMessage` that pushes into it, and `addEventListener` that keeps listeners so a test can feed `init` / `tabs` / `room` messages. For `inject.js`, replace `/*SIDEARM_CFG*/{}` with a test config before adding it as an init script.

**The test copy («Полігон»).** `./build.sh --proving-ground` also makes `build/Sidearm-ProvingGround`: the same build plus `proving-ground.txt`. Any copy with that file next to `Sidearm.exe` runs as a test copy beside the real one:

- its own instance and draw event (`Local\Sidearm.ProvingGround.Instance` / `.Draw`), so both run at once;
- its own `data\` (sign-ins, tabs, settings, Raven identity); it never offers to bring data over from another copy, because that would clone the Raven identity;
- on its first start, the same keys with Shift (`Alt+Shift+\``, `Alt+Shift+G`, `Alt+Shift+Space`) and update checks off; `Updater.Check` refuses in it anyway;
- autostart under its own Run value (`Sidearm Proving Ground`) and shortcuts named `Sidearm Proving Ground.lnk`;
- its own icon (`assets/proving-ground.ico`, an amber tile; `build.sh --proving-ground` copies it in), «Полігон» / "Proving Ground" in the strip with hazard stripes, `[Proving Ground]` on the log's `starting` line;
- **a detailed log** (`Log.Verbose`, TRACE lines, `MainForm.Trace.cs`): every navigation with its time and HTTP code, new windows, which messages the strip and pages send (`TraceRate`: one line per kind every 2 s, then a count), JavaScript errors and console errors and warnings from every view (DevTools `Runtime.exceptionThrown` / `Log.entryAdded`), hotkeys, draw / holster / ghost, the process exit details of a crash, and memory once a minute (Sidearm plus the engine's processes). The log may grow to 20 MB before it rolls over. The tray menu gets "Open the log".

Delete `proving-ground.txt` and the copy is an ordinary Sidearm again. `tools/release.sh` refuses a build that has it. `tests/shell/ProvingGroundTest.cs` covers the key shift, the names, the refused update check and the detailed log (nothing in a real copy, rate limiting, short addresses).

After shipping, the log is the only window into Windows behavior. New features should log one line when they do something meaningful: ghost on and off, sends to a browser, page load timing, and so on.

## Releases and updates

Since 0.8, Sidearm updates itself from this repository's **GitHub Releases**. Nothing reaches users until a release is published: pushing to `main` alone changes nothing for them.

**How a copy finds an update.** Once a day (and from Settings → General → Updates → Check now) `Updater.Check` asks `https://api.github.com/repos/HARDv11/Sidearm/releases/latest`. GitHub answers with the newest *published* release; drafts and pre-releases are skipped. With no release at all, Settings says "No releases on GitHub yet" and nothing else happens. If the release's tag is newer than the running version, the next draw shows "Sidearm X is out" with an Update button, and Settings shows the release notes.

**What the updater needs from a release.** Get any of these wrong and the update is refused or never offered:

| Part | Must be | Why |
| --- | --- | --- |
| Tag | `v<ver>`, the same version as `AssemblyInformationalVersion` in `src/Program.cs` (for example `v0.8.1`) | Compared number by number with the running version |
| Release type | Published, **not** a draft or a pre-release | `releases/latest` ignores the others (a pre-release is a way to hold one back) |
| Assets | `Sidearm-<ver>-ua.zip` and `Sidearm-<ver>-en.zip`, with `Sidearm/Sidearm.exe` and `Sidearm/ui/` inside | The updater installs the first it finds (`-ua`, then `-en`, then the pre-0.8.2 names `-share-uk.zip` and plain `Sidearm-<ver>.zip`); the download link must be on `github.com/HARDv11/Sidearm/releases/download/` |
| Old updaters | 0.8.0 only knows `*-share-uk.zip` and plain `Sidearm-<ver>.zip` | 0.8.0 and 0.8.1 can't install anything anyway (their Update button was broken), so from 0.8.2 on releases use `-ua` / `-en` only |
| Checksum | GitHub's own `digest` for the asset, or an attached `<zip>.sha256` | No checksum, no install. Attach both `.sha256` files anyway: they're the fallback |
| Notes | The release description | Shown in Settings → General → Updates (first 4,000 characters), so write them for users |

**Copies older than 0.8 have no updater.** Anyone on 0.7.0 or earlier installs 0.8.x by hand once (unzip over the old folder, or into a new one and let it bring the data over). From then on, every published release reaches them by itself within a day of their next draw.

**Checklist for a release**

1. `./build.sh`, then `tests/run.sh ui`. Everything passes; look at the screenshots in `tests/ui/shots/`.
2. Bump the version: the three assembly attributes and `Version` in `src/Program.cs`, the title of `assets/README.txt` and its "NEW IN" section, and `docs/CHANGELOG.md`. Build again.
3. `tools/release.sh`. Upload the four files it made (two zips, two `.sha256`), not older copies: each `.sha256` belongs to its own zip.
4. Commit and push to `main`.
5. On GitHub: Releases → Draft a new release → tag `v<ver>` on `main` → title `Sidearm <ver> · <name>` → notes → attach the four files → **Publish release**. This step is manual for now; a GitHub Actions workflow that builds and publishes on a tag push could automate it.
6. Check that it arrived: in a running copy, Settings → General → Updates → Check now should say the new version is out. Then read `data\sidearm.log` after the update: `Update <ver>: … files swapped in`, then `Updated from <old> to <ver>` about 30 s after the restart.

**If an update goes wrong on someone's PC.** Install failures put every file back and leave `data\update\failed.txt`, which the old version shows as a tray message at its next start. A new version that fails to start twice in a row is rolled back by itself (its log says `didn't start properly twice`). Replaced files sit next to the new ones as `*.old` until the new version has run for 30 s.

## Changelog

In [`CHANGELOG.md`](CHANGELOG.md), newest first. Every version name is in the log's `starting` line, so log entries can be matched to builds.

## Roadmap

**Still to confirm on Windows** (from the logs; bugs and requests go to [GitHub Issues](https://github.com/HARDv11/Sidearm/issues))

- Ghost mode keeps rendering pages while see-through. If they go blank, replace the layered window with a DWM-thumbnail overlay.
- Gestures suppress the right-click menu after a stroke on a real mouse.
- Gemini fill-in and the YouTube ad skipper still match those sites' current layouts.
- Browser detection on other PCs (App Paths, Start-menu registration, usual folders).
- Raven reconnects after the PC sleeps.

**Ideas on the table**

- Glance's round buttons with smooth edges too (they're a child control: a layered child window or a painted backdrop).
- Code signing (for example SignPath's free open-source plan): the real fix for SmartScreen and scanner guesses.
- Translate whole sentences in place even when they contain links or bold words (needs an HTML-aware endpoint).
- A redesign of the icons and layouts.

**Decided against**

- A password manager (sessions persist; Bitwarden-style extensions need a toolbar Sidearm doesn't have).
- Russian services, and anything that touches files outside Sidearm's own folder.
