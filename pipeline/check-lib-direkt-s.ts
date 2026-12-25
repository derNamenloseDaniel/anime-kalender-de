/**
 * Direkte Tests für Einzelfunktionen aus `pipeline/lib/` (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib, Teil S: Netflix, News, offizielle Seiten):
 * `ungewertetZeile` (netflix-404-gate), `netflixKennungAusAdresse` (netflix-doppelte-kennung), `ankuendigungJahre` (news-neu-zeile),
 * `kategorienText` (news-offiziell-freigabe), `fensterBeginn` (news-offiziell), `cacheDatei` und `leseHost` (offiziell-abruf),
 * `hostSchluessel` (offiziell-seiten), `vorschlagId` (offiziell-vorschlaege) und `quellenAusYaml` (neue-quellen).
 * Alle Soll-Werte stehen als Literale da (von Hand aus dem Code hergeleitet, nie aus dem Prüfling); je Rolle mindestens zwei Glieder, Grenzen von beiden Seiten.
 * Kein Netz, keine Dateien: der Abruf in `leseHost` ist eine eingespeiste Attrappe, die Wartezeit eine Attrappe, die nur mitschreibt.
 */
import type { StreamLink } from '../shared/types.ts'
import type { Seite } from './lib/offiziell-seiten.ts'
import type { Antwort, Holer } from './lib/offiziell-abruf.ts'
import type { HostStand } from './lib/offiziell-stand.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
/** Schlüsselreihenfolge zählt nicht: Objekte werden mit sortierten Schlüsseln verglichen. */
const sortiert = (_: string, w: unknown): unknown => (w && typeof w === 'object' && !Array.isArray(w) ? Object.fromEntries(Object.entries(w).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) : w)
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist, sortiert) === JSON.stringify(soll, sortiert), { ist, soll })

const { ungewertetZeile } = await import('./lib/netflix-404-gate.ts')
const { netflixKennungAusAdresse } = await import('./lib/netflix-doppelte-kennung.ts')
const { ankuendigungJahre } = await import('./lib/news-neu-zeile.ts')
const { kategorienText } = await import('./lib/news-offiziell-freigabe.ts')
const { fensterBeginn } = await import('./lib/news-offiziell.ts')
const { cacheDatei, leseHost } = await import('./lib/offiziell-abruf.ts')
const { hostSchluessel } = await import('./lib/offiziell-seiten.ts')
const { vorschlagId } = await import('./lib/offiziell-vorschlaege.ts')
const { quellenAusYaml } = await import('./lib/neue-quellen.ts')

// ---------- netflix-404-gate: ungewertetZeile ----------
function pruefeUngewertetZeile(): void {
  gleich('ungewertetZeile: nichts zurückgehalten → leere Zeile', ungewertetZeile([]), '')
  gleich(
    'ungewertetZeile: eine Adresse nur vom Massen-404-Lauf',
    ungewertetZeile([
      {
        url: 'https://www.netflix.com/title/1',
        lauf: true,
        jw: false,
      },
    ]),
    '1 Netflix-404 nicht als Abgang gewertet (Massen-404-Lauf: 1, JustWatch führt die Adresse: 0)',
  )
  gleich(
    'ungewertetZeile: eine Adresse nur von JustWatch',
    ungewertetZeile([
      {
        url: 'https://www.netflix.com/title/2',
        lauf: false,
        jw: true,
      },
    ]),
    '1 Netflix-404 nicht als Abgang gewertet (Massen-404-Lauf: 0, JustWatch führt die Adresse: 1)',
  )
  gleich(
    'ungewertetZeile: Gesamtzahl, Lauf und JustWatch werden getrennt gezählt (zwei Lauf, eine JW, eine beides)',
    ungewertetZeile([
      {
        url: 'https://www.netflix.com/title/1',
        lauf: true,
        jw: false,
      },
      {
        url: 'https://www.netflix.com/title/2',
        lauf: true,
        jw: false,
      },
      {
        url: 'https://www.netflix.com/title/3',
        lauf: false,
        jw: true,
      },
      {
        url: 'https://www.netflix.com/title/4',
        lauf: true,
        jw: true,
      },
    ]),
    '4 Netflix-404 nicht als Abgang gewertet (Massen-404-Lauf: 3, JustWatch führt die Adresse: 2)',
  )
}

