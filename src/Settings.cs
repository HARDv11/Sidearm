using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using System.Text;
using System.Web.Script.Serialization;

namespace Sidearm
{
    public class Bang
    {
        public string name { get; set; }
        public string url { get; set; }
        public Bang() { }
        public Bang(string name, string url) { this.name = name; this.url = url; }
    }

    /// <summary>
    /// Everything in data\settings.json. Property names are lowercase on purpose:
    /// they are what you see and edit in the file.
    /// </summary>
    public class Settings
    {
        public string hotkey { get; set; }
        public string searchUrl { get; set; }
        public Dictionary<string, Bang> bangs { get; set; }
        public int maxTabs { get; set; }
        public bool autoHolster { get; set; }
        public bool pinned { get; set; }
        public double opacity { get; set; }
        public int suspendAfterHideSeconds { get; set; }
        public int unloadAfterHideMinutes { get; set; }
        public int backgroundTabSuspendSeconds { get; set; }
        public bool disableGpu { get; set; }
        public string browserArguments { get; set; }
        public bool devTools { get; set; }
        public double uiScale { get; set; }
        public bool autoZoom { get; set; }
        public int autoZoomBelow { get; set; }
        public bool lookup { get; set; }
        public bool lookupOnDoubleClick { get; set; }
        public string claudeOpenIn { get; set; }
        public string theme { get; set; }          // dark, light or system
        public bool notesFolders { get; set; }     // 1.0: the notes page has made folders in notes.txt, so a line from the bar goes to the general part
        public string screens { get; set; }        // 1.0: looks picked for Sidearm's screens, "settings:lock,raven:radar"; what isn't here follows the theme (ui/screens.js)
        public string motion { get; set; }         // 1.0: auto (Windows' animation effects), full, calm or off
        public bool sounds { get; set; }           // 1.0: interface sounds; timers ring regardless
        public bool hdrSoft { get; set; }          // 1.0: on an HDR monitor, bring Sidearm's brightness down to these (MainForm.Hdr.cs)
        public int hdrLevel { get; set; }          // nits: everything in Sidearm's windows, 80-480
        public int hdrWhite { get; set; }          // nits: white and light tones of pages, 60-480
        public int soundVolume { get; set; }       // 1.0: 0-100, 60 = the timer chime's old loudness
        public bool island { get; set; }           // 1.0: the island in the strip (music, timers, pocket)
        public string islandAnim { get; set; }     // 1.0: how its panel opens: morph, holster, or one of the extras
        public string islandAnimRaven { get; set; }    // 1.0: each event's own animation (the six extras, morph or holster)
        public string islandAnimShot { get; set; }
        public string islandAnimDownload { get; set; }
        public string islandAnimCopied { get; set; }
        public string islandAnimTimer { get; set; }
        public string ytmLook { get; set; }        // 1.0: YouTube Music: shell, scope, cinema, radio or off (the site as it is)
        public string kinoForm { get; set; }       // 1.0: the cinema (ui/ytm-rooms.js): its form, what the screen shows, the sung line under it, the seats' and curtain's color, what happens between songs, lamps on a pause
        public string kinoScr { get; set; }
        public bool kinoSub { get; set; }
        public string kinoVelvet { get; set; }
        public string kinoGap { get; set; }
        public bool kinoLight { get; set; }
        public string aimForm { get; set; }        // 1.0: the scope: its form, how much the glass shows, the reticle and its color, the radar's color, the glass, what a new song looks like, the sung line, the sway, the gallery's awning
        public string aimSee { get; set; }
        public string aimRet { get; set; }
        public string aimRcol { get; set; }
        public string aimRad { get; set; }
        public string aimGls { get; set; }
        public string aimGap { get; set; }
        public bool aimSub { get; set; }
        public bool aimSway { get; set; }
        public string aimAwn { get; set; }
        public string deckForm { get; set; }       // 1.0: the cassette: its form, the deck's and the boombox's body, the table, the tape's shell and label, the display's color, the sung line, what happens between songs
        public string deckBody { get; set; }
        public string deckBoom { get; set; }
        public string deckTable { get; set; }
        public string deckShell { get; set; }
        public string deckLab { get; set; }
        public string deckVfd { get; set; }
        public bool deckSub { get; set; }
        public string deckGap { get; set; }
        public string shForm { get; set; }         // 1.0: the shell look (ui/ytm-shell.js): its form, background, the cover's shape, what's beside it, the poster's ink, the gatefold's paper, record and vinyl, the line to seek by, the buttons in their order
        public string shBack { get; set; }
        public string shShape { get; set; }
        public string shSide { get; set; }
        public bool shCenter { get; set; }
        public string shInk { get; set; }
        public string shPaper { get; set; }
        public string shDisc { get; set; }
        public string shVinyl { get; set; }
        public string shSeek { get; set; }
        public bool shHide { get; set; }
        public int shSize { get; set; }
        public string shKeys { get; set; }
        public string miniLook { get; set; }       // 1.0: the mini-player over the game: one of MiniPaint.Looks
        public string miniPlaces { get; set; }     // 1.0: where each look was dragged to, "compact:x,y;vinyl:x,y"
        public string miniForm { get; set; }       // 1.0: the record: sleeve, tray, deck, disc
        public string miniWax { get; set; }        // 1.0: its vinyl: tint, clear, marble, holo, black
        public string miniShow { get; set; }       // 1.0: its name and buttons: hover, always
        public string miniSide { get; set; }       // 1.0: where the disc looks out of the sleeve: auto, left, right
        public int miniDisc { get; set; }          // 1.0: the disc's width at 100 %
        public bool miniEdge { get; set; }         // 1.0: pulled to a side of the screen, it hides half behind it
        public string pillForm { get; set; }       // 1.0: the pill: caps, line (the sung line), two (a second drop with the pause)
        public string pillTone { get; set; }       // 1.0: its background: cover, black, mica
        public string pillSeek { get; set; }       // 1.0: winding on the closed pill: bg, line, rim, no
        public string pillEnd { get; set; }        // 1.0: what stands at its right end, at most two of PillStyle.Ends
        public string pillMain { get; set; }       // 1.0: the card's buttons: beside the cover, and the row under it (PillStyle.Keys)
        public string pillMore { get; set; }
        public bool pillBig { get; set; }          // 1.0: the cover reaches the card's edges
        public bool pillEdge { get; set; }         // 1.0: winding along the card's whole width, instead of a bar with the times
        public bool pillLine { get; set; }         // 1.0: the sung line on the card
        public bool pillNext { get; set; }         // 1.0: what's next, at its bottom
        public int pillSize { get; set; }          // 1.0: in percent
        public string stripForm { get; set; }      // 1.0: the strip: PillStyle.StripForms (tape, kar, row, live, one, two, edge), its tone, winding (one, two, edge), words, corners
        public string stripTone { get; set; }
        public string stripSeek { get; set; }
        public string stripText { get; set; }
        public string stripRound { get; set; }
        public bool stripTime { get; set; }
        public bool stripThin { get; set; }        // 1.0: left alone it becomes a thin line
        public string stripMain { get; set; }
        public string stripMore { get; set; }
        public int stripWide { get; set; }         // 1.0: in em (16 px)
        public int stripSize { get; set; }
        public string earForm { get; set; }        // 1.0: the ear: part of the cover, full, half a circle
        public string earOut { get; set; }         // 1.0: what slides out: card, slim, keys
        public string earTone { get; set; }
        public string earSeek { get; set; }        // 1.0: how far the song is: line, fill, no
        public string earIdle { get; set; }        // 1.0: left alone: stay, dim, hide
        public bool earWind { get; set; }          // 1.0: up and down winds instead of moving it
        public bool earPeek { get; set; }          // 1.0: looks out with the name of a new song
        public string earKeys { get; set; }        // 1.0: on the ear itself, at most two
        public string earMain { get; set; }
        public string earMore { get; set; }
        public int earSize { get; set; }
        public string casForm { get; set; }        // 1.0: the cassette: play (a pocket player), cas (bare), deck; its shell, label, window and keys
        public string casShell { get; set; }
        public string casLabel { get; set; }
        public string casWin { get; set; }
        public bool casDarkKeys { get; set; }
        public bool casSound { get; set; }
        public string casMain { get; set; }        // 1.0: up to seven keys
        public int casSize { get; set; }
        public string subsForm { get; set; }       // 1.0: the subtitles: PillStyle.SubForms (col, kar, word, tit, one), what keeps them readable, color, font, side
        public string subsTone { get; set; }
        public string subsInk { get; set; }
        public string subsFont { get; set; }
        public string subsAlign { get; set; }
        public int subsRows { get; set; }          // 1.0: 3, 5 or 7 rows of the column
        public bool subsFill { get; set; }         // 1.0: the words light up as they're sung, not the whole line at once
        public bool subsTr { get; set; }           // 1.0: with a translation (Google Translate)
        public string subsGap { get; set; }        // 1.0: while nobody sings: dots, name, no
        public string subsHit { get; set; }        // 1.0: clicks: me (open the buttons) or game
        public string subsMain { get; set; }       // 1.0: up to seven buttons
        public int subsSize { get; set; }
        public string cmpForm { get; set; }        // 1.0: the compact player: PillStyle.CmpForms (tile, show, cube, tick, whl), its background, the ticket's paper, the click wheel's body and ring
        public string cmpTone { get; set; }
        public string cmpPaper { get; set; }
        public string cmpBody { get; set; }
        public string cmpRing { get; set; }
        public int cmpFace { get; set; }           // 1.0: 4, 6 or 9 buttons on the cube's face
        public bool cmpTurn { get; set; }          // 1.0: a new song turns the cube
        public string cmpMain { get; set; }        // 1.0: up to five buttons
        public string cmpCube { get; set; }        // 1.0: the cube's buttons in their order; the first ones are on its face
        public double cmpW { get; set; }           // 1.0: the tile's size, in em
        public double cmpH { get; set; }
        public int cmpSize { get; set; }
        public string markForm { get; set; }       // 1.0: the bookmark: PillStyle.MarkForms (spine, shelf, rib, note, line), its background, the tapes' names, the notes' paper, what's beside the runner
        public string markTone { get; set; }
        public string markPeek { get; set; }
        public string markPaper { get; set; }
        public string markSay { get; set; }
        public string markMain { get; set; }       // 1.0: up to five buttons
        public string markNotes { get; set; }      // 1.0: the sticky notes, in their order
        public int markSize { get; set; }
        public string arcForm { get; set; }        // 1.0: the arc: PillStyle.ArcForms (name, words, queue, dial, aim), its background and seeking, "fold" = only its cover when left alone, the clock on it
        public string arcTone { get; set; }
        public string arcSeek { get; set; }
        public string arcRest { get; set; }
        public bool arcClock { get; set; }
        public string arcRim { get; set; }         // 1.0: around the crosshair: brackets, ring or ticks; what the right one shows; what's written under it
        public string arcRight { get; set; }
        public string arcCap { get; set; }
        public string arcMain { get; set; }        // 1.0: up to seven buttons
        public int arcSize { get; set; }
        public string arcHotkey { get; set; }      // 1.0: held, it opens the wheel around the crosshair; empty = none
        public string pulseForm { get; set; }      // 1.0: the pulse: PillStyle.PulseForms (level, line, orb, glow, vu), and how each is drawn
        public string pulseBar { get; set; }
        public string pulseWire { get; set; }
        public string pulseOrb { get; set; }
        public string pulseInk { get; set; }
        public string pulseEdge { get; set; }      // 1.0: the glow: its side of the screen (b, t, l, r) and when it's there (on, new, loud)
        public string pulseWhen { get; set; }
        public string pulseDial { get; set; }      // 1.0: the needles' face and case
        public string pulseCase { get; set; }
        public string pulseTone { get; set; }
        public bool pulseSay { get; set; }         // 1.0: a new song's name for five seconds
        public int pulsePower { get; set; }        // 1.0: how strongly it moves, 10-100
        public int pulseLong { get; set; }         // 1.0: the levels' and the line's length, in % of the screen
        public string pulseMain { get; set; }
        public int pulseSize { get; set; }
        public bool playerOn { get; set; }         // 1.0: Sidearm's own controls over any page's video (ui/player.js); its look is in "screens"
        public string playerCover { get; set; }    // 1.0: the shutter: cloth (the look's own), black, blur, pixels
        public bool playerEven { get; set; }       // 1.0: whispers louder, bangs softer
        public bool mediaGuard { get; set; }       // 1.0: a tab paused for over half an hour asks before the Play key starts it
        public bool mediaSmooth { get; set; }      // 1.0: videos fade in and out, and go on from a few seconds earlier
        public bool lockPause { get; set; }        // 1.0: pause when Windows locks, go on when it unlocks
        public string pauseHotkey { get; set; }    // 1.0: pause and play from anywhere without drawing the window; empty = none
        public string back10Hotkey { get; set; }   // 1.0: ten seconds back, from anywhere; empty = none
        public bool miniPin { get; set; }          // 1.0: it stays over every other window
        public bool miniSubs { get; set; }         // 1.0: subtitles, the pulse and the arc can come along with any look
        public bool miniPulse { get; set; }
        public bool miniArc { get; set; }
        public bool miniAuto { get; set; }         // 1.0: comes up by itself when you holster with music on
        public string tabsPosition { get; set; }   // top or bottom
        public string zenPath { get; set; }        // old name of browserPath, read once and moved
        public string sendTo { get; set; }         // auto (Zen if installed, else default), default, zen, chrome, edge, firefox, brave, opera, vivaldi
        public string browserPath { get; set; }    // optional: that browser's .exe, if Sidearm can't find it
        public string aiProvider { get; set; }     // claude, chatgpt, gemini, perplexity, copilot
        public string translateTo { get; set; }    // language code pages are translated into
        public string autoTranslate { get; set; }  // off, offer, always
        public string neverTranslate { get; set; } // languages you read, comma separated
        public string accent { get; set; }         // "" = the theme's brass, else #rrggbb
        public string accent2 { get; set; }        // second gradient color, "" = none
        public int tint { get; set; }              // 0-100: how much the strip takes the color
        public int tone { get; set; }              // 1.0, 0-100: how much the pages, cards and lines take the main color (Workshop → Color)
        public string paper { get; set; }          // 1.0: the pages' own color for `tone`, '' = the main color
        public int wash { get; set; }              // 1.0, 0-100: how strong the gradient of both colors is over the start page
        public int grain { get; set; }             // 0-100
        public string language { get; set; }       // en or uk: Sidearm's own menus and pages
        public bool spareTab { get; set; }         // keep one tab engine ready while drawn
        public bool warmStart { get; set; }        // start the engine quietly when started with Windows
        public bool middleClickGlance { get; set; }
        public bool gestures { get; set; }         // hold the right mouse button and flick
        public string gestureLeft { get; set; }
        public string gestureRight { get; set; }
        public string gestureUp { get; set; }
        public string gestureDown { get; set; }
        public string gestureUpDown { get; set; }
        public string gestureDownRight { get; set; }
        public string gestureDownLeft { get; set; }
        // 0.9.5: shapes drawn with the right button held
        public string gestureCircle { get; set; }      // ○ clockwise
        public string gestureCircleBack { get; set; }  // ○ counter-clockwise
        public string gestureSquare { get; set; }
        public string gestureTriangle { get; set; }
        public string gestureCheck { get; set; }       // ✓
        public string gestureZ { get; set; }
        public string gestureZigzag { get; set; }      // a wave: ⩘⩗ back and forth
        public string gestureTrail { get; set; }       // 1.0: how the line looks, one of GestureTrails
        public string myGestures { get; set; }         // your own: JSON [{ "name", "action", "pts": [[x,y]…] }]
        public string ghostHotkey { get; set; }    // see-through, click-through window
        public double ghostOpacity { get; set; }
        public bool muteByDefault { get; set; }
        public bool cleanLinks { get; set; }       // strip utm_*, fbclid and friends from copied links
        public bool amnesia { get; set; }          // wipe history, cookies and recent searches on holster
        public bool adblock { get; set; }
        public string blocker { get; set; }        // sidearm (its own EasyList engine) or ublock (uBlock Origin Lite, experimental)
        public bool quickBar { get; set; }         // the floating bar with its own key
        public string quickHotkey { get; set; }
        public string quickPosition { get; set; }  // mouse, center or top
        public string currency { get; set; }       // what "100 usd" converts into
        public string translateMode { get; set; }  // proxy (Google's translate.goog copy of the page) or inplace
        public string videoBounds { get; set; }    // where the video pop-out was last: "x,y,w,h"
        public bool preferDark { get; set; }
        public bool updateCheck { get; set; }      // 0.8: ask GitHub once a day whether there's a newer Sidearm
        public string lastUpdateCheck { get; set; } // when that last happened (UTC, ISO 8601)
        public bool snapEdges { get; set; }        // 0.8: a dropped window jumps to a screen edge within 24 px
        public bool youtubeAds { get; set; }       // 0.8: skip YouTube's video ads (Sidearm's own blocker)
        public bool shortcutsOffered { get; set; } // 0.8.1: asked once whether to put Sidearm on the desktop and in Start
        public bool popsHide { get; set; }         // 0.9: popped-out pages and videos hide while Sidearm is holstered
        public string pageBounds { get; set; }     // 0.9: where a popped-out page goes: "x,y,w,h" (one place for all of them)
        public bool raven { get; set; }            // 0.9: Raven, messages to friends' Sidearms (off until you turn it on)
        public string ravenName { get; set; }      // what the feature is called: raven, courier, radio, pigeon, dispatch
        public string callsign { get; set; }       // the name your friends see unless they rename you
        public int avatar { get; set; }            // 0-4: one of the five pictures in uivatars
        public string ravenHome { get; set; }      // unread on the start page: pinned (pinned friends first, else everyone), all, off
        public string ravenNotify { get; set; }    // 1.0: a letter while holstered: text (sound and a notification with the text), name (without it), off
        public bool ravenTabs { get; set; }        // the side tabs outside the window for whoever wrote
        public string quickReplies { get; set; }   // up to 5, separated by |; "" = the language's defaults
        public string ravenPos { get; set; }       // 0.9.5: where Raven's window was dragged to: "x,y"; "" = beside Sidearm
        public string shotFolder { get; set; }     // 0.9.5: where "Save" puts screenshots and drawings; "" = Pictures\Sidearm
        public string downloadFolder { get; set; } // 0.9.5: mass download; "" = Downloads\<site>
        public string selectColor { get; set; }    // 0.9.5: the Alt + drag box; "" = your accent, else #rrggbb
        public bool joystick { get; set; }         // 0.9.5: hold or click the middle button on a page for the scroll joystick
        public int joystickSpeed { get; set; }     // 1-10
        public string joystickKey { get; set; }    // "" = none, else a key that starts it where the pointer is (e.g. Alt+J)
        public string ravenServer { get; set; }    // the post office; "" = Sidearm's own (https://sidearm-post.hard11.workers.dev)
        public int defaultsVersion { get; set; }
        public int windowX { get; set; }
        public int windowY { get; set; }
        public int windowWidth { get; set; }
        public int windowHeight { get; set; }

