/**
 * Zusicherung (Daniel 03.11.2026: eine belegte Ankündigung ist ein eigener Titel; Auftrag 06.12.2026, JoJo Steel Ball Run 4th–6th Stage, AniList 220622):
 * Der Titel steht im Hauptbestand (`titles.json`), nicht nur im Katalog. Der Weg dorthin ist ein kuratierter Eintrag (`data/curated/`, Kennung in
 * `data/curated-ids.json`); ohne ihn holt der Bau die AniList-Daten nicht und der Titel bleibt in `ohne-synchro.json`. Dazu der Handtrailer.
 * Der Eintrag trägt nur, was die Ankündigung belegt: Anbieter und Starttag wie in `data/ankuendigungen.yaml`, deren Quellen, Sprache `offen`,
 * keine Uhrzeit, keine Folgennummer. Das Ergebnis im Datensatz prüft `check-trailer-label.ts` am gebauten Bestand.
 * Aufruf: npx tsx pipeline/check-ankuendigung-eigener-titel.ts
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ankuendigungenLaden } from './lib/ankuendigungen.ts'
import { loadCurated } from './lib/curated.ts'
import { ladeTrailerHand } from './lib/trailer-hand.ts'
import { ROOT } from './lib/util.ts'

const ID = 220622

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const ank = ankuendigungenLaden(ROOT).get(ID)
const eintraege = loadCurated().filter((e) => e.anilistId === ID)
const e = eintraege[0]
const ids = JSON.parse(readFileSync(resolve(ROOT, 'data/curated-ids.json'), 'utf8')) as Record<string, number>

pruefe('die Ankündigung 220622 steht in data/ankuendigungen.yaml (offen, voller Tag)', ank?.synchro === 'offen' && ank.omuAb.length === 10, ank)
pruefe('genau ein kuratierter Eintrag führt 220622 (sonst bleibt er nur im Katalog oder erscheint doppelt)', eintraege.length === 1, eintraege.map((x) => x.slug))
pruefe('Anbieter wie in der Ankündigung', !!e && e.platform === ank?.platform, e?.platform)
pruefe('Starttag wie in der Ankündigung', !!e && e.schedule?.firstEpisodeDate === ank?.omuAb, e?.schedule?.firstEpisodeDate)
pruefe('jede Quelle der Ankündigung steht am Eintrag', !!e && !!ank && ank.quellen.every((q) => e.sources?.includes(q)), e?.sources)
pruefe('Sprache bleibt offen (die Quelle nennt keine deutsche Fassung)', e?.sprache === 'offen', e?.sprache)
pruefe('keine erfundene Uhrzeit', !!e && e.schedule?.time === undefined && !e.schedule?.timeSighting && !e.schedule?.zeiten, e?.schedule)
pruefe('keine erfundene Folgennummer, Folgenzahl nur die belegten 12', !!e && e.schedule?.firstEpisodeNumber === undefined && (e.schedule?.episodeCount ?? 12) === 12, e?.schedule)
pruefe('kein Netflix-Original-Vermerk (er ergäbe eine geschätzte Uhrzeit)', !!e && !e.netflixOriginal, e?.netflixOriginal)
pruefe('curated-ids.json führt den Slug mit 220622', !!e && ids[e.slug] === ID, e && ids[e.slug])

const trailer = ladeTrailerHand()[String(ID)]
pruefe('Handtrailer 220622: 13wjnh_3gx8 (Netflix Anime, Teaser)', trailer?.video === '13wjnh_3gx8' && /Official Teaser/.test(trailer.titel), trailer)

console.log(verletzt === 0 ? '\nAngekündigter Titel im Hauptbestand: alle Zusicherungen halten.' : `\nAngekündigter Titel im Hauptbestand: ${verletzt} Zusicherung(en) verletzt.`)
process.exit(verletzt === 0 ? 0 : 1)
