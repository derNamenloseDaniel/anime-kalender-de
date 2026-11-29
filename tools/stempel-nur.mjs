// Entscheidet, ob ein Bau-Commit nur Zeitstempel ändert (tools/commit-data.sh überspringt ihn dann).
//
// Anlass (28.11.2026, Konto als Spam-Bot markiert): etwa 8 von 45 Bestandsbau-Commits je Tag änderten nur
// `meta.generatedAt`, Abrufzeiten und eine Verlaufszeile. Ein Pfad zählt nur, wenn er hier eine Regel hat; alles
// Unbekannte ist eine echte Änderung (im Zweifel wird committet).
//
// Bewusst KEINE Regel für `data/abruf-stempel.json`: Dort entscheidet der Stempel, ob der nächste Lauf neu aus D1 holt
// (`pipeline/lib/abruf-stempel.ts`, FRISCH_STUNDEN). Wird er nicht committet, holt jeder Lauf neu.
//
// Aufruf: node tools/stempel-nur.mjs   (liest den Index gegen HEAD; Exit 0 = nur Stempel, 1 = echte Änderung oder Zweifel)
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/
const PLATZHALTER = '<stempel>'

/** Schlüssel, deren ISO-Werte reine Stempel sind; '*' = jeder ISO-Wert in der Datei. */
export const JSON_STEMPEL = {
  'public/data/meta.json': ['generatedAt'],
  'public/data/eingabe-stand.json': '*',
  'data/source-health.json': ['lastRun', 'lastOk'],
}
/** Felder einer Verlaufszeile, die bei jedem Lauf anders sind, ohne dass sich der Bestand geändert hat. */
export const HISTORIE_STEMPEL = ['zeitpunkt', 'laufId', 'basis', 'delta']
export const HISTORIE_PFAD = 'data/bestand-historie.jsonl'
export const VORFAELLE_PFAD = 'daniel-zum-abarbeiten/listen/17-vorfaelle.md'

function maskiereJson(wert, schluessel, erlaubt) {
  if (Array.isArray(wert)) return wert.map((w) => maskiereJson(w, schluessel, erlaubt))
  if (wert !== null && typeof wert === 'object') {
    return Object.fromEntries(Object.entries(wert).map(([k, v]) => [k, maskiereJson(v, k, erlaubt)]))
  }
  if (typeof wert === 'string' && ISO.test(wert) && (erlaubt === '*' || erlaubt.includes(schluessel))) return PLATZHALTER
  return wert
}

/** Verlaufsdatei: alte Zeilen unverändert, jede neue Zeile gleicht der letzten alten bis auf die Lauf-Stempel. */
export function historieNurStempel(alt, neu) {
  const a = alt.split('\n').filter(Boolean)
  const n = neu.split('\n').filter(Boolean)
  if (a.length === 0 || n.length <= a.length) return false
  if (a.some((zeile, i) => zeile !== n[i])) return false
  const ohne = (zeile) => {
    const o = JSON.parse(zeile)
    for (const feld of HISTORIE_STEMPEL) delete o[feld]
    return JSON.stringify(o)
  }
  const letzte = ohne(a[a.length - 1])
  // `delta` misst gegen die Zeile davor: die neue Zeile muss auf null stehen (die letzte alte darf es noch nicht).
  const deltaNull = (zeile) => Object.values(JSON.parse(zeile).delta ?? {}).every((v) => v === 0)
  return n.slice(a.length).every((zeile) => ohne(zeile) === letzte && deltaNull(zeile))
}

// Nur die Kopfzeile „Stand: …“ ist ein Stempel. Die Spalte „Wann“ ist die Meldezeit je Vorfall: eine neue Zeit heißt eine neue Meldung,
// und der Worker löscht nach dem Lauf, was dieser abgeholt hat (Prüfer PR 5354, A1).
const vorfaelleNormal = (text) =>
  text
    .split('\n')
    .map((zeile) => zeile.replace(/^Stand: \d{4}-\d\d-\d\d \d\d:\d\d/, `Stand: ${PLATZHALTER}`))
    .sort()
    .join('\n')

/** Eine Änderung `{ pfad, alt, neu }` (Text oder null bei neu/gelöscht): nur Stempel? */
export function aenderungNurStempel({ pfad, alt, neu }) {
  if (alt === null || neu === null) return false
  try {
    if (pfad === HISTORIE_PFAD) return historieNurStempel(alt, neu)
    if (pfad === VORFAELLE_PFAD) return vorfaelleNormal(alt) === vorfaelleNormal(neu)
    const erlaubt = JSON_STEMPEL[pfad]
    if (erlaubt === undefined) return false
    const norm = (t) => JSON.stringify(maskiereJson(JSON.parse(t), '', erlaubt))
    return norm(alt) === norm(neu)
  } catch {
    return false // nicht lesbar = Zweifel = echte Änderung
  }
}

/** Alle Änderungen eines Commits: `ja` nur, wenn es welche gibt und keine eine echte ist. */
export function nurStempel(aenderungen) {
  const echt = aenderungen.filter((a) => !aenderungNurStempel(a)).map((a) => a.pfad)
  return { ja: aenderungen.length > 0 && echt.length === 0, echt, anzahl: aenderungen.length }
}

/** Logzeile zum Ergebnis von `nurStempel`: bei echter Änderung die ersten fünf Pfade. */
export function meldung(r) {
  if (r.ja) return `Nur Zeitstempel in ${r.anzahl} Datei(en).`
  return `Echte Änderung: ${r.echt.slice(0, 5).join(', ')}${r.echt.length > 5 ? ` (+${r.echt.length - 5})` : ''}`
}

/** Texte nur für Pfade mit Regel lesen (Bilder u. a. werden nie geladen). */
export function aenderungenAusGit(git, lesen) {
  const roh = git(['diff', '--staged', '--name-status', '--no-renames', '-z'])
  const teile = roh.split('\0').filter(Boolean)
  const liste = []
  for (let i = 0; i + 1 < teile.length; i += 2) {
    const status = teile[i]
    const pfad = teile[i + 1]
    const regel = pfad === HISTORIE_PFAD || pfad === VORFAELLE_PFAD || pfad in JSON_STEMPEL
    if (status !== 'M' || !regel) liste.push({ pfad, alt: null, neu: null })
    else liste.push({ pfad, alt: lesen(`HEAD:${pfad}`), neu: lesen(`:${pfad}`) })
  }
  return liste
}

function main() {
  const git = (args) => execFileSync('git', args, { encoding: 'utf8', timeout: 60000, maxBuffer: 256 * 1024 * 1024, windowsHide: true })
  try {
    const r = nurStempel(aenderungenAusGit(git, (ref) => git(['show', ref])))
    console.log(meldung(r))
    return r.ja ? 0 : 1
  } catch (fehler) {
    console.log(`Stempelprüfung nicht möglich (${String(fehler.message).split('\n')[0]}), es wird committet.`)
    return 1
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main())
