# Rezeptverwaltung
Vision: Eine einfache, offline-nutzbare App zur Verwaltung von Rezepten mit Kategorien und Zutaten.
REA-Quellen: refs\rezeptverwaltung\REA.md (Referenz-App: Broccoli)
## Entities
- recipes: Rezepte
  - name: Name, text, required
  - description: Beschreibung, multiline
  - ingredients: Zutaten, multiline
  - instructions: Anleitung, multiline
  - prepTime: Vorbereitungszeit, number
  - cookTime: Kochzeit, number
  - servings: Portionen, number
  - category: Kategorie, select (aus vorhandenen Kategorien)
  - tags: Schlagwörter, tags
  - photo: Foto, text (URL oder Dateipfad)
- categories: Kategorien
  - name: Name, text, required
## Extras
- [x] RecipeCalendar: Kalendersicht zur Anzeige von Rezepten über die Zeit
- [x] RecipeStats: Statistik-View mit Diagrammen zur Anzeige der häufigsten Zutaten oder Zubereitungen
- [x] RecipeTemplate: Vorlagenfunktion für häufige Rezeptstrukturen
- [x] RecipeSearch: Erweiterte Suchfunktion mit Filtern nach Zutaten und Kategorien
- [x] MealPlanner: Funktion zum Planen von Mahlzeiten über mehrere Tage
- [x] NutritionCalculator: Einfache Ernährungsberechnung basierend auf Zutaten und Portionen
## Ausbau
- [ ] Import/Export von Rezepten als Textdatei (CSV)
- [ ] Backup und Wiederherstellung der Daten
- [ ] Lokale Benachrichtigungen für Mahlzeiten oder Rezept-Erinnerungen
- [ ] Mehrsprachigkeit (deutsch, englisch)
- [ ] Anpassung der App-Farben (Hell/Dunkelmodus)
- [ ] Integration von Bildern aus der Kamera oder Galerie
## Bewusst weggelassen
- Login/Cloud-Sync: Keine Netzwerkverbindung erforderlich
- Audio/Sound: Keine Tonfunktionen
- Widgets: Keine Homescreen-Widgets
- Teilen mit anderen Nutzern: Nur lokale Nutzung