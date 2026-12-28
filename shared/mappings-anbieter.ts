import { markenSchreibweise } from './marken.ts'
import { type PlatformId } from './types.ts'

/** Macht aus einer globalen Streaming-URL die deutsche Variante. */
/**
 * Netflix ohne fremden Landespfad.
 *
 * Am 20.08.2026 trugen 17 Verweise einen: `/gt/` für Guatemala, `/to/` für
 * Tonga, dazu `/tw/`, `/in/`, `/us/`, `/gb/` und `/mx/`. So entsteht das, wenn
 * eine Kennung aus einem weltweiten Bestand übernommen wird — für einen
 * deutschen Kalender ist es falsch, und der Besucher kommt bestenfalls über eine
 * Umleitung ans Ziel.
 *
 * Anders als bei Crunchyroll und Disney+ wird hier **kein** deutsches Kürzel
 * eingesetzt, sondern das fremde entfernt: `netflix.com/title/<id>` ist die
 * landesneutrale Form, Netflix löst sie selbst zur Region des Betrachters auf.
 * 545 der 562 Verweise benutzen sie ohnehin schon.
 */
/**
 * Auch die Form mit Sprache: `netflix.com/id-en/title/…`.
 *
 * Der Ausdruck kannte nur den nackten Ländercode (`/de/`, `/jp/`). Netflix hängt
 * aber oft noch die Oberflächensprache an — `id-en` ist Indonesien auf Englisch.
 * Solche Adressen leiten in Deutschland auf die Startseite um, und genau das ist
 * Daniel am 22.08.2026 bei „7th Time Loop" passiert: „link is dead (gets
 * redirected to homepage)". Tot war der Verweis nicht, nur in der falschen Region.
 *
 * Betroffen waren vier Verweise — dreimal `id-en`, einmal `jp-en` —, und keiner
 * davon wäre je aufgefallen: Die Verweisprüfung sieht eine Weiterleitung auf die
 * Startseite als HTTP 200.
 */
export function netflixNeutral(url: string): string {
  return url.replace(/(netflix\.com)\/[a-z]{2}(-[a-z]{2})?(\/title\/\d+)/i, '$1$3')
}

export function germanizeUrl(platform: PlatformId, url: string): string {
  if (platform === 'crunchyroll') {
    /*
      Erst **alle** führenden Sprachsegmente entfernen, dann das deutsche davorsetzen.
      Sonst entstehen Adressen mit zwei Kennungen — `…/de/pt-pt/series/…` —, und die
      antworten mit 404 (28.09.2026 an „As a Reincarnated Aristocrat … 3rd Season").
      Dasselbe bei Disney+; ausführlich: `docs/wissen/quellen.md`, „Zwei Sprachkennungen
      in einer Adresse ergeben eine 404".
    */
    const ohneSprache = url.replace(/crunchyroll\.com\/(?:[a-z]{2}(?:-[a-z0-9]{2,3})?\/)+/i, 'crunchyroll.com/')
    return ohneSprache.replace(/crunchyroll\.com\/(?!de(?:\/|$))/i, 'crunchyroll.com/de/')
  }
  if (platform === 'disneyplus') {
    /* Dieselbe Regel — am 20.08.2026 standen vier Adressen mit zwei Ländercodes im Bestand. */
    const ohneLand = url.replace(/disneyplus\.com\/(?:[a-z]{2}-[a-z0-9]{2,3}\/)+/i, 'disneyplus.com/')
    return ohneLand.replace(/disneyplus\.com\/(?!de-de(?:\/|$))/i, 'disneyplus.com/de-de/')
  }
  if (platform === 'netflix') return netflixNeutral(url)
  return url
}

/**
 * aniSearch-Anbieterkürzel → unsere Plattform, soweit es eine gibt.
 *
 * Nur die großen Dienste haben bei uns eine eigene Plattform mit Farbe und
 * Filter. Alles andere wandert als schlichter Verweis in `watchLinks` — das
 * ist kein Mangel, sondern die ehrliche Abbildung: Maxdome und Videobuster
 * gehören nicht in einen Filter „Plattform", aber sehr wohl in die Antwort auf
 * „wo kann ich das sehen".
 */
