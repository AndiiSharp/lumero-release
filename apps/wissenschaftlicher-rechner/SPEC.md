# wissenschaftlicher-rechner
Vision: Ein leistungsstarker, offline-nutzbarer wissenschaftlicher Rechner mit Funktionen wie Trigonometrie, Logarithmen, Algebra und Grafikdarstellung.

REA-Quellen: org.solovyev.android.calculator (Calculator++), org.woheller69.arity

## Entities
- calculations: Felder name:text, expression:text, result:text, timestamp:date
- constants: Felder name:text, value:number, description:text
- functions: Felder name:text, description:text, category:text
- history: Felder expression:text, result:text, timestamp:date

## Extras
- [x] PlotScreen: Screen zum Zeichnen von Funktionsgraphen
- [x] FunctionLibrary: Liste aller verfügbaren Funktionen mit Beschreibungen
- [x] ConstantLibrary: Sammlung physikalischer Konstanten mit Beschreibungen
- [x] HistoryView: Chronologische Ansicht der letzten Berechnungen
- [x] UnitConverter: Umrechner für verschiedene physikalische Einheiten
- [x] ScientificCalculatorLogic: Erweiterte Rechenlogik für wissenschaftliche Funktionen

- [x] Statistik-Screen: Anzeige von Berechnungsstatistiken
- [x] Vorlagen: Speichern und Wiederverwenden von häufig verwendeten Berechnungen
- [x] Kalender-/Verlaufsansicht: Chronologische Ansicht der Berechnungen mit Filterfunktion
- [~] Spiellogik: Quiz- oder Rätselmodus zur mathematischen Übung
- [x] Lernmodus: Erklärungen und Beispiele für Funktionen und Konstanten
- [x] Grafikdarstellung: Erweiterte Darstellung von Funktionsgraphen mit Zoom und Pan
## Ausbau
- [>] Statistik-Screen: Anzeige von Berechnungsstatistiken
- [>] Vorlagen: Speichern und Wiederverwenden von häufig verwendeten Berechnungen
- [>] Kalender-/Verlaufsansicht: Chronologische Ansicht der Berechnungen mit Filterfunktion
- [>] Spiellogik: Quiz- oder Rätselmodus zur mathematischen Übung
- [>] Lernmodus: Erklärungen und Beispiele für Funktionen und Konstanten
- [>] Grafikdarstellung: Erweiterte Darstellung von Funktionsgraphen mit Zoom und Pan

## Verbesserungen
- [x] Die Tasten im Rechner haben eine bessere visuelle Hervorhebung, um die Bedienbarkeit zu verbessern. Die aktuell verwendeten Farben sind nun ausreichend kontrastreich.
- [~] Die Filterfunktion in der Historie sollte verbessert werden, um nach Funktionstypen (z.B. Trigonometrie, Logarithmus) zu filtern, nicht nur nach Text.
- [x] Die Darstellung der physikalischen Konstanten wurde mit zusätzlichen Informationen wie Einheiten und Quellen versehen, um die Lernbarkeit zu erhöhen.
- [x] Die Grafikdarstellung bietet nun eine verbesserte Zoom- und Pan-Funktionalität, um komplexe Funktionen besser analysieren zu können.
- [x] Die Benutzeroberfläche könnte einheitlicher gestaltet werden, insbesondere in Bezug auf die Schriftgröße und -art sowie Abstände zwischen den Elementen.

## Bewusst weggelassen
- Login, Cloud, Werbung: Keine Netzwerkverbindungen oder externe Dienste erforderlich
- Benachrichtigungen/Erinnerungen: Offline-Nutzung ohne externe Benachrichtigungssysteme
- PDF, Audio/Sound: Keine Datei- oder Audioverarbeitung
- Kamera/Bilder/Dateien: Keine Bild- oder Dateiverarbeitung
- Widgets: Keine Homescreen-Widgets
- Teilen mit anderen Nutzern: Kein Multiplayer oder Datenaustausch
