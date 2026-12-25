/**
 * Prüfregeln für die Marke „Deutsch“ je Titel (`anisearch-marke.ts`): Der Auszug (`data/anisearch-dubs.json`) stammt vom letzten Abruf und muss zur Liste je Seite
 * passen, und eine Handbindung darf keinem Titel Deutsch geben, das seine Seite nicht hat. Aufgerufen in `check-bild-und-synchro.ts`, Fixtures in `check-anisearch-handbindung.ts`.
 */
import { ladeHandSeiten } from './anisearch-hand.ts'
import { anisearchBruecke } from './anisearch-katalog-ids.ts'
import { deutschMarke, dubIdsNachAnisearch } from './anisearch-marke.ts'
import { readJson } from './util.ts'

export type Markenstand = {
  /** Titel → Marke, wie der letzte Abruf sie schrieb. */
  auszug: Record<string, string>
  /** aniSearch-Seite → Marke; nur Seiten mit Deutsch. */
  liste: Record<string, string>
  /** Titel → geltende Seite (Handdatei vor allem anderen). */
  bruecke: ReadonlyMap<string, string>
  hand: ReadonlyMap<string, number>
  /** Titel → Seite ohne die Handdatei: die abgerufene, sonst die aus dem Katalogabgleich. */
  ohneHand: (titel: string) => number | undefined
  /** Die Marke, mit der der Bau rechnet. */
  marke: (titel: number) => string | undefined
}

/**
 * Titel, deren Auszug der Liste widerspricht. Ausgenommen ist nur die frische Handbindung: Der Titel hing beim Abruf nachweislich an einer anderen Seite, und der Auszug trägt noch
 * deren Marke (197620, 25.12.2026: `-` der Filmseite 20850 statt `p` der Serie 21997). Nennt der Abruf schon die gebundene Seite, hat sie eine andere Marke als der Auszug; der ist dann veraltet, ebenso, wenn keine
 * andere Seite belegt ist (109 von 164 Handbindungen, 25.12.2026).
 */
export function veralteterAuszug({ auszug, liste, bruecke, hand, ohneHand }: Markenstand): string[] {
  const markeDer = (seite: number | string): string => liste[String(seite)] ?? '-'
  const frischGebunden = (titel: string): boolean => {
    const alt = ohneHand(titel)
    return hand.has(titel) && alt !== undefined && auszug[titel] === markeDer(alt)
  }
  return Object.keys(auszug).filter((titel) => bruecke.has(titel) && markeDer(bruecke.get(titel)!) !== auszug[titel] && !frischGebunden(titel))
}

/** Von Hand gebundene Titel, die eine Marke mit Deutsch tragen (`d`, `p`, `c`), ihre Seite aber nicht. */
export const zuVielDeutsch = ({ hand, liste, marke }: Markenstand): string[] =>
  [...hand].filter(([titel, seite]) => !liste[String(seite)] && (marke(Number(titel)) ?? '-') !== '-').map(([titel]) => titel)

/** Der Stand der Sammlerdateien. Abruf und Katalogabgleich roh: Hier zählt gerade die Seite, die nicht mehr gilt. */
export function ladeMarkenstand(): Markenstand {
  const abruf = readJson<Record<string, { anisearchId?: number }>>('data/anisearch.json', {})
  const katalog = readJson<Record<string, number>>('data/anisearch-ids-katalog.json', {})
  return {
    auszug: readJson<Record<string, string>>('data/anisearch-dubs.json', {}),
    liste: dubIdsNachAnisearch(),
    bruecke: anisearchBruecke(),
    hand: ladeHandSeiten(),
    ohneHand: (titel) => abruf[titel]?.anisearchId ?? katalog[titel],
    marke: deutschMarke,
  }
}

/** Beide Regeln am Stand der Sammlerdateien. */
export function pruefeMarkenstand(pruefe: (name: string, ok: boolean, gefunden?: unknown) => void, stand: Markenstand = ladeMarkenstand()): void {
  const veraltet = veralteterAuszug(stand)
  pruefe('Der Auszug je Titel stimmt über die Brücke mit der Dub-Liste überein', veraltet.length === 0, veraltet.slice(0, 10))
  const zuViel = zuVielDeutsch(stand)
  pruefe('Kein von Hand gebundener Titel trägt eine Marke mit Deutsch, die seine Seite nicht hat', zuViel.length === 0, zuViel.slice(0, 10))
}
