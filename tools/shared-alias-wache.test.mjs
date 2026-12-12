/**
 * Test für tools/shared-alias-wache.mjs (keine `@shared/`-Importe unter shared/).
 * Fixture im Wegwerf-Ordner; echter Baum: Grenze 0 (Stand origin/zug 12.12.2026).
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { findeAliasImporte } from './shared-alias-wache.mjs'

const w = mkdtempSync(join(tmpdir(), 'alias-wache-'))
try {
  const schreibe = (pfad, text) => {
    mkdirSync(join(w, pfad, '..'), { recursive: true })
    writeFileSync(join(w, pfad), text)
  }
  // Zwei Treffer je Rolle: statischer Import (Zeile 2 bzw. 1) und dynamischer Import, in Datei und Unterordner.
  schreibe('shared/a.ts', "import type { X } from './types.ts'\nimport type { T } from '@shared/types.ts'\n")
  schreibe('shared/unter/b.ts', 'import { Y } from "@shared/y.ts"\nimport { Q } from "@shared/q.ts"\n')
  schreibe('shared/unter/tief/c.ts', "export const m = () => import('@shared/m.ts')\n")
  schreibe('shared/d.mjs', "const r = require('@shared/r.cjs')\n")
  schreibe('shared/e.ts', "import '@shared/seiteneffekt.ts'\n")
  // Kein Fund: relativ, Kommentar, ähnlicher Alias, Datei außerhalb shared/, Nicht-Quelltext.
  schreibe('shared/ok1.ts', "import { A } from './a.ts'\nimport { B } from '../shared/b.ts'\n")
  schreibe('shared/ok2.ts', "// import { A } from '@shared/a.ts'\n * from '@shared/x'\nimport { C } from '@sharedx/c.ts'\nconst s = '@shared/text'\n")
  schreibe('pipeline/p.ts', "import { A } from '@shared/a.ts'\n")
  schreibe('shared/notiz.md', "from '@shared/types.ts'\n")

  assert.deepEqual(findeAliasImporte(w), [
    { datei: 'shared/a.ts', zeile: 2 },
    { datei: 'shared/d.mjs', zeile: 1 },
    { datei: 'shared/e.ts', zeile: 1 },
    { datei: 'shared/unter/b.ts', zeile: 1 },
    { datei: 'shared/unter/b.ts', zeile: 2 },
    { datei: 'shared/unter/tief/c.ts', zeile: 1 },
  ])

  // Basisbeleg: als Prozess, Exit 1 mit Datei:Zeile in der Meldung.
  const rot = spawnSync(process.execPath, [join(import.meta.dirname, 'shared-alias-wache.mjs'), w], { encoding: 'utf8', timeout: 30000 })
  assert.equal(rot.status, 1)
  assert.match(rot.stderr, /shared\/a\.ts:2:/)
  assert.match(rot.stderr, /shared\/unter\/tief\/c\.ts:1:/)

  // Bereinigte Kulisse: grün, Exit 0.
  rmSync(join(w, 'shared'), { recursive: true, force: true })
  schreibe('shared/ok.ts', "import { A } from './a.ts'\n")
  assert.deepEqual(findeAliasImporte(w), [])
  const gruen = spawnSync(process.execPath, [join(import.meta.dirname, 'shared-alias-wache.mjs'), w], { encoding: 'utf8', timeout: 30000 })
  assert.equal(gruen.status, 0)
} finally {
  rmSync(w, { recursive: true, force: true })
}

// Echter Baum: Grenze 0.
assert.deepEqual(findeAliasImporte(process.cwd()), [])
console.log('shared-alias-wache.test: grün (Fixture, Prozess, echter Baum 0)')