const ANISEARCH_PLATFORM: Record<string, PlatformId> = {
  crunchyroll: 'crunchyroll',
  netflix: 'netflix',
  disneyplus: 'disneyplus',
  'disney-plus': 'disneyplus',
  wow: 'wow',
  joyn: 'joyn',
  'rtl-plus': 'rtlplus',
  rtlplus: 'rtlplus',
  'rtl+': 'rtlplus',
  youtube: 'youtube',
  adn: 'adn',
  'animation-digital-network': 'adn',
  aniverse: 'aniverse',
  /**
   * Amazon ist Prime Video — aniSearch listet es im Abschnitt „Streams".
   *
   * Bis zum 23.08.2026 fehlte diese Zeile. Die Folge: `anisearchPlatform`
   * gab `undefined` zurück, die Verweise landeten in `watchLinks` statt in
   * `streams`, und `BUY_PROVIDERS` machte daraus „Kaufen oder leihen" —
   * **419 Verweise**, die aniSearch selbst als Stream führt.
   *
   * `canonicalProvider` streicht die Länderendung, deshalb deckt der eine
   * Schlüssel `amazon-de`, `amazon-(de)` und `amazon` gemeinsam ab.
   *
   * Ob ein einzelner Titel dort im Abo steckt oder Geld kostet, entscheidet
   * danach die lizenzierte JustWatch-Angabe in `shared/zugangsart.ts` — pro
   * Titel, statt pauschal für den ganzen Anbieter.
   */
  amazon: 'primevideo',
}

/**
 * Anbieter, bei denen man kauft oder leiht statt im Abo zu schauen.
 *
 * Reine Transaktionsdienste: Dort gibt es kein Abo, jeder Titel kostet
 * einzeln. **Amazon gehört ausdrücklich nicht dazu** — Prime Video führt
 * Abo-Titel und Kauftitel nebeneinander, und welcher Fall vorliegt, sagt die
 * JustWatch-Angabe je Titel.
 */
const BUY_PROVIDERS = new Set([
  'maxdome',
  'sky-store',
  'videobuster',
  'itunes',
  'apple-tv',
  'google-play',
  'microsoft-store',
  'rakuten-tv',
  'videoload',
])

