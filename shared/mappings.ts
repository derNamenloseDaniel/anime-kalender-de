import type { PlatformId } from './types.ts'

const BASE_GENRE_DE: Record<string, string> = {
  Action: 'Action',
  Adventure: 'Abenteuer',
  Comedy: 'Comedy',
  Drama: 'Drama',
  Ecchi: 'Ecchi',
  Fantasy: 'Fantasy',
  Horror: 'Horror',
  'Mahou Shoujo': 'Magical Girl',
  Mecha: 'Mecha',
  Music: 'Musik',
  Mystery: 'Mystery',
  Psychological: 'Psychologisch',
  Romance: 'Romance',
  'Sci-Fi': 'Sci-Fi',
  'Slice of Life': 'Slice of Life',
  Sports: 'Sport',
  Supernatural: 'Übernatürlich',
  Thriller: 'Thriller',
  Hentai: 'Hentai',
}

/**
 * AniList kennt nur 18 Genres — „Isekai" oder „Crime" liegen dort als Tag vor.
 * Diese Tags werden ab einer gewissen Relevanz wie Genres behandelt, damit der
 * Filter die Begriffe anbietet, nach denen tatsächlich gesucht wird.
 */
export const TAG_AS_GENRE: Record<string, string> = {
  Isekai: 'Isekai',
  Crime: 'Crime',
  Detective: 'Detektiv',
  Military: 'Militär',
  Historical: 'Historisch',
  School: 'Schule',
  Survival: 'Survival',
  Harem: 'Harem',
  'Reverse Harem': 'Reverse Harem',
  'Boys Love': 'Boys Love',
  'Girls Love': 'Girls Love',
  Iyashikei: 'Iyashikei',
  Cyberpunk: 'Cyberpunk',
  Steampunk: 'Steampunk',
  'Post-Apocalyptic': 'Postapokalyptisch',
  Dystopian: 'Dystopie',
  Space: 'Weltraum',
  'Martial Arts': 'Kampfkunst',
  Samurai: 'Samurai',
  Ninja: 'Ninja',
  Pirates: 'Piraten',
  Vampire: 'Vampire',
  Zombie: 'Zombies',
  Demons: 'Dämonen',
  Magic: 'Magie',
  Mythology: 'Mythologie',
  Superhero: 'Superhelden',
  Idol: 'Idols',
  Cooking: 'Kochen',
  Racing: 'Rennsport',
  Gambling: 'Glücksspiel',
  Politics: 'Politik',
  Revenge: 'Rache',
  Gore: 'Gore',
  Parody: 'Parodie',
  Satire: 'Satire',
  Reincarnation: 'Reinkarnation',
  'Time Manipulation': 'Zeitmanipulation',
  'Video Games': 'Videospiele',
  'Slice of Life': 'Slice of Life',
  Villainess: 'Villainess',
  Cultivation: 'Kultivierung',
  Josei: 'Josei',
  Seinen: 'Seinen',
  Shoujo: 'Shoujo',
  Shounen: 'Shounen',
  Kids: 'Kinder',
}

/** Ab dieser Relevanz gilt ein Tag als prägend genug für den Genre-Filter. */
export const TAG_AS_GENRE_MIN_RANK = 60

