/**
 * Tests für tools/temp-lauf.mjs und die Ratsche tools/temp-leck-pruefen.mjs (N-767, 19.12.2026).
 * Lauf: ein Kindprozess legt über die gesetzten Variablen einen mkdtemp-Ordner an und endet rot (`process.exit(1)`); danach muss das gefakte Temp leer sein.
 * Ratsche: rote, grüne und Nachzieh-Fälle der reinen Funktionen, dazu der echte Bestand gegen die eigene Grenze.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { LAUF_PRAEFIX, tempLauf, umgebungMit } from './temp-lauf.mjs'
import { bestand, gesenkteGrenze, istAusLecks, nachziehHinweise, ratscheRot } from './temp-leck-pruefen.mjs'

const fehler = []
const pruefe = (name, ok) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}`)
}
const hier = fileURLToPath(new URL('./temp-lauf.mjs', import.meta.url))

// Umgebung: alle drei Variablen.
const u = umgebungMit('/x', { A: '1' })
pruefe('umgebungMit setzt TMPDIR, TEMP und TMP, behält den Rest', u.TMPDIR === '/x' && u.TEMP === '/x' && u.TMP === '/x' && u.A === '1')

const basis = mkdtempSync(join(tmpdir(), 'temp-lauf-basis-'))
try {
  // Direkt: Ordner entsteht, aufraeumen löscht ihn, zweimal ist harmlos.
  const l = tempLauf(basis)
  pruefe('tempLauf legt den Ordner mit Präfix im Basis-Ordner an', existsSync(l.ordner) && l.ordner.startsWith(join(basis, LAUF_PRAEFIX)))
  pruefe('Ordnername ist klein geschrieben mit sechs Zeichen Rest (Hook hauptordner-sperre.js schreibt Pfade klein)', /^lauf-temp-[0-9a-f]{6}$/.test(l.ordner.slice(basis.length + 1)))
  pruefe('tempLauf.umgebung nennt das ursprüngliche Temp als AK_TEMP_BASIS', l.umgebung().AK_TEMP_BASIS === basis)
  pruefe('tempLauf.umgebung nennt den Ordner dreimal', l.umgebung().TMPDIR === l.ordner && l.umgebung().TEMP === l.ordner && l.umgebung().TMP === l.ordner)
  l.aufraeumen()
  l.aufraeumen()
  pruefe('aufraeumen löscht den Ordner (und zweimal ist harmlos)', !existsSync(l.ordner))

  // Kindprozess: Test-Leck im Lauf-Ordner, Ende rot und per Signal.
  const kind = join(basis, 'kind.mjs')
  const kopf = `import { mkdtempSync, writeFileSync } from 'node:fs'\nimport { tmpdir } from 'node:os'\nimport { join } from 'node:path'\nimport { spawnSync } from 'node:child_process'\nimport { tempLauf } from ${JSON.stringify(new URL(`file://${hier}`).href)}\n`
  const rumpf = `const l = tempLauf(${JSON.stringify(basis)})\nspawnSync(process.execPath, ['-e', "const {mkdtempSync}=require('node:fs');const {tmpdir}=require('node:os');const {join}=require('node:path');mkdtempSync(join(tmpdir(),'leck-'))"], { env: l.umgebung(process.env), timeout: 30000 })\n`
  writeFileSync(kind, `${kopf}${rumpf}process.exit(1)\n`)
  const r = spawnSync(process.execPath, [kind], { encoding: 'utf8', timeout: 30000 })
  const uebrig = readdirSync(basis).filter((n) => n !== 'kind.mjs')
  pruefe('Roter Lauf (Exit 1): der Lauf-Ordner samt Leck des Kindes ist weg', r.status === 1 && uebrig.length === 0)

  writeFileSync(kind, `${kopf}${rumpf}setInterval(() => {}, 1000)\nprocess.stdout.write('bereit\\n')\n`)
  const k2 = spawnSync(process.execPath, ['-e', `const {spawn}=require('node:child_process');const c=spawn(process.execPath,[${JSON.stringify(kind)}],{stdio:['ignore','pipe','inherit']});c.stdout.once('data',()=>{c.kill('SIGTERM')});c.on('exit',(code,sig)=>process.exit(code===143||sig==='SIGTERM'?0:7))`], { encoding: 'utf8', timeout: 20000 })
  pruefe('SIGTERM: der Lauf-Ordner ist weg', k2.status === 0 && readdirSync(basis).filter((n) => n !== 'kind.mjs').length === 0)
} finally {
  rmSync(basis, { recursive: true, force: true })
}

// Ratsche: reine Funktionen.
const eigen = { 'tools/a.mjs': 1, 'tools/b.mjs': 1 }
pruefe('istAusLecks: sortiert, je Datei 1', JSON.stringify(istAusLecks(['tools/b.mjs', 'tools/a.mjs'])) === JSON.stringify(eigen))
pruefe('Ratsche grün: Ist gleich der Grenze', ratscheRot(eigen, eigen, null).length === 0)
pruefe('Ratsche rot: neue leckende Datei', ratscheRot({ ...eigen, 'tools/c.mjs': 1 }, eigen, null).length === 1)
pruefe('Ratsche grün: Datei behoben', ratscheRot({ 'tools/a.mjs': 1 }, eigen, null).length === 0)
pruefe('Ratsche rot: Grenzdatei hebt über die Basis', ratscheRot(eigen, eigen, { 'tools/a.mjs': 1 }).length >= 1)
pruefe('Ratsche rot: Grenzdatei hebt an, obwohl das Ist darunter liegt', ratscheRot({ 'tools/a.mjs': 1 }, eigen, { 'tools/a.mjs': 1 }).length === 1)
pruefe('Ratsche rot: Ist über der Basis (neue Datei gegen Basis)', ratscheRot({ ...eigen, 'tools/c.mjs': 1 }, { ...eigen, 'tools/c.mjs': 1 }, eigen).length >= 1)
pruefe('Nachziehen: behobene Datei wird genannt', nachziehHinweise({ 'tools/a.mjs': 1 }, eigen).join() === 'tools/b.mjs: leckt nicht mehr')
pruefe('Festschreiben senkt und erhöht nie', JSON.stringify(gesenkteGrenze({ 'tools/a.mjs': 1, 'tools/c.mjs': 1 }, eigen)) === JSON.stringify({ 'tools/a.mjs': 1 }))

// Echter Bestand: die Grenze im Repo stimmt mit dem Ist überein (sonst Nachziehen nötig oder ein neues Leck).
const wurzel = fileURLToPath(new URL('../', import.meta.url))
const b = bestand(wurzel, {}, { argument: process.argv[2] })
pruefe(`Bestand: keine roten Zeilen (${b.rot.join('; ')})`, b.rot.length === 0)

if (fehler.length > 0) {
  console.error(`temp-lauf.test: ${fehler.length} rot`)
  process.exit(1)
}
console.log('temp-lauf.test: ok')
