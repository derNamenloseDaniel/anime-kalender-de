import type { Title } from '../shared/types.ts'
import type { DubCheck } from '../pipeline/lib/dub-confirmed.ts'
import type { Meldungen } from './ton-nie-gemessen.ts'

export const HOECHSTENS: number
export interface AngenommenEintrag {
  titel: string
  url?: string
  erneut?: string
  eintraege?: { id: number; name: string; folgen: number | null; offen: boolean }[]
}
export function mitAngenommenen(
  offen: Record<string, AngenommenEintrag>,
  titel: readonly Title[],
  belege: readonly DubCheck[],
  meldungen: Meldungen,
  optionen?: { gesehen?: ReadonlySet<string>; name?: (t: Title) => string; hoechstens?: number },
): { liste: Record<string, AngenommenEintrag>; dazu: number }
