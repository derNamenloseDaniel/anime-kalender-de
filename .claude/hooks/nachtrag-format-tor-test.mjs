// Test für nachtrag-format-tor.js: node .claude/hooks/nachtrag-format-tor-test.mjs
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'

const { pruefe, fehlformat } = createRequire(import.meta.url)('./nachtrag-format-tor.js')

// Erste Zeile
assert.equal(fehlformat('## Nachtrag (Dirigent): Beleg'), null, 'richtig: ## Nachtrag')
assert.equal(fehlformat('## nachbesserung R2\nText'), null, 'richtig: ## Nachbesserung, klein')
// Strikt wie startsWith im Workflow (Prüfer R1): nichts davor, genau ein Leerzeichen.
assert.equal(fehlformat('\n\n## Nachtrag\n'), '"## Nachtrag"', 'Leerzeilen davor: startsWith greift nicht, falsch')
assert.equal(fehlformat(' ## Nachtrag'), '" ## Nachtrag"', 'führendes Leerzeichen: falsch')
assert.equal(fehlformat('##  Nachtrag'), '"##  Nachtrag"', 'zwei Leerzeichen: falsch')
assert.equal(fehlformat('##\tNachbesserung'), '"##\\tNachbesserung"', 'Tab statt Leerzeichen: falsch')
assert.equal(fehlformat('**Nachtrag (Dirigent): Beleg**'), '"**Nachtrag (Dirigent): Beleg**"', 'fett statt Überschrift: falsch (Anlass PR 7250)')
assert.equal(fehlformat('# Nachtrag'), '"# Nachtrag"', 'eine Raute reicht nicht')
assert.equal(fehlformat('Nachbesserung zu A1'), '"Nachbesserung zu A1"', 'ohne Raute: falsch')
assert.equal(fehlformat('**Bericht Bauer (nach Prüfer-Review)**'), null, 'nennt weder Nachtrag noch Nachbesserung')
assert.equal(fehlformat('Nachtragsliste folgt'), null, 'Wortteil zählt nicht')
assert.equal(fehlformat(''), null, 'leer')
assert.equal(fehlformat(null), null, 'nicht lesbar: kein Urteil')
assert.equal(fehlformat('Erste Zeile\n## Nachtrag'), null, 'nur die erste Zeile zählt')

// Befehle
const bash = (command) => ({ tool_name: 'Bash', tool_input: { command } })
const dateien = { 'a.md': '**Nachtrag (Dirigent)**\nx', 'b.md': '## Nachtrag (Dirigent)\nx' }
const lesen = (p) => {
  const name = p.replace(/\\/g, '/').split('/').at(-1)
  if (!(name in dateien)) throw new Error('fehlt')
  return dateien[name]
}
assert.match(pruefe(bash('gh pr comment 7250 --body-file a.md'), lesen), /PR 7250 beginnt mit „"\*\*Nachtrag/, 'Datei mit Fettdruck: abgelehnt')
assert.equal(pruefe(bash('gh pr comment 7250 --body-file b.md'), lesen), null, 'Datei mit ## Nachtrag: durch')
assert.match(pruefe(bash('gh pr comment 7 --body "Nachtrag: A1 erledigt"'), lesen), /PR 7 /, '--body ohne Raute: abgelehnt')
assert.equal(pruefe(bash('gh pr comment 7 --body "## Nachtrag: A1 erledigt"'), lesen), null, '--body mit Raute: durch')
assert.equal(pruefe(bash('gh pr comment 7 --body-file fehlt.md'), lesen), null, 'nicht lesbare Datei: kein Urteil')
assert.equal(pruefe(bash('gh pr view 7'), lesen), null, 'kein Kommentar')
assert.equal(pruefe({ tool_name: 'Read', tool_input: {} }, lesen), null, 'anderes Werkzeug')
assert.match(pruefe(bash('gh pr comment 1 --body-file b.md && gh pr comment 2 --body-file a.md'), lesen), /PR 2 /, 'zweiter Aufruf im selben Befehl')

console.log('nachtrag-format-tor: 22 Fälle grün')
