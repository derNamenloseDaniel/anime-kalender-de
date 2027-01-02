/**
 * Titelseiten, die der letzte Bau von ihrer Adresse genommen hat (02.01.2027, „Rubble & Crew“: eine zusammengelegte Serie verlor ihre Seite, und
 * niemand merkte, dass die alte Adresse auf die Fehlerseite lief). Verglichen wird mit dem ausgelieferten Stand (`HEAD`); gemeldet wird in der
 * Historie, der Bau hält daran nicht an.
 */
import type { Title } from '../../shared/types.ts'
import { anzeigeName } from '../../shared/titles.ts'
import { istFilmKennung } from '../../shared/film-kennung.ts'
import type { AlteSeite } from './alte-seiten.ts'
import { seitenAdresse } from './alte-seiten.ts'
import type { FilmRoh } from './animationsfilm-roh.ts'
import { verworfenWeil } from './animationsfilm.ts'
import { gekuerzt } from './bestand-fehlt.ts'
import { hatAufnahmeBeleg } from './cartoon-aufnahme.ts'
import type { CartoonEintrag } from './cartoons.ts'

type Seite = Pick<Title, 'id' | 'slug' | 'titleDe' | 'titleEn' | 'titleRomaji'>

export interface Seitenabgang {
  vorher: Seite[]
  jetzt: Seite[]
  /** Kennungen mit Seite oder Panel: der ganze Bestand samt Titeln ohne Synchro, dazu per `zuAk` zusammengelegte. */
  erreichbar: ReadonlySet<number>
  umzug: [number, number][]
  alteSeiten: AlteSeite[]
  akJeTitel: ReadonlyMap<number, number>
  /** Warum ein westlicher Titel zu Recht fehlt; `undefined` heißt: kein bekannter Grund. */
  grund: (id: number) => string | undefined
}

/** Anime, die ganz fehlen, nennt schon `verschwunden` (`bestand-fehlt.ts`) samt Quarantäne. */
export function seitenOhneWeiterleitung({ vorher, jetzt, erreichbar, umzug, alteSeiten, akJeTitel, grund }: Seitenabgang): { auffaellig: string[]; erklaert: string[] } {
  const da = new Set(jetzt.map((t) => seitenAdresse(t, akJeTitel)))
  const gemerkt = new Set(alteSeiten.map(([, adresse]) => adresse))
  const nachfolger = new Map(umzug)
  const auffaellig: string[] = []
  const erklaert: string[] = []
  for (const t of vorher) {
    const adresse = seitenAdresse(t, akJeTitel)
    if (!adresse || da.has(adresse)) continue
    const ziel = erreichbar.has(nachfolger.get(t.id) ?? t.id)
    if (ziel ? gemerkt.has(adresse) : t.id > 0) continue
    const warum = ziel ? undefined : grund(t.id)
    const zeile = `Titelseite ohne Weiterleitung: ${anzeigeName(t)} (/t/${adresse}/)`
    if (warum) erklaert.push(`${zeile} – ${warum}`)
    else auffaellig.push(`${zeile} – ${ziel ? 'der Titel ist noch da, die Adresse fehlt in data/alte-seiten.json' : 'ohne erkennbaren Grund'}`)
  }
  return { auffaellig: gekuerzt(auffaellig), erklaert: gekuerzt(erklaert) }
}

const KEIN_ANIME = { tmdbIds: new Set<number>(), nachName: new Map<string, Title[]>() }

/** Die Aufnahmeregeln an den Rohdaten: gelöscht bei TMDB oder nicht (mehr) belegt. Fehlt der Eintrag auch dort, ist der Grund offen. */
export function abgangsGrund(cartoons: Record<string, CartoonEintrag>, filme: Record<string, FilmRoh>, heute: string): Seitenabgang['grund'] {
  return (id) => {
    if (istFilmKennung(id)) {
      const film = filme[String(id)]
      const grund = film && verworfenWeil(film, KEIN_ANIME, heute)
      return grund && `Film nicht mehr aufgenommen (${grund})`
    }
    const serie = cartoons[String(id)]
    if (!serie || hatAufnahmeBeleg(serie)) return undefined
    return serie.tmdbTot ? 'TMDB hat den Eintrag gelöscht' : 'kein Anbieter, Sender oder Studio mehr'
  }
}
