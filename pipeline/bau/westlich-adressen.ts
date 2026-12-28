/** Die Adressen der westlichen Titel (Cartoons, Animationsfilme) bei ihren Anbietern: Sie kommen aus JustWatch, TMDB nennt nur den Anbieter. */
import { plattformVon } from '../lib/cartoons.ts'
import type { PlatformId, Title } from '../../shared/types.ts'

export type AngebotMitAdresse = { anbieter?: string; art?: string; url?: string }

/** Die Adresse des Anbieters unter den Angeboten eines Titels, Abonnement vor Kauf; `undefined`, wenn keines eine nennt. */
export function adresseBeim(platform: PlatformId, angebote: AngebotMitAdresse[]): string | undefined {
  return [...angebote]
    .sort((a, b) => Number(b.art === 'FLATRATE') - Number(a.art === 'FLATRATE'))
    .find((a) => a.url && plattformVon(a.anbieter ?? '') === platform)?.url
}

/** Trägt den Wegen ohne Adresse die des Anbieters nach und gibt ihre Zahl zurück. */
export function adressenAusJustwatch(titel: Title[], jw: Record<string, { angebote?: AngebotMitAdresse[] }>): number {
  let neu = 0
  for (const t of titel) {
    for (const s of t.streams) {
      if (s.url) continue
      const url = adresseBeim(s.platform, jw[String(t.id)]?.angebote ?? [])
      if (!url) continue
      s.url = url
      neu++
    }
  }
  return neu
}
