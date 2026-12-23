import { useState } from 'react'
import { addDays, berlinToUtc, todayIso } from '@shared/time.ts'
import { useNeuZeichnenUm } from './zeitpunkt-takt.ts'

/**
 * Der Berliner Tag, und die Komponente zeichnet neu, sobald er wechselt: Ohne das behielt ein offener Tab nach Mitternacht „heute“ auf dem
 * Vortag (Monat, News) und „ab“-Angaben auf dem alten Stand. Ein Timer auf den Tageswechsel, kein Takt; im verborgenen Tab keiner.
 */
export function useHeute(): string {
  const [, setStand] = useState(todayIso)
  const heute = todayIso()
  useNeuZeichnenUm(berlinToUtc(addDays(heute, 1)).getTime(), () => setStand(todayIso()))
  return heute
}
