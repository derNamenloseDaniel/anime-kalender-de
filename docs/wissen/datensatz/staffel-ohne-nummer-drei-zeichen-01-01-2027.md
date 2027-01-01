## Anbieter-Staffel ohne Nummer bei uns: drei Zeichen für den Titel (01.01.2027)

Geht die Staffelliste des Anbieters nicht in der Reihe auf (`anbieterstaffeln-reihe.ts`), entscheidet `pipeline/lib/staffel-zeichen.ts`:

1. **Die Seite steht schon an einem Titel.** Ein Eintrag in `data/verweise-von-hand.yaml` gilt immer; ein Beleg oder Weg nur, wenn die Folgen seiner Titel genau die der Seite sind. Ohne diese Bedingung stünde Demon Slayer falsch: B0G58HZ8PY hat 11 Folgen und hängt am Hashira Training Arc mit 8.
2. **Die Folgensumme nach der letzten sicheren Staffel** (`staffel-nach-summe.ts`): Dr. Stone Staffel 4 hat bei Prime 37 Folgen, das sind Science Future 12 + 12 + 13. Nur genaue Summen, nur eine mögliche Stelle, keine unbekannte Folgenzahl dazwischen. Eine Serie über 60 Folgen braucht eine gemeldete Staffel, die passt (Fairy Tail: unsere Staffel 1 sind bei Prime mehrere).
3. **Ein Cartoon führt selbst eine Staffel N**, und sein Beleg sagt dafür schon dasselbe: abhaken statt liegen lassen (SpongeBob Staffel 2–16).

**Offen bleibt** ein „kein Deutsch“ gegen ein vorhandenes Ja, jede Seite mit zwei Titeln und halb geladener Liste, und alles, was unsere Reihe nicht führt (Super Wings ab Staffel 7).

**Nachspielen ohne Meldungskopie:** `data/meldungen-liegen.json` und die Arbeitsliste 11 nennen Adresse, Seite, Staffel und Befund; daraus lassen sich die Meldungen nachbauen und mit `MELDUNGEN_ANTWORT=<datei>` (samt `<datei>.alle`) und `AK_ROOT=<Wegwerf-Wurzel>` durch `pipeline/fetch-pruefungen.ts` schicken. Folgenzahlen je Adresse stehen in `data/prime-unzugeordnet.json`. Die Basis ergab so genau die 83 Fälle des echten Laufs.
