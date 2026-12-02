# Marktprüfung – Lumvero Packklar (Gate A)

Datum der Recherche: 2. Dezember 2026
Storefront: App Store Deutschland (`country=de`), abgefragt über die öffentliche iTunes Search/Lookup API
(`https://itunes.apple.com/search?...&country=de&entity=software`), dazu Websuche.
Keine Recherche anhand privater Nutzerdaten. Keine App wurde installiert oder getestet:
alle Wettbewerberangaben stammen aus der **Store-Beschreibung** (Quellenart „Store-Text“), nicht aus eigenen Tests.

## 1. Hypothese (unverändert geprüft)

„Private Verkäufer mit mehreren parallel offenen Sendungen brauchen eine schnelle, lokale Zuordnung von
Paketinhalt, manuell geprüftem Etikett und optionalem Einlieferungsbeleg. Bestehende Lösungen sind für diesen
einzelnen Arbeitsschritt zu allgemein, zu aufwendig oder abhängig von Diensten.“

## 2. Suchbegriffe und Trefferzahl (DE-Storefront, max. 15 je Begriff)

| Suchbegriff | Treffer | relevante Treffer |
|---|---|---|
| Packliste Versand | 4 | Sliply (Packzettel-PDF), Packliste PDF Offline2026, PlyPrint, Shopsitter – alle **nicht** für Privatversand-Packcheck |
| Paket Packprotokoll | 0 | – |
| Versandfoto | 0 | – |
| Einlieferungsbeleg | 0 | – |
| Versanddokumentation | 0 | – |
| Verkäufer Paket Checkliste | 0 | – |
| packing verification | 2 | Packing Check: Scan Resi (CSV/Barcode, Indonesien, Händler), BoxVerify (JP, Barcode-Abgleich) |
| reseller packing checklist | 0 | – |
| parcel packing proof | 8 | **SellProof**, **PackProof**, **Packing Record**, Packing: Parcel Video Recorder, PallasMark, VuDrop, BoxTrace, Delivery Note Maker |
| shipping photo log | 7 | nur PackProof relevant, Rest fachfremd (CapCut, PayPal …) |
| RackHut | 1 | RackHut: Vinted Lager & Gewinn |
| Reseller Gewinn | 15 | Gewinn-/Lager-Tracker (Flipfuchs, ResellStats, FlipKeep …), kein Packcheck |
| Flipfuchs / Blimp / Timemark | – | siehe Tabelle |
| Paket packen, Vinted Versand, Kleinanzeigen Versand | – | nur Tracking-Apps, Shops, Label-Konverter |

„Nicht gefunden“ heißt hier: Unter diesem Begriff im DE-Store kein passender Treffer in den ersten 15 Ergebnissen.
Es heißt **nicht**, dass es nachweislich kein solches Produkt gibt.

## 3. Wettbewerber (Store-Text, Stand 02.12.2026)

