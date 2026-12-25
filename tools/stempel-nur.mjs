// Entscheidet, ob ein Bau-Commit nur Zeitstempel ändert (tools/commit-data.sh überspringt ihn dann).
//
// Anlass (28.11.2026, Konto als Spam-Bot markiert): etwa 8 von 45 Bestandsbau-Commits je Tag änderten nur
// `meta.generatedAt`, Abrufzeiten und eine Verlaufszeile. Ein Pfad zählt nur, wenn er hier eine Regel hat; alles
// Unbekannte ist eine echte Änderung (im Zweifel wird committet).
//
// Bewusst KEINE Regel für `data/abruf-stempel.json`: Dort entscheidet der Stempel, ob der nächste Lauf neu aus D1 holt
// (`pipeline/lib/abruf-stempel.ts`, FRISCH_STUNDEN). Wird er nicht committet, holt jeder Lauf neu.
//
// Seit 03.12.2026 gilt die Prüfung auch für Sammler-Läufe (Anlass: 13 von 27 Daten-PRs am 03.12. waren leer): Stempel kommen nur noch
// einmal täglich ab 20:00 (Europe/Berlin) ins Repo, siehe `tagesStempelFaellig`. Echte Änderungen gehen weiter sofort.
//
// Bewusst KEINE Regel (ein Programm liest den Wert und entscheidet damit über einen Abruf oder ein Urteil):
//  - `data/adn-katalog-stand.json` (Schlüssel = Serien-ID): `fetch-adn.ts` wählt danach die nächsten Serien, `adn-lesetag.ts` den Lesetag.
//
// Aufruf: node tools/stempel-nur.mjs   (liest den Index gegen HEAD; Exit 0 = nur Stempel, 1 = echte Änderung oder Zweifel)
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'
import { addDays, berlinToUtc, toIsoDate } from '../shared/time.ts'

const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/
const PLATZHALTER = '<stempel>'

/** Schlüssel, deren ISO-Werte reine Stempel sind; '*' = jeder ISO-Wert in der Datei. */
export const JSON_STEMPEL = {
  'public/data/meta.json': ['generatedAt'],
  'public/data/eingabe-stand.json': '*',
  'data/source-health.json': ['lastRun', 'lastOk'],
  // Niemand liest `geholtAm` dieser beiden außer dem Abruf selbst und `eingabe-stand.json` (selbst ein Stempel).
  'data/crunchyroll-woche.json': ['geholtAm'],
  'data/tv-programm.json': ['geholtAm'],
  // Auch `crunchyroll-neu`: Den Wert liest nur `pipeline/termine-pruefen.ts` (setzt `geprueftAm` daraus, `darfUrteilen`), und zwar im selben Stundenlauf
  // nach dem Abruf aus der frisch geschriebenen Datei. Fiel der Abruf aus, liegt der Stand vom letzten Commit dort (bis zu einen Tag alt): `darfUrteilen`
  // urteilt dann nicht (`KATALOG_ALTER_MAX_STUNDEN`). Ändert sich der Inhalt, gilt die Datei als echte Änderung und trägt den neuen Stand sofort.
  'data/crunchyroll-neu.json': ['geholtAm'],
}
export const GESUNDHEIT_PFAD = 'data/source-health.json'
export const VERPASSTE_PFAD = 'daniel-zum-abarbeiten/listen/12-verpasste-termine.md'
/** Felder einer Verlaufszeile, die bei jedem Lauf anders sind, ohne dass sich der Bestand geändert hat; `stand` ist die Prüfsumme der Titeldatei, die selbst verglichen wird. */
export const HISTORIE_STEMPEL = ['zeitpunkt', 'laufId', 'basis', 'stand', 'delta']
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

// Kopfzeile „Stand: …“ der Verpasste-Termine-Liste; der Rest der Datei muss gleich bleiben.
const verpasstNormal = (text) => text.replace(/^Stand: \d{4}-\d\d-\d\d \d\d:\d\d/m, `Stand: ${PLATZHALTER}`)

/**
 * `lastCount` schwankt, wenn die Quelle die Größe der gerade gelieferten Antwort speichert (tv-programm: gleitendes Fenster, 278–280, ohne dass
 * sich die Datei ändert). Nur ein Wechsel zwischen zwei Werten über 0 gilt als Rauschen; von oder auf 0 bleibt echt (Wache „grün aber leer“).
 */
