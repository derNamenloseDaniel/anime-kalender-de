/**
 * Exit 3 = „nicht prüfbar (Netz)“ (tools/netz-exit.mjs) einmal wiederholen, auch dort, wo keine Liste über den Pool läuft (19.12.2026, Lücken von PR 7357):
 * die einzeln verketteten Skripte von `check:bestand` (package.json) und die Einzelprüfungen in tools/pr-bestand-vergleich.mjs.
 * Regel wie im Pool (tools/arbeiterpool.mjs, starteMitWiederholung): nur Exit 3, nach 20 s, genau einmal, das zweite Ergebnis zählt; jeder andere Code läuft einmal.
 * Aufruf in der Kette: `node tools/netz-wiederholen.mjs <npm-skript>` (fährt `npm run <npm-skript>`, Exit-Code wie das Skript; NETZ_WIEDERHOLEN_PAUSE_S nur für Tests).
 */
import { spawn } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { NETZ_PAUSE_S } from './arbeiterpool.mjs'
import { NETZ_EXIT } from './netz-exit.mjs'

/**
 * Führt `lauf()` (liefert `{ status, … }`) aus. Endet es mit NETZ_EXIT, läuft es nach `pauseS` Sekunden genau einmal erneut (keine Schleife).
 * Rückgabe: das zweite Ergebnis, mit `wiederholt` (es gab eine Wiederholung) und `netz` (auch die Wiederholung endete mit NETZ_EXIT: nicht prüfbar, kein Verstoß).
 */
export async function mitNetzWiederholung(lauf, { pauseS = NETZ_PAUSE_S } = {}) {
  const erst = await lauf()
  if (erst.status !== NETZ_EXIT) return { ...erst, wiederholt: false, netz: false }
  await new Promise((fertig) => setTimeout(fertig, pauseS * 1000))
  const zweit = await lauf()
  return { ...zweit, wiederholt: true, netz: zweit.status === NETZ_EXIT }
}

/** `npm run <skript>` mit durchgereichter Ausgabe; Exit-Code des Skripts (Signal oder Startfehler = 1). */
function npmLauf(npmPfad, skript) {
  return new Promise((fertig) => {
    const kind = spawn(process.execPath, [npmPfad, 'run', skript], { stdio: 'inherit', windowsHide: true })
    kind.on('error', () => fertig({ status: 1 }))
    kind.on('close', (status) => fertig({ status: status ?? 1 }))
  })
}

/** Kommandozeile: ein npm-Skript mit Wiederholung bei Exit 3; Rückgabe ist der Exit-Code. */
export async function main(argv, env = process.env) {
  const skript = argv[0]
  const npmPfad = env.npm_execpath
  if (!skript || !npmPfad) {
    console.error('Aufruf: node tools/netz-wiederholen.mjs <npm-skript> (nur innerhalb von `npm run`, npm_execpath fehlt sonst)')
    return 2
  }
  const pauseS = Number(env.NETZ_WIEDERHOLEN_PAUSE_S ?? NETZ_PAUSE_S)
  const r = await mitNetzWiederholung(() => npmLauf(npmPfad, skript), { pauseS })
  if (r.wiederholt) console.error(`netz-wiederholen: ${skript}: Exit ${NETZ_EXIT} (Netz), einmal nach ${pauseS} s wiederholt${r.netz ? ': bleibt nicht prüfbar (Netz), kein Urteil, ROT' : ''}.`)
  return r.status
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = await main(process.argv.slice(2))
