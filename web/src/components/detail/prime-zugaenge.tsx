import type { CSSProperties } from 'react'
import { PLATFORMS } from '@shared/types.ts'
import { useLang } from '../../lib/i18n.tsx'
import { kanaeleVon } from './kanal-zeile.ts'

/** Zu welchem Anbieter eine Pille gehört und über welche Zugänge; danach fasst der Kasten zusammen. `id`: Plattform, sonst der Name des Shops. */
export interface PillenAnbieter {
  id: keyof typeof PLATFORMS | (string & {})
  /** Der eine Kanal, über den der Weg läuft. */
  kanal?: string
  /** Alle Kanäle derselben Seite. */
  kanaele?: string[]
  /** Die Prüfung der Seite nennt Prime selbst (`StreamLink.imPrimeAbo`). */
  imPrimeAbo?: boolean
  /** Kauf oder Leihe; sichtbar nur, wo der Weg nicht ohnehin unter „Kauf / Leihe“ steht. */
  kauf?: boolean
}

/** Hat der Weg ein Zeichen in `PrimeZugaenge`? */
export const hatZugang = (a: PillenAnbieter | undefined, mitKauf = false): boolean =>
  a?.id === 'primevideo' && Boolean(a.imPrimeAbo || kanaeleVon(a).length || (mitKauf && a.kauf))

const ZEICHEN = 'inline-flex min-h-[18px] items-center gap-0.5 whitespace-nowrap rounded-full px-1 py-px text-t5 font-bold'

/**
 * **Womit man bei Prime schauen kann, überall mit denselben Zeichen** (Daniel, 23.12.2026: „wieso 2 verschiedene pill-label für die selbe
 * aussage“, „‚in prime enthalten‘ besonders hervorgehoben“). Blau mit Haken: im Prime-Abo. Gelb: braucht das Abo dieses Kanals.
 * Ohne geprüfte Angabe steht nichts: „In Prime enthalten“ wird nie vermutet.
 */
export function PrimeZugaenge({ anbieter, mitKauf }: { anbieter?: PillenAnbieter; mitKauf?: boolean }) {
  const { t } = useLang()
  if (!anbieter || !hatZugang(anbieter, mitKauf)) return null
  return (
    <span data-zugaenge className="flex min-w-0 flex-wrap items-center gap-1 py-px" style={{ '--prime': PLATFORMS.primevideo.color } as CSSProperties}>
      {anbieter.imPrimeAbo && (
        <span data-im-prime className={`${ZEICHEN} bg-[color-mix(in_srgb,var(--prime)_24%,var(--ak-pille))] text-ak-text ring-1 ring-inset ring-[var(--prime)]`}>
          <svg aria-hidden viewBox="0 0 12 12" className="size-2.5 shrink-0" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 6.5l2.7 2.7L10 3.2" />
          </svg>
          {t('detail.inPrime')}
        </span>
      )}
      {kanaeleVon(anbieter).map((kanal) => (
        <span key={kanal} data-kanal={kanal} className={`${ZEICHEN} bg-ak-warnung-grund text-ak-warnung-text`}>
          {t('detail.kanalName', { name: kanal })}
        </span>
      ))}
      {mitKauf && anbieter.kauf && <span className={`${ZEICHEN} bg-ak-flaeche-2 text-ak-text`}>{t('bereich.kauf')}</span>}
    </span>
  )
}
