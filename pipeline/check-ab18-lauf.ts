/**
 * Prozesstest zu F194: `fetch-anisearch-eintraege.ts` läuft als eigener Prozess gegen eine Kulisse (`AK_ROOT` im Temp-Ordner) mit vorgetäuschtem
 * `fetch` (Vorlader), und `katalogSeite` fragt dieselbe AniList-Attrappe. Die Attrappe wendet die Filter der Abfrage an, statt deren Text zu vergleichen.
 * Zugesichert: Hentai laut AniList bleibt mit Grund draußen, ab 18 kommt mit Vermerk herein, ein Ausfall von AniList lässt Einträge warten und nennt sich
 * als Ursache, der nächste Lauf holt sie nach. Erfundene Kennungen ab 900000.
 */
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

let verletzt = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name} — ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'ab18-lauf-'))
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
for (const leer of ['kino-ankuendigungen', 'anisearch-ids-hand', 'synchro-von-hand', 'ohne-synchro-von-hand']) writeFileSync(join(wurzel, 'data', `${leer}.yaml`), '[]')
writeFileSync(join(wurzel, 'data', 'ankuendigungen.yaml'), 'eintraege: []')
const pfad = (name: string): string => join(wurzel, name)
const daten = (name: string): string => join(wurzel, 'data', `${name}.json`)
const lies = <T>(name: string): T => JSON.parse(readFileSync(daten(name), 'utf8')) as T
const protokoll = pfad('anfragen.log')
const anilistAus = pfad('anilist-aus')

const stub = pfad('stub-fetch.mjs')
writeFileSync(stub, `
import { appendFileSync, existsSync } from 'node:fs'
const warte = globalThis.setTimeout
globalThis.setTimeout = (f, _ms, ...rest) => warte(f, 0, ...rest)
const notiere = (zeile) => appendFileSync(${JSON.stringify(protokoll)}, zeile + '\\n')
const antwort = (daten) => ({ ok: true, status: 200, headers: new Headers(), json: async () => daten })
const seite = (id, mehr = {}) => ({ id, title: 'Probe ' + id, type: 'OVA', releases: { de: { dubbed: 'Ja', publishers: [{ name: 'Probeverlag' }] } }, genres: { main: ['Drama'], tags: [] }, ...mehr })
const SEITEN = {
  900901: seite(900901),
  900902: seite(900902, { external_ids: { myanimelist: 900802 } }),
  900903: seite(900903, { external_ids: { myanimelist: 900803 } }),
  900904: seite(900904, { external_ids: { myanimelist: 900804 }, genres: { main: ['Drama'], tags: ['Hentai'] } }),
  900910: seite(900910, { external_ids: { myanimelist: 900810 } }),
}
const MEDIEN = [
  { id: 900002, idMal: 900802, genres: ['Hentai'], isAdult: true },
  { id: 900003, idMal: 900803, genres: ['Drama'], isAdult: true },
  { id: 900005, idMal: 900805, genres: ['Drama'], isAdult: false },
].map((m) => ({ title: { romaji: 'Probe ' + m.id, english: null, native: null }, format: 'TV', status: 'FINISHED', ...m }))
const filter = (kopf, ids) => (m) =>
  !(kopf.includes('isAdult: false') && m.isAdult) && !(kopf.includes('genre_not_in: ["Hentai"]') && m.genres.includes('Hentai')) && !(kopf.includes('idMal_in') && !ids.includes(m.idMal))
globalThis.fetch = async (url, init) => {
  if (String(url).startsWith('https://graphql.anilist.co')) {
    const { query, variables } = JSON.parse(init.body)
    notiere('anilist ' + (variables.ids ?? []).join(','))
    if (existsSync(${JSON.stringify(anilistAus)})) return antwort({ errors: [{ message: 'The AniList API has been temporarily disabled due to severe stability issues' }] })
    const [kopf, felder] = query.split('media(')[1].split(') {')
    const media = MEDIEN.filter(filter(kopf, variables.ids)).map(({ isAdult, ...m }) => (felder.includes('isAdult') ? { ...m, isAdult } : m))
    return antwort({ data: { Page: { pageInfo: { hasNextPage: false }, media } } })
  }
  const ort = new URL(url).pathname
  notiere('anisearch ' + ort)
  if (ort === '/v1/anime/titles') return antwort(Object.fromEntries(Object.keys(SEITEN).map((id) => [id, {}])))
  return antwort({ results: ort.split('/').pop().split(',').map((id) => SEITEN[id]).filter(Boolean) })
}
`)

