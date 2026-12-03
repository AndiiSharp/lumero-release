#!/bin/bash
# Lumvero Strike: Release archive (unsigned) + export/upload with Apple cloud-managed signing via API key.
# env: BUILD_NR, ASC_KEY_ID, ASC_ISSUER_ID, ASC_KEY_P8, TEAM_ID
set -eo pipefail
ROOT="$GITHUB_WORKSPACE"; OUT="$ROOT/out"; APPDIR="$ROOT/apps/strike-ios"; BID=de.lumvero.strike
mkdir -p "$OUT"
xcodebuild -version | tee "$OUT/build-info.txt"
command -v xcodegen >/dev/null || brew install xcodegen > "$OUT/brew.log" 2>&1
cd "$APPDIR"
xcodegen generate
echo "== archive $BID build $BUILD_NR"
xcodebuild -project Strike.xcodeproj -scheme Strike -configuration Release -destination 'generic/platform=iOS' \
  -archivePath build/App.xcarchive DEVELOPMENT_TEAM="$TEAM_ID" CURRENT_PROJECT_VERSION="$BUILD_NR" CODE_SIGNING_ALLOWED=NO \
  archive > "$OUT/archive.log" 2>&1 || { grep -E "error:" "$OUT/archive.log" | sort -u | head -n 60; tail -n 40 "$OUT/archive.log"; exit 1; }
/usr/libexec/PlistBuddy -c "Print :CFBundleVersion" build/App.xcarchive/Products/Applications/Strike.app/Info.plist | tee -a "$OUT/build-info.txt"
KEYDIR=$(mktemp -d)
python3 - "$KEYDIR/AuthKey_$ASC_KEY_ID.p8" <<'PY'
import os,sys
raw=os.environ["ASC_KEY_P8"]; b="".join(raw.replace("-----BEGIN PRIVATE KEY-----","").replace("-----END PRIVATE KEY-----","").split())
open(sys.argv[1],"w").write("-----BEGIN PRIVATE KEY-----\n"+"\n".join(b[i:i+64] for i in range(0,len(b),64))+"\n-----END PRIVATE KEY-----\n")
PY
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
  -allowProvisioningUpdates -authenticationKeyPath "$KEYDIR/AuthKey_$ASC_KEY_ID.p8" -authenticationKeyID "$ASC_KEY_ID" \
  -authenticationKeyIssuerID "$ASC_ISSUER_ID" 2>&1 | tail -n 30 | tee "$OUT/upload.log"
rm -rf "$KEYDIR"
grep -q "EXPORT SUCCEEDED\|Upload succeeded\|Uploaded" "$OUT/upload.log" || { echo "UPLOAD FAILED"; exit 1; }
echo "UPLOADED $BID build $BUILD_NR" | tee -a "$OUT/build-info.txt"
