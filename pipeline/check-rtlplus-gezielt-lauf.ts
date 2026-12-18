/**
 * Zusicherungen zur Aufrufseite `fetch-rtlplus-gezielt.ts` (17.12.2026, Prüfer-Auflage an #7134): welche Dateien der Lauf liest, welche
 * Titel er für offen hält, was er in `data/rtlplus-katalog.json` schreibt und welchen Exit-Code er gibt. Eine Kulisse im Temp-Ordner
 * liefert die Dateien, eine Attrappe die Sitemap (ohne Netz). Die Seitenprüfung selbst prüft `check-rtlplus-gezielt.ts`. Läuft in `check:logic`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { rtlplusGezieltLauf } from './fetch-rtlplus-gezielt.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const R = 'https://plus.rtl.de/'
const HEIDI_FOLGEN = ['Der geheimnisvolle Großvater', 'Großvaters Hütte', 'Auf der Weide', 'Der Besuch']
const WICKIE_FOLGEN = ['Wickie und die Wölfe', 'Der Schatz', 'Die Falle', 'Halvar wird König']
const seite = (kopf: string, folgen: string[]) =>
  `<meta name="description" content="Streame online"><p>${kopf}</p><script>self.__next_f.push("${folgen.map((f) => `\\"clip_title\\":\\"${f}\\"`).join(',')}")</script>`
const karte = (...pfade: string[]) => `<urlset>${pfade.map((p) => `<url><loc>${R}${p}</loc></url>`).join('')}</urlset>`

/* Jeder Titel trifft in der Sitemap eine bestehende Seite: ob er gesucht wird, entscheidet allein, ob er offen ist. */
const NETZ: Record<string, string> = {
  [`${R}programs.sitemap.xml`]: `<sitemapindex><sitemap><loc>${R}programs.0.sitemap.xml</loc></sitemap></sitemapindex>`,
  [`${R}programs.0.sitemap.xml`]: karte(
    'heidi-classics-p_269133',
    'wickie-und-die-starken-manner-classics-p_77',
    'demon-slayer-the-movie-mugen-train-p_1',
    'hatseite-serie-p_2',
    'handverweis-serie-p_3',
    'geprueft-serie-p_4',
    'direktbeleg-serie-p_5',
    'synchronein-serie-p_6',
  ),
  [`${R}heidi-classics-p_269133`]: seite('Serie • Kinder • 1975 • 23 Min.', HEIDI_FOLGEN),
  /* Ohne Kopfzeile: Wickie besteht nur über die Folgentitel aus `wikipedia-folgen.json`. */
  [`${R}wickie-und-die-starken-manner-classics-p_77`]: seite('', WICKIE_FOLGEN),
}
const PASSEND = seite('Film • Anime • 2020 • 117 Min.', [])
for (const slug of ['demon-slayer-the-movie-mugen-train-p_1', 'hatseite-serie-p_2', 'handverweis-serie-p_3', 'geprueft-serie-p_4', 'direktbeleg-serie-p_5', 'synchronein-serie-p_6'])
  NETZ[`${R}${slug}`] = PASSEND

const titel = (id: number, titleDe: string, streams: { platform: string; url: string }[] = []) => ({ id, titleDe, jpYear: 2020, runtimeMin: 117, streams })
const KULISSE = {
  'public/data/titles.json': JSON.stringify([
    titel(2225, 'Heidi'),
    { ...titel(2836, 'Wickie und die starken Männer', [{ platform: 'rtlplus', url: '' }]), jpYear: 1974, runtimeMin: 23 },
    titel(112151, 'Demon Slayer The Movie Mugen Train'),
    titel(10, 'Hatseite Serie', [{ platform: 'rtlplus', url: `${R}hatseite-serie-p_2` }]),
    titel(11, 'Handverweis Serie', [{ platform: 'rtlplus', url: '' }]),
    titel(12, 'Geprueft Serie', [{ platform: 'rtlplus', url: '' }]),
    titel(13, 'Direktbeleg Serie'),
    titel(14, 'Synchronein Serie'),
  ]),
  'data/dub-confirmed.yaml': [
    '- { anilistId: 2225, platform: rtlplus, dub: true }',
    '- { anilistId: 112151, platform: rtlplus, available: false, note: "Seite zeigt nicht diesen Titel" }',
    `- { anilistId: 13, platform: rtlplus, url: "${R}direktbeleg-serie-p_5", dub: true }`,
    '- { anilistId: 14, platform: rtlplus, dub: false }',
    '- { anilistId: 2836, platform: joyn, dub: true }',
    '- { anilistId: 2225, platform: netflix, available: false }',
  ].join('\n'),
  'data/verweise-von-hand.yaml': `- { anilistId: 11, platform: rtlplus, url: "${R}handverweis-serie-p_3" }\n- { anilistId: 2225, platform: joyn, url: "https://www.joyn.de/serien/heidi" }`,
  'data/rtlplus-katalog.json': JSON.stringify({
    _stand: { hinweis: 'bleibt' },
    12: { url: `${R}geprueft-serie-p_4`, gattung: 'video', beleg: 'Folgentitel 4 von 4' },
    2836: { url: `${R}wickie-und-die-starken-manner-p_5062`, slug: 'wickie-und-die-starken-manner-p_5062', titel: 'Wickie' },
  }),
  'data/tmdb-folgen.json': JSON.stringify({ 2225: { folgen: HEIDI_FOLGEN.map((t) => ({ titel: t })) } }),
  'data/wikipedia-folgen.json': JSON.stringify({ titel: { 2836: { folgen: WICKIE_FOLGEN.map((dt) => ({ dt })) } } }),
}

