import type { Dataset, WochenStart } from './data.ts'
import type { AppRoute } from './router.ts'

/**
 * **Die Titelseite öffnet ihr Panel aus der Seite selbst** (`shared/titel-start.ts`): Das HTML trägt den Titel samt Reihe, das Panel wartet nur auf sein Paket und
 * `meta.json`. Dahinter steht die Woche aus der Wochen-Datei, wenn sie für die Adresse reicht, sonst das Wochen-Skelett, bis der volle Datensatz da ist.
 * Hier liegt nur die Weiche; Lesen und Bauen stehen in `titel-start-laden.ts` (Start-Budget).
 */
export interface TitelStart {
  id: number
  /** Datensatz des Panels: der Titel und seine Reihe. */
  data: Dataset
  /** Datensatz der Seite dahinter, solange weder Woche noch voller Datensatz da ist (nur `meta`). */
  hintergrund: Dataset
}

export interface TitelStartZiel {
  setTitel: (t: TitelStart) => void
  setWoche: (w: WochenStart) => void
  starteVoll: () => void
  /** Ruft `f` bei der nächsten Bedienung (`planeNachladen`). */
  beiBedienung: (f: () => void) => void
}

/**
 * Ob das Panel die ganze Breite einnimmt (`max-w-lg`, 32 rem): Dann ist die Woche dahinter unsichtbar. Sie zeichnet dort erst bei der ersten Bedienung, ebenso
 * laden die vollen Dateien: Vorher kosteten verdeckte Cover rund 400 KB und Rechenzeit, und eines davon galt als größtes Bild der Seite (LCP).
 */
export const panelDecktAlles = (): boolean => window.matchMedia('(max-width: 32rem)').matches

/** Ob die Adresse genau den Titel über der Woche öffnet, den die Seite trägt (Marke im Kopf, `pipeline/lib/titel-start-seite.ts`). */
export const titelStartMoeglich = (route: Pick<AppRoute, 'view' | 'title'>): boolean =>
  route.view === 'woche' && route.title !== undefined && (window as { __akTitelStart?: number }).__akTitelStart === route.title

/** So lange darf der Start aus der Seite dauern (hängendes Paket); danach läuft der volle Weg an. */
export const TITEL_START_FRIST_MS = 8000

type Lader = typeof import('./titel-start-laden.ts').ladeTitelStart

/**
 * Beide Pakete in einem Zug. Ein bloßer `import` des Panels in `titel-start-laden.ts` reicht nicht: Der Bau wirft ihn weg (keine Nebenwirkung), und das Panel
 * lädt dann erst, wenn es gezeichnet werden soll.
 */
const beidePakete = (): Promise<Lader> => Promise.all([import('./titel-start-laden.ts'), import('../components/DetailPanel.tsx')]).then(([m]) => m.ladeTitelStart)

/** Startet aus der Seite; Fehler und Fristablauf: voller Weg. Gibt die Aufräumfunktion zurück. */
export function holeTitelStart(route: AppRoute, heute: string, ziel: TitelStartZiel, lader: () => Promise<Lader> = beidePakete): () => void {
  const frist = window.setTimeout(ziel.starteVoll, TITEL_START_FRIST_MS)
  const aus = () => window.clearTimeout(frist)
  lader()
    .then((lade) => lade(route, heute, ziel))
    .catch(ziel.starteVoll)
    .finally(aus)
  return aus
}

let empfaenger: ((voll: Dataset) => void) | undefined

/** Wer den vollen Datensatz bekommt, bevor die App ihn zeigt (`ladeTitelStart`). */
export const beiVoll = (f: (voll: Dataset) => void): void => void (empfaenger = f)
export const meldeVoll = (voll: Dataset): void => empfaenger?.(voll)

/** Was der Start aus der Seite der App gibt: den Hintergrund der Woche und ob die Adresse noch genau diesen Titel öffnet (`gueltig`). */
export function titelLage(teil: TitelStart | undefined, route: Pick<AppRoute, 'view' | 'title'>): { hintergrund?: Dataset; gueltig: boolean } {
  const woche = teil !== undefined && route.view === 'woche'
  return { hintergrund: woche ? teil.hintergrund : undefined, gueltig: woche && route.title === teil.id }
}
