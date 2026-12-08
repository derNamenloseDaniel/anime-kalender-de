import { useEffect, useState } from 'react'
import type { ReleaseEvent } from '@shared/types.ts'
import { bestaetigtAm, sichtungsZeit } from '@shared/ausbleiben-sichtung.ts'
import { holeSichtungen } from '../../lib/messer-sichtung.ts'

type Uebersetzer = (k: string, v?: Record<string, string | number>) => string

/**
 * **„bestätigt 15:30“ klein unter der Fälligkeit** (Daniel, 22.11.2026; `docs/wissen/design-regeln.md` Abschnitt 14):
 * Die Hauptzeile „Folge 9 seit 15:30 Uhr“ bleibt Behauptung. Hat der Ausbleiben-Messer die deutsche Fassung genau dieses
 * Termins gesehen, steht der Nachweis hier darunter, sonst nichts (auch bei Ausfall der Route).
 *
 * Gerendert wird das nur für eine fällige Folge im offenen Panel (`KastenKopfblock`); erst dann wird die Route gefragt.
 */
export function MesserBestaetigt({ e, T }: { e: ReleaseEvent; T: Uebersetzer }) {
  const [am, setAm] = useState<number | null>(null)
  useEffect(() => {
    let aktiv = true
    setAm(null)
    void holeSichtungen(Date.now()).then((s) => {
      if (aktiv) setAm(bestaetigtAm(e, s))
    })
    return () => {
      aktiv = false
    }
  }, [e])
  if (am === null) return null
  return <p className="mt-0.5 text-t4 text-ak-leise" data-messer-bestaetigt="">{T('antwort.bestaetigt', { zeit: sichtungsZeit(am) })}</p>
}
