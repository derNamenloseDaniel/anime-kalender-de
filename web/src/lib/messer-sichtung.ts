/**
 * **Sichtungen des Ausbleiben-Messers holen** (08.12.2026), für den kleinen Nachweis „bestätigt 15:30“ im Panel.
 *
 * Mobile zuerst: nie beim Seitenstart, nur wenn das Panel eine fällige Folge zeigt (Aufrufer `MesserBestaetigt`).
 * Eine Antwort gilt 60 s für alle Panels dieser Seite (dieselbe Frist wie an der Edge), parallele Aufrufe teilen eine
 * Anfrage. Jeder Fehler (Netz, Status, kaputtes JSON, Zeitlimit) ergibt `null`: Dann fehlt der Nebentext still.
 */
import { SICHTUNGEN_PFAD, type Sichtungen } from '@shared/ausbleiben-sichtung.ts'

const GUELTIG_MS = 60_000
const ZEITLIMIT_MS = 5000

/** Adresse des Workers; wie `pushWorker` (`push.ts`) ein Objekt, damit Prüfungen ohne Vite sie setzen können. Leer: nie fragen. */
export const sichtungsWorker = { adresse: (import.meta.env?.VITE_NEWSLETTER_API ?? '') as string }

let zuletzt: { am: number; wert: Promise<Sichtungen | null> } | null = null

/** Nur für Tests: den Zwischenstand verwerfen. */
export function sichtungenVergessen(): void {
  zuletzt = null
}

async function lade(basis: string): Promise<Sichtungen | null> {
  try {
    const r = await fetch(`${basis}${SICHTUNGEN_PFAD}`, { signal: AbortSignal.timeout(ZEITLIMIT_MS) })
    if (!r.ok) return null
    // Ungeprüft weiter: `bestaetigtAm` findet in einer fremden Form (Liste, Text, falsche Felder) nichts und bleibt still
    return ((await r.json()) as { sichtungen?: Sichtungen } | null)?.sichtungen ?? null
  } catch {
    return null
  }
}

/** Die Sichtungen, höchstens einmal je Minute geholt; ohne Worker-Adresse gar nicht. */
export function holeSichtungen(jetztMs: number): Promise<Sichtungen | null> {
  const basis = sichtungsWorker.adresse
  if (!basis) return Promise.resolve(null)
  if (zuletzt && jetztMs - zuletzt.am < GUELTIG_MS) return zuletzt.wert
  zuletzt = { am: jetztMs, wert: lade(basis) }
  return zuletzt.wert
}