const skript = fileURLToPath(new URL('./fetch-anisearch-eintraege.ts', import.meta.url))
function setzeZurueck(): void {
  writeFileSync(daten('anisearch-eintraege'), JSON.stringify({ '900910': { t: 'Altbestand', dub: '-' } }))
  writeFileSync(daten('anisearch-eintraege-ausgelassen'), JSON.stringify({ '900999': { g: 'unnoetig' } }))
}
function lauf(): { exit: number | null; anilist: string[]; anisearch: string[]; ausgabe: string } {
  writeFileSync(protokoll, '')
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--import', pathToFileURL(stub).href, skript], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 60_000,
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, AK_ROOT: wurzel, ANISEARCH_TOKEN: 'probe' },
  })
  const zeilen = readFileSync(protokoll, 'utf8').split('\n')
  const von = (dienst: string): string[] => zeilen.filter((z) => z.startsWith(`${dienst} `)).map((z) => z.slice(dienst.length + 1))
  return { exit: r.status, anilist: von('anilist'), anisearch: von('anisearch'), ausgabe: r.status === 0 ? '' : (r.stdout + r.stderr).slice(-600) }
}
type Zeile = { syn?: string[]; a18?: number; t?: string }
const eintraege = () => lies<Record<string, Zeile>>('anisearch-eintraege')
const ausgelassen = () => lies<Record<string, unknown>>('anisearch-eintraege-ausgelassen')
const stand = () => {
  const s = lies<Record<string, { lastCount: number; lastError?: string }>>('source-health')['anisearch-eintraege']
  return [s?.lastCount, s?.lastError ?? null]
}

try {
  setzeZurueck()
  const eins = lauf()
  gleich('Lauf 1: Exit 0', [eins.exit, eins.ausgabe], [0, ''])
  gleich('Lauf 1: AniList wird nur zu neuen Seiten mit MAL-Kennung gefragt, die aniSearch nicht schon als Hentai führt', eins.anilist, ['900802,900803'])
  gleich('Lauf 1: geführt sind Altbestand, die Seite ohne MAL und die ab 18', Object.keys(eintraege()), ['900901', '900903', '900910'])
  gleich('Lauf 1: Vermerk ab 18 aus AniList nur an 900903', Object.entries(eintraege()).filter(([, e]) => e.a18).map(([id]) => id), ['900903'])
  gleich('Lauf 1: der Altbestand behält seinen Namen und bekommt Synonyme', [eintraege()['900910']?.t, Array.isArray(eintraege()['900910']?.syn)], ['Altbestand', true])
  gleich('Lauf 1: ausgelassen mit Grund und MAL, frühere bleiben', ausgelassen(), { '900902': { g: 'hentai-anilist', mal: 900802 }, '900904': { g: 'hentai', mal: 900804 }, '900999': { g: 'unnoetig' } })
  gleich('Lauf 1: Quellenstand zählt alle fünf, ohne Fehler', stand(), [5, null])

  const zwei = lauf()
  gleich('Lauf 2: nichts offen, keine Seite und kein AniList-Abruf', [zwei.exit, zwei.anisearch, zwei.anilist], [0, ['/v1/anime/titles'], []])

  setzeZurueck()
  writeFileSync(anilistAus, '')
  const drei = lauf()
  gleich('AniList aus: Exit 0, Seiten mit MAL-Kennung sind weder geführt noch ausgelassen', [drei.exit, Object.keys(eintraege()), Object.keys(ausgelassen())], [0, ['900901', '900910'], ['900904', '900999']])
  gleich('AniList aus: gezählt wird nur Verarbeitetes', stand(), [3, null])
  const vier = lauf()
  gleich('AniList weiter aus: dieselben zwei warten, die Ursache steht im Quellenstand', [vier.anisearch[1], ...stand()], ['/v1/anime/900902,900903', 0, 'AniList ohne Antwort, 2 Einträge mit MAL-Kennung warten'])
  rmSync(anilistAus)
  lauf()
  gleich('AniList wieder da: beide sind entschieden, der Fehler ist weg', [Object.keys(eintraege()), Object.keys(ausgelassen()), ...stand()], [['900901', '900903', '900910'], ['900902', '900904', '900999'], 2, null])

  process.env.AK_ROOT = wurzel
  await import(pathToFileURL(stub).href)
  const { katalogSeite } = await import('./lib/anilist.ts')
  const seite = await katalogSeite(1)
  gleich('Katalogabfrage: ab 18 kommt mit Vermerk, Hentai nicht', seite.eintraege.map((e) => [e.id, e.ab18 ?? false]), [[900003, true], [900005, false]])
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\ncheck-ab18-lauf: ok')
