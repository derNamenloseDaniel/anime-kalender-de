import { useId, useState } from 'react'
import type { Translate } from '../../lib/i18n.tsx'
import type { Plot } from './plot.ts'
import { LIZENZ_SEITEN } from '@shared/lizenzen.ts'

const linkKlasse = '-my-3 inline-flex min-h-11 items-center underline decoration-ak-sehr-leise/50 underline-offset-2 hover:text-ak-text'
const knopfKlasse = '-my-3 inline-flex min-h-11 cursor-pointer items-center underline decoration-ak-sehr-leise/50 underline-offset-2 hover:text-ak-text'

/** Anbietername wie auf der Quelle selbst: aus der Adresse („anisearch.de") wird „aniSearch". */
const quelleLabel = (name: string): string => (name === 'anisearch.de' ? 'aniSearch' : name === 'anilist.co' ? 'AniList' : name === 'themoviedb.org' ? 'TMDB' : name)

/** Quellen und Lizenz hinter „anime-kalender.de“: Wikipedia verlangt Namensnennung und Lizenz (CC BY-SA); nichts davon steht auf dem ersten Blick. */
function QuellenListe({ plot, t }: { plot: Plot; t: Translate }) {
  const quellen = plot.eigen?.quellen ?? (plot.quelle ? [{ name: quelleLabel(plot.quelle.name), url: plot.quelle.url }] : [])
  const lizenz = plot.eigen?.lizenz
  const lizenzSeite = lizenz ? LIZENZ_SEITEN[lizenz] : undefined
  if (quellen.length === 0) return null
  return (
    <p className="mt-1 flex flex-wrap gap-x-1 gap-y-3">
      {t('detail.plotBasis')}
      {quellen.map((q, i) => (
        <span key={q.url}>
          {i > 0 && ' · '}
          <a href={q.url} target="_blank" rel="noopener noreferrer" className={linkKlasse}>
            {q.name} ↗
          </a>
        </span>
      ))}
      {lizenz && ' · '}
      {lizenzSeite ? (
        <a href={lizenzSeite} target="_blank" rel="noopener noreferrer" className={linkKlasse}>
          {lizenz} ↗
        </a>
      ) : (
        lizenz
      )}
    </p>
  )
}

/**
 * Fuß der Karte „Handlung“: **genau eine** Quelle, „anime-kalender.de“, denn der Satz ist von uns; ein Tipp öffnet darunter die Erklärung
 * samt Quellen und Lizenz (Tooltips gehen am Handy nach drei Sekunden zu).
 */
export function HandlungFuss({ plot, t }: { plot: Plot; t: Translate }) {
  const [hinweisOffen, setHinweisOffen] = useState(false)
  const hinweisId = useId()
  return (
    <>
      <div className="mt-2 text-right text-t4 text-ak-leise">
        {t('detail.plotQuelle')}{' '}
        <button type="button" onClick={() => setHinweisOffen((v) => !v)} aria-expanded={hinweisOffen} aria-controls={hinweisId} className={knopfKlasse}>
          anime-kalender.de ⓘ
        </button>
      </div>
      {hinweisOffen && (
        <div id={hinweisId} className="mt-2 rounded-xl border border-ak-rand bg-ak-flaeche-2 p-3 text-t4 text-ak-text/85">
          <p>{t('detail.plotUnserHinweis')}</p>
          <QuellenListe plot={plot} t={t} />
        </div>
      )}
    </>
  )
}
