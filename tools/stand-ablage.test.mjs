import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { standAnfrage } from './stand-ablage.mjs'

const a = standAnfrage('daten.tar.gz', { LAUF_TOKEN: 't', LAUF_WORKER: 'https://w.example.invalid/' })
assert.equal(a.adresse, 'https://w.example.invalid/stand/daten.tar.gz')
assert.equal(a.kopf.Authorization, 'Bearer t')
assert.equal(standAnfrage('x', { LAUF_TOKEN: 't' }).adresse, 'https://newsletter.animekalender.workers.dev/stand/x')
// Namensgrenze wie in der Route: 80 Zeichen gültig, 81 nicht
assert.equal(standAnfrage('a'.repeat(80), { LAUF_TOKEN: 't' }).adresse.endsWith(`/stand/${'a'.repeat(80)}`), true)
assert.throws(() => standAnfrage('a'.repeat(81), { LAUF_TOKEN: 't' }), /Ungültiger Name/)
assert.throws(() => standAnfrage('daten', {}), /LAUF_TOKEN/)
for (const schlecht of ['../x', 'A', '', '.a', 'a/b', undefined]) assert.throws(() => standAnfrage(schlecht, { LAUF_TOKEN: 't' }), /Ungültiger Name/)
// Die Aufrufer enden vor jedem Netzzugriff: ohne Argumente Exit 2, ohne Token Exit 1.
const lauf = (datei, args) => spawnSync(process.execPath, [`tools/${datei}`, ...args], { encoding: 'utf8', timeout: 20_000, env: { PATH: process.env.PATH } })
for (const datei of ['stand-ablegen.mjs', 'stand-holen.mjs']) {
  assert.equal(lauf(datei, []).status, 2, `${datei} ohne Argumente`)
  const ohneToken = lauf(datei, ['x', 'y'])
  assert.equal(ohneToken.status, 1, `${datei} ohne Token`)
  assert.match(ohneToken.stderr, /LAUF_TOKEN fehlt/)
}

// Netzweg: `fetch` durch die Attrappe ersetzt, die Anfrage wird aufgezeichnet.
const ordner = mkdtempSync(join(tmpdir(), 'stand-'))
const attrappe = new URL('./stand-fetch-attrappe.mjs', import.meta.url).href // --import erwartet eine URL, keinen Pfad
const SHA40 = 'ab12cd34ef56ab12cd34ef56ab12cd34ef56ab12'
function mitAttrappe(datei, args, env = {}, mitWorker = true) {
  const log = join(ordner, 'anfrage.json')
  const r = spawnSync(process.execPath, ['--import', attrappe, `tools/${datei}`, ...args], {
    encoding: 'utf8',
    timeout: 20_000,
    env: { PATH: process.env.PATH, LAUF_TOKEN: 'tok', ...(mitWorker ? { LAUF_WORKER: 'https://w.example.invalid' } : {}), ATTRAPPE_LOG: log, ...env },
  })
  const anfrage = existsSync(log) ? JSON.parse(readFileSync(log, 'utf8')) : null
  return { ...r, anfrage }
}
const quelle = join(ordner, 'quelle.bin')
writeFileSync(quelle, 'inhalt-123')

const ab = mitAttrappe('stand-ablegen.mjs', [quelle, 'daten.tar.gz'], { GITHUB_SHA: SHA40, ATTRAPPE_TEXT: '{"ok":true}' })
assert.equal(ab.status, 0, ab.stderr)
assert.equal(ab.stdout.trim(), '{"ok":true}')
assert.equal(ab.anfrage.methode, 'PUT')
assert.equal(ab.anfrage.adresse, 'https://w.example.invalid/stand/daten.tar.gz')
assert.equal(ab.anfrage.kopf.Authorization, 'Bearer tok')
assert.equal(ab.anfrage.kopf['X-Stand-Sha'], SHA40)
assert.equal(ab.anfrage.body, 'inhalt-123')
for (const sha of [undefined, 'kein-sha']) {
  const ohneSha = mitAttrappe('stand-ablegen.mjs', [quelle, 'daten'], sha ? { GITHUB_SHA: sha } : {})
  assert.equal(ohneSha.status, 0)
  assert.equal('X-Stand-Sha' in ohneSha.anfrage.kopf, false, `GITHUB_SHA ${sha}: keine Marke`)
}
for (const status of ['401', '413']) {
  const fehl = mitAttrappe('stand-ablegen.mjs', [quelle, 'daten'], { ATTRAPPE_STATUS: status, ATTRAPPE_TEXT: 'nein' })
  assert.equal(fehl.status, 1, `ablegen bei ${status}`)
  assert.match(fehl.stderr, new RegExp(`PUT https://w.example.invalid/stand/daten: ${status} nein`))
}

const ziel = join(ordner, 'ziel.bin')
const ho = mitAttrappe('stand-holen.mjs', ['daten.tar.gz', ziel], { ATTRAPPE_TEXT: 'archiv-456', ATTRAPPE_KOPF: JSON.stringify({ 'X-Stand-Sha': SHA40, 'X-Stand-Zeit': 'Z1' }) })
assert.equal(ho.status, 0, ho.stderr)
assert.equal(ho.anfrage.methode, 'GET')
assert.equal(ho.anfrage.adresse, 'https://w.example.invalid/stand/daten.tar.gz')
assert.equal(ho.anfrage.kopf.Authorization, 'Bearer tok')
assert.equal(readFileSync(ziel, 'utf8'), 'archiv-456')
assert.equal(ho.stdout.trim(), `Marke: sha=${SHA40} zeit=Z1`)
assert.equal(mitAttrappe('stand-holen.mjs', ['daten', join(ordner, 'leer.bin')]).stdout.trim(), 'Marke: sha=- zeit=-')
const hoFehl = mitAttrappe('stand-holen.mjs', ['daten', join(ordner, 'nie.bin')], { ATTRAPPE_STATUS: '404', ATTRAPPE_TEXT: 'weg' })
assert.equal(hoFehl.status, 1)
assert.match(hoFehl.stderr, /GET https:\/\/w\.example\.invalid\/stand\/daten: 404 weg/)
assert.throws(() => readFileSync(join(ordner, 'nie.bin')), /ENOENT/, 'bei Fehler wird nichts geschrieben')
// Ohne LAUF_WORKER gilt die Standardadresse
assert.equal(mitAttrappe('stand-holen.mjs', ['x', join(ordner, 'x.bin')], {}, false).anfrage?.adresse, 'https://newsletter.animekalender.workers.dev/stand/x')

console.log('stand-ablage.test: grün')
