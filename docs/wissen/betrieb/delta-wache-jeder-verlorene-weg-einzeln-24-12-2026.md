## Delta-Wache: jeder verlorene Weg einzeln (24.12.2026, V-N27)

Bis dahin verrechnete die Wache Summen. Am 22.12.2026 stand „joyn: 2 Synchro-Belege weniger“ da, weg waren 12 Joyn-Wege, 12 andere kamen dazu. Am 21.12. zog sie einen fremden Protokolleintrag vom K-On-Verlust ab.

- **Regel** (`pipeline/lib/bestand-verluste.ts`): Verloren ist ein Weg (Titel, Anbieter, Adresse samt Parameter) mit Ja, der es jetzt nicht mehr trägt. Erste passende Klasse gilt: getauscht (neue belegte Adresse, 1:1), an anderem Titel, Handbeleg Nein, gewollt entfernt, Link tot, Kanal-Titel, protokolliert (genau dieser Weg, Prüfung höchstens 30 Tage alt). Sonst rot, auch „offen“. Erklärte Klassen nennen Zahl und Wege.
- **Gewollt entfernt:** Der PR, der ein Deutsch streicht, trägt den Weg mit Beleg in `data/wege-gewollt-entfernt.yaml` ein. Er erklärt nur den Bau, vor dem er neu dazukam. Sperren ist etwas anderes (`data/belege-entfernt.yaml`).
- **Vergleichsstand:** Jede Zeile trägt `stand` (Prüfsumme der Titeldatei). Der flache Klon des Bestandsbaus lädt diesen Inhalt von `origin` nach. Passt weder `stand` noch `basis` noch `HEAD` zu den Zahlen der Zeile, zählen die alten Summen, und die Zeile sagt das.
- **Rückkehr:** `verloren` nennt die roten Wege, `zurueck` meldet ihre Rückkehr. „Später ausgeglichen“ gilt nur, wenn genau diese Wege zurück sind, nicht andere in gleicher Zahl.
- **Grenze:** An Serienseiten, die mehrere Titel teilen, heißt „an anderem Titel“ oft nur, dass der andere den Weg schon hatte (Haikyu 111790 und 20464). Das steht dabei, färbt aber nicht rot.
- Tests: `pipeline/check-bestand-verluste.ts` (K-On, Grisaia, Joyn wörtlich), `tools/delta-wache-verluste.test.mjs`, `pipeline/check-wege-gewollt-entfernt.ts`; Mutanten `tools/mutationen/wache-verluste.json`.