/**
 * Welche AniList-Beziehungen eine Reihe zusammenhalten.
 *
 * `ALTERNATIVE`, `SPIN_OFF`, `SUMMARY` und `COMPILATION` kamen am 12.08.2026 dazu. Ohne
 * sie standen die beiden Filme „Sword Art Online -Progressive-" als **eigene** Reihe
 * neben der Serie, obwohl sie dieselbe Geschichte neu erzählen — AniList verknüpft sie
 * als `ALTERNATIVE`, nicht als Fortsetzung. Dasselbe traf Zusammenschnitte, Ableger und
 * Rückblick-Filme.
 *
 * Nicht **ungeprüft** dabei: `CHARACTER`. Diese Beziehung heißt nur „hier kommt jemand
 * aus dem anderen Werk vor" und würde Reihen verschmelzen, die nichts miteinander zu tun
 * haben — sie zählt wie `OTHER` nur bei zusammenpassenden Namen (`NAMENSGEBUNDENE_RELATIONEN`). `ADAPTATION`, `SOURCE` und `CONTAINS` zeigen auf Manga und Light Novels und
 * fallen ohnehin durch die Anime-Prüfung.
 *
 * Wirkung: 1.504 Reihen wurden zu 1.413. Die größten sind danach Pokémon (60), Detective
 * Conan (54), Dragon Ball (32), One Piece und Fate (je 30) — alles Reihen, bei denen genau
 * das die erwartete Antwort ist.
 *
 * **Warum die Liste hier steht und nicht in `build.ts`** (13.08.2026): Der Abruf des
 * AniList-Gesamtkatalogs braucht dieselbe Auswahl, um die Titel **ohne** deutsche Synchro
 * zu Reihen zu bündeln. Zwei Fassungen derselben Liste laufen garantiert auseinander —
 * und der Fehler wäre still: Reihen, die im einen Bestand zusammenfinden und im anderen
 * nicht.
 */
export const FRANCHISE_RELATIONS = new Set([
  'PREQUEL',
  'SEQUEL',
  'PARENT',
  'SIDE_STORY',
  'ALTERNATIVE',
  'SPIN_OFF',
  'SUMMARY',
  'COMPILATION',
])

/**
 * **`OTHER` zählt nur, wenn die Namen zusammenpassen.**
 *
 * Daniel am 03.09.2026: Zur „Apothekerin" fand die Reihenliste sechs Teile, der
 * angekündigte Film war nicht darunter. AniList kennt die Verbindung sehr wohl
 * — nur trägt sie den Typ `OTHER`:
 *
 *     200929 (Film „Bouhi no Hihou")   --OTHER-->  195516 (Staffel 3)
 *     206349 (Special „USJ")           --OTHER-->  186148 (Maomao S2)
 *
 * **`OTHER` einfach aufzunehmen war falsch, und die Gegenprobe hat es gezeigt.**
 * Nach dem ersten Anlauf klebten Reihen zusammen, die nichts miteinander zu tun
 * haben: Gundam mit Patlabor (9 → 154 Teile), „True Tears" mit „Angel Beats!"
 * und „Hanasaku Iroha" (P.A. Works, 75 Teile), „Tamako Market" mit „Free!"
 * (Kyoto Animation, 18 Teile). AniList benutzt `OTHER` eben auch für „vom
 * selben Studio" und „aus derselben Anthologie".
 *
 * Der Unterschied steht im Namen: Ein Reihenteil heißt wie seine Reihe.
 * „Kusuriya no Hitorigoto: Bouhi no Hihou" und „Kusuriya no Hitorigoto 3rd
 * Season" teilen 22 Zeichen; „Mobile Suit Gundam" und „Mobile Police Patlabor"
 * teilen „Mobile" und sonst nichts.
 *
 * **Acht Zeichen gemeinsamer Wortanfang** ist die Schwelle — gemessen an den
 * Fällen, die sie halten muss:
 *
 * | Paar | gemeinsam | zählt |
 * |---|---|---|
 * | Kusuriya no Hitorigoto … | 22 | ja |
 * | Mobile Suit Gundam / Mobile Suit Zeta Gundam | 11 („mobile suit") | ja |
 * | Yu-Gi-Oh! Zexal / Yu-Gi-Oh! Arc-V | 8 („yu gi oh") | ja |
 * | Mobile Suit Gundam / Mobile Police Patlabor | 6 („mobile") | nein |
 * | Tamako Market / Free! | 0 | nein |
 *
 * Gezählt werden **ganze Wörter**, nicht Zeichen: „Free!" und „FrFr!" teilen
 * sonst zwei Buchstaben, die kein gemeinsames Wort belegen.
 */
