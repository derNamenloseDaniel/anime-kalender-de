import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'

/**
 * Welche AniList-Kennungen der Datenlauf für den Kennungs-Weg (`data/cache/anilist-by-id.json`) in Betracht zieht, bevor `zuHolen` die schon
 * gecachten aussortiert: aufgelöste kuratierte Titel, die Kennungen der Handwege und die der angekündigten Simulcasts (`data/ankuendigungen.yaml`).
 * Reine Einheit, kein Netz. Zurück kommt jede Kennung einmal, in der Reihenfolge der Eingaben.
 */
export function kuratierteAbrufliste(aufgeloest: Record<string, number>, handKennungen: number[], ankuendigungsKennungen: number[] = []): number[] {
  return [...new Set([...Object.values(aufgeloest), ...handKennungen, ...ankuendigungsKennungen])]
}

/**
 * **Die AniList-Kennungen der angekündigten Titel gehören in den Bestand**, auch bevor ein kuratierter Eintrag sie nennt: Sonst fände der Bau
 * `Titel <id> gibt es nicht` (`pipeline/lib/invarianten.ts`), sobald ein PR einen angekündigten Titel kuratiert — den Cache füllt nur dieser Lauf (PR 6186).
 * Ein Eintrag ohne ganze Zahl als `anilistId` wird hier übersehen; ihn meldet der Bau beim Laden (`ankuendigungenLaden`). Fehlt die Datei, bricht der Lauf ab.
 */
export function ankuendigungsKennungen(wurzel: string): number[] {
  const roh = yaml.load(readFileSync(resolve(wurzel, 'data/ankuendigungen.yaml'), 'utf8')) as { eintraege?: { anilistId?: unknown }[] } | null
  return (roh?.eintraege ?? []).map((e) => e?.anilistId).filter((id): id is number => Number.isInteger(id))
}
