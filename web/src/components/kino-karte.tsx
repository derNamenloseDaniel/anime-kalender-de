import { type Dataset } from '../lib/data.ts'
import { kuerzungsHinweis } from '../lib/titel-bei-kuerzung.ts'
import { type Translate } from '../lib/i18n.tsx'
import { coverBild, KINO_COVER_BREITE } from '../lib/cover.ts'
import { type KinoFilm } from '../lib/kino-filme.ts'
import { KinoPlakette } from './news-kachel.tsx'

interface KinoKarteProps {
  film: KinoFilm
  data: Dataset
  heute: string
  /** `zuerst`: das größte Bild der Seite, sofort und mit hohem Vorrang; `wartet`: noch keins (`KinoKarussell`). */
  bild: 'zuerst' | 'frei' | 'wartet'
  oeffne: (titelId: number) => void
  /** Datum ohne Jahr, solange es das laufende ist. */
  kurz: (iso: string) => string
  t: Translate
}

/** Eine Karte des Kino-Karussells: Cover mit Plakette, darunter der Name. */
export function KinoKarte({ film: f, data, heute, bild, oeffne, kurz, t }: KinoKarteProps): React.JSX.Element {
  const titel = data.titleById.get(f.titelId)!
  const name = titel.titleDe ?? titel.titleEn ?? titel.titleRomaji ?? ''
  const kommt = f.start >= heute
  /* Eine Einzelvorstellung (letzter Spieltag = Start) läuft „am", nicht „ab" (Your Name, CineAnime). */
  const zeile = kommt
    ? t(f.bis === f.start ? 'news.kino.am' : 'news.kino.ab', { d: kurz(f.start) })
    : f.bis
      ? t('news.kino.bis', { d: kurz(f.bis) })
      : t('news.kino.start', { d: kurz(f.start) })
  return (
    <li className="w-28 shrink-0 snap-start">
      <button
        type="button"
        onClick={() => oeffne(f.titelId)}
        className="group flex w-full flex-col gap-1 text-left"
      >
        <span className="relative block aspect-[2/3] w-full overflow-hidden rounded bg-ak-flaeche-2">
          {titel.coverImage && bild !== 'wartet' && (
            <img
              {...coverBild(titel.coverImage, KINO_COVER_BREITE)}
              alt=""
              loading={bild === 'zuerst' ? undefined : 'lazy'}
              fetchPriority={bild === 'zuerst' ? 'high' : undefined}
              data-kachel-bild={bild === 'zuerst' ? '' : undefined}
              className="h-full w-full object-cover transition-transform group-hover:scale-105"
            />
          )}
          <KinoPlakette kommt={kommt} text={zeile} />
        </span>
        <span className="line-clamp-2 text-xs font-medium text-ak-text group-hover:underline" {...kuerzungsHinweis(name)}>
          {name}
        </span>
      </button>
    </li>
  )
}
