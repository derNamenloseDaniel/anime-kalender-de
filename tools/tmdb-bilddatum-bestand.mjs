/**
 * Rechnet die Abrufdaten der TMDB-Bilddateien nach (`inhaltAm`, 13.10.2026): Ein Datum darf nicht nach dem Tag des Commits liegen, in dem der
 * Eintrag samt Datum zuerst steht — geholt wird vor dem Einchecken, nie danach. Das fängt ein erfundenes oder zu junges Datum (auch ein zu spät
 * nachgetragenes für Altbestand, `tools/tmdb-bilddatum.mjs`). Eine flache Git-Kopie sieht nur spätere Commits und prüft dadurch milder, nie strenger.
 * Netz (19.12.2026, PR 7322/7331): Im teilweisen Checkout holt git fehlende Dateifassungen aus dem Netz (`verlaufAusGit`: gesammelt vorgeladen, je Aufruf
 * mit Frist). Bleibt das Netz aus, steht „nicht prüfbar (Netz)“ und Exit 3 — kein Verstoß (Exit 1) und nie „VERSTÖSSE: 0“.
 * Aufruf: `npm run check:bestand-liste`.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { markenZeile } from './quarantaene.mjs'
import { DATEIEN, erstesAuftreten, GitNetzFehler, verlaufAusGit } from './tmdb-bilddatum.mjs'

export const EXIT_NETZ = 3

/** Rechnet alle Dateien nach; `optionen` (`wurzel`, `git`, `holen`) reicht an `verlaufAusGit` weiter. Gibt `{ code, verstoesse, aus, fehler }` zurück (Zeilen, nichts gedruckt; `verstoesse` ist bei Netzfehler null: dann gibt es keine Zeile „VERSTÖSSE“). */
export function pruefeBestand(wurzel, optionen = {}) {
  const aus = []
  const fehler = []
  let verletzt = 0
  for (const { datei } of DATEIEN) {
    const daten = JSON.parse(readFileSync(join(wurzel, datei), 'utf8'))
    let verlauf
    try {
      verlauf = verlaufAusGit(datei, { ...optionen, wurzel })
    } catch (e) {
      if (!(e instanceof GitNetzFehler)) throw e
      fehler.push(`  ? ${datei}: ${e.message}`, '\nTMDB-Bilddatum (Bestand): nicht prüfbar (Netz) — Git-Objekte nicht nachladbar; kein Urteil, bitte den Lauf wiederholen.')
      return { code: EXIT_NETZ, verstoesse: null, aus, fehler }
    }
    let geprueft = 0
    for (const [id, e] of Object.entries(daten)) {
      if (!e?.inhaltAm) continue
      const tag = erstesAuftreten(verlauf, id, e, true)
      if (!tag) continue
      geprueft++
      if (e.inhaltAm > tag) {
        verletzt++
        aus.push(markenZeile(Number(id), 'tmdb-bilddatum', `Abruf ${e.inhaltAm} in ${datei} liegt nach dem ersten Commit (${tag})`))
        fehler.push(`  ✖ ${datei} ${id}: Abruf ${e.inhaltAm} liegt nach dem ersten Commit (${tag})`)
      }
    }
    aus.push(`  ✓ ${datei}: ${geprueft} datierte Einträge mit Commit gegengerechnet`)
  }
  if (verletzt) {
    fehler.push(`\n${verletzt} Abrufdatum liegt nach dem Commit, der den Eintrag zuerst enthält.`)
    return { code: 1, verstoesse: verletzt, aus, fehler }
  }
  aus.push('\nTMDB-Bilddatum (Bestand): kein Datum liegt nach seinem Commit.')
  return { code: 0, verstoesse: 0, aus, fehler }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { code, verstoesse, aus, fehler } = pruefeBestand(join(import.meta.dirname, '..'))
  for (const z of aus) console.log(z)
  for (const z of fehler) console.error(z)
  if (verstoesse !== null) console.log(`VERSTÖSSE: ${verstoesse}`)
  process.exit(code)
}
