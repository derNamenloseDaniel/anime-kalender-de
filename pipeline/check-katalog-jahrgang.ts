/**
 * Zusicherung (25.12.2026): Der Wochenlauf des AniList-Katalogs hält das Vorjahr nur bis Ende Februar offen (Herbstserien laufen über Neujahr), holt es im
 * ersten Lauf ab März noch einmal ganz und fragt es danach nie wieder ab. Ein schon abgehakter Jahrgang wird bis zum Jahresende nicht neu geöffnet.
 * Erst die Entscheidung an den Grenztagen, dann `fetch-anilist-katalog.ts` als Prozess: Wegwerf-Wurzel (`AK_ROOT`), gestellte Uhr im Kind
 * (`tools/uhr-versatz.cjs`), AniList als Attrappe ohne Netz und ohne Wartezeit. Aufruf: `tsx pipeline/check-katalog-jahrgang.ts`
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { offeneJahrgaenge, planeKatalogLauf } from './lib/katalog-plan.ts'

const plan = (heute: string, frischGewuenscht = false) => planeKatalogLauf({ vorhanden: { relFassung: 'x', fertigeJahre: [] }, frischGewuenscht, relFassung: 'x', heute, abJahr: 2020, frischSeiten: 10 })
// [Tag des Laufs, letzter Jahrgang, der danach fertig ist]
const GRENZTAGE: [string, number][] = [
  ['2026-12-31', 2025],
  ['2027-01-01', 2025],
  ['2027-02-28', 2025],
  ['2027-03-01', 2026],
  ['2027-12-31', 2026],
  ['2028-02-29', 2026],
  ['2028-03-01', 2027],
]
for (const [tag, bis] of GRENZTAGE) assert.deepEqual([plan(tag).fertigBis, plan(tag, true).fertigBis], [bis, bis], `Lauf am ${tag}`)
assert.equal(plan('2027-01-01', true).ersteJahr, 2027, 'der Frischlauf beginnt im laufenden Jahr')

const FERTIG = [2020, 2021, 2023]
assert.deepEqual(offeneJahrgaenge({ ersteJahr: 2020, fertig: FERTIG, fertigBis: 2023 }, 2025), [2022, 2024, 2025], 'eine Lücke wird nachgeholt')
assert.deepEqual(offeneJahrgaenge({ ersteJahr: 2020, fertig: FERTIG, fertigBis: 2022 }, 2025), [2022, 2023, 2024, 2025], 'abgehakt gilt nur bis `fertigBis`')
assert.deepEqual(offeneJahrgaenge({ ersteJahr: 2025, fertig: FERTIG, fertigBis: 2023 }, 2025), [2025])

const repo = fileURLToPath(new URL('..', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'katalog-jahrgang-'))
const protokoll = join(wurzel, 'abfragen.jsonl')
/** AniList antwortet mit einem Titel je Seite; jeder Jahrgang hat zwei Seiten. */
const ATTRAPPE = `
const { appendFileSync } = require('node:fs')
const warte = globalThis.setTimeout
globalThis.setTimeout = (f, _ms, ...rest) => warte(f, 0, ...rest)
globalThis.fetch = async (_adresse, anfrage) => {
  const v = JSON.parse(anfrage.body).variables
  appendFileSync(process.env.PROTOKOLL, JSON.stringify(v) + String.fromCharCode(10))
  const jahr = v.von === undefined ? 2000 : Math.floor(v.bis / 10000) - 1
  const medium = { id: jahr * 10 + v.p, title: {}, format: 'TV', genres: [], coverImage: {}, startDate: { year: jahr, month: 1, day: 1 } }
  return Response.json({ data: { Page: { pageInfo: { hasNextPage: v.von !== undefined && v.p === 1 }, media: [medium] } } })
}
`

/** Ein Lauf am Mittag dieses Tages (ohne `args` der Wochenlauf): die abgefragten Jahrgänge, je Seite einmal, und die danach abgehakten. */
function lauf(tag: string, ...args: string[]): { gefragt: number[]; fertig: number[]; relFassung?: string } {
  writeFileSync(protokoll, '')
  const versatz = Date.parse(`${tag}T12:00:00Z`) - Date.now() // uhr-echt: der Versatz des Kindes zählt ab dem echten Jetzt
  const r = spawnSync(process.execPath, ['--require', join(repo, 'tools/uhr-versatz.cjs'), '--require', join(wurzel, 'attrappe.cjs'), '--import', 'tsx', join(repo, 'pipeline/fetch-anilist-katalog.ts'), ...args], {
    cwd: repo,
    encoding: 'utf8',
    timeout: 120_000,
    windowsHide: true,
    env: { ...process.env, AK_ROOT: wurzel, PROTOKOLL: protokoll, UHR_VERSATZ_MS: String(versatz) },
  })
  assert.equal(r.status, 0, `Lauf am ${tag}: ${r.stdout}${r.stderr}`)
  const abfragen = readFileSync(protokoll, 'utf8').trim().split('\n').map((z) => JSON.parse(z) as { bis?: number })
  const { fertigeJahre, relFassung } = JSON.parse(readFileSync(join(wurzel, 'data/cache/anilist-katalog.json'), 'utf8')) as { fertigeJahre: number[]; relFassung?: string }
  return { gefragt: abfragen.flatMap((v) => (v.bis === undefined ? [] : [v.bis / 10_000 - 1])), fertig: fertigeJahre, relFassung }
}

const jeZweiSeiten = (...jahre: number[]): number[] => jahre.flatMap((j) => [j, j])
try {
  writeFileSync(join(wurzel, 'attrappe.cjs'), ATTRAPPE)
  const erster = lauf('2026-12-21')
  assert.equal(erster.fertig.at(-1), 2025, 'erster Lauf: alles bis 2025 geholt und abgehakt')
  assert.ok(erster.relFassung, 'der Fingerabdruck steht im Cache')
  const FOLGE: [string, number[], number][] = [
    ['2026-12-28', jeZweiSeiten(2026, 2027, 2028, 2029), 2025],
    ['2027-01-04', jeZweiSeiten(2026, 2027, 2028, 2029, 2030), 2025],
    ['2027-02-22', jeZweiSeiten(2026, 2027, 2028, 2029, 2030), 2025],
    ['2027-03-01', jeZweiSeiten(2026, 2027, 2028, 2029, 2030), 2026],
    ['2027-03-08', jeZweiSeiten(2027, 2028, 2029, 2030), 2026],
  ]
  for (const [tag, jahre, fertigBis] of FOLGE) {
    const { gefragt, fertig } = lauf(tag)
    assert.deepEqual([gefragt, fertig.at(-1)], [jahre, fertigBis], `Wochenlauf am ${tag}`)
  }
  assert.deepEqual(lauf('2027-03-09', '--frisch').gefragt, jeZweiSeiten(2027, 2028, 2029, 2030), 'der tägliche Frischlauf fragt nie das Vorjahr')
  assert.deepEqual(lauf('2027-01-05', '--frisch').gefragt, jeZweiSeiten(2027, 2028, 2029, 2030), 'auch im Januar nicht')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(`Katalog-Jahrgänge: ${GRENZTAGE.length} Grenztage, 6 Wochenläufe, der Jahrgang 2026 wird im März genau einmal ganz geholt und dann abgehakt`)
console.log('VERSTÖSSE: 0')
