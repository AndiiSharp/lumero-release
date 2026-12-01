# Notiz-Journal App

Die Notiz-Journal App ist eine einfache Anwendung zum Erstellen und Verwalten von Notizen mit Checklisten-Funktionalität.

## Funktionen

- Erstellen und Verwalten von Notizen
- Automatische Erkennung und Anzeige von Checklisten in den Notizen
- Ein-/Auschecken von Aufgaben mit visueller Markierung
- Strikethrough für abgeschlossene Punkte

## Implementierungsdetails

Die Checklisten-Funktionalität erkennt automatisch in den Notizinhalten Zeilen, die dem Muster "- [ ] Text" oder "- [x] Text" entsprechen. Wenn solche Zeilen gefunden werden, werden sie als anklickbare Checkboxen im Detailansicht der Notiz angezeigt.

### Erstellte Dateien

1. `src/screens/ChecklistComponent.tsx` - Komponente zur Anzeige und Verwaltung von Checklistenpunkten
2. `src/app.config.ts` - Integration der Checklist-Komponente in die Notiz-Entität
3. `SPEC.md` - Aktualisierte Spezifikation, um die Funktion als abgeschlossen zu markieren

## Nutzung

Wenn eine Notiz angezeigt wird und den Inhalt Checklistenpunkte enthält (Zeilen beginnend mit "- [ ]" oder "- [x]"), werden diese als anklickbare Checkboxen angezeigt. Durch Klicken auf eine Checkbox kann der Punkt als erledigt markiert werden (durch einen Haken) oder wieder als nicht erledigt.

## Seed-Beispiele

Die App wird mit folgenden Beispielnotizen gestartet:

1. **Wochenplanung**
   - [ ] Einkaufen gehen
   - [x] Auto waschen
   - [ ] Arbeitsunterlagen besorgen
   - [ ] Sport treiben

2. **Urlaubsvorbereitung**
   - [ ] Reiseunterlagen organisieren
   - [ ] Hotel buchen
   - [ ] Flugtickets kaufen
   - [x] Packliste erstellen

3. **Projektarbeit**
   - [ ] Ziel festlegen
   - [ ] Aufgaben aufteilen
   - [ ] Zeitplan erstellen
   - [ ] Projektstatus prüfen

## Design-Prinzipien

- Deutsche Texte mit echten Umlauten (ä ö ü ß)
- Kurze freundliche Du-Form
- Stimmige Farben/Emojis
- Einheitliche Abstände (Card, Title)
- Grosse Knoepfe
- Leer-Zustaende mit Anleitung