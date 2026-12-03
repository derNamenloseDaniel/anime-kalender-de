import type { StreamLink } from '@shared/types.ts'
import type { Translate } from '../../lib/i18n.tsx'

/** Was die Daten am Weg über den Beleg hergeben (`StreamLink.herkunft`, `dubQuelle`/`dubStand`); mehr kommt nicht ins Panel. */
export interface BelegAngabe {
  herkunft?: StreamLink['herkunft']
  /** Datum des JustWatch-Befunds, nur wo der Ton allein von JustWatch stammt. */
  stand?: string
}

/** Welcher Beleg-Hinweis gilt; steht als `data-beleg` am Abzeichen, damit Wächter die Verdrahtung sehen. */
export function belegArt(art: 'belegt' | 'jwDeutsch', beleg: BelegAngabe | undefined): 'justwatch' | 'handbeleg' | 'allgemein' {
  if (art === 'jwDeutsch') return 'justwatch'
  return beleg?.herkunft === 'handbeleg' ? 'handbeleg' : 'allgemein'
}

const SCHLUESSEL = { justwatch: 'detail.belegJustwatch', handbeleg: 'detail.belegHandbeleg', allgemein: 'detail.belegDeutsch' } as const

/** Der Hinweis am Abzeichen „✓ Deutsch“: was belegt ist und, soweit der Datensatz es am Weg trägt, wodurch. */
export function belegText(art: 'belegt' | 'jwDeutsch', beleg: BelegAngabe | undefined, t: Translate): string {
  return t(SCHLUESSEL[belegArt(art, beleg)], { datum: beleg?.stand ?? '' })
}
