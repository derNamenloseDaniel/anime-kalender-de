## Wo ein Modell nötig wäre — und wo nicht

Nicht nötig: Alle 15 Artikel folgen Vorlagen; die Lesung ist deterministisch, und die Zusicherungen in
`check-sammelartikel.ts` stellen jede gefundene Form nach. Ein Modell brächte nur Nichtdeterminismus und
Kosten in die CI.

Nötig oder hilfreich, heute an einen Menschen zu geben (im Korpus 8 von 221 Aussagen, 3,6 %):

- **Zusätze, die keine Staffel benennen** (6 Vorbehalte: „Staffel 1 und 2", „Sonderfolgen", „Staffel 4 bis
  8", „Episode 121 bis 240", „Episode 52 bis 101", „2nd Cour"): Welcher unserer Titel ist gemeint, und sind
  es Folgen oder Staffeln? Das ist dieselbe Lücke wie `UNKLARER_TEIL` in `lib/sammelartikel.ts`.
- **Widersprüche im Artikel** (2): Kurzliste gegen Block. Ein Mensch würde die Anbieterseite prüfen; der
  Lauf kann nur kennzeichnen.
- **Fließtext-Meldungen** ohne Vorlage („Deutsche Synchro von Teil 2 der vierten Re:ZERO-Staffel startet
  später") bleiben bei `dubBefund`/`PAUSE_HINTS` in `scrape-anime2you.ts` — dort wäre ein Modell der
  nächste Schritt, aber die Messung vom 12.08.2026 (4 relevante Pausenmeldungen in 3.136 Artikeln) lohnt
  ihn nicht.
