import type { Title } from '@shared/types.ts'
import { useLang } from '../../lib/i18n.tsx'
import { Tooltip } from '../ui.tsx'
import { KopfPlatz, useErsterKopf } from './kopf-platz.tsx'
import type { fskAngabeVon } from './kopf-texte.ts'
import { WeitereTitel, schreibweisenText, weitereSchreibweisen } from './weitere.tsx'

/**
 * Der Text neben dem Poster: Name, Teil der Reihe samt Altersfreigabe, Laufzeit/Start/Studio und die weiteren Titel.
 * Kommt die Reihe erst nach dem Öffnen, ändern sich die Zeilen, aber nicht der Platz darunter (`kopf-platz.tsx`).
 */
export function KopfText({ title, name, unter, fsk, meta, unterzeileKommt }: {
  title: Title
  name: string
  unter: string
  fsk: ReturnType<typeof fskAngabeVon>
  meta: string
  unterzeileKommt: boolean
}) {
  const { t } = useLang()
  const weitere = weitereSchreibweisen(title, t).length
  const erster = useErsterKopf(title.id, {
    name,
    unter: [unter, fsk?.text].filter(Boolean).join(' · '),
    meta: [meta, weitere ? schreibweisenText(weitere, t) : ''].filter(Boolean).join(' · '),
  }, unterzeileKommt)
  return (
    <div className="grid min-w-0 grid-cols-1 content-start pt-[80px] min-[512px]:pt-[92px]">
      <div className="col-start-1 row-start-1 min-w-0 [&>*]:pointer-events-auto">
        <Tooltip text={name} seite="unten" fuellend ohneTabHalt>
          <h2 className="line-clamp-2 min-w-0 break-words text-t1 font-bold text-ak-text">
            {name}
          </h2>
        </Tooltip>
        {(unter || fsk) && (
          <p className="mt-1 text-t3 text-ak-leise">
            {unter}
            {unter && fsk ? ' · ' : ''}
            {/* Wirksame Fläche 24 px (WCAG 2.5.8): darunter steht erst die Metazeile, kein anderes Ziel im 24-px-Kreis. */}
            {fsk && (fsk.hinweis ? <Tooltip text={fsk.hinweis} unterstrichen>{fsk.text}</Tooltip> : fsk.text)}
          </p>
        )}
        <div className="mt-1 text-t4 text-ak-leise">
          {/* Ohne weitere Titel kein Trenner am Zeilenende (Cartoons haben meist nur einen Namen). */}
          {meta}
          {meta && weitere ? ' · ' : ''}
          <WeitereTitel title={title} />
        </div>
      </div>
      <KopfPlatz zeilen={erster} />
    </div>
  )
}
