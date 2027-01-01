/**
 * **Der Prüfbereich des Zuordners: was er nicht kann, nach Ursache statt nach Titel** (Daniel, 30.12.2026).
 *
 * Kann der Zuordner eine Meldung nicht zuordnen, soll eine KI zuerst die Automatik verbessern und erst zuletzt von Hand eintragen.
 * `data/meldungen-liegen.json` nennt je Titel einen Satz; 254 Sätze sind aber nur knapp 20 Ursachen. Diese Liste fasst sie zusammen,
 * die mit den meisten Meldungen zuerst, und zeigt aus `data/zuordner-versuche.yaml`, was schon versucht wurde.
 * Anleitung: `docs/wissen/datensatz/zuordner-pruefbereich-01-01-2027.md`.
 *
 * Aufruf: `node tools/zuordner-ursachen.mjs [--json]`
 */
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parse } from 'yaml'

export const LIEGEN = 'data/meldungen-liegen.json'
export const VERSUCHE = 'data/zuordner-versuche.yaml'

/** Was der Zuordner ohne Grund liegen lässt: Dort fehlt zuerst der Grund. */
export const OHNE_GRUND = 'ohne Grund: Der Zuordner nennt nur den Namen'

/** Der Satz ohne das, was nur diesen einen Titel meint: Adressen, Kennungen, Namen in Anführungszeichen, Zahlen. */
export function ursacheVon(grund) {
  if (/^nicht zugeordnet: /.test(grund)) return OHNE_GRUND
  return grund
    .replace(/https?:\/\/[^\s,;]+/g, 'X')
    .replace(/\b(?=[A-Z0-9]*\d)[A-Z0-9]{10,}\b/g, 'X')
    .replace(/„[^“]*“/g, '„…“')
    .replace(/\d+(?:, \d+)*/g, 'N')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Je Ursache Zahl der Meldungen und Fälle, zwei Beispiele und der letzte Versuch; die größte zuerst. */
export function ursachen(liegt, versuche = []) {
  const gruppen = new Map()
  for (const [grund, ids] of Object.entries(liegt)) {
    const ursache = ursacheVon(grund)
    const g = gruppen.get(ursache) ?? { ursache, meldungen: 0, faelle: [] }
    g.meldungen += ids.length
    g.faelle.push({ grund, ids })
    gruppen.set(ursache, g)
  }
  return [...gruppen.values()]
    .map((g) => ({
      ursache: g.ursache,
      meldungen: g.meldungen,
      faelle: g.faelle.length,
      beispiele: g.faelle.sort((a, b) => b.ids.length - a.ids.length).slice(0, 2),
      versuch: versuche.filter((v) => v.ursache === g.ursache).at(-1) ?? null,
    }))
    .sort((a, b) => b.meldungen - a.meldungen || a.ursache.localeCompare(b.ursache))
}

const ERGEBNISSE = ['regel', 'nicht-automatisch']

/** Ein Vermerk ohne Beleg sperrte eine Ursache still: Jeder nennt Ursache, Tag, Ergebnis und Begründung. */
export function pruefeVersuche(versuche) {
  return versuche.flatMap((v, i) => {
    const fehlt = ['ursache', 'am', 'ergebnis', 'notiz'].filter((feld) => !v?.[feld])
    if (fehlt.length) return [`Eintrag ${i + 1}: ${fehlt.join(', ')} fehlt`]
    return ERGEBNISSE.includes(v.ergebnis) ? [] : [`Eintrag ${i + 1}: ergebnis „${v.ergebnis}“ ist weder ${ERGEBNISSE.join(' noch ')}`]
  })
}

const stand = (v) => {
  if (!v) return 'noch nicht angefasst: Regel verbessern'
  if (v.ergebnis === 'regel') return `Regel verbessert am ${v.am}, der Rest braucht die nächste: ${v.notiz}`
  return `geht nicht automatisch (${v.am}), von Hand eintragen: ${v.notiz}`
}

export function text(liste) {
  const summe = liste.reduce((n, u) => n + u.meldungen, 0)
  const zeilen = liste.flatMap((u, i) => [
    `${i + 1}. ${u.ursache}`,
    `   ${u.meldungen} Meldungen, ${u.faelle} Fälle · ${stand(u.versuch)}`,
    ...u.beispiele.map((b) => `   z. B. ${b.grund} (Meldung ${b.ids.slice(0, 3).join(', ')}${b.ids.length > 3 ? ' …' : ''})`),
  ])
  return [`${summe} Meldungen ohne Zuordnung, ${liste.length} Ursachen`, ...zeilen].join('\n')
}

function main(wurzel, argv) {
  const lies = (datei) => readFileSync(join(wurzel, datei), 'utf8')
  const versuche = existsSync(join(wurzel, VERSUCHE)) ? (parse(lies(VERSUCHE)) ?? []) : []
  const fehler = pruefeVersuche(versuche)
  if (fehler.length) {
    console.error(`${VERSUCHE}:\n${fehler.join('\n')}`)
    return 1
  }
  const liste = ursachen(JSON.parse(lies(LIEGEN)).liegt ?? {}, versuche)
  console.log(argv.includes('--json') ? JSON.stringify(liste, null, 1) : text(liste))
  return 0
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exitCode = main(process.env.AK_ROOT ?? process.cwd(), process.argv.slice(2))
