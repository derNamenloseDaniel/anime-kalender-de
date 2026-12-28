import { fuegeEin } from './news-teil.ts'
import type { WochenDatei } from './wochen-datei.ts'

/**
 * **Die Startdatei der Woche hat eine feste Obergrenze** (27.12.2026). Vorher lud der Start `woche-kacheln.json` ganz: Eine volle Woche riss das Start-Budget und hielt
 * jede Auslieferung an. Der Seitenbau teilt sie (`pipeline/lib/wochen-teilen.ts`): `woche-start.json` trägt heute und so viele Tage danach, wie unter die Grenze passen,
 * `woche-rest.json` alles Übrige; die Seite holt sie nach dem ersten Bild. Passt die ganze Woche, gibt es keinen Rest.
 */
export const WOCHE_START = 'woche-start'
export const WOCHE_REST = 'woche-rest'
/**
 * Dasselbe Paar für die Woche danach (`pipeline/lib/naechste-woche.ts`): Ab Montag 0 Uhr startet der Kalender daraus, bis der nächste Bau ausgeliefert ist.
 * Skript im Kopf und App wählen nach der Uhr des Besuchers eines der beiden Paare, geladen wird nur dieses.
 */
export const NAECHSTE_WOCHE = { start: `${WOCHE_START}-naechste`, rest: `${WOCHE_REST}-naechste` } as const

/** Obergrenze der Startdatei (gzip); das Start-Budget rechnet mit derselben Zahl (`tools/start-budget.mjs`). */
export const WOCHE_START_GRENZE = 10 * 1024

/** Termine eines Tages in der Vorgabe: Streaming, Fernsehen, im Handel. */
export type TagZahlen = [stream: number, tv: number, disc: number]

/** Was die Seite über die Tage in `woche-rest.json` schon wissen muss. Trägt ein Datensatz dieses Feld, ist seine Woche nur ein Anfang. */
export interface WochenErst {
  /** Diese Tage (einschließlich) stehen ganz in der Startdatei; leer, wenn nicht einmal der erste ganz hineinpasste. */
  von: string
  bis: string
  /** Beide Dateien tragen dieselbe Marke; sonst kommen sie aus verschiedenen Ständen und gehören nicht zusammen. */
  marke: string
  /** Die übrigen Tage. */
  zahlen: Record<string, TagZahlen>
}

export interface WochenTeil extends WochenDatei {
  erst?: WochenErst
}

/** Die Stellen der Einträge aus der Startdatei in der ganzen Woche, aufsteigend (`fuegeEin`). */
export type Plaetze = Record<'titles' | 'releases' | 'events', number[]>

export interface WochenRest extends WochenDatei {
  marke: string
  plaetze: Plaetze
}

/** Beide Teile als ganze Woche, in ihrer Reihenfolge; wirft, wenn sie nicht zusammengehören. */
export function fuegeWoche(start: WochenTeil, rest: WochenRest): WochenDatei {
  if (start.erst?.marke !== rest.marke) throw new Error('woche-rest.json gehört zu einem anderen Stand')
  const { titles, releases, events } = rest.plaetze
  return {
    von: start.von,
    bis: start.bis,
    titles: fuegeEin(start.titles, rest.titles, titles),
    releases: fuegeEin(start.releases, rest.releases, releases),
    events: fuegeEin(start.events, rest.events, events),
  }
}
