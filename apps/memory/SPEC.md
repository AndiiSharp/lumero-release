# Memory

Vision: Eine unterhaltsame App zum Gedächtnistraining, die das klassische Memory-Spiel in einer einfachen, nutzerfreundlichen Oberfläche anbietet.

REA-Quellen: Referenz: Memo Game (org.secuso.privacyfriendlymemory)

## Entities
- **game**: Spiel-Entität mit Feldern 
  - startTime: Zeitstempel des Spielstarts
  - endTime: Zeitstempel des Spielendes
  - moves: Anzahl der Züge
  - time: Spielzeit in Sekunden
  - difficulty: Schwierigkeitsgrad (easy, moderate, hard)
  - pairsFound: Anzahl der gefundenen Paare
  - totalPairs: Gesamtanzahl der Paare
  - playerName: Name des Spielers

## Extras
- [x] **Spiellogik**: Implementierung des Memory-Spiels mit Kartenverdeckung, Kartenöffnung und Paarpruefung
- [x] **Statistik-Screen**: Anzeige der Spielstatistiken (beste Zeiten, Versuche, Erfolgsquote)
- [x] **Spielmodi**: Einstellung für Schwierigkeitsgrade (easy, moderate, hard) mit unterschiedlicher Kartenanzahl
- [x] **Bestwerte**: Speichern und Anzeigen der besten Zeiten und Versuche
- [x] **Fortschrittsanzeige**: Anzeige der gefundenen Paare während des Spiels
- [x] **Spielende-Bildschirm**: Anzeige der Ergebnisse (Zeit, Versuche, Punkte) mit Möglichkeit zum Neustart

## Ausbau
- [ ] Speichern von Spielständen (für später)
- [ ] Einstellung für Karten-Design (verschiedene Bildsätze)
- [ ] Zeitbasierte Statistiken (Spielzeit pro Tag)
- [ ] Anzeige der letzten 10 Spiele in der Statistik
- [ ] Unterstützung für verschiedene Kartenanzahlen (12, 16, 20, 24 Karten)
- [ ] Optional: Spielhistorie mit Datum und Zeitstempel

## Bewusst weggelassen
- Login-Funktionen
- Cloud/Sync
- Werbung oder In-App-Käufe
- Netzwerkverbindungen
- Audio/Sound
- Benachrichtigungen/Erinnerungen
- Kamera/Bilder/Dateien
- PDF
- Widgets
- Teilen mit anderen Nutzern