/**
 * Was das Vorschaubild eines Releases zeigt: Titel, Termin-Kopf und Chips. Eine Funktion für den Zeichenlauf
 * (`build-og.ts`) und für die Kennung (`og-kennung.ts`), damit beide von denselben Eingaben ausgehen.
 */
import { PLATFORMS, RELEASE_TYPES, type Release } from '../../shared/types.ts'
import { expandEvents, releaseStatus } from '../../shared/logic.ts'
import { terminKopf } from './og-termin.ts'
import type { KartenDaten } from './og-karte.ts'

/** Die Karte des Releases am Tag `today` (der Termin-Kopf hängt vom Tag ab: nächste Folge, Folgenzahl). */
export function kartenDaten(release: Release, today: string): KartenDaten {
  const events = expandEvents(release)
  const kopf = terminKopf(release, events, today) ?? { datum: '', folge: '', fakt: '' }
  const type = RELEASE_TYPES[release.releaseType]
  const badges: KartenDaten['badges'] = [
    { text: PLATFORMS[release.platform].name, color: PLATFORMS[release.platform].color },
    { text: type.short, color: type.color },
  ]
  if (release.fsk !== undefined) badges.push({ text: `FSK ${release.fsk}`, color: '#e2e8f0' })
  if (releaseStatus(release, today) === 'airing') badges.push({ text: 'Läuft', color: '#ff5a36', akzent: true })
  return { title: release.name, ...kopf, badges }
}