function zaehlerAngleichen(alt, neu) {
  for (const [name, a] of Object.entries(alt)) {
    const n = neu[name]
    if (a?.lastCount > 0 && n?.lastCount > 0) {
      alt[name] = { ...a, lastCount: PLATZHALTER }
      neu[name] = { ...n, lastCount: PLATZHALTER }
    }
  }
}

/** Eine Änderung `{ pfad, alt, neu }` (Text oder null bei neu/gelöscht): nur Stempel? */
export function aenderungNurStempel({ pfad, alt, neu }) {
  if (alt === null || neu === null) return false
  try {
    if (pfad === HISTORIE_PFAD) return historieNurStempel(alt, neu)
    if (pfad === VORFAELLE_PFAD) return vorfaelleNormal(alt) === vorfaelleNormal(neu)
    if (pfad === VERPASSTE_PFAD) return verpasstNormal(alt) === verpasstNormal(neu)
    const erlaubt = JSON_STEMPEL[pfad]
    if (erlaubt === undefined) return false
    const a = JSON.parse(alt)
    const n = JSON.parse(neu)
    if (pfad === GESUNDHEIT_PFAD) zaehlerAngleichen(a, n)
    const norm = (w) => JSON.stringify(maskiereJson(w, '', erlaubt))
    return norm(a) === norm(n)
  } catch {
    return false // nicht lesbar = Zweifel = echte Änderung
  }
}

/** Letzter 20:00-Zeitpunkt in Europe/Berlin vor oder gleich `jetzt` (Sommerzeit über `shared/time.ts`). */
export function letzte20Uhr(jetzt) {
  const heute = toIsoDate(jetzt)
  const heute20 = berlinToUtc(heute, '20:00')
  return heute20 <= jetzt ? heute20 : berlinToUtc(addDays(heute, -1), '20:00')
}

/**
 * Quellen, deren Eintrag im Diff steht und deren im Repo (HEAD) stehendes `lastOk` älter ist als der letzte 20-Uhr-Zeitpunkt:
 * Der erste Lauf ab 20:00 schreibt sie einmal fest, seltenere Sammler beim ersten Lauf danach.
 */
export function tagesStempelFaellig(aenderungen, jetzt) {
  const g = aenderungen.find((a) => a.pfad === GESUNDHEIT_PFAD)
  if (!g || g.alt === null || g.neu === null) return []
  // Kein try: Bis hierher kommt nur lesbares JSON (sonst ist `aenderungNurStempel` schon falsch); jeder Fehler endet in `main` als Commit.
  const alt = JSON.parse(g.alt)
  const neu = JSON.parse(g.neu)
  const grenze = letzte20Uhr(jetzt).getTime()
  return Object.keys(neu).filter((name) => {
    if (JSON.stringify(alt[name]) === JSON.stringify(neu[name])) return false
    return !(Date.parse(alt[name]?.lastOk) >= grenze) // fehlt oder unlesbar: im Zweifel fällig
  })
}

/** Alle Änderungen eines Commits: `ja` nur, wenn es welche gibt, keine eine echte ist und kein Tagesstempel fällig ist. */
export function nurStempel(aenderungen, jetzt = new Date()) {
  const echt = aenderungen.filter((a) => !aenderungNurStempel(a)).map((a) => a.pfad)
  const faellig = echt.length === 0 ? tagesStempelFaellig(aenderungen, jetzt) : []
  return { ja: aenderungen.length > 0 && echt.length === 0 && faellig.length === 0, echt, faellig, anzahl: aenderungen.length }
}

/** Logzeile zum Ergebnis von `nurStempel`: bei echter Änderung die ersten fünf Pfade. */
export function meldung(r) {
  if (r.ja) return `Nur Zeitstempel in ${r.anzahl} Datei(en).`
  if (r.echt.length === 0 && r.faellig?.length) return `Nur Zeitstempel, aber Tagesstempel fällig (lastOk vor dem letzten 20-Uhr-Zeitpunkt): ${r.faellig.slice(0, 5).join(', ')}${r.faellig.length > 5 ? ` (+${r.faellig.length - 5})` : ''}`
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
    const regel = pfad === HISTORIE_PFAD || pfad === VORFAELLE_PFAD || pfad === VERPASSTE_PFAD || pfad in JSON_STEMPEL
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
