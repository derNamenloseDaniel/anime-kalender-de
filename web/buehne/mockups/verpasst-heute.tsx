import { nowHhMm, todayIso } from '@shared/time.ts'
import type { ReleaseEvent } from '@shared/types.ts'
import { VerpasstView } from '../../src/components/verpasst/VerpasstView.tsx'
import { ordneVerpasst, verpasstHeute } from '../../src/lib/verpasst.ts'
import { useDatensatz } from '../ausschnitte/datensatz.ts'
import { mockup, type Entwurf } from '../register.ts'

/**
 * Die Lage für den Bildbeleg des Reiters „Heute“ in „Verpasst?“ (Daniel, 11.12.2026): echte Termine des eingefrorenen Tages, nichts erfunden.
 * Favoriten sind bis zu zwei Titel mit einem Termin heute und einer, dessen jüngster Termin früher lag (Dragon Ball: Folge 23 im Fernsehen, 11.10. 01:55).
 */
export function waehleVerpasstFavoriten(events: readonly ReleaseEvent[], heute: string, jetzt: string): Set<number> {
  const alle = new Set(events.map((e) => e.titleId))
  const eintraege = ordneVerpasst(events, alle, {}, heute, jetzt)
  const von = (heuteTag: boolean, n: number) => eintraege.filter((e) => verpasstHeute(e, heute) === heuteTag).slice(0, n).map((e) => e.titelId)
  return new Set([...von(true, 2), ...von(false, 1)])
}

const VerpasstHeute: Entwurf = () => {
  const data = useDatensatz()
  if (!data) return null
  return <VerpasstView data={data} favorites={waehleVerpasstFavoriten(data.events, todayIso(), nowHhMm())} oeffne={() => undefined} />
}

mockup({
  name: 'verpasst-heute',
  titel: 'Verpasst?: Reiter „Heute“ auf der Karte',
  ausschnitt: 'entwurf',
  faelle: ['fernsehtag-dragon-ball'],
  mit360: true,
  zeiten: { 'Sonntag 11.10.2026, 20:00': '2026-10-11T20:00:00+02:00' },
  varianten: {
    A: { ersatz: {}, entwurf: VerpasstHeute, notiz: 'Echte Ansicht „Verpasst?“: Karten, deren jüngster Termin heute ist, tragen oben mittig den Reiter „Heute“.' },
  },
})
