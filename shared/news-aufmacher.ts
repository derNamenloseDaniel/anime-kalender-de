import { NEWS_TAGE } from './news-fenster.ts'
import { addDays, diffDays } from './time.ts'
import type { NewsEintrag, NewsMeldung } from './types.ts'

/**
 * **Was auf der News-Seite groß steht** (Daniel, 27.12.2026: „such einzelne aus der masse raus die hervorgehoben werden“). Reine Rechnung aus den Meldungen und dem
 * Tag, damit Ansicht und Vorladen des größten Bilds (`tools/vite-vorladen-bilder.ts`) dieselbe Auswahl treffen.
 */
export interface Aufmacher {
  e: NewsEintrag
  /** Die Meldung, um die es auf der Kachel geht. */
  m: NewsMeldung
  /** Tage bis zum Termin; fehlt, wenn der Titel schon zu sehen ist. */
  tage?: number
}

export const AUFMACHER_ZAHL = 4
/** Weiter entfernte Termine sind noch keine Vorfreude. */
const HORIZONT_TAGE = 400
/** So lange gilt „jetzt da“ als frisch. */
const FRISCH_TAGE = 7
/** Höchstens so viele Kacheln derselben Rubrik (Kino, Stream, TV). */
const JE_RUBRIK = 2

/** Eine Meldung, die gilt und deren Termin eine Quelle nennt. Ein Start nur mit Untertiteln zählt nur mit angekündigter Synchro. */
export const meldungGilt = (m: NewsMeldung): boolean => !m.zurueckgezogen && !m.ersetzt && !m.geschaetzt && (!m.omu || m.omu === 'synchro-angekuendigt')

const WERT: Partial<Record<NewsMeldung['art'], number>> = { offiziell: 40, kino: 35, disc: 10, aktion: 10, folgen: 8 }

/** Wie neu die Nachricht ist: die erste deutsche Fassung vor dem Kinostart vor dem nächsten Anbieter vor Disc und Folgen. */
export function artWert(m: NewsMeldung): number {
  if (m.art === 'neu') return m.weiterer || m.frueher ? 15 : 50
  if (m.art !== 'angekuendigt') return WERT[m.art] ?? 5
  if (m.platform === 'tv') return m.premiere ? 40 : 10
  return m.weiterer ? 20 : 45
}

/** Der Rang eines Eintrags unter den anderen seines Tages; ist alles daran zurückgezogen, 0. */
export const newsWert = (e: NewsEintrag): number =>
  e.meldungen.every((m) => m.zurueckgezogen) ? 0 : (e.beliebt ?? 0) + Math.max(0, ...e.meldungen.map((m) => (meldungGilt(m) ? artWert(m) : 0)))

const rubrik = (m: NewsMeldung): string => (m.art === 'kino' ? 'kino' : m.platform === 'tv' ? 'tv' : 'stream')

interface Kandidat extends Aufmacher {
  wert: number
}

/** Vorfreude (Termin steht bevor) oder frisch da; alles andere wird nie groß gezeigt. */
function kandidat(e: NewsEintrag, m: NewsMeldung, heute: string): Kandidat | undefined {
  if (!meldungGilt(m)) return undefined
  const alter = Math.max(0, diffDays(e.am.slice(0, 10), heute))
  const grund = (e.beliebt ?? 0) + artWert(m) - alter
  if (m.art === 'neu') return alter <= FRISCH_TAGE ? { e, m, wert: grund } : undefined
  if ((m.art !== 'angekuendigt' && m.art !== 'kino') || !m.datum || m.datum.length < 10) return undefined
  const tage = diffDays(heute, m.datum.slice(0, 10))
  if (tage < 0 || tage > HORIZONT_TAGE) return undefined
  return { e, m, tage, wert: grund + Math.max(0, 15 - tage / 12) }
}

/**
 * Die großen Kacheln, die wichtigste zuerst: je Titel eine, höchstens `JE_RUBRIK` aus Kino, Stream und TV. Ohne `beliebt` (alter Stand der Daten) keine.
 * `weg`: Titel, die ausgeblendet sind (Ecchi).
 */
export function aufmacherAus(news: readonly NewsEintrag[], heute: string, weg: (titelId: number) => boolean = () => false): Aufmacher[] {
  const ab = addDays(heute, -NEWS_TAGE)
  const alle = news
    .filter((e) => e.am >= ab && e.beliebt !== undefined && !weg(e.titelId))
    .flatMap((e) => e.meldungen.flatMap((m) => kandidat(e, m, heute) ?? []))
    .sort((a, b) => b.wert - a.wert || a.e.titel.localeCompare(b.e.titel, 'de') || b.e.am.localeCompare(a.e.am))
  const titel = new Set<number>()
  const jeRubrik = new Map<string, number>()
  const gewaehlt: Aufmacher[] = []
  for (const { e, m, tage } of alle) {
    const r = rubrik(m)
    if (titel.has(e.titelId) || (jeRubrik.get(r) ?? 0) >= JE_RUBRIK) continue
    titel.add(e.titelId)
    jeRubrik.set(r, (jeRubrik.get(r) ?? 0) + 1)
    gewaehlt.push({ e, m, ...(tage === undefined ? {} : { tage }) })
    if (gewaehlt.length === AUFMACHER_ZAHL) break
  }
  return gewaehlt
}

/** Ab diesem Rang bekommt ein Tag ein großes Bild. */
const GESICHT_AB = 50

/** Das Gesicht jedes Tages: der wichtigste Eintrag mit Banner. Jeder Titel nur einmal, der jüngste Tag zuerst; `schonGross` steht schon ganz oben. */
export function gesichterJeTag(tage: readonly (readonly [string, NewsEintrag[]])[], schonGross: ReadonlySet<number>): Map<string, NewsEintrag> {
  const vergeben = new Set(schonGross)
  const gesichter = new Map<string, NewsEintrag>()
  for (const [tag, alle] of tage) {
    const e = [...alle].sort((a, b) => newsWert(b) - newsWert(a)).find((x) => x.banner && newsWert(x) >= GESICHT_AB && !vergeben.has(x.titelId))
    if (!e) continue
    vergeben.add(e.titelId)
    gesichter.set(tag, e)
  }
  return gesichter
}
