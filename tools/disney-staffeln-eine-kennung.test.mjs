/**
 * **Viele Disney+-Staffeln, eine Kennung: vom vollen Durchgang bis zur leeren Prüfliste** (27.12.2026, Die Simpsons).
 *
 * Nach einem vollen Durchgang stand „Die Simpsons“ wieder auf der Liste: Der Abholer legte 36 Staffeln übereinander, der Beleg sagte „Folgen
 * 1–25“, und 36 von 38 Staffeln waren offen. Hier laufen der echte Abholer (`fetch-pruefungen.ts`), die Wege je Staffel des Baus
 * (`verteileWege`) und der echte Listenbau (`extension-offene-disney.mjs`) in einer Wegwerf-Wurzel, mit Attrappe statt Netz und fester Uhr.
 *
 * Titel: -456 (Staffelgrößen wie im Bestand, 36 der 38 Staffeln bei Disney+, Beleg der falschen Übernahme, Meldungen schon abgehakt),
 * -900004 (wie Futurama: unsere Staffeln passen nicht zur Folgenzahl, TMDBs schon), -900002 (Halbfolgen, offene Meldungen), -900003 (Halbfolgen mit Ja und Nein in Staffel 1), -900005 (nur Ja und Nein bei fremder Zählung), -900006 und -900007 (Netflix, je Staffel ein
 * Weg: 20 von 20 Folgen, und eine einzige Netflix-Staffel mit 20 von 40), 900010 (Anime mit einer Kennung, drei Staffeln), 900011 und 900012 (Anime, noch nichts zu prüfen).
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
const netflix = (nr) => ({ platform: 'netflix', url: `https://www.netflix.com/title/8000000${nr}` })
const SIMPSONS_URL = 'https://www.disneyplus.com/browse/entity-cac75c8f-a9e2-4d95-ac73-1cf1cc7b9568'
const cartoon = (id, titleDe, seite, folgen) => ({ id, titleDe, format: 'TV', jpYear: 1989, episodes: folgen.reduce((n, f) => n + f, 0), staffeln: folgen.map((f, i) => ({ nr: i + 1, folgen: f })), staffelnQuelle: 'justwatch', streams: [{ platform: 'disneyplus', url: seite }] })
const CARTOONS = [cartoon(-456, 'Die Simpsons', SIMPSONS_URL, SIMPSONS), cartoon(-900002, 'Halbfolgen', url(2), [50, 50]), cartoon(-900003, 'Gemischt', url(3), [50, 50, 20]), { ...cartoon(-900004, 'Zwei Quellen', url(4), [9, 30, 22]), episodes: 44 }, cartoon(-900005, 'Nur gemischt', url(5), [50, 50]), ...[[-900006, 'Netflix passt', 6, 20], [-900007, 'Netflix halb', 7, 40]].map(([id, name, nr, episodes]) => ({ ...cartoon(id, name, '', [10, 10]), episodes, streams: [netflix(nr), netflix(nr)] }))]
const anime = (id, titleDe, seite, mehr = {}) => ({ id, titleDe, format: 'TV', jpYear: 2007, episodes: 500, streams: [{ platform: 'disneyplus', url: seite, ...mehr }] })
const ANIMES = [anime(900010, 'Lange Reihe', url(1)), anime(900011, 'Startet erst', url(8)), anime(900012, 'Belegt am Weg', url(9), { dubRanges: [{ from: 1, to: 2, dub: true }] })]
const woechentlich = (titleId, firstEpisodeDate) => ({ titleId, platform: 'disneyplus', releaseType: 'weekly', schedule: { firstEpisodeDate, time: '19:00', episodeCount: 12 } })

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
const QUELLEN = seite(url(4), [[1, 9], [2, 20]])
const NUR_GEMISCHT = seite(url(5), [[1, 25]], (_, nr) => (nr > 10 ? { befund: 'kein_dub' } : {}))
const AM_NETFLIX = [[6, [[1, 10], [2, 10]]], [7, [[1, 20]]]].flatMap(([nr, staffeln]) => seite(netflix(nr).url, staffeln, () => ({ plattform: 'netflix' })))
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
globalThis.fetch = async (u, o) => {
  appendFileSync(${JSON.stringify(wurzel)} + '/abrufe.txt', String(u).split('/pruefung')[1] + ' ' + o?.headers?.Authorization + '\\n')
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
  schreibe('public/data/titles.json', ANIMES)
  schreibe('public/data/cartoons.json', CARTOONS)
  schreibe('public/data/franchises.json', {})
  schreibe('public/data/releases.json', [woechentlich(900011, '2028-01-07'), woechentlich(900012, '2026-12-18')])
  schreibe('data/pruefliste-regeln.json', { erweitert: true })
  schreibe('data/dub-confirmed.yaml', FALSCH)
  schreibe('daniel-zum-abarbeiten/listen/leer', '')
  schreibe('data/curated/leer', '')
  schreibe('extension/leer', '')
  schreibe('alle.json', [...ABGEHAKT, ...HALB])
  schreibe('offen.json', [...HALB, ...GEMISCHT, ...QUELLEN, ...NUR_GEMISCHT, ...AM_NETFLIX, ...REIHE])

  /* Der volle Durchgang selbst, ohne Vorgeschichte: Vor dem 27.12.2026 blieb davon „Folgen 1–25“. */
  schreibe('data/dub-confirmed.yaml', '# leer\n')
  schreibe('offen.json', [...ABGEHAKT, ...HALB, ...QUELLEN])
  /* Wie nach einem Bau: je Staffel ein Weg auf dieselbe Seite. */
  schreibe('public/data/cartoons.json', CARTOONS.map((t) => (t.id === -900002 ? { ...t, streams: [...t.streams, ...t.streams] } : t)))
  starte('pipeline/fetch-pruefungen.ts', '2026-12-26')
  assert.deepEqual(beleg(-456).dubRanges.map(spanne), [[1, GEMESSEN, true]], 'voller Durchgang: jede Staffel zählt für sich')
  assert.deepEqual(beleg(-900002).dubRanges.map(spanne), [[1, 25, true], [51, 74, true]], 'auch mit einem Weg je Staffel und fremder Folgensumme')
  assert.equal(beleg(-900004), undefined, '29 Folgen gegen unsere 44 und kein passender Schnitt: kein Beleg ohne Versatz')
  assert.equal(abgehakt().length, ABGEHAKT.length + HALB.length, 'was angekommen ist, ist abgehakt; ohne Schnitt bleibt die Seite offen')
  schreibe(join('data', 'cartoons.json'), { '-900004': { staffeln: [9, 20, 15].map((folgen, i) => ({ nr: i + 1, folgen })) } })
  schreibe('data/dub-confirmed.yaml', FALSCH)

  assert.equal(offeneStaffeln('2026-12-27')['Die Simpsons'].length, 36, 'Ausgangslage wie gemessen: 36 von 38 Staffeln offen')

  /* Störung beim Nachlesen: Der Rest läuft weiter, der falsche Beleg bleibt für den nächsten Lauf. */
  schreibe('offen.json', [])
  const gestoert = starte('pipeline/fetch-pruefungen.ts', '2026-12-27', { AK_STOERUNG: '1' })
  assert.match(gestoert, /Meldungen nachlesen: Briefkasten antwortet nicht — -456 bleiben/)
  assert.deepEqual(beleg(-456).dubRanges.map(spanne), [[1, 25, true]])

  schreibe('offen.json', [...HALB, ...GEMISCHT, ...QUELLEN, ...NUR_GEMISCHT, ...AM_NETFLIX, ...REIHE])
  const lauf = starte('pipeline/fetch-pruefungen.ts', '2026-12-27')
  assert.match(lauf, new RegExp(`Meldungen nachlesen: ${ABGEHAKT.length} schon abgehakte Meldungen zu -456`))
  assert.deepEqual(abrufe(), ['Bearer test', '?alle=1&nach=0 Bearer test', `?alle=1&nach=${ABGEHAKT[499].id} Bearer test`], 'die offenen, dann zwei Seiten des Auszugs')
  assert.match(readFileSync(join(wurzel, 'data/dub-confirmed.yaml'), 'utf8'), /\n {2}staffelnGemessen: \[1, 2, 3, /)

  assert.deepEqual(beleg(-456).dubRanges.map(spanne), [[1, GEMESSEN, true]], 'Simpsons: 36 gemessene Staffeln, durchgezählt; Staffel 37 und 38 nicht behauptet')
  assert.deepEqual(beleg(-456).staffelnGemessen, Array.from({ length: BEI_DISNEY }, (_, i) => i + 1))
  assert.deepEqual(beleg(-900002).dubRanges.map(spanne), [[1, 25, true], [51, 74, true]], 'Halbfolgen: je Staffel nur die gemessenen Nummern')
  assert.deepEqual(beleg(-900003).dubRanges.map(spanne), [[101, 120, true]], 'Ja und Nein bei fremder Zählung: Staffel 1 wird nicht behauptet')
  assert.deepEqual(beleg(-900004).dubRanges.map(spanne), [[1, 29, true]], 'widersprechen sich die Quellen, zählt der Schnitt, der zur Folgenzahl passt')
  assert.equal(beleg(-900005), undefined, 'nichts zuzuordnen: kein Beleg')
  assert.equal(beleg(-900007), undefined, 'Netflix, Summe 20 von 40: der übliche Weg lässt liegen')
  assert.deepEqual(beleg(-900006).dubRanges.map(spanne), [[1, 20, true]], 'Netflix, Summe geht auf: unverändert')
  assert.deepEqual(beleg(900010).dubRanges.map(spanne), [[1, 53, true]], 'Anime: Staffel 2 und 3 werden nicht über Staffel 1 gelegt')

  /* Abgehakt wird je Meldung: Was keine Staffel fand, bleibt mit Grund liegen; Nachgelesenes geht nicht noch einmal an den Worker. */
  const bleibt = [...GEMISCHT.filter((m) => m.staffel === 1), ...NUR_GEMISCHT, ...AM_NETFLIX.slice(20), ...REIHE.filter((m) => m.staffel !== 1)].map((m) => m.id)
  const offeneIds = [...HALB, ...GEMISCHT, ...QUELLEN, ...NUR_GEMISCHT, ...AM_NETFLIX, ...REIHE].map((m) => m.id)
  assert.deepEqual(abgehakt().sort((a, b) => a - b), offeneIds.filter((x) => !bleibt.includes(x)))
  assert.deepEqual(Object.values(lies(join('data', 'meldungen-liegen.json')).liegt).flat().sort((a, b) => a - b), bleibt, 'jede liegende Meldung hat einen Grund')

  const nachher = offeneStaffeln('2026-12-27')
  assert.deepEqual(nachher, { 'Die Simpsons': [], Halbfolgen: [], Gemischt: [], 'Zwei Quellen': [], 'Nur gemischt': [1], 'Lange Reihe': [1], 'Startet erst': [], 'Belegt am Weg': [] }, 'gemeldete Staffeln bleiben zu, die übrigen warten auf die Frist')

  assert.ok(Object.values(lies('extension/offene-disney.js')).every((e) => e.url.startsWith('https://www.disneyplus.com/browse/entity-')), 'jeder Eintrag trägt seine Adresse')

  /* Es endet von selbst, und eine Wiederholung ändert nichts. */
  schreibe('offen.json', [])
  const vorher = readFileSync(join(wurzel, 'data/dub-confirmed.yaml'), 'utf8')
  starte('pipeline/fetch-pruefungen.ts', '2026-12-28')
  assert.deepEqual(abrufe(), ['Bearer test'], 'kein zweites Nachlesen')
  assert.equal(readFileSync(join(wurzel, 'data/dub-confirmed.yaml'), 'utf8'), vorher)

  /* Nach 180 Tagen sind die zwei Staffeln wieder offen, die Disney+ nicht führte; derselbe Durchgang schließt sie erneut. */
  assert.deepEqual(offeneStaffeln('2027-06-23')['Die Simpsons'], [], 'Tag 179: noch zu')
  assert.deepEqual(offeneStaffeln('2027-06-24')['Die Simpsons'], [37, 38], 'Tag 180: nur die nicht gefundenen')
  const neu = ABGEHAKT.map((m) => ({ ...m, id: m.id + 100_000, gemeldet_am: '2027-06-24T21:00:00.000Z' }))
  schreibe('offen.json', neu)
  starte('pipeline/fetch-pruefungen.ts', '2027-06-25')
  assert.deepEqual(offeneStaffeln('2027-06-25')['Die Simpsons'], [], 'dieselbe Meldung schließt den Rest wieder')
  const zeilen = yaml.load(readFileSync(join(wurzel, 'data/dub-confirmed.yaml'), 'utf8')).filter((b) => b.anilistId === -456)
  assert.deepEqual(zeilen.map((b) => b.checkedAt), ['2026-12-26', '2027-06-24'], 'das Datum rückt vor, kein dritter Beleg')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('disney-staffeln-eine-kennung.test: Abholer, Wege je Staffel und Prüfliste grün.')
