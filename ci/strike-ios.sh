#!/bin/bash
# Lumvero Strike: XcodeGen project, unsigned simulator builds (Release compile check + Debug with QA scenes), screenshots per scene.
set -eo pipefail
ROOT="$GITHUB_WORKSPACE"; OUT="$ROOT/out"; APPDIR="$ROOT/apps/strike-ios"
BID=de.lumvero.strike
mkdir -p "$OUT/shots" "$OUT/store-shots"
echo "== strike $BID (commit $GITHUB_SHA)" | tee "$OUT/build-info.txt"
xcodebuild -version | tee -a "$OUT/build-info.txt"
command -v xcodegen >/dev/null || brew install xcodegen > "$OUT/brew.log" 2>&1
cd "$APPDIR"
xcodegen generate | tee -a "$OUT/build-info.txt"

build() { # config
  xcodebuild -project Strike.xcodeproj -scheme Strike -configuration "$1" -sdk iphonesimulator \
    -destination 'generic/platform=iOS Simulator' -derivedDataPath build/sim CODE_SIGNING_ALLOWED=NO build > "$OUT/sim-build-$1.log" 2>&1 \
    || { grep -E "error:" "$OUT/sim-build-$1.log" | sort -u | head -n 80; tail -n 30 "$OUT/sim-build-$1.log"; exit 1; }
  grep -E "warning:" "$OUT/sim-build-$1.log" | grep -v "deprecated" | sort -u > "$OUT/warnings-$1.txt" || true
}
echo "== Debug build (QA scenes)"; build Debug
echo "== Release build (compile check)"; build Release
APP=build/sim/Build/Products/Debug-iphonesimulator/Strike.app
plutil -convert xml1 -o "$OUT/Info.plist.xml" "$APP/Info.plist" || true
ls "$APP" > "$OUT/app-bundle-files.txt"

DEV=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']
keys=sorted([k for k in d if 'iOS' in k], key=lambda k:[int(x) for x in k.split('iOS-')[1].split('-')])
for want in ('Pro Max','Plus'):
  for k in reversed(keys):
    for x in d[k]:
      if x['name'].startswith('iPhone') and x['name'].endswith(want): print(x['udid']); sys.exit()
")
xcrun simctl list devices | grep "$DEV" | tee "$OUT/device.txt"
xcrun simctl boot "$DEV" || true; xcrun simctl bootstatus "$DEV" -b > /dev/null
xcrun simctl status_bar "$DEV" override --time 9:41 --batteryState charged --batteryLevel 100 || true
xcrun simctl install "$DEV" "$APP"

echo "== Unit tests (StrikeTests)"
if xcodebuild -project Strike.xcodeproj -scheme Strike -configuration Debug -destination "id=$DEV" -derivedDataPath build/test \
     test > "$OUT/unit-tests.log" 2>&1; then echo "unit-tests: PASS" | tee -a "$OUT/test-result.txt"
else echo "unit-tests: FAIL" | tee -a "$OUT/test-result.txt"; grep -E "error:|failed|Test Case .* (passed|failed)" "$OUT/unit-tests.log" | head -n 60 || true; tail -n 30 "$OUT/unit-tests.log"; fi
grep -E "Test Case .* (passed|failed)|Executed [0-9]+ test" "$OUT/unit-tests.log" > "$OUT/unit-tests.txt" || true

set +e
echo "== Frame diagnostics (QA scene perf, 240 s)"
xcrun simctl launch --console-pty --terminate-running-process "$DEV" "$BID" -qa perf > "$OUT/console-perf.txt" 2>&1 &
PFPID=$!
for t in 30 60 120 240; do
  sleep $(( t - ${PREV:-0} )); PREV=$t
  xcrun simctl io "$DEV" screenshot "$OUT/shots/perf-${t}s.png" > /dev/null 2>&1
done
unset PREV
kill $PFPID 2>/dev/null; wait $PFPID 2>/dev/null
xcrun simctl terminate "$DEV" "$BID" > /dev/null 2>&1
grep -h "STRIKE" "$OUT/console-perf.txt" > "$OUT/perf.txt"
cat "$OUT/perf.txt" | head -n 80

