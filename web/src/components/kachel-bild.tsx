import { createContext, useContext, useState, type ReactNode, type RefObject } from 'react'
import { KACHEL_BILD_WARTET } from '../lib/bild-fertig.ts'
import { KACHEL_BILD_FRUEH, kachelBildPlan, kachelCover } from '../lib/kachel-bild.ts'
import { stelleVon } from '../lib/reiter-stelle.ts'
import { useBildGezeichnet } from '../lib/use-bild-gezeichnet.ts'
import { useKachelBilderFrei } from '../lib/use-kachel-bilder.ts'

/** Ob die späten Kachelbilder laden dürfen; ohne Raster darum herum immer. */
const BilderFrei = createContext(true)
/** Wie viele frühe schon dran sind. */
const Fruehe = createContext(KACHEL_BILD_FRUEH)

/** Aus der Kopfdatei eins nach dem anderen, sonst alle frühen zugleich. */
function useFruehe(raster: RefObject<HTMLElement | null>, ausKopf: boolean): number {
  const erstes = useBildGezeichnet(raster, ausKopf)
  const zweites = useBildGezeichnet(raster, ausKopf && erstes, 1)
  if (!ausKopf || zweites) return KACHEL_BILD_FRUEH
  return erstes ? 2 : 1
}

/**
 * Gibt die Bilder der Kacheln in `raster` nacheinander frei (`kachel-bild.ts`). Eigener Baustein um die Karten herum: Eine Freigabe zeichnet so nur die Bilder neu, nicht
 * alle sechzig Karten. `ausKopf`: Die Liste steht erst aus der Kopfdatei.
 */
export function KachelBildFreigabe({ raster, ausKopf, children }: { raster: RefObject<HTMLElement | null>; ausKopf: boolean; children: ReactNode }) {
  /* Wer zurückkommt, steht vielleicht tief in der Liste: Dort warteten die Bilder sonst bis zur Frist auf die ersten Kacheln, die niemand sieht. */
  const [zurueck] = useState(() => stelleVon('datenbank') !== undefined)
  const bilderFrei = useKachelBilderFrei(raster) || zurueck
  const fruehe = useFruehe(raster, ausKopf)
  return (
    <BilderFrei.Provider value={bilderFrei}>
      <Fruehe.Provider value={fruehe}>{children}</Fruehe.Provider>
    </BilderFrei.Provider>
  )
}

/** Das Cover einer Datenbank-Kachel an Stelle `nr` der Liste; ohne Angabe (andere Aufrufer) lazy, mit Quelle. */
export function KachelBild({ cover, nr, keinDub }: { cover: string; nr?: number; keinDub: boolean }) {
  const plan = kachelBildPlan(nr, useContext(BilderFrei), useContext(Fruehe))
  return (
    <img
      {...(plan.mitQuelle ? kachelCover(cover) : {})}
      data-kachel-bild={plan.wartet ? KACHEL_BILD_WARTET : ''}
      alt=""
      loading={plan.loading}
      fetchPriority={plan.fetchPriority}
      className={[
        'h-full w-full object-cover transition group-hover:scale-105',
        // Entsättigt statt blass: Ein blasses Bild sieht nach
        // Ladefehler aus, ein graues nach Absicht. Beim Zeigen
        // kommt die Farbe zurück — dann schaut jemand genau hin.
        keinDub ? 'opacity-80 grayscale group-hover:opacity-100 group-hover:grayscale-0' : '',
        // Ohne Quelle zeichnet der Browser einen grauen Rahmen um den leeren Platz.
        plan.mitQuelle ? '' : 'invisible',
      ].join(' ')}
    />
  )
}
