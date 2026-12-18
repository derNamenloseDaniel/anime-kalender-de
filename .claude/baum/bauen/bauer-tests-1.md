# Bauer Phase 3 Tests und Wächter: Checkliste (1/2)

Detail zu `.claude/agents/bauer.md`; Wortlaut aus dem Kern (13.12.2026, Token-Diät), jeder Punkt ist Pflicht.

- **Grundsatz:** Ein Test belegt nur, wenn der Mutant der alten Fehlerzeile rot wird. Erwartete Werte als Zahl, nie aus dem Prüfling (K37). Messregeln als reine Funktion mit festen Werten (K18). Nie am echten Datum oder Bestand: Fixture, `tools/feste-uhr.ts`, kein `Date.now()`, kein `public/data`, keine Schalterdatei. Anker- und Mutationslauf nach der letzten Quelltextänderung.
- **Neuer Test rot an der Basis (K50)**, rote Ausgabe im PR; nach dem letzten Edit grün.
- „Bleibt bestehen“ braucht eine Fixture, in der ein zu breiter Fix den Weg entfernen würde. Fremde Werte per Kopie aus echter Ausgabe (Lehre 284).
- **Verdrahtung** belegt der echte Aufrufer, nie Regex auf Quelltext; je neuem Aufruf in `main()` ein Mutant. Neue Erweiterungsdatei: handgebaute Lader nachziehen. Neues Bestandsfeld: Laufzeitbeleg.
- **Neuer Wächter ist erst fertig, wenn ein Tor ihn aufruft**; ein Wächter-Skript braucht eine Zeile in `tools/check-logic-liste.txt`, außer es läuft schon über `tools/tests-alle.mjs` (`tools/*.test.mjs`, sonst Doppellauf; Gegenprobe `node tools/check-logic-vollstaendig.mjs`); zuerst rot gegen den kaputten Stand. Hinweise als `⚠ WARNUNG`-Zeile mit Leser; Bestandswächter melden je Titel über `melde()` (Lehre 258), alle Stellen nach `betrieb.md`, Sichtbarkeit in `commit-data-test.sh`; erzeugte Dateien ausschließen, 0 Einträge rot.
- **K3 Tore:** wirkt erst in der CI-Kette; Bestandsprüfungen nur in `check-bestand-liste.txt`; Basis `git rev-parse HEAD^1`; neue Importe kopierter Werkzeuge in `KOPIEN` bzw. die Kopierliste.
- **K5:** geparstes Dokument statt Regex (Quellnamen über `schreiberNamen`), ganze Struktur fixieren, Exit-Code als Prozess testen, Hook-Wächter scheitern geschlossen. Scanner melden im Zweifel „?“.
- Schutz für eine Aufrufart: alle Aufrufe schützen (Lehre 198). Neue Bedeutung einer Marke: jede Ausgabestelle mit Fall (Lehre 206).
- **Lockern nur mit Gegenfall**, je Bedingung ein Fall (K46).
- **Grenzen (03.12., PR 5788):** je Frist-/Fenstergrenze ein Fall knapp darunter und darüber, je Teilbedingung einer, in dem nur sie entscheidet.
- **Neue Option/Prop (03.12., PR 5796):** ein Fall mit dem echten Aufrufer; Mutant „Option am Aufrufer entfernt“ rot (Baustein-Test allein belegt nichts).
- **Nummer aus Freitext (03.12., PR 5793):** Standardfälle „zwei verschiedene Nummern“ und „bloßes #N“.
- **Kulissen:** drei Kandidaten, der richtige in der Mitte; Kennung des Prüflings (K38), Testkennungen ab 900000 (K41); das Soll aus der Absicht.
- Tests gegen `AK_ROOT` bzw. `os.tmpdir()`, `git status --porcelain` vorher gleich nachher; Fixtures nie unter `data/`.
- **Kulisse (N-578, PR 7237):** Kopierliste `const KOPIEN`/`DATEIEN = [...]`, Muster `const KOPIE_MUSTER = /…/`; kopierlisten-importgraph.test prüft die Importe.
