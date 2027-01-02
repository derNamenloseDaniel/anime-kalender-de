import { cloneElement, useId, useState, type ReactElement, type ReactNode } from 'react'
import { bereicheKurz } from '@shared/dub-grenze.ts'
import { useLang } from '../../lib/i18n.tsx'
import type { DubStatusArt } from './pille.tsx'
import { istVollDeutsch } from './pille-schild.ts'
import { PrimeZugaenge, type PillenAnbieter } from './prime-zugaenge.tsx'
import type { Folgen } from './teile-falten.ts'

/** Das Schild eines Wegs (`DubStatus`), soweit die Zeile es für die ganze Gruppe umschreibt. */
export type Schild = ReactElement<{ art: DubStatusArt; beleg?: unknown; teilweise?: string; nurLuecke?: boolean; ohneHinweis?: boolean }>

/** Eine Zeile der Klappe: Zugang, Folgen, Zahl der Teile, Sprache. */
export interface KlappZeile {
  anbieter?: PillenAnbieter
  schild: Schild
  folgen: Folgen
  anzahl: number
}

/** Deutsch sagt das Schild mit den Folgen zusammen („Fg. 1–47“, neben offenen Wegen „Deutsch Fg. 1–47“); jede andere Sprache steht als Schild daneben. */
function Zeile({ zeile: { anbieter, schild, folgen, anzahl }, mitKauf }: { zeile: KlappZeile; mitKauf: boolean }) {
  const { t } = useLang()
  const bereich = bereicheKurz(folgen)
  const deutsch = istVollDeutsch(schild.props.art)
  return (
    <span data-teile-zeile className="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-t5 text-ak-leise">
      <PrimeZugaenge anbieter={anbieter} mitKauf={mitKauf} />
      {!deutsch && <b className="font-semibold text-ak-text">{t('detail.folgenBereich', { bereich })}</b>}
      {cloneElement(schild, { beleg: undefined, ohneHinweis: true, ...(deutsch ? { teilweise: bereich, nurLuecke: true } : {}) })}
      {anzahl > 1 && <span>{t('detail.inTeilen', { n: anzahl })}</span>}
    </span>
  )
}

/** Die Teile eines Anbieters unter einer Zeile mit allen Folgen (`falteTeile`), anfangs zu; aufgeklappt steht jeder Teil mit seinem Link darunter. */
export function TeileKlappe({ zeilen, mitKauf, raster, children }: { zeilen: KlappZeile[]; mitKauf: boolean; raster: string; children: ReactNode }) {
  const [offen, setOffen] = useState(false)
  const id = useId()
  return (
    <>
      <button
        type="button"
        data-teile-klappe
        aria-expanded={offen}
        aria-controls={id}
        onClick={() => setOffen((o) => !o)}
        className="flex min-h-11 w-full min-w-0 cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left ring-1 ring-inset ring-ak-rand transition hover:bg-ak-pille-hover"
      >
        <span className="flex min-w-0 flex-col gap-1">
          {zeilen.map((z, i) => <Zeile key={i} zeile={z} mitKauf={mitKauf} />)}
        </span>
        <span aria-hidden="true" className="shrink-0 text-ak-akzent-text">{offen ? '▴' : '▾'}</span>
      </button>
      <div id={id} className={offen ? raster : 'hidden'}>{offen && children}</div>
    </>
  )
}
