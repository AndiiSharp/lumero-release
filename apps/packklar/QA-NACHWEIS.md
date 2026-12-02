# QA-Nachweis – Lumvero Packklar 1.0.0 (1)

## Builds

| Build-ID | Datei | SHA-256 | Stand |
|---|---|---|---|
| **B2 (final)** | `dist/lumvero-packklar-1.0.0-1.apk` | `B92E8E504547E94DCF90F32CAEA618ED6FD04FF40F2584BF9DFF2E07BF06EC10` | mit Umbenennen-Fix, Löschtext-Fix, entschärftem Kameratext |
| B1 (überholt, gelöscht) | gleicher Name | `1069F48AEEF2943F6B020040D23285003038DEF7A4D8319BF1F0B03F5F1AB871` | vor den Fixes; Fälle mit „B1“ liefen darauf |
| U | Quellstand = B2 | – | Unit-Tests `node tools/run-tests.mjs`: 15/15 bestanden, `tsc --noEmit` ohne Fehler |

**Plattform:**
- Android-Emulator `emulator-5586`, AVD Lumvero_Test_Pixel, Android 16, 1080×2400.
- Release-Build ohne Dev-Server, Flugmodus an.
- Signiert mit Debug-Schlüssel (Testbuild).
- **iOS: kein Build, kein Test.** Alle iOS-Spalten sind NICHT AUSGEFÜHRT.

Die Gerätefälle hat ein adb/uiautomator-Treiber (`tools/e2e.ps1`) gesteuert. Screenshots liegen in `qa/shots/`.

## Fälle

