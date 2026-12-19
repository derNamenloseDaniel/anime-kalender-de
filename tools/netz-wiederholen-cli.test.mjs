/**
 * tools/netz-wiederholen.mjs: Exit 3 („nicht prüfbar (Netz)“, tools/netz-exit.mjs) einmal wiederholen für die einzeln verketteten Skripte von `check:bestand` (19.12.2026, Lücke von PR 7357).
 * Rollen (je zwei Glieder): Netz kurz weg (erst 3, dann 0) → Exit 0, zwei Läufe; Netz bleibt weg (zweimal 3) → Exit 3 (nie grün) mit Zeile „bleibt nicht prüfbar (Netz)“, zwei Läufe;
 * echtes Urteil (Exit 1) → Exit 1, ein Lauf; grün → Exit 0, ein Lauf. Fake-`npm` über `npm_execpath`. Dazu die Kette in package.json selbst.
 * Aufruf: node tools/netz-wiederholen-cli.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { mitNetzWiederholung } from './netz-wiederholen.mjs'
import { restSkripte } from './pr-bestand-vergleich.mjs'

const WURZEL = resolve(import.meta.dirname, '..')
const ordner = mkdtempSync(join(tmpdir(), 'netz-cli-'))
const posix = (p) => p.replace(/\\/g, '/')

// Fake-npm: `npm run <skript>` hängt ein Zeichen an <skript>.zaehler und liefert die Exit-Codes aus <skript>.codes der Reihe nach (der letzte gilt weiter).
const fakeNpm = join(ordner, 'npm-cli.mjs')
writeFileSync(
  fakeNpm,
  `import { appendFileSync, readFileSync } from 'node:fs'
const skript = process.argv[3]
const z = ${JSON.stringify(posix(ordner))} + '/' + skript.replace(/[^a-z0-9-]/g, '_')
appendFileSync(z + '.zaehler', 'x')
const n = readFileSync(z + '.zaehler', 'utf8').length
const codes = readFileSync(z + '.codes', 'utf8').split(',').map(Number)
console.log('Lauf ' + n + ' von ' + skript)
process.exit(codes[Math.min(n, codes.length) - 1])
`,
)
const lauf = (skript, codes) => {
  writeFileSync(join(ordner, `${skript.replace(/[^a-z0-9-]/g, '_')}.codes`), codes)
  const r = spawnSync(process.execPath, [join(import.meta.dirname, 'netz-wiederholen.mjs'), skript], { encoding: 'utf8', timeout: 60_000, env: { ...process.env, npm_execpath: fakeNpm, NETZ_WIEDERHOLEN_PAUSE_S: '0.05' } })
  const laeufe = (() => {
    try {
      return readFileSync(join(ordner, `${skript.replace(/[^a-z0-9-]/g, '_')}.zaehler`), 'utf8').length
    } catch {
      return 0
    }
  })()
  return { status: r.status, laeufe, aus: r.stdout + r.stderr }
}

try {
  // Einheit mitNetzWiederholung (Fakes ohne Prozess).
  const folge = (codes) => {
    let n = 0
    return { lauf: async () => ({ status: codes[Math.min(n++, codes.length - 1)] }), laeufe: () => n }
  }
  const proben = [
    [[3, 0], { status: 0, wiederholt: true, netz: false, laeufe: 2 }],
    [[3, 3, 0], { status: 3, wiederholt: true, netz: true, laeufe: 2 }],
    [[3, 1], { status: 1, wiederholt: true, netz: false, laeufe: 2 }],
    [[1], { status: 1, wiederholt: false, netz: false, laeufe: 1 }],
    [[0], { status: 0, wiederholt: false, netz: false, laeufe: 1 }],
  ]
  for (const [codes, soll] of proben) {
    const f = folge(codes)
    const r = await mitNetzWiederholung(f.lauf, { pauseS: 0.01 })
    assert.deepEqual({ status: r.status, wiederholt: r.wiederholt, netz: r.netz, laeufe: f.laeufe() }, soll, `Codes ${codes}`)
  }
  console.log('  ✓ mitNetzWiederholung: Exit 3 einmal, alles andere einmalig')

  // Kommandozeile mit Fake-npm.
  let r = lauf('check:kurz-1', '3,0')
  assert.deepEqual([r.status, r.laeufe], [0, 2], `kurz-1: ${r.aus}`)
  r = lauf('check:kurz-2', '3,0')
  assert.deepEqual([r.status, r.laeufe], [0, 2], `kurz-2: ${r.aus}`)
  r = lauf('check:weg-1', '3,3,3')
  assert.deepEqual([r.status, r.laeufe], [3, 2], `weg-1 (keine Schleife, Exit 3 bleibt): ${r.aus}`)
  assert.match(r.aus, /netz-wiederholen: check:weg-1: Exit 3 \(Netz\), einmal nach 0\.05 s wiederholt: bleibt nicht prüfbar \(Netz\), kein Urteil, ROT\./)
  r = lauf('check:weg-2', '3,3,3')
  assert.deepEqual([r.status, r.laeufe], [3, 2], `weg-2: ${r.aus}`)
  r = lauf('check:urteil-1', '1')
  assert.deepEqual([r.status, r.laeufe], [1, 1], `urteil-1 (Exit 1 nie wiederholt): ${r.aus}`)
  assert.doesNotMatch(r.aus, /netz-wiederholen:/)
  r = lauf('check:urteil-2', '3,1')
  assert.deepEqual([r.status, r.laeufe], [1, 2], `urteil-2 (nach Exit 3 zählt das Urteil): ${r.aus}`)
  assert.doesNotMatch(r.aus, /bleibt nicht prüfbar/)
  r = lauf('check:gruen-1', '0')
  assert.deepEqual([r.status, r.laeufe], [0, 1], `gruen-1: ${r.aus}`)
  r = lauf('check:gruen-2', '0')
  assert.deepEqual([r.status, r.laeufe], [0, 1], `gruen-2: ${r.aus}`)
  // Ohne npm_execpath (nicht über `npm run` gestartet): Aufruffehler Exit 2, nie still grün.
  const ohne = spawnSync(process.execPath, [join(import.meta.dirname, 'netz-wiederholen.mjs'), 'check:x'], { encoding: 'utf8', timeout: 60_000, env: { ...process.env, npm_execpath: '' } })
  assert.equal(ohne.status, 2)
  console.log('  ✓ Kommandozeile: kurz weg Exit 0, bleibt weg Exit 3, Urteil Exit 1, grün Exit 0, je zwei Fälle')

  // Die Kette in package.json: jedes Glied außer der Liste (die der Pool wiederholt) läuft über das Werkzeug; restSkripte liest beide Schreibweisen.
  const pkg = JSON.parse(readFileSync(join(WURZEL, 'package.json'), 'utf8'))
  const glieder = pkg.scripts['check:bestand'].split('&&').map((g) => g.trim())
  assert.ok(glieder.length >= 10)
  for (const g of glieder) {
    if (g === 'npm run check:bestand-liste') continue
    assert.match(g, /^node tools\/netz-wiederholen\.mjs check:[\w-]+$/, `Glied ohne Wiederholung: ${g}`)
  }
  assert.equal(glieder.at(-1), 'npm run check:bestand-liste', 'die Liste läuft über den Pool (check-logic-alle.mjs)')
  const rest = restSkripte(pkg)
  assert.equal(rest.length, glieder.length - 1)
  assert.ok(rest.every((s) => s in pkg.scripts), 'jedes Glied nennt ein vorhandenes Skript')
  assert.deepEqual(restSkripte({ scripts: { 'check:bestand': 'npm run a && node tools/netz-wiederholen.mjs b' } }), ['a', 'b'])
  assert.throws(() => restSkripte({ scripts: { 'check:bestand': 'node tools/netz-wiederholen.mjs a b' } }), /ist kein/)
  console.log('  ✓ package.json: jedes Glied von check:bestand mit Wiederholung')
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
console.log('netz-wiederholen-cli.test: ok')
