/**
 * Eine Prime-Meldung unter der Seite, auf die Amazon den Auftrag weitergeleitet hat (28.12.2026, Just Bruno): Der Auftrag steht als
 * JustWatchs gti-Adresse auf der Liste, die Meldung kommt unter `…/dp/<26 Stellen>` an und nennt die gti nur in der Notiz. Die echten Skripte
 * laufen als Prozesse in einer Wegwerf-Wurzel (`AK_ROOT`): Bau der Filme, Liste, Prüfstand, `fetch-pruefungen.ts`, `fetch-rohfolgen.ts`,
 * Bau, Liste. Fängt, wenn einer der beiden Abholer die gti nicht fragt oder ein beantworteter Auftrag auf der Liste bleibt.
 */
import assert from 'node:assert/strict'
import { execFile } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import type { Title } from '../shared/types.ts'

const REPO = resolve(import.meta.dirname, '..')
const TSX = pathToFileURL(createRequire(join(REPO, 'package.json')).resolve('tsx')).href
const mock = (name: string): string => pathToFileURL(join(REPO, 'tools', name)).href
const wurzel = mkdtempSync(join(tmpdir(), 'prime-gti-'))

const schreibe = (pfad: string, inhalt: unknown): void => {
  mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
  writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
/** Eingabedateien der Kulisse (Pfad geteilt: keine Schreibziele der Pipeline). */
const inDaten = (name: string, inhalt: unknown): void => schreibe(join('data', name), inhalt)
const text = (pfad: string): string => readFileSync(join(wurzel, pfad), 'utf8')
const lies = <T>(pfad: string): T => JSON.parse(text(pfad).replace(/^globalThis\.\w+ = /, '')) as T

function starte(args: string[], umgebung: Record<string, string> = {}): Promise<string> {
  const env = { ...process.env, PRUEFLISTE_ERWEITERT: '1', AK_ROOT: wurzel, LAUF_TOKEN: 'test', ...umgebung }
  return new Promise((gut, schlecht) => {
    execFile(process.execPath, ['--import', TSX, ...args], { cwd: REPO, env, encoding: 'utf8', windowsHide: true, timeout: 120_000 }, (fehler, aus, err) =>
      fehler ? schlecht(new Error(`${args.at(-1)}: ${aus}\n${err}`)) : gut(`${aus}\n${err}`))
  })
}

const gti = (n: number): string => `amzn1.dv.gti.00000000-0000-4000-8000-000000${n}`
const auftrag = (n: number): string => `https://watch.amazon.de/detail?gti=${gti(n)}`
/** Die 26-stellige Kennung, auf die Amazon den Auftrag weiterleitet. */
const kennung = (n: number): string => `0PROBEPROBEPROBEPROB${n}`
const seite = (n: number): string => `https://www.amazon.de/dp/${kennung(n)}`
const detail = (k: string): string => `https://www.amazon.de/gp/video/detail/${k}`
const filmId = (n: number): number => -(100_000_000 + n)

/** Je Film: was die Meldung sagt. `marke`: Amazons Name trägt „[OV]“. `streit`: „[OV]“ und trotzdem Deutsch. */
const FILM = { ja: 900301, nein: 900302, marke: 900303, kanal: 900304, streit: 900305, offen: 900306 }
/** Eine Serie, deren Weg nach der ersten Meldung schon auf einer Staffelseite steht: Nur JustWatch kennt den Auftrag noch. */
const SERIE = 900311
/** Ein Anime, dessen Staffel Prime unter zwei Kennungen führt. */
const ANIME = { id: 900321, weg: 'B0ANIMEWEG', zweite: 'B0ANIMEZWO', dritte: 'B0ANIMEDRI', gti: 900321 }
/** Staffel 3 derselben Reihe: Die Zählung kennt sie nicht, die Meldung nennt den Auftrag von Staffel 1 und die zweite Seite von Staffel 3. */
const STAFFEL = { id: 900323, weg: 'B0STAFF3WG', zweite: 'B0STAFF3ZW', gti: 900323 }
/** Zwei Titel an derselben Ausgabe: Die gti entscheidet nicht. */
const GETEILT = { ids: [900324, 900325], neu: 'B0GETEILT1', gti: 900324 }

function rohFilm(n: number, anbieter = 'Amazon Prime Video'): [string, object] {
  const film = { id: filmId(n), tmdbId: n, titleOrig: `Probe ${n}`, titleDe: `Probe ${n}`, sprache: 'en', jahr: 2020, start: '2020-03-01', laufzeit: 90, genres: ['Animation'], land: ['US'], stimmen: 500 }
  return [String(n), { ...film, anbieterDe: [anbieter], jw: [{ anbieter, art: 'FLATRATE', url: auftrag(n) }] }]
}

function kulisse(): void {
  inDaten('animationsfilme.json', Object.fromEntries(Object.values(FILM).map((n) => rohFilm(n))))
  const anime = (id: number, titleRomaji: string, url: string): object => ({ id, titleRomaji, titleDe: titleRomaji, format: 'TV', episodes: 12, streams: [{ platform: 'primevideo', url }] })
  const geteilt = GETEILT.ids.map((id) => anime(id, `Geteilt ${id}`, auftrag(GETEILT.gti)))
  schreibe('public/data/titles.json', [anime(ANIME.id, 'Probeanime', detail(ANIME.weg)), anime(STAFFEL.id, 'Der letzte Teil', detail(STAFFEL.weg)), ...geteilt])
  schreibe('public/data/cartoons.json', [{ id: -SERIE, titleDe: 'Probeserie', format: 'TV', episodes: 13, streams: [{ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0SERIE0S1' }] }])
  for (const d of ['releases', 'ohne-synchro']) schreibe(`public/data/${d}.json`, [])
  const glied = (id: number, name: string, jpYear: number): object => ({ id, name, format: 'TV', jpYear, jpStart: `${jpYear}-04-01` })
  schreibe('public/data/franchises.json', { 1: [glied(ANIME.id, 'Probeanime', 2018), glied(900322, 'Probeanime 2', 2019)] })
  for (const d of ['pillen-luecken', 'anbieter-vorschlaege']) inDaten(`${d}.json`, [])
  for (const d of ['link-check', 'anisearch', 'tmdb-titles']) inDaten(`${d}.json`, {})
  inDaten('justwatch-audio.json', { [String(-SERIE)]: { angebote: [{ anbieter: 'Amazon Prime Video', url: auftrag(SERIE) }] } })
  inDaten('amazon-gti-belegt.json', Object.fromEntries([ANIME, STAFFEL].map((t) => [`amazon:${t.weg.toLowerCase()}`, gti(t.gti)])))
  inDaten('pruefliste-regeln.json', { erweitert: true, vertrauen: {}, ausblenden: [] })
  for (const d of ['kino-ankuendigungen', 'anisearch-ids-hand']) inDaten(`${d}.yaml`, '[]\n')
  inDaten('dub-confirmed.yaml', '# leer\n')
  for (const d of ['daniel-zum-abarbeiten/listen', 'extension', 'data/curated']) schreibe(`${d}/leer`, '')
  schreibe('bau.mts', `const { schreibeAnimationsfilme } = await import(${JSON.stringify(pathToFileURL(join(REPO, 'pipeline/bau/animationsfilme.ts')).href)})\nschreibeAnimationsfilme([])\n`)
}

const baue = (): Promise<string> => starte([join(wurzel, 'bau.mts')])
async function liste(): Promise<void> {
  await starte([join(REPO, 'tools/extension-offene-amazon.mjs')])
  await starte([join(REPO, 'tools/pruefstand.mjs')])
}

interface Prime {
  plattform: string
  ziele: { url: string }[]
}
const offeneFilme = (): number[] =>
  Object.values(lies<Record<string, { eintraege: { id: number; offen: boolean }[] }>>('extension/offene-amazon.js')).flatMap((e) => e.eintraege).filter((e) => e.offen && e.id < -1e8).map((e) => -1e8 - e.id).sort()
const zielFilme = (): string[] => lies<{ anbieter: Prime[] }>('public/data/pruefstand.json').anbieter.find((a) => a.plattform === 'primevideo')!.ziele.map((z) => z.url).filter((u) => u.includes('gti=')).sort()

let nr = 940000
function meldung(url: string, seitenKennung: string, gtiNr: number, mehr: { titel: string; befund: string; kanal?: boolean; folgen?: number; staffel?: number; titelId?: number }): object {
  const leer = Object.fromEntries(['serientitel', 'folge', 'folge_nr', 'staffel', 'staffeln', 'titel_id', 'teil_von', 'teil_bis'].map((feld) => [feld, null]))
  const abos = mehr.kanal ? 'crunchyrollde, zugang=abo' : 'keine Angabe, zugang=kauf'
  return {
    ...leer,
    id: ++nr,
    plattform: 'primevideo',
    url,
    befund: mehr.befund,
    sprachen: JSON.stringify(mehr.befund === 'dub' ? ['Deutsch', 'English'] : ['English']),
    titel: mehr.titel,
    folgen: mehr.folgen ?? null,
    staffel: mehr.staffel ?? null,
    titel_id: mehr.titelId ?? null,
    seiten_kennung: seitenKennung,
    notiz: `Amazon-Seite ${seitenKennung}: geprüft, Abos: ${abos}, gti=${gti(gtiNr)}, unbekannt=1${mehr.kanal ? ' — ACHTUNG: Kanal-Titel, Amazons Sprachangabe ist hier kein Beleg' : ''}`,
    gemeldet_am: '2026-12-28T10:00:00.000Z',
  }
}

const filmMeldung = (n: number, befund: string, zusatz = '', kanal = false): object => meldung(seite(n), kennung(n), n, { titel: `Amazon-Name ${n}${zusatz}`, befund, kanal })
const LEERE_ROHFELDER = ['asin', 'gti', 'nummer', 'erschienen', 'dauer_sek', 'untertitel', 'staffel_text', 'staffel_nr', 'titel_id']
function rohfolge(id: number, url: string, seitenKennung: string, sprachen: string[], serientitel: string): object {
  return {
    ...Object.fromEntries(LEERE_ROHFELDER.map((feld) => [feld, null])),
    id,
    url,
    titel: serientitel,
    serientitel,
    sprachen: JSON.stringify(sprachen),
    gemeldet_am: '2026-12-28T10:00:00Z',
    plattform: 'primevideo',
    seiten_kennung: seitenKennung,
  }
}

const ZWEITE = detail(ANIME.zweite)

async function holePruefungen(): Promise<string> {
  schreibe('meldungen.json', [
    filmMeldung(FILM.ja, 'dub'),
    filmMeldung(FILM.nein, 'kein_dub'),
    filmMeldung(FILM.marke, 'kein_dub', ' [OV]'),
    filmMeldung(FILM.kanal, 'dub', '', true),
    filmMeldung(FILM.streit, 'dub', ' [OV]'),
    meldung(auftrag(SERIE), 'B0SERIE0S1', SERIE, { titel: 'Probeserie (Sample)', befund: 'dub', folgen: 13 }),
    meldung(ZWEITE, ANIME.zweite, ANIME.gti, { titel: 'Amazons Animename', befund: 'dub', folgen: 12 }),
    meldung(detail(ANIME.weg), STAFFEL.zweite, STAFFEL.gti, { titel: 'Probeanime', befund: 'dub', folgen: 12, staffel: 3, titelId: ANIME.id }),
    meldung(detail(ANIME.dritte), ANIME.dritte, ANIME.gti, { titel: 'Probeanime', befund: 'dub', folgen: 12, titelId: ANIME.id }),
    meldung(detail(GETEILT.neu), GETEILT.neu, GETEILT.gti, { titel: 'Amazons Name', befund: 'dub' }),
  ])
  return starte(['--import', mock('meldung-unbekannt-mock.mjs'), join(REPO, 'pipeline/fetch-pruefungen.ts')], { AK_MELDUNGEN: join(wurzel, 'meldungen.json') })
}

async function holeRohfolgen(): Promise<void> {
  schreibe('rohfolgen.json', [
    rohfolge(1, seite(FILM.ja), kennung(FILM.ja), ['Deutsch', 'English'], 'Amazon-Name'),
    rohfolge(2, seite(FILM.nein), kennung(FILM.nein), ['English'], 'Amazon-Name'),
    rohfolge(3, seite(FILM.streit), kennung(FILM.streit), ['Deutsch'], 'Amazon-Name [OV]'),
    rohfolge(4, auftrag(SERIE), 'B0SERIE0S1', ['Deutsch'], 'Probeserie (Sample)'),
    rohfolge(5, ZWEITE, ANIME.zweite, ['Deutsch'], 'Amazons Animename'),
    rohfolge(6, seite(FILM.kanal), kennung(FILM.kanal), ['Deutsch'], 'Amazon-Name'),
    rohfolge(7, detail(GETEILT.neu), GETEILT.neu, ['Deutsch'], 'Amazons Name'),
  ])
  await starte(['--import', mock('rohfolgen-ablauf-mock.mjs'), join(REPO, 'pipeline/fetch-rohfolgen.ts')])
}

function pruefePruefungen(aus: string): void {
  assert.match(aus, /10 Prüfungen abgeholt, 8 Einträge geschrieben, 2 von der Meldung selbst benannt, 6 über die gti der Seite, 1 über die Staffelnummer/, aus)
  const belege = [...text('data/dub-confirmed.yaml').matchAll(/- anilistId: (-?\d+)\n[^]*?url: (\S+)/g)].map((m) => [Number(m[1]), m[2]])
  assert.deepEqual(belege, [...[FILM.ja, FILM.nein, FILM.marke, FILM.kanal].map((n) => [filmId(n), seite(n)]), [-SERIE, detail('B0SERIE0S1')], [ANIME.id, detail(ANIME.zweite)], [STAFFEL.id, detail(STAFFEL.zweite)], [ANIME.id, detail(ANIME.dritte)]])
  const liegen = text('daniel-zum-abarbeiten/listen/11-meldungen-ohne-zuordnung.md')
  assert.match(liegen, /Amazon-Name 900305 \[OV\] — gleiche gti wie Titel -100900305, aber Amazon nennt Deutsch, der Name „Amazon-Name 900305 \[OV\]“ sagt Originalton/)
  assert.match(liegen, new RegExp(`${GETEILT.neu} .*Nicht zugeordnet: 2 Titel teilen diese Ausgabe \\(gleiche gti\\): 900324, 900325`))
}

function pruefeRohfolgen(): void {
  const zugeordnet = lies<Record<string, { titleId: number }>>('data/prime-zugeordnet.json')
  assert.deepEqual(Object.values(zugeordnet).map((z) => z.titleId).sort((a, b) => a - b), [filmId(FILM.kanal), filmId(FILM.nein), filmId(FILM.ja), -SERIE, ANIME.id])
  assert.deepEqual(lies<{ url: string; grund: string }[]>('data/prime-unzugeordnet.json').map((o) => [o.url, o.grund.replace(/,.*/, '')]), [[seite(FILM.streit), `gleiche gti wie Titel ${filmId(FILM.streit)}`], [detail(GETEILT.neu), '2 Titel teilen diese Ausgabe (gleiche gti): 900324']])
  assert.deepEqual(lies<number[]>('data/cache/quittung-offen/rohfolgen-abhaken.json').sort(), [1, 2, 4, 5, 6], 'zugeordnete Zeilen werden abgehakt, die strittige nicht')
  assert.equal(lies<number[]>('data/cache/quittung-offen/pruefungen-abhaken.json').length, 8, 'acht Prüfungen werden abgehakt')
}

function pruefeNachher(): void {
  const wege = (n: number): Title['streams'] => lies<Title[]>('public/data/animationsfilme.json').find((t) => t.tmdbId === n)!.streams
  assert.deepEqual(wege(FILM.ja).map((s) => s.dub), [true], 'das Ja steht am Film')
  assert.deepEqual([wege(FILM.nein), wege(FILM.marke)], [[], []], 'das Nein nimmt den Weg heraus')
  assert.deepEqual(wege(FILM.kanal).map((s) => s.dub), [undefined], 'eine Kanal-Meldung ist kein Beleg für Deutsch')
  assert.deepEqual(wege(FILM.streit), [{ platform: 'primevideo', url: auftrag(FILM.streit) }], '„[OV]“ mit Deutsch ändert nichts')
  assert.deepEqual(offeneFilme(), [FILM.streit, FILM.offen], 'beantwortete Aufträge sind von der Liste')
  assert.deepEqual(zielFilme(), [FILM.streit, FILM.offen, GETEILT.gti].map(auftrag), '… und aus dem Prüfstand; die geteilte Ausgabe bleibt offen')
}

/**
 * Amazon leitet den Auftrag auf eine Seite mit **anderer** gti um (30.12.2026, „Sing“ und 31 weitere): Der Weg führt über einen Kanal, gemeldet ist die
 * Kaufseite dahinter. Der Beleg steht an der Zielseite, der Auftrag behält seinen Weg ohne Urteil. Nur `prime-zugeordnet.json` verbindet beide. `fremd`: dieselbe Lage, aber die Meldung gehört einem anderen Titel.
 */
async function pruefeUmleitung(): Promise<void> {
  const [umgeleitet, fremd] = [900341, 900342]
  inDaten('animationsfilme.json', Object.fromEntries([umgeleitet, fremd].map((n) => rohFilm(n, 'RTL+ Max Amazon Channel'))))
  inDaten('dub-confirmed.yaml', [umgeleitet, fremd].map((n) => `- anilistId: ${filmId(n)}\n  platform: primevideo\n  url: ${detail(kennung(n))}\n  dub: true\n  checkedAt: '2026-12-28'\n  note: "Amazon-Seite ${kennung(n)}: alle 1 Folge geprüft, Abos: keine Angabe, zugang=kauf, gti=${gti(n + 50)}"\n`).join(''))
  inDaten('prime-zugeordnet.json', { [auftrag(umgeleitet)]: { titleId: filmId(umgeleitet), seite: kennung(umgeleitet) }, [auftrag(fremd)]: { titleId: filmId(FILM.ja), seite: kennung(fremd) } })
  await baue()
  await liste()
  const urteile = lies<Title[]>('public/data/animationsfilme.json').map((t) => t.streams.map((s) => s.dub))
  assert.deepEqual(urteile, [[undefined, true], [undefined, true]], 'zwei Wege je Film, der Auftrag ohne Urteil')
  assert.deepEqual(offeneFilme(), [fremd], 'ein Beleg an der Zielseite der Umleitung nimmt den Auftrag herunter, nur beim eigenen Titel')
}

/** Der Lader liest Tabelle und JustWatch aus der Wurzel; ohne Tabelle warnt er, statt still nichts zu finden. */
async function pruefeLader(): Promise<void> {
  process.env.AK_ROOT = wurzel
  const { ladeGtiLage, titelUeberGti } = await import('./lib/prime-gti-titel.ts')
  const titel = [{ id: -SERIE }, { id: ANIME.id, streams: [{ platform: 'primevideo', url: detail(ANIME.weg) }] }]
  const finde = (url: string): unknown => titelUeberGti({ url, deutsch: false }, ladeGtiLage({ titel, belege: [], fuerRohfolgen: true }))
  assert.deepEqual([finde(auftrag(SERIE)), finde(ZWEITE)], [{ art: 'titel', id: -SERIE }, { art: 'titel', id: ANIME.id }])
  const warnungen: string[] = []
  const zuvor = console.warn
  console.warn = (...a: unknown[]) => void warnungen.push(a.join(' '))
  try {
    inDaten('amazon-gti-belegt.json', {})
    assert.deepEqual(finde(ZWEITE), { art: 'keiner' })
  } finally {
    console.warn = zuvor
  }
  assert.match(warnungen.join(), /amazon-gti-belegt\.json fehlt oder ist leer/)
}

try {
  kulisse()
  await baue()
  await liste()
  assert.deepEqual(offeneFilme(), Object.values(FILM), 'vorher stehen alle Filme auf der Liste')
  pruefePruefungen(await holePruefungen())
  await holeRohfolgen()
  pruefeRohfolgen()
  await baue()
  await liste()
  pruefeNachher()
  await pruefeLader()
  await pruefeUmleitung()
  console.log('✓ prime-gti-lauf: umgeleitete Meldungen finden Film, Serie und Anime, werden abgehakt und verlassen die Prüfliste')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
