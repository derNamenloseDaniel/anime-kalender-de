export const HANDLUNG_OFFEN_DATEI: string
export const WIEDER_NACH_TAGEN: number
export interface OffenEintrag { titel: string; gesuchtAm: string; gesucht: string[]; grund: string }
export type OffenListe = Record<string, OffenEintrag>
type Starttermin = { titleId: number; schedule?: { firstEpisodeDate?: string } }
type Meldung = { titelId?: number; am?: string }
export function offenFehler(liste: unknown): string[]
export function faelligeOffene(liste: OffenListe, heute: string, releases: Starttermin[], news: Meldung[]): Map<number, string>
export function ruhendeOffene(liste: OffenListe, heute: string, releases: Starttermin[], news: Meldung[]): Set<number>
