/**
 * Ein Handbeleg darf ADNs Umstellung nicht als Beleg weiterreichen (27.12.2026).
 *
 * Am 07.12.2026 machten zwei Handbelege aus dem Sprung vom 03.12. (`adn-ungeklaert.ts`) ein „von Hand geprüft“: Tougen Anki Staffel 2 und
 * Dorohedoro Staffel 1. Der Player bot bei Tougen Anki nur Japanisch. Auch „Tonspuren: ja, de“ aus der Erweiterung ist bei ADN keine eigene
 * Messung: Sie liest dieselbe Schnittstelle. Als eigener Beleg zählen der Ton im Player, ein Artikel oder eine zweite Quelle.
 *
 * Das Wort „Player“ allein genügt nicht: „im Player nicht gemessen“ sagt das Gegenteil. Und eine zweite Quelle, die wieder nur ADN selbst
 * ist (Katalog, Titelseite, Sprachangabe), ist keine zweite.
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
/** Verben und Hauptwörter, mit denen die Handbelege eine Messung nennen. */
const MESSUNG = '(?:gemessen|gehört|geprüft|nachgesehen|nachgehört|angesehen|angehört|gesehen|kontrolliert|getestet|bestätigt|belegt|geöffnet|abgespielt)'
/** Eine verneinte oder ausstehende Messung: „nicht gemessen“, „nie im Player“, „ungeprüft“, „ohne Prüfung“, „Messung steht noch aus“. „nicht nur“ verneint nichts. */
const NICHT_GEMESSEN = new RegExp(
  [
    `\\b(?:nicht|nie|niemand|keiner)\\b(?! nur\\b).{0,40}?\\b${MESSUNG}`,
    '\\b(?:nicht|nie)\\b(?! nur\\b).{0,20}?\\bPlayer\\b',
    `\\bun${MESSUNG}`,
    '\\b(?:ohne|kein\\w*)\\b.{0,20}?\\b(?:Player|Messung|Prüfung|Hörprobe)\\b',
    '\\b(?:Player|Messung|Prüfung)\\b.{0,30}?\\b(?:steht (?:noch )?aus|ausstehend|offen|fehlt)\\b',
  ].join('|'),
  'i',
)
const GEMESSEN = new RegExp(`\\b${MESSUNG}`, 'i')
const ARTIKEL = /https?:\/\/(?:news\.animationdigitalnetwork\.com|(?:www\.)?anime2you\.de)\//

/** Quellen, die ADN nur wiedergeben oder unabhängig davon sprechen; ihr Name rettet eine Angabe, in der auch „ADN“ steht. */
const ANDERE_QUELLE = /JustWatch|Anime2You|aniSearch|AniList|Crunchyroll|Aniverse|Netflix|Prime|Amazon|Joyn|RTL|Synchronkartei|Wikipedia|TMDB|Blu-ray|DVD/i
const ADN_NAME = /\bADNs?\b|Animation Digital Network|animationdigitalnetwork/i
const FREMDE_ADRESSE = /https?:\/\/(?![\w.-]*animationdigitalnetwork\.)/

/**
 * Sagt der Text, dass jemand den Ton im Player gehört hat? Gelesen wird je Satz und darin je Teilsatz: „Folge 1 im Player gemessen, die übrigen nicht
 * gemessen“ ist eine Messung, „im Player nicht gemessen“ keine. Ein Teilsatz ohne Verb („im Player, Stand 07.12., nicht gemessen“) erbt die
 * Verneinung seines Satzes.
 */
export function imPlayerGemessen(text: string): boolean {
  return text.split(/;|\.\s|\s[—–]\s/).some((satz) =>
    satz.split(/,|\s(?:und|aber|sondern)\s/).some((teil) => PLAYER.test(teil) && !NICHT_GEMESSEN.test(teil) && (GEMESSEN.test(teil) || !NICHT_GEMESSEN.test(satz))),
  )
}

/** Ist diese Angabe wieder nur ADN selbst (Schnittstelle, Katalog, Titelseite)? Ein ADN-Artikel mit Adresse und eine Messung im Player sind eigene Belege. */
export function nurAdnSelbst(quelle: string): boolean {
  if (ADN_DATEN.test(quelle)) return true
  if (ARTIKEL.test(quelle) || FREMDE_ADRESSE.test(quelle) || ANDERE_QUELLE.test(quelle)) return false
  return ADN_NAME.test(quelle) && !imPlayerGemessen(quelle)
}

function eigenerBeleg(b: SprungZeile): boolean {
  if (imPlayerGemessen(b.note ?? '') || ARTIKEL.test(b.note ?? '')) return true
  return (b.zweiteQuelle ?? '').split(';').some((teil) => teil.trim() !== '' && !nurAdnSelbst(teil) && !(PLAYER.test(teil) && !imPlayerGemessen(teil)))
}

/** Stützt sich dieses ADN-Ja allein auf einen Sprung? Ohne erkennbare ADN-Staffel gilt es als betroffen, sobald die Reihe einen Sprung hat. */
function stuetztSichNurAufSprung(b: SprungZeile, spruenge: ReadonlyMap<string, Sprung[]>, staffeln: Record<number, string>): boolean {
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

/** Die betroffenen Zeilen, getrennt nach von Hand geschrieben (nennt ADNs Daten, den Player oder eine zweite Quelle, das schreibt keine Meldung) und von der Erweiterung gemeldet. */
export function sprungMeldungen(zeilen: readonly SprungZeile[], nurSprung: (b: SprungZeile) => boolean): { vonHand: string[]; gemeldet: string[] } {
  const aus = { vonHand: [] as string[], gemeldet: [] as string[] }
  for (const b of zeilen.filter(nurSprung)) (ADN_DATEN.test(b.note ?? '') || PLAYER.test(b.note ?? '') || b.zweiteQuelle ? aus.vonHand : aus.gemeldet).push(`${b.anilistId} (${b.checkedAt})`)
  return aus
}
