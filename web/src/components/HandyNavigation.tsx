import type { ReactNode } from 'react'
import type { ViewId } from '../lib/router.ts'
import type { Bereich } from '../lib/bereiche.ts'
import { useLang, type TranslationKey } from '../lib/i18n.tsx'
import { KalenderZeichen, NewsZeichen, RasterZeichen, SternZeichen } from './kalender/Zeichen.tsx'
import { SaisonZeichen } from './saison-zeichen.tsx'
import { VerpasstZeichen } from './verpasst-zeichen.tsx'

/**
 * **Auf dem Handy steht die Navigation oben in der Kopfleiste** — Kalender, Datenbank, News, Saison,
 * „Verpasst?“ und Entdecken (Einstellungen liegen im Burger-Menü). Unten, in Daumenreichweite, sitzt seit 12.10.2026 die
 * Werkzeugleiste der Ansicht
 * (`filter/Werkzeugleiste.tsx`); die Navigation rollt mit der Kopfleiste beim Abwärtsscrollen ein.
 */
export function HandyNavigation({
  aktiv,
  onView,
  kalender,
}: {
  aktiv: Bereich | undefined
  onView: (v: ViewId) => void
  /** Woche oder Monat — „Kalender" behält die gewählte Ansicht. */
  kalender: ViewId
}) {
  const { t } = useLang()
  const eintrag = (an: boolean, label: string, zeichen: ReactNode, onClick: () => void, key: string, voll?: string) => (
    <button
      key={key}
      data-nav={key}
      type="button"
      onClick={onClick}
      aria-current={an ? 'page' : undefined}
      aria-label={voll}
      className={[
        'flex h-12 min-w-0 flex-auto cursor-pointer flex-col items-center justify-center gap-0.5 rounded-2xl px-1 text-xs transition',
        an ? 'bg-ak-gewaehlt font-bold text-ak-auf-gewaehlt' : 'font-semibold text-ak-leise hover:text-ak-text',
      ].join(' ')}
    >
      {zeichen}
      <span className="max-w-full truncate max-[389px]:text-[11px] max-[389px]:tracking-tight">{label}</span>
    </button>
  )
  return (
    <nav
      aria-label={t('nav.bereich')}
      /* Sechs Plätze nach Inhalt verteilt statt fester Spalten: „News“ gibt „Datenbank“ und „Entdecken“ Platz (360 px, 07.12.2026). */
      className="ak-tz-handynav flex justify-between border-t border-ak-linie pl-[max(0.375rem,env(safe-area-inset-left))] pr-[max(0.375rem,env(safe-area-inset-right))] py-1 md:hidden"
    >
      {eintrag(aktiv === 'kalender', t('nav.kalender'), <KalenderZeichen />, () => onView(kalender), 'kalender')}
      {eintrag(aktiv === 'datenbank', t('view.datenbank' as TranslationKey), <RasterZeichen />, () => onView('datenbank'), 'datenbank')}
      {eintrag(aktiv === 'news', t('view.news'), <NewsZeichen />, () => onView('news'), 'news')}
      {eintrag(aktiv === 'saison', t('view.saison' as TranslationKey), <SaisonZeichen />, () => onView('saison'), 'saison')}
      {eintrag(aktiv === 'verpasst', t('view.verpasst'), <VerpasstZeichen />, () => onView('verpasst'), 'verpasst')}
      {eintrag(aktiv === 'entdecken', t('view.entdecken' as TranslationKey), <SternZeichen />, () => onView('entdecken'), 'entdecken')}
    </nav>
  )
}
