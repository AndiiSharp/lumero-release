# Vokabeltrainer
Vision: Ein einfacher, offline-nutzbarer Vokabeltrainer mit Lernmodus und Statistiken.
REA-Quellen: refs\vokabeltrainer\REA.md (Referenz: AnkiDroid)
## Entities
- vocabulary: Felder name:text, translation:text, language:text, category:text, lastReviewed:date, nextReview:date, ease:number, interval:number, repetitions:number
## Extras
- [x] VocabularyCalendar: Kalenderansicht mit Lernfortschritt
- [x] LearningMode: Interaktiver Lernmodus mit Fragen und Antworten
- [x] StatisticsScreen: Statistik-View mit Fortschrittsdiagrammen
- [x] CategoryFilter: Filtern nach Kategorien für Vokabeln
- [x] ReviewQueue: Warteschlange für Wiederholungen basierend auf SM-Algorithmus
- [x] FlashcardView: Kartenansicht mit Front/Back
## Ausbau
- [ ] Spaced Repetition Algorithmus: Implementierung des SM-Algorithmus für optimales Wiederholen
- [ ] Import/Export von Vokabeln: CSV-Import und Export-Funktion
- [ ] Benutzerdefinierte Kategorien: Erstellung und Verwaltung eigener Kategorien
- [ ] Lernfortschritt: Zeigt den Fortschritt in verschiedenen Kategorien an
- [ ] Wiederholungsplanung: Automatische Planung von Wiederholungen basierend auf Leistung
- [ ] Offline-Modus: Vollständiger Funktionsumfang ohne Internetverbindung
## Bewusst weggelassen
- Login/Cloud-Sync: Keine Anmeldung oder Synchronisation mit anderen Geräten
- Audio/Sound: Keine Sprachwiedergabe oder Ton-Dateien
- Kamera/Bilder: Keine Bildaufnahmen oder Medienanhang
- Benachrichtigungen/Erinnerungen: Keine Push-Benachrichtigungen oder Erinnerungen
- PDF: Keine PDF-Exporte oder -Importe
- Widgets: Keine Homescreen-Widgets
- Teilen mit anderen Nutzern: Keine Funktion zum Teilen von Vokabeln