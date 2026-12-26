/**
 * Sammelzug: Dateien, die bei einem Konflikt beim Holen von main Feld für Feld zusammengeführt werden, statt den Zug anzuhalten (26.12.2026,
 * Fahrt-Lauf 51867757561: `data/news-historie.json` ist eine Zeile, #8169 und der Bestandsbau änderten verschiedene Einträge).
 * Weder „main gewinnt“ (die Handänderung ginge verloren) noch ein Halt ist dort richtig. Aufgenommen wird eine Datei nur mit eigenem Zusammenführer,
 * der bei einem Widerspruch wirft. Bricht er ab, fehlt eine der drei Fassungen oder ist eine nicht verlustfrei lesbar, bleibt es beim Halt.
 */
import { fuehreTexteZusammen } from './news-historie-zusammenfuehren.mjs'

/** Datei → Zusammenführer (Basis, Zug, main als Text) → { text, uebernommen }. */
const ZUSAMMENFUEHRER = new Map([['data/news-historie.json', fuehreTexteZusammen]])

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
