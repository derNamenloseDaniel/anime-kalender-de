## Messungen schreiben in `data/` (22.11.2026, Lehre 216)

`npx tsx pipeline/check-qualitaet.ts` hängt eine Tageszeile an `data/qualitaet-verlauf.json`. Im Hauptordner gestartet, blockierte die Änderung danach `git pull --ff-only`. Messskripte, die nach `data/` schreiben, laufen deshalb nur in einem Worktree.
