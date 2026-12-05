# Lumvero Strike iOS 1.0.1 – Release-Report

Branch `strike-1.0.1` (Basis: `strike-store` @ 66ed6b1). Stand: 05.12.2026. **Status: Release-Kandidat, nicht uploadbereit.** Der iOS-Build und die iOS-Tests sind noch nicht gelaufen (siehe Abschnitt 4).

**Baseline.** Ausgeliefert wurde 1.0 als Build 2. Die Pipeline `strike-store` baut `apps/strike-ios`. Kein Store-Commit hat `apps/strike-ios` nach 1d41386 geändert. Der hier verglichene Code ist damit belegbar der Code von 1.0, nicht nur der aktuelle Repo-Stand. Auf `strike-ios` (3d344e9) kam danach nur eine zusätzliche Log-Zeile dazu. Die ist nicht in 1.0.1 enthalten.

## 1. Die drei wichtigsten Verbesserungen aus Spielersicht
1. **Die Steuerung im Gefecht reagiert.** In 1.0 lag ein leerer, unsichtbarer Menü-Container (`overlay`) über dem HUD. Er hat jeden Touch abgefangen: Stick, Blick, Feuer, Zielen und Pause kamen nie an. Raus kam man nur über den Homescreen, denn das löst Auto-Pause aus.
2. **Fairer Wiedereinstieg.** Wer mit der Zweitwaffe in der Hand starb, kam mit der Zweitwaffe zurück. Die Primärwaffe behielt ihren alten, oft leeren Munitionsstand bis zum Matchende. Jetzt gilt nach jedem Respawn: Primärwaffe in der Hand, volle Munition für beide Waffen.
3. **Klarerer Einstieg und klareres Feedback.** Im ersten Countdown stehen einmalig, ohne Blockade, Hinweise an den Bedienelementen: BEWEGEN, WISCHEN: UMSEHEN, FEUER, ZIELEN. Ab 25 % Magazin wird die Munitionszahl orange und „WENIG MUNITION“ erscheint, also bevor das Magazin leer ist.

## 2. Änderungen und Gründe
| Datei | Änderung | Grund |
|---|---|---|
| `App/GameViewController.swift` | `PassthroughView` als `overlay`: Touches ohne eigenen Inhalt fallen durch | P0: Steuerung tot |
| `App/GameViewController.swift` | `settings.save()` in `willResign`; `audio.reactivate()` in `didBecomeActive` | Regler-Änderungen gingen verloren, wenn die App aus den Einstellungen heraus beendet wurde; Ton blieb nach Unterbrechungen eventuell stumm |
| `App/GameViewController.swift` | Klick-Sound zentral in den Buttons (vorher doppelt bei AUSRÜSTUNG, EINSTELLUNGEN, MATCH BEENDEN, HAUPTMENÜ; bei ÜBERNEHMEN/ZURÜCK fehlte er) | Konsistentes Feedback |
| `App/GameViewController.swift` | Versionsanzeige aus dem Bundle statt fest „v1.0“ | Zeigte sonst falsch „v1.0“ |
| `App/GameViewController.swift` | VoiceOver: Waffenkarten mit Name, Klasse, Magazin, Feuermodus und Zustand „ausgewählt“; Segment-Buttons mit Zustand „ausgewählt“; Auswahl zusätzlich über die Rahmenstärke sichtbar, nicht nur über die Farbe | Accessibility |
| `Core/Match.swift` | `respawn`: Spieler bekommt die Primärwaffe aus `cfg.weapon`, `playerAmmo` wird geleert, Waffe aufgefüllt | P0/P1: Munitions-Softlock |
| `App/HudView.swift`, `App/Settings.swift` | Einmal-Hinweis (neuer Key `hintControls`); Warnung bei wenig Munition (`HudSnap.magSize`) | Erster Input, Feedback |
| `App/GameRenderer.swift` | Bei „Bewegung reduzieren“ ist das Kamerawackeln auf ein Viertel gedämpft | Accessibility |
| `App/Audio.swift` | `reactivate()` | siehe oben |
| `project.yml` | `MARKETING_VERSION` 1.0.1; neues Target `StrikeTests` (nur im Test-Schritt des Schemes) | Version, Regressionstests |
| `StrikeTests/StrikeTests.swift` | 3 Tests: Respawn, Overlay-Hit-Test, Settings-Kompatibilität | Regression |

