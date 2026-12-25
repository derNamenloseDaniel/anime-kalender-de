// Zusicherung: Eine Adresse mit 5xx (oder unklar) ist beim nächsten Link-Lauf wieder fällig, 404/200/403/Netzfehler erst nach 30 Tagen.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { istFaellig, UNKLAR_FRIST_TAGE, unklarGrenze } from '../pipeline/lib/link-befund.ts'
import { UNKLAR_JE_LAUF, waehleArbeit } from '../pipeline/lib/link-check-gesundheit.ts'

/* --- Regel, Werte fest: Stichtag 2026-10-01, Befund vom 2026-10-20 (frisch) bzw. 2026-08-01 (alt) --- */
const GRENZE = '2026-10-01'
const FRISCH = '2026-10-20'
const ALT = '2026-08-01'
const tabelle: [string, unknown, boolean][] = [
  ['500', 500, true], ['503', 503, true], ['599', 599, true], ['499', 499, false],
  ['404', 404, false], ['200', 200, false], ['403', 403, false], ['429', 429, false],
  ['region', 'region', false], ['timeout', 'timeout', false], ['fehler', 'fehler', false],
]
for (const [name, status, soll] of tabelle) {
  assert.equal(istFaellig({ status: status as number, geprueftAm: FRISCH }, GRENZE), soll, `frisch ${name}`)
  assert.equal(istFaellig({ status: status as number, geprueftAm: ALT }, GRENZE), true, `alt ${name}: nach der Frist immer fällig`)
}
assert.equal(istFaellig({ status: 'unklar', geprueftAm: FRISCH }, GRENZE), true, 'unklar ohne Frist (Standard): immer fällig')
assert.equal(istFaellig(undefined, GRENZE), true, 'nie geprüft')

/* --- unklar: feste Frist von 7 Tagen (Stichtag 2026-12-18) --- */
const HEUTE = '2026-12-18'
const AB = unklarGrenze(HEUTE)
assert.equal(UNKLAR_FRIST_TAGE, 7, 'Frist 7 Tage')
assert.equal(AB, '2026-12-12', 'Grenze: heute minus 6')
assert.equal(istFaellig({ status: 'unklar', geprueftAm: '2026-11-16' }, GRENZE, AB), true, 'unklar alt (32 Tage): fällig')
assert.equal(istFaellig({ status: 'unklar', geprueftAm: '2026-12-11' }, GRENZE, AB), true, 'unklar genau 7 Tage alt: fällig')
assert.equal(istFaellig({ status: 'unklar', geprueftAm: '2026-12-12' }, GRENZE, AB), false, 'unklar 6 Tage alt: noch nicht fällig')
assert.equal(istFaellig({ status: 'unklar', geprueftAm: HEUTE }, GRENZE, AB), false, 'unklar frisch: nicht fällig')
assert.equal(istFaellig({ status: 'unklar' }, GRENZE, AB), true, 'unklar ohne Datum: fällig')
assert.equal(istFaellig({ status: 'unklar', geprueftAm: HEUTE, erstes404: HEUTE }, GRENZE, AB), true, 'Netflix-Erst-404 (unklar mit erstes404), frisch: bleibt sofort fällig für die Zweitprüfung')
assert.equal(istFaellig({ status: 200, geprueftAm: '2026-12-11' }, '2026-11-18', AB), false, '200 hängt weiter an der 30-Tage-Grenze')

/* --- Deckel: höchstens UNKLAR_JE_LAUF unklar-Adressen kommen vor den Altbefunden dran --- */
const alt200 = Array.from({ length: 500 }, (_, i) => `https://www.amazon.de/dp/ALT${i}`)
const unklar = Array.from({ length: 25 }, (_, i) => `https://www.amazon.de/dp/UNK${i}`)
const datum = (u: string) => (u.includes('UNK') ? '2026-11-16' : '2026-09-20')
const istUnklar = (u: string) => u.includes('UNK')
const arbeit = waehleArbeit([...alt200, ...unklar], datum, new Set(), 400, () => true, 60, istUnklar)
assert.equal(arbeit.length, 60, 'Amazon-Drossel gilt weiter')
assert.equal(arbeit.filter(istUnklar).length, UNKLAR_JE_LAUF, 'genau UNKLAR_JE_LAUF unklar je Lauf, nicht alle 25')
assert.equal(waehleArbeit([...alt200, ...unklar], datum, new Set(), 400, () => true, 60).filter(istUnklar).length, 0, 'ohne Quote verhungern sie hinter den 20.09.-Befunden')
const vorrang = new Set([alt200[499]])
const mitVorrang = waehleArbeit([...alt200, ...unklar], datum, vorrang, 400, () => true, 60, istUnklar)
assert.equal(mitVorrang[0], alt200[499], 'Vorrang (Suchablösung) steht weiter vor der unklar-Quote')
assert.equal(mitVorrang.filter(istUnklar).length, UNKLAR_JE_LAUF, 'Quote gilt auch neben dem Vorrang')
assert.equal(istFaellig({ status: 200 }, GRENZE), false, 'Datum fehlt, 200: wie auf main nicht fällig')
assert.equal(istFaellig({ status: 404 }, GRENZE), false, 'Datum fehlt, 404: wie auf main nicht fällig')
assert.equal(istFaellig({ status: 503 }, GRENZE), true, 'Datum fehlt, 503: fällig')
assert.equal(istFaellig({ status: 200, geprueftAm: GRENZE }, GRENZE), false, 'Datum genau an der Grenze: noch nicht fällig')
assert.equal(istFaellig({ status: 200, geprueftAm: '2026-09-30' }, GRENZE), true, 'einen Tag vor der Grenze: fällig')

