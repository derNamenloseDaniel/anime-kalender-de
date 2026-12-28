import { Suspense, type ComponentProps } from 'react'
import { lazyMitRueckfall } from '../lazy-mit-rueckfall.tsx'
import { WochenSkelett } from '../StartGeruest.tsx'

/**
 * Der Kalender hat sein eigenes Paket (Start-Budget): Wer News, „Entdecken“ oder die Datenbank direkt öffnet, wartet nicht auf ihn. Auf seiner Adresse lädt es
 * das Skript im Kopf neben dem Bündel (`tools/vite-vorladen-pakete.ts`), auf jeder anderen vor den vollen Dateien (`start-daten.ts`), also bevor jemand hinwechselt.
 */
const KalenderBereich = lazyMitRueckfall<ComponentProps<typeof import('./KalenderBereich.tsx').KalenderBereich>>(() => import('./KalenderBereich.tsx'), (m) => m.KalenderBereich)

/** Lädt das Paket, ohne zu zeichnen: Danach steht der Kalender beim Wechsel sofort da. */
export const kalenderVorab = KalenderBereich.vorab

/** Der Platzhalter ist das Skelett, das der Start ohnehin zeigt: Kommt das Paket nach den Daten, ändert sich nichts im Bild. */
export function KalenderBereichLazy(props: ComponentProps<typeof KalenderBereich>) {
  return (
    <Suspense fallback={<WochenSkelett />}>
      <KalenderBereich {...props} />
    </Suspense>
  )
}
