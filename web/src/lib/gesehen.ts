import { useEffect, useState } from 'react'
import { istAusgeblieben, zaehltAlsDa } from '@shared/termin-zustand.ts'
import { berlinToUtc } from '@shared/time.ts'
import type { GesehenStand } from './gesehen-vereinigen.ts'
import { speicherLesen, speicherSchreiben } from './speicher.ts'

/**
 * **„Gesehen bis Folge n" — was der Nutzer selbst einträgt** (18.09.2026, Feature-Vergleich:
 * animeschedule.net, Simkl). Die Seite schätzt nichts: Wer mag, trägt seine Folge ein, und es wird
 * gezählt, wie viele deutsche Folgen seither erschienen sind. Gespeichert im Browser, mit Newsletter-Abo
 * auch beim Dienst (`favoriten-abgleich.ts`), damit alle Geräte denselben Stand zeigen; die Zahl
 * ist die Folge der Staffel (`folgeInStaffel`: Crunchyroll-Folge 13 von Wistoria Staffel 2 zählt als 1), sonst die des Kalenders.
 */
const GESEHEN = 'gesehenBis'

/** Wer von einer Änderung erfährt: der Abgleich von einer Eingabe des Nutzers, die Oberfläche von einem Stand, der von außen kam. */
const beiEingabe = new Set<() => void>()
const beiFremdem = new Set<() => void>()
const anmelden = (menge: Set<() => void>) => (f: () => void): (() => void) => {
  menge.add(f)
  return () => void menge.delete(f)
}
export const beiGesehenEingabe = anmelden(beiEingabe)
export const beiFremdemGesehen = anmelden(beiFremdem)

export function gesehenLesen(): Record<string, number> {
  try {
    return JSON.parse(speicherLesen(GESEHEN) ?? '{}') as Record<string, number>
  } catch {
    return {}
  }
}

export function gesehenSchreiben(titelId: number, n: number | undefined): void {
  const alle = gesehenLesen()
  if (n === undefined) delete alle[titelId]
  else alle[titelId] = n
  /* Gesperrter Speicher: dann gilt es nur für diesen Besuch. */
  speicherSchreiben(GESEHEN, JSON.stringify(alle))
  for (const f of beiEingabe) f()
}

/** Der abgeglichene Stand ersetzt den lokalen; offene Ansichten zeichnen neu. */
export function gesehenErsetzen(stand: GesehenStand): void {
  speicherSchreiben(GESEHEN, JSON.stringify(stand))
  for (const f of beiFremdem) f()
}

/** Zeichnet die Ansicht neu, wenn der Abgleich einen Stand von einem anderen Gerät bringt. */
export function useFremdesGesehen(): void {
  const [, neuZeichnen] = useState(0)
  useEffect(() => beiFremdemGesehen(() => neuZeichnen((n) => n + 1)), [])
}

/** Eingetragener Stand eines Titels samt Setzer. */
export function useGesehen(titelId: number): [number | undefined, (n: number | undefined) => void] {
  const [bis, setBis] = useState<number | undefined>(() => gesehenLesen()[titelId])
  useEffect(() => beiFremdemGesehen(() => setBis(gesehenLesen()[titelId])), [titelId])
  const setzen = (n: number | undefined) => {
    gesehenSchreiben(titelId, n)
    setBis(n)
  }
  return [bis, setzen]
}

/** Wie viele Folgen seit dem eingetragenen Stand erschienen sind — 0 ohne Eintrag. */
export function neuSeitGesehen(bis: number | undefined, neueste: number): number {
  return bis === undefined ? 0 : Math.max(0, neueste - bis)
}

export type Termin = {
  titleId: number
  date: string
  time?: string
  episode?: number
  platform: string
  sichtung?: unknown
  releaseType?: string
  episodeCount?: number
  katalog?: string
  /** Erste Folge eines Stapels mit genanntem Folgenbereich. */
  ersteFolge?: number
  episodeCountAssumed?: boolean
  imAngebot?: boolean
  staffelVersatz?: number
  /** Vermerk des Laufs, dass der Termin ausblieb (`istAusgeblieben`). */
  verpasst?: { erschienenAm?: string }
  /** Nur angekündigt, keine Sichtung belegt die Folge (`terminZustand`: „fällig“). */
  ohneSichtung?: boolean
  verlaesslich?: boolean
}

/** Die Folge eines Termins in Staffelzählung: Crunchyroll-Folge 24 von Wistoria Staffel 2 ist Folge 12 (`staffelVersatz`, vom Bau gesetzt). */
export function folgeInStaffel(e: Pick<Termin, 'episode' | 'staffelVersatz'>): number | undefined {
  return e.episode ? e.episode - (e.staffelVersatz ?? 0) : undefined
}

/**
 * Die Termine je Titel (Reihenfolge der Liste bleibt), einmal je Liste gemerkt: `WeekView` fragt je Karte, `Fortschritt` je Panel —
 * ohne Merker liefe jede Frage über alle Termine des Kalenders. Die Liste (`data.events`) wird nach dem Laden nicht mehr verändert;
 * eine andere Länge baut den Merker neu.
 */