// ---------- netflix-doppelte-kennung: netflixKennungAusAdresse ----------
function pruefeNetflixKennung(): void {
  gleich('netflixKennungAusAdresse: Adresse ohne Sprachteil', netflixKennungAusAdresse('https://www.netflix.com/title/81234567'), '81234567')
  gleich('netflixKennungAusAdresse: Adresse mit Landesteil', netflixKennungAusAdresse('https://www.netflix.com/de/title/81234567'), '81234567')
  gleich('netflixKennungAusAdresse: Sprachteil mit Bindestrich', netflixKennungAusAdresse('https://www.netflix.com/de-en/title/12'), '12')
  gleich('netflixKennungAusAdresse: Großschreibung zählt nicht', netflixKennungAusAdresse('HTTPS://WWW.NETFLIX.COM/TITLE/55'), '55')
  gleich('netflixKennungAusAdresse: Anhang hinter der Kennung fällt weg', netflixKennungAusAdresse('https://www.netflix.com/title/81234567?s=i&trkid=1'), '81234567')
  gleich('netflixKennungAusAdresse: ohne Adresse keine Kennung', netflixKennungAusAdresse(undefined), undefined)
  gleich('netflixKennungAusAdresse: leere Adresse', netflixKennungAusAdresse(''), undefined)
  gleich('netflixKennungAusAdresse: Suchlink ohne /title/', netflixKennungAusAdresse('https://www.netflix.com/browse?jbv=123'), undefined)
  gleich('netflixKennungAusAdresse: Abspiel-Adresse ist keine Titel-Adresse', netflixKennungAusAdresse('https://www.netflix.com/watch/123'), undefined)
  gleich('netflixKennungAusAdresse: fremder Host mit /title/', netflixKennungAusAdresse('https://example.com/title/123'), undefined)
  gleich('netflixKennungAusAdresse: Kennung ohne Ziffern', netflixKennungAusAdresse('https://www.netflix.com/title/abc'), undefined)
  gleich('netflixKennungAusAdresse: zwei Zwischenteile sind keine Titel-Adresse', netflixKennungAusAdresse('https://www.netflix.com/de/extra/title/77'), undefined)
}

