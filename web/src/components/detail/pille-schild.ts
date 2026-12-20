/** Farbe und Text des Sprach-Schilds je Zustand; `DubStatusArt` wohnt in `pille.tsx` (hier nur als Typ gebraucht). */
import type { DubStatusArt } from './pille.tsx'

/* Kontrast (14.10.2026, dunkel / hell): belegt 10,0 / 5,5 und offen 6,2 / 5,6 aus `tools/design-kontrast.mjs`; Weiß auf dem Fremdangabe-Grau 7,6 von Hand gerechnet. */
const FREMDANGABE = 'bg-ak-fremd text-ak-auf-fremd'
export const STATUS_KLASSE: Record<Exclude<DubStatusArt, 'omu'>, string> = {
  belegt: 'bg-ak-gut text-ak-auf-gut',
  jwDeutsch: 'bg-ak-gut text-ak-auf-gut',
  justwatch: FREMDANGABE,
  schwester: FREMDANGABE,
  annahme: FREMDANGABE,
  anbieter: FREMDANGABE,
  offen: 'bg-ak-flaeche-2 text-ak-leise',
}
export const STATUS_TEXT = { belegt: 'detail.statusDeutsch', jwDeutsch: 'detail.statusDeutsch', justwatch: 'detail.statusJustwatch', schwester: 'detail.statusSchwester', annahme: 'detail.statusAnnahme', anbieter: 'detail.statusAnbieter', offen: 'detail.statusOffen' } as const
