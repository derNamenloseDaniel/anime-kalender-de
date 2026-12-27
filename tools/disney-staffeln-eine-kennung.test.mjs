/**
 * **Viele Disney+-Staffeln, eine Kennung: vom vollen Durchgang bis zur leeren Prüfliste** (27.12.2026, Die Simpsons).
 *
 * Nach einem vollen Durchgang stand „Die Simpsons“ wieder auf der Liste: Der Abholer legte 36 Staffeln übereinander, der Beleg sagte „Folgen
 * 1–25“, und 36 von 38 Staffeln waren offen. Hier laufen der echte Abholer (`fetch-pruefungen.ts`), die Wege je Staffel des Baus
 * (`verteileWege`) und der echte Listenbau (`extension-offene-disney.mjs`) in einer Wegwerf-Wurzel, mit Attrappe statt Netz und fester Uhr.
 *
 * Titel: -456 (Staffelgrößen wie im Bestand, 36 der 38 Staffeln bei Disney+, Beleg der falschen Übernahme, Meldungen schon abgehakt),
 * -900004 (wie Futurama: unsere Staffeln passen nicht zur Folgenzahl, TMDBs schon), -900002 (Halbfolgen, offene Meldungen), -900003 (Halbfolgen mit Ja und Nein in Staffel 1), 900010 (Anime mit einer Kennung, drei Staffeln).
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import yaml from 'js-yaml'

const repo = resolve(import.meta.dirname, '..')
const wurzel = mkdtempSync(join(tmpdir(), 'disney-staffeln-'))
process.env.AK_ROOT = wurzel
const { ladeHandbelege } = await import('../pipeline/lib/dub-confirmed.ts')
const { verteileWege } = await import('../pipeline/bau/cartoon-wege.ts')
const tsx = createRequire(join(repo, 'package.json')).resolve('tsx/cli')

const SIMPSONS = [13, 22, 24, 22, 22, 25, 25, 25, 25, 23, 22, 21, 22, 22, 22, 21, 22, 22, 20, 21, 23, 22, 22, 22, 22, 22, 22, 22, 21, 23, 22, 22, 22, 22, 18, 18, 15, 15]
const BEI_DISNEY = 36
const GEMESSEN = SIMPSONS.slice(0, BEI_DISNEY).reduce((n, f) => n + f, 0)
const url = (nr) => `https://www.disneyplus.com/browse/entity-0000000${nr}-0000-4000-8000-000000000000`
const SIMPSONS_URL = 'https://www.disneyplus.com/browse/entity-cac75c8f-a9e2-4d95-ac73-1cf1cc7b9568'
const cartoon = (id, titleDe, seite, folgen) => ({ id, titleDe, format: 'TV', jpYear: 1989, episodes: folgen.reduce((n, f) => n + f, 0), staffeln: folgen.map((f, i) => ({ nr: i + 1, folgen: f })), staffelnQuelle: 'justwatch', streams: [{ platform: 'disneyplus', url: seite }] })
const CARTOONS = [cartoon(-456, 'Die Simpsons', SIMPSONS_URL, SIMPSONS), cartoon(-900002, 'Halbfolgen', url(2), [50, 50]), cartoon(-900003, 'Gemischt', url(3), [50, 50, 20]), { ...cartoon(-900004, 'Zwei Quellen', url(4), [9, 30, 22]), episodes: 44 }]
const ANIME = { id: 900010, titleDe: 'Lange Reihe', format: 'TV', jpYear: 2007, episodes: 500, streams: [{ platform: 'disneyplus', url: url(1) }] }

let id = 1000
/** Eine Seite, wie die Erweiterung sie meldet, wenn die Staffelgrößen nicht sicher sind (`gesamt` und `davor` leer). */
const seite = (adresse, staffeln, mehr = () => ({})) => {
  const liste = JSON.stringify(staffeln.map(([seq, folgen]) => ({ seq, folgen, erste: 1, davor: null, gesamt: null })))
  return staffeln.flatMap(([staffel, folgen]) =>
    Array.from({ length: folgen }, (_, i) => ({ id: ++id, plattform: 'disneyplus', url: adresse, befund: 'dub', sprachen: '["de","en"]', titel: 'x', serientitel: 'x', folgen: null, folge_nr: i + 1, staffel, staffeln: liste, notiz: null, teil_von: null, teil_bis: null, titel_id: null, gemeldet_am: '2026-12-26T21:00:00.000Z', ...mehr(staffel, i + 1) })),
  )
}
const ABGEHAKT = seite(SIMPSONS_URL, SIMPSONS.slice(0, BEI_DISNEY).map((f, i) => [i + 1, f]), () => ({ titel_id: -456 }))
const HALB = seite(url(2), [[1, 25], [2, 24]])
const GEMISCHT = seite(url(3), [[1, 25], [3, 20]], (staffel, nr) => (staffel === 1 && nr > 10 ? { befund: 'kein_dub' } : {}))
const QUELLEN = seite(url(4), [[1, 9], [2, 20], [3, 15]])
const REIHE = seite(url(1), [[1, 53], [2, 59], [3, 54]])
const FALSCH = `- anilistId: -456\n  title: "Die Simpsons"\n  platform: disneyplus\n  url: ${SIMPSONS_URL}\n  dub: true\n  dubRanges:\n    - from: 1\n      to: 25\n      dub: true\n  checkedAt: '2026-12-26'\n  note: "Folgen 1–25 mit deutschem Ton"\n`

