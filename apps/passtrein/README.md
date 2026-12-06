# Lumvero Passt rein 1.0.0 – Quellcode

Expo SDK 51 · React Native 0.74.5 · TypeScript. Komplett offline, kein Backend, keine Telemetrie.

## Start
```
npm ci            # postinstall patcht expo-modules-core (tools/patch-modules.mjs)
npm test          # 32 Logiktests (Einheiten, Passungsregeln, Datenmodell, Maßkarte)
npx tsc --noEmit  # Typprüfung
```
Gebaut und getestet mit Node 24, JDK 21, Android SDK Build-Tools 36.

## Android
`powershell -File tools/build-android.ps1` → `android/app/build/outputs/{apk,bundle}/release/`.
Unter Windows bei Pfadlängenfehlern (CMake) über ein Laufwerk bauen: `subst R: <dieser Ordner>`.
Ohne Upload-Schlüssel signiert das Template mit dem Debug-Schlüssel (nur Test). Siehe `02_Android/BUILD.md` im Übergabepaket.

## iOS
Siehe `03_iOS/IOS_BUILD.md` im Übergabepaket (Mac + Xcode nötig).

## Aufbau
- `src/domain/` – reine Logik: `units.ts` (Eingabe → ganze mm), `fit.ts` (Urteil), `explain.ts` (Texte), `model.ts`, `card.ts`
- `src/screens/` – Bildschirme, `src/store.ts` – atomares JSON-Speichern + Fotos
- `plugins/` – Config-Plugins (compileSdk 36, klassische Zurück-Taste)
- `tools/` – Tests, Build, Asset-/Screenshot-Erzeugung, E2E (adb)
