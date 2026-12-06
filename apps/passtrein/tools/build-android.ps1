# Baut Release-APK und Release-AAB von "Passt rein" lokal (expo prebuild + Gradle). Lädt nichts hoch.
# Signierung: ohne keystore.properties signiert das Expo-Template auch Release mit dem Debug-Schlüssel
# -> nur zum Testen, NICHT für Google Play. Mit Upload-Schlüssel siehe 02_Android/BUILD.md.
$ErrorActionPreference = 'Continue'
$app = Split-Path $PSScriptRoot -Parent
# Node 18+ und JDK 17/21 müssen im PATH bzw. JAVA_HOME stehen; optional NODE_DIR setzen.
$nodeDir = if ($env:NODE_DIR) { $env:NODE_DIR } else { "$env:LOCALAPPDATA\Programs\rea-tools\node" }
if (-not $env:JAVA_HOME) { $env:JAVA_HOME = "$env:LOCALAPPDATA\Programs\Temurin\jdk-21" }
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = "$env:LOCALAPPDATA\Android\Sdk" }
$env:ANDROID_SDK_ROOT = $env:ANDROID_HOME
if (Test-Path $nodeDir) { $env:Path = "$nodeDir;$env:JAVA_HOME\bin;$env:Path" }
$env:CI = '1'; $env:NODE_ENV = 'production'
$log = Join-Path $app 'build-android.log'
Set-Content $log '' -Encoding UTF8
function Log($t) { Add-Content $log ("[{0}] {1}" -f (Get-Date -Format 'HH:mm:ss'), $t) -Encoding UTF8 }
Push-Location $app
try {
  if (Test-Path android) { Remove-Item android -Recurse -Force }
  Log 'prebuild'
  & node node_modules\expo\bin\cli prebuild --platform android --no-install 2>&1 | ForEach-Object { Add-Content $log "$_" -Encoding UTF8 }
  if (-not (Test-Path 'android\gradlew.bat')) { Log 'prebuild FAILED'; exit 1 }
  Log 'gradle assembleRelease bundleRelease'
  & "$app\android\gradlew.bat" -p "$app\android" assembleRelease bundleRelease --no-daemon --console=plain "-Dorg.gradle.jvmargs=-Xmx3g -XX:MaxMetaspaceSize=1536m" "-Pkotlin.compiler.execution.strategy=in-process" 2>&1 | ForEach-Object { Add-Content $log "$_" -Encoding UTF8 }
  $code = $LASTEXITCODE
  $apk = "$app\android\app\build\outputs\apk\release\app-release.apk"
  $aab = "$app\android\app\build\outputs\bundle\release\app-release.aab"
  if ($code -ne 0 -or -not (Test-Path $apk) -or -not (Test-Path $aab)) { Log "gradle FAILED ($code)"; "FAILED $code"; exit 1 }
  Log "OK $apk $aab"; "OK"
} finally { Pop-Location }
