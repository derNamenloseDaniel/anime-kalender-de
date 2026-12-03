import type { StreamLink } from '@shared/types.ts'
import type { Translate } from '../../lib/i18n.tsx'

/** Was die Daten am Weg über den Beleg hergeben (`StreamLink.herkunft`, `dubQuelle`/`dubStand`); mehr kommt nicht ins Panel. */
export interface BelegAngabe {
  herkunft?: StreamLink['herkunft']
  /** Datum des JustWatch-Befunds, nur wo der Ton allein von JustWatch stammt. */
  stand?: string
}

/** Der Hinweis am Abzeichen „✓ Deutsch“: was belegt ist und, soweit der Datensatz es am Weg trägt, wodurch. */
export function belegText(art: 'belegt' | 'jwDeutsch', beleg: BelegAngabe | undefined, t: Translate): string {
  if (art === 'jwDeutsch') return t('detail.belegJustwatch', { datum: beleg?.stand ?? '' })
  return t(beleg?.herkunft === 'handbeleg' ? 'detail.belegHandbeleg' : 'detail.belegDeutsch')
}