// ---------- news-neu-zeile: ankuendigungJahre ----------
const KAUFWEG: StreamLink = {
  platform: 'primevideo',
  url: 'https://www.amazon.de/dp/B000000001',
  zugang: 'kauf',
  dub: true,
}
const KANAL_START = {
  platform: 'primevideo',
  kanal: 'Aniverse',
  releaseType: 'weekly',
} as const
function pruefeAnkuendigungJahre(): void {
  const tag = '2026-11-05'
  const alt = { id: 1, jpYear: 2010 }
  gleich('ankuendigungJahre: Kanalstart bei Kaufweg → nur schonKaufbar, keine Jahre', ankuendigungJahre({ streams: [KAUFWEG], ...alt }, KANAL_START, tag), { schonKaufbar: true })
  gleich('ankuendigungJahre: Kaufweg ohne Kanal-Start im Release → Jahre', ankuendigungJahre({ streams: [KAUFWEG], ...alt }, { ...KANAL_START, kanal: undefined }, tag), { jahre: 16 })
  gleich('ankuendigungJahre: keine Wege → Jahre', ankuendigungJahre({ streams: [], ...alt }, KANAL_START, tag), { jahre: 16 })
  gleich('ankuendigungJahre: Kaufweg nur als Vermerk (entferntAm) → Jahre', ankuendigungJahre({ streams: [{ ...KAUFWEG, entferntAm: '2026-10-01' }], ...alt }, KANAL_START, tag), { jahre: 16 })
  gleich('ankuendigungJahre: Kaufweg ohne belegtes Deutsch → Jahre', ankuendigungJahre({ streams: [{ ...KAUFWEG, dub: undefined }], ...alt }, KANAL_START, tag), { jahre: 16 })
  gleich('ankuendigungJahre: Weg einer anderen Plattform → Jahre', ankuendigungJahre({ streams: [{ ...KAUFWEG, platform: 'netflix' }], ...alt }, KANAL_START, tag), { jahre: 16 })
  gleich('ankuendigungJahre: Abo-Weg statt Kauf → Jahre', ankuendigungJahre({ streams: [{ ...KAUFWEG, zugang: 'abo' }], ...alt }, KANAL_START, tag), { jahre: 16 })
  gleich('ankuendigungJahre: Disc-Release ist nie ein Kanalstart', ankuendigungJahre({ streams: [KAUFWEG], ...alt }, { ...KANAL_START, releaseType: 'disc' }, tag), { jahre: 16 })
  gleich('ankuendigungJahre: OmU-Release ist nie ein Kanalstart', ankuendigungJahre({ streams: [KAUFWEG], ...alt }, { ...KANAL_START, sprache: 'omu' }, tag), { jahre: 16 })
  gleich('ankuendigungJahre: unter fünf Jahren (4) → leer', ankuendigungJahre({ streams: [], id: 1, jpYear: 2022 }, KANAL_START, tag), {})
  gleich('ankuendigungJahre: genau fünf Jahre → Jahre', ankuendigungJahre({ streams: [], id: 1, jpYear: 2021 }, KANAL_START, tag), { jahre: 5 })
  gleich('ankuendigungJahre: Disc-Erstausgabe 89 Tage vorher → nur Jahre', ankuendigungJahre({ streams: [], ...alt, deErstausgabe: { von: '2026-08-08', synchro: true } }, KANAL_START, tag), { jahre: 16 })
  gleich('ankuendigungJahre: Disc-Erstausgabe 90 Tage vorher → 3 Monaten', ankuendigungJahre({ streams: [], ...alt, deErstausgabe: { von: '2026-08-07', synchro: true } }, KANAL_START, tag), { jahre: 16, discSeitText: '3 Monaten' })
  gleich('ankuendigungJahre: Erstausgabe ohne Synchro zählt nicht', ankuendigungJahre({ streams: [], ...alt, deErstausgabe: { von: '2026-01-01', synchro: false } }, KANAL_START, tag), { jahre: 16 })
  gleich('ankuendigungJahre: 714 Tage → noch Monate (23)', ankuendigungJahre({ streams: [], ...alt, deErstausgabe: { von: '2024-11-21', synchro: true } }, KANAL_START, tag), { jahre: 16, discSeitText: '23 Monaten' })
  gleich('ankuendigungJahre: 715 Tage → 24 Monate sind 2 Jahren', ankuendigungJahre({ streams: [], ...alt, deErstausgabe: { von: '2024-11-20', synchro: true } }, KANAL_START, tag), { jahre: 16, discSeitText: '2 Jahren' })
  gleich('ankuendigungJahre: 14 Jahre Abstand → 14 Jahren', ankuendigungJahre({ streams: [], ...alt, deErstausgabe: { von: '2012-01-01', synchro: true } }, KANAL_START, tag), { jahre: 16, discSeitText: '14 Jahren' })
  gleich('ankuendigungJahre: eigener Titel (Das letzte Einhorn) → kein „endlich auf Deutsch“', ankuendigungJahre({ streams: [], ...alt, id: 5_000_004 }, KANAL_START, tag), {})
  gleich('ankuendigungJahre: eigener Titel mit Erstausgabe → auch keine Disc-Dauer', ankuendigungJahre({ streams: [], ...alt, id: 5_000_004, deErstausgabe: { von: '1983-10-21', synchro: true } }, KANAL_START, tag), {})
}

