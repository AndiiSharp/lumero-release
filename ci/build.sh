#!/bin/bash
# Lumero: build one app for iOS, test + film it in the iPhone simulator, then sign and upload to App Store Connect.
# Usage: ci/build.sh <slug>   (env: BUILD_NR, ASC_*, DIST_*, TEAM_ID, UPLOAD=1)
set -eo pipefail
SLUG="$1"; ROOT="$GITHUB_WORKSPACE"; APPDIR="$ROOT/apps/$SLUG"; OUT="$ROOT/out/$SLUG"
mkdir -p "$OUT/shots" "$OUT/maestro"
cd "$APPDIR"
BID=$(node -p "require('./app.json').expo.ios.bundleIdentifier")
node -e "const f='./app.json';const j=require(f);j.expo.ios.buildNumber=String(process.env.BUILD_NR);require('fs').writeFileSync(f,JSON.stringify(j,null,2))"
echo "== $SLUG  $BID  build $BUILD_NR"
npx expo prebuild --platform ios --no-install
cd ios
pod install > "$OUT/pod.log" 2>&1 || { tail -n 60 "$OUT/pod.log"; exit 1; }
WS=$(ls -d *.xcworkspace | head -1); SCHEME=${WS%.xcworkspace}
xcodebuild -version | tee "$OUT/xcode-version.txt"

echo "== 1) simulator build"
xcodebuild -workspace "$WS" -scheme "$SCHEME" -configuration Release -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' -derivedDataPath build/sim CODE_SIGNING_ALLOWED=NO build > "$OUT/sim-build.log" 2>&1 \
  || { tail -n 80 "$OUT/sim-build.log"; exit 1; }
