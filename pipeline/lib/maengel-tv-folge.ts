import type { Release, Title } from '../../shared/types.ts'
import type { TvSendung } from '../fetch-tv-programm.ts'
import { istEinzelwerk, sendungenAnhaengen } from './tv-termine.ts'
import { sendungenZuordnen } from './tv-staffelwechsel.ts'
import type { WikiListen } from './tv-termine.ts'

/**
 * TV-Sichtung ohne Folgennummer (22.11.2026): Die Sendung nennt einen Folgentitel, `sendungenAnhaengen` fand ihn in keiner
 * Folgenliste („Ein Lied im Nebel“ bei Pokémon Horizonte, Wikipedia führt „Lied im Nebel“). Ohne Nummer gibt es auch keine Staffel.
 */
export const tvSichtungOhneFolge = (releases: Release[]): boolean =>
  releases.some((r) => r.platform === 'tv' && r.sendungen?.some((s) => s.folge && s.nr === undefined))

/**
 * Titel mit einer Sichtung ohne Nummer, gemessen über **alle** Sichtungen im Programmbestand, die einen TV-Termin tragen: Der Bau hängt nur
 * Sendungen ab gestern an (`08-news-tv.ts`), die Zahl der Art schwankte sonst mit dem Fenster und stünde meist auf 0. Die Termine werden kopiert.
 * Wie der Bau ordnet er die Sendungen vorher dem Titel zu, dessen Liste den Folgentitel führt (`sendungenZuordnen`; One Piece → Fish-Man Island Saga).
 * Ein Einzelwerk (`istEinzelwerk`: eine Folge, kein Serienformat) zählt nicht: Es hat keine Nummer zu vergeben (Special 8963, 17.12.2026).
 */
export function titelMitSichtungOhneFolge(releases: Release[], sendungen: (TvSendung & { kennung?: string })[], wiki: WikiListen, titles: Map<number, Title>): Set<number> {
  const tv = releases.filter((r) => r.platform === 'tv' && !istEinzelwerk(titles.get(r.titleId))).map((r) => ({ ...r, sendungen: undefined }))
  sendungenAnhaengen(tv, sendungenZuordnen(sendungen, titles, releases, wiki), '0000-00-00', wiki)
  return new Set(tv.filter((r) => tvSichtungOhneFolge([r])).map((r) => r.titleId))
}
