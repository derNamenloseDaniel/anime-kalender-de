/**
 * **Ein Werk, das auch als Anime geführt wird, ist kein Cartoon** (Daniel, 08.10.2026: „Wenn es auch als Anime von aniSearch, AniList
 * oder MAL kommt, dann ist es ein Anime und kein Cartoon.", Anlass: Rooster Fighter stand als Anime und als Cartoon im Bestand).
 *
 * Die Cartoon-Pipeline legt TMDB-Titel an, ohne den Anime-Bestand zu kennen. Dieses Modul vergleicht rein (keine Dateizugriffe) die
 * Cartoons mit den ausgelieferten Anime-Titeln (AniList-Titel und aniSearch-Titel `10_000_000+id`; MAL hängt an beiden als `malId`).
 * Ein Cartoon hat keine MAL-Kennung; die MAL-Kennung des Zwillings ist Teil des Ergebnisses, nicht des Vergleichs.
 *
 * Belegt ist ein Zwilling nur, wenn **Jahr (±1) und Folgenzahl** zum Anime passen und dazu entweder die TMDB-Kennung aus
 * `data/tmdb-titles.json` (Vorrang) oder der volle, normalisierte Name gleich ist. Ein Name allein genügt nie. Passt die Folgenzahl nicht,
 * bleibt der Cartoon stehen und steht in `unsicher` (im Zweifel nicht zusammenlegen).
 */
import type { Title } from '../../shared/types.ts'
import { titelSchluessel } from './zuordnung.ts'

export type Zwilling = { cartoonId: number; zwilling: number; beleg: 'tmdb-kennung' | 'name-jahr-folgen' | 'von-hand'; mal?: number }
export type Unsicher = { cartoonId: number; kandidaten: number[]; grund: string }

/** Ab hier beginnen die aniSearch-Titel; darunter stehen AniList-Kennungen. */
const ANISEARCH_AB = 10_000_000

/**
 * Cartoons, die trotz gleichnamigem Anime-Eintrag Cartoons bleiben oder noch ungeklärt sind — mit Grund. Ein Eintrag hier ist eine Aussage,
 * die jemand an der Quelle nachgesehen hat; ein neuer `unsicher`-Fall ohne Eintrag macht `check:cartoon-zwilling` rot.
 */
