/**
 * **Der Anbieter schneidet eine Serie von uns in mehrere Staffeln** (Prime „Naruto“ 1–9, Disney+ „Bleach“ 1–16).
 *
 * Seine Staffelliste S1…Sk steht nicht in einer Meldung, sondern verteilt über alle Meldungen derselben Adresse. Sie wird
 * der Reihe nach in unsere Titel der Reihe gelegt; daraus folgt je Anbieter-Staffel der Titel und der Versatz seiner
 * Folgennummern. Eine falsche Staffel ist schlimmer als eine offene: Bei Lücke, unbekannter oder widersprüchlicher Größe,
 * oder wenn die Liste nicht in unseren Titeln aufgeht, kommt `null`. Behauptet wird nur Gemeldetes, je Anbieter-Staffel für sich.
 */
import { bildeBereiche, type Folgenbereich } from './folgenbereiche.ts'
import type { DisneyStaffel } from './disney-gesamtnummer.ts'
import { adressKern } from './dub-confirmed.ts'
import { leseAnbieterStaffeln } from './staffelsumme-gruppe.ts'
import { gemischteTeilladung } from './teilladung.ts'

/**
 * Die zwei belegten Abweichungen um eine Folge, sonst zählt nur die genaue Summe:
 * eine einzige Anbieter-Staffel ist eine länger als der Titel (Sekirei: Pure Engagement, Prime zählt Folge 0 mit),
 * oder eine Staffel ist eine kürzer als unsere gemessene (Avatar Buch 2: 19 zu 20).
 */
export const REIHE_TOLERANZ = 1

export interface ReiheMeldung {
  befund: string
  folge_nr: number | null
  folgen: number | null
  staffel: number | null
  staffeln: string | null
  notiz: string | null
  gemeldet_am: string
}

export interface KettenTitel {
  id: number
  folgen: number | undefined
  /** Eigene Staffelgrößen (Cartoons): gelten vor der Zählung des Anbieters. */
  schnitt?: number[]
}

interface Lage {
  nr: number
  id: number
  /** Folgen unseres Titels vor dieser Anbieter-Staffel. */
  versatz: number
  /** Wie viele Folgen der Anbieter-Staffel in den Titel reichen. */
  laenge: number
  /** Die Anbieter-Staffel ist länger als der Titel. */
  gekappt?: boolean
}

export interface ReiheUrteil {
  id: number
  /** Durchlaufende Zählung des Titels, wie `dubRanges`. */
  bereiche: Folgenbereich[]
  widersprueche: number[]
  /** Gemessene eigene Staffeln eines Cartoons (`staffelnGemessen`). */
  staffeln: number[]
  /** Wie viele Anbieter-Staffeln der Titel trägt. */
  teile: number
  /** Ein Folgetitel der Reihe: Sein Beleg steht an der gelesenen Seite, nicht an der Auftragsadresse. */
  eigeneSeite?: boolean
  offen: never[]
}

const kanal = (m: ReiheMeldung): boolean => /Kanal-Titel/.test(m.notiz ?? '')
const seite = (m: ReiheMeldung): string => /Amazon-Seite ([A-Z0-9]{10,26})/.exec(m.notiz ?? '')?.[1] ?? ''
/** Eine Aussage zur ganzen Staffel, bei der die Seite nicht alles geladen hatte („nur 28 von 29“): Gesamtzahl, sonst `null`. */
const teilVon = (m: ReiheMeldung): number | null => {
  const t = /nur (\d+) von (\d+) Folgen geladen/.exec(m.notiz ?? '')
  return t && Number(t[1]) < Number(t[2]) ? Number(t[2]) : null
}
const nurTeilVon = (m: ReiheMeldung): number | null => (m.folge_nr == null ? teilVon(m) : null)

/** Disney+ nennt die Liste in jeder Meldung; `gesamt: null` heißt, die Seite nannte die Größe nicht sicher. */
function ausListe(zeilen: readonly ReiheMeldung[]): number[] | null | undefined {
  const liste = leseAnbieterStaffeln([...zeilen].sort((a, b) => a.gemeldet_am.localeCompare(b.gemeldet_am))) as DisneyStaffel[] | undefined
  if (!liste) return undefined
  const sortiert = [...liste].sort((a, b) => a.seq - b.seq)
  const groessen = sortiert.map((s) => (s.gesamt === undefined ? s.folgen : (s.gesamt ?? 0)))
  return sortiert.every((s, i) => s.seq === i + 1) && groessen.every((g) => g > 0) ? groessen : null
}

/** Größe einer Staffel: höchste Angabe je Seite (Prime meldet teils je Folge `folgen: 1`); zwei Seiten müssen dasselbe sagen. */
export function groesseDerStaffel(zeilen: readonly ReiheMeldung[]): number | null {
  const jeSeite = new Map<string, number>()
  for (const m of zeilen) {
    if (m.befund === 'weg') continue
    jeSeite.set(seite(m), Math.max(jeSeite.get(seite(m)) ?? 0, nurTeilVon(m) ?? m.folgen ?? 0, m.folge_nr ?? 0))
  }
  const groessen = new Set(jeSeite.values())
  return groessen.size === 1 ? [...groessen][0]! || null : null
}

