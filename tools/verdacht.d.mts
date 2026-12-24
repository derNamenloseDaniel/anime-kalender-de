/** Typen zu `verdacht.mjs` für die Aufrufer in `pipeline/`. */
type Beleg = Record<string, unknown>
export interface Verdachtsfall {
  seit: string
  [feld: string]: unknown
}
export function verdachtsfaelle(wurzel: string, plattform: string): Map<number, Record<string, unknown> & { ungemessen?: { rueckkehr?: string } }>
export function antwortAb(fall: Record<string, unknown>): { antwortAb?: string }
export function ladeJwAuskunft(datenOrdner: string): Record<string, unknown>
export function widerspruchInDaten(belege: Beleg[], jw: Record<string, unknown>, plattform: string): Map<number, Verdachtsfall>
export function laufendeSynchro(belege: Beleg[], titel: Beleg[], plattform: string, heute: string): Map<number, Verdachtsfall>
export function verdachtHinweis(fall: Verdachtsfall | Record<string, unknown>): string
