## Zug-Herkunft: Läufe nach dem Merge zählen nicht (26.12.2026)

**Anlass:** Fahrt-Kette 51921734791 grün, Urteil 51927125895 trotzdem Halt: „fremder Commit 4566d7c5e im Zug: PR #8227: Kette offen“. Die PR-Prüfkette von 8227 war seit 07:23:45 UTC grün, der Merge war 07:48:11. Um 07:48:22 begann am selben Kopf der Nebenlauf „Kette der Stapel-PRs nach Basis-Merge neu rechnen“ (`pr-pruefer-nachtrag.yml`, Ereignis `closed`), sein `git fetch` hing, die Frist brach ihn um 07:57:24 ab. Abgebrochen ist für `checkStand` „offen“, nach 60 Minuten hielt der Zug.

**Regel** (`checksBeimMerge` in `tools/zug-herkunft.mjs`): Für einen gemergten PR zählen nur Checks, die vor dem Merge oder in derselben Sekunde begannen (`startedAt` gegen `merged_at`). Ihr Ergebnis zählt auch dann, wenn es erst nach dem Merge kam. Alle Checks zählen wie zuvor, wenn
- die Merge-Zeit unlesbar ist,
- die „PR-Prüfkette“ unter den früheren Checks fehlt: Ein erneuter Lauf ersetzt ihren alten Eintrag, ihr Stand beim Merge ist dann nicht zu sehen.

Ein Check ohne lesbaren Beginn zählt immer. War die Kette beim Merge rot und lief sie danach grün, bleibt das ein Halt, solange beide Einträge zu sehen sind.

**Grenze:** Ein Check, der beim Merge nur in der Warteschlange stand, trägt später seine Startzeit und gilt als Nebenlauf. Vor dem Merge hält ihn `sperrGruende` (unverändert) als „Kette offen“ auf.
