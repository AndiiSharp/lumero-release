# Lumvero Packklar

Kostenlose, deutschsprachige Offline-App für private Verkäufer:

- Inhalt eines Pakets abhaken.
- Etikett selbst abgleichen.
- Abschluss festhalten.
- Einlieferungsbeleg später wiederfinden.

Kein Konto, kein Netz, keine Werbung.

## Stand
- Version 1.0.0, Build 1, Bundle-/Paket-ID `de.lumvero.packklar`.
- Android-Release-APK gebaut und auf dem Emulator getestet (siehe [QA-NACHWEIS.md](QA-NACHWEIS.md)). Signiert mit Debug-Schlüssel, nur zum Testen.
- iOS: Konfiguration vorbereitet, **nicht gebaut** (kein Mac). Siehe [NEXT-RUN.md](NEXT-RUN.md).

## Struktur
| Pfad | Inhalt |
|---|---|
| `research/` | Marktcheck (Gate A), Referenzen |
| `docs/PRODUKTBRIEF.md` | Zielperson, Versprechen, Entscheidungstabelle, Nicht-Ziele |
| `docs/DATENFLUSS.md` | Speicherorte, Backups, Löschen, Abhängigkeiten, Lizenzen |
| `docs/LISTING.md` | Store-Text-Entwurf (DE) |
| `src/model.ts` | reine Logik (Status, Abhaken, Abschluss, Migration) |
| `src/store.ts` | atomare JSON-Speicherung, Fotodateien |
| `src/device.ts` | Kamera, Fotoauswahl, Neukodierung, Teilen |
| `src/screens/` | Übersicht, Paket anlegen, Paket, Foto, Beispiele, Hinweise |
| `tests/` | 15 Unit-Tests |
| `tools/` | Tests, Assets, APK-Build, E2E-Treiber |
| `qa/shots/` | Screenshots der Abnahme |
| `dist/` | APK, SHA-256, Build-Log, [ARTEFAKTE.md](dist/ARTEFAKTE.md) |

## Befehle (Node aus rea-tools)
```powershell
node tools/run-tests.mjs
```
```powershell
node node_modules/typescript/bin/tsc --noEmit
```
```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools\build-apk.ps1
```
iOS (nur auf einem Mac mit Xcode): `npx expo prebuild --platform ios`, dann in Xcode bauen.