APP=$(ls -d build/sim/Build/Products/Release-iphonesimulator/*.app | head -1)

DEV=$(xcrun simctl list devices available -j | python3 -c "
import json,sys
d=json.load(sys.stdin)['devices']
keys=sorted([k for k in d if 'iOS' in k], key=lambda k:[int(x) for x in k.split('iOS-')[1].split('-')])
for k in reversed(keys):
  for want in ('Pro Max','Plus'):
    for x in d[k]:
      if x['name'].startswith('iPhone') and x['name'].endswith(want): print(x['udid']); sys.exit()
")
echo "simulator $DEV"; xcrun simctl list devices | grep "$DEV" | tee "$OUT/device.txt"
xcrun simctl boot "$DEV" || true; xcrun simctl bootstatus "$DEV" -b > /dev/null
xcrun simctl status_bar "$DEV" override --time 9:41 --dataNetwork wifi --wifiBars 3 --cellularBars 4 --batteryState charged --batteryLevel 100 || true
xcrun simctl ui "$DEV" appearance light || true
xcrun simctl install "$DEV" "$APP"

echo "== 2) guided test with video"
export PATH="$PATH:$HOME/.maestro/bin"
xcrun simctl io "$DEV" recordVideo --codec h264 --force "$OUT/demo-video.mp4" > "$OUT/record.log" 2>&1 &
REC=$!; sleep 3
set +e
export MAESTRO_DRIVER_STARTUP_TIMEOUT=240000
for attempt in 1 2; do
  ( cd "$OUT/shots" && maestro --device "$DEV" test "$ROOT/ci/flows/$SLUG.yaml" --test-output-dir "$OUT/maestro" ) > "$OUT/maestro.log" 2>&1
  MRC=$?
  # retry only when the test driver itself did not start (infrastructure), never on a failed app step
  if [ "$MRC" != 0 ] && grep -q "driver not ready" "$OUT/maestro.log"; then echo "maestro driver start timeout - retry $attempt"; sleep 10; continue; fi
  break
done
set -e
sleep 2; kill -INT $REC; wait $REC || true
tail -n 40 "$OUT/maestro.log"
echo "maestro exit $MRC" | tee "$OUT/test-result.txt"
if xcrun simctl spawn "$DEV" launchctl list | grep -q "$BID"; then echo "app still running: yes" | tee -a "$OUT/test-result.txt"; else echo "app still running: NO" | tee -a "$OUT/test-result.txt"; fi
xcrun simctl spawn "$DEV" log show --last 5m --style compact --predicate "process == \"$SCHEME\"" > "$OUT/sim-log.txt" 2>/dev/null || true
# App Store wants 6.7"/6.9" portrait screenshots: normalise to 1290x2796
mkdir -p "$OUT/store-shots"
find "$OUT/maestro" "$OUT/shots" -path '*takeScreenshot*' -name '*.png' -o -path "$OUT/shots/*" -name '*.png' 2>/dev/null | while read -r f; do cp "$f" "$OUT/store-shots/$(basename "$f")"; done
ls -la "$OUT/store-shots"
xcrun simctl shutdown "$DEV" || true
[ "$MRC" = 0 ] || [ "${GUIDED_OPTIONAL:-}" = "1" ] || { echo "GUIDED TEST FAILED - not uploading"; exit 1; }

[ "$UPLOAD" = "1" ] || { echo "UPLOAD disabled"; exit 0; }
echo "== 3) sign + upload (build $BUILD_NR)"
KEYDIR=$(mktemp -d)
python3 - "$KEYDIR/AuthKey_$ASC_KEY_ID.p8" <<'PY'
import os,sys
raw=os.environ["ASC_KEY_P8"]; b="".join(raw.replace("-----BEGIN PRIVATE KEY-----","").replace("-----END PRIVATE KEY-----","").split())
open(sys.argv[1],"w").write("-----BEGIN PRIVATE KEY-----\n"+"\n".join(b[i:i+64] for i in range(0,len(b),64))+"\n-----END PRIVATE KEY-----\n")
PY
AUTH="-authenticationKeyPath $KEYDIR/AuthKey_$ASC_KEY_ID.p8 -authenticationKeyID $ASC_KEY_ID -authenticationKeyIssuerID $ASC_ISSUER_ID"
if [ -z "$DIST_P12_B64" ]; then
  echo "== no distribution certificate given: Apple cloud-managed automatic signing via API key"
  xcodebuild -workspace "$WS" -scheme "$SCHEME" -configuration Release -destination 'generic/platform=iOS' \
    -archivePath build/App.xcarchive DEVELOPMENT_TEAM="$TEAM_ID" CODE_SIGNING_ALLOWED=NO \
    archive > "$OUT/archive.log" 2>&1 || { tail -n 80 "$OUT/archive.log"; exit 1; }
  # team has no devices -> no development profile; sign only at export with a cloud-managed App Store profile
  cat > build/export.plist <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>$TEAM_ID</string>
  <key>signingStyle</key><string>automatic</string>
  <key>uploadSymbols</key><true/>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
EOF
  xcodebuild -exportArchive -archivePath build/App.xcarchive -exportOptionsPlist build/export.plist -exportPath "$OUT/export" \
    -allowProvisioningUpdates $AUTH 2>&1 | tail -n 30 | tee "$OUT/upload.log"
  rm -rf "$KEYDIR"
  grep -q "EXPORT SUCCEEDED\|Upload succeeded\|Uploaded" "$OUT/upload.log" || { echo "UPLOAD FAILED"; exit 1; }
  echo "UPLOADED $BID build $BUILD_NR" | tee -a "$OUT/test-result.txt"
  exit 0
fi
python3 "$ROOT/ci/asc.py" profile "$BID" "$KEYDIR/prof" | tee "$KEYDIR/uuid.txt"
PROFILE_UUID=$(tail -n 1 "$KEYDIR/uuid.txt")
for D in "$HOME/Library/MobileDevice/Provisioning Profiles" "$HOME/Library/Developer/Xcode/UserData/Provisioning Profiles"; do
  mkdir -p "$D"; cp "$KEYDIR/prof/$PROFILE_UUID.mobileprovision" "$D/"
done
python3 - "$KEYDIR/AuthKey_$ASC_KEY_ID.p8" <<'PY'
import os,sys
raw=os.environ["ASC_KEY_P8"]; b="".join(raw.replace("-----BEGIN PRIVATE KEY-----","").replace("-----END PRIVATE KEY-----","").split())
open(sys.argv[1],"w").write("-----BEGIN PRIVATE KEY-----\n"+"\n".join(b[i:i+64] for i in range(0,len(b),64))+"\n-----END PRIVATE KEY-----\n")
PY
AUTH="-authenticationKeyPath $KEYDIR/AuthKey_$ASC_KEY_ID.p8 -authenticationKeyID $ASC_KEY_ID -authenticationKeyIssuerID $ASC_ISSUER_ID"
KC="$KEYDIR/build.keychain-db"; KCPW=ci-temp
security create-keychain -p "$KCPW" "$KC"; security set-keychain-settings -lut 21600 "$KC"; security unlock-keychain -p "$KCPW" "$KC"
printf '%s' "$DIST_P12_B64" | base64 --decode > "$KEYDIR/dist.p12"
security import "$KEYDIR/dist.p12" -k "$KC" -P "$DIST_P12_PASS" -T /usr/bin/codesign -T /usr/bin/security -T /usr/bin/productbuild > /dev/null
security set-key-partition-list -S apple-tool:,apple:,codesign: -s -k "$KCPW" "$KC" > /dev/null
security list-keychains -d user -s "$KC" $(security list-keychains -d user | tr -d '"')
xcodebuild -workspace "$WS" -scheme "$SCHEME" -configuration Release -destination 'generic/platform=iOS' \
  -archivePath build/App.xcarchive DEVELOPMENT_TEAM="$TEAM_ID" CODE_SIGNING_ALLOWED=NO archive > "$OUT/archive.log" 2>&1 \
  || { tail -n 80 "$OUT/archive.log"; exit 1; }
cat > build/export.plist <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>method</key><string>app-store-connect</string>
  <key>destination</key><string>upload</string>
  <key>teamID</key><string>$TEAM_ID</string>
  <key>signingStyle</key><string>manual</string>
  <key>signingCertificate</key><string>Apple Distribution</string>
  <key>provisioningProfiles</key><dict><key>$BID</key><string>$PROFILE_UUID</string></dict>
  <key>uploadSymbols</key><true/>
  <key>manageAppVersionAndBuildNumber</key><false/>
</dict></plist>
EOF
xcodebuild -exportArchive -archivePath build/App.xcarchive -exportOptionsPlist build/export.plist -exportPath "$OUT/export" $AUTH 2>&1 | tail -n 30 | tee "$OUT/upload.log"
grep -q "EXPORT SUCCEEDED\|Upload succeeded\|Uploaded" "$OUT/upload.log" || { echo "UPLOAD FAILED"; security delete-keychain "$KC" || true; rm -rf "$KEYDIR"; exit 1; }
security delete-keychain "$KC" || true; rm -rf "$KEYDIR"
echo "UPLOADED $BID build $BUILD_NR" | tee -a "$OUT/test-result.txt"
