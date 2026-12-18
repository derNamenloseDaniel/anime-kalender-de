// Test: node .claude/hooks/md-lese-tor-test.mjs
// Lese-Tor (16.12.2026): Read auf .md über 5 KB ohne offset/limit wird abgelehnt.
// Fälle: klein frei, groß gesperrt (Meldung mit Größe, grep-Hinweis, Einstieg), groß mit offset oder limit frei, Randgröße genau 5 KB frei /
// 1 Byte mehr gesperrt, keine .md frei, anderes Werkzeug frei, fehlende Datei fail open, Ausnahmeliste, Prozesslauf über stdin.
// Mutationsprobe: dieselben Fälle gegen eine Kopie des Hooks ohne Schwelle (GRENZE = Infinity) müssen rot werden.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'

const require = createRequire(import.meta.url)
const hookDatei = path.join(path.dirname(fileURLToPath(new URL(import.meta.url))), 'md-lese-tor.js')
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'md-lese-tor-'))
const ordner = path.join(tmp, 'wurzel', 'wissen')
fs.mkdirSync(ordner, { recursive: true })
const wurzel = path.join(tmp, 'wurzel')
const f = (name, bytes) => {
  const p = path.join(ordner, name)
  fs.writeFileSync(p, 'x'.repeat(bytes))
  return p
}
const klein = f('klein.md', 1000)
const gross = f('gross.md', 8000)
const rand = f('rand.md', 5 * 1024)
const randPlus = f('rand-plus.md', 5 * 1024 + 1)
const keinMd = f('gross.txt', 8000)
const ohneEinstieg = gross
const ausnahmen = path.join(tmp, 'ausnahmen.json')
fs.writeFileSync(ausnahmen, JSON.stringify({ ausnahmen: { 'wissen/frei.md': 'Testgrund' } }))
f('frei.md', 9000)

const lese = (file_path, extra = {}, tool_name = 'Read') => ({ tool_name, cwd: wurzel, tool_input: { file_path, ...extra } })

function faelle({ pruefe }) {
  const o = { wurzel, ausnahmen }
  assert.equal(pruefe(lese(klein), o), null, 'kleine Datei frei')
  const grund = pruefe(lese(gross), o)
  assert.ok(grund, 'große Datei ohne offset/limit gesperrt')
  assert.match(grund, /hat 7,8 KB/)
  assert.ok(grund.includes(`grep -n '^#' ${gross}`), 'grep-Hinweis')
  assert.doesNotMatch(grund, /Einstieg:/, 'ohne Einstiegsdatei kein Einstieg')
  assert.equal(pruefe(lese(gross, { offset: 1, limit: 50 }), o), null, 'mit offset und limit frei')
  assert.equal(pruefe(lese(gross, { limit: 50 }), o), null, 'nur limit frei')
  assert.equal(pruefe(lese(gross, { offset: 10 }), o), null, 'nur offset frei')
  assert.equal(pruefe(lese(rand), o), null, 'genau 5 KB frei')
  assert.ok(pruefe(lese(randPlus), o), '1 Byte über 5 KB gesperrt')
  assert.equal(pruefe(lese(keinMd), o), null, 'keine .md frei')
  assert.equal(pruefe(lese(gross, {}, 'Bash'), o), null, 'anderes Werkzeug frei')
  assert.equal(pruefe(lese(path.join(ordner, 'gibt-es-nicht.md')), o), null, 'fehlende Datei: fail open')
  assert.equal(pruefe(lese(path.join(ordner, 'frei.md')), o), null, 'Ausnahme mit Begründung frei')
  assert.equal(pruefe(lese(gross), { wurzel, ausnahmen: path.join(tmp, 'kaputt.json') }) !== null, true, 'fehlende Ausnahmeliste: nichts freigestellt')
  assert.equal(pruefe(null, o), null, 'kaputte Eingabe: fail open')
  // Einstieg: INDEX.md im Ordner wird genannt, die Datei selbst nie.
  fs.writeFileSync(path.join(ordner, 'INDEX.md'), 'index')
  assert.match(pruefe(lese(gross), o), /Einstieg: .*INDEX\.md/)
  fs.writeFileSync(path.join(ordner, 'INDEX.md'), 'x'.repeat(9000))
  assert.doesNotMatch(pruefe(lese(path.join(ordner, 'INDEX.md')), o), /Einstieg:/, 'INDEX.md verweist nicht auf sich selbst')
  fs.rmSync(path.join(ordner, 'INDEX.md'))
}