/** Die Größen S1…Sk, lückenlos ab 1; sonst `null`. */
export function staffelGroessen(zeilen: readonly ReiheMeldung[]): number[] | null {
  const liste = ausListe(zeilen)
  if (liste !== undefined) return liste
  const nummern = [...new Set(zeilen.map((m) => m.staffel).filter((n): n is number => typeof n === 'number' && n >= 1))].sort((a, b) => a - b)
  if (!nummern.length || nummern.some((n, i) => n !== i + 1)) return null
  const groessen = nummern.map((n) => groesseDerStaffel(zeilen.filter((m) => m.staffel === n)))
  return groessen.every((g): g is number => g !== null) ? (groessen as number[]) : null
}

/** Cartoon mit eigenen Staffeln: passen Zahl und Größen, zählen unsere Grenzen. Sonst nur bei exakter Summe. */
function nachEigenemSchnitt(lage: Lage[], groessen: number[], titel: KettenTitel): Lage[] | null {
  const genau = lage.reduce((n, l) => n + groessen[l.nr - 1]!, 0) === titel.folgen
  if (!titel.schnitt?.length) return lage
  const fehlt = (l: Lage, i: number): number => titel.schnitt![i]! - groessen[l.nr - 1]!
  const passt = lage.length === titel.schnitt.length && lage.every((l, i) => fehlt(l, i) >= 0 && fehlt(l, i) <= REIHE_TOLERANZ)
  if (!passt) return genau ? lage : null
  let davor = 0
  return lage.map((l, i) => {
    const versatz = davor
    davor += titel.schnitt![i]!
    return { ...l, versatz, laenge: groessen[l.nr - 1]! }
  })
}

/** Jede Anbieter-Staffel liegt ganz in einem Titel, jeder berührte Titel geht auf; sonst `null`. */
export function legeAus(groessen: number[], kette: readonly KettenTitel[]): Lage[] | null {
  const jeTitel: Lage[][] = []
  let i = 0
  let gefuellt = 0
  for (const [index, groesse] of groessen.entries()) {
    const titel = kette[i]
    /* Länger als der Titel darf nur eine Staffel sein, die ihn allein füllt. */
    const zuviel = gefuellt === 0 ? REIHE_TOLERANZ : 0
    if (!titel?.folgen || gefuellt + groesse > titel.folgen + zuviel) return null
    jeTitel[i] ??= []
    const laenge = Math.min(groesse, titel.folgen - gefuellt)
    jeTitel[i]!.push({ nr: index + 1, id: titel.id, versatz: gefuellt, laenge, ...(laenge < groesse ? { gekappt: true } : {}) })
    gefuellt += groesse
    if (gefuellt >= titel.folgen - (titel.schnitt ? REIHE_TOLERANZ : 0)) {
      i++
      gefuellt = 0
    }
  }
  if (gefuellt !== 0) return null
  const aus = jeTitel.map((lage, n) => nachEigenemSchnitt(lage, groessen, kette[n]!))
  return aus.every((l): l is Lage[] => l !== null) ? aus.flat() : null
}

/** Die Befunde einer Anbieter-Staffel in der Zählung unseres Titels: je Folge gemeldet, sonst die jüngste Aussage zur ganzen Staffel. */
function bereicheDerLage(zeilen: readonly ReiheMeldung[], l: Lage, eigeneGrenzen: boolean): { bereiche: Folgenbereich[]; widersprueche: number[] } {
  const eigene = zeilen.filter((m) => m.staffel === l.nr && m.befund !== 'weg').sort((a, b) => a.gemeldet_am.localeCompare(b.gemeldet_am))
  const jeFolge = eigene.filter((m) => m.folge_nr != null && m.folge_nr <= l.laenge)
  /* Teilladung „26 von 36“: Ob die geladenen Stellen unsere Folgen 1–26 sind, tragen nur eigene Staffelgrenzen. */
  /* Eine Folge zu viel: Welche Stelle die zusätzliche ist, weiß die Meldung nicht. Bei zwei Befunden verschöbe sich das Nein. */
  if (l.gekappt && new Set(eigene.map((m) => m.befund)).size > 1) return { bereiche: [], widersprueche: [] }
  if (jeFolge.length && !eigeneGrenzen && jeFolge.some((m) => teilVon(m) !== null)) return { bereiche: [], widersprueche: [] }
  if (jeFolge.length) {
    const { bereiche, widersprueche } = bildeBereiche(jeFolge.map((m) => ({ folge: l.versatz + m.folge_nr!, dub: m.befund === 'dub' })))
    /* Die Lücke bleibt offen: Der Bereich endet vor ihr, niemand schließt sie. */
    return { bereiche: gemischteTeilladung(jeFolge.map((m) => m.notiz), bereiche) ? bereiche.filter((b) => b.dub) : bereiche, widersprueche }
  }
  /* Welche Folge ungeprüft blieb, weiß niemand: Aus einer Teilladung folgt nichts. */
  const ganze = eigene.filter((m) => m.folge_nr == null && nurTeilVon(m) === null)
  /* Zwei Ausgaben, zwei Tonspuren: Welche die Serie führt, ist offen. */
  const jeSeite = new Set(new Map(ganze.map((m) => [seite(m), m.befund])).values())
  const ganz = jeSeite.size === 1 ? ganze.at(-1)! : undefined
  if (!ganz) return { bereiche: [], widersprueche: [] }
  return { bereiche: [{ von: l.versatz + 1, bis: l.versatz + l.laenge, dub: ganz.befund === 'dub', belegt: [] }], widersprueche: [] }
}

