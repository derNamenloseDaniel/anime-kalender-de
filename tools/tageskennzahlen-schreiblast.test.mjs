// Test für tageskennzahlen-schreiblast.mjs und den Anschluss in tageskennzahlen.mjs: Zählung je Identität, Budgeturteil, Abfragegrenze, Zwischenspeicher.
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import {
  anzahlAusAntwort, BUDGET, gesamt, identitaet, messeHeute, schreiblastZeilen, tagesFenster, urteilZeilen, zaehleJeIdentitaet,
} from './tageskennzahlen-schreiblast.mjs'
import { tageszeile } from './tageskennzahlen.mjs'

const JETZT = Date.parse('2026-11-30T17:00:00Z') // 18:00 Berlin

test('Identität: Bots bleiben, Daten-App heißt app-bot, alles andere ist das Personenkonto', () => {
  assert.equal(identitaet('github-actions[bot]'), 'github-actions[bot]')
  assert.equal(identitaet('claude[bot]'), 'claude[bot]')
  assert.equal(identitaet('anime-kalender-daten[bot]'), 'app-bot')
  assert.equal(identitaet('derNamenloseDaniel'), 'person')
  assert.equal(identitaet(undefined), 'person')
})

test('Zählung je Identität: Berlin-Tag, nicht UTC-Tag; Läufe und Dispatches je Konto', () => {
  const tag = '2026-11-30'
  const quelle = {
    prs: [
      { author: 'derNamenloseDaniel', createdAt: '2026-11-29T23:30:00Z' }, // 00:30 Berlin am 30.
      { author: 'derNamenloseDaniel', createdAt: '2026-11-29T22:30:00Z' }, // 23:30 Berlin am 29.: nicht gezählt
      { author: 'claude[bot]', createdAt: '2026-11-30T10:00:00Z' },
    ],
    kommentare: () => [{ login: 'github-actions[bot]', zeit: '2026-11-30T09:00:00Z' }, { login: 'github-actions[bot]', zeit: '2026-11-29T09:00:00Z' }],
    commits: () => [{ login: 'anime-kalender-daten[bot]', zeit: '2026-11-30T05:00:00Z' }, { login: 'derNamenloseDaniel', zeit: '2026-11-30T06:00:00Z' }],
    laeufe: (konto, _t, event) => ({ derNamenloseDaniel: 7, 'github-actions[bot]': 300 }[konto] ?? 0) + (event ? 1000 : 0),
  }
  const r = zaehleJeIdentitaet(tag, quelle, 'derNamenloseDaniel')
  assert.deepEqual(r.person, { laeufe: 7, prs: 1, kommentare: 0, commits: 1, dispatches: 1007 })
  assert.deepEqual(r['claude[bot]'].prs, 1)
  assert.equal(r['github-actions[bot]'].kommentare, 1)
  assert.equal(r['app-bot'].commits, 1)
  assert.deepEqual(gesamt(r), { commits: 2, prs: 2, kommentare: 1, laeufe: 307 })
})

test('Urteil: unter Budget still, ab Budget WARNUNG, über dem Doppelten ALARM (Grenzen genau)', () => {
  const unter = { commits: 29, prs: 19, kommentare: 79, laeufe: 499 }
  assert.deepEqual(urteilZeilen(unter), [])
  assert.deepEqual(urteilZeilen({ ...unter, commits: 30 }), ['WARNUNG Schreiblast: Commits 30/30'])
  assert.deepEqual(urteilZeilen({ ...unter, commits: 60 }), ['WARNUNG Schreiblast: Commits 60/30'])
  assert.deepEqual(urteilZeilen({ ...unter, commits: 61 }), ['ALARM Schreiblast: Commits 61/30'])
  assert.deepEqual(urteilZeilen({ ...unter, laeufe: 1001, prs: 20 }), ['WARNUNG Schreiblast: PRs 20/20', 'ALARM Schreiblast: Läufe 1001/500'])
  assert.deepEqual(BUDGET, { commits: 30, prs: 20, kommentare: 80, laeufe: 500 })
})

