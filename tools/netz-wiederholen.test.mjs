/**
 * Exit 3 = „nicht prüfbar (Netz)“ (PR 7345): `tools/arbeiterpool.mjs` und `tools/check-logic-alle.mjs` wiederholen eine solche Prüfung genau einmal.
 * Rollen (je zwei Glieder): Netz kurz weg (erst Exit 3, dann 0) = grün; Netz bleibt weg (zweimal Exit 3) = rot „nicht prüfbar (Netz)“, nie grün, nie Verstoß;
 * echtes Urteil (Exit 1, auch nach Exit 3) = rot ohne Netz-Marke; grün (Exit 0) = ein einziger Lauf.
 * Aufruf: node tools/netz-wiederholen.test.mjs
 */
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { laufePool, NETZ_EXIT, starteMitWiederholung } from './arbeiterpool.mjs'

const WURZEL = resolve(import.meta.dirname, '..')
const ordner = mkdtempSync(join(tmpdir(), 'netz-wdh-'))
const posix = (p) => p.replace(/\\/g, '/')

/** Wegwerf-Prüfung: hängt je Lauf ein Zeichen an `<name>.zaehler` und liefert die Exit-Codes der Reihe nach (der letzte gilt weiter). */
function fake(name, codes) {
  const pfad = posix(join(ordner, `${name}.mjs`))
  const zaehler = posix(join(ordner, `${name}.zaehler`))
  writeFileSync(pfad, `import { appendFileSync, readFileSync } from 'node:fs'\nappendFileSync('${zaehler}', 'x')\nconst n = readFileSync('${zaehler}', 'utf8').length\nconst codes = ${JSON.stringify(codes)}\nconsole.log('Lauf ' + n)\nprocess.exit(codes[Math.min(n, codes.length) - 1])\n`)
  return { pfad, laeufe: () => { try { return readFileSync(zaehler, 'utf8').length } catch { return 0 } } }
}
const auftrag = (f) => ({ befehl: process.execPath, args: [f.pfad], cwd: WURZEL, env: process.env })
const stumm = { meldung: () => {} }

