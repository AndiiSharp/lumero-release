# Referenzen – Lumvero Packklar

Methode: öffentliche Store-Texte und Plattform-Leitlinien gelesen, die Muster dahinter verstanden und dann eigenständig entworfen.
Es wurde nichts kopiert, dekompiliert oder nachgezeichnet: keine fremden Logos, Texte, Screens, Assets oder Komponenten. Fremde Seiten wurden als Daten behandelt.

**/rea:** Nicht als Skill in Claude Code verfügbar. Lokal liegt das Werkzeug `rea-agents` (Reverse Engineering mit Ghidra) unter
`%LOCALAPPDATA%\Programs\rea-tools`. Es ist nur für OpenCode registriert. Seine Skill-Kopie fehlt laut eigenem Doctor-Bericht
(`setup-apply.json`: „Selected skill copy is missing“). Es dient der Analyse von Binärdateien, und das Dekompilieren fremder Apps
schließt dieses Briefing aus. **/rea wurde deshalb nicht benutzt.** Die Referenzarbeit unten ist manuell, mit Websuche und der Store-API.

## Gesichtet (10)

1. SellProof (Store-Text) 2. PackProof (Store-Text) 3. Packing Record (Store-Text) 4. Packing Check: Scan Resi (Store-Text)
5. Packing: Parcel Video Recorder (Store-Text) 6. RackHut (Store-Text) 7. Apple Human Interface Guidelines: Checkboxes/Toggles, Camera-Zugriff,
Share Sheet (öffentliche Leitlinien) 8. Apple „Protecting the User’s Privacy“: Kamera-Berechtigung zum Zeitpunkt der Aktion
9. Android Photo Picker (Doku: kein Speicherrecht nötig) 10. eigene Lumvero-Apps (Lumvero Brettspiele: Farbverlauf Indigo→Türkis, rundes „L“-Icon; eigene Marke des Nutzers)

## Tiefenanalyse (5)

| Rolle | Quelle | sichtbares Verhalten | eigener Test? | abgeleitetes Muster | bewusst verworfen | Rechte | Akzeptanztest bei uns |
|---|---|---|---|---|---|---|---|
| stärkster Wettbewerber | PackProof | ein Eintrag pro Sendung, Belegfoto später ergänzbar, Felder optional, PDF | nein, nur Store-Text | **Beleg später zum selben Vorgang**, alle Zusatzfelder optional | PDF-Export, Etikettfoto als Standard, Bezahlschranke | nur Idee/Muster | QA 10: Beleg später hinzufügen und nach Neustart wiederfinden |
| schnelle Checklisten-Interaktion | Packing Check: Scan Resi | Abschluss-Button erst aktiv, wenn alles abgeglichen ist; Status als Text + Farbe + Symbol | nein | **gesperrter Abschluss mit Liste, was fehlt**; Status nie nur über Farbe | CSV, Barcode, SKU, Team | nur Muster | QA 05: Abschluss verhindert, fehlende Punkte benannt |
| Kamera-/Belegablauf mit Abbruch | Apple HIG + SellProof („Entwürfe speichern, später fortsetzen“) | Kamera erst bei Aktion, Entwurf bleibt erhalten | nein | **Kamera-Recht erst beim Antippen von „Foto aufnehmen“**, Abbruch ändert nichts | Pflichtvideo, Barcode-Scan | Leitlinie öffentlich | QA 09: Kamera verweigert/abgebrochen, Ablauf läuft weiter |
| Offline-Speicherung / lokaler Export | Packing Record („no account, no cloud“), PackProof („export before deleting the app“) | lokale Ablage, ehrlicher Hinweis auf Datenverlust bei Deinstallation | nein | **ehrlicher Hinweis**: Daten liegen lokal, gehen bei Deinstallation verloren; Teilen nur bewusst | PDF-/ZIP-Export, Integritätsprüfsumme | nur Muster | QA 15: Vorschau zeigt genau, was geteilt wird |
| Accessibility / Fehlerzustand | Apple HIG Accessibility | große Touch-Ziele, Rollen und Zustände für Screenreader | Leitlinie gelesen | **Checkbox-Rolle mit Zustand**, Fehlermeldung nach dem Schema „was nicht ging, was erhalten ist, was du tun kannst“ | – | Leitlinie öffentlich | QA 11 und 14 |
| eigene Markenreferenz | Lumvero Brettspiele (eigene App des Nutzers) | Indigo→Türkis-Verlauf, ruhige Flächen | eigene App | Farbwelt übernommen, **neues** Icon (Paket + Haken) | „L“-Logo selbst, Spielelemente | eigene Marke | visuelle Prüfung der Screenshots |
