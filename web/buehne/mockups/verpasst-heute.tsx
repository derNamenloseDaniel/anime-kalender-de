import { nowHhMm, todayIso } from '@shared/time.ts'
import type { ReleaseEvent } from '@shared/types.ts'
import { VerpasstView } from '../../src/components/verpasst/VerpasstView.tsx'
import { ordneVerpasst, verpasstTag } from '../../src/lib/verpasst.ts'
import { useDatensatz } from '../ausschnitte/datensatz.ts'
import { mockup, type Entwurf } from '../register.ts'

/**
 * Die Lage für den Bildbeleg der Reiter „Heute“ und „Gestern“ in „Verpasst?“ (Daniel, 11. und 14.12.2026): echte Termine des eingefrorenen Tages, nichts erfunden.
 * Favoriten sind je ein Titel mit jüngstem Termin heute, gestern und früher (Dragon Ball: Folge 23 im Fernsehen, 11.10. 01:55).
 */
export function waehleVerpasstFavoriten(events: readonly ReleaseEvent[], heute: string, jetzt: string): Set<number> {
  const alle = new Set(events.map((e) => e.titleId))
  const eintraege = ordneVerpasst(events, alle, {}, heute, jetzt)
  const von = (tag: ReturnType<typeof verpasstTag>) => eintraege.find((e) => verpasstTag(e, heute) === tag)?.titelId
  return new Set([von('heute'), von('gestern'), von(undefined)].filter((id): id is number => id !== undefined))
}

const VerpasstHeute: Entwurf = () => {
  const data = useDatensatz()
  if (!data) return null
  return <VerpasstView data={data} favorites={waehleVerpasstFavoriten(data.events, todayIso(), nowHhMm())} oeffne={() => undefined} />
}

mockup({
  name: 'verpasst-heute',
  titel: 'Verpasst?: Reiter „Heute“ und „Gestern“ auf der Karte',
  ausschnitt: 'entwurf',
  faelle: ['fernsehtag-dragon-ball'],
  mit360: true,
  zeiten: { 'Sonntag 11.10.2026, 20:00': '2026-10-11T20:00:00+02:00' },
  varianten: {
    A: { ersatz: {}, entwurf: VerpasstHeute, notiz: 'Echte Ansicht „Verpasst?“: Karten mit jüngstem Termin heute tragen den kräftigen Rand mit gefülltem Reiter „Heute“, gestern den zurückgenommenen Rand mit umrandetem Reiter „Gestern“, älter nichts.' },
  },
})
