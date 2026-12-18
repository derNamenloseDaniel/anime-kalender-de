// Test: node tools/wissen-abschnitt.test.mjs
// Abschnitt lesen aus einer ganzen Datei und aus einem Teile-Ordner (mit Fortsetzungen in Zahlenreihenfolge, auch Teil 10 nach Teil 2).
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { leseAbschnitt } from './wissen-abschnitt.mjs'

const w = fs.mkdtempSync(path.join(os.tmpdir(), 'wissen-abschnitt-'))
const schreibe = (rel, t) => { fs.mkdirSync(path.dirname(path.join(w, rel)), { recursive: true }); fs.writeFileSync(path.join(w, rel), t) }
schreibe('docs/wissen/ganz.md', '# Ganz\n\n## Eins (x)\n\nA\n\n## Zwei\n\nB\n')
assert.equal(leseAbschnitt(w, 'ganz', 'Zwei'), '## Zwei\n\nB\n')
assert.equal(leseAbschnitt(w, 'ganz', 'Eins'), '## Eins (x)\n\nA\n\n')
assert.equal(leseAbschnitt(w, 'ganz', 'Drei'), null)

schreibe('docs/wissen/teile/register.md', '## Register der Zugänge (08.10.2026)\n\nTeil eins\n')
for (const n of [2, 10, 3]) schreibe(`docs/wissen/teile/register-teil-${n}.md`, `<!-- Fortsetzung von „Register der Zugänge (08.10.2026)“ (Teil ${n} von 10), Teil 1: register.md -->\nTeil ${n}\n`)
schreibe('docs/wissen/teile/register-teil-4.md', '<!-- Fortsetzung von „Anderes“ (Teil 4 von 4), Teil 1: anderes.md -->\nfremd\n')
schreibe('docs/wissen/teile/anderes.md', '## Anderes\n\nx\n')
assert.equal(leseAbschnitt(w, 'teile', 'Register der Zugänge'), '## Register der Zugänge (08.10.2026)\n\nTeil eins\nTeil 2\nTeil 3\nTeil 10\n')
assert.equal(leseAbschnitt(w, 'teile', 'Anderes'), '## Anderes\n\nx\n')
assert.equal(leseAbschnitt(w, 'teile', 'Fehlt'), null)
fs.rmSync(w, { recursive: true, force: true })
console.log('wissen-abschnitt: ok')
