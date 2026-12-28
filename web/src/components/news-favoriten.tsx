import type { NewsEintrag } from '@shared/types.ts'
import { useLang } from '../lib/i18n.tsx'
import type { NewsListe } from '../lib/use-news-liste.ts'
import type { useNewsAufklappen } from '../lib/use-news-aufklappen.ts'
import { NewsZeilen } from './news-ausgabe.tsx'

/** So viele Einträge höchstens: Der Kasten soll auf einen Blick lesbar bleiben. */
const HOECHSTENS = 6

/** Die neuesten Einträge zu gemerkten Titeln, je Titel einer; auch wenn die Meldung einen anderen Teil der Reihe meint. */
export function favoritenNews(tage: NewsListe['tage'], favorites: ReadonlySet<number>): NewsEintrag[] {
  if (!favorites.size) return []
  const gesehen = new Set<number>()
  return tage
    .flatMap(([, liste]) => liste)
    .filter((e) => {
      if (gesehen.has(e.titelId) || !(favorites.has(e.titelId) || e.meldungen.some((m) => m.teilId !== undefined && favorites.has(m.teilId)))) return false
      gesehen.add(e.titelId)
      return true
    })
    .slice(0, HOECHSTENS)
}

/** **Was es zu den eigenen Favoriten gibt**, vor allem anderen; ohne Treffer steht nichts da. */
export function NewsFavoriten({ tage, favorites, ...zeilen }: { tage: NewsListe['tage']; favorites: ReadonlySet<number>; oeffne: (titelId: number) => void } & ReturnType<typeof useNewsAufklappen> & Pick<NewsListe, 'verlaeufe'>): React.JSX.Element | null {
  const { t } = useLang()
  const liste = favoritenNews(tage, favorites)
  if (!liste.length) return null
  return (
    <section data-news-favoriten="" className="mb-6 rounded-2xl border border-ak-favorit-rand bg-ak-flaeche p-3 sm:p-5">
      <h2 className="mb-1 flex items-center gap-2 font-display text-t1 leading-tight font-bold tracking-[-0.01em] text-ak-text">
        <span aria-hidden="true" className="text-t2 text-ak-favorit-text">★</span>
        {t('news.b.favoriten')}
      </h2>
      <NewsZeilen {...zeilen} liste={liste} t={t} />
    </section>
  )
}