/* --- Echter Lauf (Kreislauf): Bestand mit frischem Befund, danach läuft check-links; fällig heißt: Abruf gemacht --- */
const wurzel = resolve(import.meta.dirname, '..')
const wurzelOrdner = process.argv[2] ?? tmpdir()
const URL1 = 'https://www.netflix.com/title/1'
function geprueft(status: number | string, datum = '2999-12-31'): number {
  const tmp = mkdtempSync(join(wurzelOrdner, 'link-faelligkeit-'))
  mkdirSync(join(tmp, 'public', 'data'), { recursive: true })
  mkdirSync(join(tmp, 'data'), { recursive: true })
  writeFileSync(join(tmp, 'public', 'data', 'titles.json'), JSON.stringify([{ streams: [{ platform: 'netflix', url: URL1 }] }]))
  writeFileSync(join(tmp, 'data', 'link-check.json'), JSON.stringify({ [URL1]: { status, geprueftAm: datum } }))
  const stub = join(tmp, 'fetch-stub.mjs')
  writeFileSync(stub, 'globalThis.fetch = async () => new Response("", { status: 200 })')
  const r = spawnSync(
    process.execPath,
    ['--import', pathToFileURL(join(wurzel, 'node_modules/tsx/dist/esm/index.mjs')).href, '--import', pathToFileURL(stub).href, join(wurzel, 'pipeline/check-links.ts'), '--abrufen', '--pause', '1', '--sperrpause', '1'],
    { cwd: tmp, env: { ...process.env, AK_ROOT: tmp }, windowsHide: true, encoding: 'utf8', timeout: 60000 },
  )
  assert.equal(r.status, 0, `Lauf endet mit 0:\n${r.stdout}${r.stderr}`)
  rmSync(tmp, { recursive: true, force: true })
  return Number(/Verweise: 1 bekannt, ([0-9]+) fällig/.exec(r.stdout)?.[1])
}
for (const [status, soll] of [[503, 1], [500, 1], ['unklar', 0], [404, 0], [200, 0], [403, 0], ['timeout', 0], ['fehler', 0]] as [number | string, number][]) {
  assert.equal(geprueft(status), soll, `Lauf: frischer Befund ${status} -> neu abgerufen ${soll}`)
}
assert.equal(geprueft('unklar', '2000-01-01'), 1, 'Lauf: alter unklar-Befund ist fällig')
assert.equal(geprueft(200, '2000-01-01'), 1, 'Lauf: alter 200er ist nach 30 Tagen wieder fällig')
assert.equal(geprueft(404, '2000-01-01'), 1, 'Lauf: alter 404 ist nach 30 Tagen wieder fällig')
/* --- Echter Lauf: check-links reicht die Quote durch (Aufrufer-Mutant): 30 ältere 200er, 5 unklar, Limit 3 -> die 3 Plätze gehen an unklar --- */
{
  const tmp = mkdtempSync(join(wurzelOrdner, 'link-unklar-quote-'))
  mkdirSync(join(tmp, 'public', 'data'), { recursive: true })
  mkdirSync(join(tmp, 'data'), { recursive: true })
  const nf = (i: number) => `https://www.netflix.com/title/${i}`
  const am = (i: number) => `https://www.amazon.de/dp/UNKLAR${i}`
  const stand: Record<string, { status: number | string; geprueftAm: string }> = {}
  for (let i = 0; i < 30; i++) stand[nf(i)] = { status: 200, geprueftAm: '2000-01-01' }
  for (let i = 0; i < 5; i++) stand[am(i)] = { status: 'unklar', geprueftAm: '2001-01-01' }
  /* Netflix-unklar (älter als die Amazon-Adressen) darf der Amazon-Quote keine Plätze nehmen. */
  for (let i = 100; i < 105; i++) stand[nf(i)] = { status: 'unklar', geprueftAm: '2000-06-01' }
  writeFileSync(join(tmp, 'public', 'data', 'titles.json'), JSON.stringify([]))
  writeFileSync(join(tmp, 'data', 'link-check.json'), JSON.stringify(stand))
  const stub = join(tmp, 'fetch-stub.mjs')
  writeFileSync(stub, 'globalThis.fetch = async () => new Response("<html></html>", { status: 200 })')
  const r = spawnSync(
    process.execPath,
    ['--import', pathToFileURL(join(wurzel, 'node_modules/tsx/dist/esm/index.mjs')).href, '--import', pathToFileURL(stub).href, join(wurzel, 'pipeline/check-links.ts'), '--abrufen', '--pause', '1', '--sperrpause', '1', '--limit', '3'],
    { cwd: tmp, env: { ...process.env, AK_ROOT: tmp }, windowsHide: true, encoding: 'utf8', timeout: 60000 },
  )
  assert.equal(r.status, 0, `Lauf endet mit 0:\n${r.stdout}${r.stderr}`)
  const nachher = JSON.parse(readFileSync(join(tmp, 'data', 'link-check.json'), 'utf8')) as Record<string, { geprueftAm: string }>
  const neuGeprueft = Object.keys(nachher).filter((u) => u.includes('UNKLAR') && nachher[u].geprueftAm > '2001-01-01').length
  rmSync(tmp, { recursive: true, force: true })
  assert.equal(neuGeprueft, 3, 'Lauf: die 3 Plätze gehen an die fälligen unklar-Adressen, nicht an ältere 200er')
}
console.log('link-faelligkeit: 5xx sofort, unklar nach 7 Tagen (Deckel je Lauf), 404/200/403/timeout/fehler erst nach 30 Tagen (Tabelle + Lauf): ok')
