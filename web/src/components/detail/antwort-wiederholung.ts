import { dubAbdeckung } from '@shared/dub-grenze.ts'
import type { ReleaseEvent, Title } from '@shared/types.ts'

/**
 * Die Termine ohne die Wiederholung bei einem Anbieter, deren Folgen anderswo schon alle mit Bereichen belegt deutsch liegen (Oshi no Ko:
 * Joyn sendet ab 26.12.2026 wöchentlich, Crunchyroll führt 1–11 seit Jahren). Ein Weg ohne Folgenbereiche belegt das nicht (Overgeared).
 */
export function ohneWiederholungen(title: Title, events: ReleaseEvent[], gesamt: number | undefined): ReleaseEvent[] {
  const komplett = (title.streams ?? []).filter((s) => s.dub === true && s.dubRanges?.length && gesamt && dubAbdeckung(s.dubRanges, gesamt).vollstaendig)
  return komplett.length ? events.filter((e) => !komplett.some((s) => s.platform !== e.platform)) : events
}
