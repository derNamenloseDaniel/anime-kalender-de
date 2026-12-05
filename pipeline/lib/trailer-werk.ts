/**
 * Werk-Prüfung des Trailerbestands: Ein Video, das an Titeln verschiedener Werke hängt, ist an mindestens einem falsch
 * (Kotobuki-Serientrailer an 16 Filmen). Zwei Titel gehören zum selben Werk, wenn sie dieselbe `franchiseId` tragen oder
 * in einer Schreibweise ihr erstes längeres Wort teilen (Lupin-Filme liegen in verschiedenen Franchises). Ein erstes Wort, das im
 * Bestand bei mehr als `MAX_FRANCHISES` Franchises vorkommt (black, dragon, piece), trägt allein kein Werk.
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

/**
 * Höchstzahl verschiedener Franchises, die ein erstes Wort tragen darf und trotzdem ein Werk meint. Gemessen an public/data/titles.json
 * (2927 Titel, 04.12.2026, erstesWort über alle Schreibweisen): lupin 3, beyblade 4, digimon 5 sind ein Werk in mehreren Franchises;
 * ab 6 (mobile, princess, special) nur noch Allerweltswörter, black liegt bei 12, dragon bei 11.
 */
export const MAX_FRANCHISES = 5

/** Erstes Wort einer Schreibweise mit mindestens `MIN_WORT` Buchstaben; Akzente und Makrons (é, ō) fallen auf den Grundbuchstaben (Pokémon -> pokemon), ä/ö/ü/ß bleiben, übrige Zeichen außerhalb a-z0-9 trennen, CJK-Namen haben keins. */
export function erstesWort(name: string): string | null {
  return name.toLowerCase().normalize('NFKD').replace(/(?<![aou])\u0308|[\u0300-\u0307\u0309-\u036f]/g, '').normalize('NFC').replace(/[^a-z0-9äöüß ]+/g, ' ').split(' ').find((w) => w.length >= MIN_WORT) ?? null
}

/** Erste Wörter, die im Bestand bei mehr als `MAX_FRANCHISES` Franchises vorkommen (ein Titel ohne franchiseId zählt als eigenes Franchise). */
export function allgemeineWoerter(bestand: Iterable<WerkTitel>): Set<string> {
  const franchises = new Map<string, Set<string>>()
  for (const t of bestand) {
    for (const w of new Set(animeNamen(t, t.tmdbName).map(erstesWort))) {
      if (w !== null) franchises.set(w, (franchises.get(w) ?? new Set()).add(String(t.franchiseId ?? `t${t.id}`)))
    }
  }
  return new Set([...franchises].filter(([, f]) => f.size > MAX_FRANCHISES).map(([w]) => w))
}

function verwandt(a: WerkTitel, b: WerkTitel, allgemein: ReadonlySet<string>): boolean {
  if (a.franchiseId != null && a.franchiseId === b.franchiseId) return true
  const woerter = new Set(animeNamen(a, a.tmdbName).map(erstesWort).filter(Boolean))
  return animeNamen(b, b.tmdbName).map(erstesWort).some((w) => w !== null && !allgemein.has(w) && woerter.has(w))
}

/** Anzahl zusammenhängender Werke unter den Titeln (Verwandtschaft ist transitiv). */
export function werkAnzahl(titel: WerkTitel[], allgemein: ReadonlySet<string> = new Set()): number {
  const zusammen: WerkTitel[][] = []
  for (const t of titel) {
    const treffer = zusammen.filter((g) => g.some((x) => verwandt(x, t, allgemein)))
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
  const allgemein = allgemeineWoerter(titel.values())
  const nachVideo = new Map<string, WerkTitel[]>()
  for (const [id, e] of Object.entries(trailer)) {
    const t = titel.get(id)
    if (t) nachVideo.set(e.video, [...(nachVideo.get(e.video) ?? []), t])
  }
  return [...nachVideo].filter(([, ts]) => ts.length > 1 && werkAnzahl(ts, allgemein) > 1).map(([video, ts]) => ({ video, ids: ts.map((t) => t.id) }))
}
