import { useRef } from 'react'
import { MOSAIK_GANZ_IM_BILD } from '@shared/entdecken-mosaik.ts'
import type { Title } from '@shared/types.ts'
import { MOSAIK_COVER_BREITE, MOSAIK_DICHTE } from '../../lib/cover.ts'
import { useKachelBilderFrei } from '../../lib/use-kachel-bilder.ts'
import { Cover } from './bilder.tsx'

const SPALTEN = 6
const JE_SPALTE = 4

/**
 * Treibendes Cover-Mosaik mit Schleier: der Hintergrund der Einleitung und der Fortsetzen-Seite. Die Cover kommen, sobald ihre Titel da sind: zuerst die beiden, die am
 * Handy ganz im Bild stehen (eines davon ist das größte Bild), danach die übrigen (`kachel-bild.ts`). Sonst teilen sich zwanzig Bilder die Leitung.
 */
export function MosaikHintergrund({ titel, ids }: { titel?: Map<number, Title>; ids: number[] }) {
  const mosaik = Array.from({ length: SPALTEN }, (_, s) => Array.from({ length: JE_SPALTE }, (_, i) => ids[(s * JE_SPALTE + i) % Math.max(1, ids.length)]))
  const raster = useRef<HTMLDivElement>(null)
  const frei = useKachelBilderFrei(raster, true)
  return (
    <>
      {titel && ids.length > 0 && (
        <div ref={raster} className="empf-mosaik" aria-hidden>
          {mosaik.map((spalte, s) => (
            <div key={s} className="empf-spalte" style={{ animationDelay: `-${s * 7}s` }}>
              {spalte.map((id, i) => {
                const zuerst = MOSAIK_GANZ_IM_BILD.includes(s * JE_SPALTE + i)
                return zuerst || frei ? <Cover key={i} titel={titel.get(id)} breite={MOSAIK_COVER_BREITE} dichte={MOSAIK_DICHTE} hoch={zuerst} merkmal={zuerst || undefined} /> : <img key={i} alt="" />
              })}
            </div>
          ))}
        </div>
      )}
      <div className="empf-schleier" />
    </>
  )
}
