/** Wie die Kopfdatei der Saison entsteht und geprüft wird (Bau und Tests). Getrennt von `saison-kopf.ts`, das im Startbündel steht. */
import { gleicheSaison, istSerie, saisonVon, type SaisonTag } from './saison.ts'
import type { SaisonKopf } from './saison-kopf.ts'
import type { Release, Title } from './types.ts'

/** Die Titel, die der Reiter „Jetzt“ als Zeilen führt (`zeilenDerSaison`): Serien mit dieser japanischen Saison. */
export const titelDerSaison = (titles: Title[], s: SaisonTag): Title[] => titles.filter((t) => istSerie(t.format) && t.jpYear === s.jahr && t.jpSeason === s.saison)

/** Schneidet die Kopfdatei aus dem Kern: die Serien der Saison des Baus samt aller ihrer Releases (in der Reihenfolge von `releases.json`). */
export function baueSaisonKopf(titles: Title[], releases: Release[], stand: string): SaisonKopf {
  const saison = saisonVon(stand)
  const kopfTitel = titelDerSaison(titles, saison)
  const ids = new Set(kopfTitel.map((t) => t.id))
  return { stand, saison, titles: kopfTitel, releases: releases.filter((r) => ids.has(r.titleId)) }
}

const gleich = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * Widersprüche zwischen Kopfdatei und Kern (leer = in Ordnung): genau die Serien der Saison, in der Reihenfolge des Kerns und mit gleichem Inhalt, alle Releases
 * dieser Titel und keine fremden, derselbe Tag.
 */
export function pruefeSaisonKopf(kopf: SaisonKopf, titles: Title[], releases: Release[], stand: string): string[] {
  const fehler: string[] = []
  const saison = saisonVon(stand)
  const soll = titelDerSaison(titles, saison)
  if (kopf.stand !== stand) fehler.push(`Kopfdatei: Stand ${kopf.stand} statt ${stand}`)
  if (!gleicheSaison(kopf.saison, saison)) fehler.push(`Kopfdatei: Saison ${kopf.saison.saison} ${kopf.saison.jahr} statt ${saison.saison} ${saison.jahr}`)
  if (kopf.titles.length !== soll.length) fehler.push(`Kopfdatei: ${kopf.titles.length} Titel statt ${soll.length}`)
  kopf.titles.forEach((t, i) => {
    const s = soll[i]
    if (!s || t.id !== s.id) fehler.push(`Kopfdatei: Titel an Stelle ${i} ist ${t.id} statt ${s ? s.id : 'nichts'}`)
    else if (!gleich(t, s)) fehler.push(`Kopfdatei: Titel ${t.id} weicht vom Kern ab`)
  })
  const ids = new Set(soll.map((t) => t.id))
  const sollReleases = releases.filter((r) => ids.has(r.titleId))
  if (!gleich(kopf.releases, sollReleases)) fehler.push(`Kopfdatei: ${kopf.releases.length} Releases statt ${sollReleases.length} oder anderer Inhalt`)
  return fehler.slice(0, 20)
}
