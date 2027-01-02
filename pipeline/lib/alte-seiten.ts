/**
 * **Gedächtnis der Titelseiten, die es unter ihrer Adresse nicht mehr gibt** (`data/alte-seiten.json`, 02.01.2027): `[Kennung, Adresse unter /t/]`.
 * Der Bau ergänzt es selbst, sobald ein Titel die Adresse wechselt (TMDB nennt ihn anders), seine Seite verliert oder ganz fehlt. Ob und wohin die
 * Adresse führt, entscheidet erst der Seitenbau (`alteSeitenAdressen`); ein Titel, der wirklich weg ist, bekommt nichts.
 * Kennung wie in `public/data`: AniList bei Anime, negativ bei westlichen Titeln.
 */
import type { Title } from '../../shared/types.ts'
import type { AkVon, KennungsZeile } from './ausgabe-kennung.ts'
import type { AlteAdresse } from './seiten-umleitungen.ts'
import { log, readJson, writeJson } from './util.ts'

export const ALTE_SEITEN_DATEI = 'data/alte-seiten.json'

export type AlteSeite = [id: number, adresse: string]

type MitSeite = Pick<Title, 'id' | 'slug'>

export const ladeAlteSeiten = (): AlteSeite[] => readJson<AlteSeite[]>(ALTE_SEITEN_DATEI, [])

/** AniList-Kennung → unsere Kennung, unter der die Seite stand; auch bei einem zusammengeführten Titel die eigene, nicht die des Nachfolgers. */
export const ladeEigeneAk = (): Map<number, number> => new Map(readJson<{ titel: KennungsZeile[] }>('data/kennungen.json', { titel: [] }).titel.map((z) => [z[1], z[0]]))

/** Die Adresse der Titelseite: unsere Kennung bei Anime, der Name bei westlichen Titeln; ohne `slug` keine Seite (`build-share-pages.ts`). */
export function seitenAdresse(t: MitSeite, akJeTitel: ReadonlyMap<number, number>): string | undefined {
  if (!t.slug) return undefined
  return t.id < 0 ? t.slug : akJeTitel.get(t.id)?.toString()
}

/** Die Adressen aus `vorher`, die `jetzt` keine Seite mehr trägt und die noch nicht im Gedächtnis stehen. */
export function verlasseneSeiten(vorher: MitSeite[], jetzt: MitSeite[], bekannt: AlteSeite[], akJeTitel: ReadonlyMap<number, number>): AlteSeite[] {
  const da = new Set([...jetzt.map((t) => seitenAdresse(t, akJeTitel)), ...bekannt.map(([, adresse]) => adresse)])
  return vorher.flatMap((t): AlteSeite[] => {
    const adresse = seitenAdresse(t, akJeTitel)
    return adresse && !da.has(adresse) ? [[t.id, adresse]] : []
  })
}

export function merkeAlteSeiten(vorher: MitSeite[], jetzt: MitSeite[]): void {
  const bekannt = ladeAlteSeiten()
  const neue = verlasseneSeiten(vorher, jetzt, bekannt, ladeEigeneAk())
  if (!neue.length) return
  writeJson(ALTE_SEITEN_DATEI, [...bekannt, ...neue])
  log(`${neue.length} Titelseiten unter ihrer alten Adresse verlassen: ${neue.slice(0, 10).map(([, adresse]) => adresse).join(', ')}`)
}

/**
 * Verlassene Titelseiten mit dem Titel, der heute dort stünde: er selbst, sein Nachfolger aus dem Umzug oder die zusammengeführte
 * Kennung. Ist der nicht im Bestand (`imBestand`, unsere Kennungen, samt Titeln ohne Synchro), gibt es kein Ziel; die Adresse führt über `404.html` zur Startseite.
 */
export function alteSeitenAdressen(
  seiten: AlteSeite[],
  q: { umzug: [number, number][]; akVon: AkVon; imBestand: ReadonlySet<number>; westlicheSeiten: ReadonlyMap<number, string> },
): AlteAdresse[] {
  const nachfolger = new Map(q.umzug)
  return seiten.flatMap(([id, von]) => {
    const ak = q.akVon(nachfolger.get(id) ?? id)
    return q.imBestand.has(ak) ? [{ von, ak, adresse: q.westlicheSeiten.get(ak) ?? String(ak) }] : []
  })
}