| App (ID) | Zielgruppe | Paketablauf | Offline | Preis | Datenbedarf | Quelle |
|---|---|---|---|---|---|---|
| **SellProof: Paket dokumentieren** (6829472462), DE/EN, v1.0 vom 20.11.2026 | Privatverkäufer | Versandakte: Zustandsfotos, Packvideo, Sendungsnummer (Barcode), Versanddatum; Entwürfe, Archiv, Teilen | ja, lokal, kein Konto | gratis bis 3 neue Sendungen/Monat, sonst Abo | Fotos/Videos, Sendungsnummer, Dienstleister | Store-Text |
| **PackProof** (6814757974), nur EN, v0.1.0 | Secondhand-Verkäufer | „New Proof“: Fotos von Artikel, Verpackung, Etikett; Einlieferungs-/Belegfoto später zum selben Eintrag; PDF-Export | ja, lokal | 1,99 € einmalig | Fotos; Plattform/Bestell-/Sendungsnr. optional | Store-Text |
| **Packing Record** (6801994396), Sprache nicht angegeben | Online-Verkäufer | an Bestellnummer gebundene, geführte Fotoschritte (Zustand, Inhalt, verschlossen, Etikett, Gewicht), PDF | ja, lokal | gratis | Bestellnummer + Fotos | Store-Text |
| Packing: Parcel Video Recorder (6828384049) | Shopee/Lazada/TikTok-Shops (Asien) | Video startet per Etikett-Scan | ja | gratis | Video, Sendungscode | Store-Text |
| PallasMark / VuDrop / BoxTrace | Shops, Lager | Packvideo mit Upload/Link für Käufer | **nein** (Upload, Konto) | gratis + Abo | Video, Konto | Store-Text |
| Packing Check: Scan Resi (6837001985) | Händler-Teams (ID) | CSV-Import, Etikett- und Artikel-Barcode-Abgleich, „Selesai“ erst bei vollständigem Abgleich | ja | gratis | CSV, Barcodes/SKU | Store-Text |
| RackHut (6806626641) | Vinted-Verkäufer | Lager, Gewinn, „Zu versenden“-Liste, Bestell-Screenshot-Scan | ja + iCloud-Backup | gratis | Bestand, Bestelldaten | Store-Text |
| Flipfuchs (6824480792) | Reseller | Gewinn, Lager, KI-Inserate, Melde-Ampel | Store-Text: Daten bleiben auf dem iPhone; KI-Inserate nutzen nicht geprüften Dienst | gratis bis 20 Artikel, Pro | Artikel, Preise, Fotos | Store-Text |
| Blimp (883091025) | Lager/Logistik B2B | Foto-Berichte, Barcode, PDF, Web-App, Login | nein (Konto, Web) | gratis + Business | Konto, Fotos | Store-Text |
| Timemark (6446071834) | Handwerk/Bau/Lieferung | Zeitstempel-/GPS-Kamera | teilweise | gratis + Abo | GPS, Adresse | Store-Text |
| Kamera + Notizen (iOS-Bordmittel) | alle | Foto in Mediathek, Text in Notiz, Zuordnung manuell | ja | 0 € | beliebig, Mediathek gemischt | eigene Einschätzung, kein Test |
| Marktplatz-eigener Ablauf (Vinted/Kleinanzeigen/eBay) | Verkäufer der Plattform | Etikett pro Verkauf; Bündel nur nach Plattformregel | nein | – | Konto | Websuche, Seiten nicht vollständig geprüft |

### Stärkster Gegentreffer
**PackProof** (Belegfoto später zum selben Vorgang, offline, Etikettfoto optional) und **SellProof**
(deutschsprachig, Versandakte, Entwürfe). Beide **dokumentieren**: Sie sammeln Fotos und Videos pro Sendung.
Nach Store-Text erzwingt keine von beiden vor dem Abschluss, dass jeder Artikel einzeln abgehakt
**und** das Etikett manuell abgeglichen ist.
Die ausdrückliche Artikel-Checkliste beschreibt nur **Packing Check: Scan Resi**. Diese App richtet sich aber an Händler-Teams
mit CSV-Import und SKU-Barcodes, nicht an Privatverkäufer ohne Barcode.
SellProof Pro nennt „eigene Checklisten“. Ob diese den Abschluss blockieren, ist **nicht geprüft** (Abo nötig, kein Test).

## 4. Öffentliche Problemsignale (unabhängig, je Problem getrennt)

Quellen über Websuche gefunden; Inhalte aus der Such-Zusammenfassung, Seiten nicht vollständig gelesen.

