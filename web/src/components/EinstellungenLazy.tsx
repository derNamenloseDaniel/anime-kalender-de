import { Suspense, type ComponentProps } from 'react'
import { lazyMitRueckfall } from './lazy-mit-rueckfall.tsx'
import { useVerlaufEintrag } from '../lib/use-verlauf-eintrag.ts'

/** Der Einstellungen-Dialog lädt erst beim ersten Öffnen (Start-Budget, `tools/start-budget.mjs`). */
const EinstellungenDialog = lazyMitRueckfall<ComponentProps<typeof import('./Einstellungen.tsx').EinstellungenDialog>>(() => import('./Einstellungen.tsx'), (m) => m.EinstellungenDialog)

/**
 * Zu bleibt ohne Paket; der Dialog ist ein Schleier über der Seite, der Platzhalter braucht keine Höhe.
 * „Zurück“ schließt ihn. Der Eintrag entsteht hier und nicht im Dialog: auch bevor dessen Paket da ist.
 */
export function EinstellungenLazy(props: ComponentProps<typeof EinstellungenDialog>) {
  useVerlaufEintrag(props.offen, props.schliessen, true)
  if (!props.offen) return null
  return (
    <Suspense fallback={null}>
      <EinstellungenDialog {...props} />
    </Suspense>
  )
}
