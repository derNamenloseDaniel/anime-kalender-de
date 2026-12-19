## Zwei Ausgaben derselben Staffel beim selben Anbieter — beide werden gezeigt

Daniel am 14.09.2026 an Digimon, mit drei Bildern: Die Prime-Pille führte auf `B0CHHNJJW3`, ohne deutschen Ton, und dort hat er gemeldet. Unter `B0CGRJGJX1` liegen dieselben 54 Folgen mit deutscher Synchro, mit anderen Folgentiteln und demselben Datum. „wenn beides legit ist, dann sollten wir diese erkenntnis offen kommunizieren … die pills zu amazon ohne de entsprechend auch anzeigen, aber mit durchstrich".

Die Auflösung stand bei JustWatch **je Angebot**, und die Gegenprobe las sie je Titel:

| JustWatch-Angebot | Ton | Untertitel |
|---|---|---|
| Amazon Prime Video (Flatrate) | de | de |
| Aniverse Amazon Channel | de | de |
| Crunchyroll Amazon Channel | es, ja, pt | u. a. de |

Die Meldung trug `Abos: crunchyrollde`. Sie war also richtig, und das Deutsch gehört einer anderen Ausgabe. `kanal-gegenprobe.ts` hielt sie für einen Widerspruch und legte die Kanal-Seite erneut vor, wo erneut kein Deutsch zu sehen war. Von den fünf „Widersprüchen" vom 09.09.2026 waren drei solche Fälle (Digimon, Bungo Stray Dogs, Touken Ranbu), einer ein belegtes Nein (Trinity Seven: Deutsch nur bei MagentaTV und Apple), einer echt (Free!: das Crunchyroll-Angebot selbst hat de).

Seitdem:

- **Die Gegenprobe vergleicht mit dem Angebot des gemeldeten Kanals.** Ohne Deutsch dort gilt ein Nein für diese Ausgabe. Hat ein **anderes** Amazon-Angebot Deutsch, entsteht `art: 'andere-ausgabe'` in `data/kanal-widerspruch.json`, und die Prüfliste legt statt der Kanal-Seite eine **Suche** vor, auf der die Ausgabe mit Deutsch angekreuzt wird. Ein Urteil gilt der Adresse, nicht dem Titel (`beurteiltSchluessel()`). Achtung beim Bearbeiten: Die alten Schlüssel dort trennten mit einem NUL-Zeichen, das `grep` als Leerzeichen zeigt und an dem `Edit` scheitert.
- **Der Bau legt die Ausgabe mit Deutsch als Verweis an**, wenn jeder vorhandene Weg der Plattform belegt ohne Deutsch ist. Sonst ist die Adresse im Beleg eine Korrektur, siehe `belegFuer()`.
- **`Title.ausgabenOhneDe` hält die Ausgabe ohne Deutsch fest**, nur wenn derselbe Titel beim selben Anbieter einen deutschen Verweis hat. Gelesen wird aus den Belegen, nicht aus den entfernten Verweisen. Das Panel zeigt sie durchgestrichen mit Kanal und „ohne DE" oder „nur dt. Untertitel". Die Regel „ein belegtes Nein entfernt den Verweis" (15.08.2026) gilt für alle übrigen Fälle weiter.
- **Dieselbe Seite wie ein Verweis wird nicht noch einmal gestrichen gezeigt (14.10.2026, Snowball Earth).** Crunchyroll führt `/de/series/X` (Verweis) und `/series/X` (Ausgabe ohne DE) auf dieselbe Serie; `ausgabenOhneDeSichtbar()` (`web/src/components/detail/chips-regeln.ts`) vergleicht `seitenKern()` (der `adressKern` aus `shared/adresse-kern.ts`, den auch der Bau nutzt, plus Sprachsegment; gti und YouTube-Video bleiben unterscheidbar) mit jedem Verweis und Bezugsweg des Titels und blendet solche Ausgaben aus. Gemessen am Bestand vom 14.10.2026: 3 Titel mit Ausgabe ohne DE, davon 1 mit gleicher Seite (Snowball Earth, ausgeblendet), 2 mit anderer Adresse (Digimon Tamers, Saint's Magic Power; bleiben). Der Bau (`11-4-ausgaben.ts`) schreibt den Eintrag unverändert; gefiltert wird nur bei der Anzeige.
- **Ein Prime-Kanal-Termin ohne Verweis erbt „Deutsch" und die Folgen vom Anbieter-Weg (14.10.2026)**, wie der Bau es für Verweise tut (`kanalErbtVomAnbieter`): `kanalTerminQuelle()`, nur bei belegtem Ja des Anbieters und ohne ausdrückliche Ausgabe ohne DE über diesen Kanal und nicht bei einem Termin, dessen Quelle nur OmU nennt. Stream-Pillen nennen zusätzlich „seit/ab <Datum>" des frühesten Termins dieses Anbieters (`seitDatumFuerPille()`), wo einer vorliegt — ohne abgeleitete und OmU-Termine und nicht, wenn der Kasten dasselbe Datum für denselben Anbieter schon nennt („im Angebot seit“, „Auf Deutsch seit · Verlag“, Verlag→Anbieter über `verlagIstAnbieter()`: „Amazon.com, Inc.“ ist Prime Video, „The Walt Disney Company“ Disney+; 14.10.2026: 466 von 2.225 Pillen, 74 wegen Kasten und 3 wegen OmU weggefallen; Daniel hatte am 13.09.2026 „seit datum ist uninteressant" gesagt und am 14.10.2026 das Gegenteil verlangt).