test('Antwort: Seitenzahl aus rel="last", sonst Länge bzw. total_count', () => {
  const kopf = 'HTTP/2.0 200 OK\nLink: <https://api.github.com/repositories/1/commits?per_page=1&since=x&page=2>; rel="next", <https://api.github.com/repositories/1/commits?per_page=1&since=x&page=47>; rel="last"\n\n[{"a":1}]'
  assert.equal(anzahlAusAntwort(kopf), 47)
  assert.equal(anzahlAusAntwort('HTTP/2.0 200 OK\ncontent-type: x\n\n[]'), 0)
  assert.equal(anzahlAusAntwort('HTTP/2.0 200 OK\nx: y\n\n[{"a":1}]'), 1)
  assert.equal(anzahlAusAntwort('HTTP/2.0 200 OK\nx: y\n\n{"total_count":12,"items":[]}'), 12)
})

test('heute messen: genau vier Abfragen, ab Beginn des Berlin-Tages', () => {
  const aufrufe = []
  const gh = (a) => { aufrufe.push(a); return 'HTTP/2.0 200 OK\nLink: <https://x/y?per_page=1&page=5>; rel="last"\n\n[]' }
  const werte = messeHeute(gh, 'o/r', JETZT)
  assert.deepEqual(werte, { commits: 5, prs: 5, kommentare: 5, laeufe: 5 })
  assert.equal(aufrufe.length, 4)
  assert.ok(aufrufe.every((a) => /2026-11-29T23:00:00Z|2026-11-29T23%3A00%3A00Z/.test(a.join(' '))), 'Beginn 29.11. 23:00 UTC = 00:00 Berlin')
  assert.deepEqual(tagesFenster('2026-11-30'), ['2026-11-29T23:00:00Z', '2026-11-30T23:00:00Z'])
})

test('Wache: Zwischenspeicher 30 min; danach neue Messung; Abruffehler wird eine Zeile', () => {
  const ordner = mkdtempSync(join(tmpdir(), 'schreiblast-'))
  const speicher = join(ordner, 'cache.json')
  try {
    let n = 0
    const gh = () => { n++; return 'HTTP/2.0 200 OK\nLink: <https://x/y?per_page=1&page=70>; rel="last"\n\n[]' }
    const zeilen = schreiblastZeilen(gh, 'o/r', JETZT, speicher)
    assert.equal(n, 4)
    assert.ok(zeilen.includes('ALARM Schreiblast: Commits 70/30'))
    assert.deepEqual(schreiblastZeilen(gh, 'o/r', JETZT + 29 * 60_000, speicher), zeilen)
    assert.equal(n, 4, 'nach 29 min aus dem Zwischenspeicher')
    const alt = JSON.parse(readFileSync(speicher, 'utf8')).zeit
    assert.equal(alt, JETZT, 'Zwischenspeicher beim Treffer nicht erneuert')
    schreiblastZeilen(gh, 'o/r', JETZT + 31 * 60_000, speicher)
    assert.equal(n, 8, 'nach 31 min neu gemessen')
    const kaputt = () => { throw new Error('HTTP 403\nzweite Zeile') }
    assert.deepEqual(schreiblastZeilen(kaputt, 'o/r', JETZT, join(ordner, 'neu.json')), ['SCHREIBLAST? Messung nicht lesbar: HTTP 403'])
  } finally {
    rmSync(ordner, { recursive: true, force: true })
  }
})

test('Tageszeile trägt schreiblast nur, wenn für den Tag erhoben', () => {
  const daten = (schreiblast) => ({ prs: [], commits: [], laeufe: [], rotJeTag: {}, urteile: new Map(), lehren: new Map(), seite: () => ({}), punkte: new Map(), schreiblast })
  const mit = tageszeile('2026-11-29', daten({ '2026-11-29': { person: { laeufe: 1 } } }))
  assert.deepEqual(mit.schreiblast, { person: { laeufe: 1 } })
  assert.equal('schreiblast' in tageszeile('2026-11-28', daten({ '2026-11-29': {} })), false)
  assert.equal('schreiblast' in tageszeile('2026-11-29', daten(undefined)), false)
})
