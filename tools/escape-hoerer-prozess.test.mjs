// Prozess-Test von pipeline/check-escape-hoerer.ts: Exit-Code gegen einen Wegwerf-Baum (web/src), sauber, roher Hörer, ohne Helfer.
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const WURZEL = resolve(import.meta.dirname, '..')
const TSX = join(WURZEL, 'node_modules', 'tsx', 'dist', 'cli.mjs')
const ROH = "document.addEventListener('keydown', (e) => e.key === 'Escape' && zu())\n"
const EV_HOERER = "document.addEventListener(EV, (e) => e.key === 'Escape' && zu())\n"
const SAUBER = 'useEscape(true, () => zu())\n'

function baue(dateien) {
  const dir = mkdtempSync(join(tmpdir(), 'escape-hoerer-'))
  for (const [d, inhalt] of Object.entries(dateien)) {
    mkdirSync(join(dir, d, '..'), { recursive: true })
    writeFileSync(join(dir, d), inhalt)
  }
  return dir
}

function fahre(dir) {
  return spawnSync(process.execPath, [TSX, join(WURZEL, 'pipeline', 'check-escape-hoerer.ts'), '--wurzel', dir], { encoding: 'utf8', windowsHide: true, timeout: 120000 })
}

const helfer = 'web/src/lib/escape.ts'
const baeume = {
  sauber: baue({ [helfer]: ROH, 'web/src/components/a.tsx': SAUBER }),
  roh: baue({ [helfer]: ROH, 'web/src/components/a.tsx': ROH }),
  ohneHelfer: baue({ 'web/src/components/a.tsx': SAUBER }),
  ausnahmen: baue({ [helfer]: ROH, 'web/src/App.tsx': ROH, 'web/src/lib/use-einrollen.ts': ROH, 'web/src/lib/start-daten.ts': ROH, 'web/src/lib/idSet.ts': ROH }),
  keinHoerer: baue({ [helfer]: SAUBER, 'web/src/components/a.tsx': SAUBER }),
  zweiHoerer: baue({ [helfer]: ROH + ROH, 'web/src/components/a.tsx': SAUBER }),
  // Zwei Dateien mit gleichem Konstantennamen, Taste einmal vorn, einmal hinten: die Reihenfolge der Verzeichnisliste ist egal.
  konstanteAB: baue({ [helfer]: ROH, 'web/src/components/a.tsx': "const EV = 'keydown'\n", 'web/src/components/b.tsx': "const EV = 'click'\n", 'web/src/components/c.tsx': EV_HOERER }),
  konstanteBA: baue({ [helfer]: ROH, 'web/src/components/a.tsx': "const EV = 'click'\n", 'web/src/components/b.tsx': "const EV = 'keydown'\n", 'web/src/components/c.tsx': EV_HOERER }),
  ausnahmeLeer: baue({ [helfer]: ROH, 'web/src/App.tsx': SAUBER, 'web/src/lib/use-einrollen.ts': ROH, 'web/src/lib/start-daten.ts': ROH, 'web/src/lib/idSet.ts': ROH }),
}
try {
  const a = fahre(baeume.sauber)
  assert.equal(a.status, 0, a.stderr)
  assert.match(a.stdout, /^check-escape-hoerer: ok \(2 Dateien in web\/src, 5 Ausnahmen, 0 Meldungen\)/m)
  const b = fahre(baeume.roh)
  assert.equal(b.status, 1, b.stdout)
  assert.match(b.stderr, /web\/src\/components\/a\.tsx:1 roher Tastenhörer/)
  assert.match(b.stdout, /FEHLER \(2 Dateien in web\/src, 5 Ausnahmen, 1 Meldungen\)/)
  const d = fahre(baeume.ausnahmen)
  assert.equal(d.status, 0, d.stderr)
  assert.match(d.stdout, /^check-escape-hoerer: ok \(5 Dateien in web\/src, 5 Ausnahmen, 0 Meldungen\)/m)
  const e = fahre(baeume.ausnahmeLeer)
  assert.equal(e.status, 1, e.stdout)
  assert.match(e.stderr, /web\/src\/App\.tsx: steht in der Ausnahmeliste, hat aber keinen Tastenhörer mehr/)
  for (const [name, n] of [['keinHoerer', 0], ['zweiHoerer', 2]]) {
    const h = fahre(baeume[name])
    assert.equal(h.status, 1, `${name}: ${h.stdout}`)
    assert.match(h.stderr, new RegExp(`web/src/lib/escape\\.ts: ${n} Tastenhörer statt genau einem`))
  }
  for (const name of ['konstanteAB', 'konstanteBA']) {
    const k = fahre(baeume[name])
    assert.equal(k.status, 1, `${name}: ${k.stdout}`)
    assert.match(k.stderr, /web\/src\/components\/c\.tsx:1 roher Tastenhörer/, name)
  }
  const c = fahre(baeume.ohneHelfer)
  assert.equal(c.status, 1, c.stdout)
  assert.match(c.stderr, /web\/src\/lib\/escape\.ts fehlt/)
  console.log('escape-hoerer-prozess: ok (sauber Exit 0, roher Hörer Exit 1, Helfer fehlt Exit 1, vier Ausnahmen Exit 0, Ausnahme ohne Hörer Exit 1)')
} finally {
  for (const d of Object.values(baeume)) rmSync(d, { recursive: true, force: true })
}
