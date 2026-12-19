# Mangel `folgentitel` (auto:tmdb): 269 offen, kein fehlender Abruf

## Aufschlüsselung der 269 offenen Fälle (17.12.2026)

Messung des Cloud-Laufs vom 17.12.2026: `node tools/maengel.mjs` (269 offen, 7 Ausnahme), dazu `data/tmdb-titles.json`, `data/tmdb-folgen.json` und `data/tmdb-folgen-404.json`. `npx tsx pipeline/fetch-tmdb-folgen.ts --nur-luecke --limit 60` mit gesetztem Schlüssel wählte 0 Titel; es gab nichts nachzuholen. Die Zahlen sind eine Messung vom 17.12.; sie ändern sich mit jedem Bestandsbau.

| Gruppe | Fälle | Ursache |
|---|---|---|
| ohne TMDB-Kennung | 88 | der Weg `auto:tmdb` hat keinen Zugriff |
| Film | 1 | Format ohne Folgen (`FORMATE`, `pipeline/bau/folgentitel-tmdb.ts:141`) |
| Eintrag da, TMDB führt keinen deutschen Titel | 120 | nur „Folge N“ oder gleich dem englischen Titel; `echterTitel` (`pipeline/bau/folgentitel-tmdb.ts:31-35`) lehnt beides ab |
| Eintrag da, deutsche Titel nur teilweise, Sperre im Bau | 51 | Zählung, Fassung oder Jahr weichen ab (unten) |
| ohne Eintrag | 9 | 8 OVA oder Special, die der Sammler nicht holt (`tmdbFolgenNutzbar`, `pipeline/bau/folgentitel-tmdb-gegenprobe.ts:32`; der Lauf wählte 0), 1 mit 404-Vermerk (Bleach Kashin-tan, 185874) |

88 + 1 + 120 + 51 + 9 = 269.

Die Sperre der 51 ist Absicht: `tmdbFolgentitel` (`pipeline/bau/folgentitel-tmdb.ts:134-154`) nimmt Titel nur bei gleichem Namen, genau einer Staffel mit unserer Folgenzahl und gleichem Beginnjahr (Zeilen 136-145; nur bei einer einzigen Staffel darf das Jahr um eins abweichen).
- Bobobo-bo Bo-bobo (1050): bei TMDB 76 Folgen, aber Staffel 1 mit Datum 2005 gegen `jpYear` 2003, und TMDBs Folge 1 heißt anders als unser aniSearch-Titel.
- Reporter Blues (10003873): bei TMDB 52 Folgen gegen unsere 26.

Eine Lockerung würde Titel anderer Zählung oder Fassung übernehmen.

Befund: kein Code-Fehler, keine Daten geändert. Der Mangel sinkt nur, wenn TMDB deutsche Titel nachträgt.

## Nachmessung 19.12.2026: Gründe, was ein Abruf bringt, was nicht

Zählung der 270 offenen (`node tools/maengel.mjs`, `data/tmdb-titles.json`, `data/tmdb-folgen.json`), Skripte nur lokal: ohne TMDB-Kennung 88 (85 `miss`, 3 ohne Eintrag), TMDB-Eintrag ohne jeden deutschen Folgentitel 121, mit einem Teil deutscher Titel 36, mit allen deutschen Titeln, aber Sperre im Bau 14, ohne Folgeneintrag 9, Film 1 (404-Vermerk 185874 liegt unter „ohne Folgeneintrag“).
- **Abruf:** Alle 50 Einträge mit deutschen Titeln gegen TMDB abgefragt (Staffeln, de-DE): nur 7 Folgen sind seit dem letzten Abruf neu übersetzt (212503 ×4, 158871, 186541, 205909 je ×1). Ein Neuabruf aller 270 brächte also nichts. Die 7 sind geholt; der Mangel sinkt dadurch nicht, weil jeder der Titel noch andere leere Folgen hat.
- **Die 121 ohne deutschen Titel** sind TMDBs Lücke: dort steht „Folge N“ oder der englische Titel. Nichts zu holen, nichts zu erfinden.
- **Die 85 Fehltreffer** sind meist OVAs und Specials, die TMDB nur als Staffel 0 der Hauptserie führt, und Folgestaffeln, die TMDB als Staffel einer Serie führt (Super Wings, Beyblade Burst, Bakugan). Eine eigene Suche findet sie nicht, und eine lockerere fände die falsche Serie (Probe unten).
- **Probe `normalize`** (`pipeline/lib/tmdb-titel-treffer.ts`): `’` und `…` fehlten in der Satzzeichenliste. Mit ihnen fände die Suche „Es war einmal … der Mensch“ (10004749 → TMDB 6080, richtig), aber auch „There's No Freaking Way I'll Be Your Lover! Unless… ~Next Shine~“ (199112, Staffel 2) bei Staffel 1 (277513, Ähnlichkeit 0,75) und ein Aoyama-Special bei einer Kurzgeschichtensammlung (10005879, 0,83). Zwei von drei neuen Treffern zweifelhaft: nicht übernommen. Der richtige Weg für 10004749 wäre ein Eintrag in `data/tmdb-von-hand.yaml` mit Beleg.