export const ZWILLING_AUSNAHMEN: Record<number, string> = {
  /* Stand 09.10.2026, je am Datensatz abgelesen (Jahr, Folgenzahl, Kandidat): gleicher Name, anderes Werk. */
  [-114466]: 'Baymax! (2022, 6 Folgen) ist die Serie, AniList-Kandidat 10009974 „Baymax“ (2014, 1 Folge) ein anderes Werk',
  [-63090]: 'Transformers: Robots in Disguise 2015 (71 Folgen) ist nicht die Serie von 2000 (AniList 2284, 39 Folgen)',
  [-62475]: 'Heidi (2015, 91 Folgen, CGI) ist nicht Heidi, Girl of the Alps (1974, AniList 2225)',
  [-44931]: 'Superbook (2011, 68 Folgen) ist nicht die Serie von 1981 (AniList 2882)',
  [-35335]: 'The Jungle Book (2010, 156 Folgen) ist nicht die Serie von 1989 (AniList 2569)',
  [-13247]: 'Sylvanian Families (2018, 62 Folgen) ist nicht die Kurzreihe Calico Critters: Mini Episodes (2017, 12 Folgen, AniList 187052); die TMDB-Zuordnung in tmdb-titles.json trifft hier daneben',
  [-87247]: 'ungeklärt: TMDB „Bakugan“ (2018, 338 Folgen) könnte Bakugan: Battle Planet (2019, 50 Folgen, AniList 108852) enthalten; die Folgenzahlen belegen es nicht, deshalb nicht zusammengelegt',
  /* Stand 25.12.2026, Serien aller Sprachen: gleicher Name, anderes Werk (Jahr, Folgenzahl, Kandidat am Bau abgelesen). */
  [-82519]: 'Belle und Sebastian (2017, 52 Folgen, Kanada/Gaumont) ist nicht Meiken Jolie (1981, AniList 3836)',
  [-65660]: 'Wickie (2014, 78 Folgen, CGI) ist nicht Chiisana Viking Vickie (1974, AniList 2836)',
  [-61740]: 'Die Biene Maja (2013, 129 Folgen, CGI) ist keine der Serien von 1975 und 1982 (AniList 2571, 8373)',
  [-85892]: 'Michel (2012, Folimage, Frankreich) ist nicht Michel (2003, Korea, AniList 4801)',
  [-3097]: 'Iron Man (1994, 26 Folgen, Marvel) ist nicht die Serie von 2010 (AniList 6875)',
  [-4574]: 'X-Men (1992, 76 Folgen) ist nicht die Serie von 2011 (AniList 6919)',
  [-2675]: 'Arielle (1992, 31 Folgen, Disney) ist nicht der Film Ningyohime von 1974 (AniList 117800)',
  [-237268]: 'Sylvanian Families (1987, 26 Folgen, DiC) ist weder die OVA von 2007 (AniList 8644) noch die Kurzreihe von 2017 (187052)',
  [-325553]: 'Journey (angekündigt, Disney+, Higher Ground) ist nicht der Kurzfilm von 2018 (aniSearch 16769)',
  [-69770]: 'ungeklärt: KIKO (TMDB ohne Datum, 2 Folgen, MNC) und „Kiko“ (2016, 52 Folgen, aniSearch 16773) sind nicht am selben Beleg festzumachen',
  [-204084]: 'ungeklärt: ADN-Handliste (Serie 887) und TMDB 204084 „Dreamland“ (2026, 10 Folgen, Start 2026-10-17); ob AniList 114466 „Dreamland“ dasselbe Werk ist, ist ungeklärt (Klärung offen), deshalb nicht zusammengelegt',
}

/**
 * Dasselbe Werk, aber Jahr oder Folgenzahl weichen ab (andere Fassung, anders geschnitten, zweite Staffel): Cartoon → Anime.
 * Gilt nur, wenn der Anime ausgeliefert wird.
 */
export const ZWILLING_VON_HAND: Record<number, number> = {
  [-13889]: 2361, // Saber Rider (1987) ist die US-Fassung von Sei Juushi Bismarck (1984)
  [-5150]: 2579, // Um die Welt mit Willy Fog (1983): AniList führt die japanische Ausstrahlung von 1987
  [-71542]: 10004442, // Willy Fog 2 (26 Folgen): aniSearch führt zwei Teile zu 13
  [-84044]: 2822, // Bambus-Bären-Bande: 78 Folgen bei TMDB, 52 bei AniList
  [-65136]: 2823, // Barbapapa (1974, Kodansha): 100 Folgen bei TMDB, 45 bei AniList
  [-65334]: 10011124, // Miraculous: aniSearch führt je Staffel einen Eintrag
  [-72479]: 10015292, // Zombie Dumb: aniSearch führt die erste Staffel
  [-325940]: 169102, // BEAT&MOTION (MAPPA), TMDB noch ohne Datum
  [-346543]: 221430, // Yoku Aru Reijō Tensei: gleicher Romaji-Titel, TMDB noch ohne Datum
}

const jahrPasst = (a?: number, b?: number): boolean => a !== undefined && b !== undefined && Math.abs(a - b) <= 1

/** Gleich oder ein ganzes Vielfaches (TMDB zählt Staffeln, AniList Teile einzeln: Devil May Cry 16 gegen 8); fehlt eine Angabe, entscheidet sie nichts. */
export const folgenPassen = (cartoon?: number, anime?: number): boolean =>
  !cartoon || !anime || cartoon === anime || (cartoon > anime && cartoon % anime === 0)

