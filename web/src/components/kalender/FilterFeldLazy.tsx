import { Suspense, type ComponentProps } from 'react'
import { lazyMitRueckfall } from '../lazy-mit-rueckfall.tsx'

/** Das Filterfeld lädt erst beim ersten Aufklappen (Start-Budget, `tools/start-budget.mjs`). */
const FilterFeld = lazyMitRueckfall<ComponentProps<typeof import('./FilterFeld.tsx').FilterFeld>>(() => import('./FilterFeld.tsx'), (m) => m.FilterFeld)

/** Der Platzhalter hat eine Mindesthöhe, damit das Aufklappen nicht nachspringt; er steht auch, solange die Termine noch nicht alle da sind (`wartet`): Die Zahlen an den Chips wären zu klein. */
export function FilterFeldLazy({ wartet, ...props }: ComponentProps<typeof FilterFeld> & { wartet: boolean }) {
  const platz = <div className="min-h-[12rem]" aria-hidden />
  if (wartet) return platz
  return (
    <Suspense fallback={platz}>
      <FilterFeld {...props} />
    </Suspense>
  )
}
