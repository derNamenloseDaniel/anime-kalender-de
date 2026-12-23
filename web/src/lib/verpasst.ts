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
 *   die Folgennummern von „gesehen bis“. Der Kalender kennt nicht jede Stream-Folge; nennt das Panel mehr, als gesehen ist (`Verfuegbar`), steht der
 *   Titel unter `katalog`, ohne Datum (Daniel, 23.12.2026: Black Clover verschwand bei 1 von 170, weil nur eine Disc einen Termin hatte).
 * - Sonst `kino` (Kinostart, noch nichts als gesehen eingetragen), sonst `tvHandel` (Fernsehen oder Disc; Daniel, 23.12.2026: nur, solange es
 *   auf Deutsch keinen Stream gibt und nie einen gab; Nummer ist die Folge im Fernsehen, ohne Nummer 1).
 * - Jeder Titel bleibt stehen, bis „gesehen bis“ die Zahl des Panels erreicht. Titel ganz ohne erschienenen Termin stehen hier nicht.
 */
export type VerpasstBereich = 'einmal' | 'mehrmals' | 'katalog' | 'kino' | 'tvHandel'

export const VERPASST_BEREICHE: readonly VerpasstBereich[] = ['einmal', 'mehrmals', 'katalog', 'kino', 'tvHandel']

/** Bis zu welcher Folge das Panel eine deutsche Fassung nennt und wo es die Folgen nach `bis` gibt (`wo` leer: in keinem Stream);
 * `imStream`: Ein Stream führt oder führte den Titel auf Deutsch. `undefined`, wenn beides fehlt. */
export type Verfuegbar = (titelId: number, bis: number) => { folgen: number; wo: string[]; film: boolean; imStream?: boolean } | undefined

export interface VerpasstEintrag {
  titelId: number
  bereich: VerpasstBereich
  /** Ungesehene Stream-Folgen von–bis; fehlt bei Kino, Fernsehen und Handel. */
  folgen?: [von: number, bis: number]
  /** Wie viele Stream-Folgen offen sind, gezählt (nicht `bis - von + 1`: Lücken in der Nummerierung zählen nicht mit); fehlt wie `folgen`. */
  anzahl?: number
  /** Ein Film: Er zählt in „gesehen bis“ als Folge 1, angezeigt wird er als Film. */
  film: boolean
  /** Je Erscheinungstag ein Termin, ältester zuerst; leer unter `katalog`. */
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
  verfuegbar: Verfuegbar,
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
    const eintrag = einordnen(titelId, s, gesehenBis[titelId] ?? 0, verfuegbar)
    if (eintrag) liste.push(eintrag)
  }
  return liste.sort(vergleicheVerpasst)
}

/**
 * **Reihenfolge der Karten** (Daniel, 15.12.2026), Schlüssel nacheinander:
 * a) angefangen zuerst (schon Folgen gesehen), b) weniger verpasste Folgen zuerst, Einträge ohne `anzahl` (Kino, Fernsehen, Handel) hinter denen mit,
 * c) neueste erschienene verpasste Folge zuerst, ohne Datum zuletzt. Gleiche Schlüssel behalten ihre Reihenfolge (Sortierung ist stabil).
 */
export function vergleicheVerpasst(a: VerpasstEintrag, b: VerpasstEintrag): number {
  if (a.angefangen !== b.angefangen) return a.angefangen ? -1 : 1
  if (a.anzahl !== b.anzahl) {
    if (a.anzahl === undefined) return 1
    if (b.anzahl === undefined) return -1
    return a.anzahl - b.anzahl
  }
  return juengster(b).localeCompare(juengster(a))
}

const juengster = (e: VerpasstEintrag): string => (e.tage.length ? zeitpunkt(e.tage.at(-1)!) : '')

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

const nurFilm = (termine: ReleaseEvent[]): boolean => termine.every((e) => e.releaseType === 'movie')

function einordnen(titelId: number, s: Sammlung, bis: number, verfuegbar: Verfuegbar): VerpasstEintrag | undefined {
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
    return { titelId, bereich: tage.length === 1 ? 'einmal' : 'mehrmals', folgen: [offen[0]!, offen.at(-1)!], anzahl: offen.length, film: nurFilm(tage), tage, wo, allesGesehen: neueste, angefangen: bis > 0 }
  }
  if (!s.stream.length && !s.kino.length && !s.tvHandel.length) return undefined
  const da = verfuegbar(titelId, bis)
  const bisDa = da?.folgen ?? 0
  if (da?.wo.length && bisDa > bis) {
    return { titelId, bereich: 'katalog', folgen: [bis + 1, bisDa], anzahl: bisDa - bis, film: da.film, tage: [], wo: da.wo, allesGesehen: bisDa, angefangen: bis > 0 }
  }
  if (s.kino.length && bis < 1) return { titelId, bereich: 'kino', film: nurFilm(s.kino), tage: jeTag(s.kino), wo: anbieterVon(s.kino), allesGesehen: 1, angefangen: false }
  /* Nennt das Panel mehr Folgen, als gesehen sind, bleibt die Disc stehen: Sie trägt keine Folgennummer. */
  const tvHandel = bisDa > bis ? s.tvHandel : s.tvHandel.filter((e) => tvHandelNummer(e) > bis)
  if (neueste > 0 || da?.imStream || !tvHandel.length) return undefined
  const allesGesehen = Math.max(bisDa, ...tvHandel.map(tvHandelNummer))
  return { titelId, bereich: 'tvHandel', film: nurFilm(tvHandel), tage: jeTag(tvHandel), wo: anbieterVon(tvHandel), allesGesehen, angefangen: bis > 0 }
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
  const tag = e.tage.at(-1)?.date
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
