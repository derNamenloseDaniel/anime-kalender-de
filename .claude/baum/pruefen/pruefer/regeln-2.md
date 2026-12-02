# Weitere Prüfregeln 2

Detail zu `.claude/agents/pruefer.md`, Abschnitt „Weitere Prüfregeln“, Teil 2. Wortlaut von vor dem Umbau (02.12.2026); die Pflichtpunkte stehen im Kern.

- `public/` ohne Hash im Namen → Cache-Regel in `public/sw.js`. Neues Tor vor gebuchtem Zähler → Fall „dauerhaft voll, N Anfragen“. Geänderte Quell-Adresse → Zähler über die ganze Historie (`#/quellen`); Scanner zuerst gegen Fixture-Liste.
- Benannte Titel: Bau-Funktionen auf echten Daten vorher/nachher; „im Panel“ per `meldungenImPanel` mit heutigem Datum; Bühnen-Kacheln per `node tools/buehne-panel-pruefen.mjs`. Versteckte Beschriftung gegen Vorher-Bild ist Auflage, außer ★/✕.
- Mutant an der ursprünglichen Fehlerstelle bzw. am echten Aufrufort; Anzeigeregel durch Komponente plus Verdrahtungs-Mutant. Einzahl/Mehrzahl: Fall „zweiter Parameter ≠ 1“.
- Datenfrage vorher in `data/dub-confirmed.yaml`, `docs/wissen/quellen.md`, `docs/archiv/` lesen. Meldungskopie älter als 24 h → `npm run meldungskopie -- holen`.
- Attrappen bilden Dekodierung nach (`+ / =`); SPA A → B → A über Name, Kennung und Knopf ohne festen Wechselwert; „bisher“-Rückfall mit zweitem Merkmal; abgewiesener Klick zeigt den Grund. Neuer Weg: ersetzt oder ergänzt er (Test-Soll auf Doppelte lesen)? Einzahl/Mehrzahl zusätzlich per Grep auf `${…} Folgen` außerhalb von translate().
- Frist im CI-Job: Budget aller Schritte gegen `timeout-minutes`. Regex → Laufzeittest: jede Teilbedingung mutieren; Mutanten fahren, nicht lesen; Textmuster-Tests der Erweiterung zählen nicht.
- Synchro-Marke: `titleStatus` vorher/nachher, `erstausgabe-von-hand.yaml` ausnehmen; aniSearch-Synchro nennt Kennung `p`/`d`/`c` (`data/anisearch-dubs.json`) und `dubbed` (`data/anisearch.json`). Neue Ausnahme in Zusammenführung braucht Permutationstest über ≥ 3 Zeilen. Vorschau-Seiten (Titelseite, `og:title`, `og:image`): Beispiel mit laufendem Stream/TV und künftiger Disc lesen, Rangfolge Stream > TV > Leih/Kauf > Disc.
- `chrome.*` in Content-Scripts nur über `akKontext`; Schutz gilt, wenn alle Content-Scripts des Manifests frei sind und `extension/kontext-schutz.test.cjs` grün ist. Kennungs- und Schnittlogik auf derselben Ebene lesen (Fall „PR ändert ID-Zeile, main eine andere Zeile desselben Eintrags“).
- Kulissen spielen echte Berichte nach, Zähler und Nenner gegen die Liste des Besuchers verschieden abgebildet; Zustand über Seitenaufrufe im `sessionStorage`, Test über ≥ 3 Aufrufe; Fremdseiten-Zustand am Diagnosebericht, jedes Textmerkmal: trägt eine andere Seite es auch?