/** Anzeigenamen für die Kürzel — „sky-store-de" will niemand lesen. */
const PROVIDER_NAMES: Record<string, string> = {
  // Namen, wie TMDB sie liefert — ausgeschrieben statt als Kürzel. Dieselbe
  // Firma steht dort unter mehreren Schreibweisen („maxdome" und „maxdome
  // Store", „Kixi" und „Kixi Select"); ohne Zusammenführung zeigt das Panel
  // drei Zeilen für einen Anbieter (10.08.2026: 53 Namen, rund 30 Anbieter).
  'apple-tv-store': 'Apple TV',
  'maxdome-store': 'maxdome',
  'akiba-pass-tv': 'Akibapass',
  akibapass: 'Akibapass',
  'kixi-select': 'Kixi',
  'magenta-tv+': 'MagentaTV',
  magentatv: 'MagentaTV',
  'freenet-meinvod': 'freenet meinVOD',
  'google-play-movies': 'Google Play',
  'anime-digital-network': 'ADN',
  'paramount-plus': 'Paramount+',
  'paramount-plus-apple-tv-channel': 'Paramount+ über Apple TV',
  plutotv: 'Pluto TV',
  /* JustWatch schreibt „Pluto TV“ mit Leerzeichen — ohne diese Zeile stand „Pluto Tv“ daneben (17.09.2026). */
  'pluto-tv': 'Pluto TV',
  pokemon: 'Pokémon TV',
  'pokémon': 'Pokémon TV',
  rakuten: 'Rakuten TV',
  arthousecnma: 'Arthouse CNMA',
  'cnma-arthouse': 'Arthouse CNMA',
  /*
    **WeTV und iQIYI stehen in Deutschland nicht zur Verfügung.**

    aniSearch führt sie bei chinesischen Produktionen mit; auf einer deutschen
    Seite sind sie kein Bezugsweg. Gemessen am 12.09.2026 an „Lord of
    Mysteries": Die
    Album-Adresse `wetv.vip/en/album/7o961rwa3bmfgob` antwortet mit HTTP 200
    und liefert die **Startseite** aus — derselbe Seitentitel wie `wetv.vip/`,
    kein Titelinhalt. Das ist das Muster, das dieses Projekt seit dem
    20.08.2026 als toten Verweis führt.

    Leerer Name heißt: Der Anbieter kommt gar nicht erst in die Bezugswege.
  */
  iq: '',
  wetv: '',
  zdf: 'ZDF',
  'twitter-/-x': 'X',
  filmfriend: 'filmfriend',
  /*
    **Abo-Kanäle fremder Anbieter innerhalb von Prime Video.**

    Der Name nennt den Ort und in Klammern den Kanal: „Amazon Prime
    (Aniverse)". Beides muss drinstehen — wer ein Crunchyroll-Abo hat, kommt
    mit dem Prime-Kanal nicht weiter, das ist ein eigenes Abo.

    Zwei Fassungen davor, beide von Daniel korrigiert. Erst stand es umgekehrt
    („Crunchyroll über Prime Video"), und er las es als Prime-Angebot: „prime
    video ist falsch, weil es crunchyroll abo auf prime video ist. also schreib
    Prime Video - Crunchyroll Kanalabo." Daraus wurde „Prime Video — Crunchyroll
    Kanalabo", und am selben Abend fiel das Wort: „das kanalabo ist implizit, und
    kann weg denk ich. und video klingt doof, schreib lieber Amazon Prime
    (Aniverse)" (07.09.2026).

    **Warum „Kanalabo" wirklich entbehrlich ist:** Die Klammer trägt die
    Auskunft schon. „Amazon Prime (Aniverse)" liest sich als „bei Amazon Prime,
    dort im Aniverse-Teil" — dass ein fremder Name in Klammern ein eigenes Abo
    bedeutet, muss das Wort nicht buchstabieren.
  */
  primevideo: 'Prime Video',
  'primevideo-channel-adn': 'Amazon Prime (ADN)',
  'primevideo-channel-aniverse': 'Amazon Prime (Aniverse)',
  'primevideo-channel-crunchyroll': 'Amazon Prime (Crunchyroll)',
  'primevideo-channel-hbo-max': 'Amazon Prime (HBO Max)',
  'primevideo-channel-kixi-select': 'Amazon Prime (Kixi)',
  'primevideo-channel-moviedome': 'Amazon Prime (Moviedome)',
  'primevideo-channel-pokemon': 'Amazon Prime (Pokémon TV)',
  'primevideo-channel-prosiebenfun': 'Amazon Prime (ProSieben Fun)',
  'primevideo-channel-sevenentertainment': 'Amazon Prime (Seven Entertainment)',
  // Leer heißt: nicht anzeigen. „Default" ist ein Datenfehler von TMDB,
  // „Amazon UK" führt in den britischen Shop.
  youtube: 'YouTube',
  'shahid-vip': 'Shahid VIP',
  default: '',
  'amazon-uk': '',
  /*
    „AD tv" ist Abu Dhabi TV (`adtv.ae`, arabisches Angebot) — JustWatch führt es im deutschen
    Katalog, bei uns stand es als „Ad Tv · kostenlos" an Eyeshield 21.
  */
  'ad-tv': '',
  amazon: 'Amazon',
  maxdome: 'maxdome',
  'sky-store': 'Sky Store',
  videobuster: 'Videobuster',
  itunes: 'iTunes',
  'apple-tv': 'Apple TV',
  'google-play': 'Google Play',
  'microsoft-store': 'Microsoft Store',
  'rakuten-tv': 'Rakuten TV',
  videoload: 'Videoload',
  toggo: 'TOGGO',
  'anime-on-demand': 'Anime on Demand',
  akiba: 'Akiba Pass TV',
  /* JustWatchs Schreibweisen (17.09.2026): ohne Eintrag wurden daraus „Amazon Dvd / Blu Ray" und „Buecher". */
  'amazon-dvd-/-blu-ray': 'Amazon (DVD / Blu-ray)',
  buecher: 'bücher.de',
}

