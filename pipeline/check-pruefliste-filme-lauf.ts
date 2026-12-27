/**
 * Westliche Filme von der Prüfliste bis zum ausgelieferten Weg, je Anbieter mit Ja, Nein und „nicht verfügbar“ (27.12.2026, Ray Gunn):
 * Bau der Filme, die drei Listen, Prüfstand, Abholer `fetch-pruefungen.ts`, Bau, `check:handbelege`, Listen. Die echten Skripte laufen als
 * Prozesse in einer Wegwerf-Wurzel (`AK_ROOT`), nur der Abruf beim Worker ist eine Attrappe. Eine Film-Meldung nennt keine Staffel und
 * keine Folgenzahl, und der Worker verwirft negative Kennungen: Zugeordnet wird allein über die Adresse der Liste.
 */
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { addDays, todayIso } from '../shared/time.ts'
import type { Title } from '../shared/types.ts'

const REPO = resolve(import.meta.dirname, '..')
const TSX = pathToFileURL(createRequire(join(REPO, 'package.json')).resolve('tsx')).href
const MOCK = pathToFileURL(join(REPO, 'tools/meldung-unbekannt-mock.mjs')).href
const wurzel = mkdtempSync(join(tmpdir(), 'pruefliste-filme-'))

const schreibe = (pfad: string, inhalt: unknown): void => {
  mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
  writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
/** Eingabedateien der Kulisse (Pfad geteilt: keine Schreibziele der Pipeline). */
const inDaten = (name: string, inhalt: unknown): void => schreibe(join('data', name), inhalt)
const lies = <T>(pfad: string): T => JSON.parse(readFileSync(join(wurzel, pfad), 'utf8').replace(/^globalThis\.\w+ = /, '')) as T

function starte(args: string[], umgebung: Record<string, string> = {}): Promise<string> {
  const env = { ...process.env, PRUEFLISTE_ERWEITERT: '1', AK_ROOT: wurzel, ...umgebung }
  return new Promise((gut, schlecht) => {
    execFile(process.execPath, ['--import', TSX, ...args], { cwd: REPO, env, encoding: 'utf8', windowsHide: true, timeout: 120_000 }, (fehler, aus, err) =>
      fehler ? schlecht(new Error(`${args.at(-1)}: ${aus}\n${err}`)) : gut(`${aus}\n${err}`))
  })
}

type Anbieter = 'netflix' | 'disneyplus' | 'primevideo'
const ANBIETER: Anbieter[] = ['netflix', 'disneyplus', 'primevideo']
const TMDB_NAME = { netflix: 'Netflix', disneyplus: 'Disney Plus', primevideo: 'Amazon Prime Video' }
const adresse = (a: Anbieter, n: number): string => {
  if (a === 'netflix') return `https://www.netflix.com/title/${n}`
  const lang = `00000000-0000-4000-8000-000000${n}`
  return a === 'disneyplus' ? `https://www.disneyplus.com/browse/entity-${lang}` : `https://watch.amazon.de/detail?gti=amzn1.dv.gti.${lang}`
}
const id = (n: number): number => -(100_000_000 + n)

/** Je Anbieter fünf Filme: Ja, Nein, nicht verfügbar, ohne Meldung, deutsch laut JustWatch. */
const FAELLE = ['ja', 'nein', 'weg', 'offen', 'jw'] as const
const NUMMER = Object.fromEntries(ANBIETER.map((a, i) => [a, Object.fromEntries(FAELLE.map((f, j) => [f, 900100 + i * 10 + j]))])) as Record<Anbieter, Record<(typeof FAELLE)[number], number>>
/** Diese Adresse trägt auch ein Cartoon. */
const GETEILT = 900190
/** Bei Netflix für die Reihenfolge: ein Titel des Hauptbestands und ein Film aus diesem Jahr. */
const HAUPT = 900191
const NEU = 900192

function rohFilm(a: Anbieter, n: number, de = false, start = '2020-03-01'): [string, object] {
  const film = { id: id(n), tmdbId: n, titleOrig: `Probe ${n}`, titleDe: `Probe ${n}`, sprache: 'en', jahr: 2020, start, laufzeit: 90, genres: ['Animation'], land: ['US'], stimmen: 500 }
  return [String(n), { ...film, anbieterDe: [TMDB_NAME[a]], jw: [{ anbieter: TMDB_NAME[a], art: 'FLATRATE', url: adresse(a, n), ...(de ? { de } : {}) }] }]
}

function kulisse(): void {
  const filme = ANBIETER.flatMap((a) => FAELLE.map((f) => rohFilm(a, NUMMER[a][f], f === 'jw')))
  const neu = rohFilm('netflix', NEU, false, addDays(todayIso(), -30)) // uhr-echt: die Erzeuger lesen selbst den heutigen Tag
  inDaten('animationsfilme.json', Object.fromEntries([...filme, neu, rohFilm('netflix', GETEILT)]))
  schreibe('public/data/titles.json', [{ id: 1, titleRomaji: 'Füllung', format: 'TV', episodes: 12, streams: [{ platform: 'netflix', url: adresse('netflix', HAUPT) }] }])
  schreibe('public/data/cartoons.json', [{ id: -7, titleEn: 'Serie', format: 'TV', episodes: 1, streams: [{ platform: 'netflix', url: adresse('netflix', GETEILT) }] }])
  for (const d of ['releases', 'ohne-synchro']) schreibe(`public/data/${d}.json`, [])
  schreibe('public/data/franchises.json', {})
  for (const d of ['pillen-luecken', 'anbieter-vorschlaege']) inDaten(`${d}.json`, [])
  for (const d of ['link-check', 'anisearch', 'justwatch-audio', 'tmdb-titles']) inDaten(`${d}.json`, {})
  inDaten('pruefliste-regeln.json', { erweitert: true, vertrauen: { 'film-justwatch': 'laut-justwatch' }, ausblenden: ['laut-justwatch'] })
  for (const d of ['kino-ankuendigungen', 'anisearch-ids-hand']) inDaten(`${d}.yaml`, '[]\n')
  inDaten('dub-confirmed.yaml', '# leer\n')
  schreibe('daniel-zum-abarbeiten/listen/leer', '')
  schreibe('extension/leer', '')
  inDaten('curated/leer', '')
  schreibe('bau.mts', `const { schreibeAnimationsfilme } = await import(${JSON.stringify(pathToFileURL(join(REPO, 'pipeline/bau/animationsfilme.ts')).href)})\nschreibeAnimationsfilme([])\n`)
}

const baue = (): Promise<string> => starte([join(wurzel, 'bau.mts')])

async function listen(): Promise<string> {
  const erzeugt = await Promise.all(['liste', 'disney', 'amazon'].map((n) => starte([join(REPO, `tools/extension-offene-${n}.mjs`)])))
  return erzeugt.join('') + (await starte([join(REPO, 'tools/pruefstand.mjs')]))
}

interface Teil {
  id: number
  offen: boolean
  film?: boolean
}
interface Eintrag {
  staffeln?: Teil[]
  eintraege?: Teil[]
}
const DATEI = { netflix: 'netflix', disneyplus: 'disney', primevideo: 'amazon' }
/** Filme mit offener Arbeit auf der Liste, als TMDB-Nummer; der neue Film steht nur für die Reihenfolge da. */
const offeneFilme = (a: Anbieter): number[] =>
  Object.values(lies<Record<string, Eintrag>>(`extension/offene-${DATEI[a]}.js`)).flatMap((e) => (e.staffeln ?? e.eintraege ?? []).filter((x) => x.offen && x.id < -1e8).map((x) => -1e8 - x.id)).filter((n) => n !== NEU).sort()
interface Stand {
  plattform: string
  offen: number
  gesamt: number
  gemeldet: number
  ohneSeite: number
  ziele: { url: string }[]
}
/** Die Adressen der drei, die nur bei Netflix und nur für Reihenfolge und geteilte Seite da sind. */
const BEIWERK = [HAUPT, NEU, GETEILT].map((n) => adresse('netflix', n))
const filmZiele = (a: Anbieter): string[] => stand(a).ziele.map((z) => z.url).filter((u) => !BEIWERK.includes(u)).sort()
const stand = (a: Anbieter): Stand => lies<{ anbieter: Stand[] }>('public/data/pruefstand.json').anbieter.find((x) => x.plattform === a)!

/** Die Meldung eines Films, wie der Worker sie herausgibt; `folge`: Disney+ und mancher Player nennen Folge 1. */
let nr = 940000
const LEERE_FELDER = ['serientitel', 'folge', 'folgen', 'staffel', 'staffeln', 'titel_id', 'teil_von', 'teil_bis']
function meldung(a: Anbieter, n: number, befund: 'dub' | 'kein_dub' | 'weg', folge: number | null): object {
  const seite = a === 'primevideo' ? `B0PROBE${String(n).slice(-3)}` : null
  const sprachen = befund === 'dub' ? ['Deutsch', 'Englisch'] : ['Englisch']
  const leer = Object.fromEntries(LEERE_FELDER.map((feld) => [feld, null]))
  return {
    ...leer,
    id: ++nr,
    plattform: a,
    url: adresse(a, n),
    befund,
    sprachen: befund === 'weg' ? null : JSON.stringify(sprachen),
    titel: `Probe ${n}`,
    folge_nr: folge,
    seiten_kennung: seite,
    notiz: seite ? `Amazon-Seite ${seite}: Film geprüft, Abos: keine Angabe, zugang=abo` : null,
    gemeldet_am: '2026-12-27T10:00:00.000Z',
  }
}

async function hole(): Promise<void> {
  const folge = { netflix: null, disneyplus: 1, primevideo: null }
  schreibe('meldungen.json', ANBIETER.flatMap((a) => [
    meldung(a, NUMMER[a].ja, 'dub', folge[a]),
    meldung(a, NUMMER[a].nein, 'kein_dub', folge[a]),
    meldung(a, NUMMER[a].weg, 'weg', null),
  ]).concat({ ...meldung('netflix', 900199, 'dub', null), titel: `Probe ${NUMMER.netflix.offen}` }))
  const aus = await starte(['--import', MOCK, join(REPO, 'pipeline/fetch-pruefungen.ts')], { LAUF_TOKEN: 'test', AK_MELDUNGEN: join(wurzel, 'meldungen.json') })
  assert.match(aus, /10 Prüfungen abgeholt, 9 Einträge geschrieben\n[^]*9 Meldungen werden nach dem Commit abgehakt/, aus)
  assert.match(aus, /title\/900199 — im Datensatz nicht gefunden/, 'eine fremde Adresse trifft einen Film nie über den Namen')
}

const wege = (n: number): Title['streams'] => lies<Title[]>('public/data/animationsfilme.json').find((t) => t.tmdbId === n)!.streams

function pruefeVorher(protokoll: string): void {
  for (const a of ANBIETER) {
    const n = NUMMER[a]
    assert.deepEqual(offeneFilme(a), [n.ja, n.nein, n.weg, n.offen], `${a}: vier Filme zu messen; „laut JustWatch“ und die geteilte Seite nicht`)
    const s = stand(a)
    const zahl = a === 'netflix' ? 4 + BEIWERK.length : 4
    assert.deepEqual([s.offen, s.gesamt, s.gemeldet, s.ohneSeite, s.ziele.length], [zahl, zahl, 0, 0, zahl], `${a}: der Prüfstand zählt dieselben`)
    assert.deepEqual(filmZiele(a), [n.ja, n.nein, n.weg, n.offen].map((x) => adresse(a, x)))
  }
  assert.deepEqual(stand('netflix').ziele.slice(0, 3).map((z) => z.url), BEIWERK, 'Reihenfolge: Hauptbestand, neuer Film, Cartoon, dann ältere Filme')
  const netflix = lies<Record<string, Eintrag>>('extension/offene-netflix.js')
  assert.deepEqual(netflix[GETEILT]!.staffeln!.map((s) => s.id), [-7], 'die geteilte Seite steht einmal da, beim Cartoon')
  assert.equal(netflix[NUMMER.netflix.ja]!.staffeln![0]!.film, true)
  assert.match(protokoll, /Filme Netflix: 5 zu messen, 0 warten auf einen Platz, 1 deutsch laut JustWatch \(nicht auf der Liste\), 0 beantwortet, 0 ohne Adresse, 1 an der Adresse/)
  assert.match(protokoll, /Filme Disney\+: .*, 0 an der Adresse/)
}

function pruefeNachher(): void {
  for (const a of ANBIETER) {
    const n = NUMMER[a]
    const seite = a === 'primevideo' ? `https://www.amazon.de/gp/video/detail/B0PROBE${String(n.ja).slice(-3)}` : adresse(a, n.ja)
    assert.deepEqual(wege(n.ja), [{ platform: a, url: seite, dub: true }], `${a}: Ja steht am Weg, ohne Folgenbereich`)
    assert.deepEqual([wege(n.nein), wege(n.weg)], [[], []], `${a}: Nein und „nicht verfügbar“ nehmen den Weg heraus, wie bei Titeln und Cartoons`)
    assert.deepEqual(wege(n.offen), [{ platform: a, url: adresse(a, n.offen) }], `${a}: ohne Meldung bleibt der Weg offen`)
    assert.deepEqual(offeneFilme(a), [n.offen], `${a}: gemeldete Filme sind von der Liste`)
    assert.deepEqual(filmZiele(a), [adresse(a, n.offen)], `${a}: … und aus dem Prüfstand`)
  }
}

/** Ein von Hand erbetener Film kommt auch „laut JustWatch deutsch“ und mit Urteil zurück auf die Liste. */
async function pruefeWiedervorlage(): Promise<void> {
  const n = NUMMER.disneyplus
  inDaten('erneut-melden.yaml', [n.jw, n.ja].map((x) => `- { anilistId: ${id(x)}, platform: disneyplus, seit: '2026-12-28', grund: Probe }\n`).join(''))
  await listen()
  assert.deepEqual(offeneFilme('disneyplus'), [n.ja, n.offen, n.jw].sort())
  assert.deepEqual([stand('disneyplus').ziele.length, stand('disneyplus').gesamt], [3, 3], 'der Prüfstand zählt den erbetenen Film mit')
}

/** Ohne `erweitert` bleibt die Liste, wie sie ohne Cartoons und Filme war. */
async function pruefeSchalter(): Promise<void> {
  await starte([join(REPO, 'tools/extension-offene-liste.mjs')], { PRUEFLISTE_ERWEITERT: '0' })
  assert.deepEqual(Object.keys(lies<object>('extension/offene-netflix.js')), [String(HAUPT)])
}

try {
  kulisse()
  await baue()
  pruefeVorher(await listen())
  await hole()
  await baue()
  const [handbelege] = await Promise.all([starte([join(REPO, 'pipeline/check-handbelege.ts')]), listen()])
  assert.match(handbelege, /im Datensatz bestätigt : 3\n[^]*korrekt entfernt {7}: 6\n/, 'check:handbelege kennt Film-Kennungen')
  pruefeNachher()
  await pruefeWiedervorlage()
  await pruefeSchalter()
  console.log('✓ pruefliste-filme-lauf: je Anbieter Ja, Nein, nicht verfügbar, offen und „laut JustWatch“ vom Listeneintrag bis zum Weg')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
