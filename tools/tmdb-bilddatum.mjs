/**
 * Abrufdatum (`inhaltAm`) für den Altbestand der TMDB-Dateien `data/tmdb-poster.json`, `data/tmdb-banner.json`, `data/tmdb.json` (13.10.2026).
 *
 * Der Altbestand trug kein Datum. Als Abruftag gilt der Tag, an dem der Eintrag **zuerst im Git steht** (erster Commit mit demselben Wert):
 * geholt wurde er spätestens an diesem Tag, vermutlich kurz davor. Das ist die vorsichtige Seite (zu alt, nie zu jung): der Eintrag wird
 * eher erneuert als zu spät. Ein Eintrag, der in keinem Commit steht, bekommt den Tag des letzten Commits der Datei, sonst heute.
 *
 * Aufruf: `npx tsx tools/tmdb-bilddatum.mjs` (schreibt nur Einträge ohne `inhaltAm`; ein zweiter Lauf ändert nichts).
 * Die Beziehung „Datum ≤ erster Commit mit diesem Wert" rechnet `tools/tmdb-bilddatum-bestand.mjs` (`check:bestand-liste`) nach.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { hatInhalt } from '../pipeline/lib/tmdb-ablauf.ts'
import { todayIso } from '../shared/time.ts'

const wurzel = join(dirname(fileURLToPath(import.meta.url)), '..')

/** Die drei Dateien; `traegt`: welche Einträge ein Datum brauchen (`null` bei Plakat/Hintergrund = „TMDB hat keins" trägt kein Bild), `schoen`: Einrückung. */
export const DATEIEN = [
  { datei: 'data/tmdb-poster.json', traegt: (e) => e !== null, schoen: false },
  { datei: 'data/tmdb-banner.json', traegt: (e) => e !== null, schoen: false },
  { datei: 'data/tmdb.json', traegt: (e) => hatInhalt(e), schoen: true },
]

function sortiert(v) {
  if (Array.isArray(v)) return v.map(sortiert)
  if (v === null || typeof v !== 'object') return v
  return Object.fromEntries(Object.keys(v).sort().map((k) => [k, sortiert(v[k])]))
}

/** Der Eintrag ohne Datum in fester Schlüsselfolge: so vergleicht man „derselbe Wert" über Commits und Dateien hinweg. */
export function kanonisch(eintrag, mitStand = false) {
  const { inhaltAm, ...rest } = eintrag
  return JSON.stringify(sortiert(mitStand ? eintrag : rest))
}

/**
 * `verlauf`: Schnappschüsse der Datei, älteste zuerst (`{ tag, daten }`). Gibt den Tag des ersten mit demselben Wert zurück, sonst `undefined`;
 * mit `mitStand` zählt auch das Datum zum Wert (für die Prüfung, ob ein Datum vor seinem Commit liegt).
 */
export function erstesAuftreten(verlauf, id, eintrag, mitStand = false) {
  const soll = kanonisch(eintrag, mitStand)
  return verlauf.find((s) => s.daten[id] && kanonisch(s.daten[id], mitStand) === soll)?.tag
}

/** Netz beim Nachladen von Git-Objekten gescheitert (teilweiser Checkout): die Fassung ist nicht lesbar, das Urteil also nicht möglich. */
export class GitNetzFehler extends Error {}

// Frist je Git-Aufruf: ein Blob-Nachladen dauert Sekunden; ohne Frist wartete git 300 s je Objekt (PR 7322, 7331: Job-Frist 600 s gerissen).
const FRIST_LESEN_MS = 60_000
const FRIST_HOLEN_MS = 120_000
const NETZ_MUSTER = /promisor|unable to access|Connection (timed out|refused|reset)|Could not (resolve|connect)|early EOF|RPC failed|unexpected disconnect|Operation timed out/i

function istNetz(fehler) {
  return fehler?.code === 'ETIMEDOUT' || NETZ_MUSTER.test(`${fehler?.stderr ?? ''} ${fehler?.message ?? ''}`)
}

/** Die Git-Aufrufe der Prüfung: feste Frist, die Meldung auf stderr bleibt am Fehler hängen (`fehler.stderr`). */
export function gitAufruf(wurzelPfad = wurzel, fristMs = FRIST_LESEN_MS) {
  return (...args) => execFileSync('git', args, { cwd: wurzelPfad, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024, timeout: fristMs, stdio: ['ignore', 'pipe', 'pipe'] })
}

/** `git log --raw`: Tag und Blob-Kennung je Commit, älteste zuerst; liest nur Commits und Bäume, kein Blob. */
export function commitsMitBlob(git, datei) {
  const aus = git('log', '--reverse', '--no-abbrev', '--raw', '--format=@%H %cs', '--', datei).split('\n').filter(Boolean)
  const liste = []
  for (const zeile of aus) {
    if (zeile.startsWith('@')) {
      const [hash, tag] = zeile.slice(1).split(' ')
      liste.push({ hash, tag, blob: null })
    } else if (liste.length) {
      const m = /^:\d+ \d+ [0-9a-f]+ ([0-9a-f]{40}) [A-Z]\d*\t/.exec(zeile)
      if (m && !/^0+$/.test(m[1])) liste.at(-1).blob = m[1]
    }
  }
  return liste
}

