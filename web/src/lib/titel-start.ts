import type { Dataset, DatenbankStart, WochenStart } from './data.ts'
import type { AppRoute } from './router.ts'
import { geholteSeite } from './geholte-titelseite.ts'

/**
 * **Die Titelseite öffnet ihr Panel aus der Seite selbst** (`shared/titel-start.ts`): Das HTML trägt den Titel samt Reihe, das Panel wartet nur auf sein Paket und
 * `meta.json`. Dahinter steht die Woche aus der Wochen-Datei, wenn sie für die Adresse reicht, sonst das Wochen-Skelett, bis der volle Datensatz da ist.
 * Einen Titel in der Raute (`#/woche?t=`, `#/datenbank?t=`) holt das Skript im Kopf aus dessen Titelseite (`geholte-titelseite.ts`), der Ablauf ist derselbe.
 * Hier liegt nur die Weiche; Lesen und Bauen stehen in `titel-start-laden.ts` (Start-Budget).
 */
export interface TitelStart {
  id: number
  /** Die Ansicht, über der das Panel aufging. */
  view: AppRoute['view']
  /** Datensatz des Panels: der Titel und seine Reihe. */
  data: Dataset
  /** Datensatz der Seite dahinter, solange weder Woche noch voller Datensatz da ist (nur `meta`). */
  hintergrund: Dataset
}

export interface TitelStartZiel {
  setTitel: (t: TitelStart) => void
  setWoche: (w: WochenStart) => void
  /** Die erste Seite der Datenbank für die Ansicht hinter dem Panel; fehlt, wenn die Adresse mehr verlangt als ihre Kopfdatei trägt. */
  setDatenbank?: (k: DatenbankStart) => void
  starteVoll: () => void
  /** Hierhin kommt der Riegel dieses Starts; der volle Datensatz wartet auf ihn (`useStartdaten`). */
  riegel: { current: Riegel | undefined }
  /** Ruft `f` bei der nächsten Bedienung (`planeNachladen`). */
  beiBedienung: (f: () => void) => void
}

/**
 * Ob das Panel die ganze Breite einnimmt (`max-w-lg`, 32 rem): Dann ist die Seite dahinter unsichtbar. Sie zeichnet dort erst bei der ersten Bedienung:
 * Vorher kosteten verdeckte Cover rund 400 KB und Rechenzeit, und eines davon galt als größtes Bild der Seite (LCP).
 */
const panelDecktAlles = (): boolean => window.matchMedia('(max-width: 32rem)').matches

/** Hält das Zeichnen hinter dem Panel zurück, bis `auf` gerufen wird. */
export interface Riegel {
  frei?: Promise<void>
  auf: () => void
}

/**
 * Der Riegel einer Titelseite: am Handy zu bis zur ersten Bedienung (`beiBedienung`), am Rechner von Anfang an offen.
 * Vorlesehilfen wischen ohne Zeiger- und Tastenereignis weiter; dort öffnet der wandernde Fokus.
 */
export function neuerRiegel(beiBedienung: (f: () => void) => void): Riegel {
  if (!panelDecktAlles()) return { auf: () => {} }
  let auf = (): void => {}
  const frei = new Promise<void>((los) => (auf = los))
  beiBedienung(auf)
  window.addEventListener('focusin', auf, { once: true })
  return { frei, auf }
}

/**
 * Worauf das Nachladen der vollen Dateien wartet (`planeNachladen`): auf die Bilder des Panels; am Handy nur auf die Bedienung (`null`), wenn die Wochen-Datei
 * für die Seite dahinter reicht. Reicht sie nicht, liegen die vollen Dateien schon bereit, bevor jemand das Panel schließt.
 */
export const titelNachladen = (): string | null => (panelDecktAlles() && (window as { __akWoche?: boolean }).__akWoche !== false ? null : '[data-panel] img')

/** Ob die Adresse über der Woche oder der Datenbank genau den Titel öffnet, den die Seite trägt (Marke im Kopf, `pipeline/lib/titel-start-seite.ts`), oder das Skript im Kopf dessen Seite holt. */
export const titelStartMoeglich = (route: Pick<AppRoute, 'view' | 'title'>): boolean =>
  (route.view === 'woche' || route.view === 'datenbank') && route.title !== undefined && (geholteSeite() !== undefined || (window as { __akTitelStart?: number }).__akTitelStart === route.title)

/** So lange darf der Start aus der Seite dauern (hängendes Paket); danach läuft der volle Weg an. */
export const TITEL_START_FRIST_MS = 8000

type Lader = typeof import('./titel-start-laden.ts').ladeTitelStart

/**
 * Beide Pakete in einem Zug. Ein bloßer `import` des Panels in `titel-start-laden.ts` reicht nicht: Der Bau wirft ihn weg (keine Nebenwirkung), und das Panel
 * lädt dann erst, wenn es gezeichnet werden soll.
 */
const beidePakete = (): Promise<Lader> => Promise.all([import('./titel-start-laden.ts'), import('../components/DetailPanel.tsx')]).then(([m]) => m.ladeTitelStart)

/** Startet aus der Seite; Fehler und Fristablauf: voller Weg, dann ohne Riegel (ein Panel gibt es noch nicht). Gibt die Aufräumfunktion zurück. */
export function holeTitelStart(route: AppRoute, heute: string, ziel: TitelStartZiel, lader: () => Promise<Lader> = beidePakete): () => void {
  /* Um Mitternacht startet der Hook neu: Was schon offen ist, bleibt offen. */
  const riegel = ziel.riegel.current ?? neuerRiegel(ziel.beiBedienung)
  ziel.riegel.current = riegel
  const voll = () => {
    riegel.auf()
    ziel.starteVoll()
  }
  const frist = window.setTimeout(voll, TITEL_START_FRIST_MS)
  const aus = () => window.clearTimeout(frist)
  lader()
    .then((lade) => lade(route, heute, ziel))
    .catch(voll)
    .finally(aus)
  return aus
}

let empfaenger: ((voll: Dataset) => void) | undefined

/** Wer den vollen Datensatz bekommt, bevor die App ihn zeigt (`ladeTitelStart`). */
export const beiVoll = (f: (voll: Dataset) => void): void => void (empfaenger = f)
export const meldeVoll = (voll: Dataset): void => empfaenger?.(voll)

/**
 * Was der Start aus der Seite der App gibt: ob die Adresse noch genau diesen Titel öffnet (`gueltig`), den Datensatz des Panels und den Hintergrund der Ansicht.
 * Sind die vollen Dateien gescheitert (`fehler`), trägt der Start nur noch den eigenen Titel: Danach zeigt die App ihre Fehleranzeige statt eines ewigen Skeletts.
 */
export function titelLage(teil: TitelStart | undefined, route: Pick<AppRoute, 'view' | 'title'>, fehler = false): { gueltig: boolean; panel?: Dataset; hintergrund?: Dataset } {
  const dahinter = teil !== undefined && route.view === teil.view
  const gueltig = dahinter && route.title === teil.id
  if (fehler && !gueltig) return { gueltig }
  return { gueltig, panel: teil?.data, hintergrund: dahinter ? teil.hintergrund : undefined }
}
