/** Test zu `abhaengigkeits-graph.mjs`: was als Verweis zählt, Rückwärtskanten und Abstände. */
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { abhaengige, istPruefung, istQuelle, rueckwaerts, verweise } from './abhaengigkeits-graph.mjs'

let anzahl = 0
function gleich(name, ist, soll) {
  anzahl++
  assert.deepEqual(ist, soll, `${name}: ${JSON.stringify(ist)}`)
}

const DA = new Set(['shared/a.ts', 'shared/b.ts', 'shared/typ.ts', 'web/src/lib/w.tsx', 'web/src/kasten/index.tsx', 'tools/h.mjs', 'tools/lib.sh', 'tools/start.sh', 'tools/x.test.mjs', 'tools/c.cjs', 'pipeline/lib/p.ts', 'pipeline/check-p.ts', 'tools/liste.txt'])
const von = (pfad, text) => [...verweise(pfad, text, (p) => DA.has(p))].sort()
gleich('Import, Export, dynamisch, require, URL', von('tools/n.ts', "import { a } from '../shared/a.ts'\nexport * from '../shared/b.ts'\nawait import('./h.mjs')\nrequire('./c.cjs')\nnew URL('./liste.txt', import.meta.url)\n"), ['shared/a.ts', 'shared/b.ts', 'tools/c.cjs', 'tools/h.mjs', 'tools/liste.txt'])
gleich('Alias @shared und @/, Ordner-Index, fehlende Endung, .js meint .ts', von('web/src/n.tsx', "import a from '@shared/a'\nimport { w } from '@/lib/w.tsx'\nimport k from './kasten'\nimport b from '../../shared/b.js'\n"), ['shared/a.ts', 'shared/b.ts', 'web/src/kasten/index.tsx', 'web/src/lib/w.tsx'])
gleich('mehrzeiliger Import; ein Glob in einem String verschluckt ihn nicht', von('tools/n.ts', "const g = 'web/**/*.ts'\nimport {\n  a,\n} from '../shared/a.ts'\n/* Ende */\n"), ['shared/a.ts'])
gleich('reine Typ-Importe zählen nicht, der Import dahinter schon', von('tools/n.ts', "import type { T } from '../shared/typ.ts'\nexport type { U } from '../shared/typ.ts'\nimport { a } from '../shared/a.ts'\n"), ['shared/a.ts'])
gleich('gemischter Import mit type-Glied zählt', von('tools/n.ts', "import { type T, x } from '../shared/typ.ts'\n"), ['shared/typ.ts'])
gleich('Pakete, unbekannte Ziele und die Datei selbst zählen nicht', von('tools/h.mjs', "import fs from 'node:fs'\nimport ts from 'typescript'\nimport './weg.mjs'\nimport './h.mjs'\n"), [])
const PFADTEXT = "// siehe tools/c.cjs\n * auch pipeline/lib/p.ts\nconst k = ['h.mjs', 'tools/start.sh', 'pipeline/check-p.ts'] // und tools/lib.sh\n"
gleich('Prüfdatei: Repo-Pfad und Nachbarname zählen, Kommentare nicht', von('tools/x.test.mjs', PFADTEXT), ['pipeline/check-p.ts', 'tools/h.mjs', 'tools/start.sh'])
gleich('Modul: Pfade im Text zählen nicht', von('tools/n.mjs', PFADTEXT), [])
gleich('Shell: Aufruf und BASH_SOURCE', von('tools/start.sh', '# tools/c.cjs\nnode tools/h.mjs x\nsource $(dirname "${BASH_SOURCE[0]}")/lib.sh\n'), ['tools/h.mjs', 'tools/lib.sh'])
gleich('Shell außerhalb von tools/: der Nachbar liegt nicht in tools/', von('.claude/start.sh', 'source $(dirname "${BASH_SOURCE[0]}")/lib.sh\n'), [])
gleich('Prüfdateien dem Namen nach', ['tools/a.test.ts', '.claude/hooks/a-test.mjs', 'pipeline/check-a.ts', 'tools/attest.mjs', 'pipeline/lib/a.ts'].map(istPruefung), [true, true, true, false, false])
gleich('Quellen', ['a.ts', 'a.tsx', 'a.mjs', 'a.cjs', 'a.sh', 'a.json', 'a.md'].map(istQuelle), [true, true, true, true, true, false, false])

gleich('Nennung einer anderen Testdatei ist keine Kante', von('tools/n.test.mjs', "const beispiel = 'tools/x.test.mjs'\nconst n = 'x.test.mjs'\n"), [])
gleich('Import einer Testdatei zählt', von('tools/n.test.mjs', "import './x.test.mjs'\n"), ['tools/x.test.mjs'])

const TEXTE = new Map([
  ['shared/a.ts', "import { b } from './b.ts'\n"],
  ['shared/b.ts', "import { a } from './a.ts'\n"],
  ['pipeline/lib/p.ts', "import { a } from '../../shared/a.ts'\n"],
  ['pipeline/check-p.ts', "import { p } from './lib/p.ts'\n"],
  ['tools/x.test.mjs', "import { b } from '../shared/b.ts'\n"],
  ['tools/liste.txt', "import '../shared/a.ts'\n"],
])
const ZURUECK = rueckwaerts(TEXTE, DA)
gleich('Abstände über einen Kreis, Blätter ohne eigenen Text', [...abhaengige(ZURUECK, ['shared/b.ts'])].sort(), [['pipeline/check-p.ts', 3], ['pipeline/lib/p.ts', 2], ['shared/a.ts', 1], ['shared/b.ts', 0], ['tools/x.test.mjs', 1]])
gleich('unbekannte Datei: nur sie selbst', [...abhaengige(ZURUECK, ['docs/x.md'])], [['docs/x.md', 0]])

// Am echten Bestand (23.12.2026): die langsamen Prüfungen des Zug-Werkzeugs hingen nur über Beispielpfade an Webseite und Worker, das Zug-Tor wählte sie
// deshalb für reine Webseiten-PRs. Wird das rot, nennt die Meldung die Prüfung: meist steht irgendwo auf dem Weg ein Beispielpfad als Text (zusammensetzen).
const WURZEL = fileURLToPath(new URL('..', import.meta.url))
const BESTAND = new Set(execFileSync('git', ['-C', WURZEL, 'ls-files', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28, timeout: 30_000 }).split('\0').filter((p) => p !== '' && existsSync(WURZEL + p)))
const ECHT = rueckwaerts(new Map([...BESTAND].filter(istQuelle).map((p) => [p, readFileSync(WURZEL + p, 'utf8')])), BESTAND)
const AN_DER_SEITE = abhaengige(ECHT, ['web/src/App.tsx', 'web/src/lib/newsletterSync.ts', 'web/src/lib/i18n-spaet.ts', 'worker/src/index.ts'])
gleich('die Probe sieht Abhängige', AN_DER_SEITE.size > 4, true)
for (const p of ['tools/zug-fahrt.test.mjs', 'tools/pr-vorpruefung-lauf.test.mjs']) {
  gleich(`${p} ist vorhanden`, BESTAND.has(p), true)
  gleich(`${p} hängt nicht an Webseite oder Worker`, AN_DER_SEITE.has(p), false)
}

console.log(`abhaengigkeits-graph.test: ${anzahl} Fälle grün`)
