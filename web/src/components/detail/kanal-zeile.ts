import { PLATFORMS } from '@shared/types.ts'
import { hatKeineEigeneSeite } from '@shared/kanal-anbieter.ts'
import type { Translate } from '../../lib/i18n.tsx'
import type { PillenAnbieter } from './prime-zugaenge.tsx'

/** Die Plattform zu einem Kanalnamen („Aniverse“, „ADN“, „Crunchyroll“), ohne Eintrag `undefined`. */
const plattformVon = (name: string): keyof typeof PLATFORMS | undefined =>
  (Object.keys(PLATFORMS) as Array<keyof typeof PLATFORMS>).find((p) => PLATFORMS[p].name.toLowerCase() === name.toLowerCase())

/** Ein Kanal in der Schreibweise seines Anbieters: der Bau schreibt mal „aniverse“, mal „Aniverse“. */
function kanalAnzeige(name: string): string {
  const plattform = plattformVon(name)
  return plattform ? PLATFORMS[plattform].name : name
}

/** Die Kanäle eines Wegs, jeder einmal und in einer Schreibweise. */
export function kanaeleVon(anbieter: PillenAnbieter | undefined): string[] {
  return [...new Set([anbieter?.kanal, ...(anbieter?.kanaele ?? [])].filter((k): k is string => Boolean(k)).map(kanalAnzeige))]
}

/**
 * Hinweiszeilen je Kanal, für den Tooltip der Prime-Pille: Das Kanal-Abo ist ein eigenes Abo über Amazon. Hat der Anbieter eine eigene Seite
 * (ADN, Crunchyroll), steht dazu, dass sein eigenes Abo dort nichts bringt — zwei getrennte Abos, zwei Adressen.
 */
export function zugangTitel(anbieter: PillenAnbieter | undefined, t: Translate): string[] {
  if (anbieter?.id !== 'primevideo') return []
  return kanaeleVon(anbieter).map((name) => {
    const plattform = plattformVon(name)
    return t(plattform && !hatKeineEigeneSeite(plattform) ? 'detail.kanalEigenesAboAnbieter' : 'detail.kanalEigenesAbo', { name })
  })
}
