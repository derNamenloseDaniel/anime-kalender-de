/**
 * Reihenfolge der aniSearch-Folgenlisten (`pipeline/lib/anisearch-folgen-faellig.ts`, N191): Ein junger Titel ohne Folgentitel bleibt über Neujahr im
 * Drei-Tage-Takt und steht vor den veralteten Listen, sonst verbraucht deren Rückstand das Budget. Erst die Regel mit festen Tagen, dann der Abrufer als Prozess in
 * einer Wegwerf-Wurzel mit gestellter Uhr und einer Attrappe statt des Netzes. Aufruf: `node --import tsx tools/anisearch-folgen-takt.test.ts`
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { folgenRang, folgenReihe } from '../pipeline/lib/anisearch-folgen-faellig.ts'

type Titel = Parameters<typeof folgenRang>[1]
const mittag = (tag: string) => new Date(`${tag}T12:00:00Z`)
const vorTagen = (tag: string, n: number) => new Date(mittag(tag).getTime() - n * 86_400_000).toISOString()
const HERBST: Titel = { jpYear: 2026, jpSeason: 'FALL' }
const ohneTitel = [{ nr: 1, de: 'Eins' }, { nr: 2 }]
const rang = (t: Titel, tag: string, alter = 10, folgen: { nr: number; de?: string }[] = ohneTitel) => folgenRang({ folgen, geholtAm: vorTagen(tag, alter) }, t, mittag(tag), 90)

// [Titel, Tag, Rang, was der Fall trennt]
const FAELLE: [Titel, string, number | undefined, string][] = [
  [HERBST, '2026-12-31', 1, 'Herbst an Silvester'],
  [HERBST, '2027-01-01', 1, 'Herbst an Neujahr: bis 28.12.2026 nicht mehr fällig'],
  [HERBST, '2027-03-30', 1, '180 Tage nach dem Start'],
  [HERBST, '2027-03-31', undefined, '181 Tage nach dem Start'],
  [{ ...HERBST, jpEnd: '2027-03-31' }, '2027-03-31', 1, 'läuft noch, am letzten Tag'],
  [{ ...HERBST, jpEnd: '2027-03-30' }, '2027-03-31', undefined, 'gestern zu Ende'],
  [{ jpYear: 1999, jpSeason: 'FALL', jpEnd: '2027-06-30' }, '2027-01-01', 1, 'alte Serie, die noch läuft'],
  [{ jpYear: 2026, jpSeason: 'WINTER', jpEnd: '2026-03-20' }, '2026-12-28', undefined, 'Winter 2026 ist im Dezember nicht mehr jung'],
  [{ jpYear: 2027, jpSeason: 'SPRING' }, '2027-01-01', 1, 'startet erst'],
  [{ jpYear: 2026 }, '2027-01-01', 1, 'ohne Saison zählt das Jahresende'],
  [{ jpYear: 2025 }, '2027-01-01', undefined, 'ohne Saison, vorletztes Jahr'],
  [{}, '2027-01-01', undefined, 'ohne Jahr'],
]
for (const [t, tag, soll, was] of FAELLE) assert.equal(rang(t, tag), soll, was)
assert.equal(rang(HERBST, '2027-01-01', 3), undefined, 'vor genau drei Tagen geholt: noch nicht')
assert.equal(rang(HERBST, '2027-01-01', 4), 1, 'vor vier Tagen geholt')
assert.equal(rang(HERBST, '2027-01-01', 10, [{ nr: 1, de: 'Eins' }]), undefined, 'alle Folgentitel da')
assert.equal(rang(HERBST, '2027-01-01', 91, [{ nr: 1, de: 'Eins' }]), 2, 'alle Folgentitel da, aber veraltet')
assert.equal(rang(HERBST, '2027-01-01', 91), 1, 'veraltet und ohne Titel: der höhere Rang')
assert.equal(folgenRang(undefined, {}, mittag('2027-01-01'), 90), 0, 'ohne Liste')

const NEUJAHR = '2027-01-01'
const weg = [{ platform: 'netflix', url: 'https://www.netflix.com/title/1' }] as never
const alt = { folgen: [{ nr: 1, de: 'Eins' }], geholtAm: vorTagen(NEUJAHR, 100) }
const wartet = { folgen: ohneTitel, geholtAm: vorTagen(NEUJAHR, 39) }
const BESTAND = { 11: alt, 12: alt, 13: wartet, 14: { ...alt, geholtAm: vorTagen(NEUJAHR, 5) }, 16: wartet }
const LISTE = [
  { asId: 16, t: { ...HERBST, id: 900016 } },
  { asId: 11, t: { jpYear: 2010, streams: weg, id: 900011 } },
  { asId: 12, t: { jpYear: 2011, streams: weg, id: 900012 } },
  { asId: 13, t: { ...HERBST, streams: weg, id: 900013 } },
  { asId: 14, t: { jpYear: 2012, streams: weg, id: 900014 } },
  { asId: 15, t: { jpYear: 2013, streams: weg, id: 900015 } },
]
const reihe = (limit: number) => folgenReihe(LISTE, BESTAND, mittag(NEUJAHR), 90, limit).map((x) => x.asId)
assert.deepEqual(reihe(9), [15, 13, 11, 12, 16], 'fehlend, wartend, veraltet; ohne Verweis dahinter; frisch gar nicht')
assert.deepEqual(reihe(2), [15, 13], 'der Rückstand verdrängt den wartenden Titel nicht')

// Der Abrufer selbst: dieselbe Reihe, gelesen an den gefragten Adressen
const repo = fileURLToPath(new URL('..', import.meta.url))
const wurzel = mkdtempSync(join(tmpdir(), 'folgen-takt-'))
const lege = (name: string[], inhalt: unknown) => writeFileSync(join(wurzel, ...name), JSON.stringify(inhalt))
const ATTRAPPE = `
const { appendFileSync } = require('node:fs')
const warte = globalThis.setTimeout
globalThis.setTimeout = (f, _ms, ...rest) => warte(f, 0, ...rest)
globalThis.fetch = async (adresse) => {
  appendFileSync(process.env.PROTOKOLL, String(adresse) + String.fromCharCode(10))
  return new Response('', { status: 404 })
}
`
try {
  mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
  mkdirSync(join(wurzel, 'data'))
  lege(['public', 'data', 'titles.json'], LISTE.map((x) => x.t))
  lege(['data', 'anisearch.json'], Object.fromEntries(LISTE.map((x) => [x.t.id, { anisearchId: x.asId }])))
  lege(['data', 'anisearch-folgen.json'], BESTAND)
  writeFileSync(join(wurzel, 'attrappe.cjs'), ATTRAPPE)
  const protokoll = join(wurzel, 'protokoll.txt')
  const versatz = mittag(NEUJAHR).getTime() - Date.now() // uhr-echt: der Versatz des Kindes zählt ab dem echten Jetzt
  const r = spawnSync(process.execPath, ['--require', join(repo, 'tools/uhr-versatz.cjs'), '--require', join(wurzel, 'attrappe.cjs'), '--import', import.meta.resolve('tsx'), join(repo, 'pipeline/fetch-anisearch-folgen.ts'), '--limit', '3'], {
    cwd: wurzel,
    encoding: 'utf8',
    timeout: 60_000,
    windowsHide: true,
    env: { ...process.env, AK_ROOT: wurzel, PROTOKOLL: protokoll, UHR_VERSATZ_MS: String(versatz) },
  })
  assert.equal(r.status, 0, `${r.stdout}${r.stderr}`)
  const gefragt = [...readFileSync(protokoll, 'utf8').matchAll(/anime\/(\d+)\/episodes/g)].map((m) => Number(m[1]))
  assert.deepEqual(gefragt, [15, 13, 11], 'der Abrufer nimmt die Reihe und hält das Budget')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(`anisearch-folgen-takt: ${FAELLE.length} Tage und Titel, Reihenfolge, Abrufer am ${NEUJAHR}`)
