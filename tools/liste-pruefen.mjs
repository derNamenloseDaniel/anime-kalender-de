/**
 * Regel für tools/check-logic-liste.txt und tools/check-bestand-liste.txt: Einträge (ohne Leer- und
 * #-Kommentarzeilen) sind einmalig. Eine Reihenfolge wird nicht verlangt (Q7b): `merge=union` (.gitattributes) hängt die
 * Zeilen paralleler Zweige hintereinander und bricht jede Sortierung; die Reihenfolge hat keine Bedeutung.
 * Von check-logic-alle.mjs und pr-vorpruefung.mjs gemeinsam genutzt.
 */

/** Einträge einer Liste: getrimmt, ohne Leerzeilen und Kommentarzeilen. */
export function listenEintraege(text) {
  return text
    .split(/\r?\n/)
    .map((z) => z.trim())
    .filter((z) => z && !z.startsWith('#'))
}

/** Fehltexte (leer = in Ordnung): erster doppelter Eintrag. */
export function listenFehler(dateien, name) {
  const fehler = []
  const doppelt = dateien.find((d, i) => dateien.indexOf(d) !== i)
  if (doppelt) fehler.push(`${doppelt} steht mehrfach in ${name}: eine Zeile streichen.`)
  return fehler
}