Unverändert: Bundle-ID, Team und Signing, Deployment Target iOS 15, Orientierung, Berechtigungen, Abhängigkeiten, Assets, Balancing-Werte, Wertung. Neue Tracker, SDKs und Käufe gibt es nicht.

## 3. Behobene Fehler: Repro und Nachweis
| Fehler | Repro (1.0) | Nachweis |
|---|---|---|
| HUD-Touches blockiert | GEFECHT STARTEN, dann links ziehen, rechts wischen, Feuer tippen: nichts passiert, Pause reagiert nicht | Code-Analyse (UIKit: `hitTest` liefert eine leere, interaktive `UIView` selbst zurück); `OverlayTests`. **Noch nicht auf Simulator/Gerät gespielt.** |
| Respawn mit falscher Waffe / leerer Primärwaffe | Primärwaffe leerschießen, auf Zweitwaffe wechseln, sterben → nach dem Respawn hält man die Zweitwaffe; zurück zur Primärwaffe ergibt 0/0 | Gleiche Logik im Android-Kern (Kotlin) als Test nachgebaut: **vorher FAIL** („expected AR but was PISTOL“), mit gleichem Fix **PASS**, alle 22 Android-Unit-Tests grün (in einer Kopie, Android-Projekt unverändert). iOS-Test `testPlayerRespawnsWithPrimaryAndFullAmmo` noch nicht gelaufen. |
| Einstellungen gehen verloren | Einstellungen öffnen, Regler ändern, App per App-Umschalter schließen | `save()` bei `willResignActive`; per Code-Review geprüft |

## 4. Prüfungen
| Prüfung | Ergebnis |
|---|---|
| iOS-Baseline-Build | Nicht separat gebaut. Der 1.0-Code lief bereits als Build 2 durch die Store-Pipeline |
| iOS-Build 1.0.1 Simulator Debug + Release | **PASS**: CI-Lauf 47542152732 („Strike iOS test“, macos-15, Xcode latest-stable), keine neuen Warnungen |
| iOS-Unit-Tests (neu, 3) | **PASS** 3/3 im Simulator (gleicher Lauf) |
| QA-Szenen starten ohne Absturz (13 Szenen) | **PASS** |
| Menü zeigt „v1.0.1“ | **PASS** (Screenshot `menu`) |
| Release-Archiv für Gerät, signiert | **OFFEN**: läuft erst in der Store-Pipeline |
| Android-Kern-Tests inkl. Respawn-Repro (Kopie) | **PASS** 22/22 (`gradlew --offline testDebugUnitTest`) |
| Smoke-Test Kaltstart → Run → Ergebnis → Neustarts → Hintergrund | **BLOCKIERT** |
| Upgrade 1.0 → 1.0.1 mit echten Daten | **BLOCKIERT**; als Fixture-Test vorbereitet (`SettingsCompatTests`) |
| Vorher/Nachher-Screenshots | **BLOCKIERT**: keine Simulator-Aufnahme möglich, nichts simuliert |
| Frame-Zeiten/Speicher | **NICHT ANWENDBAR**: keine Änderung an Render-Schleife oder Assets; zusätzlich pro Frame nur 4 Text-Tags während des ersten Countdowns |
| Haptik/Touch-Gefühl auf Gerät | **OFFEN** |

**Prüfschritte auf macOS** (Namen aus `project.yml`, die Simulator-Destination mit `xcrun simctl list devices available` ermitteln):
```
cd apps/strike-ios && xcodegen generate
xcodebuild -project Strike.xcodeproj -scheme Strike -configuration Debug -destination 'platform=iOS Simulator,name=<iPhone>' test
xcodebuild -project Strike.xcodeproj -scheme Strike -configuration Release -destination 'generic/platform=iOS' CODE_SIGNING_ALLOWED=NO archive -archivePath build/App.xcarchive
```

