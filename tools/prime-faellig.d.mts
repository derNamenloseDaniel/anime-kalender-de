import type { Release, ReleaseEvent } from '../shared/types.ts'

export interface PrimeAuftrag {
  titel: string
  url?: string
  erneut?: string
  faellig?: string
  antwortAb?: string
  eintraege?: { id: number | null; name: string; folgen: number | null; offen: boolean }[]
}

export function primeKennung(url: string): string | undefined
export interface PrimeMessung {
  anilistId: number
  platform: string
  dub?: boolean
  kanalMessung?: string
  checkedAt?: string
  available?: boolean
  note?: string
}

/** Was die Seitenwahl von einem Termin und einem Beleg liest. */
type SeitenTermin = Pick<Release, 'titleId' | 'platform' | 'meldungSeite' | 'platformUrl'>
type SeitenBeleg = { anilistId: number; platform: string; available?: boolean; staffelseiteGesperrt?: boolean; url?: string }

export const UNGEMESSEN_TAGE: number
export function seiteZuPruefen(r: SeitenTermin | undefined, belege: readonly SeitenBeleg[]): string | undefined
export function ohneToteArtikelseiten<B extends SeitenBeleg>(belege: readonly B[], releases: readonly SeitenTermin[]): readonly B[]
export function primeFaelligSeit(events: readonly ReleaseEvent[], releases: readonly Release[], heute: string, belege?: readonly PrimeMessung[]): Map<number, string>
export function mitFaelligen(offen: Record<string, PrimeAuftrag>, events: readonly ReleaseEvent[], releases: readonly Release[], heute: string, belege?: readonly PrimeMessung[], verdacht?: ReadonlyMap<number, Partial<PrimeAuftrag>>): { liste: Record<string, PrimeAuftrag>; ohneSeite: number }