const schreibe = (pfad, inhalt) => {
  mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
  writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
}
const lies = (pfad) => JSON.parse(readFileSync(join(wurzel, pfad), 'utf8').replace(/^[^{[]*=\s*/, ''))
const spanne = (b) => [b.from, b.to, b.dub]

/** Die Attrappe gibt die offenen Meldungen heraus und unter `?alle=1` seitenweise auch die abgehakten; jeder Abruf wird vermerkt. */
const attrappe = (tag) => `
import { appendFileSync, readFileSync } from 'node:fs'
import { festeUhr } from ${JSON.stringify(pathToFileURL(join(repo, 'tools/feste-uhr.ts')).href)}
festeUhr('${tag}T10:00:00Z')
const lies = (n) => JSON.parse(readFileSync(${JSON.stringify(wurzel)} + '/' + n, 'utf8'))
globalThis.fetch = async (u) => {
  appendFileSync(${JSON.stringify(wurzel)} + '/abrufe.txt', String(u).split('/pruefung')[1] + '\\n')
  const nach = /alle=1&nach=(\\d+)/.exec(String(u))?.[1]
  if (nach === undefined) return new Response(JSON.stringify({ pruefungen: lies('offen.json') }))
  if (process.env.AK_STOERUNG) return new Response('', { status: 503 })
  const zeilen = lies('alle.json').filter((m) => m.id > Number(nach)).slice(0, 500)
  return new Response(JSON.stringify({ pruefungen: zeilen, weiter: zeilen.length === 500 ? zeilen[499].id : null }))
}
`

function starte(skript, tag, env = {}) {
  writeFileSync(join(wurzel, 'attrappe.mjs'), attrappe(tag))
  writeFileSync(join(wurzel, 'abrufe.txt'), '')
  rmSync(join(wurzel, 'data/cache'), { recursive: true, force: true })
  const r = spawnSync(process.execPath, [tsx, '--import', pathToFileURL(join(wurzel, 'attrappe.mjs')).href, join(repo, skript)], { cwd: repo, encoding: 'utf8', timeout: 120_000, env: { ...process.env, LAUF_TOKEN: 'test', GITHUB_ENV: '', AK_ROOT: wurzel, ...env } })
  assert.equal(r.status, 0, `${skript}: ${r.stderr.slice(-800)}`)
  return `${r.stdout}${r.stderr}`
}
const abrufe = () => readFileSync(join(wurzel, 'abrufe.txt'), 'utf8').trim().split('\n')
const abgehakt = () => {
  const ordner = join(wurzel, 'data', 'cache', 'quittung-offen', 'pruefungen-abhaken.json')
  return existsSync(ordner) ? JSON.parse(readFileSync(ordner, 'utf8')) : []
}
const beleg = (kennung) => ladeHandbelege().find((b) => b.anilistId === kennung)

/** Wie der Bau: Der verschmolzene Beleg kommt an den Weg, `verteileWege` macht daraus einen Weg je Staffel. */
function baue() {
  const titel = structuredClone(CARTOONS)
  for (const t of titel) {
    const b = beleg(t.id)
    if (b?.dub !== undefined) Object.assign(t.streams[0], { dub: b.dub, dubRanges: b.dubRanges?.map((r) => ({ from: r.from, to: r.to, dub: r.dub })) })
  }
  verteileWege(titel, {}, new Set([-900004]))
  schreibe('public/data/cartoons.json', titel)
}
/** Die offenen Staffeln je Titel auf der Disney+-Liste am Tag `tag`. */
function offeneStaffeln(tag) {
  baue()
  starte('tools/extension-offene-disney.mjs', tag)
  return Object.fromEntries(Object.values(lies('extension/offene-disney.js')).map((e) => [e.titel, e.staffeln.filter((s) => s.offen).map((s) => s.nr)]))
}

try {
  schreibe('public/data/titles.json', [ANIME])
  schreibe('public/data/cartoons.json', CARTOONS)
  schreibe('public/data/franchises.json', {})
  schreibe('public/data/releases.json', [])
  schreibe('data/pruefliste-regeln.json', { erweitert: true })
  schreibe('data/dub-confirmed.yaml', FALSCH)
  schreibe('daniel-zum-abarbeiten/listen/leer', '')
  schreibe('data/curated/leer', '')
  schreibe('extension/leer', '')
  schreibe('alle.json', [...ABGEHAKT, ...HALB, ...GEMISCHT, ...QUELLEN, ...REIHE])
  schreibe(join('data', 'cartoons.json'), { '-900004': { staffeln: [9, 20, 15].map((folgen, i) => ({ nr: i + 1, folgen })) } })
  schreibe('offen.json', [...HALB, ...GEMISCHT, ...QUELLEN, ...REIHE])

  /* Der volle Durchgang selbst, ohne Vorgeschichte: Vor dem 27.12.2026 blieb davon „Folgen 1–25“. */
  schreibe('data/dub-confirmed.yaml', '# leer\n')
  schreibe('offen.json', ABGEHAKT)
  starte('pipeline/fetch-pruefungen.ts', '2026-12-26')
  assert.deepEqual(beleg(-456).dubRanges.map(spanne), [[1, GEMESSEN, true]], 'voller Durchgang: jede Staffel zählt für sich')
  assert.equal(abgehakt().length, ABGEHAKT.length, 'alle Meldungen angekommen')
  schreibe('data/dub-confirmed.yaml', FALSCH)

  assert.equal(offeneStaffeln('2026-12-27')['Die Simpsons'].length, 36, 'Ausgangslage wie gemessen: 36 von 38 Staffeln offen')

  /* Störung beim Nachlesen: Der Rest läuft weiter, der falsche Beleg bleibt für den nächsten Lauf. */
  schreibe('offen.json', [])
  const gestoert = starte('pipeline/fetch-pruefungen.ts', '2026-12-27', { AK_STOERUNG: '1' })
  assert.match(gestoert, /Meldungen nachlesen: Briefkasten antwortet nicht — -456 bleiben/)
  assert.deepEqual(beleg(-456).dubRanges.map(spanne), [[1, 25, true]])

  schreibe('offen.json', [...HALB, ...GEMISCHT, ...QUELLEN, ...REIHE])
  const lauf = starte('pipeline/fetch-pruefungen.ts', '2026-12-27')
  assert.match(lauf, new RegExp(`Meldungen nachlesen: ${ABGEHAKT.length} schon abgehakte Meldungen zu -456`))
  assert.deepEqual(abrufe().length, 3, `offene, dann zwei Seiten des Auszugs: ${abrufe().join(' ')}`)

  assert.deepEqual(beleg(-456).dubRanges.map(spanne), [[1, GEMESSEN, true]], 'Simpsons: 36 gemessene Staffeln, durchgezählt; Staffel 37 und 38 nicht behauptet')
  assert.deepEqual(beleg(-456).staffelnGemessen, Array.from({ length: BEI_DISNEY }, (_, i) => i + 1))
  assert.deepEqual(beleg(-900002).dubRanges.map(spanne), [[1, 25, true], [51, 74, true]], 'Halbfolgen: je Staffel nur die gemessenen Nummern')
  assert.deepEqual(beleg(-900003).dubRanges.map(spanne), [[101, 120, true]], 'Ja und Nein bei fremder Zählung: Staffel 1 wird nicht behauptet')
  assert.deepEqual(beleg(-900004).dubRanges ?? beleg(-900004).note.slice(0, 11), 'Folgen 1–44', 'widersprechen sich die Quellen, zählt der Schnitt, der zur Folgenzahl passt')
  assert.deepEqual(beleg(900010).dubRanges.map(spanne), [[1, 53, true]], 'Anime: Staffel 2 und 3 werden nicht über Staffel 1 gelegt')

  /* Abgehakt wird je Meldung: Was keine Staffel fand, bleibt mit Grund liegen; Nachgelesenes geht nicht noch einmal an den Worker. */
  const bleibt = [...GEMISCHT.filter((m) => m.staffel === 1), ...REIHE.filter((m) => m.staffel !== 1)].map((m) => m.id)
  const offeneIds = [...HALB, ...GEMISCHT, ...QUELLEN, ...REIHE].map((m) => m.id)
  assert.deepEqual(abgehakt().sort((a, b) => a - b), offeneIds.filter((x) => !bleibt.includes(x)))
  assert.deepEqual(Object.values(lies(join('data', 'meldungen-liegen.json')).liegt).flat().sort((a, b) => a - b), bleibt, 'jede liegende Meldung hat einen Grund')

  const nachher = offeneStaffeln('2026-12-27')
  assert.deepEqual(nachher, { 'Die Simpsons': [], Halbfolgen: [], Gemischt: [], 'Zwei Quellen': [], 'Lange Reihe': [1] }, 'gemeldete Staffeln bleiben zu, die übrigen warten auf die Frist')

  /* Es endet von selbst, und eine Wiederholung ändert nichts. */
  schreibe('offen.json', [])
  const vorher = readFileSync(join(wurzel, 'data/dub-confirmed.yaml'), 'utf8')
  starte('pipeline/fetch-pruefungen.ts', '2026-12-28')
  assert.deepEqual(abrufe(), [''], 'kein zweites Nachlesen')
  assert.equal(readFileSync(join(wurzel, 'data/dub-confirmed.yaml'), 'utf8'), vorher)

  /* Nach 180 Tagen sind die zwei Staffeln wieder offen, die Disney+ nicht führte; derselbe Durchgang schließt sie erneut. */
  assert.deepEqual(offeneStaffeln('2027-06-23')['Die Simpsons'], [], 'Tag 179: noch zu')
  assert.deepEqual(offeneStaffeln('2027-06-24')['Die Simpsons'], [37, 38], 'Tag 180: nur die nicht gefundenen')
  const neu = ABGEHAKT.map((m) => ({ ...m, id: m.id + 100_000, sprachen: null, gemeldet_am: '2027-06-24T21:00:00.000Z' }))
  schreibe('offen.json', neu)
  starte('pipeline/fetch-pruefungen.ts', '2027-06-25')
  assert.deepEqual(offeneStaffeln('2027-06-25')['Die Simpsons'], [], 'dieselbe Meldung schließt den Rest wieder')
  const zeilen = yaml.load(readFileSync(join(wurzel, 'data/dub-confirmed.yaml'), 'utf8')).filter((b) => b.anilistId === -456)
  assert.deepEqual(zeilen.map((b) => b.checkedAt), ['2026-12-26', '2027-06-24'], 'das Datum rückt vor, kein dritter Beleg')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('disney-staffeln-eine-kennung.test: Abholer, Wege je Staffel und Prüfliste grün.')
