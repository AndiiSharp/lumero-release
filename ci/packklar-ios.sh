#!/bin/bash
# Lumvero Packklar: unsigned iOS simulator build + Maestro guided test. Runs from apps/packklar. No signing, no upload.
set -eo pipefail
ROOT="$GITHUB_WORKSPACE"; OUT="$ROOT/out"; FLOWS="$ROOT/ci/flows"
mkdir -p "$OUT/shots" "$OUT/maestro"
BID=$(node -p "require('./app.json').expo.ios.bundleIdentifier")
echo "== packklar $BID (commit $GITHUB_SHA)" | tee "$OUT/build-info.txt"
npx expo prebuild --platform ios --no-install
cd ios
pod install > "$OUT/pod.log" 2>&1 || { tail -n 60 "$OUT/pod.log"; exit 1; }
WS=$(ls -d *.xcworkspace | head -1); SCHEME=${WS%.xcworkspace}
xcodebuild -version | tee -a "$OUT/build-info.txt"

echo "== simulator build (Release, unsigned)"
xcodebuild -workspace "$WS" -scheme "$SCHEME" -configuration Release -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath build/sim CODE_SIGNING_ALLOWED=NO build > "$OUT/sim-build.log" 2>&1 \
  || { tail -n 80 "$OUT/sim-build.log"; exit 1; }
APP=$(ls -d build/sim/Build/Products/Release-iphonesimulator/*.app | head -1)
( cd "$(dirname "$APP")" && zip -qry "$OUT/packklar-ios-simulator.app.zip" "$(basename "$APP")" )
shasum -a 256 "$OUT/packklar-ios-simulator.app.zip" | tee -a "$OUT/build-info.txt"
/usr/libexec/PlistBuddy -c 'Print' "$APP/Info.plist" > "$OUT/Info.plist.txt" || true

DEV=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']
keys=sorted([k for k in d if 'iOS' in k], key=lambda k:[int(x) for x in k.split('iOS-')[1].split('-')])
for k in reversed(keys):
  for x in d[k]:
    if x['name'].startswith('iPhone') and 'Pro' not in x['name'] and 'Plus' not in x['name'] and 'SE' not in x['name']: print(x['udid']); sys.exit()
")
xcrun simctl list devices | grep "$DEV" | tee "$OUT/device.txt"
xcrun simctl boot "$DEV" || true; xcrun simctl bootstatus "$DEV" -b > /dev/null
xcrun simctl ui "$DEV" appearance light || true
xcrun simctl install "$DEV" "$APP"
export PATH="$PATH:$HOME/.maestro/bin"
export MAESTRO_DRIVER_STARTUP_TIMEOUT=240000

run_flow() { # name flowfile
  local rc
  for attempt in 1 2; do
    ( cd "$OUT/shots" && maestro --device "$DEV" test "$FLOWS/$2" --test-output-dir "$OUT/maestro/$1" ) > "$OUT/maestro-$1.log" 2>&1
    rc=$?
    if [ "$rc" != 0 ] && grep -q "driver not ready" "$OUT/maestro-$1.log"; then sleep 10; continue; fi
    break
  done
  tail -n 40 "$OUT/maestro-$1.log"
  echo "$1: maestro exit $rc" | tee -a "$OUT/test-result.txt"
  return $rc
}

set +e
xcrun simctl io "$DEV" recordVideo --codec h264 --force "$OUT/demo-video.mp4" > "$OUT/record.log" 2>&1 &
REC=$!; sleep 3
run_flow main packklar.yaml; R1=$?
sleep 2; kill -INT $REC; wait $REC
# large text + dark mode on the data the main flow left behind
xcrun simctl ui "$DEV" appearance dark
xcrun simctl ui "$DEV" content_size accessibility-extra-large
run_flow a11y packklar-a11y.yaml; R2=$?
xcrun simctl ui "$DEV" content_size large; xcrun simctl ui "$DEV" appearance light
xcrun simctl spawn "$DEV" log show --last 10m --style compact --predicate "process == \"$SCHEME\"" > "$OUT/sim-log.txt" 2>/dev/null
xcrun simctl shutdown "$DEV"
set -e
[ "$R1" = 0 ] && [ "$R2" = 0 ] || { echo "GUIDED TEST FAILED"; exit 1; }
echo "ALL PASSED" | tee -a "$OUT/test-result.txt"