        [ScriptIgnore] public string FilePath;
        [ScriptIgnore] public bool IsFirstRun;

        public Settings()
        {
            hotkey = "Alt+`";
            searchUrl = "https://www.google.com/search?q={q}";
            bangs = DefaultBangs();
            maxTabs = 5;
            autoHolster = true;
            pinned = false;
            opacity = 1.0;
            suspendAfterHideSeconds = 10;
            unloadAfterHideMinutes = 15;
            backgroundTabSuspendSeconds = 30;
            disableGpu = false;
            browserArguments = "";
            devTools = false; // 0.9.8: off unless you turn it on (Settings → Advanced)
            uiScale = 1.0;
            autoZoom = true;
            autoZoomBelow = 900;
            lookup = true;
            lookupOnDoubleClick = true;
            claudeOpenIn = "app"; // app = Claude desktop app, tab = a Sidearm tab, browser = your default browser
            theme = "dark";
            hdrSoft = true; hdrLevel = 200; hdrWhite = 140;
            screens = ""; motion = "auto"; sounds = true; soundVolume = 60; island = true; islandAnim = "morph";
            shForm = "cover"; shBack = "cover"; shShape = "round"; shSide = "words"; shInk = "dark"; shPaper = "cream"; shDisc = "peek"; shVinyl = "tint"; shSeek = "line"; shHide = true; shSize = 100; shKeys = ShKeys0;
            kinoForm = "hall"; kinoScr = "film"; kinoSub = true; kinoVelvet = "wine"; kinoGap = "curtain"; kinoLight = true;
            aimForm = "scope"; aimSee = "field"; aimRet = "mil"; aimRcol = "red"; aimRad = "green"; aimGls = "day"; aimGap = "shot"; aimSub = true; aimSway = true; aimAwn = "red";
            deckForm = "deck"; deckBody = "black"; deckBoom = "silver"; deckTable = "wood"; deckShell = "clear"; deckLab = "art"; deckVfd = "teal"; deckSub = true; deckGap = "eject";
            ytmLook = "shell"; miniLook = "compact"; miniPlaces = ""; miniPin = true;
            miniForm = "sleeve"; miniWax = "tint"; miniShow = "hover"; miniSide = "auto"; miniDisc = 187; miniEdge = true;
            pillForm = "caps"; pillTone = "cover"; pillSeek = "bg"; pillEnd = PillStyle.End0; pillMain = PillStyle.Main0; pillMore = PillStyle.More0; pillNext = true; pillSize = 100; back10Hotkey = "";
            playerOn = true; playerCover = "cloth"; playerEven = false; mediaGuard = true; mediaSmooth = true; lockPause = true; pauseHotkey = "";
            subsForm = "col"; subsTone = "sh"; subsInk = "white"; subsFont = "bitter"; subsAlign = "center"; subsRows = 5; subsFill = true; subsGap = "dots"; subsHit = "me"; subsMain = PillStyle.SubsMain0; subsSize = 100;
            cmpForm = "tile"; cmpTone = "cover"; cmpPaper = "cream"; cmpBody = "tint"; cmpRing = "seek"; cmpFace = 6; cmpTurn = true; cmpMain = PillStyle.CmpMain0; cmpCube = PillStyle.Cube0; cmpW = 23; cmpH = 8.6; cmpSize = 100;
            markForm = "spine"; markTone = "cover"; markPeek = "tips"; markPaper = "mix"; markSay = "ten"; markMain = PillStyle.CmpMain0; markNotes = PillStyle.Notes0; markSize = 100;
            arcForm = "name"; arcTone = "cover"; arcSeek = "line"; arcRest = "full"; arcRim = "br"; arcRight = "vol"; arcCap = "name"; arcMain = PillStyle.ArcMain0; arcSize = 100; arcHotkey = "Alt+Q";
            pulseForm = "level"; pulseBar = "bars"; pulseWire = "wave"; pulseOrb = "blob"; pulseInk = "cover"; pulseEdge = "b"; pulseWhen = "on"; pulseDial = "cream"; pulseCase = "dark"; pulseTone = "cover"; pulseSay = true; pulsePower = 60; pulseLong = 36; pulseMain = PillStyle.PulseMain0; pulseSize = 100;
            casForm = "play"; casShell = "dark"; casLabel = "cover"; casWin = "time"; casSound = true; casMain = PillStyle.CasMain0; casSize = 100;
            stripForm = "tape"; stripTone = "cover"; stripSeek = "wave"; stripText = "name"; stripRound = "soft"; stripTime = true; stripMain = PillStyle.StripMain0; stripMore = PillStyle.StripMore0; stripWide = 25; stripSize = 100;
            earForm = "part"; earOut = "slim"; earTone = "cover"; earSeek = "line"; earIdle = "stay"; earPeek = true; earKeys = "play"; earMain = PillStyle.Main0; earMore = PillStyle.More0; earSize = 100;
            islandAnimRaven = "seal"; islandAnimShot = "shell"; islandAnimDownload = "scroll"; islandAnimCopied = "ink"; islandAnimTimer = "lock";
            tabsPosition = "top";
            zenPath = "";
            middleClickGlance = true;
            sendTo = "auto"; browserPath = "";
            aiProvider = "claude";
            translateTo = "uk"; autoTranslate = "offer"; neverTranslate = "uk, en";
            accent = ""; accent2 = ""; tint = 0; grain = 0; tone = 0; paper = ""; wash = 0;
            spareTab = true; warmStart = true;
            language = "en";
            gestures = true;
            gestureLeft = "back"; gestureRight = "forward"; gestureUp = "top"; gestureDown = "close";
            gestureUpDown = "reload"; gestureDownRight = "home"; gestureDownLeft = "newTab";
            gestureCircle = "shot"; gestureCircleBack = "draw"; gestureSquare = "popPage"; gestureTriangle = "reader";
            gestureCheck = "send"; gestureZ = "ghost"; gestureZigzag = "mute"; myGestures = ""; gestureTrail = "plain";
            ghostHotkey = "Alt+G";
            ghostOpacity = 0.6;
            muteByDefault = true;
            cleanLinks = true;
            amnesia = false;
            adblock = true;
            blocker = "sidearm";
            quickBar = true; quickHotkey = "Alt+Space"; quickPosition = "mouse";
            currency = "UAH";
            translateMode = "proxy";
            videoBounds = "";
            popsHide = false; pageBounds = "";
            raven = false; ravenName = "raven"; callsign = ""; avatar = 0; ravenHome = "pinned"; ravenNotify = "text"; ravenTabs = true; quickReplies = ""; ravenServer = ""; ravenPos = "";
            shotFolder = ""; downloadFolder = ""; selectColor = ""; joystick = true; joystickSpeed = 5; joystickKey = "";
            preferDark = true;
            updateCheck = true; lastUpdateCheck = ""; snapEdges = true; youtubeAds = true;
            defaultsVersion = 0; // a file that lacks this key predates 0.2 and gets the new prefixes added
            windowX = windowY = windowWidth = windowHeight = -1;
        }

