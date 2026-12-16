# Auswertung nach jedem Bericht

*Teil des Skills `delegieren-und-parallelisieren` (Einstieg: [SKILL.md](SKILL.md)). Wann lesen: im selben Zug wie Prüfer-Start oder Merge.*

## Auswertung nach jedem Bericht (Pflicht, im selben Zug wie Prüfer-Start oder Merge)

Daniel 09.10. und 11.10.2026: „aus allem lernen … sodass zukünftige Arbeit profitiert“. Bis 11.10. standen in `lehren.md` sechs Zeilen bei über hundert Berichten, weil der Schritt nur als Vorsatz am Ende stand. Deshalb gehört er zur Bearbeitung jedes Berichts, wie die Nachprüfung:

1. **Nachprüfen:** Behauptungen des Berichts stichprobenartig am Original (Abschnitt „Nachprüfung“).
2. **Rückblick lesen:** Fehlt er, fordere ich ihn per `SendMessage` nach, bevor ich merge.
3. **Verankern, nicht nur notieren:** Jede Lehre, die künftige Arbeit ändert, kommt sofort dorthin, wo sie gelesen wird: Auftragsvorlage oben, Fach-Skill, Regel, Projekt-`CLAUDE.md`, `docs/wissen/*`, Werkzeug-Doku, Kommentar am Code. Kleine Edits mache ich selbst; Code- oder Werkzeugänderungen werden ein Auftrag in `stand.md`. **Jeder Vorschlag bekommt im selben Zug eine Entscheidung:** umsetzen, „Als Nächstes“ oder verworfen mit Grund (Skill `prueftisch`).
4. **Veraltetes entfernen:** Nennt der Bericht Veraltetes oder widerspricht eine Lehre einem bestehenden Text, wird dieser Text im selben Zug überarbeitet oder gelöscht, nicht ergänzt (Skill `wissen-veraltet-nie`). Zwei Fassungen derselben Regel sind ein Fehler.
5. **Protokoll:** eine Zeile in `daniel-zum-abarbeiten/berichte/lehren.md` (Datum, Anlass, Lehre, Verankert = Datei/Abschnitt). Eine Zeile ohne „Verankert“ ist nicht fertig. Gut Gelaufenes gehört genauso hinein wie Fehler; „—“ in allen Rückblickfeldern ergibt keine Zeile.

- **PR-Bilder** (14.10.2026): nur über `node tools/pr-bilder.mjs <name> <bild.png>…` (kein Commit, kein Hook); nie Hooks abschalten. Zweig `bilder/<name>` nach dem Merge löschen.
- **Wiederaufnahme zählt mit** (14.10.2026): Eine Runde per `SendMessage` belegt einen Platz, der Hook `agenten-grenze.js` sieht sie aber nicht; vor jeder Wiederaufnahme laufende Bauer zählen.
- **Vorratsdatei vor dem Start nach `laufend/` (31.10.2026, 2517):** Erst verschieben, dann den Agenten mit dem neuen Pfad starten — nach dem Start sperrt `vorrat-sperre.js` das Verschieben, und ein Pfad auf `laufend/` im Auftrag zeigt dann ins Leere. Nach dem Merge (bzw. Abnahme ohne PR) wird die Datei aus `laufend/` im selben Zug gelöscht (`# nach-bericht`) — am 01.11.2026 lagen dort 10 Aufträge, deren PRs längst gemergt waren.
- **Vorratsdatei erst nach dem Bericht verschieben** (14.10.2026, zweimal knapp passiert): Solange ein Bauer läuft, der `vorrat/<n>.md` liest, bleibt die Datei liegen; verschoben wird beim Merge, nicht beim Start. Erneut verletzt 23.10.2026 (00-d gelöscht, Bauer bekam nur den Platzhalter `$(cat …)`): **Agent-Prompts sind wörtlich, Shell-Ausdrücke darin werden nie aufgelöst** — Auftragstext selbst in den Prompt kopieren oder einen Pfad nennen, der vor dem Start existiert.

**Baut ein Auftrag auf gemergtem Code auf (P2c, 09.11.2026):** vor der Vergabe die tragende Stelle im Quelltext von `origin/main` lesen (Funktion, Anker, Export), nicht auf die Merge-Meldung verlassen.

## Was sich fast immer lohnt

Untersuchungen mit offenem Ausgang; Abgleiche gegen die Außenwelt (je Plattform/Quelle ein Agent, alle in einer Nachricht); lange Recherche; Messungen über den ganzen Bestand; Umbauten mit klarem Zielzustand; Gegenproben. Mehrteilige Aufträge von Daniel sofort zerlegen und unabhängige Teile gleichzeitig starten.
