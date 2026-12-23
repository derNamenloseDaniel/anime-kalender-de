import { TITELART_WORT, type Titelart } from '@shared/titelart.ts'

/* Ein Zeichen je Art, Strichzeichnung im 24er-Raster wie die Knöpfe unter dem Kopf. */
const PFADE: Record<Titelart, string> = {
  serie: 'M7 3h10M5 7h14M3 11h18v10H3z',
  kurzserie: 'M7 6h10M4 10h16v10H4z',
  film: 'M3 4h18v16H3zM7 4v16M17 4v16M3 9h4M3 15h4M17 9h4M17 15h4',
  special: 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1-5.4-2.9-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z',
  musikvideo: 'M9 18V5l11-2v13M9 18a3 3 0 1 1-6 0 3 3 0 0 1 6 0zm11-2a3 3 0 1 1-6 0 3 3 0 0 1 6 0z',
}

export function ArtZeichen({ art, klasse }: { art: Titelart; klasse: string }) {
  return (
    <svg viewBox="0 0 24 24" className={klasse} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PFADE[art]} />
    </svg>
  )
}

/** Die Art direkt über dem Titel: Zeichen und Wort zusammen, nie nur Farbe (Issue 7914). */
export function ArtMarke({ art }: { art: Titelart }) {
  return (
    <p data-titelart={art} className="flex items-center gap-1 text-t4 font-bold uppercase tracking-wide text-ak-text">
      <ArtZeichen art={art} klasse="size-3.5 shrink-0" />
      {TITELART_WORT[art]}
    </p>
  )
}