| Nr | Build | Schritte | Soll | Ist | Status Android | iOS |
|---|---|---|---|---|---|---|
| 01 Erststart offline | B1, B2 | Deinstallieren, installieren, Flugmodus, starten, Paket mit 2 Artikeln anlegen | Leerer Start ohne Konto und Netz, Paket in < 30 s angelegt | Startseite „Noch keine Pakete“. Paket „Mario Kart 7 mit OVP / Pokemon Yahtzee Junior“ automatisiert in 18,2 s angelegt (B2), auf B1 in 8,7 s. Shots 01, A1 | BESTANDEN | NICHT AUSGEFÜHRT |
| 02 Zwei Pakete parallel | B1 | 2 Pakete anlegen, eins abschließen, Beleg, Neustart | Inhalte und Status bleiben getrennt | getrennt, auch nach Neustart (Shots 03, 10) | BESTANDEN | NICHT AUSGEFÜHRT |
| 03 Abhaken + Etikett + Abschluss | B1, B2 | alle Artikel und Etikett abhaken, „Packen abschließen“ | Status „Gepackt“ mit Zeitstempel | „✓ Gepackt – Fertig gepackt am 02.12.2026, 20:59 Uhr“ (A3) | BESTANDEN | NICHT AUSGEFÜHRT |
| 04 Doppeltipp Abschluss | B1, B2, U | „Packen abschließen“ zweimal schnell | genau ein Abschluss, kein Doppelzustand | Button verschwindet nach erstem Tipp, ein Zeitstempel; Unit-Test idempotent | BESTANDEN | NICHT AUSGEFÜHRT |
| 05 Abschluss gesperrt | B1, B2 | Abschluss mit offenen Punkten versuchen | Button gesperrt, Liste fehlender Punkte | „Noch nötig: 2 Artikel … / Etikett noch nicht abgeglichen“ (A1) | BESTANDEN | NICHT AUSGEFÜHRT |
| 06 Änderung nach Abhaken | B1 (Fehler), B2 (Retest) | Artikel abhaken, „Inhalt bearbeiten“, umbenennen, direkt „Bearbeiten beenden“; Referenz ändern | Umbenennen gespeichert und Artikel wieder offen; Referenzänderung setzt Etikett zurück | B1: Umbenennung ging verloren (Fehler gefunden). B2: „Mario Kart 7 ohne OVP“ übernommen, Artikel „noch offen“, bleibt nach Force-Stop (A2). Etikett-Reset auf B1 bestanden, Code unverändert | BESTANDEN (B2) | NICHT AUSGEFÜHRT |
| 07 Abbruch / Prozessende | B1, B2, U | Formular halb ausfüllen, Force-Stop; Paket halb gepackt, Force-Stop | nichts geht verloren | Formularentwurf und Paketstand nach Neustart da; B2: „Wird gerade gepackt“ nach Neustart | BESTANDEN | NICHT AUSGEFÜHRT |
| 08 Bedeutung „Gepackt“ | B1, B2 | abgeschlossenes Paket ansehen | kein Versand-/Zustellversprechen | „Nicht als versendet oder zugestellt markiert.“ | BESTANDEN | NICHT AUSGEFÜHRT |
| 09 Kamera verweigert / abgebrochen | B1 | Foto aufnehmen → Berechtigung ablehnen; Kamera öffnen → abbrechen | verständlicher Hinweis, Rest bleibt nutzbar | Hinweis ohne Absturz, Paket unverändert (Shots 05–07). EXIF/GPS-Entfernung **nicht** gemessen | BESTANDEN | NICHT AUSGEFÜHRT |
| 10 Beleg nachträglich | B1, B2 | nach Abschluss Beleg (Kamera / „aus Fotos“), Neustart | Beleg in ≤ 2 Tipps wiederfindbar | B1 Kamera-Beleg nach Neustart in 2 Tipps (Shot 11). B2 „Beleg aus Fotos wählen“ über System-Fotoauswahl ohne Medienberechtigung (A4, A5) | BESTANDEN | NICHT AUSGEFÜHRT |
| 11 Fehlende Fotodatei | U | Fotodatei löschen, App lädt | Hinweis „Foto fehlt“, kein Absturz | Unit-Test mit simuliertem Dateisystem bestanden. Am Gerät nicht möglich (Release-APK nicht debugbar, kein `run-as`) | NICHT AUSGEFÜHRT (Gerät) | NICHT AUSGEFÜHRT |
| 12 Speicherfehler beim Belegtausch | U | Schreiben/Kopieren/Verschieben scheitert | alter Beleg bleibt, neues Foto aufgeräumt, Fehlermeldung | Unit-Tests mit Fehlerschaltern bestanden; nicht am Gerät | BESTANDEN (nur Unit) | NICHT AUSGEFÜHRT |
| 13 Löschen | B1, B2 | „Paket löschen“ → Abbrechen; erneut → Löschen | nur dieses Paket und seine Fotos weg | B1: Abbrechen lässt alles, Löschen entfernt nur das Paket, andere intakt. B2: Dialogtext „„Mario Kart 7 ohne OVP“ und das zugehörige Foto werden aus der App gelöscht. Andere Pakete bleiben unverändert.“ (A6) | BESTANDEN | NICHT AUSGEFÜHRT |
| 14 Barrierefreiheit | B1 | Schrift 200 %, Breite 720 px, Dunkelmodus, Accessibility-Baum | nichts abgeschnitten, Rollen/Status lesbar | Checkboxen als `CheckBox` mit checked/enabled; Layout bei 200 % lesbar (Shots 14–17). TalkBack nicht mit Sprache durchlaufen | BESTANDEN | NICHT AUSGEFÜHRT |
| 15 Teilen | B1 | Foto teilen, Packnotiz teilen | Vorschau/Bestätigung, genau ein Foto | Bestätigungskarte, System-Sheet „Sharing image“, ein Bild (Shot 12) | BESTANDEN | NICHT AUSGEFÜHRT |
| 16 Kein Netz / Berechtigungen | B2 | `aapt dump permissions`, Manifest | kein INTERNET, kein Backup | nur CAMERA, VIBRATE (+ interne Receiver-Permission); `allowBackup=0x0`. Netzwerkverkehr nicht mitgeschnitten | BESTANDEN (statisch) | NICHT AUSGEFÜHRT |

## Gefundene und behobene Fehler
1. QA06: Umbenennen ging verloren, wenn „Bearbeiten beenden“ vor dem Verlassen des Feldes getippt wurde. Fix: kontrollierter Namenszustand plus `applyNames`, Retest auf B2 bestanden.
2. Grammatik im Löschdialog (Singular/Plural der Fotos). Fix, auf B2 geprüft.
3. Ungeprüfte Aussage „ohne Standortdaten“ im Hinweistext entfernt, bis EXIF gemessen ist.

Hinweis: `qa/shots/x-testtreiber-tippfehler-QA06.png` zeigt einen Fehler des Testtreibers (Wischgeste über die Tastatur), keinen App-Fehler.
