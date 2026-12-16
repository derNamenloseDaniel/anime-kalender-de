/**
 * Bereitet `dist/` für den Worker-Upload vor (Ausfall 03.12.2026, Skript-Bündel lieferte 404 mit „immutable“; 16.12.2026: Patch-Notes-Bündel nach zwei Deploys binnen 7 Minuten 404).
 *
 * 1. **Bündel behalten, bis sie `BEHALTEN_TAGE` Tage alt sind:** `<alt>` (aus dem Actions-Cache) trägt die behaltenen Assets plus `_gesehen.json` (Name -> Zeit, zu der die Datei
 *    zuletzt Teil eines Deploys war). Die Dateien von `dist/assets/` bekommen die Zeit „jetzt“; was in `<alt>` liegt und im neuen `dist/assets/` fehlt, kommt dazu, solange
 *    `jetzt - Zeit <= BEHALTEN_TAGE`. **Startpunkt = Zeitpunkt, an dem das Bündel zuletzt aktuell war,** nicht der Erstbau: Ein altes Tab hängt an der Fassung, die ihn lud,
 *    also zählt die Zeit seit dem Ersetzen (ein Bündel, das seit Wochen unverändert ist, wird nie verworfen). Obergrenzen für geerbte Dateien: `MAX_GEERBT_DATEIEN`
 *    und `MAX_GEERBT_BYTES`; bei Überschreitung fallen die ältesten zuerst weg (Cloudflare: 20.000 Dateien je Version im Free-Tarif, 100.000 bezahlt, 25 MiB je Datei; ein Deploy hat rund 4.000).
 *    Der neue Stand (eigene + behaltene + Merker) liegt danach in `<neu>`; `<alt>` und `<neu>` dürfen derselbe Ordner sein (so muss der Workflow Wiederherstellen und Speichern
 *    am selben Pfad halten: die Cache-Version hängt am Pfad, ein Pfad-Unterschied ließ den Cache bis 16.12.2026 nie treffen).
 * 2. **`immutable` nur für vorhandene Dateien:** Die Regel `/assets/*` in `public/_headers` traf auch 404-Antworten für Pfade, die es (noch) nicht gibt;
 *    ein solcher 404 war ein Jahr cachebar. Hier steht stattdessen je vorhandener Datei eine Regel: die eigenen, dann die jüngsten behaltenen, bis die Regelgrenze
 *    (100 Regeln in Workers Static Assets) erreicht ist. Älteren behaltenen Dateien fehlt die Regel (Cloudflare-Standard: revalidieren); die Sammelregel kehrt nie zurück.
 *
 * Aufruf: `node tools/worker-dist-vorbereiten.mjs <dist> <alt> <neu> [<eigener-merker>]`; `<alt>` darf fehlen (erster Lauf, Cache verfallen). Nach dem Nachladen eines parallelen Laufs:
 * `node tools/worker-dist-vorbereiten.mjs --merker-mischen <speicher> <eigener-merker>` (je Name die jüngere Zeit).
 */
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

export const REGEL_GRENZE = 95
export const BEHALTEN_TAGE = 7
export const MAX_GEERBT_DATEIEN = 1500
export const MAX_GEERBT_BYTES = 150 * 1024 * 1024
export const MERKER = '_gesehen.json'
const TAG_MS = 24 * 60 * 60 * 1000
const CACHE = 'Cache-Control: public, max-age=31536000, immutable'
const SICHERER_NAME = /^[A-Za-z0-9._-]+$/

const dateien = (ordner) => (existsSync(ordner) ? readdirSync(ordner, { withFileTypes: true }).filter((e) => e.isFile() && e.name !== MERKER).map((e) => e.name) : [])

function leseMerker(pfad) {
  try {
    const roh = JSON.parse(readFileSync(pfad, 'utf8'))
    return roh && typeof roh === 'object' && !Array.isArray(roh) ? roh : {}
  } catch (fehler) {
    // Fehlender Merker = erster Lauf (still); kaputter Merker: melden, die Dateien zählen dann ab jetzt.
    if (existsSync(pfad)) console.log(`::warning::[worker-dist] ${MERKER} nicht lesbar (${fehler.message}), behaltene Dateien zählen ab jetzt`)
    return {}
  }
}

/**
 * Wählt aus `alt` die Dateien, die bleiben (jüngste zuerst, Obergrenzen), kopiert Eigene und Behaltene nach `neu`, schreibt den Merker und ergänzt `dist/assets`.
 * Gibt `{ eigene, geerbt (jüngste zuerst), abgelaufen, ueberGrenze }` zurück.
 */