// ---------- news-offiziell-freigabe: kategorienText ----------
function pruefeKategorienText(): void {
  gleich('kategorienText: die vier Kategorien in Reihenfolge, mit senkrechtem Strich getrennt', kategorienText(), 'staffel | film | synchro | termin')
}

// ---------- news-offiziell: fensterBeginn ----------
function pruefeFensterBeginn(): void {
  gleich('fensterBeginn: offiziell reicht 365 Tage zurück, der Standard zählt nicht', fensterBeginn('offiziell', '2026-12-08', '2026-11-01'), '2025-12-08')
  gleich('fensterBeginn: offiziell über den Schalttag 2028', fensterBeginn('offiziell', '2028-03-01', '2028-02-01'), '2027-03-02')
  gleich('fensterBeginn: neu nimmt den Standard', fensterBeginn('neu', '2026-12-08', '2026-11-01'), '2026-11-01')
  gleich('fensterBeginn: angekündigt nimmt den Standard', fensterBeginn('angekuendigt', '2026-12-08', '2026-10-15'), '2026-10-15')
  gleich('fensterBeginn: disc nimmt den Standard', fensterBeginn('disc', '2026-12-08', '2026-09-30'), '2026-09-30')
}

// ---------- offiziell-abruf: cacheDatei ----------
function pruefeCacheDatei(): void {
  const wurzel = ['data', 'cache', 'offizielle-news'].join('/')
  gleich('cacheDatei: Ordner je Host, Name aus dem SHA-1 der ganzen Adresse (10 Zeichen)', cacheDatei('https://www.example.com/news?seite=1'), `${wurzel}/www.example.com/ef715e2a10.txt`)
  gleich('cacheDatei: andere Adresse, anderer Name, gleicher Host-Ordner', cacheDatei('https://www.example.com/news?seite=2'), `${wurzel}/www.example.com/feddf204c4.txt`)
  gleich('cacheDatei: Host mit Anschluss bleibt im Ordnernamen', cacheDatei('https://anime.example.org:8080/a'), `${wurzel}/anime.example.org:8080/1762ca22fc.txt`)
  let geworfen = false
  try {
    cacheDatei('keine adresse')
  } catch {
    geworfen = true
  }
  pruefe('cacheDatei: eine Zeichenkette ohne Adresse wirft', geworfen)
}

// ---------- offiziell-seiten: hostSchluessel ----------
function pruefeHostSchluessel(): void {
  gleich('hostSchluessel: www. fällt weg', hostSchluessel('www.example.com'), 'example.com')
  gleich('hostSchluessel: Großschreibung wird klein, www. auch dann', hostSchluessel('WWW.Example.COM'), 'example.com')
  gleich('hostSchluessel: ohne www. unverändert', hostSchluessel('example.com'), 'example.com')
  gleich('hostSchluessel: nur das führende www. (zweimal → einmal)', hostSchluessel('www.www.example.com'), 'www.example.com')
  gleich('hostSchluessel: www mitten im Namen bleibt', hostSchluessel('sub.www.example.com'), 'sub.www.example.com')
  gleich('hostSchluessel: wwwx ist kein www.', hostSchluessel('wwwx.example.com'), 'wwwx.example.com')
  gleich('hostSchluessel: leer bleibt leer', hostSchluessel(''), '')
}

// ---------- offiziell-vorschlaege: vorschlagId ----------
function pruefeVorschlagId(): void {
  gleich('vorschlagId: zwölf Zeichen SHA-1 über host|datum|titel', vorschlagId('example.com', '2026-12-01', 'Neue Staffel'), 'c37108d7c790')
  gleich('vorschlagId: anderer Host (www.) → andere Kennung', vorschlagId('www.example.com', '2026-12-01', 'Neue Staffel'), '4d305cef1e5f')
  gleich('vorschlagId: anderes Datum → andere Kennung', vorschlagId('example.com', '2026-12-02', 'Neue Staffel'), 'f03496c8d558')
  gleich('vorschlagId: anderer Titel → andere Kennung', vorschlagId('example.com', '2026-12-01', 'Neue Staffel2'), '9f54a21b50e1')
  gleich('vorschlagId: gleiche Eingabe, gleiche Kennung', vorschlagId('example.com', '2026-12-01', 'Neue Staffel'), vorschlagId('example.com', '2026-12-01', 'Neue Staffel'))
}

