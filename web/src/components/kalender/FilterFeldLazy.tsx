import { Suspense, type ComponentProps } from 'react'
import { lazyMitRueckfall } from '../lazy-mit-rueckfall.tsx'

/** Das Filterfeld lädt erst beim ersten Aufklappen (Start-Budget, `tools/start-budget.mjs`). */
const FilterFeld = lazyMitRueckfall<ComponentProps<typeof import('./FilterFeld.tsx').FilterFeld>>(() => import('./FilterFeld.tsx'), (m) => m.FilterFeld)

/** Der Platzhalter hat eine Mindesthöhe, damit das Aufklappen nicht nachspringt; er steht auch, solange nur der Anfang der Woche da ist: Die Zahlen im Feld wären zu klein. */
export function FilterFeldLazy(props: ComponentProps<typeof FilterFeld>) {
  const platz = <div className="min-h-[12rem]" aria-hidden />
  if (props.data.wocheErst) return platz
  return (
    <Suspense fallback={platz}>
      <FilterFeld {...props} />
    </Suspense>
  )
}
