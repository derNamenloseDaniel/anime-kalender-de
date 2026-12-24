/**
 * Zusicherungen zu `bau-vergleich-treue.mjs`: Titel, bei denen schon der Basisbau vom ausgelieferten Bestand abweicht, werden genannt.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { abweichendeTitel, treueHinweise, treueZeilen } from './bau-vergleich-treue.mjs'

const weg = (platform, url, dub, extra = {}) => ({ platform, url, dub, ...extra })
const titel = (id, ...streams) => ({ id, streams })
const bereich = (to) => ({ dubRanges: [{ from: 1, to, dub: true }] })

const bestand = [
  titel(900001, weg('crunchyroll', 'u1', true), weg('adn', 'a1', true)),
  titel(900002, weg('crunchyroll', 'u2', true)),
  titel(900003, weg('crunchyroll', 'u3', true)),
  titel(900004, weg('crunchyroll', 'u4', true, bereich(2))),
  titel(900005, weg('crunchyroll', 'u5', true, { dubBeleg: 'katalog@2026-01-01' })),
  titel(900006, weg('crunchyroll', 'u6', true)),
  titel(900007, weg('crunchyroll', 'u7', true)),
  { id: 900009 },
]
const gebaut = [
  titel(900001, weg('adn', 'a1', true), weg('crunchyroll', 'u1', true)), // nur Reihenfolge
  titel(900002, weg('crunchyroll', 'anders', true)), // Adresse
  titel(900003, weg('crunchyroll', 'u3', undefined)), // Deutsch
  titel(900004, weg('crunchyroll', 'u4', true, bereich(3))), // Bereich
  titel(900005, weg('crunchyroll', 'u5', true, { dubBeleg: 'katalog@2026-02-02' })), // nur Beleg-Datum
  titel(900006, weg('netflix', 'u6', true)), // Anbieter
  titel(900008), // nur gebaut
  titel(900009), // ohne streams = leere Liste
]
assert.deepEqual(abweichendeTitel(bestand, gebaut), [900002, 900003, 900004, 900006, 900007, 900008])
assert.deepEqual(abweichendeTitel([{ id: 10 }, { id: 9 }], []), [9, 10], 'nach Zahl sortiert, nicht als Text')

assert.deepEqual(treueZeilen([]), [])
const viele = (n) => Array.from({ length: n }, (_, i) => 900001 + i)
const [genau] = treueZeilen(viele(20))
assert.match(genau, /^nicht mitgemessen: 20 Titel, .*900001, .*900020$/)
const [mehr] = treueZeilen(viele(21))
assert.match(mehr, /^nicht mitgemessen: 21 Titel, .*900020 … und 1 weitere$/)

const wurzel = mkdtempSync(join(tmpdir(), 'bau-vergleich-treue-'))
try {
  const gefragt = []
  const git = (...args) => {
    gefragt.push(args.join(' '))
    return JSON.stringify(bestand)
  }
  assert.deepEqual(treueHinweise(git, 'abc', wurzel), [], 'titles.json vom Bau nicht geändert')
  assert.deepEqual(gefragt, [])
  mkdirSync(join(wurzel, 'public/data'), { recursive: true })
  writeFileSync(join(wurzel, 'public/data/titles.json'), JSON.stringify(gebaut))
  assert.match(treueHinweise(git, 'abc', wurzel)[0], /^nicht mitgemessen: 6 Titel/)
  assert.deepEqual(gefragt, ['show abc:public/data/titles.json'])
  const kaputt = () => {
    throw new Error('fatal: kaputt\nzweite Zeile')
  }
  assert.deepEqual(treueHinweise(kaputt, 'abc', wurzel), ['Treue des Ersatz-Caches nicht prüfbar: fatal: kaputt'])
  const lang = () => {
    throw new Error('x'.repeat(300))
  }
  assert.equal(treueHinweise(lang, 'abc', wurzel)[0], 'Treue des Ersatz-Caches nicht prüfbar: ' + 'x'.repeat(200), 'Meldung auf 200 Zeichen gekürzt')
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

// Aufrufstellen im Werkzeug: am Basisbau gemessen, bei „gleich“ und vor „VERSCHIEDEN“ ausgegeben (das Werkzeug baut beim Import, deshalb Textprüfung).
const werkzeug = readFileSync(new URL('./bau-vergleich.mjs', import.meta.url), 'utf8')
assert.match(werkzeug, /const treue = treueHinweise\(git, basis, a\)/)
assert.equal(werkzeug.match(/\.\.\.ungemessen, \.\.\.treue\b/g)?.length, 2)

console.log('bau-vergleich-treue: ok')
