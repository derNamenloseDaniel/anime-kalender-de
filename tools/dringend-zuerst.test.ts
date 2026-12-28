/**
 * Dringende Titel kommen in drei Sammlern mit Obergrenze zuerst dran (N197): TMDB-Angaben (`fetch-tmdb-titles.ts`), Kitsu-Folgen (`fetch-kitsu-folgen.ts`)
 * und aniSearch-Namen (`fetch-anisearch-titel.ts`). Erst jeder Abrufer als Prozess in einer Wegwerf-Wurzel mit gestellter Uhr und einer Attrappe statt des
 * Netzes, dann die Grenzen der Regeln mit festen Tagen. Aufruf: `node --import tsx tools/dringend-zuerst.test.ts`
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const HEUTE = '2026-12-28'
const mittag = new Date(`${HEUTE}T12:00:00Z`)
const vorTagen = (n: number) => new Date(mittag.getTime() - n * 86_400_000).toISOString()
const tagVor = (n: number) => vorTagen(n).slice(0, 10)
const repo = fileURLToPath(new URL('..', import.meta.url))

const ATTRAPPE = `
const { appendFileSync } = require('node:fs')
const warte = globalThis.setTimeout
globalThis.setTimeout = (f, _ms, ...rest) => warte(f, 0, ...rest)
globalThis.fetch = async (adresse) => {
  const a = String(adresse)
  appendFileSync(process.env.PROTOKOLL, a + String.fromCharCode(10))
  if (a.includes('themoviedb.org')) return Response.json({ results: [] })
  if (a.includes('/mappings')) return Response.json({ included: [{ id: '7' }] })
  if (a.includes('kitsu.io')) return Response.json({ data: [] })
  return new Response('', { status: 404 })
}
`

/** Ein Abrufer gegen eine Kulisse; gibt die gefragten Adressen und einen Leser für die geschriebenen Dateien. */
function lauf(skript: string, dateien: Record<string, unknown>, args: string[], pruefe: (l: { adressen: string; ausgabe: string; lies: (p: string) => any }) => void): void {
  const wurzel = mkdtempSync(join(tmpdir(), 'dringend-'))
  try {
    for (const [pfad, inhalt] of Object.entries(dateien)) {
      mkdirSync(dirname(join(wurzel, pfad)), { recursive: true })
      writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
    }
    writeFileSync(join(wurzel, 'attrappe.cjs'), ATTRAPPE)
    const protokoll = join(wurzel, 'protokoll.txt')
    writeFileSync(protokoll, '')
    const versatz = mittag.getTime() - Date.now() // uhr-echt: der Versatz des Kindes zählt ab dem echten Jetzt
    const r = spawnSync(process.execPath, ['--require', join(repo, 'tools/uhr-versatz.cjs'), '--require', join(wurzel, 'attrappe.cjs'), '--import', import.meta.resolve('tsx'), join(repo, skript), ...args], {
      cwd: wurzel,
      encoding: 'utf8',
      timeout: 60_000,
      windowsHide: true,
      env: { ...process.env, AK_ROOT: wurzel, PROTOKOLL: protokoll, UHR_VERSATZ_MS: String(versatz), TMDB_API_KEY: 'attrappe' },
    })
    assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
    pruefe({ adressen: readFileSync(protokoll, 'utf8'), ausgabe: r.stdout, lies: (p) => JSON.parse(readFileSync(join(wurzel, p), 'utf8')) })
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

const alt = (id: number) => ({ id, titleRomaji: `Alt ${id}`, format: 'TV', jpYear: 2010, jpSeason: 'FALL', jpEnd: '2011-03-20' })
const herbst = (id: number) => ({ id, titleRomaji: `Herbst ${id}`, format: 'TV', jpYear: 2026, jpSeason: 'FALL' })
const miss = (tage: number, fehlschlaege?: number): { miss: true; fetchedAt: string; fehlschlaege?: number; suchfehler?: true; tmdbId?: number } => ({ miss: true, fetchedAt: vorTagen(tage), ...(fehlschlaege ? { fehlschlaege } : {}) })

// TMDB: zwei Plätze, zwei alte Fehlschläge mit älterem Stand, je ein laufender Titel und einer mit Termin
lauf(
  'pipeline/fetch-tmdb-titles.ts',
  {
    'public/data/titles.json': [alt(1), alt(2), herbst(3), alt(4)],
    'public/data/events.json': [{ titleId: 4, date: '2027-01-15' }],
    'data/tmdb-titles.json': { 1: miss(40), 2: miss(39), 3: miss(8, 3), 4: miss(9) },
    'data/tmdb-von-hand.yaml': '[]\n',
  },
  ['--limit', '2'],
  ({ lies, ausgabe }) => {
    const c = lies('data/tmdb-titles.json')
    const geholt = Object.keys(c).filter((id) => c[id].fetchedAt.startsWith(HEUTE))
    assert.deepEqual(geholt, ['3', '4'], 'die dringenden Titel nehmen die zwei Plätze, nicht der ältere Rückstand')
    assert.equal(c[3].fehlschlaege, 4, 'der Fehlschlag zählt mit')
    assert.equal(c[4].fehlschlaege, 2, 'auch ohne Vermerk ist es der zweite')
    assert.match(ausgabe, /2 dringende fällig, 2 in diesem Lauf; 0 Fehlschläge warten/)
  },
)

// Kitsu: der laufende Titel mit Lücke wird wieder gefragt, der beendete nicht
const liste = (ids: number[]) => Object.fromEntries(ids.map((id) => [`public/data/folgen/${id}.json`, { f: [[1, 'Eins', 24], [2, '', 24]] }]))
const kitsuTitel = [{ ...alt(11), episodes: 2, malId: 111 }, { ...herbst(12), episodes: 2, malId: 112 }, { ...herbst(13), episodes: 2, malId: 113 }]
const kitsuAlt = { k: 5, f: [[1, 'One', 24]] }
lauf(
  'pipeline/fetch-kitsu-folgen.ts',
  { 'public/data/titles.json': kitsuTitel, 'data/kitsu-folgen.json': { 11: kitsuAlt, 12: kitsuAlt, 13: { ...kitsuAlt, am: tagVor(13) } }, ...liste([11, 12, 13]) },
  [],
  ({ adressen, lies }) => {
    assert.deepEqual([...adressen.matchAll(/externalId\]=(\d+)/g)].map((m) => m[1]), ['112'], 'nur der laufende, dessen Abfrage lange genug her ist')
    assert.deepEqual(lies('data/kitsu-folgen.json')[12], { ...kitsuAlt, am: HEUTE }, 'eine leere Antwort nimmt nichts weg und zählt als gefragt')
    assert.ok(lies(join('data', 'source-health.json'))['kitsu-folgen'].lastOk?.startsWith(HEUTE), 'eine Wiederholung ohne Fund ist kein Ausfall')
  },
)

// aniSearch: der neue Film außerhalb einer Reihe kommt dran, der alte Film nicht
lauf(
  'pipeline/fetch-anisearch-titel.ts',
  {
    'data/anime-ids.json': { anisearch: { 21: 9021, 22: 9022 } },
    'public/data/ohne-synchro.json': [{ id: 21, format: 'MOVIE', jpYear: 2026 }, { id: 22, format: 'MOVIE', jpYear: 2016 }],
  },
  [],
  ({ adressen }) => {
    assert.deepEqual([...adressen.matchAll(/anime\/(\d+)/g)].map((m) => m[1]), ['9021'])
  },
)

// Die Grenzen der Regeln
const { dringendeTitel, laeuftOderLief } = await import('../pipeline/lib/dringend.ts')
const { faelligeTitel } = await import('../pipeline/lib/tmdb-faellig.ts')
const { nachAbruf } = await import('../pipeline/lib/tmdb-ablauf.ts')
const { streicheZuordnungen } = await import('../pipeline/lib/tmdb-hauptserie.ts')
const { kitsuKandidaten } = await import('../pipeline/lib/kitsu-folgen-auswahl.ts')
const { titelWarteschlange } = await import('../pipeline/lib/anisearch-titel-auswahl.ts')

const dringend = (t: object, termine: string[] = []) => dringendeTitel([{ id: 1, ...t }], termine.map((date) => ({ titleId: 1, date })), HEUTE).has(1)
const FAELLE: [object, boolean, string][] = [
  [{ jpStart: '2026-07-01' }, true, '180 Tage nach dem Start ohne Ende'],
  [{ jpStart: '2026-06-30' }, false, '181 Tage nach dem Start ohne Ende'],
  [{ jpStart: '2020-01-01', jpEnd: tagVor(60) }, true, 'vor 60 Tagen zu Ende'],
  [{ jpStart: '2020-01-01', jpEnd: tagVor(61) }, false, 'vor 61 Tagen zu Ende'],
  [{ jpStart: '2027-02-26' }, true, 'startet in 60 Tagen'],
  [{ jpStart: '2027-02-27' }, false, 'startet in 61 Tagen'],
  [{ jpYear: 2027, jpSeason: 'WINTER' }, true, 'nur die Saison, Start am 1. Januar'],
  [{ jpYear: 2027 }, false, 'nur das Jahr'],
  [{}, false, 'ohne Angabe'],
]
for (const [t, soll, was] of FAELLE) assert.equal(dringend(t), soll, was)
assert.equal(laeuftOderLief({ jpStart: '2027-01-15' }, HEUTE), false, 'ein künftiger Start läuft noch nicht')
assert.equal(dringend({}, ['2027-02-26']), true, 'Termin in 60 Tagen')
assert.equal(dringend({}, ['2027-02-27']), false, 'Termin in 61 Tagen')
assert.equal(dringend({}, [tagVor(60)]), true, 'Termin vor 60 Tagen')
assert.equal(dringend({}, [tagVor(61)]), false, 'Termin vor 61 Tagen')

// TMDB: der Abstand eines Fehlschlags wächst, ein dringender bleibt wöchentlich, niemand fällt ganz heraus
const opt = { handIds: new Set<number>(), nurOhneEintrag: false, force: false, grenze: vorTagen(60), grenzeFehlschlag: vorTagen(7) }
const faellig = (e: object, dr: number[] = []) => faelligeTitel([{ id: 1 }], { 1: e }, { ...opt, dringend: new Set(dr) }).length === 1
for (const [n, tage] of [[1, 7], [2, 14], [3, 28], [4, 56], [5, 112], [20, 112]] as const) {
  assert.equal(faellig(miss(tage, n)), false, `${n}. Fehlschlag: nach genau ${tage} Tagen noch nicht`)
  assert.equal(faellig(miss(tage + 1, n)), true, `${n}. Fehlschlag: nach ${tage + 1} Tagen wieder`)
}
assert.equal(faellig(miss(8, 5), [1]), true, 'dringend: wöchentlich')
assert.equal(faellig({ ...miss(8, 5), suchfehler: true }), true, 'gescheiterte Suche: sofort wieder')
assert.equal(faellig(miss(6), [1]), false, 'dringend, aber nicht fällig: kommt nicht in die Liste')
assert.deepEqual(
  faelligeTitel([{ id: 1 }, { id: 2 }, { id: 3 }], { 1: miss(90), 2: miss(9), 3: miss(30) }, { ...opt, dringend: new Set([2]) }).map((t) => t.id),
  [2, 1, 3],
  'dringend vorn, der Rest nach Alter',
)

const zahl = (vorher: object | undefined, neu: object): number | undefined => nachAbruf<any>(vorher, neu, vorTagen(0)).fehlschlaege
const jetzt = vorTagen(0)
assert.equal(zahl(undefined, { miss: true }), undefined, 'der erste')
assert.equal(zahl(miss(7, 3), { miss: true }), 4)
assert.equal(zahl(miss(7, 3), { miss: true, suchfehler: true }), 3, 'Netzfehler zählt nicht')
assert.equal(zahl(miss(7, 3), { tmdbId: 5 }), undefined, 'Treffer beendet die Reihe')
const verworfen: Record<string, any> = { 1: { tmdbId: 5 }, 2: { tmdbId: 5 } }
streicheZuordnungen(verworfen, [1, 2], jetzt, new Map([[1, 3]]))
assert.deepEqual([verworfen[1].fehlschlaege, verworfen[2].fehlschlaege], [4, undefined], 'auch die verworfene Zuordnung zählt')

// Kitsu: Abstand 14 Tage, nur laufende, nur mit Lücke, vorn
const t = (id: number, extra: object) => ({ id, malId: id, episodes: 12, ...extra })
const kitsu = [t(1, {}), t(2, { jpStart: '2026-10-01' }), t(3, { jpStart: '2026-10-01' })]
const bestand = { 2: { k: 1, f: [], am: tagVor(14) }, 3: { k: 1, f: [], am: tagVor(13) } }
const kand = (luecke: (id: number) => boolean) => kitsuKandidaten(kitsu, bestand, luecke, false, HEUTE).map((x) => x.id)
assert.deepEqual(kand(() => true), [2, 1], 'Wiederholung vor den neuen, nach 13 Tagen noch nicht')
assert.deepEqual(kand(() => false), [], 'ohne Lücke keine Frage')

// aniSearch: Filme ab dem Vorjahr
const filme = [2024, 2025, 2026].map((jpYear) => ({ id: jpYear, format: 'MOVIE', jpYear }))
const q = (jahr: number) => titelWarteschlange(filme, { faellig: () => true, inReihe: new Set(), alle: false, jahr }).map((x) => x.id)
assert.deepEqual(q(2026), [2026, 2025])
assert.deepEqual(q(2027), [2026], 'am 1. Januar bleibt der Film vom Dezember')

console.log(`dringend-zuerst: 3 Abrufer, ${FAELLE.length + 4} Fälle „dringend“, Abstände, Kitsu und aniSearch-Auswahl`)