        public static Dictionary<string, Bang> DefaultBangs()
        {
            // {q} = your query (URL-encoded). {tl} = translate target: "en" for Cyrillic text, otherwise "uk".
            // {sl} = translate source: "uk" for Cyrillic text, otherwise "en".
            var b = new Dictionary<string, Bang>();
            b["w"] = new Bang("Wikipedia (EN)", "https://en.wikipedia.org/w/index.php?search={q}");
            b["wu"] = new Bang("Wikipedia (UK)", "https://uk.wikipedia.org/w/index.php?search={q}");
            b["i"] = new Bang("Google Images", "https://www.google.com/search?tbm=isch&q={q}");
            b["y"] = new Bang("YouTube", "https://www.youtube.com/results?search_query={q}");
            b["t"] = new Bang("Google Translate", "https://translate.google.com/?sl=auto&tl={tl}&text={q}&op=translate");
            b["m"] = new Bang("Google Maps", "https://www.google.com/maps/search/{q}");
            b["r"] = new Bang("Reddit", "https://www.reddit.com/search/?q={q}");
            b["d"] = new Bang("Dictionary", "https://www.google.com/search?q=define+{q}");
            b["ddg"] = new Bang("DuckDuckGo", "https://duckduckgo.com/?q={q}");
            AddV2Bangs(b);
            AddV6Bangs(b);
            return b;
        }

        const int CurrentDefaults = 8;

