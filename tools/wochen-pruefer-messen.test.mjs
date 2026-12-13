import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { urteileJePr } from './tageskennzahlen-pruefung.mjs'
import { holeGemergte, messen } from './wochen-pruefer-messen.mjs'
import { dateiText, isoWoche, messeWoche, setzeEin, vorwoche, wocheVonKennung } from './wochen-pruefer-rechnen.mjs'

// ISO-Wochen: Grenzen des Jahres, Schaltjahr, Kennung zurück.
assert.deepEqual(isoWoche('2026-12-05'), { kw: '2026-W49', von: '2026-11-30', bis: '2026-12-06' })
assert.deepEqual(isoWoche('2026-11-16'), { kw: '2026-W47', von: '2026-11-16', bis: '2026-11-22' }, 'Montag gehört zu seiner Woche')
assert.equal(isoWoche('2021-01-03').kw, '2020-W53', 'Sonntag vor KW 1 gehört zum Vorjahr')
assert.equal(isoWoche('2024-12-30').kw, '2025-W01', 'Montag vor dem 1. Januar kann schon KW 1 sein')
assert.deepEqual(wocheVonKennung('2026-W49'), isoWoche('2026-12-01'))
assert.throws(() => wocheVonKennung('2026-W54'), /gibt es nicht/)
assert.throws(() => wocheVonKennung('49'), /nicht lesbar/)
assert.equal(vorwoche('2026-12-07').kw, '2026-W49', 'Montag früh misst die Woche davor')
assert.equal(vorwoche('2026-12-13').kw, '2026-W49', 'Sonntag misst noch die Vorwoche')

const woche = isoWoche('2026-12-01')
const prs = [
  { number: 1, author: 'derNamenloseDaniel', mergedAt: '2026-12-01T08:00:00Z' }, // erste Runde ok
  { number: 2, author: 'derNamenloseDaniel', mergedAt: '2026-12-02T08:00:00Z' }, // erst nach Nachbesserung ok
  { number: 3, author: 'claude[bot]', mergedAt: '2026-12-03T08:00:00Z' }, // ok, aber später „aendern“ (main hereingemergt)
  { number: 4, author: 'anime-kalender-daten[bot]', mergedAt: '2026-12-03T09:00:00Z' }, // Bot: zählt nicht
  { number: 5, author: 'derNamenloseDaniel', mergedAt: '2026-12-04T09:00:00Z' }, // ohne Urteil: fällt heraus
  { number: 6, author: 'derNamenloseDaniel', mergedAt: '2026-11-29T23:30:00Z' }, // 00:30 Berlin am Montag: in dieser Woche (das UTC-Datum läge davor)
  { number: 7, author: 'derNamenloseDaniel', mergedAt: '2026-12-06T23:30:00Z' }, // 00:30 Berlin am Montag danach: nicht mehr in dieser Woche (das UTC-Datum läge darin)
  { number: 8, author: 'derNamenloseDaniel', mergedAt: '2026-12-06T10:00:00Z' }, // Sonntag, letzter Tag der Woche
]
const z = (pr, zeit, kopf, urteil) => ({ pr, zeit, kopf, urteil })
const urteile = urteileJePr([
  z(1, '2026-12-01T07:00:00Z', 'a', 'ok'),
  z(2, '2026-12-02T06:00:00Z', 'b', 'aendern'),
  z(2, '2026-12-02T07:00:00Z', 'c', 'ok, Checks rot: x'),
  z(3, '2026-12-03T06:00:00Z', 'd', 'ok'),
  z(3, '2026-12-03T07:00:00Z', 'e', 'aendern'),
  z(4, '2026-12-03T08:00:00Z', 'f', 'ok'),
  z(6, '2026-11-29T21:00:00Z', 'g', 'ok'),
  z(7, '2026-12-06T21:00:00Z', 'h', 'aendern'),
  z(8, '2026-12-06T09:00:00Z', 'i', 'ok'),
])