export function vorversionEinmischen(dist, alt, neu, jetzt = Date.now()) {
  const ziel = join(dist, 'assets')
  mkdirSync(ziel, { recursive: true })
  const eigene = dateien(ziel)
  const merker = leseMerker(join(alt, MERKER))
  const kandidaten = dateien(alt).filter((name) => !eigene.includes(name))
  const zeit = (name) => (Number.isFinite(merker[name]) ? merker[name] : jetzt) // ohne Eintrag (Altbestand): ab jetzt zählen
  const frisch = kandidaten.filter((name) => jetzt - zeit(name) <= BEHALTEN_TAGE * TAG_MS)
  const jungZuerst = [...frisch].sort((a, b) => zeit(b) - zeit(a) || (a < b ? -1 : 1))
  const geerbt = []
  let bytes = 0
  for (const name of jungZuerst) {
    const groesse = statSync(join(alt, name)).size
    if (geerbt.length >= MAX_GEERBT_DATEIEN || bytes + groesse > MAX_GEERBT_BYTES) break
    geerbt.push(name)
    bytes += groesse
  }
  // Erst alles lesen, dann aufräumen: so darf `neu` derselbe Ordner wie `alt` sein.
  const inhalt = new Map()
  for (const name of geerbt) inhalt.set(name, readFileSync(join(alt, name)))
  for (const name of eigene) inhalt.set(name, readFileSync(join(ziel, name)))
  rmSync(neu, { recursive: true, force: true })
  mkdirSync(neu, { recursive: true })
  const neuerMerker = {}
  for (const [name, daten] of inhalt) {
    writeFileSync(join(neu, name), daten)
    neuerMerker[name] = eigene.includes(name) ? jetzt : zeit(name)
  }
  writeFileSync(join(neu, MERKER), `${JSON.stringify(neuerMerker)}\n`)
  for (const name of geerbt) writeFileSync(join(ziel, name), inhalt.get(name))
  return { eigene, geerbt, abgelaufen: kandidaten.length - frisch.length, ueberGrenze: frisch.length - geerbt.length }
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

/**
 * Führt den Merker im Speicher (nach dem Nachladen eines anderen Laufs, `actions/cache/restore` ersetzt `_gesehen.json`) mit dem eigenen zusammen:
 * je Name die jüngere Zeit. Ohne das ginge die Zeit eines unveränderten Bündels auf den Stand des Vor-Deploys zurück und die 7 Tage zählten ab dem vorletzten Aktuell-Sein.
 * Gibt die Zahl der Namen im neuen Merker zurück.
 */
export function merkerMischen(speicher, eigenPfad) {
  const eigen = leseMerker(eigenPfad)
  const fremd = leseMerker(join(speicher, MERKER))
  const gemischt = { ...fremd }
  for (const [name, zeit] of Object.entries(eigen)) if (Number.isFinite(zeit) && !(Number.isFinite(fremd[name]) && fremd[name] > zeit)) gemischt[name] = zeit
  writeFileSync(join(speicher, MERKER), `${JSON.stringify(gemischt)}\n`)
  return Object.keys(gemischt).length
}

/** Wie viele Einzelregeln neben den übrigen Blöcken von `_headers` noch Platz haben. */
export function regelPlatz(text) {
  const fremde = text.split(/\n(?=\S)/).filter((b) => b.trim() && !/^\/assets\/\*\s*(\n|$)/.test(b)).length
  return Math.max(0, REGEL_GRENZE - fremde)
}

export function vorbereiten(dist, alt, neu, jetzt = Date.now()) {
  const { eigene, geerbt, abgelaufen, ueberGrenze } = vorversionEinmischen(dist, alt, neu, jetzt)
  const pfad = join(dist, '_headers')
  const alter = existsSync(pfad) ? readFileSync(pfad, 'utf8') : ''
  // Eigene zuerst, dann die jüngsten behaltenen; für den Rest gibt es keine Regel (nie die Sammelregel, sie machte 404 cachebar).
  const platz = regelPlatz(alter)
  const mitRegel = eigene.length > platz ? [...eigene, ...geerbt] : [...eigene, ...geerbt.slice(0, platz - eigene.length)]
  const { text, warnung } = headersMitDateiRegeln(alter, mitRegel)
  writeFileSync(pfad, text)
  return { eigene: eigene.length, geerbt: geerbt.length, abgelaufen, ueberGrenze, ohneRegel: eigene.length + geerbt.length - mitRegel.length, warnung }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [dist, alt, neu, eigenerMerker] = process.argv.slice(2)
  if (dist === '--merker-mischen') {
    if (!alt || !neu) {
      console.error('Aufruf: node tools/worker-dist-vorbereiten.mjs --merker-mischen <speicher> <eigener-merker>')
      process.exit(2)
    }
    console.log(`[worker-dist] Merker zusammengeführt: ${merkerMischen(alt, neu)} Namen`)
    process.exit(0)
  }
  if (!dist || !alt || !neu) {
    console.error('Aufruf: node tools/worker-dist-vorbereiten.mjs <dist> <alt> <neu> [<eigener-merker>]')
    process.exit(2)
  }
  const r = vorbereiten(dist, alt, neu)
  if (eigenerMerker) copyFileSync(join(neu, MERKER), eigenerMerker) // Kopie außerhalb des Cache-Ordners, für `--merker-mischen`
  console.log(
    `[worker-dist] ${r.eigene} eigene Assets, ${r.geerbt} aus der Vorversion behalten (${r.abgelaufen} älter als ${BEHALTEN_TAGE} Tage verworfen, ${r.ueberGrenze} über der Obergrenze verworfen, ${r.ohneRegel} ohne immutable-Regel)`,
  )
  if (r.warnung) console.log(`::warning::[worker-dist] ${r.warnung}`)
}
