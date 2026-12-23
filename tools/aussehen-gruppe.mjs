/**
 * Fährt mehrere kurze Aussehen-Prüfungen in einem Job der PR-Prüfkette (Issue 7874, 23.12.2026): Checkout und Einrichtung kosten je Job mehr als diese Prüfungen selbst.
 *
 * Aufruf: node tools/aussehen-gruppe.mjs --spur "npm run a" "npm run b" --spur "npm run c" [--allein "npm run d"]
 *  - Spuren laufen nebeneinander, die Befehle einer Spur nacheinander (die Bühnen-Prüfungen schreiben alle `buehne-dist/`, sie teilen sich eine Spur).
 *  - `--allein`: nach allen Spuren, je einzeln (Messungen von Zeit oder Tempo, Nebenlast verfälschte sie).
 *  - Ein roter Befehl hält keinen anderen auf; Exit 1, wenn einer rot war. Ausgabe je Befehl am Stück; „▶“ steht beim Start da, so nennt das Log nach einer Fristüberschreitung den hängenden.
 */
import { spawn } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const AUFRUF = 'node tools/aussehen-gruppe.mjs '
const BEFEHL = /^npm run ([\w:.-]+)$/

/** Liest die Argumente zu `{ spuren, allein }`; wirft bei allem, was still wegfiele (Befehl ohne Spur, leere Spur, Doppel, fremde Form). */
export function leseGruppe(args) {
  const spuren = []
  const allein = []
  let ziel = null
  for (const a of args) {
    if (a === '--spur') spuren.push((ziel = []))
    else if (a === '--allein') ziel = allein
    else if (!BEFEHL.test(a)) throw new Error(`nur "npm run <name>" erlaubt: ${a}`)
    else if (!ziel) throw new Error(`Befehl vor --spur/--allein: ${a}`)
    else ziel.push(a)
  }
  const alle = [...spuren.flat(), ...allein]
  if (alle.length === 0) throw new Error('keine Befehle')
  if (spuren.some((s) => s.length === 0)) throw new Error('leere Spur')
  if (new Set(alle).size !== alle.length) throw new Error('Befehl doppelt')
  return { spuren, allein }
}

/** Die einzelnen `npm run`-Befehle eines Matrix-Eintrags: die der Gruppe, sonst der Befehl selbst. */
export function einzelbefehle(befehl) {
  if (!befehl.startsWith(AUFRUF)) return [befehl]
  const args = [...befehl.slice(AUFRUF.length).matchAll(/"([^"]*)"|(\S+)/g)].map((m) => m[1] ?? m[2])
  const { spuren, allein } = leseGruppe(args)
  return [...spuren.flat(), ...allein]
}

/** Startet einen Befehl und sammelt seine Ausgabe; ein Startfehler oder Signal zählt als rot. */
export function starte(befehl) {
  return new Promise((fertig) => {
    let aus = ''
    const kind = spawn('npm', ['run', BEFEHL.exec(befehl)[1]], { stdio: ['ignore', 'pipe', 'pipe'], shell: process.platform === 'win32', windowsHide: true })
    for (const strom of [kind.stdout, kind.stderr]) strom.setEncoding('utf8').on('data', (t) => { aus += t })
    kind.once('error', (e) => fertig({ code: 1, aus: `${aus}${e.message}\n` }))
    kind.once('close', (code) => fertig({ code: code ?? 1, aus }))
  })
}

/** Fährt die Gruppe; liefert die roten Befehle. */
export async function fahre({ spuren, allein }, fuehre = starte, log = console.log, uhr = Date.now) {
  const rot = []
  const einer = async (befehl) => {
    log(`▶ ${befehl}`)
    const start = uhr()
    const { code, aus } = await fuehre(befehl)
    log(`::group::${befehl}\n${aus.trimEnd()}\n::endgroup::`)
    log(`${code === 0 ? '✓' : '✗'} ${befehl} (${Math.round((uhr() - start) / 1000)} s, Exit ${code})`)
    if (code !== 0) rot.push(befehl)
  }
  const nacheinander = async (befehle) => {
    for (const b of befehle) await einer(b)
  }
  await Promise.all(spuren.map(nacheinander))
  await nacheinander(allein)
  return rot
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const rot = await fahre(leseGruppe(process.argv.slice(2)))
  if (rot.length > 0) console.log(`::error::Rot: ${rot.join(', ')}`)
  process.exitCode = rot.length > 0 ? 1 : 0
}
