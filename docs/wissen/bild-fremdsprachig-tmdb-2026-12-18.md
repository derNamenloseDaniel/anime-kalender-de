# Mangel `bild-fremdsprachig` (auto:tmdb-poster): 170 offen, fast nichts davon holt ein Abruf

## Aufschlüsselung der 170 offenen Fälle (18.12.2026)

Messung des Nacht-Laufs vom 18.12.2026 auf `zug`: `node tools/maengel.mjs` (170 offen, 689 Ausnahme), dazu `data/tmdb-poster.json`, `data/tmdb-banner.json`, `data/tmdb-titles.json`, `data/tmdb-poster-grund.json` und `public/data/franchises.json`. Die Gruppen entstehen aus den vier Zweigen von `fremdeBilder` (`pipeline/lib/bild-sprache.ts:32-46`); die Regel steht in `pipeline/lib/maengel-regeln.ts:205`, ihre Bildbestände verdrahtet `pipeline/bau/13-12-maengel.ts:49-63`. Zwei Zahlen stammen aus Abrufen bei `api.themoviedb.org` (nie von der Webseite).

| Gruppe | Fälle | Ursache |
|---|---|---|
| Banner: keine eigene TMDB-Kennung, Plakat aus der Staffelwahl der Reihenserie | 68 | TMDB führt den Teil nur als Staffel; Staffeln haben dort kein Hintergrundbild |
| Banner: TMDB-Serienbild eines anderen Teils bleibt stehen | 55 | `fremd-bleibt` — AniList hat für den Teil kein Banner, kein Abruf hilft |
| Banner: keine eigene Kennung, Reihenserie da, aber kein Plakat | 26 | Staffelwahl fand keine sichere Staffel; TMDB kennt den Teil nicht als Werk |
| Plakat: Suche steht noch aus | 9 | neue Ankündigungen für 2027 (seit 16./17.12.), Plätze 1 bis 9 der Schlange von 9.073 (`titelOhneTmdb`) |
| Plakat: von Hand belegt „TMDB führt ihn nicht“ | 6 | die Handzeile `ohne: true` löscht den Plakateintrag, die Regel las das als „nie gesucht“ |
| Banner: keine Kennung, keine Reihenserie, Namenssuche ohne sicheren Treffer | 6 | 4-mal „kein Treffer“, 2-mal „unsicher“ (`data/tmdb-poster-grund.json`) |
| Banner: Namenssuche fand ein TMDB-Werk, die Kennung wird verworfen | 1 | Titel 336 „Meine Liebe“: `suchePlakat` trifft `tv/34662`, speichert nur das Plakat |
| Plakat: Eintrag da, der Bau nimmt ein anderes Cover | 1 | Titel 173172 „Dorohedoro: Staffel 2“ |

68 + 55 + 26 + 9 + 6 + 6 + 1 + 1 = 171 Gruppenzeilen (die Gruppe „ohne sicheren Treffer“ sind 4 + 2) für 170 Titel: Titel 173172 steht in zwei Gruppen.

Dieselbe Bauphase noch einmal über die Dateien dieses Checkouts gefahren, mit unverändertem Code, zählt 186 statt 170 offene (16 neu): Das Register auf `zug` entstand in einem Lauf mit anderem Datenstand. Die 16 liegen alle in der letzten Gruppe („Eintrag da, der Bau nimmt ein anderes Cover“, dort 17 statt 1) und haben mit dieser Arbeit nichts zu tun.

**Beleg der größten Gruppe.** 40 ihrer Titel wurden am 18.12.2026 noch einmal gesucht (`/search/tv` mit allen unseren Namen, Urteil `urteilTreffer`): 38 finden kein eigenes TMDB-Werk mehr, 2 eines — und nur bei einem davon (336) ist das Plakat im Bestand das des gefundenen Werks. Die 38 sind Staffeln („One Punch Man 2“, „Vinland Saga: Staffel 2“), die TMDB als Staffel einer Serie führt. Dass eine Staffel dort kein Hintergrundbild hat, ist geprüft: `/tv/87432/season/2/images` antwortet nur mit `posters`, ohne `backdrops`.

## Was dieser Lauf geändert hat

Zwei Code-Lücken, in denen die Regel einen vorhandenen Beleg nicht las — kein fehlender Abruf, keine neuen Quelldaten:

- **Plakat bei `ohne: true`** (6 Fälle): Die Handzeile belegt, dass TMDB den Titel nicht führt; `uebernimmVonHand` löscht darum den Plakateintrag, und jede Plakatsuche nimmt den Titel über `ohneKennungen` aus. Beim Banner zählte der Beleg längst (`bildOhneTmdbWerk`), beim Plakat nicht.
- **Banner bei Teilen ohne eigene Kennung mit Staffelplakat** (68 Fälle): `nurStaffelDerReihe` (`pipeline/bau/banner-serienbild.ts`) sammelt sie aus Reihe, Zuordnung und Plakatbestand. Für sie gilt dasselbe wie für `serienbildFremd`: Das einzige TMDB-Bild der Reihe zeigt einen anderen Teil, ein eigenes gibt es nicht — das AniList-Key-Visual steht dort zu Recht (Ausnahme `keine-lesbare-fassung`, nicht gestrichen).

Gemessen an denselben Dateien, beide Fassungen der Bauphase über denselben Bestand: 186 offen vorher, 113 nachher (673 → 746 Ausnahmen), 73 Fälle weniger und kein einziger neuer. Das sind die 68 + 6 beider Gruppen, abzüglich Titel 173172, der auch über sein Cover offen bleibt.

Grenze der zweiten Gruppe: Die Zugehörigkeit kommt aus der Reihe und dem vorhandenen Plakat, nicht aus einem Vermerk am Eintrag. Führte TMDB einen solchen Teil doch als eigenes Werk, bliebe das unbemerkt — gemessen am 18.12. trifft das auf 1 von 40 geprüften Titeln zu, und dieser eine (336) hat keine Reihenserie und fällt deshalb nicht in die Gruppe.

## Was offen bleibt

- 55 Fälle `fremd-bleibt` und 26 ohne sichere Staffel: Abhilfe nur über ein Banner eines anderen Reihenteils (`banner-franchise.ts`) oder von Hand, nicht über TMDB.
- 1 Fall (336): Die Plakatsuche kennt das TMDB-Werk, speichert aber nur den Bildpfad. Würde `suchePlakat` die gefundene Kennung ablegen, könnte `holeBanner` das Hintergrundbild holen (für 336 belegt vorhanden: textlos, 1920 × 1080). Das ändert den Bestandsaufbau und ist deshalb hier nicht gemacht.
- 9 Fälle: erledigt der nächste Plakatlauf von selbst.
