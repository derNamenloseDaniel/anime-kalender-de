/**
 * Wer als Cartoon erscheint (16.10.2026, „The Orange SMP“: ein Minecraft-Fanprojekt stand als Animationsserie in der Datenbank).
 *
 * `fetch-cartoons.ts` holt auch noch nicht erschienene Titel ohne Anbieter, und TMDB lässt dort jeden Eintrag mit Genre Animation zu,
 * auch Webserien und Fanprojekte. Ohne deutschen Anbieter braucht ein Titel deshalb einen Beleg, dass es eine Serie eines Senders oder
 * Produzenten ist: ein Netzwerk, das kein Webkanal ist, oder ein Produktionsstudio. Der Eintrag bleibt in `data/cartoons.json` und
 * erscheint von selbst, sobald TMDB Anbieter, Sender oder Studio nachträgt (verschoben, nicht gelöscht).
 */
import { SERIE_IM_FILM } from './serie-als-film.ts'
import type { CartoonEintrag } from './cartoons.ts'
import { titelSchluessel } from './zuordnung.ts'

/** Netzwerke, die ein Webkanal sind: jeder darf dort senden, das Netzwerk belegt keine Serie. */
const WEBKANAELE = ['youtube', 'twitch', 'tiktok', 'vimeo', 'dailymotion']

/** Studio-Einträge, die nur „keine Firma“ heißen (TMDB-Eintrag „Independent“ bei HaneKage). */
const KEIN_STUDIO = ['independent']

export function istWebkanal(netzwerk: string | undefined): boolean {
  const n = (netzwerk ?? '').toLowerCase()
  return WEBKANAELE.some((k) => n.startsWith(k))
}

/**
 * Ein Eintrag der ADN-Handliste (`adnId`) ist durch ADN belegt, auch ohne deutschen TMDB-Anbieter. Ein Titel, dem der Bau eine fremde Anbieterliste
 * nimmt (`anbieterFremd`), bleibt: Er verliert falsche Wege, eine deutsche Fassung widerlegt das nicht.
 */
export function hatAufnahmeBeleg(e: Pick<CartoonEintrag, 'anbieterDe' | 'anbieterFremd' | 'netzwerk' | 'studios' | 'adnId' | 'tmdbTot' | 'start' | 'gesendet'>): boolean {
  if (e.adnId) return true
  if (e.tmdbTot) return false
  if (e.anbieterDe.length || e.anbieterFremd) return true
  if (istWebkanal(e.netzwerk)) return false
  /* Schon gesendet, ohne Startdatum und nicht in Deutschland: eine laufende Serie anderswo, keine Ankündigung (KIKO, RCTI 2016). */
  if (e.gesendet && !e.start) return false
  return Boolean(e.netzwerk) || (e.studios ?? []).some((s) => !KEIN_STUDIO.includes(s.toLowerCase()))
}

/**
 * Die Rohdatei ohne Einträge mit toter TMDB-Kennung (`tmdbTot`), die kein ADN belegt: Jeder Leser von `data/cartoons.json`
 * außer dem Schreiber `schreibeCartoons` nimmt diesen Filter, sonst hängen News, ADN-Weg und Anbieter am unveröffentlichten Titel.
 * Ein ADN-belegter Titel bleibt (keine Quelle widerlegt ihn). Die Handkorrekturen gelten hier wie beim Schreiber.
 */
export function ohneTote(roh: Record<string, CartoonEintrag>): Record<string, CartoonEintrag> {
  return mitHandkorrekturen(Object.fromEntries(Object.entries(roh).filter(([, e]) => lebt(e))))
}

const lebt = (e: CartoonEintrag | undefined): e is CartoonEintrag => !!e && (!!e.adnId || !e.tmdbTot)

/**
 * Dieselbe Serie steht bei TMDB zweimal unter verschiedenen Namen: Cartoon, der weicht → Cartoon, der bleibt (der mit dem ADN-Weg).
 * An der Quelle nachgesehen; `ohneDoppelteSerie` erkennt sie nicht, weil Name und Starttag abweichen. Die alte Kennung leitet `bau/cartoon-zu-anime.ts` um.
 * Hier steht auch ein Paar, das `ohneDoppelteSerie` erkennt, dessen weichende Seite aber schon ausgeliefert war: nur die Liste leitet um.
 *
 * Geprüft am 02.01.2027 und zwei Werke (en.wikipedia): -3319/-336195 „Darkwing Duck“ und -10748/-325936 „Pippi Longstocking“ (angekündigte neue Serien).
 * Namenszusatz heißt eigene Reihe (Shorts, Specials, zweite Miniserie), etwa „Camp Lazlo: Shorts“ oder „LEGO Star Wars: … Pieces of the Past“.
 */
export const SERIE_VON_HAND: Record<number, number> = {
  [-127736]: -103938, // „Les Aventures fantastiques du commandant Cousteau“ = „Jacques Cousteau's Ocean Tales“ (fr.wikipedia: Originaltitel, 26 Folgen)
  [-72119]: -197065, // „Petit Poilu“ = „Little Furry“ (ADN 1146 „Kleine Strubbel“): Staffel 1 hat in beiden Einträgen 78 Folgen
  [-286277]: -214875, // „Rubble & Crew“ doppelt bei TMDB, beide Seiten bis 25.12.2026 ausgeliefert
}

/** Deutsche Beschreibung, die eine andere Serie erzählt: Cartoon → Anfang des falschen Textes. Berichtigt TMDB den Text, gilt der neue von selbst. */
export const FALSCHE_BESCHREIBUNG: Record<number, string> = {
  [-59429]: 'Der vom Pech verfolgte Kobold Happy McSweeney', // Lucky Fred handelt von Fred (13) und dem Roboter Friday (en.wikipedia)
}

