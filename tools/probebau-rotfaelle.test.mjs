/**
 * Liste der roten Probebauten (tools/probebau-rotfaelle.mjs, 18.12.2026): Zeile aus dem PR-Text, Zusammenführen ohne Doppel und ohne Überschreiben,
 * Urteil nur mit Beleg. Kein Netz: die Suchtreffer sind Auszüge aus den echten PR-Texten 5688 und 5877. Die echte Liste wird nicht gelesen (Pflegeliste mit Testlesern),
 * der Prozessfall schreibt in eine Wegwerf-Datei.
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lese, rotfall, schreibe, urteilSetzen, zusammenfuehren } from './probebau-rotfaelle.mjs'

const tools = dirname(fileURLToPath(import.meta.url))

const KOPF = 'Automatisch eingereicht von **Täglich — alle Quellen** (Lauf 46806666292).\n<!-- fund-schluessel: Täglich — alle Quellen/sammeln/chore(data): Tagesquellen gesammelt -->\n\n**[Prüfung rot]** Die Datenprüfungen sind rot:\n\n```\n'
const mitX = `${KOPF}Der Probebau (Datensatz bauen, Bestandsprüfungen) endete mit Exit 1:
  ✖ Umzug: kein Anbieter des umgezogenen Cartoons fehlt am Anime-Titel — gefunden: [[-339346,94,"crunchyroll"]]
[Basis HEAD^1] VERSTÖSSE: 0
pipeline/check-cartoon-zwilling-bestand.ts: 1 Verstöße auf dem PR, grün auf der Basis
::error::Der gebaute Bestand verletzt Zusicherungen
\`\`\``
const ohneX = `${KOPF}Der Probebau (Datensatz bauen, Bestandsprüfungen) endete mit Exit 1:
[Basis HEAD^1]     VERSTÖSSE: 1
pipeline/check-synchro-widerspruch-bestand.ts: 1 Verstöße auf dem PR, grün auf der Basis
::error::Der gebaute Bestand verletzt Zusicherungen, die auf der Basis nicht verletzt sind: pipeline/check-synchro-widerspruch-bestand.ts
\`\`\``
const rotOhneProbebau = `${KOPF}  - pipeline/check-logic.ts\n\`\`\``

const t = (number, body, extra = {}) => ({ number, body, created_at: '2026-12-02T04:29:40Z', state: 'closed', pull_request: { merged_at: '2026-12-02T04:51:19Z' }, ...extra })

// rotfall
const a = rotfall(t(5688, mitX))
assert.equal(a.pr, 5688)
assert.equal(a.datum, '2026-12-02')
assert.equal(a.lauf, '46806666292')
assert.equal(a.fund, 'Täglich — alle Quellen/sammeln/chore(data): Tagesquellen gesammelt')
assert.deepEqual(a.pruefungen, ['pipeline/check-cartoon-zwilling-bestand.ts'])
assert.ok(a.grund.startsWith('✖ Umzug: kein Anbieter'), a.grund)
assert.equal(a.basisGruen, true)
assert.equal(a.ausgang, 'gemergt')
assert.equal(a.urteil, '')
assert.equal(a.beleg, '')
assert.ok(a.grund.length <= 300)
assert.equal(rotfall(t(1, mitX.replace('✖ Umzug', `✖ ${'x'.repeat(500)}`))).grund.length, 300, 'Grund wird auf 300 Zeichen gekürzt')
assert.ok(rotfall(t(5877, ohneX)).grund.startsWith('Der gebaute Bestand verletzt Zusicherungen'), 'ohne ✖ nennt der Grund die ::error::-Zeile')
assert.equal(rotfall(t(2, rotOhneProbebau)), null, 'Rot aus check:logic allein ist kein Probebau-Rot')
assert.equal(rotfall(t(3, undefined)), null, 'Treffer ohne Text')
assert.equal(rotfall(t(4, mitX.replace(/\n/g, '\r\n'))).pruefungen.length, 1, 'CRLF aus dem Browser-Text')
assert.equal(rotfall(t(5, mitX, { state: 'open', pull_request: {} })).ausgang, 'offen')
assert.equal(rotfall(t(6, mitX, { state: 'closed', pull_request: {} })).ausgang, 'geschlossen')
assert.equal(rotfall(t(7, mitX.replace('grün auf der Basis', 'rot').replace('[Basis HEAD^1] VERSTÖSSE: 0', 'x'))).basisGruen, false)
assert.equal(rotfall(t(8, mitX.replace('grün auf der Basis', 'rot'))).basisGruen, true, 'Basis-Zeile „VERSTÖSSE: 0“ allein genügt')
assert.equal(rotfall(t(9, mitX.replace('[Basis HEAD^1] VERSTÖSSE: 0', 'x'))).basisGruen, true, '„grün auf der Basis“ allein genügt')

// zusammenführen
const z1 = zusammenfuehren([], [t(5688, mitX), t(5688, mitX), t(2, rotOhneProbebau), t(5877, ohneX)])
assert.deepEqual(z1.neu.map((f) => f.pr), [5688, 5877], 'ein PR höchstens einmal, Nicht-Probebau fällt weg')
const geurteilt = urteilSetzen(z1.zeilen, 5688, 'echt', 'Beleg')
const z2 = zusammenfuehren(geurteilt, [t(5688, mitX), t(5995, mitX)])
assert.deepEqual(z2.neu.map((f) => f.pr), [5995], 'ein vorhandener Fall kommt nicht noch einmal')
assert.equal(z2.zeilen.find((f) => f.pr === 5688).urteil, 'echt', 'ein gesetztes Urteil wird nie überschrieben')

// urteilSetzen
assert.throws(() => urteilSetzen(z1.zeilen, 5688, 'vielleicht', 'x'), /echt oder fehlalarm/)
assert.throws(() => urteilSetzen(z1.zeilen, 5688, 'echt', ' '), /Beleg/)
assert.throws(() => urteilSetzen(z1.zeilen, 9, 'echt', 'x'), /nicht in der Liste/)
assert.equal(urteilSetzen(z1.zeilen, 5877, 'fehlalarm', 'b').find((f) => f.pr === 5877).urteil, 'fehlalarm')
assert.equal(urteilSetzen(z1.zeilen, 5877, 'fehlalarm', 'b').find((f) => f.pr === 5688).urteil, '', 'nur der genannte PR ändert sich')

// Datei: sortiert, eine Zeile je Fall, Rundlauf
const dir = mkdtempSync(join(tmpdir(), 'probebau-rotfaelle-'))
try {
  const datei = join(dir, 'liste.jsonl')
  assert.deepEqual(lese(datei), [], 'fehlende Datei = leere Liste')
  schreibe([...z1.zeilen].reverse(), datei)
  assert.deepEqual(lese(datei).map((f) => f.pr), [5688, 5877])
  assert.equal(readFileSync(datei, 'utf8').trim().split('\n').length, 2)
  writeFileSync(datei, '{"pr":1}\nkaputt\n')
  assert.throws(() => lese(datei), /Zeile 2: kein JSON/)
  schreibe(z1.zeilen, datei)
  const r = spawnSync('node', [join(tools, 'probebau-rotfaelle.mjs'), '--urteil', '5877', 'echt', 'Beleg X', '--datei', datei], { encoding: 'utf8', timeout: 60_000 })
  assert.equal(r.status, 0, r.stderr)
  assert.equal(lese(datei).find((f) => f.pr === 5877).beleg, 'Beleg X')
  const offen = spawnSync('node', [join(tools, 'probebau-rotfaelle.mjs'), '--offen', '--datei', datei], { encoding: 'utf8', timeout: 60_000 })
  assert.match(offen.stdout, /^1 Probebau-Rotfälle ohne Urteil: 5688/)
  const ohneArg = spawnSync('node', [join(tools, 'probebau-rotfaelle.mjs')], { encoding: 'utf8', timeout: 60_000 })
  assert.equal(ohneArg.status, 2, 'ohne Befehl: Exit 2')
} finally {
  rmSync(dir, { recursive: true, force: true })
}

console.log('probebau-rotfaelle: grün.')
