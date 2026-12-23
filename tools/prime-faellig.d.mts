import type { Release, ReleaseEvent } from '../shared/types.ts'

export interface PrimeAuftrag {
  titel: string
  url?: string
  erneut?: string
  faellig?: string
  eintraege?: { id: number | null; name: string; folgen: number | null; offen: boolean }[]
}

export function primeKennung(url: string): string | undefined
export function mitFaelligen(offen: Record<string, PrimeAuftrag>, events: readonly ReleaseEvent[], releases: readonly Release[], heute: string): { liste: Record<string, PrimeAuftrag>; ohneSeite: number }
