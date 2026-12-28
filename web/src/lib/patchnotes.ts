import type { Patchnote } from '@shared/patchnotes.ts'
import { loadJson } from './data.ts'
import { neueVersionVerfuegbar } from './neue-version.ts'
import { GESEHEN_SCHLUESSEL } from './gesehen-schluessel.ts'

declare const __PATCHNOTES_KENNUNGEN__: string[] | undefined

/**
 * Die Liste für den Dialog „Neu auf der Webseite“ — wird erst beim Klick auf den Knopf geladen, nie im Start.
 * Ist eine neue Fassung erkannt, holt der alte Tab die Liste an seinen Kennungen vorbei frisch (eigene Adresse, kein Cache): Sonst sähe er nur, was er schon kennt.
 */
export const ladePatchnotes = (): Promise<Patchnote[]> => (neueVersionVerfuegbar() ? ladeFrisch() : loadJson<Patchnote[]>('patchnotes.json'))

async function ladeFrisch(): Promise<Patchnote[]> {
  const antwort = await fetch(`${import.meta.env?.BASE_URL ?? '/'}data/patchnotes.json?frisch=${Date.now()}`, { cache: 'no-store' })
  if (!antwort.ok) throw new Error(`patchnotes.json: ${antwort.status}`)
  return (await antwort.json()) as Patchnote[]
}

/**
 * **Alter Tab nach einem Deploy** (Daniel, 16.12.2026): Einträge, deren Kennung diese Fassung nicht kennt, sind neuer als sie; ihre Wirkung kommt erst mit dem Neuladen.
 * `bekannt` = Kennungen dieses Baus (`vite.config.ts`); ohne sie (Test, Entwicklung) oder ohne `id` am Eintrag gilt alles als bekannt.
 */
export function teileNachFassung(liste: Patchnote[], bekannt: readonly string[] | undefined = typeof __PATCHNOTES_KENNUNGEN__ === 'undefined' ? undefined : __PATCHNOTES_KENNUNGEN__): { neuer: Patchnote[]; bekannt: Patchnote[] } {
  if (!bekannt) return { neuer: [], bekannt: liste }
  const kennt = new Set(bekannt)
  const neuer: Patchnote[] = []
  const rest: Patchnote[] = []
  for (const n of liste) (n.id && !kennt.has(n.id) ? neuer : rest).push(n)
  return { neuer, bekannt: rest }
}


/** Zuletzt gesehener Stand (Datum des jüngsten Eintrags); ohne Browser-Speicher gilt „nicht gesehen“. */
export function leseGesehen(): string | null {
  try {
    return localStorage.getItem(GESEHEN_SCHLUESSEL)
  } catch {
    return null
  }
}

export function merkeGesehen(stand: string): void {
  try {
    localStorage.setItem(GESEHEN_SCHLUESSEL, stand)
  } catch {
    /* Privater Modus: der Punkt kommt dann bei jedem Besuch wieder. */
  }
}