/** Zwei Einträge derselben Serie als einer: Es gilt `bleibt`; was ihm fehlt (Name, Beschreibung, Start, Studio), kommt vom anderen, die Anbieter von beiden. */
function vereint(bleibt: CartoonEintrag, weicht: CartoonEintrag): CartoonEintrag {
  const leer = (w: unknown) => w === undefined || (Array.isArray(w) && !w.length)
  const eigene = Object.fromEntries(Object.entries(bleibt).filter(([, w]) => !leer(w)))
  return { ...weicht, ...eigene, anbieterDe: [...new Set([...bleibt.anbieterDe, ...weicht.anbieterDe])] } as CartoonEintrag
}

/** Die Rohdatei nach den Handlisten oben, ohne die Serien, die als Film geführt werden (`SERIE_IM_FILM`). Ein Paar bleibt getrennt, wenn der bleibende Eintrag fehlt oder tot ist; ein toter weicht ohne seine Angaben. */
export function mitHandkorrekturen(roh: Record<string, CartoonEintrag>, doppelt = SERIE_VON_HAND, falsch = FALSCHE_BESCHREIBUNG): Record<string, CartoonEintrag> {
  const raus = { ...roh }
  for (const id of Object.keys(SERIE_IM_FILM)) delete raus[id]
  for (const [weicht, bleibt] of Object.entries(doppelt)) {
    const [alt, neu] = [raus[weicht], raus[bleibt]]
    if (!lebt(neu)) continue
    if (lebt(alt)) raus[bleibt] = vereint(neu, alt)
    delete raus[weicht]
  }
  for (const [id, anfang] of Object.entries(falsch)) {
    const e = raus[id]
    if (e?.beschreibungDe?.startsWith(anfang)) raus[id] = { ...e, beschreibungDe: undefined }
  }
  return raus
}

/** Bekommt je weggelassenem Doppel die beiden Kennungen; `bau/umzug.ts` macht daraus die Weiterleitung. */
export type Aufgegangen = (weicht: number, bleibt: number) => void

/**
 * TMDB führt manche Ankündigung zweimal („Clash of Clans“, Netflix: 291977 und 292014). Von gleichnamigen ohne Datum und Anbieter beim
 * selben Sender bleibt die mit den meisten Folgen, bei Gleichstand die ältere Kennung.
 */
export function ohneDoppelteAnkuendigung<T extends Pick<CartoonEintrag, 'tmdbId' | 'titleEn' | 'netzwerk' | 'start' | 'anbieterDe' | 'episodes'>>(eintraege: T[], aufgegangen?: Aufgegangen): T[] {
  const schluessel = (e: T) => (!e.start && !e.anbieterDe.length && e.netzwerk ? `${e.titleEn}|${e.netzwerk}` : undefined)
  const beste = new Map<string, T>()
  for (const e of [...eintraege].sort((a, b) => (b.episodes ?? 0) - (a.episodes ?? 0) || a.tmdbId - b.tmdbId)) {
    const k = schluessel(e)
    if (k && !beste.has(k)) beste.set(k, e)
  }
  for (const e of eintraege) {
    const bleibt = beste.get(schluessel(e) ?? '')
    if (bleibt && bleibt !== e) aufgegangen?.(-e.tmdbId, -bleibt.tmdbId)
  }
  return eintraege.filter((e) => !schluessel(e) || beste.get(schluessel(e)!) === e)
}

/**
 * TMDB führt manche laufende Serie zweimal („Rubble & Crew“: 214875 und 286277, die zweite ohne IMDb-Kennung und Stimmen). Gleicher Name,
 * gleiches Startdatum (auf den Tag) und gemeinsames Studio heißt dasselbe Werk. Es bleibt der Eintrag mit ADN-Kennung, sonst mit mehr
 * Stimmen, mehr Folgen, älterer Kennung; die Anbieter beider stehen an ihm (kein Weg geht verloren).
 */
export function ohneDoppelteSerie<T extends Pick<CartoonEintrag, 'tmdbId' | 'titleEn' | 'start' | 'studios' | 'anbieterDe' | 'adnId' | 'stimmen' | 'episodes'>>(eintraege: T[], aufgegangen?: Aufgegangen): T[] {
  const rang = (a: T, b: T) =>
    Number(!!b.adnId) - Number(!!a.adnId) || (b.stimmen ?? 0) - (a.stimmen ?? 0) || (b.episodes ?? 0) - (a.episodes ?? 0) || a.tmdbId - b.tmdbId
  const behalten = new Map<string, T[]>()
  const ersatz = new Map<T, T | undefined>()
  for (const e of [...eintraege].sort(rang)) {
    const name = titelSchluessel(e.titleEn)
    if (!name || !e.start || e.start.length < 10) continue
    const schluessel = `${name}|${e.start}`
    const erste = (behalten.get(schluessel) ?? []).find((b) => (b.studios ?? []).some((s) => (e.studios ?? []).includes(s)))
    if (!erste) {
      behalten.set(schluessel, [...(behalten.get(schluessel) ?? []), e])
      continue
    }
    const jetzt = ersatz.get(erste) ?? erste
    ersatz.set(erste, { ...jetzt, anbieterDe: [...new Set([...jetzt.anbieterDe, ...e.anbieterDe])] })
    ersatz.set(e, undefined)
    aufgegangen?.(-e.tmdbId, -erste.tmdbId)
  }
  return eintraege.flatMap((e) => (ersatz.has(e) ? (ersatz.get(e) ?? []) : [e]))
}
