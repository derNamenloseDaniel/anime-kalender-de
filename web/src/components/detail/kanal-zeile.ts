import type { StreamLink } from '@shared/types.ts'
import { PLATFORMS } from '@shared/types.ts'
import { hatKeineEigeneSeite } from '@shared/kanal-anbieter.ts'
import type { Translate } from '../../lib/i18n.tsx'

/** Die Plattform zu einem Kanalnamen („Aniverse“, „ADN“, „Crunchyroll“), ohne Eintrag `undefined`. */
const plattformVon = (name: string): keyof typeof PLATFORMS | undefined =>
  (Object.keys(PLATFORMS) as Array<keyof typeof PLATFORMS>).find((p) => PLATFORMS[p].name.toLowerCase() === name.toLowerCase())

/**
 * **Die Kanäle derselben Prime-Seite unter der Prime-Pille** (Daniel, 20.12.2026, Gunslinger Girl Il Teatrino): „auch per Kanal: Aniverse“.
 * Eine Zeile, kein Pillenstapel; Kanäle mit eigener Webseite (Crunchyroll, ADN) behalten zusätzlich ihre eigene Pille. Leer ohne `kanaele`.
 */
export function kanalUnten(s: Pick<StreamLink, 'platform' | 'kanaele'>, t: Translate): string | undefined {
  return s.platform === 'primevideo' && s.kanaele?.length ? t('detail.kanalAuch', { namen: s.kanaele.join(' · ') }) : undefined
}

/**
 * Hinweiszeilen je Kanal, für den Tooltip der Prime-Pille: Das Kanal-Abo ist ein eigenes Abo über Amazon. Hat der Anbieter eine eigene Seite
 * (ADN, Crunchyroll), steht dazu, dass sein eigenes Abo dort nichts bringt — zwei getrennte Abos, zwei Adressen.
 */
export function kanalTitel(s: Pick<StreamLink, 'platform' | 'kanaele'>, t: Translate): string[] {
  if (s.platform !== 'primevideo') return []
  return (s.kanaele ?? []).map((name) => {
    const plattform = plattformVon(name)
    return t(plattform && !hatKeineEigeneSeite(plattform) ? 'detail.kanalEigenesAboAnbieter' : 'detail.kanalEigenesAbo', { name })
  })
}
