import type { ReactNode } from 'react'
import type { Gruppe } from './stream-pillen.ts'

type Kopfart = Exclude<Gruppe, 'frei'>

/*
  Farbe und Zeichen je Bereich (Daniel, 03.12.2026: „each category needs an icon and a background color … kauf/leihe needs a coin icon,
  so its more visually obvious that it requires payment“). Nur `ak-*`-Rollen mit geprüftem Kontrast (`tools/design-kontrast.mjs`:
  info-text/info-grund, warnung-text/warnung-grund, tv/tv-grund; leise auf flaeche-2 wie die Blase „Sprache offen“). Der grüne Block „Kostenlos“ bleibt.
*/
const STIL: Record<Kopfart, string> = {
  abo: 'bg-ak-info-grund text-ak-info-text ring-ak-info/30',
  kauf: 'bg-ak-warnung-grund text-ak-warnung-text ring-ak-warnung/30',
  /* `tv-grund` hebt sich dunkel kaum vom Kasten ab: in beiden Themen die Senderfarbe als 10-%-Tönung (Text hell 4,8 : 1, dunkel über 7 : 1, von Hand gerechnet). */
  tv: 'bg-ak-tv/10 text-ak-tv ring-ak-tv/30',
  unbekannt: 'bg-ak-flaeche-2 text-ak-leise ring-ak-rand',
  offen: 'bg-ak-flaeche-2 text-ak-leise ring-ak-rand',
}

/** Zeichen im Strichstil der Aktionsknöpfe (`aktionen.tsx`): 24er-Raster, Strich in der Textfarbe des Kopfs. */
const ZEICHEN: Record<Kopfart, ReactNode> = {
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

/** Überschrift eines Bereichs unter „Auf Deutsch verfügbar“: Plakette mit Zeichen und Wort in der Farbe des Bereichs. */
export function BereichKopf({ gruppe, text }: { gruppe: Kopfart; text: string }) {
  return (
    <span className={`inline-flex items-center gap-1.5 self-start rounded-full py-1 pl-2 pr-3 text-t5 font-bold uppercase tracking-[.08em] ring-1 ring-inset ${STIL[gruppe]}`}>
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-3.5 shrink-0" aria-hidden="true">
        {ZEICHEN[gruppe]}
      </svg>
      {text}
    </span>
  )
}
