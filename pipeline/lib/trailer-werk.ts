/**
 * Werk-Prüfung des Trailerbestands: Ein Video, das an Titeln verschiedener Werke hängt, ist an mindestens einem falsch
 * (Kotobuki-Serientrailer an 16 Filmen). Zwei Titel gehören zum selben Werk, wenn sie dieselbe `franchiseId` tragen oder
 * in einer Schreibweise ihr erstes längeres Wort teilen (Lupin-Filme liegen in verschiedenen Franchises).
 */
import { animeNamen } from './trailer-ablehnung.ts'

export interface WerkTitel {
  id: number
  franchiseId?: number | null
  titleDe?: string
  titleEn?: string
  titleRomaji?: string
  tmdbName?: string
}

/** Kürzere Wörter (Artikel, „of“, „no“) tragen kein Werk. */
export const MIN_WORT = 5

/** Erstes Wort einer Schreibweise mit mindestens `MIN_WORT` Buchstaben; Zeichen außerhalb a-z0-9äöüß fallen weg, CJK-Namen haben keins. */
export function erstesWort(name: string): string | null {
  return name.toLowerCase().replace(/[^a-z0-9äöüß ]+/g, ' ').split(' ').find((w) => w.length >= MIN_WORT) ?? null
}

function verwandt(a: WerkTitel, b: WerkTitel): boolean {
  if (a.franchiseId != null && a.franchiseId === b.franchiseId) return true
  const woerter = new Set(animeNamen(a, a.tmdbName).map(erstesWort).filter(Boolean))
  return animeNamen(b, b.tmdbName).map(erstesWort).some((w) => w !== null && woerter.has(w))
}

/** Anzahl zusammenhängender Werke unter den Titeln (Verwandtschaft ist transitiv). */
export function werkAnzahl(titel: WerkTitel[]): number {
  const zusammen: WerkTitel[][] = []
  for (const t of titel) {
    const treffer = zusammen.filter((g) => g.some((x) => verwandt(x, t)))
    const neu = [t, ...treffer.flat()]
    for (const g of treffer) zusammen.splice(zusammen.indexOf(g), 1)
    zusammen.push(neu)
  }
  return zusammen.length
}

export interface WerkVerstoss {
  video: string
  ids: number[]
}

/** Videos, die an mehr als einem Werk hängen. Titel, die der Bestand nicht kennt, urteilen nicht mit. */
export function videosMitFremdemWerk(trailer: Record<string, { video: string }>, titel: ReadonlyMap<string, WerkTitel>): WerkVerstoss[] {
  const nachVideo = new Map<string, WerkTitel[]>()
  for (const [id, e] of Object.entries(trailer)) {
    const t = titel.get(id)
    if (t) nachVideo.set(e.video, [...(nachVideo.get(e.video) ?? []), t])
  }
  return [...nachVideo].filter(([, ts]) => ts.length > 1 && werkAnzahl(ts) > 1).map(([video, ts]) => ({ video, ids: ts.map((t) => t.id) }))
}
