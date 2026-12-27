import { Suspense, type ComponentProps } from 'react'
import { lazyMitRueckfall } from './lazy-mit-rueckfall.tsx'
import { Ladeplatz } from './Ladeplatz.tsx'

/** Die Datenbank-Ansicht lädt erst auf ihrer Adresse (Start-Budget, `tools/start-budget.mjs`). */
const DatenbankBereich = lazyMitRueckfall<ComponentProps<typeof import('./DatenbankBereich.tsx').DatenbankBereich>>(() => import('./DatenbankBereich.tsx'), (m) => m.DatenbankBereich)

/** Lädt das Paket, ohne zu zeichnen (`zeigeDatenbank` in `titel-start-laden.ts`): Nach dem Schließen des Panels steht die Ansicht dann ohne Platzhalter da. */
export const datenbankVorab = DatenbankBereich.vorab

/** Der Platzhalter hält die Fußzeile unten (und unsichtbar), bis das Paket da ist. */
export function DatenbankBereichLazy(props: ComponentProps<typeof DatenbankBereich>) {
  return (
    <Suspense fallback={<Ladeplatz />}>
      <DatenbankBereich {...props} />
    </Suspense>
  )
}
