import { useEffect, useRef, useState } from 'react'
import { PT } from '../lib/patchnotes-texte.ts'
import { ladePatchnotes, leseGesehen, merkeGesehen } from '../lib/patchnotes.ts'
import { nachNeuladen } from '../lib/neu-laden.ts'
import { useVerlaufEintrag } from '../lib/use-verlauf-eintrag.ts'
import PatchnotesDialog from './PatchnotesDialog.tsx'

/**
 * Knopf „Neu auf der Webseite“ im News-Bereich. Die Liste (`patchnotes.json`) wird erst beim Klick geladen;
 * den Ungelesen-Punkt liefert `meta.patchnotesStand`, das ohnehin im Start steht.
 *
 * **Der Dialog-Code steht im Bündel der Seitenansicht, nicht in einem eigenen Chunk** (Daniel, 16.12.2026): Ein eigener Chunk trägt den Hash seiner Fassung im Namen,
 * ein Deploy ersetzt ihn, und ein alter Tab fand ihn nicht mehr („Konnte nicht geladen werden.“). Alte Fassungen werden nicht aufbewahrt. Die Seitenansicht ist schon geladen,
 * wenn der Knopf zu sehen ist; der Dialog kostet dort rund 5 KB (gzip, JS und CSS). Einträge, die neuer sind als der Tab, zeigt der Dialog oben im Kasten
 * „Neuladen für folgende Patches“; dessen Knopf lädt neu und öffnet danach den Dialog von selbst (`nachNeuladen`).
 */
export function PatchnotesKnopf({ stand }: { stand?: string }) {
  const [offen, setOffen] = useState(false)
  const [gesehen, setGesehen] = useState(leseGesehen)
  const laden = useRef<ReturnType<typeof ladePatchnotes>>(undefined)
  const knopf = useRef<HTMLButtonElement>(null)

  const oeffne = () => {
    if (!stand) return
    laden.current = ladePatchnotes()
    setOffen(true)
    merkeGesehen(stand)
    setGesehen(stand)
  }

  // Nach dem Neuladen aus dem Kasten heraus: Dialog von selbst öffnen (einmal).
  useEffect(() => {
    if (stand && nachNeuladen('patchnotes')) oeffne()
    // eslint-disable-next-line react-hooks/exhaustive-deps -- nur beim ersten Zeichnen
  }, [stand])

  const beiZu = () => {
    setOffen(false)
    knopf.current?.focus()
  }
  /* „Zurück“ schließt den Dialog. */
  useVerlaufEintrag(offen, beiZu, true)

  if (!stand) return null
  const neu = gesehen !== stand

  return (
    <>
      <button
        ref={knopf}
        type="button"
        onClick={oeffne}
        aria-haspopup="dialog"
        className="ak-tz mb-3 inline-flex h-9 cursor-pointer items-center gap-2 rounded-full border border-ak-rand bg-ak-flaeche px-4 text-xs font-bold text-ak-text transition hover:bg-ak-flaeche-2"
      >
        {PT.knopf}
        {neu && (
          <>
            <span aria-hidden="true" className="ak-ungelesen h-1.5 w-1.5 rounded-full bg-ak-akzent" />
            <span className="sr-only">{PT.neu}</span>
          </>
        )}
      </button>
      {offen && laden.current && <PatchnotesDialog laden={laden.current} beiZu={beiZu} />}
    </>
  )
}
