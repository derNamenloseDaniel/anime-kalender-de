## „Erstmals auf Deutsch“ und „seit“ (DD-37 bis DD-39, 22.12.2026)

Anlass: Issue 7764, Abschnitt 19. Regeln aus PR 7788.

**DD-38 (7 → 0):** Die Zeile „Erscheint erstmals in deutscher Sprachausgabe“ liest `deErstausgabe.von`. Bei allen sieben Titeln ist das der Tag der ersten deutschen Disc: `setzeErstausgabe` (`bau/09-5-0-erstausgabe.ts`) nimmt sie, wenn aniSearchs Tag nur der Simulcast ist. Die Synchro lief aber schon bei Crunchyroll oder ADN (Failure Frame: 04.02.2025, Blu-ray 06.11.2026). `erstausgabeAlsNeuigkeit` fragt jetzt wie der Kasten `fruehesterStreamStart`. Das Feld bleibt: Es belegt die Disc-Ausgabe (`discSchonDeutsch`, Disc-Weg der Datenbank).

**DD-39 (2 → 0):** Automatische Prime-Kanal-Termine aus „19 neue Herbst-2026-Simulcasts“ tragen den Tag der Untertitel-Fassung. Beginnt der Kanal-Termin vor dem belegten deutschen Start seines Anbieters, führt `bau/kanal-vor-synchro.ts` ihn als `sprache: 'omu'`: kein Kalendereintrag, kein „seit“. Betroffen: 152677, 204389 und 185756 (der dritte trägt den Kanal nur am Termin, darum sah DD-39 ihn nicht). Alle drei standen dadurch auch falsch unter „Schon erschienen“ (DD-34: 5 → 2).

- Kein Beleg für den Anbieter-Start: Katalogtag (`available-from`), geschätzter Tag ohne gesichtete Folge 1, späterer Teil, „Synchro offen“, widerlegt. Dann bleibt der Termin.
- Der Weg behält sein „deutsch“: `alleTermineGekennzeichnet` lässt diese Termine aus, sonst nähme `nimmKanalJaGegenSprachTermin` das geerbte Ja.

**DD-37 (6, nur geklärt):** Der Kalender liest den Termin (`releases.json`): Handeintrag oder Anime2You, danach überschrieben von Anime2Yous Verschiebungslisten (`verschiebungenAnwenden`, Phase 8). Der Disc-Reiter liest den aniSearch-Artikel (`disc-ausgaben.json`) und behält dessen Tag auch, wenn ein Termin zugeordnet ist (`mitTerminen` in `disc-ausgaben.ts`). Einen Vorrang zwischen beiden gibt es nicht.

- **Lady Oscar, Digimon Frontier:** Beide Quellen nennen denselben Tag. `fuegeZusammen` (`disc-varianten.ts`) legt alte Gesamtausgabe und Re-Release zusammen (gleiche Art und Edition) und behält den ältesten Tag. Behoben am 22.12.2026: Dasselbe Format mindestens ein Jahr später ist eine eigene Zeile.
- **Sakamoto Days Vol. 3 und 4:** Der Kalender ist veraltet. Anime2You (1087082, 19.12.2026) nennt 12.02. und 12.03.2027 wie aniSearch. Die Liste heißt dort „Sakamoto Days – Vol. 3“, unser Termin „Sakamoto Days: Teil 2 – Vol. 3“: Der Name trifft nicht. Behoben am 22.12.2026 (`teilKette`).
- **Die letzte Blüte:** Derselbe Artikel verschiebt auf den 25.02.2027 (Kalender), der aniSearch-Stand hat noch den 28.01.
- **Black Butler Emerald Witch Vol. 1:** Anime2You (1042244, 18.08.2026) verschiebt auf den 31.01.2027, aniSearch nennt den 02.10.2026. Vol. 2 ist für den 04.12.2026 geführt, Band 1 läge danach: außerhalb der Cloud nachsehen.

**Vorrang seit 23.12.2026:** Führen die Quellen des Termins den Tag einer Disc-Zeile als „überholt“, zeigt der Reiter den Kalendertag (`ohneVerschobeneTage`, `disc-varianten.ts`). Trifft Die letzte Blüte und Black Butler Vol. 1. Ohne „überholt“ bleibt jeder der beiden Tage stehen: Welcher stimmt, ist dort offen.