// ---------- neue-quellen: quellenAusYaml ----------
function pruefeQuellenAusYaml(): void {
  gleich('quellenAusYaml: ohne Text (Datei neu) leere Menge', [...quellenAusYaml(null)], [])
  gleich('quellenAusYaml: leerer Text leere Menge', [...quellenAusYaml('')], [])
  gleich('quellenAusYaml: Zahl als Dokument leere Menge', [...quellenAusYaml('42')], [])
  const text = [
    '- slug: alpha',
    '  sources:',
    '    - https://a.example/1',
    "    - ' https://a.example/2 '",
    '    - ftp://x.example/3',
    '    - 42',
    '  url: https://a.example/ohne-schluessel',
    '  nested:',
    '    quelle: https://a.example/4',
    '- slug: beta',
    '  source: https://a.example/1',
    '  quelle: http://b.example/5',
    '  streams:',
    '    - source: https://b.example/6',
    '- gamma:',
    '    sources: https://c.example/7',
  ].join('\n')
  gleich(
    'quellenAusYaml: Adresse → Schlüssel der ersten Fundstelle, Reihenfolge des Textes',
    [...quellenAusYaml(text)],
    [
      ['https://a.example/1', 'alpha.sources'],
      ['https://a.example/2', 'alpha.sources'],
      ['https://a.example/4', 'alpha.nested.quelle'],
      ['http://b.example/5', 'beta.quelle'],
      ['https://b.example/6', 'beta.streams[0].source'],
      ['https://c.example/7', '[2].gamma.sources'],
    ],
  )
}

// ---------- offiziell-abruf: leseHost ----------
const JETZT = new Date('2026-12-08T10:00:00Z')
const SEITE: Seite = {
  host: 'example.com',
  url: 'https://example.com/news.xml',
  muster: 'feed',
  sprache: 'ja',
}
const ROBOTS_URL = 'https://example.com/robots.txt'
const FEED = [
  '<rss><channel>',
  '<item><title>Neue Staffel</title><link>https://example.com/a</link><pubDate>2026-12-05</pubDate></item>',
  '<item><title>Synchro startet</title><link>https://example.com/b</link><pubDate>2026-12-07</pubDate></item>',
  '</channel></rss>',
].join('\n')
type Skript = Record<string, Antwort>
function attrappe(skript: Skript): { holer: Holer; abgerufen: string[]; gewartet: number[]; schlafen: (ms: number) => Promise<void> } {
  const abgerufen: string[] = []
  const gewartet: number[] = []
  return {
    holer: async (url) => {
      abgerufen.push(url)
      return skript[url] ?? { status: 404, text: '' }
    },
    abgerufen,
    gewartet,
    schlafen: async (ms) => void gewartet.push(ms),
  }
}
const lies = (skript: Skript, alt?: HostStand, seite: Seite = SEITE) => {
  const a = attrappe(skript)
  return leseHost(seite, alt, JETZT, a.holer, a.schlafen).then((lesung) => ({ lesung, abgerufen: a.abgerufen, gewartet: a.gewartet }))
}

