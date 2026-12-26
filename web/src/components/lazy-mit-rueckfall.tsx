import { lazy, useState, type ComponentType } from 'react'

/** Kleiner Rückfall, wenn ein Nachlade-Paket fehlt: Meldung und Neuladen, der Rest der Seite bleibt stehen. */
export function LadeRueckfall() {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-2 p-4 text-xs text-ak-leise">
      <span>Dieser Teil konnte nicht geladen werden.</span>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="cursor-pointer min-h-11 rounded-full border border-ak-rand bg-ak-flaeche px-3 font-bold text-ak-text hover:bg-ak-flaeche-2"
      >
        Neu laden
      </button>
    </div>
  )
}

/**
 * `lazy` mit Rückfall: Nach `vite:preloadError` (preventDefault in `aktualisierung.ts`) löst `import()` mit `undefined` auf,
 * und ein alter Cache lässt es ablehnen; beides würde ohne Fehlergrenze den ganzen Baum abräumen.
 *
 * `vorab()` lädt das Paket ohne zu zeichnen. Ist es da, zeichnet die Ansicht in einem Zug: `lazy` zeigte auch dann zuerst den Platzhalter,
 * und den lässt React mindestens 300 ms stehen.
 */
export function lazyMitRueckfall<P extends object>(laden: () => Promise<unknown>, waehle: (modul: any) => ComponentType<P>) {
  let da: ComponentType<P> | undefined
  const Nachgeladen = lazy<ComponentType<P>>(() =>
    laden().then(
      (m) => ({ default: m ? waehle(m) : (LadeRueckfall as ComponentType<P>) }),
      () => ({ default: LadeRueckfall as ComponentType<P> }),
    ),
  )
  /** Einmal gewählt, bleibt es dabei: Ein Wechsel hängte die Ansicht neu ein. */
  function Paket(props: P) {
    const [Ansicht] = useState<ComponentType<P>>(() => da ?? Nachgeladen)
    return <Ansicht {...props} />
  }
  Paket.vorab = (): Promise<void> => laden().then((m) => void (m && (da = waehle(m))), () => undefined) // der Fehlschlag zeigt sich beim Zeichnen (`LadeRueckfall`)
  return Paket
}
