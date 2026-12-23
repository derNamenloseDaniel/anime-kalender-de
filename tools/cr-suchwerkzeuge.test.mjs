/**
 * Test der beiden Crunchyroll-Suchwerkzeuge `tools/cr-kennungen-suchen.mjs` und `tools/cr-vorschlaege-pruefen.mjs`.
 * Beide laufen als eigener Prozess in einer Wegwerf-Wurzel (cwd bzw. `AK_ROOT`), `fetch` ersetzt ein Vorlader (`--import`) durch
 * eine Attrappe: kein Netz, feste Uhr (2026-12-01). Geprüft werden Auswahl der offenen Titel, Bewertung der Treffer, Schwelle,
 * Landesprüfung, `--limit`, `--trocken`, `--alle`, Fehlerantwort und die geschriebene Datei.
 * Aufruf: node tools/cr-suchwerkzeuge.test.mjs
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const hier = dirname(fileURLToPath(import.meta.url))
const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'cr-suchwerkzeuge-'))
// Pfad der Vorschlagsliste (Bot-Datei): Kulisse, in tools/pr-nachrechnen-bot-pfade-bekannt.mjs eingetragen.
const ANBIETER = 'data/anbieter-vorschlaege.json'
const UHR = `2026-12-01T10:00:00Z`
const BASIC = Buffer.from('noaihdevm_6iyg0a8l0q:').toString('base64')

const vorlader = join(wurzel, 'fetch-attrappe.mjs')
writeFileSync(
  vorlader,
  `import { appendFileSync } from 'node:fs'
import { festeUhr } from ${JSON.stringify(pathToFileURL(resolve(hier, 'feste-uhr.ts')).href)}
festeUhr(process.env.STUB_UHR)
const konfig = JSON.parse(process.env.STUB_KONFIG)
const log = (zeile) => appendFileSync(process.env.STUB_LOG, zeile + '\\n')
globalThis.fetch = async (url, opt = {}) => {
  const kopf = opt.headers ?? {}
  if (String(url).includes('/auth/v1/token')) {
    log('TOKEN ' + opt.method + ' ' + kopf.Authorization + ' ' + opt.body)
    if (konfig.tokenStatus) return { ok: false, status: konfig.tokenStatus, json: async () => ({}) }
    return { ok: true, status: 200, json: async () => ({ access_token: 'tok', country: konfig.land }) }
  }
  const u = new URL(url)
  const q = u.searchParams.get('q')
  log('SUCHE ' + q + ' n=' + u.searchParams.get('n') + ' ' + u.searchParams.get('type') + ' ' + u.searchParams.get('locale') + ' ' + kopf.Authorization)
  if (konfig.fehler?.[q]) return { ok: false, status: konfig.fehler[q], json: async () => ({ data: [{ type: 'series', items: konfig.treffer?.[q] ?? [] }] }) }
  const items = konfig.treffer?.[q] ?? []
  // gruppen: 'vorn' = Ablenkgruppe vor der Serien-Gruppe, 'andere' = nur eine Gruppe anderer Art (Rückfall auf die erste), 'keine' = ohne data
  const frage = { type: 'top_results', items: [{ id: 'ABLENKUNG', title: 'Ablenkung', series_metadata: {} }] }
  const data = konfig.gruppen === 'vorn' ? [frage, { type: 'series', items }] : konfig.gruppen === 'andere' ? [{ type: 'movie_listing', items }] : konfig.gruppen === 'keine' ? undefined : [{ type: 'series', items }]
  return { ok: true, status: 200, json: async () => ({ data }) }
}
`,
)

/** Eine frische Wurzel mit den Dateien (Pfad → Inhalt als Objekt) und Lauf des Werkzeugs; Rückgabe: Ausgabe, Exit, Suchzeilen, Wurzel. */
let nr = 0
function lauf(skript, dateien, konfig, args = [], umgebung = {}) {
  const ordner = join(wurzel, `fall-${++nr}`)
  for (const [pfad, inhalt] of Object.entries(dateien)) {
    mkdirSync(dirname(join(ordner, pfad)), { recursive: true })
    writeFileSync(join(ordner, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
  }
  mkdirSync(ordner, { recursive: true })
  const logDatei = join(ordner, 'netz.log')
  const r = spawnSync(process.execPath, ['--import', pathToFileURL(vorlader).href, resolve(hier, skript), ...args], {
    cwd: ordner,
    encoding: 'utf8',
    timeout: 60000,
    env: { ...process.env, ...umgebung, AK_ROOT: ordner, STUB_UHR: UHR, STUB_LOG: logDatei, STUB_KONFIG: JSON.stringify(konfig) },
  })
  const netz = existsSync(logDatei) ? readFileSync(logDatei, 'utf8').split('\n').filter(Boolean) : []
  const lies = (p) => (existsSync(join(ordner, p)) ? JSON.parse(readFileSync(join(ordner, p), 'utf8')) : null)
  return { aus: r.stdout, fehlerAus: r.stderr, exit: r.status, netz, lies, roh: (p) => readFileSync(join(ordner, p), 'utf8') }
}

// ── cr-kennungen-suchen.mjs ──────────────────────────────────────────────────────────────────────────────
const cr = (id, extra = {}) => ({ platform: 'crunchyroll', url: `https://www.crunchyroll.com/de/series/X${id}`, ...extra })
const kTitel = [
  { id: 901, titleDe: 'Detektiv Conan', titleEn: 'Case Closed', streams: [cr(901)] },
  { id: 902, titleDe: 'Zzz Unbekannt', streams: [cr(902)] },
  { id: 903, titleDe: 'Schon Belegt', streams: [cr(903, { dub: true })] },
  { id: 904, titleDe: 'Hat Kennung', streams: [cr(904)] },
  { id: 905, titleDe: 'Im Bestand', streams: [cr(905)] },
  { id: 906, titleDe: 'Netflix Titel', streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/1' }] },
]
const kDateien = () => ({
  'public/data/titles.json': kTitel,
  'data/crunchyroll-dub.json': { serien: [{ url: 'https://www.crunchyroll.com/de/series/X904', seriesId: 'S904', staffeln: [{ name: 'Staffel 1' }] }] },
  'data/crunchyroll-de-kennungen.json': { kennungen: { 905: { seriesId: 'ALT905', crTitel: 'Alt' } } },
})
const stern = { id: 'GSTAR', title: 'Star Detective Precure!', series_metadata: { audio_locales: ['ja-JP'] } }
const conan = { id: 'GW4HM7NV3', title: 'Detektiv Conan', series_metadata: { episode_count: 405, season_count: 9, audio_locales: ['ja-JP', 'de-DE'] } }
const specht = { id: 'GWOOD', title: "Woodpecker Detective's Office", series_metadata: { audio_locales: ['ja-JP'] } }
const kKonfig = { land: 'DE', treffer: { 'Detektiv Conan': [stern, conan, specht], 'Zzz Unbekannt': [{ id: 'GX', title: 'Völlig Anders Serie' }] } }

const k = lauf('cr-kennungen-suchen.mjs', kDateien(), kKonfig)
const kd = k.lies('data/crunchyroll-de-kennungen.json')
pruefe('Kennungen: Exit 0', k.exit === 0)
pruefe('Kennungen: nur die zwei offenen Verweise (belegt, mit Kennung, im Bestand, fremder Anbieter entfallen)', k.aus.includes('2 Verweise ohne brauchbare Kennung, 2 in diesem Lauf.'))
pruefe('Kennungen: Land DE steht ohne Warnung', k.aus.includes('Token für DE\n'))
pruefe('Kennungen: Schlusszeilen mit Zählung 1 gefunden, 1 mit de-DE, 1 ohne', k.aus.includes('1 Kennungen gefunden, davon 1 mit de-DE.') && k.aus.includes('1 ohne ausreichend guten Treffer'))
pruefe('Kennungen: der beste Treffer aus der Mitte gewinnt (Punkte 4 = 2 geteilte Wörter doppelt)', kd?.kennungen?.['901']?.seriesId === 'GW4HM7NV3' && kd.kennungen['901'].punkte === 4)
pruefe('Kennungen: Eintrag trägt Sprachen, Folgen, Staffeln, Adresse und Tag', JSON.stringify(kd?.kennungen?.['901']) === JSON.stringify({ seriesId: 'GW4HM7NV3', crTitel: 'Detektiv Conan', sprachen: ['ja-JP', 'de-DE'], folgen: 405, staffeln: 9, punkte: 4, unserTitel: 'Detektiv Conan', url: 'https://www.crunchyroll.com/de/series/X901', gesuchtAm: '2026-12-01' }))
pruefe('Kennungen: schwacher Treffer (−5 Punkte) bindet nichts', kd && !('902' in kd.kennungen))
pruefe('Kennungen: vorhandener Bestandseintrag bleibt unverändert', kd?.kennungen?.['905']?.seriesId === 'ALT905')
pruefe('Kennungen: Datei trägt Zeitstempel der festen Uhr und Hinweistext', kd?.gesuchtAm === '2026-12-01T10:00:00.000Z' && /Serienkennungen aus dem deutschen Crunchyroll-Katalog/.test(kd?.hinweis ?? ''))
pruefe('Kennungen: Token-Aufruf mit Basic-Kennung und grant_type=client_id', k.netz[0] === `TOKEN POST Basic ${BASIC} grant_type=client_id`)
pruefe('Kennungen: Suche mit n=12, type=series, locale=de-DE und Bearer-Token, je Titel einmal', k.netz[1] === 'SUCHE Detektiv Conan n=12 series de-DE Bearer tok' && k.netz[2].startsWith('SUCHE Zzz Unbekannt ') && k.netz.length === 3)

const kTrocken = lauf('cr-kennungen-suchen.mjs', kDateien(), kKonfig, ['--trocken'])
pruefe('Kennungen --trocken: meldet es und schreibt nichts', kTrocken.aus.includes('(trocken — nichts geschrieben)') && kTrocken.lies('data/crunchyroll-de-kennungen.json').kennungen['905'].seriesId === 'ALT905' && !('901' in kTrocken.lies('data/crunchyroll-de-kennungen.json').kennungen))

const kLimit = lauf('cr-kennungen-suchen.mjs', kDateien(), kKonfig, ['--limit', '1'])
pruefe('Kennungen --limit 1: zwei offen, einer im Lauf, nur einmal gesucht', kLimit.aus.includes('2 Verweise ohne brauchbare Kennung, 1 in diesem Lauf.') && kLimit.netz.filter((z) => z.startsWith('SUCHE')).length === 1)

const kAlle = lauf('cr-kennungen-suchen.mjs', kDateien(), kKonfig, ['--alle', '--trocken'])
pruefe('Kennungen --alle: auch belegte, mit Kennung und im Bestand (5 Crunchyroll-Verweise)', kAlle.aus.includes('5 Verweise ohne brauchbare Kennung, 5 in diesem Lauf.'))

const kAus = lauf('cr-kennungen-suchen.mjs', kDateien(), { ...kKonfig, land: 'US' })
pruefe('Kennungen: Land US bricht ab, ohne Suche und ohne Datei-Änderung', kAus.aus.includes('Token für US  ⚠ NICHT Deutschland — Abbruch') && kAus.netz.length === 1 && !('901' in kAus.lies('data/crunchyroll-de-kennungen.json').kennungen))

const kFehler = lauf('cr-kennungen-suchen.mjs', kDateien(), { ...kKonfig, fehler: { 'Detektiv Conan': 503 } })
pruefe('Kennungen: HTTP-Fehler wird je Titel gemeldet und zählt nicht als gefunden', kFehler.aus.includes('✗ HTTP 503 bei „Detektiv Conan"') && kFehler.aus.includes('0 Kennungen gefunden, davon 0 mit de-DE.'))

const kLeer = lauf('cr-kennungen-suchen.mjs', { ...kDateien(), 'public/data/titles.json': [kTitel[3]] }, kKonfig)
pruefe('Kennungen: nichts offen endet vor dem Token-Aufruf', kLeer.aus.includes('0 Verweise ohne brauchbare Kennung, 0 in diesem Lauf.') && kLeer.netz.length === 0 && kLeer.exit === 0)

const kObjekt = lauf('cr-kennungen-suchen.mjs', { ...kDateien(), 'public/data/titles.json': { titles: [kTitel[0]] } }, kKonfig, ['--trocken'])
pruefe('Kennungen: titles.json als Objekt mit titles-Feld wird gelesen', kObjekt.aus.includes('1 Verweise ohne brauchbare Kennung, 1 in diesem Lauf.'))
const kMap = lauf('cr-kennungen-suchen.mjs', { ...kDateien(), 'public/data/titles.json': { a: kTitel[0] } }, kKonfig, ['--trocken'])
pruefe('Kennungen: titles.json als Objekt ohne titles-Feld (Werte) wird gelesen', kMap.aus.includes('1 Verweise ohne brauchbare Kennung, 1 in diesem Lauf.'))
pruefe('Kennungen: Datei mit einem Leerzeichen Einrückung und Zeilenende', k.roh('data/crunchyroll-de-kennungen.json').startsWith('{\n "kennungen": {') && k.roh('data/crunchyroll-de-kennungen.json').endsWith('}\n'))

// Bewertung: je Titel ein Treffer; erwartete Punkte von Hand gerechnet (geteilt × 2 − fremd − fehlend, Füllwörter zählen nicht).
const bewertungsFaelle = [
  [901, 'Alpha Beta', 'Alpha Beta', 4], // 2 geteilt
  [902, 'Gamma Delta', 'Gamma Omega', null], // 2 − 1 − 1 = 0: unter der Schwelle
  [903, 'Eins Zwei Drei', 'Eins Zwei Drei Vier', 5], // 6 − 1 fremd
  [904, 'Fünf Sechs Sieben Acht', 'Fünf Sechs Sieben', 5], // 6 − 1 fehlend
  [905, 'A1 B1 C1', 'A1 B1 X1 Y1', 1], // 4 − 2 − 1 = 1: genau auf der Schwelle, gilt noch
  [906, 'Der Die Das Conan', 'Conan', 2], // Füllwörter fallen weg
  [907, 'Nur Fremde', '', null], // leerer Treffertitel
]
const bTitel = bewertungsFaelle.map(([id, titelText]) => ({ id, titleDe: titelText, streams: [cr(id)] }))
const bTreffer = Object.fromEntries(bewertungsFaelle.map(([, titelText, ihrer]) => [titelText, [{ id: `S-${titelText}`, title: ihrer }]]))
const b = lauf('cr-kennungen-suchen.mjs', { 'public/data/titles.json': bTitel, 'data/crunchyroll-dub.json': { serien: [] } }, { land: 'DE', treffer: bTreffer })
const bd = b.lies('data/crunchyroll-de-kennungen.json')?.kennungen ?? {}
for (const [id, titelText, , punkte] of bewertungsFaelle) {
  pruefe(`Bewertung „${titelText}“: ${punkte === null ? 'kein Eintrag' : `${punkte} Punkte`}`, punkte === null ? !(String(id) in bd) : bd[id]?.punkte === punkte)
}
pruefe('Treffer ohne Metadaten: Folgen und Staffeln null, Sprachen leer, keine de-DE-Zählung', JSON.stringify([bd[901].folgen, bd[901].staffeln, bd[901].sprachen]) === '[null,null,[]]' && b.aus.includes('5 Kennungen gefunden, davon 0 mit de-DE.') && b.aus.includes('2 ohne ausreichend guten Treffer'))

// Serien mit dem Namen eines anderen Titels (23.12.2026: „Steins;Gate“ bekam „Steins;Gate 0“). Der Träger des Namens steht im Bestand oder bei den Titeln ohne Synchro.
const fremdTitel = [
  { id: 960, titleDe: 'Steins;Gate', streams: [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/steinsgate' }] },
  { id: 961, titleDe: 'Steins;Gate 0', streams: [] },
  { id: 962, titleDe: 'Hunter × Hunter', streams: [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/hunter-x-hunter' }] },
  { id: 963, titleDe: 'Higurashi: When They Cry Sotsu', streams: [{ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/higurashi-when-they-cry-gou?von=/start' }] },
  { id: 964, titleDe: 'Higurashi: When They Cry - Gou', streams: [] },
  { id: 965, titleDe: 'Von Hand Berichtigt', streams: [cr(965)] },
  { id: 966, titleDe: 'Alpha Beta', streams: [cr(966)] },
  { id: 967, titleDe: 'Beta Gamma Delta', streams: [] },
]
const fremdDateien = {
  'public/data/titles.json': fremdTitel,
  'public/data/ohne-synchro.json': [{ id: 970, titleEn: 'The Fire Hunter' }],
  'data/crunchyroll-dub.json': { serien: [] },
  'data/crunchyroll-de-kennungen.json': { kennungen: { 965: { seriesId: 'GHAND', crTitel: 'Von Hand', vonHand: '2026-12-23' } } },
}
const fremdKonfig = {
  land: 'DE',
  treffer: {
    'Steins;Gate': [{ id: 'GNULL', title: 'Steins;Gate 0' }, { id: 'GSPIN', title: 'Steins;Gate Extra Kapitel' }],
    'Hunter × Hunter': [{ id: 'GFIRE', title: 'The Fire Hunter' }],
    'Higurashi: When They Cry Sotsu': [{ id: 'GGOU', title: 'Higurashi: When They Cry - GOU' }],
    'Von Hand Berichtigt': [{ id: 'GFALSCH', title: 'Von Hand Berichtigt' }],
    'Alpha Beta': [{ id: 'GSCHWACH', title: 'Beta Gamma Delta' }],
  },
}
const fremd = lauf('cr-kennungen-suchen.mjs', fremdDateien, fremdKonfig, ['--alle'])
const fd = fremd.lies('data/crunchyroll-de-kennungen.json')?.kennungen ?? {}
pruefe('Fremde Serie: „Steins;Gate 0“ wird abgelehnt, der nächste Treffer über der Schwelle gilt', fd[960]?.seriesId === 'GSPIN')
pruefe('Fremde Serie: auch der Name eines Titels ohne Synchro zählt („The Fire Hunter“)', !('962' in fd))
pruefe('Fremde Serie: nennt die Adresse selbst die Serie, bleibt der Treffer („…-gou“)', fd[963]?.seriesId === 'GGOU')
pruefe('Von Hand berichtigt: bleibt auch mit --alle und wird nicht gesucht', fd[965]?.seriesId === 'GHAND' && !fremd.netz.some((z) => z.includes('Von Hand')))
pruefe('Fremde Serie: Meldung mit Zahl und je Fall eine Zeile; ein Treffer unter der Schwelle zählt nicht als abgelehnt', fremd.aus.includes('2 Treffer abgelehnt: die Serie trägt den Namen eines anderen unserer Titel.') && fremd.aus.includes('  ✗ „Steins;Gate“ (960): „Steins;Gate 0“ ist unser Titel 961') && fremd.aus.includes('„The Fire Hunter“ ist unser Titel 970') && fremd.aus.includes('2 ohne ausreichend guten Treffer'))
pruefe('Fremde Serie: ohne Fall steht die Zahl 0', k.aus.includes('0 Treffer abgelehnt'))

const gruppeVorn = lauf('cr-kennungen-suchen.mjs', kDateien(), { ...kKonfig, gruppen: 'vorn' })
pruefe('Serien-Gruppe wird gewählt, auch wenn eine andere Gruppe davor steht', gruppeVorn.lies('data/crunchyroll-de-kennungen.json').kennungen['901'].seriesId === 'GW4HM7NV3')
const gruppeAndere = lauf('cr-kennungen-suchen.mjs', kDateien(), { ...kKonfig, gruppen: 'andere' })
pruefe('Ohne Serien-Gruppe gilt die erste Gruppe', gruppeAndere.lies('data/crunchyroll-de-kennungen.json').kennungen['901'].seriesId === 'GW4HM7NV3')
const gruppeKeine = lauf('cr-kennungen-suchen.mjs', kDateien(), { ...kKonfig, gruppen: 'keine' })
pruefe('Antwort ohne data: keine Kennung, kein Absturz', gruppeKeine.exit === 0 && gruppeKeine.aus.includes('0 Kennungen gefunden, davon 0 mit de-DE.'))
const tokenFehler = lauf('cr-kennungen-suchen.mjs', kDateien(), { ...kKonfig, tokenStatus: 401 })
pruefe('Token-Fehler HTTP 401: Abbruch mit Fehlermeldung, Exit ≠ 0', tokenFehler.exit !== 0 && tokenFehler.fehlerAus.includes('Token: HTTP 401'))

// Offene Verweise: Kennung ohne Staffeln und Staffeln ohne Kennung gelten nicht als brauchbar; Titelname fällt auf Englisch und Nummer zurück.
const offenDateien = {
  'public/data/titles.json': [
    { id: 907, titleDe: 'Nur Kennung', streams: [cr(907)] },
    { id: 908, titleDe: 'Nur Staffeln', streams: [cr(908)] },
    { id: 909, titleEn: 'English Only', streams: [cr(909)] },
    { id: 910, streams: [cr(910)] },
    { id: 911, streams: [] },
    { id: 912, titleDe: 'Ohne Streams' },
  ],
  'data/crunchyroll-dub.json': { serien: [{ url: 'https://www.crunchyroll.com/de/series/X907', seriesId: 'S907', staffeln: [] }, { url: 'https://www.crunchyroll.com/de/series/X908', staffeln: [{ name: 'Staffel 1' }] }] },
}
const offen = lauf('cr-kennungen-suchen.mjs', offenDateien, { land: 'DE', treffer: {} }, ['--trocken'])
pruefe('Offen: vier Verweise, gesucht unter deutschem, englischem Titel und #Nummer', offen.aus.includes('4 Verweise ohne brauchbare Kennung, 4 in diesem Lauf.') && JSON.stringify(offen.netz.filter((z) => z.startsWith('SUCHE')).map((z) => z.split(' n=')[0])) === JSON.stringify(['SUCHE Nur Kennung', 'SUCHE Nur Staffeln', 'SUCHE English Only', 'SUCHE #910']))

// Fortschrittszeile alle 25 Titel.
const viele = Array.from({ length: 25 }, (_, i) => ({ id: 920 + i, titleDe: `Titel ${i}`, streams: [cr(920 + i)] }))
const fortschritt = lauf('cr-kennungen-suchen.mjs', { 'public/data/titles.json': viele, 'data/crunchyroll-dub.json': { serien: [] } }, { land: 'DE', treffer: Object.fromEntries(viele.map((t) => [t.titleDe, [{ id: 'S' + t.id, title: t.titleDe }]])) }, ['--trocken'])
pruefe('Fortschritt: nach 25 von 25 eine Zeile, vorher keine', fortschritt.aus.includes('  … 25/25') && !fortschritt.aus.includes('… 24/25'))

// ── cr-vorschlaege-pruefen.mjs ───────────────────────────────────────────────────────────────────────────
const vorschlaege = [
  { id: 901, titel: 'Alpha', anbieter: ['crunchyroll'] },
  { id: 902, titel: 'Beta', anbieter: ['netflix', 'crunchyroll'] },
  { id: 903, titel: 'Gamma Netflix', anbieter: ['netflix'] },
  { id: 904, titel: 'Delta', anbieter: ['crunchyroll'] },
  { id: 905, titel: 'Epsilon', anbieter: ['crunchyroll'] },
  { id: 906, titel: 'Ohne Anbieter' },
  { id: 907, titel: 'Ohne Titelsatz', anbieter: ['crunchyroll'] },
  { id: 908, titel: 'Zeta', anbieter: ['crunchyroll'] },
]
const vTitel = [
  { id: 901, titleDe: 'Alpha', titleEn: 'Alpha EN' },
  { id: 902, titleEn: 'Beta Show' },
  { id: 905, titleDe: 'Gamma', titleRomaji: 'Ganma', titleNative: 'ガンマ' },
  { id: 908, titleDe: 'Zeta' },
]
const vDateien = () => ({
  [ANBIETER]: vorschlaege,
  'public/data/titles.json': vTitel,
  'data/cr-vorschlaege.json': { 904: { titel: 'Delta', gefunden: true, seriesId: 'ALT' } },
})
const vKonfig = {
  land: 'DE',
  treffer: {
    Alpha: [{ id: 'S1', title: 'Alpha (German Dub)', series_metadata: { audio_locales: ['ja-JP', 'de-DE'] } }],
    'Beta Show': [{ id: 'S2', title: 'BETA SHOW (Deutscher Dub)', series_metadata: { audio_locales: ['ja-JP', 'en-US'] } }],
    Gamma: [{ id: 'S3', title: 'Gamma Ray' }],
    Zeta: [{ id: 'S5', title: 'Zeta (dt. Opening)' }],
  },
}

const v = lauf('cr-vorschlaege-pruefen.mjs', vDateien(), vKonfig)
const vd = v.lies('data/cr-vorschlaege.json')
pruefe('Vorschläge: Exit 0', v.exit === 0)
pruefe('Vorschläge: fünf offen (Netflix-Vorschlag, ohne Anbieter und schon geprüfter entfallen)', v.aus.includes('5 Vorschläge, Katalog DE'))
pruefe('Vorschläge: Treffer mit de-DE-Tonspur, Zusatz „(German Dub)“ fällt im Vergleich weg', JSON.stringify(vd?.['901']) === JSON.stringify({ titel: 'Alpha', gefunden: true, seriesId: 'S1', crTitel: 'Alpha (German Dub)', spuren: ['ja-JP', 'de-DE'], deutsch: true, geprueftAm: '2026-12-01' }))
pruefe('Vorschläge: Treffer ohne Deutsch bleibt gefunden, deutsch false', vd?.['902']?.gefunden === true && vd['902'].deutsch === false && vd['902'].seriesId === 'S2')
pruefe('Vorschläge: kein Namenstreffer (Gamma Ray ≠ Gamma): nicht gefunden, nur Titel und Tag', JSON.stringify(vd?.['905']) === JSON.stringify({ titel: 'Epsilon', gefunden: false, geprueftAm: '2026-12-01' }))
pruefe('Vorschläge: Bestandseintrag 904 bleibt unangetastet', vd?.['904']?.seriesId === 'ALT')
pruefe('Vorschläge: Schlusszeilen mit Zählung 1 / 2 / 2 (Titel ohne Titelsatz zählt als nicht gefunden) und Bestand 6', v.aus.includes('5 geprüft: 1 mit deutscher Tonspur, 2 gefunden ohne Deutsch, 2 nicht gefunden') && v.aus.includes('Bestand jetzt 6'))
pruefe('Vorschläge: Suchreihenfolge je Titel deutsch, englisch, romaji, Originalschrift; Abbruch beim ersten Treffer', JSON.stringify(v.netz.filter((z) => z.startsWith('SUCHE')).map((z) => z.split(' n=')[0])) === JSON.stringify(['SUCHE Alpha', 'SUCHE Beta Show', 'SUCHE Gamma', 'SUCHE Ganma', 'SUCHE ガンマ', 'SUCHE Zeta']))
pruefe('Vorschläge: Zusätze „(Deutscher Dub)“ und „(dt. Opening)“ fallen im Vergleich weg, Groß-/Kleinschreibung zählt nicht', vd?.['902']?.seriesId === 'S2' && vd['908']?.seriesId === 'S5' && vd['908'].deutsch === false)
pruefe('Vorschläge: Bestandsdatei mit zwei Leerzeichen Einrückung und Zeilenende', v.roh('data/cr-vorschlaege.json').startsWith('{\n  "901": {') && v.roh('data/cr-vorschlaege.json').endsWith('}\n'))
const vMap = lauf('cr-vorschlaege-pruefen.mjs', { [ANBIETER]: [vorschlaege[0]], 'public/data/titles.json': { a: vTitel[0] } }, vKonfig)
pruefe('Vorschläge: titles.json als Objekt ohne titles-Feld (Werte) wird gelesen', vMap.lies('data/cr-vorschlaege.json')?.['901']?.deutsch === true)
pruefe('Vorschläge: Token mit Basic-Kennung, Suche mit n=6, type=series, locale=de-DE, Bearer', v.netz[0] === `TOKEN POST Basic ${BASIC} grant_type=client_id` && v.netz[1] === 'SUCHE Alpha n=6 series de-DE Bearer tok')

const vLimit = lauf('cr-vorschlaege-pruefen.mjs', vDateien(), vKonfig, ['--limit', '1'])
pruefe('Vorschläge --limit 1: nur der erste Vorschlag', vLimit.aus.includes('1 Vorschläge, Katalog DE') && Object.keys(vLimit.lies('data/cr-vorschlaege.json')).join() === '901,904')

const vUs = lauf('cr-vorschlaege-pruefen.mjs', vDateien(), { ...vKonfig, land: 'US' })
pruefe('Vorschläge: Land US endet mit Exit 1, Meldung und ohne Suche', vUs.exit === 1 && vUs.fehlerAus.includes('Abbruch: Crunchyroll antwortet als "US", nicht als DE.') && vUs.netz.length === 1 && Object.keys(vUs.lies('data/cr-vorschlaege.json')).join() === '904')

const vFertig = lauf('cr-vorschlaege-pruefen.mjs', { ...vDateien(), 'data/cr-vorschlaege.json': { 901: {}, 902: {}, 904: {}, 905: {}, 907: {}, 908: {} } }, vKonfig)
pruefe('Vorschläge: alles geprüft meldet „Nichts offen“, Exit 0, kein Netz', vFertig.exit === 0 && vFertig.aus.includes('Nichts offen — alle Crunchyroll-Vorschläge sind geprüft.') && vFertig.netz.length === 0)

const vFehler = lauf('cr-vorschlaege-pruefen.mjs', vDateien(), { ...vKonfig, fehler: { Alpha: 500 } }, ['--limit', '1'])
pruefe('Vorschläge: Suchfehler (HTTP 500) zählt als nicht gefunden, kein Absturz', vFehler.exit === 0 && vFehler.lies('data/cr-vorschlaege.json')['901'].gefunden === false)

const vOhneBestand = lauf('cr-vorschlaege-pruefen.mjs', { [ANBIETER]: [vorschlaege[0]], 'public/data/titles.json': { titles: [vTitel[0]] } }, vKonfig)
pruefe('Vorschläge: ohne Bestandsdatei beginnt ein leerer, titles.json als Objekt wird gelesen', vOhneBestand.exit === 0 && vOhneBestand.lies('data/cr-vorschlaege.json')['901'].deutsch === true)

const vKaputt = lauf('cr-vorschlaege-pruefen.mjs', { ...vDateien(), 'data/cr-vorschlaege.json': 'kaputt{' }, vKonfig)
pruefe('Vorschläge: unlesbare Bestandsdatei gilt als leer, alle sechs Crunchyroll-Vorschläge werden geprüft', vKaputt.exit === 0 && vKaputt.aus.includes('6 Vorschläge, Katalog DE') && Object.keys(vKaputt.lies('data/cr-vorschlaege.json')).join() === '901,902,904,905,907,908')

const vTokenFehler = lauf('cr-vorschlaege-pruefen.mjs', vDateien(), { ...vKonfig, tokenStatus: 429 })
pruefe('Vorschläge: Token-Fehler HTTP 429 bricht mit Meldung ab', vTokenFehler.exit !== 0 && vTokenFehler.fehlerAus.includes('Token: HTTP 429'))

const vGruppen = lauf('cr-vorschlaege-pruefen.mjs', vDateien(), { ...vKonfig, gruppen: 'vorn' }, ['--limit', '1'])
pruefe('Vorschläge: Treffer aus allen Gruppen der Antwort zählen (auch hinter einer Ablenkgruppe)', vGruppen.lies('data/cr-vorschlaege.json')['901'].seriesId === 'S1')
const vKeineDaten = lauf('cr-vorschlaege-pruefen.mjs', vDateien(), { ...vKonfig, gruppen: 'keine' }, ['--limit', '1'])
pruefe('Vorschläge: Antwort ohne data ergibt nicht gefunden statt Absturz', vKeineDaten.exit === 0 && vKeineDaten.lies('data/cr-vorschlaege.json')['901'].gefunden === false)

rmSync(wurzel, { recursive: true, force: true })
if (fehler.length) {
  console.error(`${fehler.length} Fehler`)
  process.exit(1)
}
console.log('cr-suchwerkzeuge: ok')
