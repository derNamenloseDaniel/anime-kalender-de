// Messung, kein Tor: gleicht die Handzuordnungen aus data/tmdb-von-hand.yaml gegen AniList (Name, Startdatum, Folgenzahl) ab.
// Aufruf: npx tsx tools/tmdb-hand-abgleich.ts   (liest nur Repo und data/cache, kein Netz; Exit 0, auch bei Abweichungen)
import { existsSync, readFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import yaml from 'js-yaml'
import { gleicheAb, type AniListMedia, type Bilanz } from '../pipeline/lib/tmdb-hand-abgleich.ts'
import type { Title } from '../shared/types.ts'
import type { VonHandEintrag } from '../pipeline/lib/tmdb-von-hand.ts'

const lies = <T>(pfad: string, leer: T): T => (existsSync(pfad) ? (JSON.parse(readFileSync(pfad, 'utf8')) as T) : leer)

export function bericht(b: Bilanz): string[] {
  const z = [`${b.abweichungen.length} Abweichung(en)`]
  for (const f of ['Name', 'Startdatum', 'Folgenzahl'] as const) {
    z.push(`${f}: ${b.geprueft[f]} geprüft, ${b.abweichungen.filter((a) => a.feld === f).length} abweichend, ${b.unpruefbar[f]} nicht prüfbar (Seite fehlt)`)
  }
  z.push(`ohne TMDB-Eintrag (ohne: true): ${b.ohneEintrag.length}; ohne AniList-Daten: ${b.ohneAnilist.length} ${JSON.stringify(b.ohneAnilist)}`)
  for (const a of b.abweichungen) z.push(`${a.anilistId} ${a.titel} (TMDB ${a.tmdbId}) | ${a.feld} | AniList: ${a.anilist} | TMDB: ${a.tmdb}`)
  return z
}

/** Rückfall für Titel, die der AniList-Cache nicht trägt: die AniList-Merkmale im Bestand (Namen, Folgenzahl, Startjahr `jpYear`). */
function ausBestand(): Record<string, AniListMedia> {
  const aus: Record<string, AniListMedia> = {}
  for (const t of [...lies<Title[]>('public/data/titles.json', []), ...lies<Title[]>('public/data/ohne-synchro.json', [])]) {
    aus[t.id] = { title: { romaji: t.titleRomaji, english: t.titleEn, native: t.titleNative }, episodes: t.episodes, startDate: { year: t.jpYear } }
  }
  return aus
}

function main(): number {
  const eintraege = (yaml.load(readFileSync('data/tmdb-von-hand.yaml', 'utf8')) as VonHandEintrag[] | null) ?? []
  const anilist = { ...ausBestand(), ...lies<Record<string, AniListMedia>>('data/cache/anilist-by-id.json', {}), ...lies<Record<string, AniListMedia>>('data/cache/anilist-media.json', {}) }
  const b = gleicheAb({ eintraege, anilist, tmdbTitel: lies('data/tmdb-titles.json', {}), tmdbFolgen: lies('data/tmdb-folgen.json', {}) })
  console.log(`Handzuordnungen: ${eintraege.length}; AniList-Daten: ${Object.keys(anilist).length} Titel`)
  for (const z of bericht(b)) console.log(z)
  return 0
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) process.exit(main())