async function pruefeLeseHostErfolg(): Promise<void> {
  const ok = await lies({ [ROBOTS_URL]: { status: 200, text: 'User-agent: *\nDisallow: /privat' }, [SEITE.url]: { status: 200, text: FEED } })
  gleich(
    'leseHost: Erfolg → Meldungen neueste zuerst',
    ok.lesung.eintraege,
    [
      { titel: 'Synchro startet', datum: '2026-12-07', url: 'https://example.com/b' },
      { titel: 'Neue Staffel', datum: '2026-12-05', url: 'https://example.com/a' },
    ],
  )
  gleich(
    'leseHost: Erfolg → Stand mit robots, robotsAm, zuletztAm, ausgang ok, fehler 0',
    ok.lesung.stand,
    { ausgang: 'ok', robots: 'User-agent: *\nDisallow: /privat', robotsAm: '2026-12-08', fehler: 0, zuletztAm: '2026-12-08' },
  )
  gleich('leseHost: Erfolg → erst robots.txt, dann die Liste, ohne Wartezeit', [ok.abgerufen, ok.gewartet], [[ROBOTS_URL, SEITE.url], []])
  const leer = await lies({ [ROBOTS_URL]: { status: 200, text: '' }, [SEITE.url]: { status: 200, text: '<rss></rss>' } })
  gleich('leseHost: 200 ohne lesbare Meldung → leer', [leer.lesung.eintraege, leer.lesung.stand.ausgang, leer.lesung.stand.fehler], [[], 'leer', 0])
  const ohneRobots = await lies({ [ROBOTS_URL]: { status: 404, text: '' }, [SEITE.url]: { status: 200, text: FEED } })
  gleich('leseHost: robots.txt 404 → keine Regeln, Liste wird gelesen', [ohneRobots.lesung.eintraege.length, ohneRobots.lesung.stand.robots, ohneRobots.lesung.stand.ausgang], [2, '', 'ok'])
  const weg = await lies({ [ROBOTS_URL]: { status: 410, text: '' }, [SEITE.url]: { status: 200, text: FEED } })
  gleich('leseHost: robots.txt 410 wie 404', [weg.lesung.eintraege.length, weg.lesung.stand.robots], [2, ''])
  const gesund = await lies({ [ROBOTS_URL]: { status: 200, text: '' }, [SEITE.url]: { status: 200, text: FEED } }, { fehler: 2, pauseBis: '2026-12-08T09:00:00Z', ausgang: 'fehler' })
  gleich('leseHost: Erfolg setzt Fehler und Pause zurück', [gesund.lesung.stand.fehler, gesund.lesung.stand.pauseBis, gesund.lesung.stand.ausgang], [0, undefined, 'ok'])
}

async function pruefeLeseHostRobotsAntwort(): Promise<void> {
  const gesperrt = await lies({ [ROBOTS_URL]: { status: 403, text: '' }, [SEITE.url]: { status: 200, text: FEED } })
  gleich('leseHost: robots.txt 403 → nichts gelesen, Liste nicht angefasst', [gesperrt.lesung.eintraege, gesperrt.abgerufen], [[], [ROBOTS_URL]])
  gleich('leseHost: robots.txt 403 → gesperrt, Status 403, Pause eine Stunde', gesperrt.lesung.stand, { ausgang: 'gesperrt', fehler: 1, zuletztAm: '2026-12-08', pauseBis: '2026-12-08T11:00:00Z', status: 403 })
  const retry = await lies({ [ROBOTS_URL]: { status: 429, text: '', retryAfter: 7200 } })
  gleich('leseHost: robots.txt 429 mit Retry-After 7200 → Pause zwei Stunden', [retry.lesung.stand.ausgang, retry.lesung.stand.pauseBis, retry.lesung.stand.status], ['gesperrt', '2026-12-08T12:00:00Z', 429])
  const unauth = await lies({ [ROBOTS_URL]: { status: 401, text: '' } })
  gleich('leseHost: robots.txt 401 → gesperrt', unauth.lesung.stand.ausgang, 'gesperrt')
  const kaputt = await lies({ [ROBOTS_URL]: { status: 500, text: '' } })
  gleich('leseHost: robots.txt 500 → Fehler, noch keine Pause', [kaputt.lesung.eintraege, kaputt.lesung.stand.ausgang, kaputt.lesung.stand.fehler, kaputt.lesung.stand.pauseBis, kaputt.lesung.stand.status], [[], 'fehler', 1, undefined, 500])
  const dritter = await lies({ [ROBOTS_URL]: { status: 0, text: '' } }, { fehler: 2 })
  gleich('leseHost: dritter Fehlschlag in Folge → Pause einen Tag', [dritter.lesung.stand.fehler, dritter.lesung.stand.pauseBis, dritter.lesung.stand.status], [3, '2026-12-09T10:00:00Z', 0])
}