async function lauf(dateien: Record<string, string>) {
  const wurzel = mkdtempSync(join(tmpdir(), 'rtl-gezielt-'))
  for (const [pfad, inhalt] of Object.entries(dateien)) {
    mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
    writeFileSync(join(wurzel, pfad), inhalt)
  }
  const geholt: string[] = []
  const meldungen: string[] = []
  const code = await rtlplusGezieltLauf(wurzel, {
    hole: async (url) => {
      geholt.push(url)
      if (!(url in NETZ)) throw new Error(`HTTP 404 für ${url}`)
      return NETZ[url]!
    },
    pause: async () => {},
    melde: (z) => meldungen.push(z),
    heute: '2026-12-17',
    maxKarten: 40,
  })
  const katalogRoh = readFileSync(join(wurzel, 'data/rtlplus-katalog.json'), 'utf8')
  rmSync(wurzel, { recursive: true, force: true })
  return { code, geholt, meldungen, katalogRoh, katalog: JSON.parse(katalogRoh) as Record<string, Record<string, unknown>> }
}

const voll = await lauf(KULISSE)
const offenZeile = voll.meldungen.find((m) => m.includes(' offen: ')) ?? ''
pruefe(
  'Offen sind genau Heidi (Handbeleg ohne Adresse) und Wickie (leerer Weg, Katalogeintrag ohne beleg)',
  offenZeile === '[rtlplus-gezielt] 2 offen: Heidi (2225), Wickie und die starken Männer (2836)',
  voll.meldungen,
)
pruefe(
  'Gelesen werden nur die Seiten der offenen Titel',
  voll.geholt.filter((u) => !u.includes('sitemap')).join() === `${R}heidi-classics-p_269133,${R}wickie-und-die-starken-manner-classics-p_77`,
  voll.geholt,
)
pruefe('Exit-Code 0 nach Fund', voll.code === 0, voll.code)
pruefe('Heidi steht mit Beleg im Katalog', voll.katalog['2225']?.url === `${R}heidi-classics-p_269133` && typeof voll.katalog['2225']?.beleg === 'string', voll.katalog['2225'])
pruefe('Ein Fund ersetzt den ungeprüften Eintrag (Wickie p_5062)', voll.katalog['2836']?.url === `${R}wickie-und-die-starken-manner-classics-p_77`, voll.katalog['2836'])
pruefe('Geprüfter Eintrag und „_“-Schlüssel bleiben', voll.katalog['12']?.beleg === 'Folgentitel 4 von 4' && (voll.katalog._stand as { hinweis?: string })?.hinweis === 'bleibt', voll.katalog)
pruefe('Katalog wird als JSON mit Einrückung und Zeilenende geschrieben', voll.katalogRoh.startsWith('{\n  "') && voll.katalogRoh.endsWith('}\n'))
pruefe('Abschlussmeldung nennt Funde und Pfad', voll.meldungen.at(-1) === '[rtlplus-gezielt] 2 von 2 offenen Titeln zugeordnet → data/rtlplus-katalog.json', voll.meldungen.at(-1))

/* Nichts offen: kein einziger Abruf, Katalog unverändert. */
const nichts = await lauf({ ...KULISSE, 'public/data/titles.json': JSON.stringify([titel(10, 'Hatseite Serie', [{ platform: 'rtlplus', url: `${R}hatseite-serie-p_2` }])]) })
pruefe('Ohne offenen Titel kein Abruf und Exit-Code 0', nichts.geholt.length === 0 && nichts.code === 0, nichts.geholt)
pruefe('Ohne offenen Titel bleibt der Katalog Byte für Byte', nichts.katalogRoh === KULISSE['data/rtlplus-katalog.json'])

/* Offen, aber ohne Fund: gesucht, nichts geschrieben. */
const ohneFund = await lauf({ ...KULISSE, 'public/data/titles.json': JSON.stringify([titel(99, 'Niemand Kennt Mich', [{ platform: 'rtlplus', url: '' }])]) })
pruefe('Ohne Fund: Sitemap gelesen, Katalog unverändert, Exit-Code 0', ohneFund.geholt.length > 0 && ohneFund.katalogRoh === KULISSE['data/rtlplus-katalog.json'] && ohneFund.code === 0, ohneFund)

/* Teilfund: die Abschlussmeldung zählt Funde, nicht offene Titel. */
const teil = await lauf({ ...KULISSE, 'public/data/titles.json': JSON.stringify([titel(2225, 'Heidi'), titel(99, 'Niemand Kennt Mich', [{ platform: 'rtlplus', url: '' }])]) })
pruefe('Teilfund: „1 von 2“', teil.meldungen.at(-1) === '[rtlplus-gezielt] 1 von 2 offenen Titeln zugeordnet → data/rtlplus-katalog.json', teil.meldungen.at(-1))

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-rtlplus-gezielt-lauf: ok')
