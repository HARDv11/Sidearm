#!/bin/bash
# Runs Sidearm's tests on Linux. Needs node, Mono (mcs + mono), and for the UI test playwright-core + a Chromium.
#   tests/run.sh          everything except the UI screenshots
#   tests/run.sh ui       also the UI test (English and Ukrainian), screenshots land in tests/ui/shots/
# pipefail: every test is piped into tail or grep, and without it a failing test still ended in "== done"
set -e -o pipefail
cd "$(dirname "$0")/.."
ROOT=$PWD
echo "== command bar (query.js)"
node tests/query.test.js | tail -1
node tests/money-timer.test.js | tail -1
echo "== the start page's layout (home-layout.js)"
node tests/home-layout.test.js | tail -1
node tests/look.test.js | tail -1
node tests/notes-model.test.js | tail -1
node tests/manual.test.js | tail -1
node tests/cards-model.test.js | tail -1
node tests/together.test.js | tail -1
echo "== page script key (inject.js)"
node tests/pagekey.test.js | tail -1
echo "== the secret on the arrow keys (strike-code.js)"
node tests/strike.test.js | tail -1
echo "== shapes (gestures, the magic pen)"
node tests/shapes.test.js | tail -1

[ -f build/Sidearm/Sidearm.exe ] || ./build.sh >/dev/null
W=$(mktemp -d)
cp build/Sidearm/Sidearm.exe build/Sidearm/*.dll "$W"/
echo "== clean links"
mcs -nologo src/CleanLinks.cs tests/shell/CleanLinksTest.cs -out:"$W/CleanLinksTest.exe" 2>&1 | grep -v warning || true
mono "$W/CleanLinksTest.exe" | tail -1
for t in TranslateUrlTest LangTest ShellTest MigrateTest UpdaterTest RavenTest DrawTest MessagesTest ProvingGroundTest Next098Test MotionSoundTest NowPlayingTest HomeLayoutTest ZoomTest AsmrTest TogetherTest; do
  mcs -nologo -r:"$W/Sidearm.exe" -r:System.Core.dll -r:System.Drawing.dll -r:System.IO.Compression.dll -r:System.IO.Compression.FileSystem.dll -r:System.Web.Extensions.dll \
    tests/shell/$t.cs -out:"$W/$t.exe" 2>&1 | grep -v warning || true
done
cd "$W"
echo "== translate URLs";  mono TranslateUrlTest.exe | tail -1
echo "== Ukrainian strings"; SIDEARM_UI="$ROOT/ui" mono LangTest.exe
echo "== shell logic";     SIDEARM_UI="$ROOT/ui" mono ShellTest.exe | tail -1
echo "== bringing over an earlier copy"
O=mig/Downloads/Sidearm-0.6.1-share-uk/Sidearm/data
mkdir -p $O/webview/EBWebView/Default/Cache $O/webview/EBWebView/Default/Network mig/Downloads/Sidearm-0.7.0-share-uk/Sidearm/data
echo '{}' > $O/settings.json; echo c > $O/webview/EBWebView/Default/Network/Cookies; echo j > $O/webview/EBWebView/Default/Cache/x; echo l > $O/sidearm.log
mono MigrateTest.exe
echo "== updates (check, unpack, swap, roll back)"
mono UpdaterTest.exe
echo "== Raven's files and settings"
mono RavenTest.exe | tail -1
echo "== drawings, pictures, gestures and the joystick (0.9.5)"
mono DrawTest.exe | tail -1
echo "== the test copy (Proving Ground)"
mono ProvingGroundTest.exe | tail -1
echo "== page key, message kinds, download names, settings ranges (0.9.8)"
mono MessagesTest.exe | tail -1
echo "== background music, media keys, prefixes (0.9.8)"
mono Next098Test.exe | tail -1
echo "== motion setting and sounds (1.0)"
SIDEARM_UI="$ROOT/ui" mono MotionSoundTest.exe | tail -3
echo "== now playing (1.0)"
mono NowPlayingTest.exe | tail -3
echo "== the start page's layout file (1.0)"
mono HomeLayoutTest.exe | tail -3
echo "== the ASMR station (1.0)"
SIDEARM_UI="$ROOT/ui" mono AsmrTest.exe | tail -3
echo "== whose zoom change it was (1.0)"
mono ZoomTest.exe | tail -1
echo "== listening together (1.0)"
mono TogetherTest.exe | tail -5
cd "$ROOT"
echo "== mini-player (1.0)"
mcs -nologo -sdk:4.5 -main:MiniTest -r:System.Windows.Forms.dll -r:System.Drawing.dll -r:System.Web.Extensions.dll -r:System.Core.dll -r:System.IO.Compression.dll -r:System.IO.Compression.FileSystem.dll \
  -r:lib/Microsoft.Web.WebView2.Core.dll -r:lib/Microsoft.Web.WebView2.WinForms.dll src/*.cs tests/shell/MiniTest.cs -out:"$W/MiniTest.exe" 2>&1 | grep -i ' error ' || true
(cd "$W" && SIDEARM_UI="$ROOT/ui" mono MiniTest.exe | tail -5)
if command -v xvfb-run >/dev/null; then # it makes a window, so it needs a display
  echo "== the arc and the pulse (1.0)"
  mcs -nologo -sdk:4.5 -main:ArcPulseTest -r:System.Windows.Forms.dll -r:System.Drawing.dll -r:System.Web.Extensions.dll -r:System.Core.dll -r:System.IO.Compression.dll -r:System.IO.Compression.FileSystem.dll \
    -r:lib/Microsoft.Web.WebView2.Core.dll -r:lib/Microsoft.Web.WebView2.WinForms.dll src/*.cs tests/shell/ArcPulseTest.cs -out:"$W/ArcPulseTest.exe" 2>&1 | grep -i ' error ' || true
  (cd "$W" && SIDEARM_UI="$ROOT/ui" xvfb-run -a -s "-screen 0 1920x1080x24" mono ArcPulseTest.exe | tail -1)
  echo "== softer on an HDR monitor (1.0)"
  mcs -nologo -sdk:4.5 -main:HdrTest -r:System.Windows.Forms.dll -r:System.Drawing.dll -r:System.Web.Extensions.dll -r:System.Core.dll -r:System.IO.Compression.dll -r:System.IO.Compression.FileSystem.dll \
    -r:lib/Microsoft.Web.WebView2.Core.dll -r:lib/Microsoft.Web.WebView2.WinForms.dll src/*.cs tests/shell/HdrTest.cs -out:"$W/HdrTest.exe" 2>&1 | grep -i ' error ' || true
  (cd "$W" && xvfb-run -a mono HdrTest.exe | tail -5)
fi
# Raven end to end needs the post office: a local one from server/ (wrangler dev), if it can start
echo "== Raven end to end (local post office)"
PO=""
if [ -d server/node_modules ]; then
  (cd server && npx wrangler dev --local --port 8787 >"$W/wrangler.log" 2>&1 & echo $! > "$W/wrangler.pid")
  for i in $(seq 1 40); do curl -s -m 1 http://127.0.0.1:8787/ >/dev/null 2>&1 && PO=1 && break; sleep 0.5; done
fi
if [ -n "$PO" ]; then node tests/raven.test.mjs http://127.0.0.1:8787 | tail -1; node server/test/smoke.mjs http://127.0.0.1:8787 | tail -1
else echo "skipped: no local post office (cd server && npm install)"; fi
if [ "$1" = "ui" ]; then
  echo "== UI (headless Chromium)"
  (cd ui && python3 -m http.server 8765 --bind 127.0.0.1 >/dev/null 2>&1 & echo $! > "$W/http.pid")
  sleep 1
  (cd tests/ui && [ -d node_modules/leaflet ] || npm install --silent)
  node tests/ui/ui-test.js en | grep '"errors"'
  node tests/ui/ui-test.js uk | grep '"errors"'
  node tests/ui/raven-ui-test.js en | grep '"errors"'
  node tests/ui/raven-ui-test.js uk | grep '"errors"'
  node tests/ui/raven-ui-test.js en light | grep '"errors"'
  node tests/ui/draw-ui-test.js en | grep '"errors"'
  node tests/ui/draw-ui-test.js uk light | grep '"errors"'
  node tests/ui/island-ui-test.js en | grep '"errors"'
  node tests/ui/island-ui-test.js uk light | grep '"errors"'
  node tests/ui/ytm-ui-test.js en | grep '"errors"'
  node tests/ui/ytm-ui-test.js uk | grep '"errors"'
  node tests/ui/mini-ui-test.js en | tail -1
  node tests/ui/mini-ui-test.js uk | tail -1
  node tests/ui/home-ui-test.js en | tail -3
  node tests/ui/home-ui-test.js uk light | tail -3
  node tests/ui/home-ui-test.js uk dark medieval | tail -3
  node tests/ui/home-ui-test.js uk light military | tail -3
  node tests/ui/screens-ui-test.js en | tail -3
  node tests/ui/screens-ui-test.js uk military | tail -3
  node tests/ui/raven-looks-ui-test.js en | tail -3
  node tests/ui/raven-looks-ui-test.js uk medieval | tail -3
  node tests/ui/together-ui-test.js en | tail -3
  node tests/ui/together-ui-test.js uk medieval | tail -3
  node tests/ui/search-looks-ui-test.js en | tail -3
  node tests/ui/search-looks-ui-test.js uk military | tail -3
  node tests/ui/tab-search-ui-test.js en | tail -3
  node tests/ui/tab-search-ui-test.js uk military | tail -3
  node tests/ui/notes-ui-test.js en | tail -3
  node tests/ui/notes-ui-test.js uk medieval | tail -3
  node tests/ui/draw-looks-ui-test.js en | tail -3
  node tests/ui/draw-looks-ui-test.js uk medieval | tail -3
  node tests/ui/draw-tool-ui-test.js en | tail -3
  node tests/ui/draw-tool-ui-test.js uk | tail -3
  node tests/ui/keys-ui-test.js en | tail -3
  node tests/ui/keys-ui-test.js uk military | tail -3
  node tests/ui/cards-ui-test.js en | tail -3
  node tests/ui/cards-ui-test.js uk medieval | tail -3
  node tests/ui/player-ui-test.js en | tail -3
  node tests/ui/player-ui-test.js uk medieval | tail -3
  node tests/ui/gesture-trail-ui-test.js | tail -3
  node tests/ui/map-joy-test.js | grep '"errors"'
  node tests/ui/strike-ui-test.js | tail -3
  node tests/ui/hdr-ui-test.js | tail -3
  kill "$(cat "$W/http.pid")" 2>/dev/null || true
fi
[ -f "$W/wrangler.pid" ] && { kill "$(cat "$W/wrangler.pid")" 2>/dev/null || true; }
rm -rf "$W" 2>/dev/null || true
echo "== done"
