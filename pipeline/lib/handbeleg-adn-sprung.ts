/**
 * Ein Handbeleg darf ADNs Umstellung nicht als Beleg weiterreichen (27.12.2026).
 *
 * Am 07.12.2026 machten zwei Handbelege aus dem Sprung vom 03.12. (`adn-ungeklaert.ts`) ein „von Hand geprüft“: Tougen Anki Staffel 2 und
 * Dorohedoro Staffel 1. Der Player bot bei Tougen Anki nur Japanisch. Auch „Tonspuren: ja, de“ aus der Erweiterung ist bei ADN keine eigene
 * Messung: Sie liest dieselbe Schnittstelle. Als eigener Beleg zählen der Ton im Player, ein Artikel oder eine zweite Quelle.
 */
import { ladeUngeklaertDatei, sprungJeReihe, type Sprung } from './adn-ungeklaert.ts'
import { ladeAdnStaffelzuordnung } from './adn-staffelzuordnung.ts'
import { ROOT } from './util.ts'

export interface SprungZeile {
  anilistId?: number
  platform?: string
  url?: string
  dub?: boolean
  dubRanges?: { dub?: boolean }[]
  checkedAt?: string
  note?: string
  zweiteQuelle?: string
}

const ADN_DATEN = /ADN-API|ADN-Schnittstelle|adn-raw|adn-catalog|adn-vde-historie|gw\.api\.animationdigitalnetwork|\bvde\b/i
const PLAYER = /\bPlayer\b/
const ARTIKEL = /https?:\/\/(?:news\.animationdigitalnetwork\.com|(?:www\.)?anime2you\.de)\//

function eigenerBeleg(b: SprungZeile): boolean {
  if (PLAYER.test(b.note ?? '') || ARTIKEL.test(b.note ?? '')) return true
  return (b.zweiteQuelle ?? '').split(';').some((teil) => teil.trim() !== '' && !ADN_DATEN.test(teil))
}

/** Stützt sich dieses ADN-Ja allein auf einen Sprung? Ohne erkennbare ADN-Staffel gilt es als betroffen, sobald die Reihe einen Sprung hat. */
export function stuetztSichNurAufSprung(b: SprungZeile, spruenge: ReadonlyMap<string, Sprung[]>, staffeln: Record<number, string>): boolean {
  if (b?.platform !== 'adn' || !(b.dub === true || b.dubRanges?.some((r) => r.dub))) return false
  const show = /\/video\/(\d+)/.exec(b.url ?? '')?.[1]
  const staffel = /[?&]s=(\d+)/.exec(b.url ?? '')?.[1] ?? staffeln[b.anilistId ?? 0] ?? /ADN-Staffel (\d+)/.exec(b.note ?? '')?.[1]
  const betroffen = (spruenge.get(show ?? '') ?? []).some((s) => (b.checkedAt ?? '') >= s.tag && (staffel === undefined || s.staffeln.has(staffel)))
  return betroffen && !eigenerBeleg(b)
}

/** Die Prüfung mit den Dateien des Laufs; einmal je Durchgang holen, sie liest zwei Dateien. */
export function nurAusAdnSprung(wurzel = ROOT): (b: SprungZeile) => boolean {
  const spruenge = sprungJeReihe(ladeUngeklaertDatei(wurzel))
  const staffeln = spruenge.size ? ladeAdnStaffelzuordnung() : {}
  return (b) => stuetztSichNurAufSprung(b, spruenge, staffeln)
}

/** Die betroffenen Zeilen, getrennt nach von Hand geschrieben (nennt ADNs Daten) und von der Erweiterung gemeldet. */
export function sprungMeldungen(zeilen: readonly SprungZeile[], nurSprung: (b: SprungZeile) => boolean): { vonHand: string[]; gemeldet: string[] } {
  const aus = { vonHand: [] as string[], gemeldet: [] as string[] }
  for (const b of zeilen.filter(nurSprung)) (ADN_DATEN.test(b.note ?? '') ? aus.vonHand : aus.gemeldet).push(`${b.anilistId} (${b.checkedAt})`)
  return aus
}
