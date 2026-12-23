import { addDays, berlinToUtc } from '@shared/time.ts'
import { FAELLIG_HOECHSTENS_MS, istAusgeblieben } from '@shared/termin-zustand.ts'
import { anbieterName, type ReleaseEvent } from '@shared/types.ts'
import { gezaehlteFolgen, zaehltSchon } from './gesehen.ts'

/**
 * **Einordnung des Reiters „Verpasst?“** (Daniel, 07.12.2026): Favoriten mit Erschienenem, das noch nicht gesehen ist.
 *
 * - Gezählt wird wie bei „gesehen bis“ (`gezaehlteFolgen`, `zaehltSchon`): Stream-Folgen ab ihrem Termin in Berlin, eine ohne Sichtung erst wie im Kasten.
 *   Ein leeres „gesehen bis“ heißt hier 0 gesehen; vor Folge 1 lässt sich nichts eintragen.
 * - `einmal`: alle ungesehenen Folgen kamen an einem Tag (eine Folge, eine Doppelfolge, ein Katalog-Release);
 *   `mehrmals`: an mehreren Tagen. Je Folge zählt ihr erster Tag, ein zweiter Anbieter macht keinen zweiten Termin.
 * - Hat ein Titel Ungesehenes im Stream, steht er dort, auch wenn er zugleich im Fernsehen läuft: Nur der Stream hat
 *   die Folgennummern von „gesehen bis“. Sonst `kino` (Kinostart, noch nichts als gesehen eingetragen), sonst `tvHandel`
 *   (Fernsehen oder Disc, nur für Titel ohne Stream-Folge; deren Nummer ist dann die Folge im Fernsehen, ohne Nummer 1).
 */
export type VerpasstBereich = 'einmal' | 'mehrmals' | 'kino' | 'tvHandel'

export const VERPASST_BEREICHE: readonly VerpasstBereich[] = ['einmal', 'mehrmals', 'kino', 'tvHandel']

export interface VerpasstEintrag {
  titelId: number
  bereich: VerpasstBereich
  /** Ungesehene Stream-Folgen von–bis; fehlt bei Kino, Fernsehen und Handel. */
  folgen?: [von: number, bis: number]
  /** Wie viele Stream-Folgen offen sind, gezählt (nicht `bis - von + 1`: Lücken in der Nummerierung zählen nicht mit); fehlt wie `folgen`. */
  anzahl?: number
  /** Je Erscheinungstag ein Termin, ältester zuerst. */
  tage: ReleaseEvent[]
  /** Wo das Ungesehene erschien (Anbieter, Sender, „DVD / Blu-ray“). */
  wo: string[]
  /** Dieser Stand von „gesehen bis“ heißt: alles gesehen. */
  allesGesehen: number
  /** Der Nutzer hat schon Folgen gesehen (`gesehen bis` über 0): Sortierschlüssel a) von `vergleicheVerpasst`, damit nicht eine zweite Abfrage in der Ansicht nötig ist. */
  angefangen: boolean
}

interface Sammlung {
  /** Folge → erster Termin, an dem sie im Stream erschien. */
  ersterTermin: Map<number, ReleaseEvent>
  stream: ReleaseEvent[]
  kino: ReleaseEvent[]
  tvHandel: ReleaseEvent[]
}

const zeitpunkt = (e: ReleaseEvent): string => `${e.date} ${e.time ?? ''}`
const tvHandelNummer = (e: ReleaseEvent): number => e.episode ?? 1