const schluessel = (namen: (string | undefined)[]): Set<string> => new Set(namen.map((n) => titelSchluessel(n ?? '')).filter((s) => s.length >= 4))

/**
 * @param tmdbJeAnime TMDB-Kennung (Serie) → Anime-Kennungen, die `data/tmdb-titles.json` ihr zuordnet
 * @param umzug schon vollzogener Umzug (Cartoon → Anime, `data/cartoon-umzug.json`): bleibt der Anime unter den passenden Kandidaten, gilt er weiter,
 *   auch wenn ein neuer Kandidat (zweite Staffel derselben TMDB-Serie) dazukommt (Larva Island -83248, 16.11.2026)
 */
export function findeZwillinge(cartoons: Title[], anime: Title[], tmdbJeAnime: Map<number, number[]>, umzug: ReadonlyMap<number, number> = new Map()): { zwillinge: Zwilling[]; unsicher: Unsicher[] } {
  const nachId = new Map(anime.map((t) => [t.id, t]))
  const nachName = new Map<string, Title[]>()
  for (const t of anime) for (const s of schluessel([t.titleRomaji, t.titleEn, t.titleDe])) nachName.set(s, [...(nachName.get(s) ?? []), t])
  const zwillinge: Zwilling[] = []
  const unsicher: Unsicher[] = []
  for (const c of cartoons) {
    const hand = nachId.get(ZWILLING_VON_HAND[c.id] ?? 0)
    if (hand) {
      zwillinge.push({ cartoonId: c.id, zwilling: hand.id, beleg: 'von-hand', ...(hand.malId ? { mal: hand.malId } : {}) })
      continue
    }
    const ueberKennung = (tmdbJeAnime.get(c.tmdbId ?? -1) ?? []).flatMap((id) => nachId.get(id) ?? [])
    const kandidaten = ueberKennung.length
      ? ueberKennung
      : [...new Set([...schluessel([c.titleEn, c.titleDe])].flatMap((s) => nachName.get(s) ?? []))]
    if (!kandidaten.length) continue
    const jahrOk = (t: Title) => jahrPasst(c.jpYear, t.jpYear) || (ueberKennung.length > 0 && (c.jpYear === undefined || t.jpYear === undefined))
    const passend = kandidaten.filter((t) => jahrOk(t) && folgenPassen(c.episodes, t.episodes))
    const ids = kandidaten.map((t) => t.id)
    /* Mehrere Treffer: ein AniList-Titel schlägt aniSearch-Titel; bleiben mehrere gleichrangige, ist es unklar. */
    const anilist = passend.filter((t) => t.id < ANISEARCH_AB)
    const rang = anilist.length ? anilist : passend
    const bekannt = rang.find((t) => umzug.get(c.id) === t.id)
    if (rang.length === 1 || bekannt) {
      const t = bekannt ?? rang[0]!
      zwillinge.push({ cartoonId: c.id, zwilling: t.id, beleg: ueberKennung.length ? 'tmdb-kennung' : 'name-jahr-folgen', ...(t.malId ? { mal: t.malId } : {}) })
    } else {
      unsicher.push({ cartoonId: c.id, kandidaten: ids, grund: rang.length ? 'mehrere gleichrangige Treffer' : 'Jahr oder Folgenzahl passen nicht' })
    }
  }
  return { zwillinge, unsicher }
}

/** TMDB-Kennung → Anime-Kennungen aus `data/tmdb-titles.json` (nur Serien). */
export function tmdbJeAnimeAus(roh: Record<string, { tmdbId?: number; kind?: string }>): Map<number, number[]> {
  const karte = new Map<number, number[]>()
  for (const [id, e] of Object.entries(roh)) {
    if (e.kind !== 'tv' || !e.tmdbId) continue
    karte.set(e.tmdbId, [...(karte.get(e.tmdbId) ?? []), Number(id)])
  }
  return karte
}
