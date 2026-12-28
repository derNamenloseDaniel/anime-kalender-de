import { createContext, useContext, useState, type ReactNode, type RefObject } from 'react'
import { kachelBildPlan, kachelCover } from '../lib/kachel-bild.ts'
import { stelleVon } from '../lib/reiter-stelle.ts'
import { useKachelBilderFrei } from '../lib/use-kachel-bilder.ts'

/** Ob die späten Kachelbilder laden dürfen; ohne Raster darum herum immer. */
const BilderFrei = createContext(true)

/**
 * Gibt die Bilder der Kacheln in `raster` nacheinander frei (`kachel-bild.ts`). Eigener Baustein um die Karten herum: Eine Freigabe zeichnet so nur die Bilder neu, nicht
 * alle sechzig Karten.
 */
export function KachelBildFreigabe({ raster, children }: { raster: RefObject<HTMLElement | null>; children: ReactNode }) {
  /* Wer zurückkommt, steht vielleicht tief in der Liste: Dort warteten die Bilder sonst bis zur Frist auf die ersten Kacheln, die niemand sieht. */
  const [zurueck] = useState(() => stelleVon('datenbank') !== undefined)
  const bilderFrei = useKachelBilderFrei(raster) || zurueck
  return <BilderFrei.Provider value={bilderFrei}>{children}</BilderFrei.Provider>
}

/** Das Cover einer Datenbank-Kachel an Stelle `nr` der Liste; ohne Angabe (andere Aufrufer) lazy, mit Quelle. */
export function KachelBild({ cover, nr, keinDub }: { cover: string; nr?: number; keinDub: boolean }) {
  const plan = kachelBildPlan(nr, useContext(BilderFrei))
  return (
    <img
      {...(plan.mitQuelle ? kachelCover(cover) : {})}
      data-kachel-bild=""
      alt=""
      loading={plan.loading}
      fetchPriority={plan.fetchPriority}
      className={[
        'h-full w-full object-cover transition group-hover:scale-105',
        // Entsättigt statt blass: Ein blasses Bild sieht nach
        // Ladefehler aus, ein graues nach Absicht. Beim Zeigen
        // kommt die Farbe zurück — dann schaut jemand genau hin.
        keinDub ? 'opacity-80 grayscale group-hover:opacity-100 group-hover:grayscale-0' : '',
      ].join(' ')}
    />
  )
}
