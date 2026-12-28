import { Suspense, type ComponentProps } from 'react'
import { lazyMitRueckfall } from './lazy-mit-rueckfall.tsx'
import { Ladeplatz } from './Ladeplatz.tsx'

/**
 * Startet die Seite aus der Kopfdatei der Datenbank (`tools/vite-vorladen.ts`), ist kein Filter gesetzt: Deren Paket (`filter/DbFilterLazy.tsx`) folgt nach den ersten
 * Bildern. Sonst lädt es neben der Ansicht, und sie wartet darauf: Kämen die Chips später, schöben sie die Liste.
 */
async function laden(): Promise<unknown> {
  const mitFilter = (window as { __akDbKopf?: boolean }).__akDbKopf !== true
  if (mitFilter) import('./filter/DbFilter.tsx').catch(() => undefined)
  const m = await import('./DatenbankBereich.tsx')
  if (mitFilter) await m?.dbFilterVorab()
  return m
}

/** Die Datenbank-Ansicht lädt erst auf ihrer Adresse (Start-Budget, `tools/start-budget.mjs`). */
const DatenbankBereich = lazyMitRueckfall<ComponentProps<typeof import('./DatenbankBereich.tsx').DatenbankBereich>>(laden, (m) => m.DatenbankBereich)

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
