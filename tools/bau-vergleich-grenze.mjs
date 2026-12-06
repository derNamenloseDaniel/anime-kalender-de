/**
 * Obergrenze der Bau-Ablage von `bau-vergleich.mjs` (06.12.2026): jede Ablage behält einen vollen Bau samt `public/` und wurde nie
 * geräumt (06.12.2026 gemessen: 1 011 Ablagen, 961 davon älter als die Grenze, 8,6 GB). Behalten wird, was mehr übrig lässt:
 * die 50 jüngsten Ablagen oder alle, die jünger als 14 Tage sind. „Jung“ heißt nach mtime des Ordners, also zuletzt gebaut;
 * eine wiederverwendete Ablage wird nicht aufgefrischt. Angefasst werden nur Ordner mit dem Namen aus `ablageName()`;
 * `baum-*`-Worktrees (bau-vergleich-reste.mjs) und alles Unbekannte bleiben liegen, ebenso die Ablagen des laufenden Vergleichs.
 */
import { lstatSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

export const BEHALTEN_ANZAHL = 50
export const BEHALTEN_TAGE = 14
const TAG_MS = 24 * 60 * 60 * 1000
const ABLAGE_NAME = /^[0-9a-f]{12}-auf-[0-9a-f]{12}/

/**
 * Namen der Ablagen, die weg dürfen. `eintraege`: `{ name, mtimeMs }` aller Ablage-Ordner; `jetzt`: Zeit in ms;
 * `schuetzen`: Namen, die in jedem Fall bleiben. Reihenfolge: jüngste zuerst, bei gleicher Zeit nach Name.
 */
export function ueberzaehligeAblagen(eintraege, jetzt, schuetzen = new Set()) {
  const grenze = jetzt - BEHALTEN_TAGE * TAG_MS
  return eintraege
    .filter((e) => ABLAGE_NAME.test(e.name))
    .sort((x, y) => y.mtimeMs - x.mtimeMs || x.name.localeCompare(y.name))
    .filter((e, rang) => rang >= BEHALTEN_ANZAHL && e.mtimeMs < grenze && !schuetzen.has(e.name))
    .map((e) => e.name)
}

/** Ablage-Ordner unter `ablage` mit mtime (`lstat`: Links und Dateien zählen nicht); fehlt die Ablage, leer. */
export function ablageEintraege(ablage) {
  let namen
  try {
    namen = readdirSync(ablage)
  } catch (fehler) {
    if (fehler.code === 'ENOENT') return []
    throw fehler
  }
  return namen.flatMap((name) => {
    const stat = lstatSync(join(ablage, name))
    return stat.isDirectory() ? [{ name, mtimeMs: stat.mtimeMs }] : []
  })
}

/**
 * Räumt die überzähligen Ablagen unter `ablage` und meldet eine Zeile; ein Ordner, der sich nicht löschen lässt
 * (EBUSY/EPERM unter Windows), bricht den Vergleich nicht ab, er wird gezählt und beim nächsten Lauf erneut versucht.
 * Liefert `{ entfernt, fehlgeschlagen, behalten }` (Namen bzw. Anzahl).
 */
export function raeumeAlteAblagen(ablage, jetzt, schuetzen = new Set(), loesche = (pfad) => rmSync(pfad, { recursive: true, force: true })) {
  const eintraege = ablageEintraege(ablage)
  const weg = ueberzaehligeAblagen(eintraege, jetzt, schuetzen)
  const entfernt = []
  const fehlgeschlagen = []
  for (const name of weg) {
    try {
      loesche(join(ablage, name))
      entfernt.push(name)
    } catch {
      fehlgeschlagen.push(name)
    }
  }
  const behalten = eintraege.length - entfernt.length
  if (weg.length) {
    const rest = fehlgeschlagen.length ? `, ${fehlgeschlagen.length} ließen sich nicht löschen (nächster Lauf versucht es erneut)` : ''
    console.log(`Vergleichswerkzeug: ${entfernt.length} alte Ablagen entfernt (Grenze: ${BEHALTEN_ANZAHL} jüngste oder ${BEHALTEN_TAGE} Tage)${rest}, ${behalten} Ordner bleiben.`)
  }
  return { entfernt, fehlgeschlagen, behalten }
}