/**
 * Vereinheitlicht die Anbieterkennung.
 *
 * aniSearch schreibt denselben Dienst je nach Kachel als `amazon-de`,
 * `amazon-(de)` oder `amazon`. Ohne diese Angleichung stünde derselbe Anbieter
 * mehrfach in der Liste, einmal als Kauf und einmal als Stream.
 */
export function canonicalProvider(provider: string): string {
  return (
    provider
      .toLowerCase()
      .replace(/[()]/g, '')
      // Leerzeichen zu Bindestrichen: aniSearch schreibt `primevideo-channel-
      // crunchyroll`, TMDB dieselbe Sache als „Primevideo Channel Crunchyroll".
      // Ohne diese Zeile gibt es zwei Normalformen, und eine Tabelle kann immer
      // nur die eine treffen — der Anbieter stand dann doppelt in der Liste.
      .replace(/[\s_]+/g, '-')
      .replace(/-+/g, '-')
      .replace(/-(de|deutschland)$/, '')
      .replace(/^-|-$/g, '')
  )
}

export function anisearchPlatform(provider: string): PlatformId | undefined {
  const key = canonicalProvider(provider)
  return ANISEARCH_PLATFORM[key] ?? ANISEARCH_PLATFORM[provider]
}

/**
 * Anzeigename eines Anbieters. **Leer heißt: gar nicht anzeigen.**
 *
 * Zwei Einträge aus TMDB sind für einen deutschen Kalender wertlos: „Default"
 * ist schlicht ein Datenfehler, „Amazon UK" führt in den britischen Shop. Sie
 * stehen mit leerem Wert in der Tabelle; wer diese Funktion benutzt, muss das
 * Ergebnis auf Leere prüfen. Werbetarife („… with Ads“) tragen den Namen ihres Anbieters (03.11.2026).
 */
export function providerName(provider: string): string {
  const key = canonicalProvider(provider.replace(/(^|[^\s-])[\s-]+(standard[\s-]+)?(free[\s-]+)?with[\s-]+ads$/i, '$1'))
  const treffer = PROVIDER_NAMES[key] ?? PROVIDER_NAMES[provider]
  return markenSchreibweise(treffer ?? key.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))
}

export function providerKind(provider: string): 'stream' | 'buy' {
  return BUY_PROVIDERS.has(canonicalProvider(provider)) || BUY_PROVIDERS.has(provider) ? 'buy' : 'stream'
}

/** Partner- und Kampagnenkennungen, die überall dasselbe heißen. */
const KENNUNGEN = ['tag', 'ascsubtag', 'linkCode', 'ref_', 'affiliate']

/**
 * Dieselben Kennungen unter Namen, die nur bei diesem Anbieter eindeutig sind (28.12.2026: 967 Links aus JustWatch, 723 davon Apple TV). Keine
 * davon wählt die Seite: Die steht im Pfad, der Wert ist bei allen Titeln eines Anbieters derselbe oder leer. `playableId` und `showId` (Apple)
 * nennen die Fassung und die Serie und bleiben.
 */
const KENNUNGEN_JE_ANBIETER: [string, string[]][] = [
  ['tv.apple.com', ['at', 'ct', 'itscg', 'itsct']],
  ['zdf.de', ['at_medium', 'at_campaign']],
  ['ardmediathek.de', ['at_medium', 'at_campaign', 'at_target']],
  ['videobuster.de', ['campaign']],
  ['paramountplus.com', ['searchReferral']],
]

/**
 * Das Ziel einer Tradedoubler-Weiterleitung, die es selbst nennt (`…/click?a(…)url(<Ziel>)`, JustWatch bei Hugendubel; 28.12.2026). Auch die Form, die ein
 * früherer Durchlauf neu kodiert hat (`url%28…%29=`). Awin (`pclick.php?p=…`, bücher.de) nennt kein Ziel und bleibt, wie es ist.
 */
