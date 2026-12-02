# Mahjong

Vision: Eine einfache, sofort nützliche und machtvolle Mahjong-App, die sich auf das Klassische Solitaire-Spiel konzentriert.

REA-Quellen: com.vortessence.mahjong (Mahjong Solitaire)

## Entities
- **game**: Felder name, difficulty, time, moves, status, board
- **level**: Felder name, difficulty, time, moves, status, layout
- **statistic**: Felder date, level, time, moves, status

## Extras
- [X] **StartScreen**: Eigenes Startscreen mit Auswahl der Spielmodi (Levels, Freies Spiel, Statistiken)
- [X] **Spiellogik**: Implementierung der Klassischen Mahjong-Solitaire Spielregeln mit Paarvergleich und Kachel-Entfernung
- [X] **Level-System**: Implementierung von verschiedenen Schwierigkeitsstufen und Layouts für das Levels-Spielmodus
- [X] **Statistik-View**: Erstellung eines Statistik-Screens zur Anzeige der eigenen Leistungen, beste Zeiten, Gewinnrate
- [~] **Visuelle Rückmeldung**: Kacheln werden hervorgehoben bei Auswahl und gibt visuelle Rückmeldung beim Paarfinden
- [x] **Spielverlauf**: Speicherung und Anzeige des Spielverlaufs für jedes Spiel

## Ausbau
- [ ] Implementierung von "Hint"-Funktion zur Unterstützung bei schwierigen Spielen
- [ ] Optionale Einstellungen wie Haptics, Sound-Effekte und Musik
- [ ] Möglichkeit zum Zurücknehmen von Zügen (Undo)
- [ ] Reshuffle-Funktion bei Problemen mit dem Spielstand
- [ ] Unterstützung für verschiedene Tablet-Layouts
- [ ] Integration von "Assisted" Modus zur Anzeige möglicher Paare

## Bewusst weggelassen
- Login, Cloud-Sync, Werbung, In-App-Käufe
- Benachrichtigungen/Erinnerungen
- PDF, Audio/Sound (außer grundlegende Sound-Effekte)
- Kamera/Bilder/Dateien
- Widgets
- Teilen mit anderen Nutzern