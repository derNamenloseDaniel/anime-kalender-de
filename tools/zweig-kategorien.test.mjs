// Test zu tools/zweig-kategorien.mjs (10.12.2026): Listen, Vorsatz, Abweisung samt Meldung und der Aufruf als Werkzeug.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { AUTOMATIK_KATEGORIEN, BAUER_KATEGORIEN, ZIELE, ZIEL_JE_KATEGORIE, bauerZweigAbweisung, vorsatz, zielLabel } from './zweig-kategorien.mjs'

const MODUL = join(dirname(fileURLToPath(import.meta.url)), 'zweig-kategorien.mjs')

assert.deepEqual(Object.keys(BAUER_KATEGORIEN), ['feat', 'fix', 'data', 'pipeline', 'ci', 'config', 'docs', 'test', 'refactor', 'chore'])
assert.deepEqual(Object.keys(AUTOMATIK_KATEGORIEN), ['prtext', 'patchnotes', 'daten', 'bilder', 'notbetrieb'])
for (const k of Object.keys(AUTOMATIK_KATEGORIEN)) assert.ok(!(k in BAUER_KATEGORIEN), `${k} steht nur in einer Liste`)
for (const [k, grund] of [...Object.entries(BAUER_KATEGORIEN), ...Object.entries(AUTOMATIK_KATEGORIEN)]) assert.ok(grund.length > 8, `${k}: Begründung fehlt`)

assert.equal(vorsatz('feat/x'), 'feat')
assert.equal(vorsatz('feat/a/b'), 'feat', 'Vorsatz = bis zum ersten Schrägstrich')
for (const z of ['feat', 'feat/', '/x', '']) assert.equal(vorsatz(z), null, `„${z}“ hat keinen Vorsatz`)

for (const k of Object.keys(BAUER_KATEGORIEN)) assert.equal(bauerZweigAbweisung(`${k}/x`), null, k)
assert.equal(bauerZweigAbweisung('fix/auftrag-r1b'), null, 'Standard-Code-Zweig der Cloud-Abgabe')
for (const z of ['prtext/x', 'daten/x', 'bilder/x', 'patchnotes/x', 'notbetrieb/x', 'claude/x', 'wip/x', 'archiv/x', 'plan/x', 'doku/x', 'text/x', 'task/x', 'story/x', 'main', 'feat', 'feat/', 'FIX/x', 'fixx/x', 'toString/x', '__proto__/x', 'constructor/x']) {
  const m = bauerZweigAbweisung(z)
  assert.ok(m !== null, `${z} abgelehnt`)
  assert.match(m, new RegExp(`Zweig „${z.replace(/[$()*+.?[\\\]^{|}]/g, '\\$&')}“ abgelehnt`))
  assert.match(m, /feat, fix, data, pipeline, ci, config, docs, test, refactor, chore/, `${z}: Liste`)
  assert.match(m, /Beispiel: git branch -m config\/[a-z0-9-]+$/, `${z}: Beispiel`)
}
assert.match(bauerZweigAbweisung('prtext/x'), /„prtext\/“ ist Automatik/)
assert.match(bauerZweigAbweisung('claude/x'), /Vorsatz „claude\/“ steht nicht in der Liste/)
assert.match(bauerZweigAbweisung('meinzweig'), /Vorsatz \(keiner\) steht nicht in der Liste.*git branch -m config\/meinzweig$/)
assert.match(bauerZweigAbweisung('wip/a/b'), /git branch -m config\/a-b$/, 'Beispiel ohne weiteren Schrägstrich')

const lauf = (z) => spawnSync(process.execPath, [MODUL, z], { encoding: 'utf8', timeout: 20000 })
const ok = lauf('config/x')
assert.equal(ok.status, 0)
assert.equal(ok.stderr, '')
const nein = lauf('wip/x')
assert.equal(nein.status, 1)
assert.match(nein.stderr, /^✖ Zweig „wip\/x“ abgelehnt.*Nichts gepusht\.\n$/)
assert.equal(lauf('').status, 1, 'leerer Zweigname: abgelehnt')

// Ziel-Tag (13.12.2026): jede Bauer-Kategorie hat ein Ziel aus ZIELE; Automatik und Unbekanntes → keins; PR_ZIEL gewinnt, Unbekanntes wirft.
assert.deepEqual(Object.keys(ZIEL_JE_KATEGORIE), Object.keys(BAUER_KATEGORIEN), 'jede Kategorie hat ein Ziel')
for (const z of Object.values(ZIEL_JE_KATEGORIE)) assert.ok(ZIELE.includes(z), z)
assert.equal(zielLabel('data/x'), 'ziel-daten')
assert.equal(zielLabel('ci/x'), 'ziel-autonomie')
assert.equal(zielLabel('test/x'), 'ziel-fehlerfrei')
assert.equal(zielLabel('daten/lauf-1'), 'ziel-keins', 'Automatik: keins')
assert.equal(zielLabel('data/patchnotes-2026-12-19'), 'ziel-keins', 'Patch Notes zählen nie zu Volle Daten')
assert.equal(zielLabel('patchnotes/2026-12-09'), 'ziel-keins')
assert.equal(zielLabel('data/patchnotes/2026-12-20'), 'ziel-keins', 'Patch Notes als Unterordner')
assert.equal(zielLabel('text/patchnotes-2026-12-09-zug'), 'ziel-keins')
assert.equal(zielLabel('data/patchnotes-x', 'daten'), 'ziel-daten', 'PR_ZIEL gewinnt weiter')
assert.equal(zielLabel('data/crunchyroll-patchnotes-quelle'), 'ziel-daten', 'nur Zweige, deren Thema mit patchnotes beginnt')
assert.equal(zielLabel('ohnevorsatz'), 'ziel-keins')
assert.equal(zielLabel('fix/x', ' schnell-live '), 'ziel-schnell-live')
assert.equal(zielLabel('config/x', 'token'), 'ziel-token', 'Ziel 0 (20.12.2026)')
assert.ok(ZIELE.includes('token'))
assert.throws(() => zielLabel('fix/x', 'Daten'), /PR_ZIEL „Daten“ unbekannt/)
const zielLauf = (...a) => spawnSync(process.execPath, [MODUL, '--ziel', ...a], { encoding: 'utf8', timeout: 20000 })
assert.equal(zielLauf('pipeline/x').stdout, 'ziel-daten\n')
assert.equal(zielLauf('pipeline/x', 'autonomie').stdout, 'ziel-autonomie\n')
assert.equal(zielLauf('pipeline/x', 'nein').status, 1)

console.log('zweig-kategorien.test: Listen, Vorsatz, Abweisung, Aufruf, Ziel-Tag grün')
