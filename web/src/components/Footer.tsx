import type { DataMeta } from '@shared/types.ts'
import { useLang } from '../lib/i18n.tsx'
import { SLOGAN } from '@shared/marke.ts'

/* Einmal angelegt statt bei jedem Aufruf von `toLocaleString`: jedes legt sonst ein neues Intl-Format an (Messung N-626: Footer 32 ms im Kalender). */
const ZAHL = new Intl.NumberFormat('de-DE')
const STAND = new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' })

export function Footer({ meta }: { meta: DataMeta }) {
  const { t } = useLang()
  const generated = new Date(meta.generatedAt)
  // Zwei Zeilen, mehr nicht: Zahlen und Stand, darunter die Wege. Die
  // Quellenliste hat eine eigene Ansicht bekommen — sie stand hier unter jeder
  // Seite und wurde nach dem ersten Lesen nie wieder gebraucht.
  return (
    <footer className="mt-10 border-t border-ak-linie pb-24 pt-4 text-xs text-ak-leise">
      <div className="mx-auto flex max-w-[1600px] flex-col gap-1 px-4">
        <p>
          <span className="font-semibold text-ak-text">{t('app.title')}</span>
          {' · '}
          {SLOGAN}
          {' · '}
          {/* Ein Datensatz vor dem ersten Bau mit `belegtCount` (Übergang 09.10.2026) kennt die Aufteilung nicht — dann ohne „belegt“. */}
          {t(meta.belegtCount === undefined ? 'footer.statsGesamt' : 'footer.stats', {
            titles: ZAHL.format(meta.titleCount),
            belegt: ZAHL.format(meta.belegtCount ?? 0),
            rest: ZAHL.format(meta.titleCount - (meta.belegtCount ?? 0)),
            releases: meta.releaseCount,
            events: meta.eventCount,
          })}
          {' · '}
          {t('footer.updated')}{' '}
          <time dateTime={meta.generatedAt}>
            {/* Ein unlesbares Datum zeigte bisher „Invalid Date“; `format` würde stattdessen werfen. */}
            {Number.isNaN(generated.getTime()) ? generated.toLocaleString('de-DE') : STAND.format(generated)}
          </time>
        </p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1">
          <a className="hover:underline" href="#/quellen">
            {t('footer.sources')}
          </a>
          <a className="hover:underline" href="#/impressum">
            {t('view.impressum')}
          </a>
          <a className="hover:underline" href="#/datenschutz">
            {t('view.datenschutz')}
          </a>
          <a className="hover:underline" href="#/abo">
            {t('view.abo')}
          </a>
          <a
            className="hover:underline"
            href="https://github.com/derNamenloseDaniel/anime-kalender-de"
            target="_blank"
            rel="noreferrer noopener"
          >
            {t('footer.code')}
          </a>
        </p>
      </div>
    </footer>
  )
}