/** Alle Favoriten mit erschienenem, ungesehenem Inhalt, je Bereich in der Reihenfolge von `vergleicheVerpasst`. */
export function ordneVerpasst(
  termine: readonly ReleaseEvent[],
  favoriten: ReadonlySet<number>,
  gesehenBis: Readonly<Record<string, number>>,
  heute: string,
  jetzt: string,
): VerpasstEintrag[] {
  const je = new Map<number, Sammlung>()
  for (const e of termine) {
    if (!favoriten.has(e.titleId) || istAusgeblieben(e) || !zaehltSchon(e, heute, jetzt)) continue
    let s = je.get(e.titleId)
    if (!s) je.set(e.titleId, (s = { ersterTermin: new Map(), stream: [], kino: [], tvHandel: [] }))
    sammle(s, e)
  }
  const liste: VerpasstEintrag[] = []
  for (const [titelId, s] of je) {
    const eintrag = einordnen(titelId, s, gesehenBis[titelId] ?? 0)
    if (eintrag) liste.push(eintrag)
  }
  return liste.sort(vergleicheVerpasst)
}

/**
 * **Reihenfolge der Karten** (Daniel, 15.12.2026), Schlüssel nacheinander:
 * a) angefangen zuerst (schon Folgen gesehen), b) weniger verpasste Folgen zuerst, Einträge ohne `anzahl` (Kino, Fernsehen, Handel) hinter denen mit,
 * c) neueste erschienene verpasste Folge zuerst. Gleiche Schlüssel behalten ihre Reihenfolge (Sortierung ist stabil).
 */
export function vergleicheVerpasst(a: VerpasstEintrag, b: VerpasstEintrag): number {
  if (a.angefangen !== b.angefangen) return a.angefangen ? -1 : 1
  if (a.anzahl !== b.anzahl) {
    if (a.anzahl === undefined) return 1
    if (b.anzahl === undefined) return -1
    return a.anzahl - b.anzahl
  }
  return zeitpunkt(b.tage.at(-1)!).localeCompare(zeitpunkt(a.tage.at(-1)!))
}

function sammle(s: Sammlung, e: ReleaseEvent): void {
  const folgen = gezaehlteFolgen(e)
  if (folgen) {
    s.stream.push(e)
    for (let n = folgen[0]; n <= folgen[1]; n++) {
      const alt = s.ersterTermin.get(n)
      if (!alt || zeitpunkt(e) < zeitpunkt(alt)) s.ersterTermin.set(n, e)
    }
  } else if (e.platform === 'kino') s.kino.push(e)
  else if (e.platform === 'tv' || e.platform === 'disc' || e.releaseType === 'disc') s.tvHandel.push(e)
}

function einordnen(titelId: number, s: Sammlung, bis: number): VerpasstEintrag | undefined {
  let neueste = 0
  const offen: number[] = []
  for (const n of s.ersterTermin.keys()) {
    neueste = Math.max(neueste, n)
    if (n > bis) offen.push(n)
  }
  if (offen.length) {
    offen.sort((a, b) => a - b)
    const tage = jeTag(offen.map((n) => s.ersterTermin.get(n)!))
    const wo = anbieterVon(s.stream.filter((e) => gezaehlteFolgen(e)![1] > bis))
    return { titelId, bereich: tage.length === 1 ? 'einmal' : 'mehrmals', folgen: [offen[0]!, offen.at(-1)!], anzahl: offen.length, tage, wo, allesGesehen: neueste, angefangen: bis > 0 }
  }
  if (s.kino.length && bis < 1) return { titelId, bereich: 'kino', tage: jeTag(s.kino), wo: anbieterVon(s.kino), allesGesehen: 1, angefangen: false }
  const tvHandel = s.tvHandel.filter((e) => tvHandelNummer(e) > bis)
  if (neueste > 0 || !tvHandel.length) return undefined
  const allesGesehen = Math.max(...tvHandel.map(tvHandelNummer))
  return { titelId, bereich: 'tvHandel', tage: jeTag(tvHandel), wo: anbieterVon(tvHandel), allesGesehen, angefangen: bis > 0 }
}