| # | Problemart | Quelle | Befund |
|---|---|---|---|
| S1 | **Fehlzuordnung durch Verkäufer** | eBay-Community (US): „How to resolve wrong item sent to buyers?“ https://community.ebay.com/t5/Selling/How-to-resolve-wrong-item-sent-to-buyers/m-p/33086876 | Verkäufer hat die Etiketten zweier Pakete vertauscht; beide Käufer bekamen das falsche Paket. |
| S2 | **Fehlzuordnung durch Verkäufer** (zweite, unabhängige Plattform/Person) | eBay-Community DE: „paket falsch gesendet“ https://community.ebay.de/t5/Archiv-Verkaufen-bei-eBay/paket-falsch-gesendet/qaa-p/3382231 | zwei Pakete versehentlich vertauscht, Rückversand angeboten |
| S3 | **Belegsuche / Nachweis der Einlieferung** | Europäisches Verbraucherzentrum DE: https://www.evz.de/de/themen/einkaufen-digitales/online-handel/paketversand/lieferverzug-paketverlust/ | Einlieferungsbeleg aufbewahren, ohne Beleg ist der Nachweis schwierig |
| S4 | **Belegsuche / Nachweis** | eBay-Community DE: „Käufer behauptet Päckchen nicht erhalten zu haben“ https://community.ebay.de/t5/Archiv-Versand-und-Zahlung/K%C3%A4ufer-behauptet-P%C3%A4kchen-nicht-erhalten-zu-haben-ebay/qaq-p/3595164 | Nachweis des Versands entscheidet über die Erstattung |
| S5 | **Marktplatzregel: mehrere Bestellungen, ein Paket** | eBay-Community DE: „2 Bestellungen vom Kunden im gleichen Paket Problem“ https://community.ebay.de/t5/Mitglieder-helfen-Mitgliedern/2-Bestellungen-vom-Kunden-im-gleichen-Paket-Problem/m-p/4988579 ; Vinted Hilfe „Selling a bundle“ https://www.vinted.co.uk/help/257-selling-a-bundle | Zusammenlegen mehrerer Bestellungen führt zu Problemen und ist plattformabhängig geregelt |
| (S6) | Fehlzuordnung durch Paketdienst (nicht von uns lösbar) | Mumsnet / MoneySavingExpert (InPost) https://forums.moneysavingexpert.com/discussion/6677210/inpost-vinted-parcel-mix-up | **gezählt: nein**, liegt außerhalb des Einflusses der App |

S1 und S2 zählen nur einmal als Problemart „Fehlzuordnung“. Unabhängige Problemarten sind damit drei:
Fehlzuordnung (S1/S2), Belegsuche (S3/S4) und Marktplatzregel (S5).

**Konsequenz aus S5 für das Produkt:** Die App macht keine Aussage dazu, ob mehrere Bestellungen in ein Paket dürfen.
Sie erlaubt nur mehrere Artikel in **einem vom Nutzer angelegten** Paketvorgang. Das hält Startbeispiel 3 ein:
„bereits vereinbarte Sendung“.

## 5. Gate A – Entscheidung

| Kriterium | Ergebnis |
|---|---|
| ≥ 3 unabhängige Problemsignale | **ja**: 3 Problemarten aus 4 voneinander unabhängigen Quellen (eBay US, eBay DE, EVZ, Vinted/eBay-Regeln) |
| kein gleichwertiger Treffer | **ja, mit Vorbehalt**: PackProof und SellProof dokumentieren Pakete, prüfen aber vor dem Verschließen nichts (laut Store-Text). Vorbehalt: SellProof-Pro-Checklisten nicht geprüft |
| prüfbarer Nutzensatz gegenüber Kamera + Notizen | „Packen abschließen ist erst möglich, wenn jeder Artikel genau dieses Pakets einzeln abgehakt und das Etikett von dir abgeglichen ist; der Beleg liegt danach in genau diesem Vorgang und ist in höchstens drei Aktionen wiederzufinden.“ Test: QA-Fälle 05 und 10, Messung in QA-NACHWEIS.md |

**Entscheidung: GO für einen günstigen MVP.** Das ist eine Projektentscheidung, keine Marktstatistik. Es gibt keine Downloadzahlen,
keine Suchvolumina und keine Nutzerinterviews.

**Widerlegt wäre GO, wenn** SellProof oder PackProof eine Artikel-Checkliste mit gesperrtem Abschluss enthalten (Test: Apps installieren,
Abo-Funktion prüfen), oder wenn unbeteiligte Testpersonen beim zweiten Paket freiwillig zu „Kamera + Notizen“ zurückkehren.

**Nächste Marktprüfung (nicht in diesem Lauf):** SellProof und PackProof auf einem iPhone installieren und den Ablauf „zwei parallele Pakete“
selbst durchspielen.
