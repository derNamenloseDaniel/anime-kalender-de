import { Suspense, type ComponentProps } from 'react'
import { lazyMitRueckfall } from './lazy-mit-rueckfall.tsx'
import { Ladeplatz } from './Ladeplatz.tsx'
import { lesFavoriten } from '../lib/favorites.ts'
import type { ViewId } from '../lib/router.ts'
import { brauchtSeitenAnsicht } from '../lib/seiten-ansicht.ts'
import { EmpfehlungLazy, EmpfehlungView } from './EmpfehlungLazy.tsx'
import { kalenderVorab } from './kalender/KalenderBereichLazy.tsx'

/**
 * News, Saison und „Verpasst?“ haben je ein eigenes Paket, die übrigen Seiten (Abo, Newsletter, Quellen, Impressum, Datenschutz) eins zusammen: Jede lädt erst auf
 * ihrer Adresse (Start-Budget, `tools/start-budget.mjs`) und nur, was sie zeigt. Welche Datei zu welcher Adresse gehört, steht auch in `tools/vite-vorladen-pakete.ts`.
 */
const NewsView = lazyMitRueckfall<ComponentProps<typeof import('./NewsView.tsx').NewsView>>(() => import('./NewsView.tsx'), (m) => m.NewsView)
const SaisonView = lazyMitRueckfall<ComponentProps<typeof import('./SaisonView.tsx').SaisonView>>(() => import('./SaisonView.tsx'), (m) => m.SaisonView)
const VerpasstView = lazyMitRueckfall<ComponentProps<typeof import('./verpasst/VerpasstView.tsx').VerpasstView>>(() => import('./verpasst/VerpasstView.tsx'), (m) => m.VerpasstView)
/** Ohne Favoriten nur zwei Sätze: ohne die Rechnung der Liste (rund 45 KB). */
const VerpasstLeer = lazyMitRueckfall<object>(() => import('./verpasst/VerpasstLeer.tsx'), (m) => m.VerpasstLeer)
const SeitenAnsicht = lazyMitRueckfall<ComponentProps<typeof import('./SeitenAnsicht.tsx').SeitenAnsicht>>(() => import('./SeitenAnsicht.tsx'), (m) => m.SeitenAnsicht)

const EIGENES_PAKET: Partial<Record<ViewId, { vorab: () => Promise<void> }>> = { news: NewsView, saison: SaisonView, entdecken: EmpfehlungView }

/** Lädt das Paket der Ansicht, ohne sie zu zeichnen; für die Datenbank nichts. */
export function paketVorab(view: ViewId): Promise<void> {
  if (view === 'woche' || view === 'monat') return kalenderVorab()
  if (view === 'verpasst') return (lesFavoriten().size ? VerpasstView : VerpasstLeer).vorab()
  const paket = EIGENES_PAKET[view] ?? (brauchtSeitenAnsicht(view) ? SeitenAnsicht : undefined)
  return paket ? paket.vorab() : Promise.resolve()
}

export type SeitenProps = Omit<ComponentProps<typeof SaisonView>, 'reiter' | 'setReiter'> & Pick<ComponentProps<typeof SeitenAnsicht>, 'route'> & {
  ersetze: (next: { saison: ComponentProps<typeof SaisonView>['reiter'] }) => void
}

function ansicht({ route, ersetze, data, favorites, oeffne }: SeitenProps) {
  switch (route.view) {
    case 'news':
      return <NewsView data={data} favorites={favorites} oeffne={oeffne} />
    case 'saison':
      return <SaisonView data={data} favorites={favorites} oeffne={oeffne} reiter={route.saison ?? 'jetzt'} setReiter={(saison) => ersetze({ saison })} />
    case 'verpasst':
      return favorites.size === 0 ? <VerpasstLeer /> : <VerpasstView data={data} favorites={favorites} oeffne={oeffne} />
    default:
      return <SeitenAnsicht route={route} data={data} />
  }
}

/** Der Platzhalter hält die Fußzeile unten (und unsichtbar), bis das Paket da ist. */
export function SeitenAnsichtLazy(props: SeitenProps) {
  if (props.route.view === 'entdecken') return <EmpfehlungLazy data={props.data} />
  if (!brauchtSeitenAnsicht(props.route.view)) return null
  return <Suspense fallback={<Ladeplatz />}>{ansicht(props)}</Suspense>
}