/** Je Tag der späteste Termin, ältester Tag zuerst. */
function jeTag(termine: ReleaseEvent[]): ReleaseEvent[] {
  const tage = new Map<string, ReleaseEvent>()
  for (const e of termine) {
    const alt = tage.get(e.date)
    if (!alt || zeitpunkt(e) > zeitpunkt(alt)) tage.set(e.date, e)
  }
  return [...tage.values()].sort((a, b) => zeitpunkt(a).localeCompare(zeitpunkt(b)))
}

function anbieterVon(termine: ReleaseEvent[]): string[] {
  return [...new Set(termine.map((e) => anbieterName(e.releaseType === 'disc' ? 'disc' : e.platform, e.sender)))]
}

/**
 * Ab wann ein Termin zählt, in ms: mit Uhrzeit diese, ohne den Tagesbeginn in Berlin. Ohne Sichtung (und ohne verlässlichen Takt) erst, wenn er nicht
 * mehr „fällig“ ist: ohne Uhrzeit ab Tagesende gerechnet, plus eine Minute, weil `jetzt` in ganzen Minuten rechnet (`zaehltSchon`).
 */
const erscheintMs = (e: Pick<ReleaseEvent, 'date' | 'time' | 'ohneSichtung' | 'verlaesslich'>): number =>
  e.ohneSichtung && !e.verlaesslich
    ? berlinToUtc(e.date, e.time ?? '23:59').getTime() + FAELLIG_HOECHSTENS_MS + 60_000
    : berlinToUtc(e.date, e.time ?? '00:00').getTime()

/** Kalendertag der Karte (Daniel, 14.12.2026, ersetzt das 24-h-Fenster): „heute“ oder „gestern“ nach Berliner Tag (`todayIso`) des jüngsten verpassten Termins, sonst keiner. */
export type VerpasstTag = 'heute' | 'gestern'

export function verpasstTag(e: VerpasstEintrag, heute: string): VerpasstTag | undefined {
  const tag = e.tage.at(-1)!.date
  return tag === heute ? 'heute' : tag === addDays(heute, -1) ? 'gestern' : undefined
}

/**
 * Nächster Zeitpunkt in ms, an dem sich „Verpasst?“ ändert: ein Termin eines Favoriten erscheint, oder der Berliner Tag wechselt, solange
 * eine Karte „heute“ oder „gestern“ trägt (dann rutscht sie weiter). `undefined`, wenn nichts mehr ansteht. Der Reiter plant genau darauf
 * einen Timer statt eines Dauertakts (Mobile Performance).
 */
export function naechsterWechsel(
  termine: readonly ReleaseEvent[],
  favoriten: ReadonlySet<number>,
  eintraege: readonly VerpasstEintrag[],
  heute: string,
  jetzt: string,
): number | undefined {
  /* Erst den frühesten per Zeichenkette suchen, nur ihn in ms umrechnen („datum “ ohne Uhrzeit ordnet vor „datum 00:00“, beides Tagesbeginn).
     Termine ohne Sichtung ordnen nicht nach ihrer Uhrzeit, sie werden einzeln gerechnet (wenige). */
  let erster: ReleaseEvent | undefined
  let ohneSichtung = Infinity
  for (const e of termine) {
    if (!favoriten.has(e.titleId) || zaehltSchon(e, heute, jetzt)) continue
    if (e.ohneSichtung && !e.verlaesslich) ohneSichtung = Math.min(ohneSichtung, erscheintMs(e))
    else if (!erster || zeitpunkt(e) < zeitpunkt(erster)) erster = e
  }
  let naechster = Math.min(ohneSichtung, erster ? erscheintMs(erster) : Infinity)
  /* „Heute“ wird um Mitternacht Berlin zu „Gestern“, „Gestern“ zu nichts: neu zeichnen, sobald der nächste Tag beginnt. */
  if (eintraege.some((e) => verpasstTag(e, heute))) naechster = Math.min(naechster, berlinToUtc(addDays(heute, 1)).getTime())
  return naechster === Infinity ? undefined : naechster
}
