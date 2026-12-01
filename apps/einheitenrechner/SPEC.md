# Einheitenrechner
Vision: Ein einfacher, offline nutzbarer Rechner zur Umrechnung von Maßeinheiten für verschiedene Kategorien wie Länge, Gewicht, Volumen, Energie etc.

REA-Quellen: Unit Converter Ultimate (com.physphil.android.unitconverterultimate)

## Entities
- conversions: Felder name: text, category: select (Länge, Gewicht, Volumen, Energie, Temperatur, Fläche, Volumen, Zeit, Geschwindigkeit, Druck, Daten, Währung, Kraft, Strom, Licht, Katalysator, Sonstiges), fromUnit: text, toUnit: text, value: number

## Extras
- [x] ConversionHistoryScreen: Screen zur Anzeige des Umrechnungsverlaufs mit Möglichkeit zum Löschen einzelner Einträge
- [x] UnitCategorySelector: Komponente zur schnellen Auswahl der Kategorie mit Icons für verschiedene Einheitenkategorien
- [x] QuickConvertButton: Button in der Hauptansicht, um schnell zwischen häufig verwendeten Einheiten umzurechnen

## Ausbau
- [ ] Offline-Modus: Speichern von Umrechnungsergebnissen lokal ohne Internetverbindung
- [ ] Favoriten: Möglichkeit, häufig verwendete Umrechnungen als Favoriten zu markieren
- [ ] Mehrsprachigkeit: Unterstützung für verschiedene Sprachen (gemäß REA-Analyse: Englisch, Deutsch, Französisch, Italienisch, Spanisch etc.)
- [ ] Export: Möglichkeit, Umrechnungsergebnisse als Text oder CSV zu exportieren
- [ ] Statistik: Anzeige der häufigsten verwendeten Einheiten und Kategorien
- [ ] Benutzerdefinierte Einheiten: Möglichkeit, eigene Einheiten hinzuzufügen

## Bewusst weggelassen
- Login/Cloud/Sync: Keine Netzwerkverbindung benötigt, alles offline nutzbar
- Benachrichtigungen/Erinnerungen: Kein Bedarf für zeitbasierte Funktionen
- Kamera/Bilder/Dateien: Keine Mediendateien erforderlich
- PDF: Keine PDF-Generierung oder -Anzeige benötigt
- Audio/Sound: Keine Tonfunktionen