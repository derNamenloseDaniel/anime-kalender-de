import { useLayoutEffect, useMemo, useState } from 'react'
import type { Kontext } from '@shared/empfehlung-vektor.ts'
import { MOSAIK_COVER, mosaikIds } from '@shared/entdecken-mosaik.ts'
import type { Title } from '@shared/types.ts'
import type { Dataset } from '../../lib/data.ts'

/**
 * Die Einleitung vor dem Pool: Aus der Kopfdatei (`data.teil`, `shared/start-koepfe.ts`) steht sie schon, bevor er da und gerechnet ist, mit denselben Covern in derselben
 * Reihenfolge. Nur das Mosaik: Duelle und Vorschläge warten auf den ganzen Bestand (Banner, Anbieter). Bis er da ist, bleiben die Cover der Kopfdatei stehen (`cover`).
 * „Los“ vor dem Pool gedrückt: der Ladehinweis statt der Einleitung, und die Reise beginnt, sobald er da ist.
 */
export function useVorab(data: Dataset, kontext: Kontext | undefined, fehler: boolean, neu: () => void): { zeigen: boolean; cover?: Map<number, Title>; mosaik: number[]; los: () => void } {
  const [cover] = useState(() => (data.teil ? data.titleById : undefined))
  const mosaik = useMemo(() => (kontext || !cover ? mosaikIds(kontext?.datei.einstiege ?? [], MOSAIK_COVER) : [...cover.keys()]), [kontext, cover])
  const [wartetAufLos, setWartetAufLos] = useState(false)
  useLayoutEffect(() => {
    if (!kontext || !wartetAufLos) return
    setWartetAufLos(false)
    neu()
  }, [kontext, wartetAufLos, neu])
  return { zeigen: !kontext && !fehler && !wartetAufLos && cover !== undefined, cover, mosaik, los: kontext ? neu : () => setWartetAufLos(true) }
}