        /// <summary>What a gesture can do. "off" turns that stroke off.</summary>
        public static readonly string[] GestureActions =
            { "back", "forward", "close", "top", "bottom", "reload", "zen", "zenPrivate", "closeTab", "newTab", "reopen", "home",
              "popPage", "shot", "draw", "clips", "send", "raven", "ghost", "joystick", "mute", "reader", "translate", "off" };

        /// <summary>Stroke (L, R, U, D, UD, DR, DL) or shape (@circle…) to action, without the ones switched off.</summary>
        public Dictionary<string, string> GestureMap()
        {
            var map = new Dictionary<string, string>();
            Action<string, string> add = (k, v) => { if (!string.IsNullOrEmpty(v) && v != "off") map[k] = v; };
            add("L", gestureLeft); add("R", gestureRight); add("U", gestureUp); add("D", gestureDown);
            add("UD", gestureUpDown); add("DR", gestureDownRight); add("DL", gestureDownLeft);
            add("@circle", gestureCircle); add("@circleBack", gestureCircleBack); add("@square", gestureSquare);
            add("@triangle", gestureTriangle); add("@check", gestureCheck); add("@z", gestureZ); add("@zigzag", gestureZigzag);
            return map;
        }

        /// <summary>Your own gestures, checked: at most 12, each a name, an action and 16-64 points.</summary>
        public static string CleanMyGestures(string json)
        {
            var list = new List<Dictionary<string, object>>();
            var arr = Json.ParseAny(json ?? "") as object[];
            if (arr != null)
                foreach (var o in arr)
                {
                    var d = o as Dictionary<string, object>;
                    if (d == null || list.Count >= 12) continue;
                    string name = CleanCallsign(Json.Str(d, "name"));
                    string action = Json.Str(d, "action");
                    if (name.Length == 0 || Array.IndexOf(GestureActions, action) < 0) continue;
                    var pts = d.ContainsKey("pts") ? d["pts"] as object[] : null;
                    if (pts == null || pts.Length < 16 || pts.Length > 64) continue;
                    var clean = new List<double[]>();
                    foreach (var p in pts)
                    {
                        var xy = p as object[];
                        if (xy == null || xy.Length != 2) { clean = null; break; }
                        double x, y;
                        try { x = Convert.ToDouble(xy[0], System.Globalization.CultureInfo.InvariantCulture); y = Convert.ToDouble(xy[1], System.Globalization.CultureInfo.InvariantCulture); }
                        catch (Exception) { clean = null; break; }
                        if (double.IsNaN(x) || double.IsNaN(y) || Math.Abs(x) > 1000 || Math.Abs(y) > 1000) { clean = null; break; }
                        clean.Add(new[] { Math.Round(x, 2), Math.Round(y, 2) });
                    }
                    if (clean == null) continue;
                    list.Add(new Dictionary<string, object> { { "name", name }, { "action", action }, { "pts", clean } });
                }
            return list.Count == 0 ? "" : Json.Serialize(list);
        }

        static string ValidGesture(string v, string fallback)
        {
            return v != null && Array.IndexOf(GestureActions, v) >= 0 ? v : fallback;
        }

        static void AddV2Bangs(Dictionary<string, Bang> b)
        {
            if (!b.ContainsKey("tt")) b["tt"] = new Bang("DeepL", "https://www.deepl.com/translator#{sl}/{tl}/{q}");
            if (!b.ContainsKey("c")) b["c"] = new Bang("Ask Claude", "https://claude.ai/new?q={q}");
        }

        static void AddV6Bangs(Dictionary<string, Bang> b)
        {
            if (!b.ContainsKey("a")) b["a"] = new Bang("Ask AI (your pick)", "https://sidearm.example/ai?q={q}");
            if (!b.ContainsKey("gpt")) b["gpt"] = new Bang("ChatGPT", "https://chatgpt.com/?q={q}");
            if (!b.ContainsKey("px")) b["px"] = new Bang("Perplexity", "https://www.perplexity.ai/search?q={q}");
        }

        /// <summary>1.0: the island panel's opening animations: two plain ones and the six extras (Settings → Feel).</summary>

        internal const string ShKeys0 = "shuffle,prev,back10,play,next,like"; internal const int ShKeysMax = 7;
        internal static readonly string[] ShKeys = { "prev", "back10", "play", "next", "like", "shuffle", "repeat", "timer", "link", "ghost" };
        public static readonly string[] YtmLooks = { "shell", "scope", "cinema", "radio", "off" };
        /// <summary>How a gesture's line looks (ui\gesture-trail.js).</summary>
        public static readonly string[] GestureTrails = { "ember", "comet", "bolt", "tracer", "ink", "rune", "cosmos", "plain" };
        public static readonly string[] IslandAnims = { "morph", "holster", "seal", "scroll", "shell", "ink", "lock", "crt" };

        static readonly string[] SendTargets = { "auto", "default", "zen", "chrome", "edge", "firefox", "brave", "opera", "vivaldi" };
        static readonly string[] AiIds = { "claude", "chatgpt", "gemini", "perplexity", "copilot" };

        static bool IsHex(string v) { return v != null && System.Text.RegularExpressions.Regex.IsMatch(v, "^#[0-9a-fA-F]{6}$"); }

        public static Settings Load(string path) { return LoadCore(path, false); }

        /// <summary>The file changed while Sidearm runs. Null if it doesn't parse (and the file is left alone).</summary>
        public static Settings Reload(string path) { return LoadCore(path, true); }

        /// <summary>
        /// live = the file changed while Sidearm runs. A file that doesn't parse then gives null and is left alone:
        /// a missing comma mustn't reset every setting (0.9.8). At start it still falls back to the defaults.
        /// </summary>
        static Settings LoadCore(string path, bool live)
        {
            Settings s = null;
            bool existed = File.Exists(path);
            if (existed)
            {
                try
                {
                    s = new JavaScriptSerializer().Deserialize<Settings>(File.ReadAllText(path, Encoding.UTF8));
                    if (s == null && live) return null; // an empty file, or just "null"
                }
                catch (Exception ex)
                {
                    if (live) { Log.Info("settings.json has a mistake, so it wasn't applied: " + ex.Message); return null; }
                    Log.Error("settings.json is not valid JSON; using defaults (your file is kept as settings.bad.json)", ex);
                    try { File.Copy(path, Path.ChangeExtension(path, ".bad.json"), true); } catch (Exception) { }
                }
            }
            if (s == null)
            {
                s = new Settings();
                if (!existed)
                {
                    // first run: Windows' language, then anything in defaults.json next to the exe (the shared zip sets Ukrainian there)
                    s.language = Lang.FromWindows();
                    try
                    {
                        string defaults = Path.Combine(Program.AppDir, "defaults.json");
                        if (File.Exists(defaults))
                            foreach (var kv in new JavaScriptSerializer().Deserialize<Dictionary<string, object>>(File.ReadAllText(defaults, Encoding.UTF8)))
                                s.Set(kv.Key, kv.Value);
                    }
                    catch (Exception ex) { Log.Error("defaults.json", ex); }
                }
            }
            if (s.bangs == null) s.bangs = DefaultBangs();
            // migrations: once, by the version of the defaults the file was written with
            if (s.zenPath == null) s.zenPath = "";
            if (string.IsNullOrEmpty(s.browserPath) && s.zenPath.Length > 0) { s.browserPath = s.zenPath; if (s.defaultsVersion < 6) s.sendTo = "zen"; }
            s.zenPath = "";
            if (s.defaultsVersion < 6) { AddV6Bangs(s.bangs); s.spareTab = true; s.warmStart = true; }
            if (s.defaultsVersion < 7)
            {
                // 0.9.5: ↓← opens a new tab and ↓→ the start page, unless you'd changed them
                if (s.gestureDownRight == "zen") s.gestureDownRight = "home";
                if (s.gestureDownLeft == "zenPrivate") s.gestureDownLeft = "newTab";
            }
            if (s.defaultsVersion < 2) AddV2Bangs(s.bangs);
            if (s.defaultsVersion < 3 && s.claudeOpenIn == "tab") s.claudeOpenIn = "app"; // 0.2.0 wrote "tab" by mistake
            if (s.defaultsVersion < 4) s.middleClickGlance = true; // new in 0.4
            if (s.defaultsVersion < 8) s.devTools = false; // 0.9.8: every copy wrote true before; F12 is a switch in Settings now
            s.Normalize();
            s.defaultsVersion = CurrentDefaults;
            s.FilePath = path;
            s.IsFirstRun = !existed;
            s.Save(); // writes defaults on first run and adds any new keys after an update
            return s;
        }

