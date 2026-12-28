import type { AnsichtMitSeite } from '../shared/ansicht-seiten.ts'

/** Was der Baustein vom Bündel liest (Ausschnitt aus Rollups `OutputBundle`). */
export interface Paket {
  type: 'chunk' | 'asset'
  fileName: string
  isEntry?: boolean
  facadeModuleId?: string | null
  isDynamicEntry?: boolean
  moduleIds?: string[]
  imports?: string[]
  viteMetadata?: { importedCss: Set<string> }
}

/** Unter diesen Namen in der Raute steht der Kalender (`parseHash`), ohne Raute auch. */
type KalenderName = '' | 'woche' | 'agenda' | 'favoriten'
const KALENDER = 'components/kalender/KalenderBereich.tsx'

/** Die Wurzel des nachgeladenen Pakets je Ansicht (`SeitenAnsichtLazy.tsx`, `EmpfehlungLazy.tsx`, `KalenderBereichLazy.tsx`). Die Datenbank fehlt: Ihr größtes Bild ist ein Cover, das Paket stritte mit ihm um die Leitung. */
const WURZELN: Record<AnsichtMitSeite | KalenderName, string> = {
  '': KALENDER,
  woche: KALENDER,
  agenda: KALENDER,
  favoriten: KALENDER,
  monat: KALENDER,
  datenbank: 'components/DatenbankBereich.tsx',
  news: 'components/NewsView.tsx',
  saison: 'components/SaisonView.tsx',
  verpasst: 'components/verpasst/VerpasstLeer.tsx',
  entdecken: 'components/empfehlung/EmpfehlungView.tsx',
  abo: 'components/SeitenAnsicht.tsx',
  newsletter: 'components/SeitenAnsicht.tsx',
  quellen: 'components/SeitenAnsicht.tsx',
  impressum: 'components/SeitenAnsicht.tsx',
  datenschutz: 'components/SeitenAnsicht.tsx',
}

/** Die Pakete des Panels, das über der Raute eines Titels aufgeht (`web/src/lib/titel-start.ts`). */
const PANEL_WURZELN = ['components/DetailPanel.tsx', 'lib/titel-start-laden.ts']

/** Ansichten mit demselben Paket stehen zusammen: Das Skript steht im Kopf von 4.500 Titelseiten, jede Wiederholung zählt dort. */
export type PaketGruppe = [ansichten: string[], dateien: string[]]

/**
 * Die Dateien, die eine Ansicht nach dem Start-Bündel nachlädt, als Adressen für das Vorlade-Skript (`pakete` in `tools/vite-vorladen.ts`): das Paket, seine statischen
 * Importe und ihr CSS, ohne alles, was die Seite schon mit dem Start-Bündel lädt. Ohne sie fände der Browser das Paket erst, wenn das Bündel gelaufen ist und die Daten da sind.
 * Teilt die Ansicht Module mit einem Paket, das sie selbst nachlädt („Entdecken“), nennt Rollup keine Fassade; dann gilt das nachgeladene Paket, das die Wurzel enthält.
 * Wirft, wenn das Paket einer Ansicht fehlt (umbenannte Datei): Sonst fiele das Vorladen still weg.
 */
export function ansichtPakete(buendel: Record<string, Paket>, base: string): PaketGruppe[] {
  const dateien = paketDateien(buendel, base)
  return [...new Set(Object.values(WURZELN))].map((w) => [Object.entries(WURZELN).filter(([, x]) => x === w).map(([a]) => a), dateien(w)])
}

/** Dasselbe für das Panel (`tools/vite-vorladen-titel.ts`). */
export function panelPakete(buendel: Record<string, Paket>, base: string): string[] {
  return [...new Set(PANEL_WURZELN.flatMap(paketDateien(buendel, base)))]
}

/** Je Wurzel ihre Dateien, ohne die des Start-Bündels. */
function paketDateien(buendel: Record<string, Paket>, base: string): (wurzel: string) => string[] {
  const sammle = (name: string, in_: Set<string>): Set<string> => {
    const p = buendel[name]
    if (!p || in_.has(name)) return in_
    in_.add(name)
    for (const css of p.viteMetadata?.importedCss ?? []) in_.add(css)
    for (const i of p.imports ?? []) sammle(i, in_)
    return in_
  }
  const pakete = Object.values(buendel).filter((p) => p.type === 'chunk')
  const start = new Set<string>()
  for (const p of pakete) if (p.isEntry) sammle(p.fileName, start)
  return (wurzel) => {
    const p = pakete.find((x) => x.facadeModuleId?.endsWith(`/${wurzel}`)) ?? pakete.find((x) => x.isDynamicEntry && x.moduleIds?.some((m) => m.endsWith(`/${wurzel}`)))
    if (!p) throw new Error(`Vorladen: kein Paket für ${wurzel}`)
    return [...sammle(p.fileName, new Set())].filter((d) => !start.has(d)).map((d) => base + d)
  }
}
