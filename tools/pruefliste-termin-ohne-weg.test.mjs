/**
 * Test zu `pruefliste-termin-ohne-weg.mjs`: die Auswahl mit Fixtures, dann der echte Netflix-Erzeuger in einem Wegwerf-Ordner.
 * Aufruf: node tools/pruefliste-termin-ohne-weg.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { addDays, todayIso } from '../shared/time.ts'
import { START_TAGE, termineOhneWeg } from './pruefliste-termin-ohne-weg.mjs'

const HEUTE = '2026-12-23'
const SEITE = 'https://www.netflix.com/title/70302573'
const titel = (id, o = {}) => ({ id, titleDe: `Titel ${id}`, format: 'TV', episodes: 12, jpYear: 2015, jpSeason: 'SPRING', streams: [], ...o })
const termin = (titleId, o = {}) => ({ slug: `t${titleId}`, titleId, platform: 'netflix', schedule: { firstEpisodeDate: '2026-12-18' }, platformUrl: SEITE, ...o })
const beleg = (checkedAt, o = {}) => ({ anilistId: 2, platform: 'netflix', dub: false, checkedAt, ...o })
const TITEL = [titel(1), titel(2), titel(3)]
const lauf = (r, belege = [], alle = TITEL) => termineOhneWeg({ titel: alle, releases: [termin(1, { platform: 'adn' }), r, termin(3, { platform: 'joyn' })], belege, plattform: 'netflix', heute: HEUTE })
const drauf = (name, ...a) => assert.deepEqual(lauf(...a).map((x) => [x.t.id, x.url]), [[2, SEITE]], name)
const nicht = (name, ...a) => assert.deepEqual(lauf(...a), [], name)

drauf('nur ein Termin, nie gemessen', termin(2))
drauf('vor dem Start gemessen', termin(2), [beleg('2026-12-17')])
drauf('anderer Titel gemessen', termin(2), [beleg('2026-12-19', { anilistId: 1 })])
drauf('anderer Anbieter gemessen', termin(2), [beleg('2026-12-19', { platform: 'crunchyroll' })])
drauf('Zeile nur mit Adresse, nichts zum Ton (War of Underworld)', termin(2), [beleg('2026-12-19', { dub: undefined, note: 'Netflix-Staffel unter 70302573' })])
drauf('Weg nur bei anderem Anbieter', termin(2), [], [titel(1), titel(2, { streams: [{ platform: 'crunchyroll' }] }), titel(3)])
drauf('Start heute', termin(2, { schedule: { firstEpisodeDate: HEUTE } }))
drauf('Start am Rand', termin(2, { schedule: { firstEpisodeDate: addDays(HEUTE, -START_TAGE) } }))
nicht('Start davor', termin(2, { schedule: { firstEpisodeDate: addDays(HEUTE, -START_TAGE - 1) } }))
nicht('Start morgen', termin(2, { schedule: { firstEpisodeDate: '2026-12-24' } }))
nicht('ohne Starttag', termin(2, { schedule: undefined }))
nicht('am Starttag gemessen, mit Nein', termin(2), [beleg('2026-12-18')])
nicht('gemessen: nicht verfügbar', termin(2), [beleg('2026-12-19', { dub: undefined, available: false })])
nicht('gemessen: Kanal-Meldung', termin(2), [beleg('2026-12-19', { dub: undefined, kanalMessung: 'nein' })])
nicht('gemessen: Tonspuren in der Notiz', termin(2), [beleg('2026-12-19', { dub: undefined, note: 'Tonspuren: 日本語' })])
nicht('Weg vorhanden: steht schon über streams auf der Liste', termin(2), [], [titel(1), titel(2, { streams: [{ platform: 'netflix' }] }), titel(3)])
nicht('ohne Titelseite', termin(2, { platformUrl: undefined }))
nicht('widerlegt', termin(2, { widerlegt: {} }))
nicht('nur Untertitel', termin(2, { sprache: 'omu' }))
nicht('Titel fehlt im Bestand', termin(99))
assert.equal(termineOhneWeg({ titel: TITEL, releases: [termin(2), termin(2, { slug: 'zwei' })], belege: [], plattform: 'netflix', heute: HEUTE }).length, 1, 'zwei Termine derselben Seite: einmal')

/* Der echte Erzeuger: beide Titel einer Seite stehen als offene Staffeln auf der Netflix-Liste. */
const wurzel = mkdtempSync(join(tmpdir(), 'termin-ohne-weg-'))
try {
  const schreibe = (pfad, inhalt) => {
    mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
    writeFileSync(join(wurzel, pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
  }
  const start = { schedule: { firstEpisodeDate: addDays(todayIso(), -3) } } // uhr-echt: der Erzeuger läuft als Prozess gegen die echte Uhr
  schreibe('public/data/titles.json', TITEL)
  schreibe('public/data/cartoons.json', [])
  schreibe('public/data/releases.json', [termin(1, { ...start, platform: 'adn' }), termin(2, start), termin(3, start)])
  schreibe('data/dub-confirmed.yaml', '[]')
  for (const datei of ['data/anisearch.json', 'data/link-check.json', 'data/justwatch-audio.json', 'data/kanal-widerspruch.json', 'data/anbieter-staffeln.json']) schreibe(datei, {})
  mkdirSync(join(wurzel, 'extension'), { recursive: true })
  const r = spawnSync(process.execPath, [resolve(import.meta.dirname, 'extension-offene-liste.mjs')], { encoding: 'utf8', timeout: 60_000, windowsHide: true, env: { ...process.env, AK_ROOT: wurzel } })
  assert.equal(r.status, 0, r.stderr)
  const roh = readFileSync(join(wurzel, 'extension/offene-netflix.js'), 'utf8')
  const liste = JSON.parse(roh.slice(roh.indexOf('{'), roh.indexOf('\n') < 0 ? undefined : roh.indexOf('\n')).replace(/;$/, ''))
  assert.deepEqual(Object.keys(liste), ['70302573'])
  assert.deepEqual(liste['70302573'].staffeln.map((s) => [s.id, s.offen]), [[2, true], [3, true]])
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log('pruefliste-termin-ohne-weg.test: grün')
