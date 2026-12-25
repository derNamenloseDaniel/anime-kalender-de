## Vertont gemeldet, Start steht aus: ein Titel, keine zweite Zeile (25.12.2026, Titel 213131)

Anlass: Tageslauf 51721021348, PR 8107. aniSearch führt 21731 (Koiseyo Mayakashi Tenshi-domo, „2027-00-00“) seit dem 25.12. mit `d`. Der Probebau brach an DD-06 ab: „Titel 10021731: hinter dem Toggle, aber aniSearch-Kennung „d““. 17 Dateien des Tagesfunds blieben liegen.

**Ursache, Schritt für Schritt:**

1. Der AniList-Träger 213131 lag nur im Katalog. Mit `-` sperrt er die Seite (`vergebeneSeiten`), mit `d` nicht mehr: `ergaenzeAnisearchTitel` legte die Zeile 10021731 an.
2. `holeVertonteAusKatalog` lief danach und ließ Träger aus, deren Seite schon eine Zeile hat. 213131 kam nicht dazu.
3. `verschiebeHinterToggle` kennt den Start aus der Karte `jpStart` und legte die Zeile zu Recht zurück.
4. `schreibeOhneSynchro` schrieb sie ohne Start. DD-06 (`startAussteht`) hielt den Start deshalb für erfolgt.

Nach dem nächsten AniList-Abruf hätte es die Zeile nicht mehr gegeben: Alle 47 Seiten mit Deutsch und Träger haben im Bestand vom 25.12. keine eigene Zeile. Der Fund kam nur nie so weit.

**Jetzt:**

- `holeVertonteAusKatalog` läuft vor `ergaenzeAnisearchTitel` und nimmt keine Seite mehr aus. Der Träger steht sofort da, die Seite bekommt keine Zeile. Das hilft auch gestarteten Titeln: Grotesqqque (178972, Seite 19756) aus demselben Fund wäre einen Tag als 10019756 erschienen, mit eigenem Termin und eigener News, und an der Bestandswache und der MAL-Dublette gescheitert.
- Eine Zeile ohne AniList-Titel trägt ihren ausstehenden Start in `ohne-synchro.json` (`ausstehenderStart`, nur `d` und `c`).
- Kennt die Quelle nur Monat oder Jahr, steht der Start bis zum letzten Tag aus (`spaetesterTag`, `pipeline/lib/start-tag.ts`): im Bau, in DD-06, in der Bestandswache und im Riegel `anisearchUmgezogenInBestand`. Läuft der Titel laut AniList schon, gilt der Aufschub in DD-06 und der Wache nicht.

**Zwei Abbrüche, die noch gekommen wären** (Riegel mit den echten Dateien und gestellter Uhr): ab 01.01.2027 an 21731, ab 01.02.2027 an 18939 (The One Piece, aniSearch „2027-02-00“, AniList 04.02.2027), dieser auch ohne den Fund. Der Riegel verglich „2027-00-00“ mit dem heutigen Tag. Jetzt zählt auch der Start des Trägers.

**Wie oft ein Titel den aniSearch-Fund anhielt** (61 PRs, 26.10. bis 25.12.2026; acht Mal):

| PR | Tag | Titel | Form | abgedeckt durch |
|---|---|---|---|---|
| 3528 | 12.11. | 199112 / 10020905 | zweite Zeile, `p` | `holeTraegerGeplanterSynchro` |
| 5691 | 02.12. | 167336 / 10018563 | zweite Zeile, `d` | hier |
| 5753 | 03.12. | 171630 / 10018939 | zweite Zeile vor dem Start | hier |
| 5877, 5995 | 04., 05.12. | vermutlich 171630 | Wache kannte den Start nicht | PR 6001 |
| 7213 | 18.12. | 213752 | `dub: true` gegen `p` | nein, Widerspruch zweier Quellen; der neue Stand lässt sich jetzt zurückhalten |
| 7985 | 24.12. | 202282 | kein Eintrag, kein Abruf | PR 7993 |
| 8107 | 25.12. | 213131 / 10021731 | zweite Zeile vor dem Start | hier |

5691 und 5753 sind der Form nach zugeordnet, nicht nachgebaut. Der neunte rote Fund (2885, 05.11.) nennt keinen Titel.

**Offen:** AniList führt einen Titel als laufend, kennt aber nur den Monat: Der Bau legt ihn bis Monatsende zurück, DD-06 meldet ihn. Kein Fall mit `d` im Bestand.

Warum nicht nur der eine Titel liegen blieb: [Sammel-PR: einzelne Titel zurückhalten](../betrieb/sammel-pr-einzelne-titel-zurueckhalten-22-12-2026.md). Prüfung: `pipeline/check-vertont-vor-start.ts`, Mutanten: `tools/mutationen/vertont-vor-start.json`.