const TERMINE_JE_TITEL = new WeakMap<Termin[], { laenge: number; je: Map<number, Termin[]> }>()
function termineJeTitel(termine: Termin[]): Map<number, Termin[]> {
  const gemerkt = TERMINE_JE_TITEL.get(termine)
  if (gemerkt && gemerkt.laenge === termine.length) return gemerkt.je
  const je = new Map<number, Termin[]>()
  for (const e of termine) {
    const liste = je.get(e.titleId)
    if (liste) liste.push(e)
    else je.set(e.titleId, [e])
  }
  TERMINE_JE_TITEL.set(termine, { laenge: termine.length, je })
  return je
}

/**
 * Die neueste erschienene Folge eines Titels — nur Streaming, nur schon Erschienenes. Fernsehen
 * zählt eigene Folgennummern und bleibt deshalb außen vor (dieselbe Zählung wie „gesehen bis").
 */
export function neuesteErschienen(termine: Termin[], titelId: number, heute: string, jetzt: string): number {
  let max = 0
  for (const e of termineJeTitel(termine).get(titelId) ?? []) {
    const bis = gezaehlteFolgen(e)?.[1] ?? 0
    if (bis > max && zaehltSchon(e, heute, jetzt)) max = bis
  }
  return max
}

/**
 * „N neu" an einer Kalenderkarte (`WeekView`): nur an der Karte der neuesten erschienenen Folge — dieselbe Zahl wie im Panel.
 * Die Karte bündelt `karte` (erster Termin zuerst); gezählt wird ihre letzte Folge in Staffelzählung (`folgeInStaffel`).
 * Künftige Folgen tragen keine Marke: Was nicht erschienen ist, ist nicht neu.
 */
export function neuAnKarte(termine: Termin[], titelId: number, bis: number | undefined, karte: Termin[], heute: string, jetzt: string): number {
  const folge = folgeInStaffel(karte.at(-1) ?? {}) ?? (karte[0] ? folgeInStaffel(karte[0]) : undefined)
  if (!folge || bis === undefined) return 0 // ohne Eintrag (bis fehlt) wäre es 0 (`neuSeitGesehen`): die Suche nach der neuesten Folge spart sich der Start der Karten
  const neueste = neuesteErschienen(termine, titelId, heute, jetzt)
  return folge === neueste ? neuSeitGesehen(bis, neueste) : 0
}

/** Fernsehen, Disc und Kino zählen eigene Folgen (oder keine); „gesehen bis“ ist die Nummer des Streams. */
const NICHT_GEZAEHLT = new Set(['tv', 'disc', 'kino', 'unbekannt'])

/**
 * Die Folgen, die dieser Termin in der Zählung von „gesehen bis“ liefert, von–bis; `undefined`, wenn er dort nicht zählt
 * (auch ein ausgebliebener Termin: er erschien nicht, obwohl sein Datum vorbei ist).
 * Ein Katalog-Release (`katalog`, ganze Staffel an einem Tag) liefert alle Folgen auf einmal, ein Film ist Folge 1
 * (wie in `shared/zweitanbieter.ts`). Ein Stapel mit genanntem Bereich (`ersteFolge`, Aoashi 13–24) liefert diesen, mit geschätzter Folgenzahl nichts. „Im Angebot seit“ ohne Katalog-Urteil zählt nicht: das Datum sagt nicht, wann es erschien.
 */
export function gezaehlteFolgen(e: Termin): [von: number, bis: number] | undefined {
  if (e.sichtung || istAusgeblieben(e) || NICHT_GEZAEHLT.has(e.platform)) return undefined
  if (e.releaseType === 'batch' && e.episodeCount && (e.katalog || (e.ersteFolge && !e.imAngebot && !e.episodeCountAssumed))) {
    const von = folgeInStaffel({ episode: e.episode ?? e.ersteFolge, staffelVersatz: e.staffelVersatz }) ?? 1
    return [von, von + e.episodeCount - 1]
  }
  if (e.releaseType === 'movie') return [1, 1]
  const folge = folgeInStaffel(e)
  return folge ? [folge, folge] : undefined
}

/** Erschienen ist ein Termin ab seinem Tag in Berlin, mit Uhrzeit erst ab dieser; ohne Uhrzeit zählt der ganze Tag. */
export function istErschienen(e: Pick<Termin, 'date' | 'time'>, heute: string, jetzt: string): boolean {
  return e.date < heute || (e.date === heute && (!e.time || e.time <= jetzt))
}

/**
 * Zählt die Folge für „gesehen bis“, „N neu“ und „Verpasst?“? Wie `istErschienen`, aber eine Folge ohne Sichtung erst, wenn auch Kasten und Pille
 * sie zählen (`zaehltAlsDa`): sonst stand im Panel „8 Folgen erschienen“ neben „Verpasst? 9 von 9“ (Magic Knight Rayearth, 23.12.2026).
 */
export function zaehltSchon(e: Pick<Termin, 'date' | 'time' | 'ohneSichtung' | 'verlaesslich' | 'platform' | 'releaseType'>, heute: string, jetzt: string): boolean {
  return istErschienen(e, heute, jetzt) && (!e.ohneSichtung || zaehltAlsDa(e, berlinToUtc(heute, jetzt)))
}
