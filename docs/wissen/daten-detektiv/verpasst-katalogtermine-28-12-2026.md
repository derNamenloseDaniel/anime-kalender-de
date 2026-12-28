## „Verpasst?“ und „Entdecken“: was der Kalender nicht weiß (28.12.2026)

**Titel nur mit „im Angebot seit“:** Das Datum sagt nicht, wann etwas erschien, darum zählt `gezaehlteFolgen` es nicht. `einordnen` (`web/src/lib/verpasst.ts`) brach daraufhin ganz ab, und One Punch Man stand als Favorit nirgends. Jetzt fragt es immer die Titelansicht (`verfuegbarLautPanel`). Der Titel steht unter „Schon im Katalog“, ohne Tag. Stand 28.12.: 352 von 664 Titeln mit vergangenem Streaming-Termin fehlten, danach 0. Ohne jeden Termin kommt weiter nichts in den Reiter.

**Folgen ohne Termin** (Ranma 1/2 Staffel 3: „11 von 12“, Folge 1 hatte nur einen Stapel-Termin):

- Der Kalender reicht so weit wie die Titelansicht: Die fehlenden Folgen zählen mit (`teilsOhneTermin`), die Karte sagt „zuletzt 14.12.“ statt „seit“.
- Die Titelansicht kennt spätere Folgen (Oshi no Ko: Folge 1 neu bei Joyn, elf bei Crunchyroll): „Schon im Katalog“ ohne Tag.
- Vor der ersten Folge, für die ein Weg Deutsch nennt (`ab`), wird nichts behauptet.

**„Staffel 1 gibt es nicht auf Deutsch“** in „Entdecken“ hieß nur: Teil 1 liegt nicht im Pool. Er fehlt dort auch wegen einer Wertung unter 60 oder weil es ihn nur auf Disc gibt (19 von 37). Die Marke `ohne1` kommt jetzt aus `ohneSynchro` in `franchises.json`, derselben Angabe wie „✕ DE“ in der Reihenliste.

**Kein Mindestanteil Deutsch im Pool:** „1 von 112 Folgen“ (Yū Yū Hakusho) ist keine Messung über 112 Folgen. Der Handbeleg hat nur Folge 1 geprüft (`checked: [1]`), ebenso bei Saiki K. und Sparks of Tomorrow. Bei Bleach sind 1 bis 51 geprüft, ein älterer Beleg nennt alle 366. Bei GQuuuuuuX sagt der Beleg vom 21.12. „alle 12 Folgen“ mit Deutsch, der Bau behält die Bereiche vom 25.08. (1 bis 4). Ein Filter nach `dubRanges` würfe Titel wegen fehlender Messung hinaus. Zählen dürfte nur, was mit `dub: false` gemessen ist, und erst wenn neuere Belege alte Bereiche ablösen.