shot() { # scene wait
  xcrun simctl terminate "$DEV" "$BID" > /dev/null 2>&1
  if [ "$1" = "none" ]; then xcrun simctl launch --console-pty --terminate-running-process "$DEV" "$BID" > "$OUT/console-$1.txt" 2>&1 &
  else xcrun simctl launch --console-pty --terminate-running-process "$DEV" "$BID" -qa "$1" > "$OUT/console-$1.txt" 2>&1 & fi
  CPID=$!
  # 1.2: the CI simulator has no GPU (software GL, ~40 s per full-res frame). Wait for the first presented frame
  # (QA builds render at 0.2 scale in the simulator), then give the scene a few frames; cap at 120 s.
  for i in $(seq 1 120); do grep -q "STRIKE first frame" "$OUT/console-$1.txt" 2>/dev/null && break; sleep 1; done
  sleep "$2"
  if xcrun simctl spawn "$DEV" launchctl list | grep -q "$BID"; then
    xcrun simctl io "$DEV" screenshot "$OUT/shots/$1.png" > /dev/null 2>&1
    echo "$1: ok" | tee -a "$OUT/test-result.txt"
  else
    echo "$1: CRASH" | tee -a "$OUT/test-result.txt"; tail -n 20 "$OUT/console-$1.txt"
  fi
  kill $CPID 2>/dev/null; wait $CPID 2>/dev/null
}
# warm-up (first GL launch compiles shaders and synthesises audio)
xcrun simctl launch "$DEV" "$BID" > /dev/null; sleep 20
xcrun simctl io "$DEV" recordVideo --codec h264 --force "$OUT/demo-video.mp4" > "$OUT/record.log" 2>&1 &
REC=$!; sleep 2
shot none 12
for s in menu loadout settings spawn ads fight hit lane dock score end lineup rounds roundsdead drill drillend dmr dmrads shotgun; do shot $s 12; done
shot pause 16
shot end 18
sleep 1; kill -INT $REC; wait $REC
xcrun simctl spawn "$DEV" log show --last 20m --style compact --predicate 'process == "Strike"' > "$OUT/sim-log.txt" 2>/dev/null
grep -h "STRIKE " "$OUT/sim-log.txt" > "$OUT/timing.txt"
xcrun simctl spawn "$DEV" log show --last 20m --style compact --predicate 'eventMessage CONTAINS[c] "lumvero.strike" AND process != "Strike"' 2>/dev/null | grep -iE "exit|termin|kill|crash|jetsam|watchdog|signal|reason" | tail -n 200 > "$OUT/system-kills.txt"
ls -la ~/Library/Logs/DiagnosticReports/ > "$OUT/diag-dir.txt" 2>&1
ls ~/Library/Logs/DiagnosticReports/ 2>/dev/null | grep -i strike > "$OUT/crash-reports.txt"
cp ~/Library/Logs/DiagnosticReports/Strike* "$OUT/" 2>/dev/null
xcrun simctl shutdown "$DEV"
# store format: landscape 2796x1290 (APP_IPHONE_67)
python3 - "$OUT/shots" "$OUT/store-shots" <<'PY'
import subprocess, sys, os
src, dst = sys.argv[1], sys.argv[2]
for n, name in enumerate(["fight", "ads", "spawn", "hit", "menu", "loadout", "score", "end"], 1):
    p = os.path.join(src, name + ".png")
    if not os.path.exists(p): continue
    o = os.path.join(dst, f"{n}-{name}.png")
    w = int(subprocess.check_output(["sips", "-g", "pixelWidth", p]).split()[-1])
    h = int(subprocess.check_output(["sips", "-g", "pixelHeight", p]).split()[-1])
    args = ["sips", "-s", "format", "png"]
    if h > w: args += ["-r", "270"]
    subprocess.run(args + [p, "--out", o], check=True, capture_output=True)
    subprocess.run(["sips", "-z", "1290", "2796", o], check=True, capture_output=True)
PY
ls -la "$OUT/shots" "$OUT/store-shots"
set -e
if grep -q "CRASH" "$OUT/test-result.txt"; then echo "SCENE TEST FAILED"; exit 1; fi
if grep -q "unit-tests: FAIL" "$OUT/test-result.txt"; then echo "UNIT TESTS FAILED"; exit 1; fi
echo "ALL PASSED" | tee -a "$OUT/test-result.txt"
