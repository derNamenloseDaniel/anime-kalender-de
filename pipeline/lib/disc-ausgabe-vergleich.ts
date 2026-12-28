/**
 * **Steht diese Disc-Ausgabe schon im Kalender?** (N186, 28.12.2026) Strenger als `discAbgleich` (`disc-uebersicht.ts`), der nur Auskunft gibt: Hier hängt ein
 * neuer Termin daran, und ein doppelter ist schlimmer als keiner. `frei` heißt darum: Jede Disc desselben Titels ist nachweislich eine andere Ausgabe.
 */
import type { Release } from '../../shared/types.ts'
import { titelKern } from './disc-uebersicht.ts'

export interface Ausgabe {
  staffel?: number
  vol?: number
  box?: number
  /** Komplettbox oder Gesamtausgabe: alle Folgen, nie ein einzelner Band. */
  komplett: boolean
}

const zahl = (text: string, muster: RegExp): number | undefined => {
  const m = muster.exec(text)
  return m ? Number(m[1]) : undefined
}

export function ausgabeAus(text: string): Ausgabe {
  const staffel = zahl(text, /\b(?:staffel|season)\s*0*(\d{1,2})\b/i)
  const vol = zahl(text, /\bvol(?:ume)?\.?\s*0*(\d{1,2})\b/i)
  const box = zahl(text, /\bbox\s*0*(\d{1,2})\b/i)
  return { ...(staffel ? { staffel } : {}), ...(vol ? { vol } : {}), ...(box ? { box } : {}), komplett: /komplettbox|gesamtausgabe|komplette serie|complete edition/i.test(text) }
}

export type Vergleich = { art: 'frei' } | { art: 'gedeckt' | 'andererTag' | 'ausgabeUnklar'; mit: Release }

interface Gesucht {
  name: string
  tag: string
  a: Ausgabe
  /** Der zugeordnete Titel; ohne ihn entscheidet allein der Name. */
  titleId?: number
  /** Alle Titel seiner Reihe: Eine Disc am selben Tag bei einem von ihnen kann dieselbe Ausgabe sein, an die falsche Staffel gehängt. */
  reihe?: ReadonlySet<number>
}

const NUMMERIERT = /\b(?:staffel|season|vol(?:ume)?\.?|box)\s*\d{1,2}\b|\b(?:komplettbox|gesamtausgabe)\b/gi

/** Der Name des Werks ohne Klammern, Staffel, Band und Zeichen: „Sailor Moon SuperS – Staffel 4“ und „Sailor Moon Super S“ sind derselbe. */
export const werkName = (name: string): string => name.toLowerCase().replace(/\([^)]*\)/g, ' ').replace(/&/g, 'and').replace(NUMMERIERT, ' ').replace(/[^\p{L}\d]+/gu, '')

/** Gleicher Werkname, oder alle tragenden Wörter des kürzeren Namens stehen im längeren. */
function gleicherName(a: string, b: string): boolean {
  if (werkName(a) === werkName(b)) return werkName(a) !== ''
  const [klein, gross] = [new Set(titelKern(a)), new Set(titelKern(b))].sort((x, y) => x.size - y.size) as [Set<string>, Set<string>]
  return klein.size > 0 && [...klein].every((w) => gross.has(w))
}

const verschieden = (x: number | undefined, y: number | undefined): boolean => x !== undefined && y !== undefined && x !== y

/** Ist `r` sicher eine andere Ausgabe: andere Staffel, anderer Band, oder ein einzelner Band neben der Gesamtausgabe? */
function andereAusgabe(a: Ausgabe, b: Ausgabe): boolean {
  if (verschieden(a.staffel, b.staffel) || verschieden(a.vol, b.vol) || verschieden(a.box, b.box)) return true
  const band = (x: Ausgabe): boolean => x.vol !== undefined || x.box !== undefined
  return (band(a) && !band(b) && b.komplett) || (band(b) && !band(a) && a.komplett)
}

/** Dieselbe Ausgabe: gleiche Nummern, oder beide ohne Nummer. */
const gleicheAusgabe = (a: Ausgabe, b: Ausgabe): boolean => a.vol === b.vol && a.box === b.box && (a.staffel ?? 1) === (b.staffel ?? 1)

export function vergleicheAusgabe(g: Gesucht, discs: readonly Release[]): Vergleich {
  const kandidaten = discs
    .filter((r) => (g.titleId !== undefined && r.titleId === g.titleId) || gleicherName(g.name, r.name) || (r.edition !== undefined && gleicherName(g.name, `${r.name} ${r.edition}`)))
    .map((r) => ({ r, b: ausgabeAus(`${r.name} ${r.edition ?? ''}`) }))
    .filter(({ b }) => !andereAusgabe(g.a, b))
  const amTag = kandidaten.find(({ r }) => r.schedule.firstEpisodeDate === g.tag)
  if (amTag) return { art: 'gedeckt', mit: amTag.r }
  const gleich = kandidaten.find(({ b }) => gleicheAusgabe(g.a, b))
  if (gleich) return { art: 'andererTag', mit: gleich.r }
  const unklar = kandidaten[0]?.r ?? discs.find((r) => g.reihe?.has(r.titleId) && r.schedule.firstEpisodeDate === g.tag && !andereAusgabe(g.a, ausgabeAus(`${r.name} ${r.edition ?? ''}`)))
  return unklar ? { art: 'ausgabeUnklar', mit: unklar } : { art: 'frei' }
}
