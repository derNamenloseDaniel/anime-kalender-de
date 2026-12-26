/**
 * Sammelzug: Dateien, die bei einem Konflikt beim Holen von main Feld für Feld zusammengeführt werden, statt den Zug anzuhalten (26.12.2026,
 * Fahrt-Lauf 51867757561: `data/news-historie.json` ist eine Zeile, #8169 und der Bestandsbau änderten verschiedene Einträge).
 * Weder „main gewinnt“ (die Handänderung ginge verloren) noch ein Halt ist dort richtig. Aufgenommen wird eine Datei nur mit eigenem Zusammenführer,
 * der bei einem Widerspruch wirft. Bricht er ab, fehlt eine der drei Fassungen oder ist eine nicht verlustfrei lesbar, bleibt es beim Halt.
 */
import { fuehreTexteZusammen, mische } from './news-historie-zusammenfuehren.mjs'

/** Was an einem Plakateintrag zusammen das Bild beschreibt; `inhaltAm` (Abruftag) steht für sich. */
const bild = (e) => JSON.stringify(e && [e.p, e.w, e.h, e.l, e.nurJa])

/** Plakate: Ein Eintrag darf nicht Pfad der einen und Maße oder Sprache der anderen Seite tragen. */
function bildGanz(id, ergebnis, zug, main) {
  if (ergebnis && bild(ergebnis) !== bild(zug) && bild(ergebnis) !== bild(main)) throw new Error(`Widerspruch bei ${id}: Zug und main ändern dasselbe Plakat verschieden`)
}

/**
 * Zusammenführer für eine Zuordnung Id → Wert (`null`, Objekt oder Liste): derselbe Dreiweg wie bei der News-Historie, aber auf der obersten Ebene, damit
 * `null` und „gelöscht“ Werte sind und eine einseitige Löschung neben einer Änderung wirft. `pruefe` kann ein gemischtes Ergebnis je Id ablehnen.
 */
const jeKennung = (pruefe = () => {}) => (basis, zug, main) => {
  const [b, z, m] = [basis, zug, main].map((t) => JSON.parse(t))
  const ergebnis = mische(b, z, m, '')
  const ids = new Set([...Object.keys(m), ...Object.keys(ergebnis)]) // `ergebnis` kann `m` selbst oder `z` selbst sein
  let n = 0
  for (const id of ids) {
    if (JSON.stringify(ergebnis[id]) === JSON.stringify(m[id])) continue
    pruefe(id, ergebnis[id], z[id], m[id])
    n++
  }
  return { text: JSON.stringify(ergebnis), uebernommen: { Einträge: n } } // ohne Zeilenende: so schreibt `writeJson` beider Läufe
}

/**
 * Datei → Zusammenführer (Basis, Zug, main als Text) → { text, uebernommen }. Plakate und Disc-Ausgaben haben Ziffernschlüssel, ihre Reihenfolge liegt damit
 * fest. `data/cartoons.json` fehlt: Schlüssel wie „-1433“ stehen in Einfügereihenfolge, neue Felder landen je nach Seite an anderer Stelle.
 */
const ZUSAMMENFUEHRER = new Map([
  ['data/news-historie.json', fuehreTexteZusammen],
  ['data/tmdb-poster.json', jeKennung(bildGanz)],
  ['data/disc-ausgaben.json', jeKennung()],
])

export const kannZusammenfuehren = (datei) => ZUSAMMENFUEHRER.has(datei)

/** Einträge aus `git ls-files -u -z` bzw. dem Konfliktteil von `git merge-tree -z`: Map Datei → { 1: Blob der Basis, 2: Blob des Zugs, 3: Blob von main }. */
export function konfliktStufen(ausgabe) {
  const stufen = new Map()
  for (const eintrag of ausgabe.split('\0')) {
    const m = /^\d+ ([0-9a-f]+) ([123])\t(.+)$/s.exec(eintrag)
    if (!m) break
    stufen.set(m[3], { ...stufen.get(m[3]), [m[2]]: m[1] })
  }
  return stufen
}

/** Ist der Text genau das, was JSON.stringify daraus macht (ein Zeilenende am Schluss erlaubt)? Sonst verlöre das Neuschreiben Format oder doppelte Schlüssel. */
const verlustfrei = (text) => JSON.stringify(JSON.parse(text)) === text.replace(/\n$/, '')

/**
 * Eine Konfliktdatei zusammenführen, ohne zu schreiben: { text, meldung } oder { grund }. `meldung` nennt Datei und Zahl der übernommenen Einträge fürs Log.
 */
export function fuehreDateiZusammen(git, datei, stufen) {
  const blobs = [1, 2, 3].map((n) => stufen.get(datei)?.[n])
  if (blobs.some((blob) => !blob)) return { grund: 'auf einer Seite neu angelegt oder gelöscht' }
  try {
    const texte = blobs.map((blob) => git(['cat-file', 'blob', blob]))
    if (!texte.every(verlustfrei)) return { grund: 'nicht einzeiliges JSON ohne doppelte Schlüssel' }
    const { text, uebernommen } = ZUSAMMENFUEHRER.get(datei)(...texte)
    const zahlen = Object.entries(uebernommen).filter(([, n]) => n > 0).map(([k, n]) => `${k} ${n}`)
    return { text, meldung: `${datei} (aus dem Zug auf den Stand von main übertragen: ${zahlen.join(', ') || 'nichts'})` }
  } catch (e) {
    return { grund: String(e.message).split('\n')[0] }
  }
}

/** Log-Zusatz für zusammengeführte Dateien, leer ohne. */
export const zusammenText = (meldungen) => (meldungen?.length > 0 ? `ACHTUNG, Konflikt zusammengeführt statt angehalten: ${meldungen.join('; ')}` : '')
