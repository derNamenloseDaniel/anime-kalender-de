/**
 * tools/start-budget-basis.mjs: Zeile, Messung an einem echten Wegwerf-Repo (git, Worktree, Bau per Attrappe) und die Verdrahtung in der Kette.
 */
import { spawnSync } from 'node:child_process'
import { randomBytes } from 'node:crypto'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { parse } from 'yaml'
import { pruefeKette } from './pr-kette-pruefen.mjs'
import { BAU_SCHRITTE, fuehreAus, lauf, startBytes, zeile } from './start-budget-basis.mjs'

// Ein vom Prüflauf vorgeladener tsx-Lader (NODE_OPTIONS) fände im Wegwerf-Repo kein echtes tsx.
delete process.env.NODE_OPTIONS
const fehler = []
const pruefe = (name, ok, info) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${info === undefined ? '' : ` — ${JSON.stringify(info)}`}`)
}

pruefe('Zeile: Anstieg mit Vorzeichen', zeile(102_400, 104_448) === 'start-budget: Basis 100.0 KB, PR 102.0 KB, Änderung +2.0 KB, Grenze 190.0 KB', zeile(102_400, 104_448))
pruefe('Zeile: Rückgang mit Minus', zeile(104_448, 102_400).includes('Änderung -2.0 KB'))
pruefe('Zeile: ohne Basis mit Grund, ohne Änderung', zeile(null, 102_400, 'git fetch gescheitert') === 'start-budget: Basis nicht messbar (git fetch gescheitert), PR 100.0 KB, Grenze 190.0 KB', zeile(null, 102_400, 'git fetch gescheitert'))
pruefe('Zeile: PR nicht messbar', zeile(102_400, null).includes('PR nicht messbar'))

// Wegwerf-Repo: HEAD^1 hat die kleine, HEAD die große Startdatei; die Bauschritte sind Attrappen, die `dist/` aus `seite.js` schreiben.
const wurzel = fs.mkdtempSync(path.join(os.tmpdir(), 'start-basis-test-'))
const git = (...args) => spawnSync('git', ['-C', wurzel, ...args], { encoding: 'utf8', timeout: 60_000 })
const schreibe = (name, inhalt) => {
  fs.mkdirSync(path.dirname(path.join(wurzel, name)), { recursive: true })
  fs.writeFileSync(path.join(wurzel, name), inhalt)
}
const BAUE = "const fs=require('fs');fs.mkdirSync('dist/data',{recursive:true});fs.copyFileSync('seite.js','dist/a.js');fs.writeFileSync('dist/a.css','a{}');fs.writeFileSync('dist/data/w.json','{}');fs.writeFileSync('dist/index.html','<script src=\"/a.js\"></script><link rel=\"stylesheet\" href=\"/a.css\"><script>teil = [\"w\"]</script>')\n"
const NICHTS = '\n'
for (const [skript] of BAU_SCHRITTE) schreibe(skript, skript.includes('vite') ? BAUE : NICHTS)
schreibe('.gitignore', 'node_modules\ndist\n')
schreibe('seite.js', randomBytes(2048).toString('hex'))
git('init', '-q')
git('config', 'user.email', 'test@example.invalid')
git('config', 'user.name', 'test')
git('add', '-A')
git('commit', '-qm', 'basis')
schreibe('seite.js', randomBytes(8192).toString('hex'))
git('commit', '-qam', 'pr')
spawnSync(process.execPath, ['node_modules/vite/bin/vite.js'], { cwd: wurzel, timeout: 60_000 })

const ausgaben = []
const code = lauf({ sha: '', wurzel, ausgabe: (z) => ausgaben.push(z) })
const m = /^start-budget: Basis ([\d.]+) KB, PR ([\d.]+) KB, Änderung \+([\d.]+) KB/.exec(ausgaben[0] ?? '')
pruefe('lauf: Exit 0, eine Zeile, Basis kleiner als PR', code === 0 && ausgaben.length === 1 && m !== null && Number(m[1]) < Number(m[2]) && Number(m[3]) > 2, ausgaben)
pruefe('lauf: Worktree wieder entfernt, node_modules des PR unberührt', git('worktree', 'list').stdout.trim().split('\n').length === 1 && fs.existsSync(path.join(wurzel, 'node_modules/vite/bin/vite.js')))

const stumm = (befehl, args, optionen) => fuehreAus(befehl, args, { ...optionen, stdio: 'ignore' })
const rot = []
pruefe('lauf: git fetch scheitert -> Exit 0 mit Grund', lauf({ sha: 'f'.repeat(40), wurzel, fuehre: stumm, ausgabe: (z) => rot.push(z) }) === 0 && rot[0].includes('Basis nicht messbar (git fetch gescheitert)'), rot)
const bau = []
lauf({ sha: '', wurzel, fuehre: (b, a, o) => (b === process.execPath ? 1 : stumm(b, a, o)), ausgabe: (z) => bau.push(z) })
pruefe('lauf: Bau der Basis scheitert -> Grund, PR-Wert bleibt', /Basis nicht messbar \(Bau der Basis gescheitert: build\), PR [\d.]+ KB/.test(bau[0] ?? ''), bau)
pruefe('startBytes: fehlende Datei ergibt null', startBytes(path.join(wurzel, 'gibt-es-nicht')) === null)
fs.rmSync(wurzel, { recursive: true, force: true })

// Verdrahtung: Die Bauschritte sind die aus package.json, der Kettenschritt steht im Job `bau` nach dem Bau und vor dem Upload.
const repo = path.resolve(import.meta.dirname, '..')
const scripts = JSON.parse(fs.readFileSync(path.join(repo, 'package.json'), 'utf8')).scripts
const bauTeile = scripts['build:schlank'].split(' && ')
const erwartet = bauTeile.slice(0, bauTeile.findIndex((s) => s.includes('daten-adressen-pruefen'))).map((s) => s.split(' ').slice(1).join(' '))
pruefe('BAU_SCHRITTE: dieselben ersten Schritte wie build:schlank', JSON.stringify(BAU_SCHRITTE.map(([, ...a]) => a.join(' '))) === JSON.stringify(erwartet), erwartet)
const wf = parse(fs.readFileSync(path.join(repo, '.github/workflows/pr-pruefung.yml'), 'utf8'))
const namen = wf.jobs.bau.steps.map((s) => s.run ?? s.uses)
const i = namen.indexOf('node tools/start-budget-basis.mjs')
pruefe('Kette: Schritt nach dem Bau, vor dem Upload', i > namen.indexOf('npm run build') && i < namen.findIndex((n) => String(n).startsWith('actions/upload-pages-artifact')), namen)
const aktion = parse(fs.readFileSync(path.join(repo, '.github/actions/kette-einrichten/action.yml'), 'utf8'))
const verstoesse = (aendere) => {
  const doc = JSON.parse(JSON.stringify(wf))
  aendere(doc)
  return pruefeKette(doc, scripts, aktion).join('\n')
}
pruefe('Ketten-Wächter: echter Schritt ist erlaubt', verstoesse(() => {}) === '', verstoesse(() => {}))
pruefe('Ketten-Wächter: anderer Befehl im selben Schritt ist rot', /run ist nicht exakt/.test(verstoesse((d) => { d.jobs.bau.steps[i].run += ' || true' })))
pruefe('Ketten-Wächter: derselbe Schritt in einem anderen Job ist rot', /run ist nicht exakt/.test(verstoesse((d) => { d.jobs.typen.steps.push(d.jobs.bau.steps[i]) })))

if (fehler.length) {
  console.error(`start-budget-basis: ${fehler.length} Fehler`)
  process.exit(1)
}
console.log('start-budget-basis: alles in Ordnung')
