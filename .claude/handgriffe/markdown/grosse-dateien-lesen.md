# Große Markdown-Dateien lesen

**Wann:** Ein Read auf eine .md über 5 KB wurde vom Lese-Tor abgelehnt, oder du willst eine große .md öffnen.
1. Größe prüfen: `node tools/md-groesse.mjs` listet alle .md über 5 KB (Anweisung/sonstige).
2. Gliederung holen: `grep -n '^#' <datei>` (nie die ganze Datei lesen).
3. Einstieg des Ordners lesen, falls die Meldung einen nennt (INDEX.md, README.md, SKILL.md, karte.md).
4. Den Abschnitt lesen: Read mit `offset` (Zeile der Überschrift) und `limit` (bis zur nächsten Überschrift).
5. Stelle gesucht, nicht Abschnitt: `grep -n '<stichwort>' <datei>`, dann ebenso mit offset/limit.
**Fallen:** Ausnahmen vom Tor nur in `.claude/hooks/md-lese-tor-ausnahmen.json` mit Begründung. Wächst eine Anweisungsdatei über 5 KB, wird sie aufgeteilt (`npm run check:md-groesse`).
**Belegt:** 16.12.2026, Hook `.claude/hooks/md-lese-tor.js`, Test `md-lese-tor-test.mjs`.
