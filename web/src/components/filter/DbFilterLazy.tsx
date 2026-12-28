import { Suspense, type ComponentProps } from 'react'
import { isFilterActive } from '../../lib/filters.ts'
import { lazyMitRueckfall } from '../lazy-mit-rueckfall.tsx'

type Paket = typeof import('./DbFilter.tsx')

/**
 * **Die Filter der Datenbank kommen nach ihren ersten Bildern** (28.12.2026): Feld, Chips und ihre Texte sind 30 KB, die am Handy vor dem ersten Cover ankamen, ohne dass
 * jemand sie sah. Startet die Ansicht nicht aus der Kopfdatei (Filter oder Suche in der Adresse), laden sie mit ihr zusammen (`DatenbankBereichLazy.tsx`).
 */
const laden = (): Promise<unknown> => import('./DbFilter.tsx')
const Feld = lazyMitRueckfall<ComponentProps<Paket['FilterDetailsFeld']>>(laden, (m) => m.FilterDetailsFeld)
const Chips = lazyMitRueckfall<ComponentProps<Paket['AktiveChips']>>(laden, (m) => m.AktiveChips)

/** Lädt das Paket, ohne zu zeichnen: Öffnen und Chips brauchen dann keinen Platzhalter. */
export const dbFilterVorab = (): Promise<unknown> => Promise.all([Feld.vorab(), Chips.vorab()])

/** Der Platzhalter hat eine Mindesthöhe, damit das Aufklappen nicht nachspringt (wie `FilterFeldLazy`). */
export function DbFilterFeldLazy(props: ComponentProps<typeof Feld>) {
  return (
    <Suspense fallback={<div className="min-h-[12rem]" aria-hidden />}>
      <Feld {...props} />
    </Suspense>
  )
}

/** Ohne gesetzten Filter und ohne Suche gibt es keine Chips und nichts zu laden. */
export function AktiveChipsLazy(props: ComponentProps<typeof Chips>) {
  if (!isFilterActive(props.filters) && !props.filters.search.trim()) return null
  return (
    <Suspense fallback={null}>
      <Chips {...props} />
    </Suspense>
  )
}
