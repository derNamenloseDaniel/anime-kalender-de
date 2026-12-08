/**
 * **Sichtungen des Ausbleiben-Messers für die Seite** (08.12.2026): Der Messer merkt in R2 (`ausbleiben/stand.json`), wann
 * er die deutsche Fassung einer fälligen Crunchyroll-Folge zuerst gesehen hat. Die Seite zeigt das klein als Nachweis
 * („bestätigt 15:30“) unter der Hauptzeile, nie darin (`docs/wissen/design-regeln.md` Abschnitt 14).
 *
 * Rein (ohne Node/DOM): Worker (Auszug für die Route), Messer (Schlüssel) und Web (Zuordnung) teilen diese Regeln.
 */
import { serieAusSlug } from './ausbleiben-messen.ts'
import { berlinToUtc, utcZeitInBerlin } from './time.ts'

/** Eine Sichtung, wie die Route sie ausliefert: Termin (ms, UTC) und erste Sichtung von `de-DE` (ms, UTC). */
export interface Sichtung {
  slot: number
  gesehen: number
}

export type Sichtungen = Record<string, Sichtung>

/** Die Worker-Route mit dem Auszug (`worker/src/ausbleiben-sichtung-route.ts`), gelesen vom Panel. */
export const SICHTUNGEN_PFAD = '/ausbleiben/sichtungen'

/** Was ein Termin dafür mitbringt (Teil von `ReleaseEvent`). */
export interface SichtungsTermin {
  releaseSlug: string
  episode?: number | null
  date: string
  time?: string
}

/** Schlüssel eines Termins im Stand des Messers: `<Serie>:<Folge>:<Datum>`; ohne Crunchyroll-Serie oder Folge keiner. */
export function messSchluessel(e: SichtungsTermin): string | null {
  const serie = serieAusSlug(e.releaseSlug)
  return serie && e.episode != null ? `${serie}:${e.episode}:${e.date}` : null
}

const zahl = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x)

/**
 * Der öffentliche Auszug aus `stand.json`: nur Termine mit Sichtung, nur `slot` und `gesehen`. Staffel, Lesungen und
 * Sperren bleiben intern. Unbrauchbares (kein Objekt, fehlende Zahlen) fällt still heraus.
 */
export function sichtungenAusStand(stand: unknown): Sichtungen {
  const aus: Sichtungen = {}
  if (typeof stand !== 'object' || stand === null) return aus
  for (const [k, s] of Object.entries(stand as Record<string, unknown>)) {
    if (typeof s !== 'object' || s === null) continue
    const { slotMs, gesehenAm } = s as { slotMs?: unknown; gesehenAm?: unknown }
    if (zahl(slotMs) && zahl(gesehenAm)) aus[k] = { slot: slotMs, gesehen: gesehenAm }
  }
  return aus
}

/**
 * Wann der Messer genau diesen Termin bestätigt hat, sonst `null`. Der Schlüssel trägt nur das Datum: Ein am selben Tag
 * verschobener Termin (andere Uhrzeit) hat beim Messer einen neuen Stand, darum muss auch der Slot gleich sein.
 */
export function bestaetigtAm(e: SichtungsTermin, sichtungen: Sichtungen | null | undefined): number | null {
  const k = messSchluessel(e)
  const s = k && e.time ? sichtungen?.[k] : undefined
  if (!s || !e.time || s.slot !== berlinToUtc(e.date, e.time).getTime()) return null
  return s.gesehen
}

/** Uhrzeit einer Sichtung in Berlin, „hh:mm“. */
export function sichtungsZeit(ms: number): string {
  const d = new Date(ms)
  const hhmm = `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`
  return utcZeitInBerlin(d.toISOString().slice(0, 10), hhmm)
}
