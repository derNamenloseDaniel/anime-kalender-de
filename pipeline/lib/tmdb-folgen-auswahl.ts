import { expandEvents } from '../../shared/logic.ts'
import { addDays, diffDays } from '../../shared/time.ts'
import type { Release } from '../../shared/types.ts'
import { PLATZHALTER } from '../bau/folgentitel-tmdb.ts'

/** Abruf-Alter in Tagen, ab dem eine erschienene Folge ohne echten Titel den Eintrag fällig macht (statt der 30 Tage der Grundfrist). 6 statt 7: startet der Wochenlauf einen Tag früher, käme der Eintrag sonst erst nach 14 Tagen dran. */
export const FRISCH_TAGE = 6

/** Nur Folgen der letzten Wochen zählen: fehlt ein Titel länger, ist er bei TMDB dauerhaft englisch oder leer, und ein Wochenabruf brächte nichts (Messung 24.10.2026: sonst 368 von 817 Titeln jede Woche). */
export const FENSTER_TAGE = 21

export interface FolgeKurz {
  s: number
  e: number
  titel: string | null
  en?: string | null
  datum: string | null
}
export interface BestandKurz {
  geholtAm: string
  folgen: FolgeKurz[]
}

/** Ein Titel ist echt, wenn er nicht leer, kein Platzhalter („Folge 2") und nicht der englische Rückfall ist. */
function hatEchtenTitel(f: FolgeKurz): boolean {
  const t = f.titel?.trim()
  if (!t || PLATZHALTER.test(t)) return false
  return !(f.en && t.toLowerCase() === f.en.trim().toLowerCase())
}

/** Laufende Serie, deren Abruf Folgen ohne Titel kennt, die schon erschienen sind — TMDB trägt Titel oft erst Tage nach der Ausstrahlung nach. */
export function frischFaellig(alt: BestandKurz, heute: string): boolean {
  if (diffDays(alt.geholtAm, heute) < FRISCH_TAGE) return false
  return alt.folgen.some((f) => f.s >= 1 && !!f.datum && f.datum <= heute && f.datum >= addDays(heute, -FENSTER_TAGE) && !hatEchtenTitel(f))
}

/**
 * Angekündigte Folge (Datum heute oder später): TMDB trägt Verschiebungen laufend nach, die Grundfrist von 30 Tagen käme nach dem Termin.
 * Gleiche Frist wie bei Disc-Terminen (`disc-termin-frische.ts`, 7 Tage), hier 6 wegen des Wochenlaufs (bei `> 7` fiele jeder zweite Lauf aus).
 */
export function terminFaellig(alt: BestandKurz, heute: string): boolean {
  if (diffDays(alt.geholtAm, heute) < FRISCH_TAGE) return false
  return alt.folgen.some((f) => f.s >= 1 && !!f.datum && f.datum >= heute)
}

/**
 * Serien mit einem Folgentermin ab heute in unserem Kalender. Sie laufen bei uns, egal was TMDB oder AniList führen (TV-Wiederholung, neue Staffel ohne
 * TMDB-Datum, unbekannte Folgenzahl): am 02.01.2027 lagen 12 von 29 zugeordneten trotz frischem Wochenlauf über 14 Tage zurück.
 */
export function mitKuenftigenFolgen(releases: Release[], heute: string): Set<string> {
  const serien = releases.filter((r) => r.releaseType !== 'movie' && r.releaseType !== 'disc')
  return new Set(serien.filter((r) => expandEvents(r).some((e) => e.date >= heute)).map((r) => String(r.titleId)))
}

/** Die fälligen Serien aus `laufend` (nie geholt oder `FRISCH_TAGE` alt), der älteste Stand zuerst. */
export function waehleLaufende<T extends { id: string }>(kandidaten: T[], laufend: ReadonlySet<string>, bestand: Record<string, BestandKurz>, heute: string): T[] {
  const stand = (k: T): string => bestand[k.id]?.geholtAm ?? ''
  return kandidaten
    .filter((k) => laufend.has(k.id) && (!bestand[k.id] || diffDays(stand(k), heute) >= FRISCH_TAGE))
    .sort((a, b) => stand(a).localeCompare(stand(b)))
}

/** Zusatztage der Grundfrist: 0/7/14/21 je Kennung mod 4, damit eine Welle gleich alter Abrufe in Wochenportionen zerfällt. Später statt früher, damit kein Titel öfter als alle `alterTage` kommt; eine nicht numerische Kennung bekommt 0. */
export function versatzTage(id: string | undefined): number {
  const n = Number(id)
  return Number.isInteger(n) && n >= 0 ? (n % 4) * 7 : 0
}

/** Eintrag aus der Zeit vor dem englischen Vergleichstitel (06.10.2026): `echterTitel` verwirft dort jede Folge, bis der Abruf erneuert ist. */
export function englischFehlt(alt: BestandKurz | undefined): boolean {
  return alt?.folgen.some((f) => f.s >= 1 && f.en === undefined) ?? false
}

export function grundFaellig(alt: BestandKurz | undefined, heute: string, alterTage: number, id?: string): boolean {
  if (!alt) return true
  if (diffDays(alt.geholtAm, heute) >= alterTage + versatzTage(id)) return true
  return englischFehlt(alt)
}

/** Fällige Schlüssel; laufende Serien mit fehlenden Titeln vor den Übrigen, damit sie nicht hinter dem Limit verhungern. */
export function waehleFaellige<T extends { id: string }>(
  kandidaten: T[], bestand: Record<string, BestandKurz>, heute: string, alterTage: number, limit: number,
): T[] {
  const frisch: T[] = []
  const rest: T[] = []
  for (const k of kandidaten) {
    const alt = bestand[k.id]
    if (alt && (frischFaellig(alt, heute) || terminFaellig(alt, heute))) frisch.push(k)
    else if (grundFaellig(alt, heute, alterTage, k.id)) rest.push(k)
  }
  return [...frisch, ...rest].slice(0, limit)
}
