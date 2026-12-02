#!/bin/bash
# Lumvero Packklar: unsigned iOS simulator Release build + Maestro acceptance a)-e). Runs from apps/packklar. No signing, no upload.
set -eo pipefail
ROOT="$GITHUB_WORKSPACE"; OUT="$ROOT/out"; FLOWS="$ROOT/ci/flows"
mkdir -p "$OUT/shots" "$OUT/maestro" "$OUT/store-shots"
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
plutil -convert xml1 -o "$OUT/Info.plist.xml" "$APP/Info.plist" || true
find "$APP" -name 'PrivacyInfo.xcprivacy' -maxdepth 1 -exec plutil -convert xml1 -o "$OUT/PrivacyInfo.app.xml" {} \; || true
ls "$APP" > "$OUT/app-bundle-files.txt"

DEV=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']
keys=sorted([k for k in d if 'iOS' in k], key=lambda k:[int(x) for x in k.split('iOS-')[1].split('-')])
for k in reversed(keys):
  for x in d[k]:
    if x['name'].startswith('iPhone') and x['name'].endswith('Pro Max'): print(x['udid']); sys.exit()
")
xcrun simctl list devices | grep "$DEV" | tee "$OUT/device.txt"
xcrun simctl boot "$DEV" || true; xcrun simctl bootstatus "$DEV" -b > /dev/null
xcrun simctl status_bar "$DEV" override --time 9:41 --dataNetwork wifi --wifiBars 3 --cellularBars 4 --batteryState charged --batteryLevel 100 || true
xcrun simctl ui "$DEV" appearance light || true
xcrun simctl install "$DEV" "$APP"
# warm-up: launch once outside Maestro so the first flow does not pay the cold start
xcrun simctl launch "$DEV" "$BID" || true; sleep 15; xcrun simctl terminate "$DEV" "$BID" || true
export PATH="$PATH:$HOME/.maestro/bin"
export MAESTRO_DRIVER_STARTUP_TIMEOUT=300000

run_flow() { # name flowfile
  local rc=1
  for attempt in 1 2 3; do
    ( cd "$OUT/shots" && maestro --device "$DEV" test "$FLOWS/$2" --test-output-dir "$OUT/maestro/$1" ) > "$OUT/maestro-$1.log" 2>&1
    rc=$?
    if [ "$rc" != 0 ] && grep -q "driver not ready" "$OUT/maestro-$1.log"; then echo "$1: driver start timeout, retry $attempt"; sleep 15; continue; fi
    break
  done
  tail -n 25 "$OUT/maestro-$1.log"
  echo "$1: maestro exit $rc" | tee -a "$OUT/test-result.txt"
  return 0
}

set +e
xcrun simctl io "$DEV" recordVideo --codec h264 --force "$OUT/demo-video.mp4" > "$OUT/record.log" 2>&1 &
REC=$!; sleep 3
run_flow main packklar.yaml
sleep 2; kill -INT $REC; wait $REC
# c) camera denied; demo receipt (no real data) in the photo library
xcrun simctl privacy "$DEV" revoke camera "$BID"
xcrun simctl addmedia "$DEV" "$ROOT/ci/assets/demo-beleg-1.jpg"
run_flow media1 packklar-media1.yaml
# d) second demo receipt for the replace step
xcrun simctl addmedia "$DEV" "$ROOT/ci/assets/demo-beleg-2.jpg"
run_flow media2 packklar-media2.yaml
# e) large text + dark mode
xcrun simctl ui "$DEV" appearance dark
xcrun simctl ui "$DEV" content_size accessibility-extra-large
run_flow a11y packklar-a11y.yaml
xcrun simctl ui "$DEV" content_size large; xcrun simctl ui "$DEV" appearance light
xcrun simctl spawn "$DEV" log show --last 30m --style compact --predicate "process == \"$SCHEME\"" > "$OUT/sim-log.txt" 2>/dev/null
xcrun simctl shutdown "$DEV"
cp "$OUT"/shots/store-*.png "$OUT/store-shots/" 2>/dev/null
ls -la "$OUT/shots" "$OUT/store-shots"
set -e
if grep -q "exit [^0]" "$OUT/test-result.txt"; then echo "GUIDED TEST FAILED"; exit 1; fi
echo "ALL PASSED" | tee -a "$OUT/test-result.txt"