const eintrag = messeWoche(woche, prs, urteile, '2026-12-07')
assert.deepEqual(eintrag, { kw: '2026-W49', von: '2026-11-30', bis: '2026-12-06', prs: 5, runde1Prozent: 80, ohneMangelProzent: 60, gemessenAm: '2026-12-07' })
// Runde 1: PR 1, 3 (ein aendern nach dem ersten ok zählt dort nicht), 6, 8; ohne Mangel: PR 1, 6, 8. PR 2 ist erst nach Nachbesserung ok.

// Woche ohne PRs: null, nicht 0.
assert.deepEqual(messeWoche(isoWoche('2026-10-05'), prs, urteile, '2026-12-07'), { kw: '2026-W41', von: '2026-10-05', bis: '2026-10-11', prs: 0, runde1Prozent: null, ohneMangelProzent: null, gemessenAm: '2026-12-07' })

// Idempotenz: gleiche Zahlen am nächsten Tag ändern die Datei nicht; geänderte Zahlen ersetzen den Eintrag; Reihenfolge nach KW.
const einmal = setzeEin([], eintrag)
assert.equal(dateiText(setzeEin(einmal, { ...eintrag, gemessenAm: '2026-12-08' })), dateiText(einmal))
assert.equal(setzeEin(einmal, { ...eintrag, prs: 6, gemessenAm: '2026-12-08' })[0].gemessenAm, '2026-12-08')
assert.deepEqual(setzeEin(einmal, { ...eintrag, kw: '2026-W48' }).map((e) => e.kw), ['2026-W48', '2026-W49'])

// Abruf und Zählung mit Attrappe: Suche (3 Fenster, je 1 Seite) und Kommentare (1 Seite); Treffer doppelt in zwei Fenstern zählt einmal.
const antwort = (gh) => {
  const pfad = gh[1]
  if (pfad.startsWith('search/issues')) {
    const fenster = decodeURIComponent(pfad).match(/merged:(\S+?)\.\.(\S+?)&/)
    const e = prs.filter((p) => fenster[1] <= p.mergedAt.slice(0, 10) && p.mergedAt.slice(0, 10) <= fenster[2])
    return JSON.stringify({ n: e.length, gesamt: e.length, e })
  }
  assert.match(pfad, /issues\/comments\?since=2026-11-23T00:00:00Z/, 'Urteile ab einer Woche vor Wochenbeginn')
  const e = [
    z(1, '2026-12-01T07:00:00Z', 'a', 'ok'),
    z(2, '2026-12-02T06:00:00Z', 'b', 'aendern'),
    z(2, '2026-12-02T07:00:00Z', 'c', 'ok'),
    z(3, '2026-12-03T06:00:00Z', 'd', 'ok'),
    z(3, '2026-12-03T07:00:00Z', 'e', 'aendern'),
    z(4, '2026-12-03T08:00:00Z', 'f', 'ok'),
    z(6, '2026-11-29T21:00:00Z', 'g', 'ok'),
    z(7, '2026-12-06T21:00:00Z', 'h', 'aendern'),
    z(8, '2026-12-06T09:00:00Z', 'i', 'ok'),
  ]
  return JSON.stringify({ n: e.length, e })
}
const gemessen = messen(woche, '2026-12-07', (_befehl, args) => antwort(args))
assert.deepEqual(gemessen.eintrag, eintrag)
assert.equal(gemessen.abrufe, 4, '3 Such-Fenster + 1 Kommentarseite')

// Probelauf: `urteileSeit` ersetzt den Vorlauf von einer Woche.
const seiten = []
messen(woche, '2026-12-07', (_befehl, args) => { seiten.push(args[1]); return args[1].startsWith('search/') ? antwort(args) : JSON.stringify({ n: 0, e: [] }) }, '2026-12-04')
assert.ok(seiten.some((s) => s.includes('issues/comments?since=2026-12-04T00:00:00Z')), 'urteileSeit gilt')

