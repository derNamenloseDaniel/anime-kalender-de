## Laufende Serie ohne frische Messung kommt zurück auf die Prüfliste (24.12.2026)

Anlass: DD-52 zählte rund 100 vergangene Termine, die niemand bestätigt hat, 77 davon aus acht Wochenserien. Nach der ersten Meldung hat ein Titel ein Urteil und fällt aus der Prüfliste; jede spätere Folge war nur noch gerechnet. Ranma Staffel 3 stand am 24.12. auf der Messung vom 24.10.

- **Regel:** `tools/verdacht-ungemessene-folgen.mjs`, angeschlossen in `verdachtsfaelle` (`tools/verdacht.mjs`). Drei oder mehr Folgen hätten seit der jüngsten Messung erscheinen sollen, dann steht der Titel wieder auf der Liste.
- **Messung** ist der jüngste Tag aus `checkedAt`, `nachgemessenAm`, `belegtBis.am` und beobachteten Folgen. Jede neue Meldung schließt den Eintrag; ist die Staffel danach zu Ende, kommt er nicht wieder.
- **„≈“ zählt nicht:** Ist nur der Start belegt, trägt der Rest im Kalender kein Zeichen (The Ramparts of Ice Staffel 2, Steel Ball Run). Diese Titel wären sonst weiter unbemerkt geblieben.
- **Stand 24.12.:** 5 Titel (Netflix: Steel Ball Run, Ranma Staffel 3, Blue Box Staffel 2, The Ramparts of Ice Staffel 2; Disney+: Tokyo Revengers). Bei Prime übernimmt der Kalender den Tag je Folge von der Seite, dort bleibt niemand übrig.
