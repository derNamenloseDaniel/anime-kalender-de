import { Meldungen } from './vermerk.tsx'
import { type Release, type Title } from '@shared/types.ts'
import { Aufklappbar } from './aufklapp-kopf.tsx'
import { BuchZeichen, PanelKarte } from './panel-karte.tsx'
import type { Translate } from '../../lib/i18n.tsx'
import type { Dispatch, SetStateAction } from 'react'
import { Chip } from '../ui.tsx'
import { HerkunftZeile, zeigtHerkunft } from './herkunft-zeile.tsx'
import { HandlungFuss } from './handlung-quelle.tsx'
import { HandlungOffen } from '../handlung-offen.tsx'
import type { Plot } from './plot.ts'

export function EckdatenAbschnitt({ title, t, genresOffen, onFilterBy, tGenre, setGenresOffen }: {
  title: Title
  t: Translate
  genresOffen: boolean
  onFilterBy: (kind: 'genre' | 'keyword', value: string) => void
  tGenre: (name: string) => string
  setGenresOffen: Dispatch<SetStateAction<boolean>>
}) {
  return (
    <>
      {(title.genres.length > 0 || zeigtHerkunft(title)) && (
        <Aufklappbar titel={t('detail.werkangaben')}>
          {zeigtHerkunft(title) && <HerkunftZeile title={title} t={t} />}
          <div className="flex flex-wrap gap-2">
              {(genresOffen ? title.genres : title.genres.slice(0, 3)).map((g) => (
                <Chip gross key={g} onClick={() => onFilterBy('genre', g)}>
                  {tGenre(g)}
                </Chip>
              ))}
              {!genresOffen && title.genres.length > 3 && (
                <button
                  type="button"
                  onClick={() => setGenresOffen(true)}
                  className="min-h-11 min-w-11 cursor-pointer rounded-full px-3 text-t3 text-ak-leise transition hover:text-ak-text"
                >
                  +{title.genres.length - 3}
                </button>
              )}
          </div>
        </Aufklappbar>
      )}
    </>
  )
}

/** Die Karte „Handlung“: unser Satz mit Quelle, sonst der Hinweis, dass wir noch keine haben. */
export function HandlungAbschnitt({ plot, t }: { plot: Plot | undefined; t: Translate }) {
  if (!plot) return null
  return (
    <PanelKarte symbol={<BuchZeichen />} titel={t('detail.plot')} akzent="akzent">
      {plot.satz ? (
        <>
          <p className="text-t3 text-ak-text/85">{plot.satz}</p>
          <HandlungFuss plot={plot} t={t} />
        </>
      ) : (
        <HandlungOffen t={t} />
      )}
    </PanelKarte>
  )
}

export function TermineAbschnitt({ releases, title }: {
  releases: Release[]
  title: Title
}) {
  return (
    <>
      {releases.length > 0 ? (
        /*
          **Die Termine stehen in den Pillen — hier steht nichts mehr.**

          Bis zum 04.09.2026 folgte an dieser Stelle ein Abschnitt je
          Release: Start, Folgenzahl, letzte Folge, Herkunftskasten, Quelle
          und zwei Kalender-Knöpfe. Bei „Apothekerin" Staffel 1 waren das
          zwei solche Blöcke für eine Serie, die seit April 2024 durch ist
          — und der Kasten oben sagte dasselbe in einer Zeile.

          Daniel am 04.09.2026, in drei Schritten: erst „der bereich gehört
          weg, aber der link zum disc gehört in disc bereich", dann „eig
          gehört der bereich immer weg, unabhängig ob in zukunft oder nicht.
          die titel gehören mit releasedate info in disc/stream bereich",
          schließlich „in die pill muss auch der calendar icon + eintrag".

          **Was bleibt, sind die Meldungen** — Zusatzangaben, die zu keinem
          einzelnen Termin gehören und in keine Pille passen.
        */
        <Meldungen titleId={title.id} />
      ) : (
        /*
          Dieselbe Form wie ein echter Termin, nur mit „unbekannt".

          Vorher stand hier ein Kasten mit zwei Sätzen: „Die deutsche
          Fassung ist erschienen. Ein genaues Datum führen wir dazu nicht —
          die Verweise unten führen hin." Das war viel Text für eine
          einzige Auskunft, und es sah anders aus als jeder andere Titel.
          „Im Angebot seit: unbekannt" sagt dasselbe in einer Zeile und an
          derselben Stelle wie sonst auch.
        */
        /*
          **Hier stand der Bereich „Release-Termine für deutsche Synchro".**

          Er ist am 16.09.2026 ersatzlos entfallen. Wohin seine drei
          Angaben gegangen sind:

          | Angabe | wohin |
          |---|---|
          | Status-Plakette („Erschienen") | der Kasten oben sagt es in Worten |
          | FSK („16") | steht als Marke am Cover, 493 der 943 Titel hatten sie zweimal |
          | „Im Angebot seit 25.07.2024 (Netflix)" | als Zeile in den Kasten, 267 Titel |
          | „Erscheinungstermin: unbekannt" | gestrichen — eine Nicht-Auskunft |
          | „Keine deutsche Synchro bekannt" samt Merken-Hinweis | der Satz stand doppelt, der Hinweis ist im Kasten |
        */
        null
      )}
    </>
  )
}