/** Schließt ein Bereich lückenlos an den vorigen an und sagt dasselbe, ist es einer. */
function haengeAn(bereiche: Folgenbereich[], neu: Folgenbereich): void {
  const davor = bereiche.at(-1)
  if (davor && davor.dub === neu.dub && davor.bis + 1 === neu.von) {
    davor.bis = neu.bis
    davor.belegt.push(...neu.belegt)
  } else bereiche.push(neu)
}

/**
 * Der Titel, in dem Anbieter-Staffel `staffelNr` liegt, mit allen gemeldeten Bereichen seiner Staffeln.
 * `alle`: jede Meldung der Adresse, auch abgehakte. Aussagen zählen nur aus Meldungen derselben Art wie `gruppe`
 * (Kanal oder nicht): Ein Kanal-Angebot belegt nichts und darf die übrigen Staffeln nicht mitziehen.
 */
export function ordneUeberAnbieterstaffeln({ gruppe, alle, kette, staffelNr }: {
  gruppe: readonly ReiheMeldung[]
  alle: readonly ReiheMeldung[]
  kette: readonly KettenTitel[]
  staffelNr: number
}): ReiheUrteil | null {
  if (gruppe.some((m) => m.befund === 'weg')) return null
  const zeilen = [...alle, ...gruppe]
  const groessen = staffelGroessen(zeilen)
  const lage = groessen && legeAus(groessen, kette)
  const ziel = lage?.find((l) => l.nr === staffelNr)
  if (!lage || !ziel) return null
  const art = gruppe.some(kanal)
  const gleiche = zeilen.filter((m) => kanal(m) === art)
  const imTitel = lage.filter((x) => x.id === ziel.id)
  const aus: ReiheUrteil = { id: ziel.id, bereiche: [], widersprueche: [], staffeln: [], teile: imTitel.length, offen: [] }
  const titel = kette.find((t) => t.id === ziel.id)!
  for (const [index, l] of imTitel.entries()) {
    const teil = bereicheDerLage(gleiche, l, Boolean(titel.schnitt))
    if (l.nr === staffelNr && !teil.bereiche.length) return null
    for (const b of teil.bereiche) haengeAn(aus.bereiche, b)
    aus.widersprueche.push(...teil.widersprueche)
    if (titel.schnitt && teil.bereiche.length) aus.staffeln.push(index + 1)
  }
  return aus
}

/**
 * Darf das Urteil an den Titel? Kein bestehender Beleg wird verschoben:
 * - 'schon': Dort steht ein Ja für den ganzen Titel, und die Liste sagt nichts dagegen. Nichts zu schreiben.
 * - 'offen': Bereiche mit einem Nein träfen auf dieses Ja, oder ein Folgetitel hat den Anbieter schon an anderer Adresse.
 * - 'frei': schreiben.
 */
export function vorhandenerBeleg(
  belege: readonly { anilistId?: number; platform?: string; url?: string; dub?: boolean; dubRanges?: unknown[] }[],
  { id, plattform, url, bereiche, folgetitel }: { id: number; plattform: string; url: string; bereiche: readonly Folgenbereich[]; folgetitel: boolean },
): 'frei' | 'schon' | 'offen' {
  const eigene = belege.filter((c) => c.anilistId === id && c.platform === plattform)
  /* Maßgeblich ist der Beleg an dieser Adresse; erst ohne ihn der für die ganze Plattform (Bleach: dort stehen schon Bereiche). */
  const anAdresse = eigene.filter((c) => c.url && adressKern(c.url) === adressKern(url))
  if (folgetitel && !anAdresse.length && eigene.length) return 'offen'
  const massgeblich = anAdresse.length ? anAdresse : eigene.filter((c) => !c.url)
  if (!massgeblich.some((c) => c.dub === true) || massgeblich.some((c) => c.dubRanges?.length)) return 'frei'
  return bereiche.some((b) => !b.dub) ? 'offen' : 'schon'
}