        /// <summary>
        /// 0.9.8: every range and allowed value in one place, run after loading the file and after each change from the
        /// settings page (0.9.7 had the rules twice, and the settings page skipped the ranges for maxTabs, opacity,
        /// uiScale, the timers, theme and tabsPosition).
        /// </summary>
        public void Normalize()
        {
            var s = this;
            if (s.bangs == null) s.bangs = DefaultBangs();
            if (string.IsNullOrWhiteSpace(s.searchUrl) || !s.searchUrl.Contains("{q}")) s.searchUrl = new Settings().searchUrl;
            if (s.maxTabs < 1) s.maxTabs = 1;
            if (s.maxTabs > 10) s.maxTabs = 10;
            if (s.opacity < 0.3 || s.opacity > 1) s.opacity = 1;
            // upper limits too: these become timer intervals in milliseconds, and a huge number overflows (0.9.8)
            s.suspendAfterHideSeconds = Math.Max(1, Math.Min(86400, s.suspendAfterHideSeconds));
            s.backgroundTabSuspendSeconds = Math.Max(5, Math.Min(86400, s.backgroundTabSuspendSeconds));
            s.unloadAfterHideMinutes = Math.Max(0, Math.Min(1440, s.unloadAfterHideMinutes)); // 0 = never
            if (s.browserArguments == null) s.browserArguments = "";
            if (s.uiScale < 0.75 || s.uiScale > 2) s.uiScale = 1.0;
            if (s.claudeOpenIn != "browser" && s.claudeOpenIn != "tab") s.claudeOpenIn = "app";
            if (s.autoZoomBelow < 300) s.autoZoomBelow = 900;
            if (s.theme != "light" && s.theme != "system") s.theme = "dark";
            if (!ScreensOk(s.screens)) s.screens = "";
            if (s.motion != "full" && s.motion != "calm" && s.motion != "off") s.motion = "auto";
            if (Array.IndexOf(GestureTrails, s.gestureTrail) < 0) s.gestureTrail = "plain";
            s.hdrLevel = Math.Max(80, Math.Min(480, s.hdrLevel)); s.hdrWhite = Math.Max(60, Math.Min(480, s.hdrWhite));
            s.soundVolume = Math.Max(0, Math.Min(100, s.soundVolume));
            if (s.islandAnim != "holster") s.islandAnim = "morph"; // the panel: morph or holster; the extras belong to events
            if (Array.IndexOf(YtmLooks, s.ytmLook) < 0) s.ytmLook = "shell";
            string sa = s.shKeys ?? ShKeys0, sb = ""; PillStyle.Fix(ref sa, ref sb, 0, ShKeysMax, ShKeys); s.shKeys = sa; s.shSize = s.shSize == 0 ? 100 : Math.Max(80, Math.Min(140, s.shSize));
            if (s.miniLook == "expanded") { s.miniLook = "compact"; s.cmpForm = "tile"; s.cmpW = 23; s.cmpH = 22; } // the tile pulled bigger is what it was
            if (Array.IndexOf(MiniPaint.Looks, s.miniLook) < 0) s.miniLook = "compact";
            if (Array.IndexOf(MiniPaint.Forms, s.miniForm) < 0) s.miniForm = "sleeve";
            if (Array.IndexOf(MiniPaint.Waxes, s.miniWax) < 0) s.miniWax = "tint";
            if (s.miniShow != "always") s.miniShow = "hover";
            if (s.miniSide != "left" && s.miniSide != "right") s.miniSide = "auto";
            s.miniDisc = Math.Max(MiniPaint.DiscMin, Math.Min(MiniPaint.DiscMax, s.miniDisc));
            if (Array.IndexOf(PillStyle.Forms, s.pillForm) < 0) s.pillForm = "caps";
            if (Array.IndexOf(PillStyle.Tones, s.pillTone) < 0) s.pillTone = "cover";
            if (Array.IndexOf(PillStyle.Seeks, s.pillSeek) < 0) s.pillSeek = "bg";
            s.pillEnd = PillStyle.Clean(s.pillEnd, PillStyle.Ends, 2);
            string pa = s.pillMain, pb = s.pillMore; PillStyle.Fix(ref pa, ref pb); s.pillMain = pa; s.pillMore = pb;
            s.pillSize = s.pillSize == 0 ? 100 : Math.Max(60, Math.Min(160, s.pillSize));
            for (int i = 0; i < Picks.Length; i += 2) { var p = typeof(Settings).GetProperty((string)Picks[i]); var known = (string[])Picks[i + 1]; if (Array.IndexOf(known, (string)p.GetValue(s, null)) < 0) p.SetValue(s, known[(string)Picks[i] == "stripRound" ? 1 : 0], null); }
            pa = s.casMain; pb = ""; PillStyle.Fix(ref pa, ref pb, 0, PillStyle.CasTop, PillStyle.CasKeys); s.casMain = pa; s.casSize = s.casSize == 0 ? 100 : Math.Max(60, Math.Min(160, s.casSize));
            pa = s.subsMain; pb = ""; PillStyle.Fix(ref pa, ref pb, 0, PillStyle.CasTop, PillStyle.SubKeys); s.subsMain = pa; s.subsSize = s.subsSize == 0 ? 100 : Math.Max(60, Math.Min(PillStyle.SubsBig, s.subsSize)); if (s.subsRows != 3 && s.subsRows != 7) s.subsRows = 5;
            pa = s.cmpMain; pb = ""; PillStyle.Fix(ref pa, ref pb, 0, PillStyle.MainMax, PillStyle.CmpKeys); s.cmpMain = pa; s.cmpSize = s.cmpSize == 0 ? 100 : Math.Max(60, Math.Min(160, s.cmpSize)); if (s.cmpFace != 4 && s.cmpFace != 9) s.cmpFace = 6; s.cmpCube = PillStyle.CubeOrder(s.cmpCube, s.cmpFace);
            pa = s.markMain; pb = ""; PillStyle.Fix(ref pa, ref pb, 0, PillStyle.MainMax, PillStyle.CmpKeys); s.markMain = pa; s.markNotes = PillStyle.Clean(s.markNotes ?? PillStyle.Notes0, PillStyle.NoteKeys, 7); s.markSize = s.markSize == 0 ? 100 : Math.Max(60, Math.Min(160, s.markSize));
            pa = s.arcMain; pb = ""; PillStyle.Fix(ref pa, ref pb, 0, PillStyle.CasTop, PillStyle.ArcKeys); s.arcMain = pa; s.arcSize = s.arcSize == 0 ? 100 : Math.Max(60, Math.Min(160, s.arcSize)); if (s.arcHotkey == null) s.arcHotkey = "";
            pa = s.pulseMain; pb = ""; PillStyle.Fix(ref pa, ref pb, 0, PillStyle.CasTop, PillStyle.PulseKeys); s.pulseMain = pa; s.pulseSize = s.pulseSize == 0 ? 100 : Math.Max(60, Math.Min(160, s.pulseSize)); s.pulsePower = s.pulsePower == 0 ? 60 : Math.Max(10, Math.Min(100, s.pulsePower)); s.pulseLong = s.pulseLong == 0 ? 36 : Math.Max(24, Math.Min(100, s.pulseLong));
            s.cmpW = s.cmpW > 0 ? Math.Max(4.6, Math.Min(30, s.cmpW)) : 23; s.cmpH = s.cmpH > 0 ? Math.Max(3.2, Math.Min(28, s.cmpH)) : 8.6;
            pa = s.stripMain; pb = s.stripMore; PillStyle.Fix(ref pa, ref pb, PillStyle.SlimMore); s.stripMain = pa; s.stripMore = pb;
            pa = s.earMain; pb = s.earMore; PillStyle.Fix(ref pa, ref pb, PillStyle.SlimMore); s.earMain = pa; s.earMore = pb; s.earKeys = PillStyle.Clean(s.earKeys, PillStyle.EarKeys, 2);
            s.stripSize = s.stripSize == 0 ? 100 : Math.Max(60, Math.Min(160, s.stripSize)); s.earSize = s.earSize == 0 ? 100 : Math.Max(60, Math.Min(160, s.earSize)); s.stripWide = s.stripWide == 0 ? 25 : Math.Max(19, Math.Min(60, s.stripWide));
            if (s.back10Hotkey == null) s.back10Hotkey = "";
            if (s.pauseHotkey == null) s.pauseHotkey = ""; if (Array.IndexOf(PlayerCovers, s.playerCover) < 0) s.playerCover = "cloth";
            if (s.miniPlaces == null || s.miniPlaces.Length > 400) s.miniPlaces = "";
            if (Array.IndexOf(IslandAnims, s.islandAnimRaven) < 0) s.islandAnimRaven = "seal";
            if (Array.IndexOf(IslandAnims, s.islandAnimShot) < 0) s.islandAnimShot = "shell";
            if (Array.IndexOf(IslandAnims, s.islandAnimDownload) < 0) s.islandAnimDownload = "scroll";
            if (Array.IndexOf(IslandAnims, s.islandAnimCopied) < 0) s.islandAnimCopied = "ink";
            if (Array.IndexOf(IslandAnims, s.islandAnimTimer) < 0) s.islandAnimTimer = "lock";
            if (s.tabsPosition != "bottom") s.tabsPosition = "top";
            if (s.zenPath == null) s.zenPath = "";
            if (s.browserPath == null) s.browserPath = "";
            if (Array.IndexOf(SendTargets, s.sendTo) < 0) s.sendTo = "auto";
            if (Array.IndexOf(AiIds, s.aiProvider) < 0) s.aiProvider = "claude";
            if (string.IsNullOrWhiteSpace(s.translateTo)) s.translateTo = "uk";
            if (s.autoTranslate != "off" && s.autoTranslate != "always") s.autoTranslate = "offer";
            if (s.language != "uk") s.language = "en";
            if (s.neverTranslate == null) s.neverTranslate = "uk, en";
            if (!IsHex(s.accent)) s.accent = "";
            if (!IsHex(s.accent2)) s.accent2 = "";
            if (!IsHex(s.paper)) s.paper = "";
            s.wash = Math.Max(0, Math.Min(100, s.wash));
            s.tint = Math.Max(0, Math.Min(100, s.tint));
            s.grain = Math.Max(0, Math.Min(100, s.grain));
            s.tone = Math.Max(0, Math.Min(100, s.tone));
            var d = new Settings();
            s.gestureLeft = ValidGesture(s.gestureLeft, d.gestureLeft);
            s.gestureRight = ValidGesture(s.gestureRight, d.gestureRight);
            s.gestureUp = ValidGesture(s.gestureUp, d.gestureUp);
            s.gestureDown = ValidGesture(s.gestureDown, d.gestureDown);
            s.gestureUpDown = ValidGesture(s.gestureUpDown, d.gestureUpDown);
            s.gestureDownRight = ValidGesture(s.gestureDownRight, d.gestureDownRight);
            s.gestureDownLeft = ValidGesture(s.gestureDownLeft, d.gestureDownLeft);
            s.gestureCircle = ValidGesture(s.gestureCircle, d.gestureCircle);
            s.gestureCircleBack = ValidGesture(s.gestureCircleBack, d.gestureCircleBack);
            s.gestureSquare = ValidGesture(s.gestureSquare, d.gestureSquare);
            s.gestureTriangle = ValidGesture(s.gestureTriangle, d.gestureTriangle);
            s.gestureCheck = ValidGesture(s.gestureCheck, d.gestureCheck);
            s.gestureZ = ValidGesture(s.gestureZ, d.gestureZ);
            s.gestureZigzag = ValidGesture(s.gestureZigzag, d.gestureZigzag);
            s.myGestures = CleanMyGestures(s.myGestures);
            if (s.shotFolder == null) s.shotFolder = "";
            if (s.downloadFolder == null) s.downloadFolder = "";
            if (!IsHex(s.selectColor)) s.selectColor = "";
            s.joystickSpeed = Math.Max(1, Math.Min(10, s.joystickSpeed == 0 ? 5 : s.joystickSpeed));
            if (Array.IndexOf(JoystickKeys, s.joystickKey) < 0) s.joystickKey = "";
            if (string.IsNullOrWhiteSpace(s.ghostHotkey)) s.ghostHotkey = d.ghostHotkey;
            if (s.ghostOpacity < 0.2 || s.ghostOpacity > 0.9) s.ghostOpacity = d.ghostOpacity;
            if (s.blocker != "ublock") s.blocker = "sidearm";
            if (string.IsNullOrWhiteSpace(s.quickHotkey)) s.quickHotkey = d.quickHotkey;
            if (s.quickPosition != "center" && s.quickPosition != "top") s.quickPosition = "mouse";
            if (s.currency == null || !System.Text.RegularExpressions.Regex.IsMatch(s.currency, "^[A-Z]{3}$")) s.currency = "UAH";
            if (s.translateMode != "inplace") s.translateMode = "proxy";
            if (s.videoBounds == null) s.videoBounds = "";
            if (s.pageBounds == null) s.pageBounds = "";
            if (Array.IndexOf(RavenNames, s.ravenName) < 0) s.ravenName = "raven";
            s.callsign = CleanCallsign(s.callsign);
            s.avatar = Math.Max(0, Math.Min(4, s.avatar));
            if (s.ravenHome != "all" && s.ravenHome != "off") s.ravenHome = "pinned";
            if (s.ravenNotify != "name" && s.ravenNotify != "off") s.ravenNotify = "text";
            s.quickReplies = CleanReplies(s.quickReplies);
            if (s.ravenServer == null) s.ravenServer = "";
            if (s.ravenPos == null) s.ravenPos = "";
            if (s.lastUpdateCheck == null) s.lastUpdateCheck = "";
        }