async function pruefeLeseHostRegeln(): Promise<void> {
  const verboten = await lies({ [ROBOTS_URL]: { status: 200, text: 'User-agent: *\nDisallow: /news' }, [SEITE.url]: { status: 200, text: FEED } })
  gleich('leseHost: robots verbietet den Pfad → leer, Liste nicht abgerufen, Stand robots mit Pause einen Tag', [verboten.lesung.eintraege, verboten.abgerufen, verboten.lesung.stand.ausgang, verboten.lesung.stand.pauseBis], [[], [ROBOTS_URL], 'robots', '2026-12-09T10:00:00Z'])
  const fremderPfad = await lies({ [ROBOTS_URL]: { status: 200, text: 'User-agent: *\nDisallow: /privat' }, [SEITE.url]: { status: 200, text: FEED } })
  gleich('leseHost: robots verbietet einen anderen Pfad → gelesen', fremderPfad.lesung.stand.ausgang, 'ok')
  const verzoegert = await lies({ [ROBOTS_URL]: { status: 200, text: 'User-agent: *\nCrawl-delay: 5' }, [SEITE.url]: { status: 200, text: FEED } })
  gleich('leseHost: Crawl-delay 5 bei frisch geholter robots.txt → 5000 ms warten, dann lesen', [verzoegert.gewartet, verzoegert.lesung.stand.ausgang], [[5000], 'ok'])
  const seitenPause = await lies({ [ROBOTS_URL]: { status: 200, text: 'User-agent: *\nCrawl-delay: 3' }, [SEITE.url]: { status: 200, text: FEED } }, undefined, { ...SEITE, pause: 7 })
  gleich('leseHost: die längere von Crawl-delay (3) und Seitenpause (7) gilt', seitenPause.gewartet, [7000])
  const grenze = await lies({ [ROBOTS_URL]: { status: 200, text: 'User-agent: *\nCrawl-delay: 60' }, [SEITE.url]: { status: 200, text: FEED } })
  gleich('leseHost: Crawl-delay genau 60 wird noch abgewartet', [grenze.gewartet, grenze.lesung.stand.ausgang], [[60000], 'ok'])
  const zuLang = await lies({ [ROBOTS_URL]: { status: 200, text: 'User-agent: *\nCrawl-delay: 61' }, [SEITE.url]: { status: 200, text: FEED } })
  gleich('leseHost: Crawl-delay 61 → Host in diesem Lauf übersprungen (robots), nicht gewartet, nicht gelesen', [zuLang.gewartet, zuLang.abgerufen, zuLang.lesung.stand.ausgang], [[], [ROBOTS_URL], 'robots'])
  const pauseZuLang = await lies({ [ROBOTS_URL]: { status: 404, text: '' }, [SEITE.url]: { status: 200, text: FEED } }, undefined, { ...SEITE, pause: 61 })
  gleich('leseHost: Seitenpause 61 → übersprungen', [pauseZuLang.abgerufen, pauseZuLang.lesung.stand.ausgang], [[ROBOTS_URL], 'robots'])
}

