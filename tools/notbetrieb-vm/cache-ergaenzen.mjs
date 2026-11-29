/**
 * Ergänzt eine Cache-Datei der VM (z. B. data/cache/anilist-by-id.json) um die Schlüssel der Saat (~/cache-saat, Kopie des CI-Artefakts
 * data-cache), die im Ziel fehlen. Vorhandene Schlüssel bleiben unverändert; AniList liefert manche Titel nicht mehr (2265, 2268: 404),
 * die CI hält sie nur noch im Actions-Cache. Nur Node-Bordmittel (läuft auf der VM ohne `npm ci`).
 *
 * Aufruf: node cache-ergaenzen.mjs <saat.json> <ziel.json>
 * Exit: 0 ergänzt oder nichts zu ergänzen, 1 Saat oder Ziel unlesbar bzw. kein Objekt (nichts geschrieben), 2 falscher Aufruf.
 * Ein fehlendes Ziel zählt als leer und wird angelegt; geschrieben wird über eine Temp-Datei, nie halb.
 */
import { existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'

const istObjekt = (w) => w !== null && typeof w === 'object' && !Array.isArray(w)

/** Neues Objekt: das Ziel plus jeder Schlüssel der Saat, der im Ziel fehlt; zweites Ergebnis die ergänzten Schlüssel. */
export function ergaenze(saat, ziel) {
  const neu = Object.keys(saat).filter((k) => !(k in ziel))
  return { ergebnis: { ...ziel, ...Object.fromEntries(neu.map((k) => [k, saat[k]])) }, neu }
}

function lade(pfad, fehlendOk) {
  if (!existsSync(pfad)) {
    if (fehlendOk) return {}
    throw new Error(`${pfad} fehlt`)
  }
  const wert = JSON.parse(readFileSync(pfad, 'utf8'))
  if (!istObjekt(wert)) throw new Error(`${pfad} ist kein Objekt`)
  return wert
}

/** Liest beide Dateien, ergänzt, schreibt das Ziel nur bei Änderung. Gibt die ergänzten Schlüssel zurück. */
export function ergaenzeDatei(saatPfad, zielPfad) {
  const saat = lade(saatPfad, false)
  const ziel = lade(zielPfad, true)
  const { ergebnis, neu } = ergaenze(saat, ziel)
  if (neu.length) {
    writeFileSync(`${zielPfad}.neu`, JSON.stringify(ergebnis))
    renameSync(`${zielPfad}.neu`, zielPfad)
  }
  return neu
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [saat, ziel] = process.argv.slice(2)
  if (!saat || !ziel) {
    console.error('Aufruf: cache-ergaenzen.mjs <saat.json> <ziel.json>')
    process.exit(2)
  }
  try {
    const neu = ergaenzeDatei(saat, ziel)
    console.log(`${ziel}: ${neu.length} Schlüssel aus der Saat ergänzt${neu.length ? ` (${neu.join(',')})` : ''}`)
  } catch (fehler) {
    console.error(`Cache-Ergänzung ROT: ${fehler.message}`)
    process.exit(1)
  }
}