/** Fehlende Blobs in EINEM Abruf holen statt einzeln beim Lesen (je Objekt eine neue Verbindung, 300 s Verbindungsfrist). Ein Fehlschlag ist hier folgenlos: gelesen wird danach mit Frist. */
function blobsVorladen(git, wurzelPfad, kennungen, holen) {
  if (!kennungen.length) return
  let teilklon = false
  try {
    teilklon = git('config', '--get', 'remote.origin.promisor').trim() === 'true'
  } catch {
    teilklon = false // kein Eintrag: vollständiger Klon, nichts nachzuladen
  }
  if (!teilklon) return
  const abruf = holen ?? ((ids) => execFileSync('git', ['fetch', '--no-tags', '--no-write-fetch-head', '--filter=blob:none', 'origin', ...ids], { cwd: wurzelPfad, stdio: 'ignore', timeout: FRIST_HOLEN_MS }))
  try {
    abruf(kennungen)
  } catch {
    /* Netz: die Leseschleife entscheidet mit ihrer eigenen Frist */
  }
}

/** Eine Fassung lesen: bei Netzfehler einmal wiederholen, dann `GitNetzFehler`; sonst Text oder `undefined` (nicht lesbar). */
function fassungLesen(git, hash, datei) {
  for (let versuch = 1; ; versuch++) {
    try {
      return git('show', `${hash}:${datei}`)
    } catch (fehler) {
      if (!istNetz(fehler)) return undefined
      if (versuch >= 2) throw new GitNetzFehler(`${hash.slice(0, 9)}:${datei} nicht ladbar: ${String(fehler.stderr || fehler.message).trim().split('\n')[0]}`)
    }
  }
}

/**
 * Alle Fassungen einer Datei aus dem Git, älteste zuerst; eine unlesbare Fassung wird übersprungen.
 * Fehlt ein Objekt und das Netz versagt (Frist oder Fehlermeldung), wirft sie `GitNetzFehler` — nie eine stille Lücke, sonst prüfte die Prüfung zu mild.
 * `optionen.git`, `optionen.holen` sind einspeisbar (Test ohne Netz).
 */
export function verlaufAusGit(datei, optionen = {}) {
  const git = optionen.git ?? gitAufruf(optionen.wurzel ?? wurzel)
  let commits
  try {
    commits = commitsMitBlob(git, datei)
  } catch (fehler) {
    if (istNetz(fehler)) throw new GitNetzFehler(`Commits von ${datei} nicht lesbar: ${String(fehler.stderr || fehler.message).trim().split('\n')[0]}`)
    throw fehler
  }
  blobsVorladen(git, optionen.wurzel ?? wurzel, [...new Set(commits.map((c) => c.blob).filter(Boolean))], optionen.holen)
  const verlauf = []
  for (const { hash, tag } of commits) {
    const text = fassungLesen(git, hash, datei)
    if (text === undefined) continue
    try {
      verlauf.push({ tag, daten: JSON.parse(text) })
    } catch {
      /* Fassung nicht lesbar: weiter */
    }
  }
  return verlauf
}

/** Trägt `inhaltAm` ein, wo es fehlt; gibt Zahl der Einträge, davon datierte und die Verteilung der Tage zurück. */
export function datiere(daten, traegt, verlauf, heute) {
  const letzter = verlauf.at(-1)?.tag ?? heute
  const tage = {}
  let datiert = 0
  let ersatz = 0
  for (const [id, e] of Object.entries(daten)) {
    if (!traegt(e) || e.inhaltAm) continue
    const tag = erstesAuftreten(verlauf, id, e)
    if (!tag) ersatz++
    e.inhaltAm = tag ?? letzter
    tage[e.inhaltAm] = (tage[e.inhaltAm] ?? 0) + 1
    datiert++
  }
  return { datiert, ersatz, tage }
}

function main() {
  const heute = todayIso()
  for (const { datei, traegt, schoen } of DATEIEN) {
    const daten = JSON.parse(readFileSync(join(wurzel, datei), 'utf8'))
    const r = datiere(daten, traegt, verlaufAusGit(datei), heute)
    writeFileSync(join(wurzel, datei), schoen ? JSON.stringify(daten, null, 2) : JSON.stringify(daten))
    console.log(`${datei}: ${Object.keys(daten).length} Einträge, ${r.datiert} datiert (${r.ersatz} ohne Commit-Fund), Tage ${JSON.stringify(r.tage)}`)
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main()
