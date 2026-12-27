import { addDays } from '../../shared/time.ts'

/**
 * So lange nach seinem Tag bleibt ein Termin noch gelesen: Eine verschobene Disc hängt an der Lesung mit dem alten Tag, bis der neue da ist. Von 138
 * Verschiebungen in den Anime2You-Meldungen (27.12.2026) sind 123 höchstens 60 Tage weit.
 */
export const NACHFRIST_TAGE = 60
/** Spätestens dann fällt eine Lesung, auch wenn ihr Tag noch kommt: Schutz vor unbegrenztem Wachsen und vor verlesenen Jahren. */
export const LAENGSTENS_TAGE = 540

const TAG = /^\d{4}-\d{2}-\d{2}$/

/**
 * **Eine Lesung bleibt, solange ihr Tag noch kommt** (27.12.2026: Demon Slave Staffel 2 Vol. 2, Disc am 21.05.2027, wäre am 17.03. aus dem Kalender gefallen,
 * 91 Tage nach dem Lesen). Gilt neben der festen Frist des jeweiligen Speichers; `gelesen` ist der Tag, ab dem dessen Frist zählt. Ohne vollen Tag nie.
 */
export function bleibtBisZumTermin(gelesen: string, tag: string | null | undefined, heute: string): boolean {
  return Boolean(tag && TAG.test(tag)) && tag! >= addDays(heute, -NACHFRIST_TAGE) && gelesen >= addDays(heute, -LAENGSTENS_TAGE)
}
