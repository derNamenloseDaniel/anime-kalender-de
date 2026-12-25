/**
 * **Eine Netflix-Meldung ohne Staffel darf nicht geraten werden** (25.12.2026).
 *
 * Netflix lieferte der Erweiterung keine Staffelliste mehr: 547 Folgen kamen mit `staffel: null` an, viele mit der Titelkennung
 * der falschen Staffel (My Hero Academia 1–170 alle an Season 7, Blue Box 1 und 2 an Staffel 2). Führt Netflix laut Liste oder
 * wir laut Bestand an der Adresse mehr als eine Staffel, zählt weder die Folgennummer noch die mitgeschickte Kennung.
 * Erlaubt bleiben der Folgentitel (`folgentitel-anker.ts`, eindeutig) und eine Staffel, die eine frühere Meldung derselben
 * Folgenkennung genannt hat (`netflix-folgen-staffel.ts`). Alles andere bleibt liegen und wird je Adresse gemeldet.
 *
 * Ausnahme: eine durchgezählte Reihe mit genau einem Titel an der Adresse (One Piece) zählt weiter über die Nummer.
 */
import { netflixTitelAdresse } from './netflix-adresse.ts'
import { warn } from './util.ts'
import { folgeUeberTitel } from './folgentitel-anker.ts'
import { reiheJeTitel, staffelNummern, type Reiheneintrag } from './staffel-nummern.ts'
import type { StaffelIndex } from './netflix-folgen-staffel.ts'

export interface RiegelTitel {
  id: number
  titleDe?: string
  titleEn?: string
  titleRomaji?: string
  format?: string
  episodes?: number | null
  franchiseId?: number
  streams?: Array<{ url: string; seite?: string }>
}

export interface RiegelZeile {
  plattform: string
  url: string
  staffel: number | null | undefined
  folgeNr: number | null | undefined
  gti: string | null | undefined
  folgentitel: string | null | undefined
  titelId: number | null | undefined
  /** Die Staffelliste der Meldung als JSON-Text, wenn sie eine trug. */
  staffeln?: string | null
}

export type Urteil =
  | { art: 'frei' }
  | { art: 'folgentitel'; id: number; nr: number }
  /* `folgen`: wie viele Folgen Netflix' Liste in dieser Staffel führt; der Folgenzahl-Wächter braucht sie. */
  | { art: 'kennung'; staffel: number; folgen?: number }
  | { art: 'zurueck' }

type AnbieterListen = Record<string, unknown>
type Staffel = {
  seq: number
  erste?: number | null
  folgen?: number
}

const KEINE_STAFFEL = new Set(['MOVIE', 'SPECIAL', 'MUSIC', 'TV_SHORT', 'OVA'])

const kennungDer = (url: string): string | null => /netflix\.com\/(?:[a-z-]+\/)?title\/(\d+)/i.exec(netflixTitelAdresse(url))?.[1] ?? null

function liste(text: string | null | undefined): Staffel[] {
  if (!text) return []
  try {
    const roh = JSON.parse(text) as unknown
    return Array.isArray(roh) ? (roh as Staffel[]).filter((s) => Number.isInteger(s?.seq)) : []
  } catch (fehler) {
    warn(`Netflix ohne Staffel: Staffelliste einer Meldung unlesbar (${String(fehler)})`)
    return []
  }
}

/** Zählt die Liste durch: je Staffel beginnt die Zählung höher als in der davor. */
function zaehltDurch(staffeln: Staffel[]): boolean {
  const nach = [...staffeln].sort((a, b) => a.seq - b.seq)
  return nach.length > 1 && nach.every((s, i) => i === 0 || (s.erste ?? 1) > (nach[i - 1]!.erste ?? 1))
}

export interface Riegel {
  beurteile: (z: RiegelZeile) => Urteil
  /** Unser Name des ersten Titels an der Adresse, für Meldungen ohne Seriennamen. */
  nameDer: (url: string) => string | undefined
}

