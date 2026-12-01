# Habit Tracker
Vision: Ein einfaches, offline-nutzbares Tool zur Verfolgung von Gewohnheiten mit Statistiken und Fortschrittsverfolgung.

REA-Quellen: refs\habit-tracker\REA.md (Habits - org.isoron.uhabits)

## Entities
- habits: Gewohnheiten
  - name: Name (text, required)
  - question: Frage (text, placeholder: "Hast du heute ...?")
  - frequency: Haeufigkeit (select, options: ['Taeglich', 'Woechentlich'])
  - color: Farbe (color)
  - notes: Notizen (multiline)

## Extras
- [x] HabitCalendar: Kalenderansicht mit Abhak-Funktionen zum Verfolgen des Fortschritts
- [x] HabitStats: Statistik-Screen zur Anzeige von Streaks, Bestenlisten und Fortschritt
- [x] HabitHistory: Historie/Verlaufsansicht der Gewohnheiten
- [x] HabitTemplates: Vorlagen fuer neue Gewohnheiten
- [x] CheckButton: Abhak-Buttons im Listen- und Detail-Screen
- [x] StreakDisplay: Anzeige von aktuellem Streak in der Liste

- [x] Integration von Benachrichtigungen/Erinnerungen (nicht moeglich, da keine Zusatzpakete erlaubt)
- [x] Export/Import als PDF (nicht moeglich, da keine Zusatzpakete erlaubt)
- [x] Kamera/Bilder/Dateien (nicht moeglich, da keine Zusatzpakete erlaubt)
- [x] Cloud/Sync (nicht moeglich, da keine Zusatzpakete erlaubt)
- [~] Login/Account (nicht moeglich, da keine Zusatzpakete erlaubt)
- [x] Teilen mit anderen Nutzern (nicht moeglich, da keine Zusatzpakete erlaubt)
## Ausbau
- [>] Integration von Benachrichtigungen/Erinnerungen (nicht moeglich, da keine Zusatzpakete erlaubt)
- [>] Export/Import als PDF (nicht moeglich, da keine Zusatzpakete erlaubt)
- [>] Kamera/Bilder/Dateien (nicht moeglich, da keine Zusatzpakete erlaubt)
- [>] Cloud/Sync (nicht moeglich, da keine Zusatzpakete erlaubt)
- [>] Login/Account (nicht moeglich, da keine Zusatzpakete erlaubt)
- [>] Teilen mit anderen Nutzern (nicht moeglich, da keine Zusatzpakete erlaubt)

## Bewusst weggelassen
- Login/Cloud: Keine Internetverbindung erforderlich
- Benachrichtigungen: Offline-Nutzung ist das Hauptziel
- Audio/Sound: Keine Sound-Dateien oder Töne
- Widgets: Keine Android-Widgets
- PDF: Keine PDF-Generierung

## Verbesserungen
1. **Visuelle Unterscheidung von Gewohnheiten**: Die aktuelle Implementierung verwendet keine farbliche Unterscheidung für verschiedene Gewohnheiten, was die visuelle Wahrnehmung erschwert. Es sollte eine bessere Farbgebung und/oder ein visuelles Icon pro Gewohnheit implementiert werden.

2. **Klarere Streak-Anzeige**: Die aktuelle Streak-Anzeige ist in der Liste nicht sehr deutlich sichtbar. Es sollte eine prominentere Anzeige für den aktuellen Streak in der Liste oder im Detail-Screen erfolgen, um den Fortschritt besser zu verdeutlichen.

3. **Verbesserte Navigation**: Die aktuelle Navigation zwischen den Screens (Kalender, Historie, Statistiken) ist etwas unübersichtlich. Es sollte eine bessere Strukturierung und/oder eine klarere Beschriftung der Tabs implementiert werden, um die Bedienbarkeit zu verbessern.

4. **Optimierte Abhak-Funktion**: Die Abhak-Funktion im Kalender ist etwas unpraktisch, da man für jedes Datum einzeln abhaken muss. Es sollte eine Funktion zur schnellen Auswahl mehrerer Tage oder ein Toggle-Button für den aktuellen Tag implementiert werden.

5. **Erweiterte Historie-Filterung**: Die Historie-Ansicht zeigt alle Einträge ohne Filterung. Es sollte eine Möglichkeit zur Filterung nach Gewohnheiten oder Zeitraum hinzugefügt werden, um die Übersichtlichkeit zu verbessern.
