/**
 * Fährt die voneinander unabhängigen Prüfungen von `ansicht-bild.mjs` in zwei Bahnen (27.12.2026: „PR-Aussehen – Ansichten“ war mit rund 15 min
 * der längste Job der Kette, die Prüfungen liefen nacheinander).
 *  - Jede freie Bahn nimmt die nächste Aufgabe der Liste; die langen stehen vorn, dann enden beide Bahnen etwa zugleich.
 *  - `allein`: nach den Bahnen, je einzeln (CPU-Drossel, Zeitmessung: Nebenlast verfälschte sie).
 *  - Eine rote oder abgebrochene Prüfung hält keine andere auf. Jede druckt ihren Befund am Ende in einem Zug, darum bleibt er am Stück;
 *    „▶“ steht beim Start da, so nennt das Log nach einer Fristüberschreitung die hängende.
 */
import { spawn } from 'node:child_process'

/** `aufgaben`: { name, lauf, allein? }; `lauf` liefert wahr (rot) oder falsch. Liefert die Namen der roten und die geworfenen Fehler. */
export async function fahreBahnen(aufgaben, { bahnen = 2, log = console.log, uhr = Date.now } = {}) {
  const rot = []
  const fehler = []
  const einer = async ({ name, lauf }) => {
    log(`▶ ${name}`)
    const start = uhr()
    let istRot = true
    try {
      istRot = await lauf()
      /* Ohne klares Urteil (vergessenes `return`) wäre eine Prüfung still grün. */
      if (typeof istRot !== 'boolean') throw new Error(`Prüfung „${name}“ liefert kein Urteil (${istRot})`)
    } catch (e) {
      istRot = true
      fehler.push(e)
      log(`  ✕ ${name}: abgebrochen — ${e?.stack ?? e}`)
    }
    log(`${istRot ? '✗' : '✓'} ${name} (${Math.round((uhr() - start) / 1000)} s)`)
    if (istRot) rot.push(name)
  }
  const wartend = aufgaben.filter((a) => !a.allein)
  const bahn = async () => {
    while (wartend.length) await einer(wartend.shift())
  }
  await Promise.all(Array.from({ length: bahnen }, bahn))
  for (const a of aufgaben.filter((x) => x.allein)) await einer(a)
  return { rot, fehler }
}

/** Fährt ein Node-Werkzeug als eigenen Prozess und druckt seine Ausgabe am Stück; wahr, wenn es nicht mit 0 endet. */
export function fahreWerkzeug(args, log = console.log) {
  return new Promise((fertig, scheitert) => {
    let aus = ''
    const kind = spawn(process.execPath, args, { stdio: ['ignore', 'pipe', 'pipe'], windowsHide: true })
    for (const strom of [kind.stdout, kind.stderr]) strom.setEncoding('utf8').on('data', (t) => { aus += t })
    kind.once('error', scheitert)
    kind.once('close', (code) => {
      log(`\n${aus.trimEnd()}`)
      fertig(code !== 0)
    })
  })
}
