/**
 * Wer als Cartoon erscheint (16.10.2026, „The Orange SMP“: ein Minecraft-Fanprojekt stand als Animationsserie in der Datenbank).
 *
 * `fetch-cartoons.ts` holt auch noch nicht erschienene Titel ohne Anbieter, und TMDB lässt dort jeden Eintrag mit Genre Animation zu,
 * auch Webserien und Fanprojekte. Ohne deutschen Anbieter braucht ein Titel deshalb einen Beleg, dass es eine Serie eines Senders oder
 * Produzenten ist: ein Netzwerk, das kein Webkanal ist, oder ein Produktionsstudio. Der Eintrag bleibt in `data/cartoons.json` und
 * erscheint von selbst, sobald TMDB Anbieter, Sender oder Studio nachträgt (verschoben, nicht gelöscht).
 */
import type { CartoonEintrag } from './cartoons.ts'

/** Netzwerke, die ein Webkanal sind: jeder darf dort senden, das Netzwerk belegt keine Serie. */
const WEBKANAELE = ['youtube', 'twitch', 'tiktok', 'vimeo', 'dailymotion']

/** Studio-Einträge, die nur „keine Firma“ heißen (TMDB-Eintrag „Independent“ bei HaneKage). */
const KEIN_STUDIO = ['independent']

export function istWebkanal(netzwerk: string | undefined): boolean {
  const n = (netzwerk ?? '').toLowerCase()
  return WEBKANAELE.some((k) => n.startsWith(k))
}

/** Ein Eintrag der ADN-Handliste (`adnId`) ist durch ADN belegt, auch ohne deutschen TMDB-Anbieter. */
export function hatAufnahmeBeleg(e: Pick<CartoonEintrag, 'anbieterDe' | 'netzwerk' | 'studios' | 'adnId' | 'tmdbTot' | 'start' | 'gesendet'>): boolean {
  if (e.adnId) return true
  if (e.tmdbTot) return false
  if (e.anbieterDe.length) return true
  if (istWebkanal(e.netzwerk)) return false
  /* Schon gesendet, ohne Startdatum und nicht in Deutschland: eine laufende Serie anderswo, keine Ankündigung (KIKO, RCTI 2016). */
  if (e.gesendet && !e.start) return false
  return Boolean(e.netzwerk) || (e.studios ?? []).some((s) => !KEIN_STUDIO.includes(s.toLowerCase()))
}

/**
 * Die Rohdatei ohne Einträge mit toter TMDB-Kennung (`tmdbTot`), die kein ADN belegt: Jeder Leser von `data/cartoons.json`
 * außer dem Schreiber `schreibeCartoons` nimmt diesen Filter, sonst hängen News, ADN-Weg und Anbieter am unveröffentlichten Titel.
 * Ein ADN-belegter Titel bleibt (keine Quelle widerlegt ihn).
 */
export function ohneTote(roh: Record<string, CartoonEintrag>): Record<string, CartoonEintrag> {
  return Object.fromEntries(Object.entries(roh).filter(([, e]) => e.adnId || !e.tmdbTot))
}

/**
 * TMDB führt manche Ankündigung zweimal („Clash of Clans“, Netflix: 291977 und 292014). Von gleichnamigen ohne Datum und Anbieter beim
 * selben Sender bleibt die mit den meisten Folgen, bei Gleichstand die ältere Kennung.
 */
export function ohneDoppelteAnkuendigung<T extends Pick<CartoonEintrag, 'tmdbId' | 'titleEn' | 'netzwerk' | 'start' | 'anbieterDe' | 'episodes'>>(eintraege: T[]): T[] {
  const schluessel = (e: T) => (!e.start && !e.anbieterDe.length && e.netzwerk ? `${e.titleEn}|${e.netzwerk}` : undefined)
  const beste = new Map<string, T>()
  for (const e of [...eintraege].sort((a, b) => (b.episodes ?? 0) - (a.episodes ?? 0) || a.tmdbId - b.tmdbId)) {
    const k = schluessel(e)
    if (k && !beste.has(k)) beste.set(k, e)
  }
  return eintraege.filter((e) => !schluessel(e) || beste.get(schluessel(e)!) === e)
}
