# Produktbrief – Lumvero Packklar (1.0-Kandidat)

**Zielperson:** Eine Person in Deutschland, die gebrauchte Dinge verkauft und mehrere Pakete gleichzeitig offen hat
(etwa ein DS-Spiel mit Originalhülle und ein Brettspiel mit Zubehör).

**Problem:** Beim Packen mehrerer Pakete werden Inhalt oder Etikett vertauscht, und später ist der Einlieferungsbeleg nicht auffindbar.
Kamera und Notizen helfen dagegen kaum: Fotos landen gemischt in der Mediathek, und nichts erinnert an den letzten Abgleich.

**Versprechen:** „Du siehst beim Packen, was in dieses Paket gehört, und findest deinen Beleg später dort wieder.“

**Ein Ablauf:** Paket anlegen (mindestens ein Artikel), dann jeden Artikel abhaken, das Etikett selbst abgleichen und das Packen abschließen.
Den Beleg legst du später im selben Vorgang ab.

**Bedeutungen:** Ein Häkchen heißt „von dir geprüft“. „Gepackt“ heißt nicht „versendet“ und nicht „zugestellt“.
Fotos sind persönliche Dokumentation, kein fälschungssicherer Nachweis.

## Entscheidungstabelle (Perspektiven-Review)

| Frage | stärkstes Argument dafür | stärkstes Argument dagegen | Entscheidung | widerlegt durch |
|---|---|---|---|---|
| Braucht jemand die App zusätzlich zu Kamera, Notizen und Marktplatz-App? | Nur hier lässt sich das Paket erst abschließen, wenn jeder Artikel und das Etikett geprüft sind (Fehlzuordnung S1/S2) | Gelegenheitsverkäufer mit einem Paket brauchen das nicht | bauen, Fokus auf „mehrere parallel“ | Testpersonen mit zwei Paketen nutzen lieber Notizen |
| Entsteht der Nutzen beim ersten Paket? | Der gesperrte Abschluss wirkt sofort, es gibt keine Stammdaten | Ein einzelnes Paket profitiert wenig | nur Pflichtfeld „Artikel“, alles andere optional | Anlegen dauert länger als 20 s (Messung) |
| Ist der Packcheck schneller als improvisiert? | Ein Tipp pro Artikel; Titel wird aus dem ersten Artikel vorgeschlagen | Jede Eingabe kostet Zeit | kein Pflichtfoto, keine Pflicht-Referenz | Messung > 20 s oder > 3 Aktionen bis zum Beleg |
| Was lassen wir weg (Datenschutz)? | Empfängername, Adresse, Telefonnummer und volle Sendungsnummer werden gar nicht abgefragt | Manche wollen die Sendungsnummer | nur „neutrale Kurzreferenz“, Hinweis vor dem Belegfoto; Fotos werden neu kodiert (EXIF/GPS-Entfernung noch nicht an einer Datei gemessen, daher kein Versprechen) | Nutzer tragen trotzdem Adressen ein, dann Feldtext anpassen |
| Würde man es beim nächsten Paket wieder tun? | Der offene Vorgang bleibt erhalten, ohne Streaks oder Druck | Neue Gewohnheit nötig | Start direkt auf „Paket anlegen“ | Testpersonen brechen beim zweiten Paket ab |
| Wirtschaftlichkeit / Umsetzung | ein Codebestand (Expo/RN), keine Server, keine laufenden Kosten | iOS-Build braucht einen Mac oder CI | kostenlos, ohne Backend | – |
| Statistik / Quellenkritik | – | keine Downloadzahlen, keine Interviews | GO nur als MVP-Projektentscheidung | siehe MARKT.md |
| urbaner Alltag DE | Packstation/Filiale: Beleg kommt später, oft als Papier oder Foto | Viele bekommen nur einen digitalen Beleg | Beleg auch **aus Fotos wählen** (Screenshot) | – |
| Wohlbefinden / Fehlertexte | ruhige Texte ohne Alarmfarben als einzige Information | – | Fehlertext: was nicht ging, was erhalten ist, was du tun kannst | QA 11 |
| Storytelling / Lektorat | Kurze Verben: „Paket anlegen“, „Etikett abgeglichen“, „Beleg hinzufügen“ | „Beweis“ wäre verkaufsstärker | keine Wörter wie Beweis, Verifizierung oder Versandschutz | Textprüfung (grep) in QA 16 |
| Organisation | „Wird gerade gepackt“ steht oben, offen und gepackt sind getrennt | – | genau ein aktiver Packvorgang | QA 02 |
| Vertrauen / Datenminimierung | kein Netzwerk, Android ohne INTERNET-Recht | iOS-Systembackup kann App-Daten sichern | ehrliche Aussage zu Backups in DATENFLUSS.md | QA 16 |
| ASO / Positionierung | „Packliste“ und „Einlieferungsbeleg“ sind im Store kaum besetzt (0 Treffer) | geringe Suchnachfrage möglich (unbekannt) | Untertitel mit „Packliste & Beleg“ | – |
| QA / Freigabe | 16 Pflichtfälle | kein iPhone verfügbar | iOS bleibt ohne Gerätetest; keine Store-Freigabe ohne iOS-Simulatorlauf | QA-NACHWEIS.md |

## Nicht-Ziele (V1)

Kein Login, Account, Abo, In-App-Kauf, Werbung, Tracking, Analytics, Cloud, KI, Push oder Netzwerkzugriff.
Kein Import und kein Auslesen von Bestellungen. Kein Etikett erstellen, kaufen oder wiederverwenden. Keine Aussage zu Mehrfachbestellungen.
Keine Gewinnrechnung, kein Inventar, kein OCR, kein Barcode, kein Tracking, keine Teams, keine Signatur, kein GPS, kein PDF.
Nichts davon erscheint als Platzhalter im Menü.
