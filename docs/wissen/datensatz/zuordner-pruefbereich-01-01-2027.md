## Prüfbereich des Zuordners: erst die Regel, dann die Hand (01.01.2027)

Daniel, 30.12.2026: Melden ist unabhängig vom Zuordnen, der Zuordner arbeitet automatisch. Was er nicht kann, kommt in einen Prüfbereich; dort verbessert eine KI zuerst die Automatik und trägt nur von Hand ein, was keine Regel sicher kann.

**Der Bereich:** `node tools/zuordner-ursachen.mjs` fasst `data/meldungen-liegen.json` nach Ursache zusammen, die nützlichste zuerst. Stand 01.01.2027: 2100 Meldungen, 254 Sätze, 17 Ursachen. Ein Auftrag ist eine Ursache, nie ein einzelner Titel.

**Spalte Nutzen:** Meldungen, deren Titel beim selben Anbieter keinen Weg oder „Sprache offen“ hat; danach wird sortiert. „Titel nicht bestimmbar“ steht getrennt (kein Vorschlag, oder die möglichen Titel widersprechen sich). Anbieter und Titel nennt der Lauf je Meldung in `bezug`; ein Stand ohne `bezug` geht über die Arbeitsliste 11, Grund für Grund. Grenze: Bei „Titel von Staffel N“ ist der genannte Titel der des Auftrags, nicht zwingend der der Staffel.

**Ablauf je Ursache:**
1. Die oberste Ursache nehmen, an der kein offener PR arbeitet. „Ohne Grund“ heißt: zuerst den Zuordner den Grund nennen lassen, sonst lässt sich nichts verbessern.
2. Drei bis fünf Fälle Folge für Folge lesen (Meldung, Seite, unser Titel). Was hätte die richtige Zuordnung belegt?
3. Die Regel im Zuordner bauen: Der Name schlägt nur vor, ein zweites Merkmal entscheidet. Eine falsche Zuordnung ist schlimmer als eine offene; widersprechen sich zwei Zeichen, bleibt sie offen.
4. **Nachspiel:** alle liegenden Meldungen vorher und nachher durch den echten Abholer (Rezept: [staffel-ohne-nummer-drei-zeichen-01-01-2027.md](staffel-ohne-nummer-drei-zeichen-01-01-2027.md)). Keine heutige Zuordnung kippt, jede neue steht mit Begründung im PR.
5. **Gegenprobe:** `npx tsx pipeline/zuordner-gegenprobe.ts` fragt alle Seiten, deren Titel feststeht, noch einmal. Zahl der Antworten und der falschen in den PR; falsch muss 0 sein. Eine neue Regel bekommt dort ihre eigene Frage. Bei `titel` ist die Wahrheit ein Handbeleg: Weicht die Antwort ab, beide lesen.
6. Ergebnis in `data/zuordner-versuche.yaml`: `regel` mit PR und Rest, oder `nicht-automatisch` mit Begründung. Das Werkzeug zeigt den jüngsten Vermerk an der Ursache und bricht bei einem ohne Begründung ab.
7. Erst bei `nicht-automatisch` von Hand eintragen, mit Beleg wie jeder andere (`data/dub-confirmed.yaml`).

**Nie:** Daniel die Seite noch einmal melden lassen. Die Meldung liegt vor, eine bessere Regel ordnet sie beim nächsten Bau zu.
