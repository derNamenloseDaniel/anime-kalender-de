/**
 * Bereitet `dist/` für den Worker-Upload vor (Ausfall 03.12.2026, Skript-Bündel lieferte 404 mit „immutable“).
 *
 * 1. **Vorversion behalten:** Die Dateien von `dist/assets/` gehen in `<neu>` (für den nächsten Deploy); was in `<alt>` (die Assets des
 *    letzten Deploys) liegt und im neuen `dist/assets/` fehlt, kommt dazu. So zeigt altes HTML nie auf ein gelöschtes Bündel; es wächst
 *    um genau eine Version, weil `<neu>` nur die eigenen Dateien trägt, nie die geerbten.
 * 2. **`immutable` nur für vorhandene Dateien:** Die Regel `/assets/*` in `public/_headers` traf auch 404-Antworten für Pfade, die es (noch) nicht gibt;
 *    ein solcher 404 war ein Jahr cachebar. Hier steht stattdessen je vorhandener Datei eine Regel. Über der Regelgrenze (100 Regeln in Workers Static
 *    Assets) fällt es auf die alte Sammelregel zurück und meldet es (nicht schlechter als vorher).
 *
 * Aufruf: `node tools/worker-dist-vorbereiten.mjs <dist> <alt> <neu>`; `<alt>` darf fehlen (erster Lauf, Cache verfallen).
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const REGEL_GRENZE = 95
const CACHE = 'Cache-Control: public, max-age=31536000, immutable'
const SICHERER_NAME = /^[A-Za-z0-9._-]+$/

const dateien = (ordner) => (existsSync(ordner) ? readdirSync(ordner, { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name) : [])

/** Kopiert die eigenen Assets nach `neu` und ergänzt `dist/assets` um die der Vorversion. Gibt `{ eigene, geerbt }` zurück. */
export function vorversionEinmischen(dist, alt, neu) {
  const ziel = join(dist, 'assets')
  mkdirSync(ziel, { recursive: true })
  const eigene = dateien(ziel)
  rmSync(neu, { recursive: true, force: true })
  mkdirSync(neu, { recursive: true })
  for (const name of eigene) copyFileSync(join(ziel, name), join(neu, name))
  const geerbt = dateien(alt).filter((name) => !eigene.includes(name))
  for (const name of geerbt) copyFileSync(join(alt, name), join(ziel, name))
  return { eigene, geerbt }
}

/** Neuer Text für `_headers`: die Regel `/assets/*` fällt weg, je Datei kommt eine. `warnung` ist gesetzt, wenn die Grenze greift. */
export function headersMitDateiRegeln(text, namen) {
  const bloecke = text.split(/\n(?=\S)/).filter((b) => b.trim())
  const ohneSammel = bloecke.filter((b) => !/^\/assets\/\*\s*(\n|$)/.test(b))
  const sicher = namen.filter((n) => SICHERER_NAME.test(n))
  const regeln = [...ohneSammel, ...sicher.sort().map((n) => `/assets/${n}\n  ${CACHE}`)]
  if (regeln.length > REGEL_GRENZE) {
    return { text: `${[...ohneSammel, `/assets/*\n  ${CACHE}`].join('\n\n')}\n`, warnung: `${regeln.length} Regeln (Grenze ${REGEL_GRENZE}): Sammelregel /assets/* bleibt, 404 unter /assets/ bleibt cachebar` }
  }
  const unsicher = namen.length - sicher.length
  return { text: `${regeln.join('\n\n')}\n`, warnung: unsicher ? `${unsicher} Dateiname(n) mit Sonderzeichen ohne Regel` : '' }
}

export function vorbereiten(dist, alt, neu) {
  const { eigene, geerbt } = vorversionEinmischen(dist, alt, neu)
  const pfad = join(dist, '_headers')
  const alter = existsSync(pfad) ? readFileSync(pfad, 'utf8') : ''
  const { text, warnung } = headersMitDateiRegeln(alter, [...eigene, ...geerbt])
  writeFileSync(pfad, text)
  return { eigene: eigene.length, geerbt: geerbt.length, warnung }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dist, alt, neu] = process.argv.slice(2)
  if (!dist || !alt || !neu) {
    console.error('Aufruf: node tools/worker-dist-vorbereiten.mjs <dist> <alt> <neu>')
    process.exit(2)
  }
  const r = vorbereiten(dist, alt, neu)
  console.log(`[worker-dist] ${r.eigene} eigene Assets, ${r.geerbt} aus der Vorversion behalten`)
  if (r.warnung) console.log(`::warning::[worker-dist] ${r.warnung}`)
}
