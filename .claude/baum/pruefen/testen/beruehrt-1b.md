# Vor dem ersten Push, je nach Berührung (1b)

Fortsetzung der Tabelle aus `.claude/baum/pruefen/testen/beruehrt-1.md`; die Zeilen sind wörtlich von dort verschoben (N-213).

| Berührt | Lokal fahren |
|---|---|
| Zahl an Chip, Knopf oder Filter | Wächter, der die Zahl gegen den echten Filter auf dem echten Datensatz nachrechnet (Zahl = Kartenzahl nach Klick), nicht gegen eine zweite Zählfunktion (Lehre 225) |
| Nutzertext | `git grep` nach altem Wortlaut in `pipeline/check-*` und Tests; Bedienelement entfällt/wandert: `grep -rn "<Name>" data/patchnotes docs web/src` |
| Worker-Datei, `*wecker*`-Test | zusätzlich `npx tsc --noEmit -p tools/tsconfig.worker.json`; Tests mit Worker-Import liegen als `tools/worker-*.test.ts` in `check:worker` (K40) |
| `web/src` | Startgröße Basis/PR misst die Kette (`tools/start-budget-basis.mjs`, Maß wie `tools/start-budget.mjs`); steigt sie, den Grund in die PR-Beschreibung (Lehre 245); neuer `href`: `npx tsx pipeline/check-beleg-href.ts` (sonst Eintrag in `ERLAUBT`); Klassen: `node tools/design-immer-dunkel.test.mjs`, `node tools/design-klassen.mjs` |
| `web/src/components/detail/` (Antwort-Kasten) | Lehre 274, 24.11.2026: Hülle um den Kasten setzt `data-kasten` an den direkten Elternteil der `<section>` (`tools/panel-bild.mjs:223`, `tools/panel-stichprobe.mjs:52`, `tools/panel-messen-browser.mjs:129`, `tools/kino-kasten-bild.mjs:84` suchen `[data-kasten] > section`); lokal `npm run check:panel` |