// 1. echter Hook
faelle(require(hookDatei))

// 2. Prozesslauf: stdin → deny-JSON bzw. leere Ausgabe
const lauf = (eingabe) => spawnSync(process.execPath, [hookDatei], { input: JSON.stringify(eingabe), encoding: 'utf8' })
const mitDeny = lauf(lese(gross))
assert.equal(mitDeny.status, 0)
assert.equal(JSON.parse(mitDeny.stdout).hookSpecificOutput.permissionDecision, 'deny')
assert.equal(lauf(lese(gross, { offset: 1, limit: 20 })).stdout, '')
assert.equal(lauf(lese(klein)).stdout, '')
assert.equal(spawnSync(process.execPath, [hookDatei], { input: 'kein json', encoding: 'utf8' }).stdout, '', 'kaputte stdin: fail open')

// 3. Mutationsprobe: ohne Schwelle müssen dieselben Fälle rot werden
const quelle = fs.readFileSync(hookDatei, 'utf8')
assert.match(quelle, /const GRENZE = 5 \* 1024/, 'Mutationsanker fehlt: Test anpassen')
const mutant = path.join(tmp, 'mutant', 'md-lese-tor.js')
fs.mkdirSync(path.dirname(mutant), { recursive: true })
fs.writeFileSync(mutant, quelle.replace('const GRENZE = 5 * 1024', 'const GRENZE = Infinity'))
assert.throws(() => faelle(require(mutant)), /gesperrt/, 'Mutant ohne Schwelle muss rot werden')

// 4. Verdrahtung (Prüfer-Auflage 1): settings.json führt den Dispatcher mit Matcher „Read“, und der Dispatcher-Prozess liefert bei Read
// auf eine große .md deny (Negativfälle: klein, mit limit, anderes Werkzeug). Ohne „Read“ im Matcher stirbt das Tor still.
const matcherNenntRead = (settings) => {
  const e = (settings.hooks?.PreToolUse ?? []).filter((x) => (x.hooks ?? []).some((h) => String(h.command).includes('dispatch-pretooluse')))
  return e.length > 0 && e.every((x) => String(x.matcher).split('|').includes('Read'))
}
const settingsPfad = path.join(path.dirname(hookDatei), '..', 'settings.json')
assert.ok(matcherNenntRead(JSON.parse(fs.readFileSync(settingsPfad, 'utf8'))), 'settings.json: Matcher des Dispatchers nennt Read')
const eintragD = { matcher: 'Edit|Write|Bash', hooks: [{ command: 'node dispatch-pretooluse.js' }] }
assert.equal(matcherNenntRead({ hooks: { PreToolUse: [eintragD] } }), false, 'Mutation: Read aus dem Matcher entfernt → rot')
assert.equal(matcherNenntRead({ hooks: { PreToolUse: [{ ...eintragD, matcher: 'Bash|ReadX' }] } }), false, 'Teilname zählt nicht')
assert.equal(matcherNenntRead({ hooks: { PreToolUse: [{ ...eintragD, matcher: 'Bash|Read' }] } }), true)
assert.equal(matcherNenntRead({ hooks: { PreToolUse: [] } }), false, 'kein Dispatcher-Eintrag → rot')
const dispatcher = path.join(path.dirname(hookDatei), 'dispatch-pretooluse.js')
const ueberDispatcher = (eingabe) => spawnSync(process.execPath, [dispatcher], { input: JSON.stringify(eingabe), encoding: 'utf8' })
assert.equal(JSON.parse(ueberDispatcher(lese(gross)).stdout).hookSpecificOutput.permissionDecision, 'deny', 'Dispatcher: Read auf große .md → deny')
assert.equal(ueberDispatcher(lese(klein)).stdout, '', 'Dispatcher: kleine .md frei')
assert.equal(ueberDispatcher(lese(gross, { limit: 20 })).stdout, '', 'Dispatcher: mit limit frei')
assert.equal(ueberDispatcher(lese(gross, {}, 'Glob')).stdout, '', 'Dispatcher: anderes Werkzeug frei')

fs.rmSync(tmp, { recursive: true, force: true })
console.log('md-lese-tor-test: alles grün (klein, groß, offset/limit, Randgröße, Ausnahme, Einstieg, Prozesslauf, Verdrahtung settings.json/Dispatcher, Mutationsprobe Schwelle entfernt → rot)')
