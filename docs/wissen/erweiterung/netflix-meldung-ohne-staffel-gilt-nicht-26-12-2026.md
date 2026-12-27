## Netflix: Meldung ohne Staffel gilt bei mehreren Staffeln nicht als gemeldet (26.12.2026)

**Anlass.** Daniel: „extension sagt phase 1 zu melden, button sagt nichts zu melden“ (Steel Ball Run, 82116553). Die Folgen 2 bis 12 kamen am 25.12.2026 ohne Staffel an, kurz bevor die Erweiterung sie wieder mitschickte. Der Knopf zählte sie über die Folgenkennung als gemeldet; Worker (`pruefung-gedeckt.ts`) und Bau (`netflix-ohne-staffel.ts`, „10 zurückgehalten“) gaben sie keiner Staffel, der Auftrag blieb offen.

**Regel** (`akStaffelWahl.gemeldetAm`): Führt die Prüfliste mehrere Staffeln (Filme zählen nicht), gilt nur eine Meldung mit Staffel. Bei einer Staffel zählt jede. Der nächste Durchgang misst die übrigen neu und schickt die Staffel mit.

**Bekannte Staffel bleibt** (`akStaffelWahl.ergaenzt`): Eine spätere Meldung ohne Staffel löschte vorher die Staffel derselben Folgenkennung.

**Bestand.** Die zehn Kennungen 82132226 bis 82132235 stehen als Staffel 2 in `data/netflix-folgen-staffel.json`. Beleg: Jede der Meldungen nennt selbst „PHASE 2–3“ als Staffelnamen (`data/anbieter-roh.json`), Folge 2 (82132225) war am 25.09.2026 mit Staffel 2 gemeldet. Nachgespielt: Der Einleser schreibt damit „Folgen 1–11 mit deutschem Ton“ an 210482, ohne neuen Durchgang.

**Umfang am 26.12.2026:** 112 Titel der Liste, zwei mit Folgen nur ohne Staffel (Steel Ball Run; Sword Art Online, dort belegte Staffeln).

Tests: `wiedervorlage-durchgang.test.cjs`. Mutanten: `tools/mutationen/netflix-meldung-ohne-staffel.json`.

**Nachtrag 27.12.2026: Die zwölf Meldungen blieben trotzdem liegen.** Der Riegel gab ihnen die Staffel („12 mit Staffel aus der Folgenkennung“), der Abgleich danach scheiterte in jedem Bestandslauf an „Staffel 2: Anbieter 1 Folgen, wir 11“. Eine Meldung ohne Staffel trägt die Liste einer früheren (`erbtStaffelliste`), und die stammt aus der Zeit, als Staffel 2 eine Folge hatte. Das Nachspiel vom 26.12. hatte diese Liste nicht. Jetzt wächst eine geerbte Liste mit den gemeldeten Folgen (`pipeline/lib/geerbte-staffelliste.ts`): nur bei bekannter Staffel, nur lückenlos, nie über den Beginn der nächsten Staffel. Nachgespielt mit den Meldungen aus `data/anbieter-roh.json`: zwei Belege, zwölf abgehakt. Tests: `pipeline/check-geerbte-staffelliste.ts`, `pipeline/check-netflix-ohne-staffel-lauf.ts`.
