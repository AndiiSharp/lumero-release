# Solitaire Sammlung
Vision: Eine offline nutzbare Sammlung verschiedener Solitaire-Spiele mit Statistiken und personalisierten Einstellungen.

REA-Quellen: Referenz: Simple Solitaire Collection (de.tobiasbielefeld.solitaire)

## Entities
- games: Spiele, Felder name:string, description:string, category:string, stats:object

## Extras
- [x] GameStatsScreen: Statistik-Screen mit Siegverlauf, Spielzeit und Anzahl der Spiele pro Spielart
- [x] GameCalendar: Kalender-/Verlaufsansicht zur Darstellung der gespielten Spiele
- [x] GameSelector: Auswahl-Screen für verschiedene Solitaire-Spiele mit Kategorien
- [x] GameSettings: Einstellungsmöglichkeiten für Sound, Hintergrundfarbe und Spielregeln
- [x] GameTutorial: Kurze Anleitung zu den verschiedenen Solitaire-Spielen
- [x] GameThemeManager: Verwaltung von Card-Themes und Hintergrunddesigns

## Ausbau
- [ ] Spiellogik für verschiedene Solitaire-Varianten (Klondike, Spider, FreeCell, etc.)
- [ ] Abhak-Buttons für erreichte Spiele und Statistiken
- [ ] Lernmodus mit Schritt-für-Schritt-Anleitungen
- [ ] Vorlagen für persönliche Spielvorlieben
- [ ] Rechenlogik zur Berechnung von Statistiken und Fortschritt
- [ ] Integration von High-Score-Systemen

## Bewusst weggelassen
- Login, Cloud, Werbung: Keine Netzwerkverbindungen oder externe Dienste benötigt
- Benachrichtigungen/Erinnerungen: Offline-Nutzung ohne Push-Notifications
- PDF, Audio/Sound: Keine zusätzlichen Pakete für Sound oder PDF-Export
- Kamera/Bilder/Dateien: Keine Bild- oder Dateiverwaltung
- Widgets: Keine Integration in Homescreens
- Teilen mit anderen Nutzern: Keine Funktionen zur Datenteilung