try {
  // Pool: je Rolle zwei Glieder.
  const kurz = [fake('kurz-1', [3, 0]), fake('kurz-2', [3, 0])]
  const weg = [fake('weg-1', [3, 3]), fake('weg-2', [3, 3])]
  const urteil = [fake('urteil-1', [1]), fake('urteil-2', [3, 1])]
  const gruen = [fake('gruen-1', [0]), fake('gruen-2', [0])]
  const alle = [...kurz, ...weg, ...urteil, ...gruen]
  const opt = { ...stumm, alle: true, wiederholeExit: NETZ_EXIT, pauseS: 0.05 }
  const r = await laufePool(alle.map(auftrag), opt)
  const rot = Object.fromEntries(r.rote.map((x) => [x.index, x]))
  const idx = (f) => alle.indexOf(f)
  for (const f of kurz) {
    assert.equal(f.laeufe(), 2, 'Netz kurz weg: genau eine Wiederholung')
    assert.ok(!rot[idx(f)], 'Netz kurz weg: nach der Wiederholung grün')
  }
  for (const f of weg) {
    assert.equal(f.laeufe(), 2, 'Netz bleibt weg: eine Wiederholung, keine Schleife')
    assert.equal(rot[idx(f)]?.status, 3, 'Netz bleibt weg: rot mit Exit 3 (nie grün)')
    assert.equal(rot[idx(f)].netz, true, 'Netz bleibt weg: als Netz markiert (kein Verstoß)')
  }
  assert.equal(urteil[0].laeufe(), 1, 'Exit 1 wird nie wiederholt')
  assert.equal(rot[idx(urteil[0])].netz, false, 'Exit 1 ist ein Urteil, keine Netz-Marke')
  assert.equal(urteil[1].laeufe(), 2, 'erst Exit 3, dann echtes Urteil: wiederholt')
  assert.equal(rot[idx(urteil[1])].status, 1, 'das Urteil der Wiederholung zählt')
  assert.equal(rot[idx(urteil[1])].netz, false, 'das echte Urteil trägt keine Netz-Marke')
  for (const f of gruen) assert.equal(f.laeufe(), 1, 'grün: ein einziger Lauf')
  assert.equal(r.rote.length, 4, 'rot sind genau die zwei Netz-Dauerfälle und die zwei Urteile')

  // Ohne `wiederholeExit` bleibt es beim alten Verhalten: Exit 3 ist ein einfaches Rot, ein Lauf.
  const alt = fake('alt-1', [3, 0])
  const ra = await laufePool([auftrag(alt)], { ...stumm, alle: true })
  assert.equal(alt.laeufe(), 1, 'ohne wiederholeExit keine Wiederholung')
  assert.equal(ra.rote[0].status, 3)
  assert.equal(ra.rote[0].netz, false)
  const e = await starteMitWiederholung(auftrag(fake('direkt-1', [3, 0])), 60, { wiederholeExit: 3, pauseS: 0.05 })
  assert.equal(e.status, 0, 'starteMitWiederholung: Wiederholung grün zählt')
  assert.ok(e.teile.some(([, d]) => String(d).includes('einmal wiederholt')), 'die Wiederholung steht im Log')

  // Läufer: Wegwerf-Liste, je Rolle zwei Glieder, mit --alle und kurzer Pause.
  const liste = [fake('l-kurz-1', [3, 0]), fake('l-kurz-2', [3, 0]), fake('l-weg-1', [3, 3]), fake('l-weg-2', [3, 3]), fake('l-gruen-1', [0]), fake('l-gruen-2', [0])]
  writeFileSync(join(ordner, 'liste.txt'), `${liste.map((f) => f.pfad).join('\n')}\n`)
  const env = { ...process.env, NETZ_WIEDERHOLEN_PAUSE_S: '0.05' }
  delete env.CI
  const lauf = spawnSync(process.execPath, [join(WURZEL, 'tools/check-logic-alle.mjs'), join(ordner, 'liste.txt'), 'wegwerf', '--alle'], { cwd: WURZEL, encoding: 'utf8', env, timeout: 120_000 })
  const text = `${lauf.stdout}\n${lauf.stderr}`
  assert.equal(lauf.status, 1, `rot, weil zwei Prüfungen dauerhaft nicht prüfbar sind: ${text}`)
  assert.match(text, /wegwerf: 2 von 6 Prüfungen rot/, 'genau die zwei Dauerfälle sind rot, die zwei kurzen Ausfälle nicht')
  for (const f of liste.slice(2, 4)) {
    assert.ok(text.includes(`${f.pfad} (nicht prüfbar (Netz))`), `Liste der roten nennt „nicht prüfbar (Netz)“ für ${f.pfad}`)
    assert.ok(text.includes(`wegwerf: ${f.pfad}: nicht prüfbar (Netz), auch nach einer Wiederholung (Exit 3)`), 'eigene, klar benannte Zeile')
  }
  for (const f of [...liste.slice(0, 2), ...liste.slice(4)]) assert.ok(!text.includes(`- ${f.pfad}`), `${f.pfad} ist nicht rot`)
  assert.ok(!/VERSTÖSSE/.test(text), 'nie ein Verstoß gemeldet')

  // Ohne --alle: Exit-Code der Netz-Prüfung (3) bleibt, die Meldung nennt „nicht prüfbar (Netz)“.
  writeFileSync(join(ordner, 'liste2.txt'), `${liste.slice(2, 4).map((f) => f.pfad).join('\n')}\n`)
  const einzeln = spawnSync(process.execPath, [join(WURZEL, 'tools/check-logic-alle.mjs'), join(ordner, 'liste2.txt'), 'wegwerf'], { cwd: WURZEL, encoding: 'utf8', env, timeout: 120_000 })
  assert.equal(einzeln.status, 3, `Exit 3 bleibt: ${einzeln.stderr}`)
  assert.match(einzeln.stderr, /ist nicht prüfbar \(Netz\) und damit rot/)
  console.log('netz-wiederholen: alle Zusicherungen gehalten.')
} finally {
  rmSync(ordner, { recursive: true, force: true })
}
