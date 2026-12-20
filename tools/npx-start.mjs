/**
 * Startweg für `npx` ohne Shell: Unter Windows ist `npx` die Datei `npx.cmd`, die `spawnSync('npx', …)` ohne `shell: true` nicht findet
 * (Status null, kein Lauf). Hier wird stattdessen Node selbst mit dem JS-Einstieg von npm gestartet (`npx-cli.js` neben der Node-Datei).
 * Findet sich der Einstieg nicht, bleibt `npx` mit Shell als Notweg. Aufruf: `spawnSync(...npxStart(['--yes', paket], { cwd }))`.
 */
import { existsSync } from 'node:fs'
import { dirname, join } from 'node:path'

/** Orte von `npx-cli.js` relativ zu `node`: Windows legt npm neben die exe, Linux/macOS nach `../lib`. */
function kandidaten(nodePfad) {
  const ordner = dirname(nodePfad)
  return [join(ordner, 'node_modules', 'npm', 'bin', 'npx-cli.js'), join(ordner, '..', 'lib', 'node_modules', 'npm', 'bin', 'npx-cli.js')]
}

/** `[befehl, args, optionen]` zum Ausbreiten in `spawn`/`spawnSync`/`execFileSync`; `optionen` bekommt bei Bedarf `shell: true`. */
export function npxStart(args, optionen = {}, nodePfad = process.execPath, gibtEs = existsSync) {
  const einstieg = process.env.AK_NPX_EINSTIEG || kandidaten(nodePfad).find((p) => gibtEs(p)) // AK_NPX_EINSTIEG: Attrappe in Tests
  return einstieg ? [nodePfad, [einstieg, ...args], optionen] : ['npx', args, { ...optionen, shell: true }]
}