// Suche über der Grenze von 1000 Treffern bricht ab statt still zu kürzen.
assert.throws(() => messen(woche, '2026-12-07', () => JSON.stringify({ n: 100, gesamt: 1500, e: [] })), /über der Grenze/)

// Form der Abrufe (N-348): Suchanfrage je Fenster mit Repo, is:pr, is:merged, 100 je Seite ab Seite 1, Zeitlimit; Kommentare mit Zeitlimit.
const abrufe = []
messen(woche, '2026-12-07', (befehl, args, optionen) => { abrufe.push({ befehl, args, optionen }); return args[1].startsWith('search/') ? antwort(args) : JSON.stringify({ n: 0, e: [] }) })
const suchen = abrufe.filter((a) => a.args[1].startsWith('search/')).map((a) => a.args[1])
assert.deepEqual(suchen.map((p) => decodeURIComponent(p)), [
  'search/issues?q=repo:derNamenloseDaniel/anime-kalender-de is:pr is:merged merged:2026-11-29..2026-12-01&per_page=100&page=1',
  'search/issues?q=repo:derNamenloseDaniel/anime-kalender-de is:pr is:merged merged:2026-12-02..2026-12-04&per_page=100&page=1',
  'search/issues?q=repo:derNamenloseDaniel/anime-kalender-de is:pr is:merged merged:2026-12-05..2026-12-06&per_page=100&page=1',
])
assert.ok(abrufe.every((a) => a.befehl === 'gh' && a.args[0] === 'api' && a.optionen.timeout === 60_000), 'gh api mit Zeitlimit 60 s')
assert.ok(abrufe.filter((a) => a.args[1].startsWith('search/')).every((a) => a.args[2] === '--jq' && a.args[3].includes('total_count')), 'Suche liefert gesamt')

// Seiten: genau 100 Treffer verlangen die nächste Seite, 99 nicht; Seitenzähler beginnt bei 1 und läuft hoch.
const eintraege = (von, n) => Array.from({ length: n }, (_, i) => ({ number: von + i, author: 'derNamenloseDaniel', mergedAt: '2026-12-01T08:00:00Z' }))
const seitenAbruf = (erste) => {
  const gesehen = []
  const abruf = (_b, args) => {
    gesehen.push(decodeURIComponent(args[1]))
    const seite = Number(/&page=(\d+)/.exec(args[1])[1])
    const fenster1 = /merged:2026-11-29\.\./.test(decodeURIComponent(args[1]))
    if (!fenster1) return JSON.stringify({ n: 0, gesamt: 0, e: [] })
    return JSON.stringify(seite === 1 ? { n: erste, gesamt: 130, e: eintraege(1000, erste) } : { n: 30, gesamt: 130, e: eintraege(2000, 30) })
  }
  return { gesehen, prs: holeGemergte(woche, abruf) }
}
const voll = seitenAbruf(100)
assert.equal(voll.prs.length, 130, 'Seite 2 wird gelesen, wenn Seite 1 voll war')
assert.deepEqual(voll.gesehen.filter((p) => p.includes('2026-11-29')).map((p) => p.slice(-6)), ['page=1', 'page=2'])
const knapp = seitenAbruf(99)
assert.equal(knapp.prs.length, 99, '99 Treffer: keine zweite Seite')
assert.equal(knapp.gesehen.filter((p) => p.includes('2026-11-29')).length, 1)

// Ein PR, den zwei Fenster liefern, zählt einmal.
const doppelt = holeGemergte(woche, () => JSON.stringify({ n: 1, gesamt: 1, e: [prs[0]] }))
assert.equal(doppelt.length, 1, 'gleiche Nummer aus drei Fenstern: ein Eintrag')

