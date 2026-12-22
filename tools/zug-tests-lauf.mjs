/**
 * Kindprozess von `zug-tests.mjs`: fährt Prüfungen im Arbeitsbaum gleichzeitig, bis eine gemeinsame Frist abläuft. Eigener Prozess, weil der Nacht-Merger
 * durchgehend synchron ist und weil die Umgebung hier schon ohne Token ist (`testUmgebung`).
 *
 *   node tools/zug-tests-lauf.mjs   stdin: { baum, fristMs, pruefungen: [{ pfad, tsx, dauer }] }   stdout: JSON [{ pfad, stand: 'gruen'|'rot'|'zeit', ende: [Zeilen] }]
 *
 * 'zeit': von der Frist beendet oder nicht mehr gestartet; das ist kein Urteil über die Prüfung.
 */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { POOLGROESSE, letzteZeilen, starteMitWiederholung } from './arbeiterpool.mjs'
import { tempLauf } from './temp-lauf.mjs'

const MINDEST_REST_S = 1

const FEHLERZEILE = /^\w*Error\b.*: |[✗✖]/

/** Das Ende einer roten Ausgabe: die erste Fehlerzeile (bei Node steht sie weit über dem Schluss), dann die letzten Zeilen. */
export function auszug(teile) {
  const schluss = letzteZeilen(teile)
  const kern = letzteZeilen(teile, 200).find((z) => FEHLERZEILE.test(z))
  return kern === undefined || schluss.includes(kern) ? schluss : [kern, ...schluss]
}

/** Fährt `pruefungen` (längste zuerst, damit keine lange am Ende allein läuft); `starte(auftrag, fristS)` und `jetzt()` sind für Tests einspeisbar. */
export async function fahre({ baum, fristMs, pruefungen }, { env = process.env, plaetze = POOLGROESSE, starte = starteMitWiederholung, jetzt = () => performance.now() } = {}) {
  const ende = jetzt() + fristMs
  const reihe = [...pruefungen].sort((a, b) => b.dauer - a.dauer)
  const tsx = reihe.some((p) => p.tsx) ? createRequire(join(baum, 'package.json')).resolve('tsx/cli') : null
  const ergebnis = new Map()
  const arbeiter = async () => {
    for (let p = reihe.shift(); p !== undefined; p = reihe.shift()) {
      const restS = (ende - jetzt()) / 1000
      if (restS < MINDEST_REST_S) {
        ergebnis.set(p.pfad, { pfad: p.pfad, stand: 'zeit', ende: [] })
        continue
      }
      const e = await starte({ befehl: process.execPath, args: p.tsx ? [tsx, p.pfad] : [p.pfad], cwd: baum, env }, restS)
      const stand = e.status === 0 ? 'gruen' : jetzt() >= ende ? 'zeit' : 'rot'
      ergebnis.set(p.pfad, { pfad: p.pfad, stand, ende: stand === 'gruen' ? [] : auszug(e.teile) })
    }
  }
  await Promise.all(Array.from({ length: Math.min(plaetze, reihe.length) }, arbeiter))
  return pruefungen.map((p) => ergebnis.get(p.pfad))
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const temp = tempLauf()
  process.stdout.write(JSON.stringify(await fahre(JSON.parse(readFileSync(0, 'utf8')), { env: temp.umgebung(process.env) })))
}
