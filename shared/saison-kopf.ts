import { addDays } from './time.ts'
import { gleicheSaison, istSerie, saisonDesTitels, saisonVon, type SaisonTag } from './saison.ts'
import type { Release, Title } from './types.ts'

/**
 * **Kopfdatei der Saison** (`saison-kopf.json`): die Serien der laufenden Saison mit ihren Releases, damit der Reiter „Jetzt“ ohne den vollen Datensatz zeichnet.
 *
 * Die Saison-Ansicht wartete mit dem ersten Bild auf Kern, Releases und Termine (zusammen rund 475 KB gzip, N-750: LCP 4,6 s statt Budget 2,5 s), obwohl sie
 * nur die Serien der einen Saison (`zeilenDerSaison`) und deren Releases (Anbieter, Termin) liest. Die Kopfdatei trägt genau diese Titel (dieselben Objekte
 * wie in `titles-core.json`) und alle ihre Releases. Alles Weitere (Reiter „Zuletzt“ und „Ausblick“, Panel, Suche) lädt die App danach: Ein Titel außerhalb
 * der Saison steht nur im vollen Datensatz. Gilt nur in der Saison, für die sie gebaut ist, und am Tag des Baus und am Tag danach, sofern die Saison dieselbe bleibt.
 */
export const SAISON_KOPF_DATEI = 'saison-kopf'

export interface SaisonKopf {
  /** Der Tag des Baus (Europe/Berlin). */
  stand: string
  /** Die Saison, deren Serien die Datei trägt. */
  saison: SaisonTag
  titles: Title[]
  releases: Release[]
}

/** Starttage in Japan je Titel (`saison.json`), wie `zeilenDerSaison` sie liest. */
type JpStarts = Readonly<Record<string, string>>

/** Die Titel, die der Reiter „Jetzt“ als Zeilen führt (`zeilenDerSaison`): Serien dieser Saison (`saisonDesTitels`). Releases braucht nur, wer keine Saison trägt. */
export const titelDerSaison = (titles: Title[], s: SaisonTag, releases: Release[], jp: JpStarts, stand: string): Title[] =>
  titles.filter((t) => istSerie(t.format) && gleicheSaison(saisonDesTitels(t, t.jpSeason ? undefined : releases.filter((r) => r.titleId === t.id), jp[String(t.id)], stand), s))

/** Schneidet die Kopfdatei aus dem Kern: die Serien der Saison des Baus samt aller ihrer Releases (in der Reihenfolge von `releases.json`). */
export function baueSaisonKopf(titles: Title[], releases: Release[], stand: string, jp: JpStarts = {}): SaisonKopf {
  const saison = saisonVon(stand)
  const kopfTitel = titelDerSaison(titles, saison, releases, jp, stand)
  const ids = new Set(kopfTitel.map((t) => t.id))
  return { stand, saison, titles: kopfTitel, releases: releases.filter((r) => ids.has(r.titleId)) }
}

const gleich = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * Widersprüche zwischen Kopfdatei und Kern (leer = in Ordnung): genau die Serien der Saison, in der Reihenfolge des Kerns und mit gleichem Inhalt, alle Releases
 * dieser Titel und keine fremden, derselbe Tag.
 */
export function pruefeSaisonKopf(kopf: SaisonKopf, titles: Title[], releases: Release[], stand: string, jp: JpStarts = {}): string[] {
  const fehler: string[] = []
  const saison = saisonVon(stand)
  const soll = titelDerSaison(titles, saison, releases, jp, stand)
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

/**
 * Das Fenster, in dem die Kopfdatei gilt (`von` und `bis`, beide eingeschlossen): der Tag des Baus und der Tag danach — der aber nur, wenn die Saison bis dahin dieselbe bleibt
 * (am 1. Januar, April, Juli, Oktober zählt eine andere Saison als „jetzt“, dann fehlen die Serien).
 */
export function saisonKopfFenster(stand: string): { von: string; bis: string } {
  const morgen = addDays(stand, 1)
  return { von: stand, bis: gleicheSaison(saisonVon(stand), saisonVon(morgen)) ? morgen : stand }
}

/** Ob die Kopfdatei für den heutigen Besuch gilt: heute im Fenster und dieselbe Saison wie beim Bau (die Ansicht rechnet die „jetzige“ Saison aus dem Tag). */
export const saisonKopfGiltHeute = (kopf: Pick<SaisonKopf, 'stand' | 'saison'>, heute: string): boolean => {
  const f = saisonKopfFenster(kopf.stand)
  return heute >= f.von && heute <= f.bis && gleicheSaison(kopf.saison, saisonVon(heute))
}
