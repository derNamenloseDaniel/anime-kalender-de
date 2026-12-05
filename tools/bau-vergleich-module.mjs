/**
 * Versorgt den Vergleichs-Worktree von `tools/bau-vergleich.mjs` mit `node_modules`: Der Bau startet mit
 * `node --import tsx`, und `tsx` liegt nur dort, wo `npm ci` lief. In einem Bauer-Worktree fehlt `node_modules` oft;
 * ein Link darauf blieb dann ins Leere hängen, der Bau schrieb „Cannot find package 'tsx'“ und der Vergleich endete mit Exit 2
 * (Q7e/Q7h, 03.12.2026). Jetzt gilt der Reihe nach: schon ein `node_modules` im Baum → unverändert; sonst Link auf das
 * `node_modules` des aufrufenden Arbeitsbaums, dann des Hauptordners (nur wenn dort `tsx` liegt, ein Link ins Leere zählt nicht);
 * sonst, als letzter Ausweg, `npm ci --ignore-scripts` im Vergleichsbaum.
 */
import { spawnSync } from 'node:child_process'
import { existsSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'

/** Das erste `node_modules` unter den Ordnern `ordner`, in dem `tsx` aufzulösen ist; sonst `null`. */
export function findeModule(ordner, existiert = existsSync) {
  for (const o of ordner) if (existiert(join(o, 'node_modules', 'tsx', 'package.json'))) return join(o, 'node_modules')
  return null
}

/** `npm ci --ignore-scripts` im Baum (Netz); wirft bei Misserfolg. */
export function installiereImBaum(baum) {
  const r = spawnSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: baum, encoding: 'utf8', shell: process.platform === 'win32', windowsHide: true, maxBuffer: 1 << 28 })
  if (r.status !== 0) throw new Error(`npm ci im Vergleichsbaum gescheitert (Exit ${r.status}): ${(r.stderr || '').slice(-400)}`)
}

/**
 * Sorgt dafür, dass `baum` ein auflösbares `tsx` hat. Liefert die Art: 'vorhanden' (nichts getan), 'verlinkt' (Quelle genannt)
 * oder 'installiert'. `quellen` = Arbeitsbaum des Aufrufers und Hauptordner, in dieser Reihenfolge.
 */
export function versorgeModule(baum, quellen, { existiert = existsSync, verlinke = symlinkSync, installiere = installiereImBaum } = {}) {
  if (existiert(join(baum, 'node_modules', 'tsx', 'package.json'))) return { art: 'vorhanden' }
  const quelle = findeModule(quellen, existiert)
  if (quelle) {
    // `junction`: unter Windows ohne Administratorrechte möglich, anderswo ignoriert.
    verlinke(quelle, join(baum, 'node_modules'), 'junction')
    return { art: 'verlinkt', quelle }
  }
  installiere(baum)
  return { art: 'installiert' }
}
