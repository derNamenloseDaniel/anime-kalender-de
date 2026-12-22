## Sammel-PR: einzelne Titel zurückhalten (22.12.2026)

- **Anlass:** PR 7662 lag zwei Tage rot, wegen drei Titeln; darin 1.760 frische JustWatch-Befunde. 7654, 7656 und 7736 hingen an einem Titel.
- **Gezählt (08.–22.12., 23 rote Sammel-PRs, Text der PRs):** 8 Frist von `check:logic` (keine Titelangabe), 7 `pipeline/check-logic.ts` ohne Titelangabe, 5 Bauabbruch (je 1, 1, 1, 1, 3 Titel), 3 Bestandsprüfung (1 Release, 6 Titel, 1 Cartoon-Prüfung).
- **Warum die Quarantäne nicht griff:** Sie liest Marken aus `check:bestand`. Der Bau bricht bei Widersprüchen (`pipeline/lib/bau-widerspruch.ts`) vorher ab und druckte keine. Außerdem nimmt sie den Titel ganz aus dem Datensatz, statt den alten Stand zu lassen.
- **Jetzt:** Der Abbruch druckt je Fehler mit genau einem Titel eine Marke (`pipeline/lib/widerspruch-marken.ts`). `tools/quellen-zurueckhalten.sh` setzt die Quell-Einträge dieser Titel auf den Stand von main, ergänzt den Fund-Commit und fährt Probebau und `check:logic` erneut. Nur bei Grün geht der PR durch.
- **Rot bleibt:** ein Fehler ohne eindeutigen Titel, ein Titel ohne geänderten Eintrag in einer bekannten Datei, mehr als drei Titel, Rot nach dem Zurücksetzen, Frist (25 min).
- **Zuordnung** (`tools/sammel-eintraege.mjs`): nach Titelkennung oder ganzer Adresse; beim Sammelartikel nur die Teile mit dem Namen des Titels. Eine Serienadresse gilt oft für mehrere Staffeln, die Zahl steht im PR-Text. Neue Quelldatei: dort eintragen, sonst bleibt ihr Fehler rot.
- **Meldung:** PR-Text, Anmerkung und Zusammenfassung des Laufs; je Fund `data/sammel-zurueckgehalten/<fund>.json` mit Lauf in Folge. Ab dem zweiten Lauf `ALARM` in `node tools/laeufe-aufraeumen.mjs --trocken`.
- **Nicht abgedeckt:** der Stundenlauf (kein Probebau) und `data/motn-raw/` (kein Eintrag je Titel).
