/**
 * **Kauf, Leihe und kleine Abos der westlichen Filme** (28.12.2026): Apple TV, Amazon Video, maxdome, Rakuten TV und alle anderen ohne eigene
 * Plattform. Die Adresse kommt aus dem JustWatch-Katalog (`lib/jw-filmkatalog.ts`), die Regeln sind die der Cartoons und Anime
 * (`cartoon-jw-wege.ts`): nie ein Beleg für deutschen Ton, keine Disc-Händler, keine toten Adressen, kein Nein-Handbeleg.
 *
 * Die Wege stehen in den Synopsen-Gruppen (`synopses/c<g>.json`), nicht in `animationsfilme.json`: Die lädt jeder Besuch der Datenbank, die Gruppe
 * holt das Panel beim Öffnen ohnehin.
 */
import { FILM_DATEI, type FilmRoh } from '../lib/animationsfilm-roh.ts'
import { mitSerienAngeboten } from '../lib/serie-als-film.ts'
import { log, readJson } from '../lib/util.ts'
import { adressePasst } from '../../shared/adresse-passt.ts'
import { providerName } from '../../shared/mappings-anbieter.ts'
import type { Title, WatchLink } from '../../shared/types.ts'
import type { SynopsisEintrag } from './13-1-anreichern.ts'
import { jwForm } from './animationsfilme.ts'
import { ergaenzeCartoonJwWege } from './cartoon-jw-wege.ts'

/** Unser Anbietername; wo er nur aus Großbuchstaben am Wortanfang besteht („Kika“, „Mgm Plus“), gilt die Schreibweise von JustWatch. */
function schreibweise(roh: string): string {
  const name = providerName(roh)
  return name === roh.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase()) ? roh : name
}

/** Der Name nennt, wen der Weg öffnet: Ein Kanal bei Amazon oder Apple TV ist nie der Anbieter selbst („Apple TV Amazon Channel“ führt zu Amazon). */
export function wegName(roh: string, url: string): string {
  const anbieter = roh.trim()
  if (/^Amazon Video$/i.test(anbieter) || !adressePasst(url, 'primevideo')) return schreibweise(anbieter).replace(/ Apple TV Channel$/i, ' über Apple TV')
  return `Amazon Prime (${schreibweise(anbieter.replace(/ Amazon Channel$/i, '').replace(/^Amazon (.+) Channel$/i, '$1'))})`
}

/** Die Wege je Film, die seine Titeldatei nicht führt. Die Titel selbst bleiben unverändert. */
export function filmWege(titel: Title[], roh: Record<string, FilmRoh>): Map<number, WatchLink[]> {
  const filme = titel.flatMap((t) => roh[String(t.id)] ?? [])
  const mitRoh = new Set(filme.map((f) => f.id))
  const kopien = titel.filter((t) => mitRoh.has(t.id)).map((t) => ({ ...t, watchLinks: [...(t.watchLinks ?? [])] }))
  const amTitel = new Set(kopien.flatMap((t) => t.watchLinks))
  const roheNamen = new Map(filme.flatMap((f) => (f.jw ?? []).map((a) => [providerName(a.anbieter), a.anbieter] as const)))
  ergaenzeCartoonJwWege(kopien, jwForm(filme, false), Infinity)
  return new Map(kopien.flatMap((t) => {
    const neu = t.watchLinks.filter((w) => !amTitel.has(w)).map((w) => ({ ...w, name: wegName(roheNamen.get(w.name)!, w.url) }))
    return neu.length ? [[t.id, neu] as const] : []
  }))
}

/** Hängt die Wege an die Einträge der Synopsen-Gruppen. */
export function ergaenzeFilmWege(eintraege: Record<number, SynopsisEintrag>, titel: Title[]): void {
  const wege = filmWege(titel, mitSerienAngeboten(readJson<Record<string, FilmRoh>>(FILM_DATEI, {}), readJson('data/justwatch-audio.json', {})))
  for (const [id, w] of wege) (eintraege[id] ??= {}).wege = w
  if (wege.size) log(`${wege.size} Filme mit Kauf-, Leih- und Abo-Adressen für das Panel`)
}