export interface RiegelDaten {
  titles: RiegelTitel[]
  anbieter: AnbieterListen
  reihen: Record<string, Reiheneintrag[]>
  index: StaffelIndex
  /** Nur für Zusicherungen: eigener Folgentitel-Anker statt der Dateien unter `data/`. */
  anker?: (titel: string | null | undefined, ids: number[]) => { id: number; nr: number } | null
}

/** Die Ausnahme gilt nur, wenn der eine Titel alle Folgen der Netflix-Liste tragen kann (Vigilantes: 13 gegen 13 + 13). */
function fasst(titel: RiegelTitel, netflix: Staffel[]): boolean {
  return !titel.episodes || netflix.reduce((summe, s) => summe + (s.folgen ?? 0), 0) <= titel.episodes
}

export function baueRiegel({ titles, anbieter, reihen, index, anker = folgeUeberTitel }: RiegelDaten): Riegel {
  const jeAdresse = new Map<string, RiegelTitel[]>()
  const jeReihe = new Map<number, RiegelTitel[]>()
  const nachId = new Map(titles.map((t) => [t.id, t]))
  for (const t of titles) {
    if (t.franchiseId != null) jeReihe.set(t.franchiseId, [...(jeReihe.get(t.franchiseId) ?? []), t])
    for (const k of new Set((t.streams ?? []).flatMap((s) => [s.url, s.seite]).map((u) => (u ? kennungDer(u) : null)))) {
      if (k) jeAdresse.set(k, [...(jeAdresse.get(k) ?? []), t])
    }
  }
  const reiheVon = reiheJeTitel(reihen)
  const staffelVon = (id: number) => (reiheVon.get(id) ? staffelNummern(reiheVon.get(id)!).get(id) : undefined)
  const serie = (t: RiegelTitel) => !KEINE_STAFFEL.has(String(t.format ?? ''))

  return {
    nameDer(url) {
      const k = kennungDer(url)
      const t = k ? jeAdresse.get(k)?.[0] : undefined
      return t?.titleDe ?? t?.titleEn
    },
    beurteile(z) {
      if (z.plattform !== 'netflix' || z.staffel || !z.folgeNr || z.folgeNr < 1) return { art: 'frei' }
      const kennung = kennungDer(z.url)
      const an = (kennung ? (jeAdresse.get(kennung) ?? []) : []).filter(serie)
      const gemeldet = z.titelId ? nachId.get(z.titelId) : undefined
      const kandidaten = new Map<number, RiegelTitel>()
      for (const t of gemeldet ? [...an, gemeldet] : an) {
        kandidaten.set(t.id, t)
        for (const g of (t.franchiseId != null ? jeReihe.get(t.franchiseId) : undefined) ?? []) if (serie(g)) kandidaten.set(g.id, g)
      }
      const bekannt = (kennung ? (anbieter[kennung] as { staffeln?: Staffel[] } | undefined)?.staffeln : undefined) ?? []
      const netflix = [...new Map([...bekannt, ...liste(z.staffeln)].map((s) => [s.seq, s])).values()]
      if (netflix.length <= 1 && kandidaten.size <= 1) return { art: 'frei' }
      if (an.length === 1 && zaehltDurch(netflix) && fasst(an[0]!, netflix)) return { art: 'frei' }

      const frueher = z.gti ? index[z.gti] : undefined
      const treffer = anker(z.folgentitel, [...kandidaten.keys()])
      if (treffer) {
        /* Nennt die frühere Meldung eine andere Staffel als der Titel, ist eines von beidem falsch: liegen lassen. */
        const nr = staffelVon(treffer.id)
        return frueher && nr !== undefined && nr !== frueher ? { art: 'zurueck' } : { art: 'folgentitel', ...treffer }
      }
      return frueher ? { art: 'kennung', staffel: frueher, folgen: netflix.find((s) => s.seq === frueher)?.folgen } : { art: 'zurueck' }
    },
  }
}
