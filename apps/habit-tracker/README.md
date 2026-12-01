# Habit Tracker

## Beschreibung
Ein einfaches, offline-nutzbares Tool zur Verfolgung von Gewohnheiten mit Statistiken und Fortschrittsverfolgung. Die App hilft dabei, sich an tägliche oder wöchentliche Gewohnheiten zu erinnern und den Fortschritt zu verfolgen.

## Funktionen
- **Gewohnheiten verwalten**: Erstellen, bearbeiten und löschen von Gewohnheiten
- **Kalenderansicht**: Visuelle Darstellung des Fortschritts über die Zeit
- **Statistiken**: Anzeige von Streaks und Fortschritt
- **Verlauf**: Historie aller Gewohnheits-Einträge
- **Vorlagen**: Schnelles Erstellen neuer Gewohnheiten aus Vorlagen
- **Abhak-Funktionen**: Einfaches Markieren abgeschlossener Gewohnheiten

## Installation und Start
1. Stelle sicher, dass OpenCode ausgeführt wird
2. Öffne die habit-tracker App im OpenCode-Editor
3. Starte die App mit dem Standard-Startkommando

## Benutzung
- **Listenansicht**: Zeigt alle Gewohnheiten an
- **Detailansicht**: Zeigt detaillierte Informationen und Kalender für eine Gewohnheit
- **Kalender**: Visuelle Darstellung des Fortschritts über die Zeit
- **Verlauf**: Historie aller Gewohnheits-Einträge
- **Statistiken**: Anzeige von Streaks und Fortschritt
- **Vorlagen**: Schnelles Erstellen neuer Gewohnheiten aus Vorlagen

## Spezifikationen
Die App basiert auf den Spezifikationen von Habits - org.isoron.uhabits.

### Entities
- **habits**: Gewohnheiten
  - name: Name (text, required)
  - question: Frage (text, placeholder: "Hast du heute ...?")
  - frequency: Häufigkeit (select, options: ['Täglich', 'Wöchentlich'])
  - color: Farbe (color)
  - notes: Notizen (multiline)

### Extras
- HabitCalendar: Kalenderansicht mit Abhak-Funktionen zum Verfolgen des Fortschritts
- HabitStats: Statistik-Screen zur Anzeige von Streaks, Bestenlisten und Fortschritt
- HabitHistory: Historie/Verlaufsansicht der Gewohnheiten
- HabitTemplates: Vorlagen für neue Gewohnheiten
- CheckButton: Abhak-Buttons im Listen- und Detail-Screen
- StreakDisplay: Anzeige von aktuellem Streak in der Liste

## Design
Die App verwendet ein einfaches, benutzerfreundliches Interface mit:
- Grüner Primärfarbe (#43A047) als Markierungsfarbe
- Klaren Icons für verschiedene Funktionen
- Intuitive Navigation zwischen den Tabs
- Responsive Design für verschiedene Bildschirmgrößen

## Offline-Nutzung
Die App ist vollständig offline nutzbar und benötigt keine Internetverbindung.