/**
 * Adressen vergleichen sich nur ohne Protokoll, Parameter und Schrägstrich —
 * und bei Amazon zusätzlich ohne den Pfadteil vor der Kennung: Dieselbe Ausgabe
 * steht dort als `/dp/<ASIN>` und als `/gp/video/detail/<ASIN>`.
 */
export function adressKern(u: string | undefined): string {
  if (!u) return ''
  const ohne = u
    .replace(/^https?:\/\//, '')
    .replace(/^www\./, '')
    .split('?')[0]!
    .replace(/\/$/, '')
    .toLowerCase()
  const asin = /\/(?:dp|gp\/video\/detail)\/([a-z0-9]{10,26})/.exec(ohne)?.[1]
  if (asin) return `amazon:${asin}`
  /* JustWatchs Amazon-Adresse trägt die Kennung im Parameter (gti-Brücke, 17.09.2026). */
  const gti = /[?&]gti=(amzn1\.dv\.gti\.[0-9a-f-]{36})/.exec(u)?.[1]
  if (gti) return `amazon-gti:${gti}`
  /*
    Bei YouTube steckt die Kennung im Parameter. Ohne ihn war jede Adresse
    `youtube.com/watch`, und ein belegtes Nein zu einem Video sperrte im
    Gedächtnis der entfernten Verweise alle YouTube-Videos aller Titel —
    gemessen am 17.09.2026: 30 Titel, deren aniSearch-Video nie ergänzt wurde.
    Groß- und Kleinschreibung zählt in der Kennung.
  */
  const yt = /(?:^|\.)youtube\.com\/(?:watch|playlist)$/.test(ohne) ? /[?&](v|list)=([\w-]+)/.exec(u) : null
  if (yt) return `${ohne}?${yt[1]}=${yt[2]}`
  /*
    Dasselbe bei Partnerlinks: bücher.de läuft über `awin1.com/pclick.php?p=<Produkt>`. Ohne den
    Parameter teilten sich acht Titel einen Kern (gemessen am 22.09.2026).
  */
  const awin = /(?:^|\.)awin1\.com\/pclick\.php$/.test(ohne) ? /[?&]p=(\d+)/.exec(u) : null
  return awin ? `${ohne}?p=${awin[1]}` : ohneNetflixSprache(ohne)
}

/** Crunchyroll führt dieselbe Seite mit und ohne `/de/` im Pfad (15 Film-Wege im Bau-Vergleich vom 22.12.2026 verloren daran ihren Beleg). */
export const crunchyrollKern = (url: string | undefined): string => adressKern(url).replace(/^crunchyroll\.com\/de\//, 'crunchyroll.com/')

/** Meinen zwei Adressen dieselbe Ausgabe? */
export function adressGleich(a: string | undefined, b: string | undefined): boolean {
  const ka = adressKern(a)
  return Boolean(ka) && ka === adressKern(b)
}

/**
 * Ist der Kern (`adressKern`) keine Ausgabe, sondern eine Such-, Start- oder Länderseite (`amazon.de/s`, `crunchyroll.com`, `anbieter.de/de`)?
 * Sie zeigt auf keinen Titel, taugt also weder als Adresse eines Nein noch als zweite Ausgabe eines Ja.
 */
export function istSammelKern(kern: string): boolean {
  const host = '[^/:]+\\.[^/:]+'
  const nurHost = new RegExp(`^${host}$`)
  const land = new RegExp(`^${host}/(de|en|fr|es|it|pt)(-[a-z]{2})?$`)
  const suche = new RegExp(`^${host}/(s|search|suche)(/|$)`)
  return nurHost.test(kern) || land.test(kern) || suche.test(kern)
}

/** Die Seite einer Netflix-Meldung ohne Staffelmarke (`…/title/1#s2`, `…/title/1#0`); andere Anbieter bleiben, wie sie sind (Prime `#N` gilt der Teilseite). */
export function ohneStaffelMarke(u: string): string {
  return /^https?:\/\/(?:www\.)?netflix\.com\/title\//.test(u) ? u.replace(/#s?\d+$/, '') : u
}

/**
 * Die Seite hinter einer Adresse: `adressKern` (Bau und Panel vergleichen Adressen gleich — Amazon-Kennung, gti, YouTube-Video)
 * ohne das Sprachsegment vor dem Pfad. Crunchyroll führt `/de/series/X` und `/series/X`, Disney+ `/de-de/browse/…` auf dieselbe Seite.
 * Das Segment fällt nur weg, wenn es eine Sprache ist und ein bekannter Pfadanfang folgt.
 */
export function seitenKern(url: string): string {
  return adressKern(url).replace(/^([^/]+)\/(?:de|en|fr|es|it|pt|ru|ar|pl|tr|ja|ko|hi|nl)(?:-[a-z0-9]{2,3})?(?=\/(?:series|watch|browse|title|video|movies?)\/)/, '$1')
}

/** Netflix führt `/title/<Nr>` auch unter `/de-en/title/<Nr>` (so nennt es JustWatch): dieselbe Seite. PAW Patrol fand deshalb 78 Meldungen nicht (01.01.2027). Erwartet den Kern ohne Protokoll und `www.`. */
export function ohneNetflixSprache(kern: string): string {
  return kern.replace(/^netflix\.com\/[a-z]{2}(?:-[a-z]{2})?\/title\//, 'netflix.com/title/')
}