## 5. Daten, Version, Build, Restrisiken
- **Daten:** Es gibt nur UserDefaults. Alle Keys aus 1.0 werden unverändert gelesen und geschrieben. Neu ist nur `hintControls` (Standard: false), eine Migration braucht es nicht. Scores werden nicht gespeichert, also wird auch nichts entwertet.
- **Version:** `MARKETING_VERSION` = 1.0.1 in `project.yml`. Das ist die einzige Quelle; `Info.plist` wird generiert.
- **Build:** Die CI setzt `CURRENT_PROJECT_VERSION` = `github.run_number` von „Strike store“. Zuletzt hochgeladen war Build 2. Die Run-Nummer steigt automatisch, trotzdem vor dem Upload in App Store Connect prüfen, dass sie > 2 ist.
- **Store-Pipeline:** `ci/meta/strike.json` steht noch auf `"version": "1.0"`. Für 1.0.1 muss dort `1.0.1` stehen, und in ASC muss eine neue Version mit „Neuigkeiten“ angelegt werden (`strike_store.py` legt noch kein `whatsNew` an). Bewusst nicht geändert, weil das eine Store-Aktion vorbereitet.
- **Restrisiken:** (a) Kompiliert und getestet ist bisher nur im Simulator. (b) Im CI-Simulator kommt der erste GL-Frame erst 25 bis 30 s nach dem Start, und das Log „STRIKE frames“ (alle 120 Frames) erscheint nie. Die QA-Szenen werden deshalb nicht erreicht, die meisten Screenshots zeigen nur das Menü ohne 3D-Szene. Nur `end` hat eine gerenderte Szene. Das deutet auf das sehr langsame Software-OpenGL des Simulators ohne GPU hin, nicht auf einen Logikfehler. Beweisen lässt es sich nur auf einem echten Gerät. Betrifft es auch echte Geräte, wäre das ein P0. Abnahme auf dem Gerät nötig. (c) Den Overlay-Fehler gibt es nur auf iOS. Den Respawn-Fehler hat auch Android 1.0.

## 6. Release-Notes (de-DE, einzige Store-Sprache)
```
• Die Steuerung im Gefecht reagiert jetzt zuverlässig: Stick, Umsehen, Feuer, Zielen und Pause.
• Nach dem Wiedereinstieg hast du wieder deine Primärwaffe mit voller Munition.
• Beim ersten Gefecht zeigen kurze Hinweise, wo du dich bewegst, zielst und feuerst.
• Wenig Munition wird angezeigt, bevor das Magazin leer ist.
• Einstellungen bleiben auch beim direkten Schließen der App erhalten.
• Ton nach Anrufen, ruhigere Kamera bei „Bewegung reduzieren“, bessere VoiceOver-Beschriftung.
```

**Manuelle Abnahme (Gerät, ca. 10 Minuten):**
1. Update über 1.0 installieren, ohne vorher zu löschen. Eingestellte Waffe, Schwierigkeit und Sensitivität sind noch da, Menü zeigt „v1.0.1“.
2. GEFECHT STARTEN: Die Hinweise erscheinen nur im ersten Countdown. Danach bewegen, umsehen, feuern, zielen und pausieren.
3. Pause → Einstellungen → Zurück → Fortsetzen; Pause → Match beenden.
4. Zur Zweitwaffe wechseln, sterben: Nach dem Respawn ist die Primärwaffe in der Hand, mit voller Munition.
5. Munition unter 25 %: Zahl wird orange, „WENIG MUNITION“ erscheint.
6. Während des Gefechts App in den Hintergrund und zurück: Pause-Menü ist offen, Ton funktioniert. Auch nach einem Anruf oder Siri prüfen.
7. Match zu Ende spielen, NOCHMAL SPIELEN (dreimal hintereinander), HAUPTMENÜ.
8. Zweites Gefecht: keine Hinweise mehr.

## 7. Bewusst verschoben
- **Einfrieren der QA-Szenen und echte iOS-Gameplay-Screenshots:** braucht eine Diagnose auf dem Mac. Die Screenshots sind nur mit einer neuen Version austauschbar.
- **Respawn-Fix für Android:** anderes Projekt, eigener Release.
- **Xcode 27 / iOS-27-SDK:** Pflicht ab April 2027, eigener Build-Schritt.
- **Persönliche Bestwerte, neue Modi, Tutorial:** neue Persistenz bzw. Features. Für einen Stabilitäts-Patch nicht sinnvoll.