        public static readonly string[] JoystickKeys = { "Alt+J", "Alt+Q", "CapsLock", "F2" };

        public static readonly string[] RavenNames = { "raven", "courier", "radio", "pigeon", "dispatch" };

        /// <summary>A call sign: one line, at most 24 characters.</summary>
        public static string CleanCallsign(string s)
        {
            s = System.Text.RegularExpressions.Regex.Replace(s ?? "", @"[\p{C}\s]+", " ").Trim();
            return s.Length > 24 ? s.Substring(0, 24).Trim() : s;
        }

        /// <summary>Quick replies: up to 5, each one line of at most 40 characters, separated by |.</summary>
        public static string CleanReplies(string s)
        {
            var list = (s ?? "").Split('|').Select(x => System.Text.RegularExpressions.Regex.Replace(x, @"[\p{C}\s]+", " ").Trim())
                .Where(x => x.Length > 0).Select(x => x.Length > 40 ? x.Substring(0, 40) : x).Distinct().Take(5);
            return string.Join("|", list);
        }

        public static DateTime LastSelfSave = DateTime.MinValue;
        /// <summary>0.9.8: exactly what Sidearm last wrote to settings.json, to tell its own saves from yours.</summary>
        public static string LastSavedText;

        /// <summary>0.9.8: the settings whose values differ from another copy's (window position and prefixes aside).</summary>
        public List<string> Differs(Settings other)
        {
            var names = new List<string>();
            foreach (var p in typeof(Settings).GetProperties())
            {
                if (!p.CanWrite || !p.CanRead || p.Name == "bangs" || p.Name.StartsWith("window", StringComparison.Ordinal)) continue;
                if (!object.Equals(p.GetValue(this, null), p.GetValue(other, null))) names.Add(p.Name);
            }
            return names;
        }

        /// <summary>Copies every setting from another instance (used when the file is edited outside Sidearm).</summary>
        public void CopyFrom(Settings other, bool includeWindow)
        {
            foreach (var p in typeof(Settings).GetProperties())
            {
                if (!p.CanWrite || !p.CanRead) continue;
                if (!includeWindow && p.Name.StartsWith("window", StringComparison.Ordinal)) continue;
                p.SetValue(this, p.GetValue(other, null), null);
            }
        }

        // settings that hold one of a few words: the first is the default
        static readonly object[] Picks = { "kinoForm", new[] { "hall", "plan", "drive" }, "kinoScr", new[] { "film", "whole", "words" }, "kinoVelvet", new[] { "wine", "blue", "tint" }, "kinoGap", new[] { "curtain", "count", "no" }, "aimForm", new[] { "scope", "tir", "radar" }, "aimSee", new[] { "field", "full" }, "aimRet", new[] { "mil", "cross", "dot", "chev" }, "aimRcol", new[] { "red", "green", "amber", "tint" }, "aimRad", new[] { "green", "amber", "red", "tint" }, "aimGls", new[] { "day", "nv", "th" }, "aimGap", new[] { "shot", "aim" }, "aimAwn", new[] { "red", "blue", "tint" }, "deckForm", new[] { "deck", "boom", "card" }, "deckBody", new[] { "black", "silver", "cream" }, "deckBoom", new[] { "silver", "red", "tint" }, "deckTable", new[] { "wood", "dark", "denim" }, "deckShell", new[] { "clear", "solid", "black" }, "deckLab", new[] { "art", "paper" }, "deckVfd", new[] { "teal", "amber", "red" }, "deckGap", new[] { "eject", "no" }, "shForm", new[] { "cover", "words", "shelf", "poster", "gate" }, "shBack", new[] { "cover", "live", "one", "black" }, "shShape", new[] { "round", "sharp", "disc" }, "shSide", new[] { "words", "queue", "both", "none" }, "shInk", new[] { "dark", "two" }, "shPaper", PillStyle.Papers, "shDisc", new[] { "peek", "lie" }, "shVinyl", new[] { "tint", "black" }, "shSeek", new[] { "line", "wave", "fat" },
            "arcForm", PillStyle.ArcForms, "arcTone", PillStyle.ArcTones, "arcSeek", PillStyle.ArcSeeks, "arcRest", PillStyle.ArcRests, "arcRim", PillStyle.Rims, "arcRight", PillStyle.Rights, "arcCap", PillStyle.Caps, "pulseForm", PillStyle.PulseForms, "pulseBar", PillStyle.Bars, "pulseWire", PillStyle.Wires, "pulseOrb", PillStyle.Orbs, "pulseInk", PillStyle.PulseInks, "pulseEdge", PillStyle.Edges, "pulseWhen", PillStyle.Whens, "pulseDial", PillStyle.Dials, "pulseCase", PillStyle.Cases, "pulseTone", PillStyle.Tones,
            "markForm", PillStyle.MarkForms, "markTone", PillStyle.Tones, "markPeek", PillStyle.Peeks, "markPaper", PillStyle.NotePapers, "markSay", PillStyle.Says, "cmpForm", PillStyle.CmpForms, "cmpTone", PillStyle.Tones, "cmpPaper", PillStyle.Papers, "cmpBody", PillStyle.Bodies, "cmpRing", PillStyle.RingDoes, "subsForm", PillStyle.SubForms, "subsTone", PillStyle.SubTones, "subsInk", PillStyle.Inks, "subsFont", PillStyle.Fonts, "subsAlign", PillStyle.Aligns, "subsGap", PillStyle.Gaps, "subsHit", PillStyle.Hits, "casForm", PillStyle.CasForms, "casShell", PillStyle.Shells, "casLabel", PillStyle.Labels, "casWin", PillStyle.Wins,
            "stripForm", PillStyle.StripForms, "stripTone", PillStyle.Tones, "stripSeek", PillStyle.StripSeeks, "stripText", PillStyle.StripTexts, "stripRound", PillStyle.Rounds,
            "earForm", PillStyle.EarForms, "earOut", PillStyle.EarOuts, "earTone", PillStyle.Tones, "earSeek", PillStyle.EarSeeks, "earIdle", PillStyle.EarIdles };

