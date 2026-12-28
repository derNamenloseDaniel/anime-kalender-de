/** Was der Schnitt vom Modulgraphen liest (Ausschnitt aus Rollups `ModuleInfo`). */
export interface Modul {
  isEntry: boolean
  importedIds: readonly string[]
  dynamicImporters: readonly string[]
  code: string | null
}
export interface Graph {
  getModuleIds: () => Iterable<string>
  getModuleInfo: (id: string) => Modul | null
}

const KALENDER = '/web/src/components/kalender/KalenderBereich.tsx'
/** Die Datenbank und ihr Filterpaket, das nur sie nachlädt. */
const DATENBANK = ['/web/src/components/DatenbankBereich.tsx', '/web/src/components/filter/DbFilter.tsx']
/** Lädt die Pakete nur auf Vorrat, ist also kein eigener Nutzer. */
const VORWAERMEN = '/web/src/lib/nachlade-vorwaermen.ts'
/** Bis zu dieser Länge (Zeichen im Quelltext) bleibt ein geteilter Baustein im Start-Bündel: Eine eigene Datei kostet mehr, als sie spart. */
export const KLEIN = 5000

/**
 * **In welches Paket jedes Modul des Kalenders kommt** (27.12.2026). Ohne Vorgabe legt Rollup jedes geteilte Modul in eine eigene Datei: Der Kalender bestand dann aus
 * neun Dateien, und sein Start am Handy wurde langsamer (gedrosselt 70 ms). So sind es zwei: `KalenderBereich` (nur er braucht es) und `Werkzeug` (teilt er sich mit der
 * Datenbank). Was auch andere Ansichten brauchen, bleibt bei Rollup, Kleines im Start-Bündel (`index`).
 *
 * Wirft, wenn der Kalender wieder im Start-Bündel liegt (ein statischer Import irgendwo auf dem Weg): Sonst lüde ihn jeder Reiter still mit. Den Weg nennt der Fehler.
 */
export function buendelSchnitt(graph: Graph): Map<string, string> {
  /** Alle Module, die mit `wurzel` laden, je mit dem, der es importiert. */
  const huelle = (wurzeln: string[]): Map<string, string | undefined> => {
    const in_ = new Map<string, string | undefined>(wurzeln.map((w) => [w, undefined]))
    for (const [id] of in_) for (const i of graph.getModuleInfo(id)?.importedIds ?? []) if (!in_.has(i)) in_.set(i, id)
    return in_
  }
  const alle = [...graph.getModuleIds()]
  const nutzer = (id: string): readonly string[] => graph.getModuleInfo(id)?.dynamicImporters ?? []
  const wurzel = alle.find((id) => id.endsWith(KALENDER))
  if (!wurzel) throw new Error(`Bündel: ${KALENDER} fehlt`)
  const start = huelle(alle.filter((id) => graph.getModuleInfo(id)?.isEntry))
  if (start.has(wurzel)) {
    const weg: string[] = []
    for (let id: string | undefined = wurzel; id; id = start.get(id)) weg.unshift(id.split('/').pop()!)
    throw new Error(`Bündel: Der Kalender liegt wieder im Start-Bündel, jeder Reiter lädt ihn mit: ${weg.join(' > ')}`)
  }
  const kalender = huelle([wurzel])
  /* Monat und Filterfeld lädt nur der Kalender nach: Was er mit ihnen teilt, ist dann längst da. */
  const andere = alle.filter((id) => id !== wurzel && nutzer(id).some((n) => (start.has(n) || !kalender.has(n)) && !n.endsWith(VORWAERMEN)))
  const jeAnsicht = andere.map((id) => [id, huelle([id])] as const)
  const ziel = new Map([...start.keys()].map((id) => [id, 'index']))
  for (const id of kalender.keys()) {
    if (start.has(id)) continue
    const auch = jeAnsicht.filter(([, h]) => h.has(id)).map(([w]) => w)
    if (auch.length === 0) ziel.set(id, 'KalenderBereich')
    else if (auch.every((w) => DATENBANK.some((d) => w.endsWith(d)))) ziel.set(id, 'Werkzeug')
    else if ((graph.getModuleInfo(id)?.code?.length ?? Infinity) <= KLEIN) ziel.set(id, 'index')
  }
  return ziel
}

/** Dasselbe als `manualChunks` für `vite.config.ts`: Der Graph steht vollständig, wenn Rollup zum ersten Mal fragt. */
export function kalenderPaket(): (id: string, graph: Graph) => string | undefined {
  let ziel: Map<string, string> | undefined
  return (id, graph) => (ziel ??= buendelSchnitt(graph)).get(id)
}
