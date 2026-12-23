/**
 * **Eine verschobene Disc unter neuer Kennung ist „verschoben“, nicht „zurückgezogen“** (23.12.2026: Sakamoto Days, Bocchi the Rock!, Inazuma Eleven).
 * Der Verlauf führt Meldungen je Release; löst ein Band den automatischen Termin ab, fände er keinen Nachfolger. Belegt ist die Verschiebung nur durch
 * eine Quelle am heutigen Termin, die den alten Tag nannte und „Termin verschoben auf: <heutiger Tag>“ trägt, und eine, die den neuen Tag nennt.
 * aniSearch zählt für beides nicht. Steht am alten Tag noch ein Band desselben Titels, ist offen, welcher gemeint war; dann bleibt es beim Rückzug.
 */
import type { Release } from '../../shared/types.ts'

/** Was an die Stelle des alten Tags getreten ist. */
export interface Nachfolger {
  datum: string
  release: string
  quelle: string
}

type Quelle = NonNullable<Release['quellen']>[number]

const istArtikel = (q: Quelle): boolean => !q.url.includes('anisearch.')

/** Nennt das Release eine belegte Verschiebung weg von `alt`? Dann der neue Tag samt Beleg. */
function verschobenVon(r: Release, alt: string): Nachfolger | undefined {
  const neu = r.schedule?.firstEpisodeDate
  if (!neu || neu === alt) return undefined
  const quellen = (r.quellen ?? []).filter(istArtikel)
  const ueberholt = quellen.some((q) => q.sagt === alt && q.stand === 'ueberholt' && q.grund === `Termin verschoben auf: ${neu}`)
  if (!ueberholt) return undefined
  const beleg = quellen.find((q) => q.sagt === neu && q.stand === 'aktuell') ?? quellen.find((q) => q.sagt === neu)
  return beleg && { datum: neu, release: r.slug, quelle: beleg.url }
}

/** Sucht je Titel und alten Tag den einen Disc-Termin, auf den verschoben wurde; bei zwei verschiedenen Tagen keinen. */
export function verschobeneDiscs(releases: readonly Release[]): (titelId: number, alt: string) => Nachfolger | undefined {
  const jeTitel = new Map<number, Release[]>()
  for (const r of releases) if (r.platform === 'disc' && !r.widerlegt) jeTitel.set(r.titleId, [...(jeTitel.get(r.titleId) ?? []), r])
  return (titelId, alt) => {
    const discs = jeTitel.get(titelId) ?? []
    if (discs.some((r) => r.schedule?.firstEpisodeDate === alt)) return undefined
    const funde = discs.map((r) => verschobenVon(r, alt)).filter((n) => n !== undefined)
    return new Set(funde.map((n) => n.datum)).size === 1 ? funde[0] : undefined
  }
}
