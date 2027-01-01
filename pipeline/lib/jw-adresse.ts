import { istAmazonMxPlayer, PHYSISCHE_SHOPS } from '../bau/11-2-2-wege-ohne-weg.ts'
import { stripAffiliate } from '../../shared/mappings-anbieter.ts'
import { istSuchadresse } from '../../shared/pillen-ziel.ts'
import { plattformVon } from './cartoons.ts'

/** Was ein JustWatch-Angebot über seine Seite sagt. */
interface JwSeite {
  monetizationType: string
  audioLanguages?: string[] | null
  standardWebURL?: string | null
}

/**
 * Die Seite des Films beim Anbieter. Dienste mit eigener Plattform behalten sie, wie JustWatch sie nennt. Bei allen anderen (Kauf, Leihe, kleine
 * Abos; 28.12.2026) ohne Partnerkennung und nur, was ein Besucher als Weg brauchen kann: digital (keine Disc-Händler), kein Kino, kein Live-Kanal
 * (`FAST` führt auf das TV-Programm), keine Suche und keine Fassung, deren Tonspuren JustWatch ohne Deutsch aufzählt. Fehlt die Angabe, bleibt
 * die Adresse.
 */
export function adresseVon(o: JwSeite, anbieter: string): string | undefined {
  const url = o.standardWebURL
  if (!url || plattformVon(anbieter)) return url ?? undefined
  if (o.monetizationType === 'CINEMA' || o.monetizationType === 'FAST' || PHYSISCHE_SHOPS.test(anbieter) || istAmazonMxPlayer(anbieter)) return undefined
  if (o.audioLanguages?.length && !o.audioLanguages.includes('de')) return undefined
  return URL.canParse(url) && !istSuchadresse(url) ? stripAffiliate(url) : undefined
}