// Grenze der Suche: genau 1000 Treffer gelten noch, 1001 nicht.
assert.deepEqual(holeGemergte(woche, () => JSON.stringify({ n: 0, gesamt: 1000, e: [] })), [])
assert.throws(() => holeGemergte(woche, () => JSON.stringify({ n: 0, gesamt: 1001, e: [] })), /1001 Treffer, über der Grenze 1000/)

// Vorgabe des Vorlaufs: eine Woche vor Wochenbeginn, ohne Angabe nicht „seit heute“.
const kommentarPfade = []
messen(woche, '2026-12-07', (_b, args) => { if (!args[1].startsWith('search/')) kommentarPfade.push(args[1]); return args[1].startsWith('search/') ? antwort(args) : JSON.stringify({ n: 0, e: [] }) })
assert.equal(kommentarPfade.length, 1)
assert.match(kommentarPfade[0], /since=2026-11-23T00:00:00Z&per_page=100&page=1/)
// Reihenfolge: ein Abruf für die Zähler, die Urteile fließen in den Eintrag (nur PRs mit Urteil zählen).
assert.equal(messen(woche, '2026-12-07', (_b, args) => (args[1].startsWith('search/') ? antwort(args) : JSON.stringify({ n: 0, e: [] }))).eintrag.prs, 0, 'ohne Urteile fällt jeder PR heraus')

