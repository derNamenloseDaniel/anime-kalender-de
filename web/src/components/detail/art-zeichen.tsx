import { TITELART_WORT, type Titelart } from '@shared/titelart.ts'
import { CoverStreifen } from '../cover-streifen.tsx'

/* Ein Zeichen je Art, Strichzeichnung im 24er-Raster wie die Knöpfe unter dem Kopf. */
const PFADE: Record<Titelart, string> = {
  serie: 'M7 3h10M5 7h14M3 11h18v10H3z',
  kurzserie: 'M7 6h10M4 10h16v10H4z',
  film: 'M3 4h18v16H3zM7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4',
  special: 'M12 3l9 9-9 9-9-9z',
  musikvideo: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm11-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
}

export function ArtZeichen({ art, klasse }: { art: Titelart; klasse: string }) {
  return (
    <svg viewBox="0 0 24 24" className={klasse} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PFADE[art]} />
    </svg>
  )
}

/*
 * Je Art eine eigene Fläche, in beiden Themen gleich (`ak-immer-dunkel`, der Streifen liegt auf dem Cover): Serie ruhig dunkel,
 * Film hell, Special violett, Musikvideo grün. Kein Akzent-Orange und keine Anbieterfarbe; Wort und Zeichen stehen immer dabei.
 */
const FLAECHE: Record<Titelart, string> = {
  serie: 'bg-ak-grund text-ak-text',
  kurzserie: 'bg-ak-grund text-ak-text',
  film: 'bg-ak-text text-ak-grund',
  special: 'bg-ak-katalog text-ak-grund',
  musikvideo: 'bg-ak-finale text-ak-grund',
}

/** Die Art als Streifen am unteren Rand des Posters (Issue 7914). Klicks gehen an das Poster darunter. */
export function ArtStreifen({ art }: { art: Titelart }) {
  return (
    <CoverStreifen data-titelart={art} className={`absolute inset-x-0 bottom-0 ak-immer-dunkel pointer-events-none flex items-center justify-center gap-1.5 rounded-b-xl text-[13px] font-bold ${FLAECHE[art]}`}>
      <ArtZeichen art={art} klasse="size-4 shrink-0" />
      {TITELART_WORT[art]}
    </CoverStreifen>
  )
}
