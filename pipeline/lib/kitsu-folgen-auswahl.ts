import type { Title } from '../../shared/types.ts'
import { diffDays } from '../../shared/time.ts'
import { laeuftOderLief } from './dringend.ts'

/** `am`: Tag der letzten Abfrage; Einträge von vor dem 28.12.2026 haben keinen. */
export type KitsuEintrag = { k: number | null; f: [number, string, number][]; am?: string }

/** So lange ruht ein Titel, bevor Kitsu erneut gefragt wird. */
const WIEDER_TAGE = 14

/**
 * Wen der Kitsu-Lauf abfragt, vor `--limit`: Titel mit 2 bis 200 Folgen, MAL-Kennung und Lücke in der Folgenliste (`hatLuecke`), die noch nie
 * gefragt wurden (`alle` fragt auch die bekannten). Läuft ein Titel oder lief er eben erst, wird er nach `WIEDER_TAGE` erneut gefragt, denn Kitsu
 * trägt Folgen mit der Zeit nach; diese stehen vorn. Beendete Titel werden einmal gefragt.
 */
export function kitsuKandidaten<T extends Pick<Title, 'id' | 'malId' | 'episodes' | 'jpStart' | 'jpYear' | 'jpSeason' | 'jpEnd'>>(
  liste: T[],
  bestand: Record<string, KitsuEintrag>,
  hatLuecke: (id: number) => boolean,
  alle: boolean,
  heute: string,
): T[] {
  const wieder = (t: T): boolean => {
    const e = bestand[String(t.id)]
    return !!e && laeuftOderLief(t, heute) && (!e.am || diffDays(e.am, heute) >= WIEDER_TAGE)
  }
  return liste
    .filter((t) => (t.episodes ?? 0) >= 2 && (t.episodes ?? 0) <= 200 && t.malId && hatLuecke(t.id) && (alle || !(String(t.id) in bestand) || wieder(t)))
    .sort((a, b) => Number(wieder(b)) - Number(wieder(a)))
}
