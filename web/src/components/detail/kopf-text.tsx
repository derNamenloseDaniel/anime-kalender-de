import type { Title } from '@shared/types.ts'
import { Tooltip } from '../ui.tsx'
import type { fskAngabeVon } from './kopf-texte.ts'
import { WeitereTitel } from './weitere.tsx'

/** Der Text neben dem Poster: Name, Teil der Reihe samt Altersfreigabe, Laufzeit/Start/Studio und die weiteren Titel. */
export function KopfText({ title, name, unter, fsk, meta }: {
  title: Title
  name: string
  unter: string
  fsk: ReturnType<typeof fskAngabeVon>
  meta: string
}) {
  return (
    <div className="min-w-0 pt-[80px] min-[512px]:pt-[92px] [&>*]:pointer-events-auto">
      <Tooltip text={name} seite="unten" fuellend ohneTabHalt>
        <h2 className="line-clamp-2 min-w-0 text-t1 font-bold text-ak-text">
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
        {meta ? `${meta} · ` : ''}
        <WeitereTitel title={title} />
      </div>
    </div>
  )
}
