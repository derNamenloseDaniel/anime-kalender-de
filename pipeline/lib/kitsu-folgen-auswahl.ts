import type { Title } from '../../shared/types.ts'

export type KitsuEintrag = { k: number | null; f: [number, string, number][] }

/**
 * Wen der Kitsu-Lauf abfragt, vor `--limit`: Titel mit 2 bis 200 Folgen, MAL-Kennung und Lücke in der Folgenliste (`hatLuecke`), die noch nie
 * gefragt wurden (`alle` fragt auch die bekannten).
 */
export function kitsuKandidaten<T extends Pick<Title, 'id' | 'malId' | 'episodes'>>(
  liste: T[],
  bestand: Record<string, KitsuEintrag>,
  hatLuecke: (id: number) => boolean,
  alle: boolean,
): T[] {
  return liste.filter(
    (t) => (t.episodes ?? 0) >= 2 && (t.episodes ?? 0) <= 200 && t.malId && hatLuecke(t.id) && (alle || !(String(t.id) in bestand)),
  )
}