        /// <summary>The pill, the strip or the ear as it's set.</summary>
        internal PillStyle Style(string look)
        {
            if (look == "subs") return new PillStyle { Form = subsForm, Tone = subsTone, Ink = subsInk, Font = subsFont, Align = subsAlign, Rows = subsRows, Fill = subsFill, Tr = subsTr, Gap = subsGap, Size = subsSize, End = new List<string>(), Main = PillStyle.Parts(subsMain), More = new List<string>(), MoreTop = 0, FirstMain = PillStyle.SubsMain0, FirstMore = "", MainTop = PillStyle.CasTop, Known = PillStyle.SubKeys };
            if (look == "hud") return new PillStyle { Form = arcForm, Tone = arcForm == "aim" ? "black" : arcTone, Seek = arcSeek, Idle = arcRest == "fold" ? "fold" : "stay", Time = arcClock, Rim = arcRim, Side = arcRight, Cap = arcCap, Size = arcSize, End = new List<string>(), Main = PillStyle.Parts(arcMain), More = new List<string>(), MoreTop = 0, FirstMain = PillStyle.ArcMain0, FirstMore = "", MainTop = PillStyle.CasTop, Known = PillStyle.ArcKeys };
            if (look == "pulse") return new PillStyle { Form = pulseForm, Bar = pulseBar, Wire = pulseWire, Orb = pulseOrb, Ink = pulseInk, Side = pulseEdge, When = pulseWhen, Dial = pulseDial, Body = pulseCase, Tone = pulseTone, Peek = pulseSay, Power = pulsePower, Wide = pulseLong, Size = pulseSize, End = new List<string>(), Main = PillStyle.Parts(pulseMain), More = new List<string>(), MoreTop = 0, FirstMain = PillStyle.PulseMain0, FirstMore = "", MainTop = PillStyle.CasTop, Known = PillStyle.PulseKeys };
            if (look == "tab") return new PillStyle { Form = markForm, Tone = markForm == "shelf" || markForm == "note" ? "cover" : markTone, Peek = markPeek == "all", Paper = markPaper, Say = markSay, Size = markSize, End = PillStyle.Parts(markNotes), Main = PillStyle.Parts(markMain), More = new List<string>(), MoreTop = 0, FirstMain = PillStyle.CmpMain0, FirstMore = "", Known = PillStyle.CmpKeys };
            if (look == "compact")
            {
                bool cube = cmpForm == "cube"; string first = cube ? PillStyle.Cube0 : PillStyle.CmpMain0;
                return new PillStyle { Form = cmpForm, Tone = cmpForm == "show" || cmpForm == "tick" || cmpForm == "whl" ? "cover" : cmpTone, Paper = cmpPaper, Body = cmpBody, RingDo = cmpRing, Face = cmpFace, Turn = cmpTurn, W = (float)cmpW, H = (float)cmpH, Size = cmpSize, End = new List<string>(), Main = PillStyle.Parts(cube ? cmpCube : cmpMain), More = new List<string>(), MoreTop = 0, FirstMain = first, FirstMore = "", MainTop = cube ? PillStyle.CmpKeys.Length : PillStyle.MainMax, Known = PillStyle.CmpKeys };
            }
            if (look == "cas") return new PillStyle { Form = casForm, Tone = "black", Shell = casShell, Label = casLabel, Win = casWin, DarkKeys = casDarkKeys, Sound = casSound, Size = casSize, End = new List<string>(), Main = PillStyle.Parts(casMain), More = new List<string>(), MoreTop = 0, FirstMain = PillStyle.CasMain0, FirstMore = "", MainTop = PillStyle.CasTop, Known = PillStyle.CasKeys };
            if (look == "strip") return new PillStyle { Form = stripForm, Tone = stripTone, Seek = stripSeek, Text = stripText, Round = stripRound, Time = stripTime, Idle = stripThin ? "line" : "stay", Wide = stripWide, Size = stripSize, End = new List<string>(), Main = PillStyle.Parts(stripMain), More = PillStyle.Parts(stripMore), FirstMain = PillStyle.StripMain0, FirstMore = PillStyle.StripMore0, MoreTop = PillStyle.SlimMore };
            if (look == "ear") return new PillStyle { Form = earForm, Out = earOut, Tone = earTone, Seek = earSeek, Idle = earIdle, Wind = earWind, Peek = earPeek, Size = earSize, End = PillStyle.Parts(earKeys), Main = PillStyle.Parts(earMain), More = PillStyle.Parts(earMore), MoreTop = PillStyle.SlimMore };
            return Pill();
        }
        /// <summary>Both rows of buttons at once, so neither is cleaned against the other's old one.</summary>
        internal void SetRows(string look, string main, string more)
        {
            if (look == "subs") { more = ""; PillStyle.Fix(ref main, ref more, 0, PillStyle.CasTop, PillStyle.SubKeys); subsMain = main; return; }
            if (look == "hud") { more = ""; PillStyle.Fix(ref main, ref more, 0, PillStyle.CasTop, PillStyle.ArcKeys); arcMain = main; return; }
            if (look == "pulse") { more = ""; PillStyle.Fix(ref main, ref more, 0, PillStyle.CasTop, PillStyle.PulseKeys); pulseMain = main; return; }
            if (look == "tab") { more = ""; PillStyle.Fix(ref main, ref more, 0, PillStyle.MainMax, PillStyle.CmpKeys); markMain = main; return; }
            if (look == "compact") { if (cmpForm == "cube") cmpCube = PillStyle.CubeOrder(main, cmpFace); else { more = ""; PillStyle.Fix(ref main, ref more, 0, PillStyle.MainMax, PillStyle.CmpKeys); cmpMain = main; } return; }
            if (look == "cas") { more = ""; PillStyle.Fix(ref main, ref more, 0, PillStyle.CasTop, PillStyle.CasKeys); casMain = main; return; }
            string at = look == "island" ? "pill" : look; PillStyle.Fix(ref main, ref more, look == "island" ? PillStyle.MoreMax : PillStyle.SlimMore);
            typeof(Settings).GetProperty(at + "Main").SetValue(this, main, null); typeof(Settings).GetProperty(at + "More").SetValue(this, more, null);
        }

        internal PillStyle Pill() { return new PillStyle { Form = pillForm, Tone = pillTone, Seek = pillSeek, Big = pillBig, Edge = pillEdge, Line = pillLine, Next = pillNext, Size = pillSize, End = PillStyle.Parts(pillEnd), Main = PillStyle.Parts(pillMain), More = PillStyle.Parts(pillMore) }; }

        static bool ScreensOk(string s) { return s != null && s.Length <= 200 && System.Text.RegularExpressions.Regex.IsMatch(s, "^([a-z]{1,12}:[a-z]{1,12}(,(?!\\z)|\\z))*\\z"); }

        /// <summary>To try something on without keeping it.</summary>
        internal Settings Copy() { return (Settings)MemberwiseClone(); }

        internal static readonly string[] PlayerCovers = { "cloth", "black", "blur", "pixels" };

