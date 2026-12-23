import type { ReactNode } from 'react'
import type { Gruppe } from './stream-pillen.ts'

/*
  Farbe und Zeichen je Bereich (Daniel, 03.12.2026: „each category needs an icon and a background color … kauf/leihe needs a coin icon,
  so its more visually obvious that it requires payment“; danach: jeder Bereich ein Kasten, das Label als Reiter oben links wie bei „Kostenlos“).
  Kasten = getönter Grund mit Rand in der Bereichsfarbe; Reiter = gefüllt mit der Textfarbe der Rolle, Schrift in `flaeche`
  (Kontrast in `tools/design-kontrast.mjs`: flaeche auf gut-text/info-text/warnung-text/tv/leise, alle über 5,5 : 1).
*/
const STIL: Record<Gruppe, { kasten: string; reiter: string }> = {
  frei: { kasten: 'bg-ak-gut-grund ring-ak-gut/30', reiter: 'bg-ak-gut-text text-ak-flaeche' },
  abo: { kasten: 'bg-ak-info-grund ring-ak-info/30', reiter: 'bg-ak-info-text text-ak-flaeche' },
  kauf: { kasten: 'bg-ak-warnung-grund ring-ak-warnung/30', reiter: 'bg-ak-warnung-text text-ak-flaeche' },
  /* `tv-grund` hebt sich dunkel kaum vom Kasten ab: in beiden Themen die Senderfarbe als 10-%-Tönung. */
  tv: { kasten: 'bg-ak-tv/10 ring-ak-tv/30', reiter: 'bg-ak-tv text-ak-flaeche' },
  unbekannt: { kasten: 'bg-ak-flaeche-2 ring-ak-rand', reiter: 'bg-ak-leise text-ak-flaeche' },
  offen: { kasten: 'bg-ak-flaeche-2 ring-ak-rand', reiter: 'bg-ak-leise text-ak-flaeche' },
}

/** Zeichen im Strichstil der Aktionsknöpfe (`aktionen.tsx`): 24er-Raster, Strich in der Textfarbe des Reiters. */
const ZEICHEN: Record<Gruppe, ReactNode> = {
  /* Haken im Kreis: ohne Bedingung zu sehen. */
  frei: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m8.5 12.3 2.4 2.4 4.6-5" />
    </>
  ),
  abo: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m10 8.5 5 3.5-5 3.5Z" />
    </>
  ),
  /* Münze mit Euro-Zeichen: Hier kostet das Ansehen. */
  kauf: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M14.8 9.3a3.7 3.7 0 1 0 0 5.4M8.4 11h4.6M8.4 13h4.6" />
    </>
  ),
  tv: (
    <>
      <rect x="3" y="7" width="18" height="12" rx="2" />
      <path d="m8 3.5 4 3.5 4-3.5" />
    </>
  ),
  unbekannt: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12h.01M12 12h.01M16 12h.01" />
    </>
  ),
  offen: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.6 9.6a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1.1.9-1.1 1.6M12 16.6h.01" />
    </>
  ),
}

/** Ein Bereich unter „Auf Deutsch verfügbar“: getönter Kasten, das Wort als gefüllter Reiter bündig oben links, darunter die Pillen. */
export function BereichKasten({ gruppe, text, hinweis, children }: { gruppe: Gruppe; text: string; /** Kleiner Satz neben dem Reiter („alle mit deutscher Synchro“). */ hinweis?: string; children: ReactNode }) {
  const stil = STIL[gruppe]
  return (
    /* `data-bereich` liest der Seiten-Detektiv (`tools/daten-detektiv/seite-kasten.ts`). */
    <div data-bereich={gruppe} className={`flex flex-col rounded-lg ring-1 ring-inset ${stil.kasten}`}>
      <div className="flex items-start justify-between gap-2">
      <span className={`inline-flex items-center gap-1 self-start rounded-br-lg rounded-tl-lg py-0.5 pl-1.5 pr-2.5 text-t5 font-bold uppercase tracking-[.06em] ${stil.reiter}`}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="size-3 shrink-0" aria-hidden="true">
          {ZEICHEN[gruppe]}
        </svg>
        {text}
      </span>
      {hinweis && <span data-kasten-hinweis className="pr-2 pt-0.5 text-right text-t5 text-ak-leise">{hinweis}</span>}
      </div>
      <div className="px-1.5 pb-1.5 pt-1.5">{children}</div>
    </div>
  )
}
