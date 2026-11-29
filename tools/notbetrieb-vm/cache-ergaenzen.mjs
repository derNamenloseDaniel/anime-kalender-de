/**
 * Ergänzt eine Cache-Datei der VM (z. B. data/cache/anilist-by-id.json) um die Schlüssel der Saat (~/cache-saat, Kopie des CI-Artefakts
 * data-cache), die im Ziel fehlen. Vorhandene Schlüssel bleiben unverändert; AniList liefert manche Titel nicht mehr (2265, 2268: 404),
 * die CI hält sie nur noch im Actions-Cache. Nur Node-Bordmittel (läuft auf der VM ohne `npm ci`).
 *
 * Aufruf: node cache-ergaenzen.mjs [--katalog] <saat.json> <ziel.json>
 * Mit `--katalog` ersetzt die Saat das Ziel ganz, aber nur wenn ihr `geholtAm` jünger ist (oder das Ziel fehlt bzw. keinen lesbaren Stand trägt);
 * die Änderungszeit der Dateien zählt nicht (eine eben abgelegte, ältere Saat ersetzte sonst einen frischeren Katalog).
 * Exit: 0 ergänzt/ersetzt oder nichts zu tun, 1 Saat oder Ziel unlesbar bzw. kein Objekt (nichts geschrieben), 2 falscher Aufruf.
 * Ein fehlendes Ziel zählt als leer und wird angelegt; geschrieben wird über eine Temp-Datei, nie halb.
 */
import { copyFileSync, existsSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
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

const stand = (katalog) => Date.parse(katalog?.geholtAm)

/** Die Saat gilt nur mit lesbarem `geholtAm`, das jünger ist als das des Ziels; ein Ziel ohne lesbaren Stand (oder ohne Datei) weicht. */
export function saatIstJuenger(saat, ziel) {
  const s = stand(saat)
  if (!Number.isFinite(s)) return false
  const z = stand(ziel)
  return !Number.isFinite(z) || s > z
}

/** Ersetzt das Ziel ganz durch die Saat, wenn sie jünger ist (siehe `saatIstJuenger`); atomar. Gibt zurück, ob ersetzt wurde. */
export function ersetzeKatalog(saatPfad, zielPfad) {
  const saat = lade(saatPfad, false)
  const ziel = existsSync(zielPfad) ? lade(zielPfad, false) : {}
  if (!saatIstJuenger(saat, ziel)) return false
  copyFileSync(saatPfad, `${zielPfad}.neu`)
  renameSync(`${zielPfad}.neu`, zielPfad)
  return true
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2)
  const katalog = args[0] === '--katalog'
  const [saat, ziel] = katalog ? args.slice(1) : args
  if (!saat || !ziel) {
    console.error('Aufruf: cache-ergaenzen.mjs [--katalog] <saat.json> <ziel.json>')
    process.exit(2)
  }
  try {
    if (katalog) {
      console.log(`${ziel}: ${ersetzeKatalog(saat, ziel) ? 'durch die jüngere Saat ersetzt' : 'bleibt (Saat nicht jünger nach geholtAm)'}`)
      process.exit(0)
    }
    const neu = ergaenzeDatei(saat, ziel)
    console.log(`${ziel}: ${neu.length} Schlüssel aus der Saat ergänzt${neu.length ? ` (${neu.join(',')})` : ''}`)
  } catch (fehler) {
    console.error(`Cache-Ergänzung ROT: ${fehler.message}`)
    process.exit(1)
  }
}
