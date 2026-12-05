import assert from 'node:assert/strict'
import { urteileJePr } from './tageskennzahlen-pruefung.mjs'
import { messen } from './wochen-pruefer-messen.mjs'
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

console.log('wochen-pruefer-messen.test: ok')