        /// <summary>Sets one setting by name from a value that came from JSON (the settings page).</summary>
        public bool Set(string name, object value)
        {
            var p = typeof(Settings).GetProperty(name);
            if (p == null || !p.CanWrite || name == "defaultsVersion" || name == "bangs") return false;
            try
            {
                object v;
                if (p.PropertyType == typeof(bool)) v = Convert.ToBoolean(value);
                else if (p.PropertyType == typeof(int)) v = Convert.ToInt32(value, System.Globalization.CultureInfo.InvariantCulture);
                else if (p.PropertyType == typeof(double)) v = Convert.ToDouble(value, System.Globalization.CultureInfo.InvariantCulture);
                else if (p.PropertyType == typeof(string)) v = Convert.ToString(value, System.Globalization.CultureInfo.InvariantCulture) ?? "";
                else return false;
                if (name == "gestureTrail" && Array.IndexOf(GestureTrails, (string)v) < 0) return false;
                if (name.StartsWith("gesture", StringComparison.Ordinal) && name != "gestureTrail" && p.PropertyType == typeof(string)
                    && Array.IndexOf(GestureActions, (string)v) < 0) return false;
                // values that are refused outright; ranges and clean-ups are Normalize's, below
                if (name == "ghostOpacity") v = Math.Max(0.2, Math.Min(0.9, (double)v)); // a slider: clamp rather than reset
                if ((name == "accent" || name == "accent2" || name == "paper" || name == "selectColor") && (string)v != "" && !IsHex((string)v)) return false;
                if (name == "joystickKey" && (string)v != "" && Array.IndexOf(JoystickKeys, (string)v) < 0) return false;
                if (name == "sendTo" && Array.IndexOf(SendTargets, (string)v) < 0) return false;
                if (name == "aiProvider" && Array.IndexOf(AiIds, (string)v) < 0) return false;
                if (name == "autoTranslate" && (string)v != "off" && (string)v != "offer" && (string)v != "always") return false;
                if (name == "language" && (string)v != "en" && (string)v != "uk") return false;
                if (name == "screens" && !ScreensOk((string)v)) return false;
                if (name == "motion" && Array.IndexOf(new[] { "auto", "full", "calm", "off" }, (string)v) < 0) return false;
                if (name == "ytmLook" && Array.IndexOf(YtmLooks, (string)v) < 0) return false;
                if (name == "miniLook" && Array.IndexOf(MiniPaint.Looks, (string)v) < 0) return false;
                if (name == "miniForm" && Array.IndexOf(MiniPaint.Forms, (string)v) < 0 || name == "miniWax" && Array.IndexOf(MiniPaint.Waxes, (string)v) < 0) return false;
                if (name == "pillForm" && Array.IndexOf(PillStyle.Forms, (string)v) < 0 || name == "pillTone" && Array.IndexOf(PillStyle.Tones, (string)v) < 0 || name == "pillSeek" && Array.IndexOf(PillStyle.Seeks, (string)v) < 0) return false;
                for (int i = 0; i < Picks.Length; i += 2) if ((string)Picks[i] == name && Array.IndexOf((string[])Picks[i + 1], (string)v) < 0) return false;
                if (name == "playerCover" && Array.IndexOf(PlayerCovers, (string)v) < 0) return false;
                if ((name == "back10Hotkey" || name == "arcHotkey" || name == "pauseHotkey") && (string)v != "") { uint hm, hk; if (!Native.ParseHotkey((string)v, out hm, out hk)) return false; }
                if (name.StartsWith("islandAnim", StringComparison.Ordinal) && Array.IndexOf(IslandAnims, (string)v) < 0) return false;
                if (name == "islandAnim" && (string)v != "morph" && (string)v != "holster") return false;
                if (name == "blocker" && (string)v != "sidearm" && (string)v != "ublock") return false;
                if (name == "quickPosition" && (string)v != "mouse" && (string)v != "center" && (string)v != "top") return false;
                if (name == "translateMode" && (string)v != "proxy" && (string)v != "inplace") return false;
                if (name == "ravenName" && Array.IndexOf(RavenNames, (string)v) < 0) return false;
                if (name == "ravenHome" && (string)v != "pinned" && (string)v != "all" && (string)v != "off") return false;
                if (name == "ravenNotify" && (string)v != "text" && (string)v != "name" && (string)v != "off") return false;
                if (name == "currency" && !System.Text.RegularExpressions.Regex.IsMatch((string)v, "^[A-Z]{3}$")) return false;
                if ((name == "hotkey" || name == "ghostHotkey" || name == "quickHotkey") && ((string)v).Trim().Length == 0) return false;
                p.SetValue(this, v, null);
                Normalize();
                return true;
            }
            catch (Exception) { return false; }
        }

        public void Save()
        {
            if (string.IsNullOrEmpty(FilePath)) return;
            LastSelfSave = DateTime.UtcNow;
            try
            {
                string json = Json.Pretty(new JavaScriptSerializer().Serialize(this));
                Files.WriteSafe(FilePath, json);
                LastSavedText = json;
            }
            catch (Exception ex) { Log.Error("Could not save settings", ex); }
        }
    }

    internal static class Json
    {
        // 0.9.8: 64 MB, not 8. Pictures travel as base64 inside messages (a whole-page screenshot, a drawing with
        // its background), and past the limit a message was dropped without a word
        static readonly JavaScriptSerializer serializer = new JavaScriptSerializer { MaxJsonLength = 64 * 1024 * 1024 };

        public static string Serialize(object o) { return serializer.Serialize(o); }

        public static Dictionary<string, object> Parse(string json)
        {
            try { return serializer.Deserialize<Dictionary<string, object>>(json); }
            catch (Exception) { return null; }
        }

        /// <summary>Any JSON value: objects come back as dictionaries, arrays as object[]; null if it doesn't parse.</summary>
        public static object ParseAny(string json)
        {
            try { return serializer.DeserializeObject(json); }
            catch (Exception) { return null; }
        }

        public static string Str(Dictionary<string, object> d, string key)
        {
            object v;
            return d != null && d.TryGetValue(key, out v) && v != null ? Convert.ToString(v, System.Globalization.CultureInfo.InvariantCulture) : null;
        }

        public static double Num(Dictionary<string, object> d, string key, double fallback)
        {
            object v;
            if (d == null || !d.TryGetValue(key, out v) || v == null) return fallback;
            try { return Convert.ToDouble(v, System.Globalization.CultureInfo.InvariantCulture); }
            catch (Exception) { return fallback; }
        }

        public static bool Bool(Dictionary<string, object> d, string key)
        {
            object v;
            return d != null && d.TryGetValue(key, out v) && v is bool && (bool)v;
        }

        /// <summary>Indents compact JSON so settings.json is pleasant to edit by hand.</summary>
        public static string Pretty(string json)
        {
            var sb = new StringBuilder();
            int indent = 0;
            bool inString = false, escaped = false;
            foreach (char c in json)
            {
                if (inString)
                {
                    sb.Append(c);
                    if (escaped) escaped = false;
                    else if (c == '\\') escaped = true;
                    else if (c == '"') inString = false;
                    continue;
                }
                switch (c)
                {
                    case '"': inString = true; sb.Append(c); break;
                    case '{':
                    case '[':
                        sb.Append(c); indent++; sb.Append('\n').Append(' ', indent * 2); break;
                    case '}':
                    case ']':
                        indent--; sb.Append('\n').Append(' ', indent * 2).Append(c); break;
                    case ',': sb.Append(c).Append('\n').Append(' ', indent * 2); break;
                    case ':': sb.Append(": "); break;
                    default: if (!char.IsWhiteSpace(c)) sb.Append(c); break;
                }
            }
            // collapse empty containers like "{\n  }"
            return System.Text.RegularExpressions.Regex.Replace(sb.ToString(), @"([\{\[])\s+([\}\]])", "$1$2") + "\n";
        }
    }

    internal static class Files
    {
        /// <summary>
        /// 0.9.8: writes a file through a ".tmp" copy, so a crash or a power cut mid-write leaves the old file whole
        /// instead of half a new one. Throws like File.WriteAllText does.
        /// </summary>
        public static void WriteSafe(string path, string text)
        {
            string tmp = path + ".tmp";
            File.WriteAllText(tmp, text, new UTF8Encoding(false));
            if (File.Exists(path)) File.Replace(tmp, path, null);
            else File.Move(tmp, path);
        }
    }

    internal static class Log
    {
        static string path;
        static readonly object gate = new object();

        /// <summary>The test copy (Proving Ground) logs much more: TRACE lines, and the file may grow to 20 MB.</summary>
        public static bool Verbose;
        static readonly Dictionary<string, DateTime> lastTrace = new Dictionary<string, DateTime>();
        static readonly Dictionary<string, int> skipped = new Dictionary<string, int>();

        public static void Init(string file)
        {
            path = file;
            try
            {
                var fi = new FileInfo(file);
                if (fi.Exists && fi.Length > (Verbose ? 20L * 1024 * 1024 : 1024 * 1024))
                {
                    string old = file + ".old";
                    if (File.Exists(old)) File.Delete(old);
                    File.Move(file, old);
                }
            }
            catch (Exception) { }
        }

        public static void Info(string msg) { Write("INFO ", msg); }

        /// <summary>Only in the test copy.</summary>
        public static void Trace(string msg) { if (Verbose) Write("TRACE", msg); }

        /// <summary>Like Trace, but one line per key every 2 s; the lines skipped in between are counted on the next one.</summary>
        public static void TraceRate(string key, string msg)
        {
            if (!Verbose) return;
            lock (gate)
            {
                DateTime last; var now = DateTime.UtcNow;
                if (lastTrace.TryGetValue(key, out last) && (now - last).TotalSeconds < 2)
                {
                    int n; skipped.TryGetValue(key, out n); skipped[key] = n + 1;
                    return;
                }
                if (lastTrace.Count > 2000) { lastTrace.Clear(); skipped.Clear(); }
                lastTrace[key] = now;
                int k; skipped.TryGetValue(key, out k); skipped.Remove(key);
                Write("TRACE", msg + (k > 0 ? "  (+" + k + " more like it)" : ""));
            }
        }

        public static void Error(string msg, Exception ex)
        {
            Write("ERROR", ex == null ? msg : msg + " :: " + ex.GetType().Name + ": " + ex.Message + "\n    " + (ex.StackTrace ?? "").Replace("\n", "\n    "));
        }

        static void Write(string level, string msg)
        {
            if (path == null) return;
            lock (gate)
            {
                try { File.AppendAllText(path, DateTime.Now.ToString("yyyy-MM-dd HH:mm:ss.fff") + " " + level + " " + msg + Environment.NewLine); }
                catch (Exception) { }
            }
        }
    }
}
