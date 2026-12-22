import { istKanalVorSynchro } from '../lib/kanal-vor-synchro.ts'
import { log } from '../lib/util.ts'
import type { Release } from '../../shared/types.ts'

/**
 * Führt Prime-Kanal-Termine vor dem deutschen Start ihres Anbieters als `sprache: 'omu'`: Sie bleiben im Datensatz, erreichen aber weder
 * Kalender noch „seit“ (`shared/nur-deutsch.ts`). Der Weg behält sein „Deutsch“ (`alleTermineGekennzeichnet`), denn den deutschen Ton gibt
 * es dort inzwischen. Termine mit eigener Kennzeichnung bleiben. Läuft, wenn alle Crunchyroll- und ADN-Termine da sind, vor den Ereignissen.
 */
export function kennzeichneKanalVorSynchro(releases: Release[]): string[] {
  const vorher = releases.filter((r) => !r.sprache && istKanalVorSynchro(r, releases))
  for (const r of vorher) r.sprache = 'omu'
  if (vorher.length) log(`${vorher.length} Kanal-Termine vor dem deutschen Start des Anbieters als OmU geführt: ${vorher.map((r) => r.slug).join(', ')}`)
  return vorher.map((r) => r.slug)
}
