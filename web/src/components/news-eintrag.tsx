/** Bausteine der News-Seite: Eintragszeile mit aufklappbaren Meldungen und die Filterknöpfe je Art. */
import { Fragment, type Dispatch, type SetStateAction } from 'react'
import { type NewsEintrag, type NewsMeldung } from '@shared/types.ts'
import type { Verlaeufe } from '../lib/news-verlauf.ts'
import { NEWS_FARBE } from './news-farben.ts'
import { gruppenLabel, newsKurz } from '../lib/news-text.ts'
import { ARTEN, artDerGruppe, gruppeVon, type NewsGruppe } from '../lib/news-gruppen.ts'
import type { Translate } from '../lib/i18n.tsx'
import { NewsCover } from './news-kachel.tsx'
import { NewsMeldungsListe } from './news-meldungsliste.tsx'

interface NewsEintragInhaltProps {
  umschalten: (e: NewsEintrag) => void
  e: NewsEintrag
  auf: boolean
  erste: NewsMeldung
  t: Translate
  arten: (readonly [NewsGruppe, number])[]
  sortiert: NewsMeldung[]
  oeffne: (titelId: number) => void
  verlaeufe: Verlaeufe
}

export function NewsEintragInhalt({ umschalten, e, auf, erste, t, arten, sortiert, oeffne, verlaeufe }: NewsEintragInhaltProps) {
  return (
    <>
      <NewsEintragKopf umschalten={umschalten} e={e} auf={auf} erste={erste} t={t} arten={arten} sortiert={sortiert} />
      {auf && <NewsMeldungsListe e={e} sortiert={sortiert} oeffne={oeffne} verlaeufe={verlaeufe} />}
    </>
  )
}

function NewsEintragKopf({ umschalten, e, auf, erste, t, arten, sortiert }: Pick<NewsEintragInhaltProps, 'umschalten' | 'e' | 'auf' | 'erste' | 't' | 'arten' | 'sortiert'>) {
  return (
    <button
      type="button"
      onClick={() => umschalten(e)}
      aria-expanded={e.meldungen.length > 1 ? auf : undefined}
      className="flex w-full items-center gap-2.5 py-1.5 text-left hover:bg-ak-flaeche-2"
    >
      <NewsCover e={e} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        {/* Zeile 1: der Titel, allein — er ist, wonach man die Liste überfliegt. */}
        <span className="truncate text-sm font-semibold text-ak-text">{e.titel}</span>
        {/*
          Zeile 2: der Teil, falls die Meldung einen bestimmten meint.

          **Der Teil steht am Titel, nicht hinter dem Anbieter.** „bei
          Crunchyroll · Lord of Mysteries Specials" las sich wie eine
          Fußnote zum Anbieter — die Meldung betrifft aber genau diesen
          Teil und **nicht** die Hauptserie. Ohne
          Teil steht hier die Kurzform.
        */}
        {/* Heißt der Teil wie die Zeile darüber, sagt er nichts Neues (15.09.2026, Bildprüfung). */}
        {/*
          **`max-w-full` neben `self-start`, sonst schneidet `truncate` nichts ab.**

          In einer Flex-Spalte heißt `self-start` „so breit wie dein Inhalt" — die
          Plakette wuchs damit auf 474 px in einem 375 px breiten Fenster, und die
          News-Seite bekam auf dem Handy 177 px Überbreite (gemessen 16.09.2026,
          `check:ansichten --handy` war rot). `min-w-0` allein hilft nicht: Es senkt
          die Untergrenze, nicht die Obergrenze.
        */}
        {erste.teil && erste.teil !== e.titel ? (
          <span className="min-w-0 max-w-full self-start truncate rounded border border-ak-rand px-1 py-px text-[11px] font-medium text-ak-leise">
            {erste.teil}
          </span>
        ) : (
          <KurzForm klasse="truncate text-xs text-ak-leise" e={e} erste={erste} t={t} />
        )}
        {/* Zeile 3: die Arten als Chips, mit Teil davor die Kurzform. */}
        <span className="flex min-w-0 items-center gap-1">
          <ArtChips arten={arten} sortiert={sortiert} t={t} />
          {erste.teil && erste.teil !== e.titel && (
            <KurzForm klasse="min-w-0 truncate text-xs text-ak-leise" e={e} erste={erste} t={t} />
          )}
        </span>
      </span>
      <span
        className={`shrink-0 pr-1 text-ak-sehr-leise transition-transform ${auf ? 'rotate-90' : ''} ${
          e.meldungen.length > 1 ? '' : 'opacity-45'
        }`}
        aria-hidden="true"
      >
        ›
      </span>
    </button>
  )
}

