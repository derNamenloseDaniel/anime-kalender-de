## Ein belegter Termin holt seinen Titel aus dem Katalog (27.12.2026, Apothekerin-Film und THE ONE PIECE)

**Wie ein Katalogtitel in den Bestand kommt.** `baueTitel` (`pipeline/bau/02-titel.ts`) kennt nur, was der AniList-Abruf im Zwischenspeicher hat. Den füllt `data:fetch` einmal täglich im Job `sammeln` (`refresh-data.yml`), auch für kuratierte Einträge und `data/curated-ids.json` (`pipeline/fetch.ts`, `loeseKuratierteAuf`, `holeKuratierteNach`). PR-Bau und `bestand-bauen.yml` stellen den Speicher nur wieder her. Ein Termin an einem Titel, der nur im Katalog steht, brach dort mit „Titel … gibt es nicht“ ab (`pipeline/lib/invarianten.ts`): Der Abruf hätte ihn erst nach dem Merge geholt, der Merge brauchte aber den grünen Bau. Vormerken in `curated-ids.json` half, der Termin selbst musste trotzdem später von Hand folgen.

**Jetzt:** `holeZugesagteAusKatalog` (`pipeline/bau/zugesagt-aus-katalog.ts`) legt den Titel in Phase 02 aus dem Katalog an, wenn

- ein kuratierter Eintrag mit Termin und Quelle auf ihn zeigt, oder
- eine Meldung bzw. Claude-Lesung Tag und deutsche Fassung nennt; geprüft wird mit denselben Funktionen, die danach den Termin bauen.

Nicht herein kommt er bei unklarer Fassung, nur Untertiteln, Handurteil, unpassendem Jahr oder ohne Tag. Offene Sprache regelt weiter `holeGemeldeteAusKatalog` ([26.12.](termin-ab-meldung-26-12-2026.md)). Der nächste `data:fetch` ersetzt den Katalogeintrag bei kuratierten Titeln durch den vollen. Vormerken ist nicht mehr nötig.

**Neufassung mit eigenem Namen:** Die Überschrift „Termin des »One Piece«-Reboots“ traf die Serie von 1999. Nennt die Meldung eine Neufassung und der Satz mit dem Tag einen eigenen Namen („mit dem Titel »THE ONE PIECE«“), gilt dieser (`pipeline/lib/neufassung-name.ts`). Fehlt er im Bestand, entsteht kein Termin, auch nicht am alten Werk. In den News zieht die Ankündigung mit ihrem Tag um, statt als „zurückgezogen“ zu erscheinen (`artikelAussage`, `pipeline/lib/news-verlauf.ts`).

**Zählung am 27.12.2026** (alle Meldungen und Lesungen mit Tag ab heute, 149 künftige Termine):

| Lage | Zahl | Titel |
|---|---|---|
| Tag und deutsche Fassung belegt, nur im Katalog | 1 | 200929 (Kino, 30.03.2027, Anime2You 1083003) |
| Termin am falschen Titel | 1 | 171630 statt 21 (Netflix, 04.02.2027, Anime2You 1080122) |
| Fassung angekündigt, deutscher Tag offen (Crunchyroll, Anime2You 1086051 und 1086054) | 13 | 169579, 177704, 181951, 186822, 189323, 197620, 204747, 207251, 209661, 209980, 213052, 213752, 216624 |

Die 13 bekommen zu Recht keinen Termin, das Panel nennt die Ankündigung.

**Offen:** Claudes Lesungen fallen nach 90 Tagen aus dem Bestand (`AUFBEWAHREN_TAGE`), auch wenn ihr Tag noch kommt. Der Apothekerin-Film steht darum als Handeintrag in `data/curated/kino-2026.yaml`.

Prüfung: `pipeline/check-termin-nur-katalog.ts`; Mutanten: `tools/mutationen/termin-nur-katalog.json`.