async function pruefeLeseHostStand(): Promise<void> {
  const frisch: HostStand = { robots: 'User-agent: *\nCrawl-delay: 5', robotsAm: '2026-12-02' }
  const ausStand = await lies({ [SEITE.url]: { status: 200, text: FEED } }, frisch)
  gleich('leseHost: robots.txt 6 Tage alt → aus dem Stand, nicht neu geholt, keine Wartezeit', [ausStand.abgerufen, ausStand.gewartet, ausStand.lesung.stand.robotsAm], [[SEITE.url], [], '2026-12-02'])
  const veraltet: HostStand = { robots: 'User-agent: *\nCrawl-delay: 5', robotsAm: '2026-12-01' }
  const neuGeholt = await lies({ [ROBOTS_URL]: { status: 200, text: '' }, [SEITE.url]: { status: 200, text: FEED } }, veraltet)
  gleich('leseHost: robots.txt 7 Tage alt → neu geholt (neuer Inhalt, neuer Tag)', [neuGeholt.abgerufen, neuGeholt.lesung.stand.robots, neuGeholt.lesung.stand.robotsAm], [[ROBOTS_URL, SEITE.url], '', '2026-12-08'])
  const erlaubtAusStand = await lies({ [SEITE.url]: { status: 200, text: FEED } }, { robots: 'User-agent: *\nDisallow: /news', robotsAm: '2026-12-07' })
  gleich('leseHost: Verbot aus dem Stand gilt auch ohne neuen Abruf', [erlaubtAusStand.abgerufen, erlaubtAusStand.lesung.stand.ausgang], [[], 'robots'])
}

async function pruefeLeseHostListeAntwort(): Promise<void> {
  const robots = { [ROBOTS_URL]: { status: 200, text: '' } }
  const f503 = await lies({ ...robots, [SEITE.url]: { status: 503, text: '' } })
  gleich('leseHost: Liste 503 → gesperrt, Pause eine Stunde', [f503.lesung.eintraege, f503.lesung.stand.ausgang, f503.lesung.stand.status, f503.lesung.stand.pauseBis], [[], 'gesperrt', 503, '2026-12-08T11:00:00Z'])
  const f429 = await lies({ ...robots, [SEITE.url]: { status: 429, text: '', retryAfter: 90000 } })
  gleich('leseHost: Liste 429 mit Retry-After über einem Tag → Pause höchstens ein Tag', [f429.lesung.stand.ausgang, f429.lesung.stand.pauseBis], ['gesperrt', '2026-12-09T10:00:00Z'])
  const f403 = await lies({ ...robots, [SEITE.url]: { status: 403, text: '' } })
  gleich('leseHost: Liste 403 → gesperrt', [f403.lesung.stand.ausgang, f403.lesung.stand.status], ['gesperrt', 403])
  const f500 = await lies({ ...robots, [SEITE.url]: { status: 500, text: '' } })
  gleich('leseHost: Liste 500 → Fehler ohne Pause', [f500.lesung.stand.ausgang, f500.lesung.stand.fehler, f500.lesung.stand.pauseBis, f500.lesung.stand.status], ['fehler', 1, undefined, 500])
  const f404 = await lies({ ...robots, [SEITE.url]: { status: 404, text: '' } })
  gleich('leseHost: Liste 404 → Fehler (kein Urteil über die Seite)', [f404.lesung.stand.ausgang, f404.lesung.stand.status], ['fehler', 404])
}

try {
  pruefeUngewertetZeile()
  pruefeNetflixKennung()
  pruefeAnkuendigungJahre()
  pruefeKategorienText()
  pruefeFensterBeginn()
  pruefeCacheDatei()
  pruefeHostSchluessel()
  pruefeVorschlagId()
  pruefeQuellenAusYaml()
  await pruefeLeseHostErfolg()
  await pruefeLeseHostRobotsAntwort()
  await pruefeLeseHostRegeln()
  await pruefeLeseHostStand()
  await pruefeLeseHostListeAntwort()
} catch (e) {
  fehler.push(`Ausnahme: ${(e as Error).stack ?? String(e)}`)
}

if (fehler.length) {
  console.error(`check-lib-direkt-s: ${fehler.length} Verstöße`)
  for (const f of fehler) console.error(`✗ ${f}`)
  process.exit(1)
}
console.log('check-lib-direkt-s: alle Prüfungen bestanden')
