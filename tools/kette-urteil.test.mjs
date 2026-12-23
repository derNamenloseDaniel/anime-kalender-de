/**
 * Test zu `tools/kette-urteil.mjs`: Ergebnislisten, Abbruch des eigenen Laufs (Attrappe) und echter Prozess (Exit-Code und Ergebniszeile).
 * Aufruf: node tools/kette-urteil.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { ABBRUCH_FRIST_MS, abbruchZiel, abgebrochenBeenden, kettenLauf, kettenUrteil, laufAbbrechen } from './kette-urteil.mjs'

const liste = (...r) => Object.fromEntries(r.map((result, i) => [`job${i}`, { result }]))

assert.equal(kettenUrteil(liste('success', 'success', 'success')), 'gruen')
assert.equal(kettenUrteil(liste('success')), 'gruen')
assert.equal(kettenUrteil(liste('cancelled', 'cancelled', 'cancelled')), 'abgebrochen')
assert.equal(kettenUrteil(liste('cancelled')), 'abgebrochen')
assert.equal(kettenUrteil(liste('failure', 'success', 'success')), 'rot')
assert.equal(kettenUrteil(liste('success', 'success', 'failure')), 'rot')
assert.equal(kettenUrteil(liste('failure', 'failure')), 'rot')
// Mix: ein Teiljob fehlt (Messung 25.10.2026: 1 von 15 abgebrochenen Läufen)
assert.equal(kettenUrteil(liste('success', 'cancelled', 'success')), 'rot')
assert.equal(kettenUrteil(liste('cancelled', 'success')), 'rot')
assert.equal(kettenUrteil(liste('cancelled', 'cancelled', 'failure')), 'rot')
assert.equal(kettenUrteil(liste('success', 'skipped')), 'rot')
assert.equal(kettenUrteil(liste('skipped', 'skipped')), 'rot')
assert.equal(kettenUrteil(liste('cancelled', 'skipped')), 'rot')
assert.equal(kettenUrteil({}), 'rot')
assert.equal(kettenUrteil(undefined), 'rot')
assert.equal(kettenUrteil({ a: {} }), 'rot')
assert.equal(kettenUrteil({ a: null }), 'rot')

// Mod-Schnellweg (20.11.2026): benannte Jobs, `scope.outputs.nur_mod` entscheidet, was „übersprungen“ bedeutet
const jobs = (nurMod, ergebnisse) => ({
  scope: { result: ergebnisse.scope ?? 'success', outputs: nurMod === undefined ? {} : { nur_mod: nurMod } },
  logik: { result: ergebnisse.logik ?? 'success' },
  bau: { result: ergebnisse.bau ?? 'success' },
  modschnell: { result: ergebnisse.modschnell ?? 'skipped' },
})
const UEB = { logik: 'skipped', bau: 'skipped', modschnell: 'success' }
assert.equal(kettenUrteil(jobs('0', {})), 'gruen', 'volle Kette, Schnellweg übersprungen')
assert.equal(kettenUrteil(jobs('1', UEB)), 'gruen', 'nur Mod: Teiljobs übersprungen, Schnellweg success')
assert.equal(kettenUrteil(jobs('1', { ...UEB, modschnell: 'failure' })), 'rot', 'nur Mod: Schnellweg rot')
assert.equal(kettenUrteil(jobs('1', { ...UEB, modschnell: 'skipped' })), 'rot', 'nur Mod: Schnellweg übersprungen = nichts geprüft')
assert.equal(kettenUrteil(jobs('1', { ...UEB, modschnell: 'cancelled' })), 'abgebrochen', 'nur Mod: Schnellweg abgebrochen')
assert.equal(kettenUrteil(jobs('1', { ...UEB, logik: 'failure' })), 'rot', 'nur Mod: ein Teiljob trotzdem rot')
assert.equal(kettenUrteil(jobs('1', { ...UEB, scope: 'failure' })), 'rot', 'nur Mod: Umfangsjob rot')
assert.equal(kettenUrteil(jobs('1', { ...UEB, scope: 'skipped' })), 'rot', 'nur Mod: Umfangsjob übersprungen')
assert.equal(kettenUrteil(jobs('0', { logik: 'skipped' })), 'rot', 'volle Kette: übersprungener Teiljob ist rot')
assert.equal(kettenUrteil(jobs(undefined, { logik: 'skipped', bau: 'skipped' })), 'rot', 'fehlendes nur_mod: übersprungen ist rot')
assert.equal(kettenUrteil(jobs('', { logik: 'skipped' })), 'rot', 'leeres nur_mod: übersprungen ist rot')
assert.equal(kettenUrteil(jobs('true', { logik: 'skipped' })), 'rot', 'nur_mod nur genau 1')
assert.equal(kettenUrteil(jobs('0', { modschnell: 'success' })), 'gruen', 'Schnellweg läuft nie ohne nur_mod; success schadet nicht')
assert.equal(kettenUrteil(jobs('0', { modschnell: 'failure' })), 'rot', 'Schnellweg rot zählt immer')
assert.equal(kettenUrteil(jobs('0', { logik: 'cancelled', bau: 'cancelled' })), 'abgebrochen', 'Neustart: Umfangsjob fertig, Rest abgebrochen')
assert.equal(kettenUrteil(jobs('0', { logik: 'cancelled', bau: 'success' })), 'rot', 'Mix bleibt rot')
assert.equal(kettenUrteil(jobs('0', { scope: 'cancelled', logik: 'cancelled', bau: 'cancelled' })), 'abgebrochen', 'alles abgebrochen')
assert.equal(kettenUrteil(jobs('0', { scope: 'failure', logik: 'cancelled', bau: 'cancelled' })), 'rot', 'Umfangsjob rot, Rest abgebrochen')
assert.equal(kettenUrteil({ scope: { result: 'success', outputs: { nur_mod: '1' } } }), 'rot', 'nur Mod ohne Schnellweg in needs')

// Doku-Schnellweg (16.12.2026): `scope.outputs.nur_doku` und der Job `dokuschnell`, Form wie beim Mod-Schnellweg
const dok = (nurDoku, ergebnisse, nurMod = '0') => ({
  scope: { result: ergebnisse.scope ?? 'success', outputs: { nur_mod: nurMod, ...(nurDoku === undefined ? {} : { nur_doku: nurDoku }) } },
  logik: { result: ergebnisse.logik ?? 'success' },
  bau: { result: ergebnisse.bau ?? 'success' },
  modschnell: { result: ergebnisse.modschnell ?? 'skipped' },
  dokuschnell: { result: ergebnisse.dokuschnell ?? 'skipped' },
})
const DOK = { logik: 'skipped', bau: 'skipped', dokuschnell: 'success' }
assert.equal(kettenUrteil(dok('0', {})), 'gruen', 'volle Kette: beide Schnellwege übersprungen')
assert.equal(kettenUrteil(dok('1', DOK)), 'gruen', 'nur Doku: Teiljobs und Mod-Schnellweg übersprungen, Doku-Schnellweg success')
assert.equal(kettenUrteil(dok('1', { ...DOK, dokuschnell: 'failure' })), 'rot', 'nur Doku: Doku-Schnellweg rot')
assert.equal(kettenUrteil(dok('1', { ...DOK, dokuschnell: 'skipped' })), 'rot', 'nur Doku: Doku-Schnellweg übersprungen = nichts geprüft')
assert.equal(kettenUrteil(dok('1', { ...DOK, dokuschnell: 'cancelled' })), 'abgebrochen', 'nur Doku: Doku-Schnellweg abgebrochen')
assert.equal(kettenUrteil(dok('1', { ...DOK, logik: 'failure' })), 'rot', 'nur Doku: ein Teiljob trotzdem rot')
assert.equal(kettenUrteil(dok('1', { ...DOK, logik: 'success' })), 'gruen', 'nur Doku: ein Teiljob success schadet nicht')
assert.equal(kettenUrteil(dok('1', { ...DOK, modschnell: 'failure' })), 'rot', 'nur Doku: Mod-Schnellweg rot zählt')
assert.equal(kettenUrteil(dok('1', { ...DOK, scope: 'failure' })), 'rot', 'nur Doku: Umfangsjob rot')
assert.equal(kettenUrteil(dok('1', { ...DOK, scope: 'skipped' })), 'rot', 'nur Doku: Umfangsjob übersprungen')
assert.equal(kettenUrteil(dok('0', { logik: 'skipped' })), 'rot', 'volle Kette: übersprungener Teiljob ist rot')
assert.equal(kettenUrteil(dok(undefined, { logik: 'skipped', bau: 'skipped' })), 'rot', 'fehlendes nur_doku: übersprungen ist rot')
assert.equal(kettenUrteil(dok('', { logik: 'skipped' })), 'rot', 'leeres nur_doku: übersprungen ist rot')
assert.equal(kettenUrteil(dok('true', { logik: 'skipped' })), 'rot', 'nur_doku nur genau 1')
assert.equal(kettenUrteil(dok('0', { dokuschnell: 'failure' })), 'rot', 'Doku-Schnellweg rot zählt immer')
assert.equal(kettenUrteil(dok('0', { dokuschnell: 'success' })), 'gruen', 'Doku-Schnellweg läuft nie ohne nur_doku; success schadet nicht')
assert.equal(kettenUrteil(dok('1', { ...DOK, dokuschnell: 'success' }, '1')), 'rot', 'nur_mod und nur_doku beide 1: widersprüchlich, rot')
assert.equal(kettenUrteil(dok('1', { logik: 'skipped', bau: 'skipped', modschnell: 'success', dokuschnell: 'success' }, '1')), 'rot', 'nur_mod und nur_doku beide 1, beide Schnellwege grün: der Widerspruch allein macht es rot')
assert.equal(kettenUrteil({ scope: { result: 'success', outputs: { nur_doku: '1' } } }), 'rot', 'nur Doku ohne Schnellweg in needs')
assert.equal(kettenUrteil({ scope: { result: 'success', outputs: { nur_doku: '1' } }, modschnell: { result: 'success' } }), 'rot', 'nur Doku: grüner Mod-Schnellweg ersetzt den Doku-Schnellweg nicht')
assert.equal(kettenUrteil({ ...jobs('1', UEB), dokuschnell: { result: 'skipped' } }), 'gruen', 'nur Mod: Doku-Schnellweg übersprungen ist in Ordnung')
assert.equal(kettenUrteil({ ...jobs('1', UEB), dokuschnell: { result: 'failure' } }), 'rot', 'nur Mod: roter Doku-Schnellweg zählt')
assert.equal(kettenUrteil({ ...dok('1', DOK), aussehen: { result: 'skipped' } }), 'gruen', 'nur Doku: Aussehen übersprungen ist in Ordnung')

// Aussehen-Jobs ohne Oberfläche (27.11.2026, Issue 5209): `scope.outputs.aussehen == '0'` erlaubt „übersprungen“ für den Job `aussehen`, nur für ihn
const mitAussehen = (aussehen, ergebnis, rest = {}, bau = ergebnis) => ({
  ...jobs('0', rest),
  scope: { result: 'success', outputs: { nur_mod: '0', ...(aussehen === undefined ? {} : { aussehen }) } },
  ...(bau === null ? {} : { 'aussehen-bau': { result: bau } }),
  aussehen: { result: ergebnis },
})
assert.equal(kettenUrteil(mitAussehen('0', 'skipped')), 'gruen', 'ohne Oberfläche: Aussehen übersprungen ist grün')
assert.equal(kettenUrteil(mitAussehen('1', 'skipped')), 'rot', 'mit Oberfläche: übersprungenes Aussehen ist rot')
assert.equal(kettenUrteil(mitAussehen(undefined, 'skipped')), 'rot', 'ohne Ausgabe: übersprungenes Aussehen ist rot')
assert.equal(kettenUrteil(mitAussehen('', 'skipped')), 'rot', 'leere Ausgabe: übersprungenes Aussehen ist rot')
assert.equal(kettenUrteil(mitAussehen('true', 'skipped')), 'rot', 'Ausgabe nur genau 0')
assert.equal(kettenUrteil(mitAussehen('1', 'success')), 'gruen', 'mit Oberfläche und success')
assert.equal(kettenUrteil(mitAussehen('0', 'success')), 'gruen', 'ohne Oberfläche, Aussehen lief trotzdem: grün')
assert.equal(kettenUrteil(mitAussehen('0', 'failure')), 'rot', 'Aussehen rot zählt immer')
assert.equal(kettenUrteil(mitAussehen('0', 'skipped', { logik: 'skipped' })), 'rot', 'ohne Oberfläche: nur Aussehen darf übersprungen sein')
assert.equal(kettenUrteil(mitAussehen('0', 'skipped', { logik: 'cancelled', bau: 'cancelled' })), 'abgebrochen', 'Neustart ohne Oberfläche: übersprungenes Aussehen verhindert „abgebrochen“ nicht')
assert.equal(kettenUrteil(mitAussehen('0', 'skipped', { logik: 'cancelled', bau: 'success' })), 'rot', 'Mix bleibt rot')

// Gemeinsamer Bau der Aussehen-Jobs (23.12.2026, Issue 7874): ohne `success` von `aussehen-bau` nie grün
assert.equal(kettenUrteil(mitAussehen('1', 'skipped', {}, 'failure')), 'rot', 'Bau rot, Teile von GitHub übersprungen')
assert.equal(kettenUrteil(mitAussehen('1', 'success', {}, 'skipped')), 'rot', 'mit Oberfläche: Bau übersprungen')
assert.equal(kettenUrteil(mitAussehen('0', 'success', {}, 'skipped')), 'rot', 'ohne Oberfläche: grüne Teile ohne Bau')
assert.equal(kettenUrteil(mitAussehen('1', 'success', {}, null)), 'rot', 'Bau fehlt in needs: grüne Teile belegen nichts')
assert.equal(kettenUrteil(mitAussehen('0', 'skipped', {}, 'failure')), 'rot', 'ohne Oberfläche: roter Bau zählt immer')
const NEUSTART = { logik: 'cancelled', bau: 'cancelled' }
assert.equal(kettenUrteil(mitAussehen('1', 'skipped', NEUSTART, 'cancelled')), 'abgebrochen', 'Neustart während des Baus: die übersprungenen Teile sind kein Fehlschlag')
assert.equal(kettenUrteil(mitAussehen('1', 'skipped', NEUSTART, 'failure')), 'rot', 'Bau rot, Rest abgebrochen')
assert.equal(kettenUrteil(mitAussehen('1', 'skipped', NEUSTART, 'success')), 'rot', 'Bau fertig, Teile trotzdem übersprungen')
assert.equal(kettenUrteil(mitAussehen('1', 'skipped', NEUSTART, null)), 'rot', 'Bau fehlt in needs: übersprungene Teile bleiben ein Fehlschlag')
assert.equal(kettenUrteil(mitAussehen('1', 'skipped', {}, 'cancelled')), 'rot', 'nur der Bau abgebrochen, Rest grün')
assert.equal(kettenUrteil(mitAussehen('1', 'cancelled', { logik: 'skipped', bau: 'cancelled' }, 'cancelled')), 'rot', 'die Nachsicht gilt nur für die Teile, nicht für andere Jobs')

const ZIEL = 'repos/eigner/repo/actions/runs/4711/force-cancel'
// Abbruch des eigenen Laufs: Attrappe prüft Befehl und Argumente
const aufrufe = []
assert.equal(laufAbbrechen(ZIEL, (cmd, args) => { aufrufe.push([cmd, ...args]) }), true)
assert.deepEqual(aufrufe, [['gh', 'api', '-X', 'POST', ZIEL]])
assert.equal(laufAbbrechen(ZIEL, () => { throw new Error('409') }), false, 'Fehler beim Abbruch')
const unberuehrt = []
assert.equal(laufAbbrechen(undefined, (...a) => { unberuehrt.push(a) }), false, 'ohne Lauf-Nummer')
assert.equal(laufAbbrechen('', (...a) => { unberuehrt.push(a) }), false, 'leere Lauf-Nummer')
assert.deepEqual(unberuehrt, [], 'ohne Lauf-Nummer kein Aufruf')

let gewartet = 0
const warte = async () => { gewartet++ }
assert.equal(await abgebrochenBeenden(ZIEL, () => {}, warte), 1, 'überlebt der Schritt den Abbruch: rot')
assert.equal(gewartet, 1, 'nach gelungenem Abbruch wird auf das Ende gewartet')
assert.equal(await abgebrochenBeenden(ZIEL, () => { throw new Error('x') }, warte), 1, 'Abbruch scheitert: rot')
assert.equal(await abgebrochenBeenden(undefined, () => {}, warte), 1, 'ohne Lauf-Nummer: rot')
assert.equal(gewartet, 1, 'ohne gelungenen Abbruch keine Wartezeit')

// Verdrahtung: alles abgebrochen mit Lauf-Nummer ruft `gh run cancel <Nummer>` und wartet; grün und rot rufen nichts
const zeilen = []
const calls = []
const nurAufruf = (cmd, args) => { calls.push([cmd, ...args]) }
const mitId = { NEEDS: JSON.stringify(liste('cancelled', 'cancelled')), GITHUB_RUN_ID: '4711', GITHUB_REPOSITORY: 'eigner/repo' }
gewartet = 0
assert.equal(await kettenLauf(mitId, (z) => zeilen.push(z), nurAufruf, warte), 1)
assert.deepEqual(calls, [['gh', 'api', '-X', 'POST', 'repos/eigner/repo/actions/runs/4711/force-cancel']])
assert.equal(gewartet, 1)
assert.ok(zeilen.includes('kette-urteil: abgebrochen'))
assert.ok(zeilen.includes('job1: cancelled'))
calls.length = 0
const torAbrufe = []
const nieLesen = (args) => {
  torAbrufe.push(args)
  throw new Error('kein Abruf erwartet')
}
assert.equal(await kettenLauf({ NEEDS: JSON.stringify(liste('success')), GITHUB_RUN_ID: '4711', GITHUB_REPOSITORY: 'eigner/repo', GITHUB_BASE_REF: 'zug' }, () => {}, nurAufruf, warte, nieLesen), 0)
assert.equal(await kettenLauf({ NEEDS: JSON.stringify(liste('success', 'failure')), GITHUB_RUN_ID: '4711', GITHUB_REPOSITORY: 'eigner/repo', GITHUB_BASE_REF: 'main' }, () => {}, nurAufruf, warte, nieLesen), 1)
assert.equal(await kettenLauf({ NEEDS: JSON.stringify(liste('success', 'cancelled')), GITHUB_RUN_ID: '4711', GITHUB_REPOSITORY: 'eigner/repo', GITHUB_BASE_REF: 'main' }, () => {}, nurAufruf, warte, nieLesen), 1)
assert.deepEqual(calls, [], 'grün, rot und Mix brechen den Lauf nie ab')
assert.deepEqual(torAbrufe, [], 'Basis zug, rot und Mix fragen das Tor nichts ab')

// Ausnahme-Tor (01.12.2026): grüne Kette mit Basis main und gelegtem Schalter ist ohne Label rot, mit Label grün
{
  const werk = mkdtempSync(join(tmpdir(), 'kette-tor-'))
  const ereignis = join(werk, 'ereignis.json')
  writeFileSync(ereignis, JSON.stringify({ pull_request: { number: 900010, user: { login: 'mensch' }, head: { repo: { full_name: 'eigner/repo' } } } }))
  const lesenMit = (labels) => (args) => (args[1].includes('/contents/') ? Buffer.from('{"aktiv":true}').toString('base64') : JSON.stringify(labels))
  const env = { NEEDS: JSON.stringify(liste('success', 'success')), GITHUB_RUN_ID: '4711', GITHUB_REPOSITORY: 'eigner/repo', GITHUB_BASE_REF: 'main', GITHUB_HEAD_REF: 'fix/x', GITHUB_EVENT_PATH: ereignis }
  const torZeilen = []
  assert.equal(await kettenLauf(env, (z) => torZeilen.push(z), nurAufruf, warte, lesenMit(['bug'])), 1, 'Basis main ohne Label: rot')
  assert.ok(torZeilen.includes('kette-urteil: gruen'))
  assert.ok(torZeilen.some((z) => /^zug-tor: rot – Basis main ist bei gelegtem Sammelzug nur für Ausnahmen offen/.test(z)), torZeilen)
  assert.equal(await kettenLauf(env, () => {}, nurAufruf, warte, lesenMit(['ausnahme'])), 0, 'Basis main mit Label ausnahme: grün')
  assert.deepEqual(calls, [], 'das Tor bricht den Lauf nie ab')
  rmSync(werk, { recursive: true, force: true })
}
assert.equal(gewartet, 1)
assert.equal(ABBRUCH_FRIST_MS, 120_000)
assert.equal(abbruchZiel({ GITHUB_REPOSITORY: 'eigner/repo', GITHUB_RUN_ID: '4711' }), ZIEL)
assert.equal(abbruchZiel({ GITHUB_RUN_ID: '4711' }), '', 'ohne Repo')
assert.equal(abbruchZiel({ GITHUB_REPOSITORY: 'eigner/repo' }), '', 'ohne Lauf-Nummer')
calls.length = 0
assert.equal(await kettenLauf({ NEEDS: JSON.stringify(liste('cancelled')), GITHUB_RUN_ID: '4711' }, () => {}, nurAufruf, warte), 1, 'ohne Repo rot')
assert.deepEqual(calls, [], 'ohne Repo kein Aufruf')

const SKRIPT = resolve(import.meta.dirname, 'kette-urteil.mjs')
function lauf(needs, basis = 'zug') {
  const env = { ...process.env, GITHUB_BASE_REF: basis }
  delete env.GITHUB_RUN_ID
  delete env.NEEDS
  delete env.GITHUB_EVENT_PATH
  if (needs !== undefined) env.NEEDS = JSON.stringify(needs)
  const r = spawnSync(process.execPath, [SKRIPT], { env, encoding: 'utf8', windowsHide: true })
  return { code: r.status, aus: r.stdout }
}
const gruen = lauf(liste('success', 'success'))
assert.equal(gruen.code, 0)
assert.match(gruen.aus, /^kette-urteil: gruen$/m)
// Ohne Lauf-Nummer kann der Lauf sich nicht abbrechen: Exit 1, nie 0 (0 zählte als success)
const abgebrochen = lauf(liste('cancelled', 'cancelled'))
assert.equal(abgebrochen.code, 1)
assert.match(abgebrochen.aus, /^kette-urteil: abgebrochen$/m)
assert.match(abgebrochen.aus, /^job0: cancelled$/m)
const rot = lauf(liste('success', 'failure'))
assert.equal(rot.code, 1)
assert.match(rot.aus, /^kette-urteil: rot$/m)
assert.equal(lauf(liste('success', 'cancelled')).code, 1)
assert.equal(lauf(undefined).code, 1, 'ohne NEEDS rot')
// Prozess: grüne Kette mit Basis main ohne Ereignisdatei bleibt rot (Tor scheitert geschlossen, kein Abruf)
const ohneEreignis = lauf(liste('success', 'success'), 'main')
assert.equal(ohneEreignis.code, 1)
assert.match(ohneEreignis.aus, /^kette-urteil: gruen$/m)
assert.match(ohneEreignis.aus, /^zug-tor: rot – nicht lesbar: Ereignis: /m)

// Prozess mit Nur-Mod-Eingabe: Exit 0 nur mit grünem Schnellweg
const nurModGruen = lauf(jobs('1', UEB))
assert.equal(nurModGruen.code, 0)
assert.match(nurModGruen.aus, /^kette-urteil: gruen$/m)
assert.equal(lauf(jobs('1', { ...UEB, modschnell: 'skipped' })).code, 1, 'Prozess: Schnellweg übersprungen rot')

console.log('kette-urteil.test: Listenfälle, Schnellweg-Fälle, Abbruchfälle und Prozessfälle ok')
