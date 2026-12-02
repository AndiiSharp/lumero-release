# Datenflüsse, Abhängigkeiten, Lizenzen, Lösch- und Backupgrenzen

## Was gespeichert wird

| Daten | Ort | Wann |
|---|---|---|
| Pakete (Titel, Artikel, Häkchen, Kurzreferenz, Plattform-Hinweis, Zeitstempel, Fotoverweise) | `documentDirectory/packklar-state.json` (privater App-Speicher), Schema-Version 1 | bei jeder Änderung, atomar: erst Temp-Datei, dann umbenennen |
| ungespeicherter Text im Formular „Paket anlegen“ | `documentDirectory/packklar-form-draft.json` | 0,3 s nach der letzten Eingabe; wird nach dem Anlegen gelöscht |
| Fotos (Inhalt, Beleg) | `documentDirectory/photos/<id>.jpg` | nach der Aufnahme, als neu kodiertes JPEG mit max. 1600 px Breite |

Nicht abgefragt und nicht gespeichert werden Empfängername, Adresse, Telefonnummer, vollständige Sendungsnummer, Standort und Geräte-IDs.

## Was die App nicht tut

- Kein Netzwerk. Unter Android blockiert die Manifest-Regel `blockedPermissions` die Berechtigung `INTERNET`. Ob das im gebauten APK greift, steht im
  QA-Nachweis (Prüfung mit `aapt dump permissions`).
- Kein Analytics-, Werbe-, Crash- oder Cloud-SDK. Laufzeitabhängigkeiten stehen in der Tabelle unten.
- Keine Kopie in die Mediathek. Kamerafotos landen nur im privaten App-Speicher. Die temporäre Kameradatei im Cache löscht die App nach dem Kopieren.
- Fotos verlassen die App nur, wenn du ausdrücklich „Dieses Foto teilen …“ wählst und bestätigst.
  Den Text verschickst du nur über „Packnotiz als Text teilen“, nach einer Vorschau. Beides läuft über das Teilen-Menü des Systems.

## Metadaten

Jedes Foto wird mit `expo-image-manipulator` neu als JPEG kodiert. Dabei entsteht eine neue Datei ohne die EXIF-Daten des Originals.
Das gilt auch für GPS. **Nicht geprüft:** Ob die gespeicherte Datei wirklich keine EXIF/GPS-Daten mehr enthält, wurde weder unter Android
noch unter iOS an einer Datei nachgemessen. Das Release-APK ist nicht debugbar, deshalb ist der private App-Speicher von außen nicht lesbar.
Bis zu dieser Messung verspricht die App keine Metadatenfreiheit. Nächster Prüfschritt: Debug-Build, Foto mit GPS-EXIF aus der Auswahl übernehmen,
Datei per `run-as` ziehen und mit einem EXIF-Leser prüfen.

## Backups

- **Android:** `android:allowBackup="false"`, die App-Daten fließen also nicht in die Android-Sicherung (geprüft im Manifest des gebauten APK).
- **iOS:** Der `Documents`-Ordner einer App gehört zum iCloud-/Computer-Backup des Geräts. Das steuert das System, nicht die App.
  Deshalb verspricht die App **nicht**, dass alles ausschließlich auf diesem Gerät bleibt. Der Hinweistext in der App sagt das so.
- Beim Deinstallieren gehen alle Pakete und Fotos verloren. Die App hat keine eigene Sicherung oder Wiederherstellung und keine eigene Verschlüsselung.
  Es gilt nur der Geräteschutz des Betriebssystems.

## Löschen

- „Paket löschen“ entfernt das Paket und genau die Fotodateien, die zu diesem Paket gehören (`deletePackage` liefert nur die eigenen Dateien;
  `removeFiles` löscht nur unterhalb von `photos/`). Die Löschung wird erst nach erfolgreichem Speichern ausgeführt.
- „Foto entfernen“ löscht ein einzelnes Foto.
- Ersetzt du einen Beleg, löscht die App das alte Foto erst, nachdem das neue Foto und der neue Zustand gespeichert sind. Scheitert das Speichern,
  entfernt sie das neue Foto wieder und das alte bleibt (Test QA12).

## Laufzeitabhängigkeiten (alle MIT-Lizenz)

| Paket | Version | Zweck |
|---|---|---|
| expo | ~51.0.28 | Laufzeit, Modul-System |
| react, react-native | 18.2.0 / 0.74.5 | UI |
| expo-file-system | ~17.0.1 | privater Dateispeicher |
| expo-image-picker | ~15.0.7 | Kamera und System-Fotoauswahl (Kamerarecht erst bei Aktion) |
| expo-image-manipulator | ~12.0.5 | Neu-Kodierung (Größe, Metadaten) |
| expo-sharing | ~12.0.1 | System-Teilen eines gewählten Fotos |
| expo-status-bar | ~1.12.1 | Statusleiste |
| react-native-safe-area-context | 4.10.5 | Safe Areas |

Fremdcode wurde nicht kopiert. Alle Komponenten sind selbst geschrieben. Icon und Farben sind eigene Entwürfe in der Lumvero-Farbwelt.
