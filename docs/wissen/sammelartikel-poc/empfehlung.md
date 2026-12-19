## Empfehlung

1. **Anime2You als Quelle, Crunchyroll nur als Gegenprobe** (Rechtslage oben; Entscheidung Daniel). Der
   Auffindeweg wird die REST-API mit `after=<letzter Lauf>`; Sammelartikel erkennt der Lauf an ihrer Form
   (mindestens zwei Köpfe mit Feldern), nicht mehr an der Überschrift (`ANBIETER_SAMMELARTIKEL` hat drei
   Artikel verpasst, `status.md` 02.10.2026).
2. **Schwelle für die Übernahme ohne Menschen:** `deutsch` ∈ {ja, angekuendigt}, Konfidenz ≥ 0,9,
   Zuordnung `name+start` oder `name-genau`, kein Vorbehalt. Das sind im Korpus 74 Aussagen, alle
   rückblickend richtig. `deutsch: ja` mit Tag → Termin (Quelle, `veroeffentlichtAm`, Zitat als Beleg);
   `angekuendigt` oder `omu-start` → Eintrag in der Form von `data/ankuendigungen.yaml` (automatisch erzeugt
   neben der Handdatei, Hand gewinnt).
3. **Konfidenz 0,8 („ab sofort")**: übernehmen als Termin mit `dateMeaning: 'available-from'` — „im
   Angebot seit" ist nicht „erschienen am" (CLAUDE.md), und genau das sagt „ab sofort".
4. **Alles andere** (offen, Vorbehalt, unklar, Konfidenz < 0,8) in `data/proposals/nicht-zugeordnet.json`,
   mit Grund und Kandidaten — die Liste gibt es schon, sie bekommt damit auch die Fälle, die heute still
   verworfen werden.
5. **Einbau**: `aussagenAusAnime2You` ersetzt `leseSammelartikel` in `scrape-anime2you.ts`
   (`sammelartikelNachholen`), `releasesAus` bekommt die Aussagen als Vorschläge; `ordneZu` arbeitet im Bau
   mit der `jpStart`-Karte aus `bau/02-titel.ts` statt mit `franchises.json`. Umbau und Verhaltensänderung
   getrennt: erst der Leser mit Bau-Vergleich (`tools/bau-vergleich.mjs`), dann die Übernahme.
   *Stand 11.12.2026: so nicht gebaut, anders gelöst.* `scrape-anime2you.ts` importiert weiter `leseSammelartikel` (Zeile 29, Aufruf Zeile 223); `aussagenAusAnime2You` läuft nur im Vorschlagslauf (`lib/sammelartikel-lauf.ts:190`; `git grep -n "aussagenAusAnime2You" origin/zug -- pipeline/bau` ist leer). Die Übernahme ging stattdessen über `termineAusClaude` (`pipeline/bau/claude-termine.ts`, Schatten und Schalter `ANIME2YOU_LESER_SCHARF`, siehe oben). Die Analyse dazu steht in `daniel-zum-abarbeiten/berichte/2026-12/anime2you-automatisch-2026-12-05.md`.
6. **Wiederlesen bei Änderung**: Crunchyroll pflegt den Lineup-Artikel nach (`dateModified` 05.10. bei
   Veröffentlichung 15.09.), Anime2You trägt Titel nach (`modified` in der REST-Antwort). Gelesen wird, wenn
   sich das Änderungsdatum bewegt — dieselbe Regel wie in `belege-lesen.ts`.
