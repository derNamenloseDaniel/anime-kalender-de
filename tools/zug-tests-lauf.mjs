/**
 * Kindprozess von `zug-tests.mjs`: fährt Prüfungen im Arbeitsbaum gleichzeitig, bis eine gemeinsame Frist abläuft. Eigener Prozess, weil der Nacht-Merger
 * durchgehend synchron ist und weil die Umgebung hier schon ohne Token ist (`testUmgebung`).
 *
 *   node tools/zug-tests-lauf.mjs   stdin: { ort, fristMs, pruefungen: [{ pfad, tsx, dauer }] }   stdout: JSON [{ pfad, stand: 'gruen'|'rot'|'zeit', ende: [Zeilen] }]
 *
 * `ort` = { art: 'direkt', baum } oder ein Ort aus `zug-tests-kapsel.mjs`: dann läuft jede Prüfung in einer eigenen Kapsel, dieser Prozess selbst nicht.
 * 'zeit': von der Frist beendet oder nie begonnen (auch: die Kapsel stand nicht); das ist kein Urteil über die Prüfung.
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { POOLGROESSE, letzteZeilen, starteMitWiederholung } from './arbeiterpool.mjs'
import { tempLauf } from './temp-lauf.mjs'
import { STEHT, kapselBefehl } from './zug-tests-kapsel.mjs'

const MINDEST_REST_S = 1
/** Die Kapsel beendet sich selbst; der Läufer greift erst danach ein. */
const KAPSEL_RESERVE_S = 5
const TSX = 'tsx/dist/cli.mjs'

const FEHLERZEILE = /^\w*Error\b.*: |[✗✖]/

/** Das Ende einer roten Ausgabe: die erste Fehlerzeile (bei Node steht sie weit über dem Schluss), dann die letzten Zeilen. */
export function auszug(teile) {
  const zeilen = letzteZeilen(teile, 200).filter((z) => z !== STEHT)
  const schluss = zeilen.slice(-8)
  const kern = zeilen.find((z) => FEHLERZEILE.test(z))
  return kern === undefined || schluss.includes(kern) ? schluss : [kern, ...schluss]
}

/** Auftrag für den Prozessstart und dessen Frist (s) für die Prüfung `p` am Ort. */
function auftrag(ort, p, restS, env) {
  const argv = [process.execPath, ...(p.tsx ? [`node_modules/${TSX}`] : []), p.pfad]
  if (ort.art === 'direkt') return [{ befehl: argv[0], args: argv.slice(1), cwd: ort.baum, env }, restS]
  return [{ ...kapselBefehl(ort, argv, restS, ort.sudo), cwd: '/', env }, restS + KAPSEL_RESERVE_S]
}

const stehtKapsel = (teile) => teile.some(([, d]) => String(d).includes(STEHT))

/** Fährt `pruefungen` (längste zuerst, damit keine lange am Ende allein läuft); `starte(auftrag, fristS)` und `jetzt()` sind für Tests einspeisbar. */
export async function fahre({ ort, fristMs, pruefungen }, { env = process.env, plaetze = POOLGROESSE, starte = starteMitWiederholung, jetzt = () => performance.now() } = {}) {
  const ende = jetzt() + fristMs
  const reihe = [...pruefungen].sort((a, b) => b.dauer - a.dauer)
  // Ohne tsx wäre jede TypeScript-Prüfung rot, hier und in der Gegenprobe, und zählte dann als „schon auf zug rot“
  const pakete = ort.art === 'direkt' ? join(ort.baum, 'node_modules') : (ort.pakete ?? '')
  if (reihe.some((p) => p.tsx) && !existsSync(join(pakete, TSX))) throw new Error('tsx fehlt in den Paketen')
  const ergebnis = new Map()
  const arbeiter = async () => {
    for (let p = reihe.shift(); p !== undefined; p = reihe.shift()) {
      const restS = (ende - jetzt()) / 1000
      if (restS < MINDEST_REST_S) {
        ergebnis.set(p.pfad, { pfad: p.pfad, stand: 'zeit', ende: [] })
        continue
      }
      const e = await starte(...auftrag(ort, p, restS, env))
      const begonnen = ort.art === 'direkt' || stehtKapsel(e.teile)
      const stand = !begonnen ? 'zeit' : e.status === 0 ? 'gruen' : jetzt() >= ende ? 'zeit' : 'rot'
      ergebnis.set(p.pfad, { pfad: p.pfad, stand, ende: stand === 'gruen' ? [] : auszug(e.teile) })
    }
  }
  await Promise.all(Array.from({ length: plaetze }, arbeiter))
  return pruefungen.map((p) => ergebnis.get(p.pfad))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const temp = tempLauf()
  process.stdout.write(JSON.stringify(await fahre(JSON.parse(readFileSync(0, 'utf8')), { env: temp.umgebung(process.env) })))
}
