/**
 * Rechnet die Abrufdaten der TMDB-Bilddateien nach (`inhaltAm`, 13.10.2026): Ein Datum darf nicht nach dem Tag des Commits liegen, in dem der
 * Eintrag samt Datum zuerst steht — geholt wird vor dem Einchecken, nie danach. Das fängt ein erfundenes oder zu junges Datum (auch ein zu spät
 * nachgetragenes für Altbestand, `tools/tmdb-bilddatum.mjs`). Eine flache Git-Kopie sieht nur spätere Commits und prüft dadurch milder, nie strenger.
 * Aufruf: `npm run check:bestand-liste`.
 */
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { DATEIEN, erstesAuftreten, verlaufAusGit } from './tmdb-bilddatum.mjs'

/** Rechnet alle Dateien nach. Gibt `{ code, verstoesse, aus, fehler }` zurück (Zeilen für stdout und stderr, nichts gedruckt). */
export function pruefeBestand(wurzel) {
  const aus = []
  const fehler = []
  let verletzt = 0
  for (const { datei } of DATEIEN) {
    const daten = JSON.parse(readFileSync(join(wurzel, datei), 'utf8'))
    const verlauf = verlaufAusGit(datei)
    let geprueft = 0
    for (const [id, e] of Object.entries(daten)) {
      if (!e?.inhaltAm) continue
      const tag = erstesAuftreten(verlauf, id, e, true)
      if (!tag) continue
      geprueft++
      if (e.inhaltAm > tag) {
        verletzt++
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
  console.log(`VERSTÖSSE: ${verstoesse}`)
  process.exit(code)
}