// Kommandozeile mit untergeschobenem spawnSync (kein echtes gh): Argumente, Datei, Ausgabe.
const wurzel = mkdtempSync(join(tmpdir(), 'wochen-messen-'))
try {
  const attrappe = join(wurzel, 'attrappe.cjs')
  writeFileSync(attrappe, `const cp = require('node:child_process')
const m = require('node:module')
const d = JSON.parse(process.env.AK_ATTRAPPE)
cp.spawnSync = (befehl, args) => {
  const pfad = args[1]
  require('node:fs').appendFileSync(process.env.AK_LOG, pfad + '\\n')
  let aus
  if (pfad.startsWith('search/issues')) {
    const f = decodeURIComponent(pfad).match(/merged:(\\S+?)\\.\\.(\\S+?)&/)
    const e = d.prs.filter((p) => f[1] <= p.mergedAt.slice(0, 10) && p.mergedAt.slice(0, 10) <= f[2])
    aus = { n: e.length, gesamt: e.length, e }
  } else aus = { n: d.kommentare.length, e: d.kommentare }
  return { status: 0, stdout: JSON.stringify(aus), stderr: '' }
}
m.syncBuiltinESMExports()
`)
  const kommentare = [
    z(1, '2026-12-01T07:00:00Z', 'a', 'ok'), z(2, '2026-12-02T06:00:00Z', 'b', 'aendern'), z(2, '2026-12-02T07:00:00Z', 'c', 'ok'),
    z(3, '2026-12-03T06:00:00Z', 'd', 'ok'), z(3, '2026-12-03T07:00:00Z', 'e', 'aendern'), z(4, '2026-12-03T08:00:00Z', 'f', 'ok'),
    z(6, '2026-11-29T21:00:00Z', 'g', 'ok'), z(7, '2026-12-06T21:00:00Z', 'h', 'aendern'), z(8, '2026-12-06T09:00:00Z', 'i', 'ok'),
  ]
  const lauf = (name, ...argumente) => {
    const log = join(wurzel, `${name}.log`)
    const r = spawnSync(process.execPath, ['--require', attrappe, join(import.meta.dirname, 'wochen-pruefer-messen.mjs'), ...argumente], {
      encoding: 'utf8',
      timeout: 60_000,
      cwd: wurzel,
      env: { ...process.env, AK_ATTRAPPE: JSON.stringify({ prs, kommentare }), AK_LOG: log },
    })
    assert.equal(r.status, 0, `${name}: ${r.stderr}`)
    return { stdout: r.stdout, log: readFileSync(log, 'utf8') }
  }
  const ziel = join(wurzel, 'w.json')
  writeFileSync(ziel, dateiText([{ ...eintrag, kw: '2026-W48', von: '2026-11-23', bis: '2026-11-29' }]))
  const a = lauf('a', '--woche=2026-W49', '--heute=2026-12-07', `--datei=${ziel}`)
  assert.equal(a.stdout, `2026-W49 (2026-11-30 bis 2026-12-06): 5 PRs, Runde 1 80 %, ohne Mangel 60 % -> ${ziel}\nAbrufe: 4\n`)
  const inDatei = JSON.parse(readFileSync(ziel, 'utf8'))
  assert.deepEqual(inDatei.map((e) => e.kw), ['2026-W48', '2026-W49'], 'bestehende Datei bleibt, Eintrag kommt dazu')
  assert.deepEqual(inDatei[1], eintrag)
  assert.match(a.log, /since=2026-11-23T00:00:00Z/)
  const b = lauf('b', '--heute=2026-12-07', `--datei=${ziel}`, '--urteile-seit=2026-12-04')
  assert.match(b.stdout, /^2026-W49 \(2026-11-30 bis 2026-12-06\): 5 PRs/, 'ohne --woche: die Vorwoche von --heute')
  assert.match(b.log, /since=2026-12-04T00:00:00Z/, '--urteile-seit erreicht den Abruf')
  assert.equal(JSON.parse(readFileSync(ziel, 'utf8')).length, 2, 'gleiche Woche ersetzt, hängt nicht an')
  const d = lauf('d', '--woche=2026-W48', '--heute=2026-12-07', `--datei=${ziel}`)
  assert.ok(d.stdout.startsWith('2026-W48 (2026-11-23 bis 2026-11-29): 0 PRs'), `--woche gilt vor der Vorwoche von --heute: ${d.stdout}`)
  const fremd = lauf('fremd', '--woche-ignoriert=2026-W01', '--heute-nie=2000-01-01', '--woche=2026-W49', '--heute=2026-12-07', `--datei=${ziel}`)
  assert.ok(fremd.stdout.startsWith('2026-W49 (2026-11-30 bis 2026-12-06): 5 PRs'), `Optionen mit längerem Namen zählen nicht: ${fremd.stdout}`)
  const c = lauf('c', '--woche=2026-W49', `--datei=${join(wurzel, 'neu', 'ordner', 'c.json')}`)
  const gemessenAm = JSON.parse(readFileSync(join(wurzel, 'neu', 'ordner', 'c.json'), 'utf8'))[0].gemessenAm
  assert.match(gemessenAm, /^\d{4}-\d\d-\d\d$/, 'ohne --heute: heutiger Berlin-Tag; Ordner wird angelegt')
  assert.ok(gemessenAm >= '2026-12-07', 'heutiger Tag, kein fester Wert')
  assert.ok(c.stdout.startsWith('2026-W49 '))
  // Import allein misst nichts: kein Abruf, keine Ausgabedatei (eigener Ordner als Arbeitsverzeichnis)
  const leer = join(wurzel, 'leer')
  mkdirSync(leer)
  const importLog = join(wurzel, 'import.log')
  const modul = pathToFileURL(join(import.meta.dirname, 'wochen-pruefer-messen.mjs')).href
  const probe = join(wurzel, 'import-probe.mjs')
  writeFileSync(probe, `await import(${JSON.stringify(modul)})\n`)
  const imp = spawnSync(process.execPath, ['--require', attrappe, probe], {
    encoding: 'utf8',
    timeout: 60_000,
    cwd: leer,
    env: { ...process.env, AK_ATTRAPPE: JSON.stringify({ prs, kommentare }), AK_LOG: importLog },
  })
  assert.equal(imp.status, 0, imp.stderr)
  assert.equal(existsSync(importLog), false, 'Import ruft nichts ab')
  assert.deepEqual(readdirSync(leer), [], 'Import schreibt nichts')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

console.log('wochen-pruefer-messen.test: ok')
