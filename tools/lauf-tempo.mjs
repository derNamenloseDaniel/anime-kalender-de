/**
 * Tempo eines Prüflaufs von `check:logic` (22.12.2026; tools/check-logic-alle.mjs): Was alle Prüfungen brauchen, entsteht einmal je Lauf statt einmal je Prozess.
 * Alles liegt im Temp-Ordner des Laufs (tools/temp-lauf.mjs) und ist danach weg. Nur Tempo, kein Urteil: Ohne diese Variablen prüft jede Prüfung dasselbe, nur langsamer.
 */
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

/**
 * - `NODE_COMPILE_CACHE`: Node legt den Bytecode geladener Module ab; der nächste Prozess übersetzt sie nicht neu.
 * - `AK_LAUF_SPEICHER`: Auszüge aus den 17.590 Archivseiten von aniSearch und große YAML-Dateien (pipeline/lib/lauf-speicher.ts).
 * - `AK_PAUSE_HOECHSTENS_MS`: Die Höflichkeitspausen der Sammler (`sleep`, pipeline/lib/util.ts) laufen in Prüfungen gegen Attrappen, niemand wird geschont.
 */
export const tempoUmgebung = (ordner) => ({
  NODE_COMPILE_CACHE: join(ordner, 'node-compile-cache'),
  AK_LAUF_SPEICHER: join(ordner, 'lauf-speicher'),
  AK_PAUSE_HOECHSTENS_MS: '5',
})

/**
 * Jungspeicher von V8 gleich groß statt ab 1 MB wachsend: weniger Müllsammlungen beim Lesen großer Dateien (gemessen 22.12.2026: 12 bis 15 % weniger
 * CPU-Zeit bei den langen Prüfungen, kurze unverändert). In `NODE_OPTIONS` erlaubt Node den Schalter nicht, darum als Argument.
 */
export const NODE_SCHALTER = ['--min-semi-space-size=16', '--max-semi-space-size=32']

/**
 * Derselbe Auftrag unter `strace`, alle Dateizugriffe samt Kindprozessen nach `ziel` (Lesespur, ausgewertet von tools/logik-spur.mjs).
 */
export const unterSpur = (auftrag, ziel) => ({ ...auftrag, befehl: 'strace', args: ['-f', '-qq', '-y', '--seccomp-bpf', '-e', 'trace=%file,connect', '-e', 'signal=none', '-o', ziel, '--', auftrag.befehl, ...auftrag.args] })

/** Unter dieser Zahl lohnt das Vorwärmen nicht (Einzelläufe, Kulissen der Tests). */
export const VORWAERMEN_AB = 50
/** Ein Hänger beim Vorwärmen endet hier, der Lauf wartet am Ende höchstens so lange. */
const FRIST_MS = 60_000

/** Quelltext des Sammelimports: alle Dateien laden, dann am fehlenden Namen scheitern. So wird alles übersetzt und nichts ausgeführt. */
export function sammelimport(dateien, wurzel, leer) {
  const importe = dateien.map((d) => `import ${JSON.stringify(pathToFileURL(resolve(wurzel, d)).href)}`)
  return [...importe, `import { gibtEsNicht } from ${JSON.stringify(pathToFileURL(leer).href)}`, 'void gibtEsNicht', ''].join('\n')
}

/**
 * Übersetzt alle Prüfdateien samt Importen in den gemeinsamen tsx-Cache, neben dem Lauf her in einem Prozess. Ohne das ist die eigene Datei jeder Prüfung
 * kalt, und tsx startet in jeder einen esbuild-Dienst (rund 100 ms, bei 1210 Prüfungen über 100 s). `lader` ist die Adresse des tsx-Laders, `env` die
 * Umgebung der Prüfungen (gleicher Temp-Ordner). Scheitert es früher (eine Datei fehlt), bleibt der Cache kälter; den Fehler meldet die Prüfung selbst.
 */
export function waermeVor(dateien, { wurzel, ordner, lader, env }) {
  if (dateien.length < VORWAERMEN_AB) return Promise.resolve()
  mkdirSync(ordner, { recursive: true })
  const leer = join(ordner, 'leer.mjs')
  const alle = join(ordner, 'alle.mjs')
  writeFileSync(leer, 'export {}\n')
  writeFileSync(alle, sammelimport(dateien, wurzel, leer))
  return new Promise((fertig) => {
    const kind = spawn(process.execPath, [...NODE_SCHALTER, '--import', lader, alle], { cwd: wurzel, env, stdio: 'ignore', timeout: FRIST_MS, killSignal: 'SIGKILL', windowsHide: true })
    kind.on('error', () => fertig())
    kind.on('close', () => fertig())
  })
}
