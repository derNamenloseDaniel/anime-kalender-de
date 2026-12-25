import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ROOT } from './util.ts'

/** Die Handdatei `data/anisearch-ids-hand.yaml`: AniList-Kennung → aniSearch-Seite. Fehlt sie (Kulisse), ist nichts von Hand gebunden. */
export function ladeHandSeiten(wurzel: string = ROOT): Map<string, number> {
  const pfad = resolve(wurzel, 'data', 'anisearch-ids-hand.yaml')
  if (!existsSync(pfad)) return new Map()
  return new Map([...readFileSync(pfad, 'utf8').matchAll(/^(\d+):\s*(\d+)/gm)].map((m) => [m[1]!, Number(m[2])]))
}

/**
 * **Bindet die Handdatei einen Titel an eine andere Seite als die abgerufene, gehört der Abruf nicht zum Titel** (25.12.2026: Sekiro, AniList 197620, trug nach der
 * Handbindung weiter Laufzeit und Namen der Filmseite 20850; Lord of Mysteries Specials, 199448, seit Oktober die der Seite 20885). Solche Einträge fallen weg,
 * bis der Abruf die gebundene Seite geholt hat.
 */
export function ohneAbrufAndererSeite<T extends object>(zuordnung: Record<string, T>, hand: ReadonlyMap<string, number>): Record<string, T> {
  return Object.fromEntries(
    Object.entries(zuordnung).filter(([anilist, e]) => {
      const seite = (e as { anisearchId?: number }).anisearchId
      return !hand.has(anilist) || !seite || hand.get(anilist) === seite
    }),
  )
}
