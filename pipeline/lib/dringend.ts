import type { ReleaseEvent, Title } from '../../shared/types.ts'
import { saisonZeitraum, type Saison } from '../../shared/saison.ts'
import { addDays } from '../../shared/time.ts'

/** So weit zurück und voraus zählt „dringend“. */
const NAH_TAGE = 60
/** Ohne Enddatum gilt ein Titel so lange nach dem Start als laufend: zwei Staffelhälften. */
const OHNE_ENDE_TAGE = 180

type Lauf = Pick<Title, 'jpStart' | 'jpYear' | 'jpSeason' | 'jpEnd'>

/** Der japanische Start: der Tag, sonst der erste Tag der Saison. Nur ein Jahr genügt nicht. */
function startTag(t: Lauf): string | undefined {
  if (t.jpStart) return t.jpStart
  return t.jpYear && t.jpSeason ? saisonZeitraum({ jahr: t.jpYear, saison: t.jpSeason as Saison })[0] : undefined
}

/** Läuft der Titel heute, oder lief er in den letzten `NAH_TAGE` Tagen? */
export function laeuftOderLief(t: Lauf, heute: string): boolean {
  const start = startTag(t)
  if (!start || start > heute) return false
  return t.jpEnd ? t.jpEnd >= addDays(heute, -NAH_TAGE) : start >= addDays(heute, -OHNE_ENDE_TAGE)
}

/**
 * Die Titel, die ein Sammler mit Obergrenze zuerst holt: sie laufen, liefen oder starten binnen `NAH_TAGE` Tagen,
 * oder haben in diesem Fenster einen Termin im Kalender.
 */
export function dringendeTitel(titles: (Lauf & { id: number })[], termine: readonly Pick<ReleaseEvent, 'titleId' | 'date'>[], heute: string): Set<number> {
  const von = addDays(heute, -NAH_TAGE)
  const bis = addDays(heute, NAH_TAGE)
  const mitTermin = new Set(termine.filter((e) => e.date >= von && e.date <= bis).map((e) => e.titleId))
  const startetBald = (t: Lauf): boolean => {
    const start = startTag(t)
    return !!start && start > heute && start <= bis
  }
  return new Set(titles.filter((t) => mitTermin.has(t.id) || laeuftOderLief(t, heute) || startetBald(t)).map((t) => t.id))
}