/** Ein Chip je Art, mit Zähler ab zwei. Sind alle Meldungen der Art zurückgezogen, ist er gestrichen und die Karte sagt es. */
export function ArtChips({ arten, sortiert, t }: Pick<NewsEintragInhaltProps, 'arten' | 'sortiert' | 't'>) {
  return (
    <>
      {arten.map(([a, anzahl]) => {
        const dieser = sortiert.filter((m) => gruppeVon(m) === a)
        const weg = dieser.every((m) => m.zurueckgezogen)
        const name = gruppenLabel(a, dieser)
        /* „Neu bei 2 Anbietern“ trägt die Zahl schon im Namen, der Zähler stünde doppelt da. */
        const n = name === gruppenLabel(a, [dieser[0]!]) ? anzahl : 1
        return (
          <Fragment key={a}>
            <span className={`max-w-full shrink-0 truncate rounded px-1.5 py-px text-[11px] ${weg ? 'bg-ak-flaeche-2 text-ak-leise line-through' : NEWS_FARBE[artDerGruppe(a)]}`}>
              {name}
              {n > 1 && <span className="ml-1 tabular-nums">{n}</span>}
            </span>
            {weg && <span className="shrink-0 text-[11px] text-ak-fehler-text">{t('news.zurueckgezogen')}</span>}
          </Fragment>
        )
      })}
    </>
  )
}

function KurzForm({ klasse, e, erste, t }: { klasse: string; e: NewsEintrag; erste: NewsMeldung; t: Translate }) {
  return (
    <span className={klasse}>
      <span className={erste.zurueckgezogen ? 'line-through' : undefined}>{newsKurz(erste)}</span>
      {e.meldungen.length > 1 && <span> · {t('news.weitere', { n: e.meldungen.length - 1 })}</span>}
    </span>
  )
}

export function NewsFilterKnoepfe({ setFilter, filter, t, jeArt }: {
  setFilter: Dispatch<SetStateAction<NewsGruppe | null>>
  filter: NewsGruppe | null
  t: Translate
  jeArt: Map<NewsGruppe, number>
}) {
  return (
    <>
      <button
        type="button"
        onClick={() => setFilter(null)}
        aria-pressed={filter === null}
        className={`ak-tz shrink-0 rounded-full px-2.5 py-1 text-xs whitespace-nowrap transition ${
          filter === null
            ? GEWAEHLT
            : 'bg-ak-flaeche-2 text-ak-leise hover:text-ak-text'
        }`}
      >
        {t('news.alle')}
      </button>
      {ARTEN.filter((a) => jeArt.get(a)).map((a) => (
        <button
          key={a}
          type="button"
          onClick={() => setFilter(filter === a ? null : a)}
          aria-pressed={filter === a}
          className={`ak-tz shrink-0 rounded-full px-2.5 py-1 text-xs whitespace-nowrap transition ${
            filter === a ? GEWAEHLT : `hover:ring-1 hover:ring-inset hover:ring-ak-leise ${NEWS_FARBE[artDerGruppe(a)]}`
          }`}
        >
          {t(`news.art.${a}`)} <span className="tabular-nums">{jeArt.get(a)}</span>
        </button>
      ))}
    </>
  )
}

/** Gewählter Filter (eins von n), einheitlich mit Reitern und Segmenten (design-regeln.md). */
const GEWAEHLT = 'bg-ak-gewaehlt font-bold text-ak-auf-gewaehlt'