function weiterleitungsZiel(url: string): string | undefined {
  if (!/^https?:\/\/(?:[\w-]+\.)*tradedoubler\.com\/click\?/i.test(url)) return undefined
  try {
    return /url\((https?:\/\/\S+)\)=?$/.exec(decodeURIComponent(url.slice(url.indexOf('?') + 1)))?.[1]
  } catch {
    return undefined
  }
}

/**
 * Entfernt fremde Partner-Kennungen aus einer Adresse.
 *
 * aniSearch hängt an seine Amazon-Links ein `?tag=anisearch.de`. Diesen Link
 * unverändert weiterzureichen hieße, deren Provision über unsere Seite laufen
 * zu lassen — eine stille Entscheidung, die niemand getroffen hat. Dieses
 * Projekt ist ausdrücklich unkommerziell; also fliegt der Anhang raus.
 *
 * **Die Kennung steht nicht immer in der Abfrage.** aniSearch benutzt daneben
 * Amazons alte Pfadform `…/exec/obidos/ASIN/<ASIN>/<partnerkennung>/`, und die
 * ging hier jahrelang durch: Am 15.08.2026 trugen **46** Kaufverweise im
 * Datensatz noch `anisearch.de-21` — mitten im Pfad, wo `searchParams` nicht
 * hinsieht. Die Funktion tat also genau das, was sie verhindern sollte.
 *
 * Solche Adressen werden auf die heutige Kurzform `amazon.de/dp/<ASIN>`
 * umgeschrieben. Das entfernt die Kennung nicht nur, es macht den Verweis
 * zugleich stabiler — die `obidos`-Form ist ein Überbleibsel aus den frühen
 * 2000ern und leitet nur noch weiter.
 */
export function stripAffiliate(url: string): string {
  const ziel = weiterleitungsZiel(url)
  if (ziel) return stripAffiliate(ziel)
  /* aniSearch führt `amazon.de/dpB0FF89XLBR` — ohne Schrägstrich nach `dp` (21.09.2026, ein Fall). */
  url = url.replace(/(amazon\.[a-z.]+\/dp)([A-Z0-9]{10})(?=[/?#]|$)/i, '$1/$2')
  const obidos = /^https?:\/\/(?:www\.)?amazon\.([a-z.]+)\/exec\/obidos\/ASIN\/([A-Z0-9]{10})/i.exec(url)
  if (obidos) return `https://www.amazon.${obidos[1]}/dp/${obidos[2]}`
  // Fremde Landespfade fliegen hier ebenfalls raus — siehe `netflixNeutral`.
  // Diesen Weg nehmen die Verweise von aniSearch, `germanizeUrl` den von AniList.
  if (/netflix\.com\/[a-z]{2}\/title\//i.test(url)) return netflixNeutral(url)
  try {
    const parsed = new URL(url)
    const eigene = KENNUNGEN_JE_ANBIETER.filter(([host]) => parsed.hostname === host || parsed.hostname.endsWith(`.${host}`)).flatMap(([, namen]) => namen)
    const utm = [...parsed.searchParams.keys()].filter((name) => name.startsWith('utm_'))
    for (const key of [...KENNUNGEN, ...eigene, ...utm]) {
      parsed.searchParams.delete(key)
    }
    // Auch die Pfadform `/dp/<ASIN>/ref=…` trägt gelegentlich noch eine Kennung.
    parsed.pathname = parsed.pathname.replace(/\/ref=[^/]*$/, '')
    // aniSearch hängt an Shop-Links `?ref=anisearch` — eine Werbekennung wie `tag` (17.09.2026: 44 Akiba-Pass-Links).
    if (/^anisearch/i.test(parsed.searchParams.get('ref') ?? '')) parsed.searchParams.delete('ref')
    return parsed.toString().replace(/\?$/, '')
  } catch {
    return url
  }
}
