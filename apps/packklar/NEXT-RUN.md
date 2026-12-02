# NEXT-RUN – iOS-Abnahme

**Der eine nächste Schritt:** Einen iOS-Build auf einem macOS-Rechner mit Xcode erzeugen und QA 01–16 auf einem echten iPhone wiederholen.

Dazu braucht es eine Freigabe des Inhabers für einen der beiden Wege:
- **Mac vorhanden:** Ordner kopieren, `npm ci`, `npx expo prebuild --platform ios`, `npx expo run:ios --device` (kostenloses Apple-Konto reicht für ein eigenes Testgerät).
- **Kein Mac:** Quellcode in das bestehende GitHub-Repo `release-ci` pushen und dort einen macOS-Runner bauen lassen. Das ist ein Upload und war in diesem Auftrag verboten. Er braucht deshalb eine ausdrückliche Freigabe.

Danach auf iOS prüfen:
- VoiceOver.
- Kamera- und Foto-Berechtigungstexte.
- Teilen-Sheet.
- Backup-Hinweis.
- EXIF/GPS an einer exportierten Datei.

Erst dann App-Store-Eintrag und TestFlight, ebenfalls nur mit Freigabe.