export function otherZaehlt(
  namenA: (string | null | undefined)[],
  namenB: (string | null | undefined)[],
  mindestLaenge = 8,
): boolean {
  for (const a of namenA) {
    for (const b of namenB) {
      if (gemeinsameWortlaenge(a, b) >= mindestLaenge) return true
    }
  }
  return false
}

/** Länge des gemeinsamen Wortanfangs zweier Namen, in Zeichen. */
function gemeinsameWortlaenge(a: string | null | undefined, b: string | null | undefined): number {
  if (!a || !b) return 0
  const worte = (x: string) =>
    x
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, ' ')
      .trim()
      .split(' ')
      .filter(Boolean)
  const x = worte(a)
  const y = worte(b)
  let laenge = 0
  for (let i = 0; i < x.length && i < y.length && x[i] === y[i]; i++) {
    laenge += x[i]!.length + (i > 0 ? 1 : 0)
  }
  return laenge
}


/**
 * Adressvorsatz der AniList-Cover — wird in `ohne-synchro.json` **weggelassen**.
 *
 * Die vollen Adressen sind rund 70 Zeichen lang und beginnen alle gleich. Bei
 * achtzehntausend Titeln wären das über ein Megabyte, das jeder überträgt, der
 * den Schalter umlegt — für Information, die in einer Konstanten steht. Der
 * Vorsatz wird deshalb erst beim Laden im Browser wieder angehängt
 * (`loadOhneSynchro`). Der gepflegte Bestand ist davon nicht betroffen: Dort
 * stehen vollständige Adressen, weil die Cover aus mehreren Quellen kommen.
 *
 * **Der Vorsatz endet vor `large/` bzw. `medium/`** — und das ist kein
 * Schönheitsfehler: AniList liefert im Feld `coverImage.large` bei älteren
 * Einträgen tatsächlich eine Adresse mit `/cover/medium/` im Pfad. Ein Vorsatz
 * mit `large/` hätte auf genau diese Titel nicht gepasst und sie ungekürzt
 * gelassen (gemessen 13.08.2026).
 */
export const ANILIST_COVER_BASIS = 'https://s4.anilist.co/file/anilistcdn/media/anime/cover/'

/** Genre-Namen (immer englisch im Datensatz) → deutsche Bezeichnung. */
export const GENRE_DE: Record<string, string> = { ...BASE_GENRE_DE, ...TAG_AS_GENRE }

/**
 * Häufige AniList-Tags → deutsche Keywords.
 * Was hier nicht steht, wird unverändert übernommen — die Liste deckt
 * bewusst nur die Tags ab, bei denen die Übersetzung etwas bringt.
 */
/**
 * Formatangaben von AniList in lesbares Deutsch.
 *
 * Sie standen roh im Detail-Panel: „MOVIE", „TV_SHORT", „MUSIC". Fachbegriffe
 * der Szene bleiben, wie sie sind — OVA, ONA und Special sagt auch im
 * Deutschen niemand anders (10.08.2026, aufgefallen beim Test durch einen
 * Bekannten von Daniel).
 */
export const FORMAT_DE: Record<string, string> = {
  TV: 'TV',
  TV_SHORT: 'TV-Kurzformat',
  MOVIE: 'Film',
  SPECIAL: 'Special',
  OVA: 'OVA',
  ONA: 'ONA',
  MUSIC: 'Musikvideo',
}

/** AniList-Linkziele → interne Plattform-ID (nur für Deutschland relevante). */
export function platformFromSite(site: string): PlatformId | undefined {
  const s = site.toLowerCase()
  if (s.includes('crunchyroll')) return 'crunchyroll'
  if (s.includes('netflix')) return 'netflix'
  if (s.includes('amazon') || s.includes('prime video')) return 'primevideo'
  if (s.includes('disney')) return 'disneyplus'
  if (s.includes('animation digital network') || s === 'adn') return 'adn'
  if (s.includes('youtube')) return 'youtube'
  return undefined
}

export { PLATFORM_PRIORITY } from './plattform-rang.ts'
