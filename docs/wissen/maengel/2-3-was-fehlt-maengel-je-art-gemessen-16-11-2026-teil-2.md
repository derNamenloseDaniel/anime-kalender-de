<!-- Fortsetzung von „2./3. Was fehlt? Mängel je Art (gemessen 16.11.2026)“ (Teil 2 von 3), Teil 1: 2-3-was-fehlt-maengel-je-art-gemessen-16-11-2026.md -->
### Schwach

| Art | Zahl | Anteil | sichtbar | Beispiele | schon gemessen | Behebung | Aufwand |
|---|---|---|---|---|---|---|---|
| Sprachurteil offen (Weg, nie `dub` gesetzt) | 167 (35 mit JustWatch-Hinweis) | 5,7 % | ja („🇩🇪 ?") | 5, 54, 147 | ja: `ohneSprachurteil` (166), `pruefliste-stand.json` | Handbelege (`dub-confirmed.yaml`), JustWatch | mittel |
| `dubConfidence` low | 79 | 2,7 % | ja (Hinweis) | 495, 733, 760 | nein | Belegrecherche | mittel |
| `dubConfidence` normal | 248 | 8,5 % | teils | 457, 548, 551 | nein | Belegrecherche | mittel |
| Synchro nur eine Quelle (`einzelquelle`) | 304 | 10,4 % | teils | 571, 673, 1003 | nein | zweite Quelle | mittel |
| Ja nur angenommen (`dubAbgeleitet`: Joyn pauschal, Kanal erbt) | 135 | 4,6 % | ja (≈) | 15, 21, 161 | nein | Einzelbeleg je Titel | mittel |
| FSK nur Anbieter-Einstufung | 355 | 12,1 % | ja (Kennzeichnung) | 47, 50, 63 | nein | offizielle FSK | groß |
| Termine geschätzt (künftig) | 34 Titel (292 Events von 429) | 68 % der künftigen Events | ja (≈) | 21, 532, 996 | teils: `estimated` gekennzeichnet, nicht gezählt | wird mit Sichtung fest | laufend |
| Folgenzahl angenommen | 29 Titel (729 Events); 33 Releases | — | ja (≈) | 15, 21, 223 | nein | Quelle für Gesamtzahl | klein |
| Uhrzeit geschätzt | 2 Events | — | ja | 190327, 195539 | ja (`data:validate`, `FESTGELEGTE_ZEITEN`) | — | klein |
| Termin in Vergangenheit noch geschätzt | 19 Titel (57 Events) | — | ja | 21, 269, 10015 | teils (`termine-verpasst.json`, 7 Releases) | Sichtung | klein |
| Release nur eine Quelle | 721 (580 ohne Disc) | 82 % | ja (Beleg) | -318918, -204084, -197065 | nein | zweite Quelle | groß |
| Release ohne `quellen`-Feld (nur `sources`, keine Belegdetails) | 248 (247 Crunchyroll-Wochen/-Pakete, 1 RTL+) | 28 % | ja (kein Belegbild) | 161, 177, 249 | nein | Belegerzeugung nachziehen | mittel |
| Beleg älter als 90 Tage | 0 (Release-Quellen: älteste jüngste Sichtung 01.10.2026); Handbelege: 68 von 4.819 | 1,4 % | nein | — | nein | Wiedervorlage | — |
| Streamadresse nie geprüft | 1.035 von 2.462 | 42 % | nein | Crunchyroll 678, ADN 146, YouTube 58 | ja: `link-check.json` (deckt diese Anbieter nicht ab) | Prüfer für Crunchyroll/ADN | mittel |
| Streamadresse nur 503/unklar (Amazon sperrt) | 99 | 4 % | nein | primevideo | ja (`link-check.json`) | nicht messbar von außen | — |

### Falsch-verdächtig

| Art | Zahl | Anteil | sichtbar | Beispiele | schon gemessen | Behebung | Aufwand |
|---|---|---|---|---|---|---|---|
| erschienen laut Termin, aber Titel ohne Weg bei dieser Plattform | 15 | 2 % der Releases | ja | 21 One Piece, 10015 Yu-Gi-Oh! Zexal, 14713 Kamisama Kiss | nein | Weg ergänzen oder Release prüfen | klein |
| Netflix-Adresse laut Linkprüfung 404 | 58 (39 mit `dub: true`, 12 Titel ohne anderen Weg) | 2 % | ja (toter Link möglich) | 15, 1366, 1735 | ja: `link-check.json`; Regel: ein 404 ist bei Netflix Rauschen (`quellen.md` „Ein einzelnes Netflix-404", 02./05.11.2026) | Zwei-Tage-Regel; kein Eingriff | — |
| Release-Folgenzahl > Titel-Folgenzahl | 13 | — | ja | 202, 384, 857 | nein | Folgenzahl klären | klein |
| Folgenliste länger als Folgenzahl | 18 | — | ja | 202, 508, 1816 | teils: `check:folgen` | klären | klein |
| Folgentitel dreimal gleich in einer Liste | 198 | 6,8 % | ja | 21, 51, 105 | nein (viele sind leere Titel `""`, siehe oben) | Datei bereinigen | mittel |
| `dubRanges` über Folgenzahl, ohne Teilbereich | 1 | — | ja | 150672 | teils | klären | klein |
| Stream-Adresse bei mehreren Titeln ohne `sharedWith` | 12 Titel | — | ja | 482, 1726, 11499 | nein | Zuordnung prüfen | klein |
| gleiches Cover bei Titeln verschiedener Franchises | 2 | — | ja | 12191, 16419 | nein | Cover klären (236 weitere Titel teilen Cover innerhalb einer Franchise: Staffeln, normal) | klein |
| `jpEnd` vor `jpYear` | 5 | — | ja | 1709, 3782, 5204 | nein | Jahre klären | klein |
| Releases/Events ohne Titel in `titles.json` | 24 / 38, alle Cartoons (negative Kennung, in `cartoons.json`) | — | nein | -318918, -314271, -284833 | ja (`verwaisteTermine`, 0, prüft gegen Cartoons) | kein Mangel | — |
| gleiche MAL-/aniSearch-Kennung bei mehreren Titeln | MAL 6; aniSearch 115 Titel in 41 Gruppen, alle derselben Franchise, alle Filme | — | nein | 106169, 106896; 202, 384, 395 | teils (`datensatz.md` „Gleiche MAL-Kennung", 4 echte Dubletten) | aniSearch-Gruppen sind Sammeleinträge, kein Mangel | — |
