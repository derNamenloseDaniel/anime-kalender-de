// Zwischenspeicher des Worktree-Abbaus (Messung 02.12.2026: Planung über 94 Worktrees = 79 s, fast alles wiederholte Prozesse: gh pr list 27 s,
// git status 38 s, git branch --contains 12 s). Gespeichert wird nur, was zum Behalten führt; ein „weg“ wird nie aus dem Speicher geurteilt.
// Alles hier ist Beschleunigung: fehlt oder zerbricht eine Datei, gilt der volle Weg wie vorher.
const fs = require('node:fs')
const path = require('node:path')
const L = require('./worktree-aufraeumen-logik.js')

const TAG_MS = 24 * 60 * 60 * 1000
/** Nach so langer Zeit wird die PR-Liste wieder ganz geholt (heilt Abweichungen des Nachladens). */
const PR_VOLL_MS = 7 * TAG_MS
/** Sicherheitsrand beim Nachladen, damit nichts zwischen zwei Läufen durchrutscht. */
const PR_RAND_MS = 10 * 60 * 1000
const OFFEN_LIMIT = 1000
const NACHLADE_LIMIT = 1000

function liesJson(datei) {
  try { return JSON.parse(fs.readFileSync(datei, 'utf8')) } catch { return null }
}

/** Atomar schreiben; ein Fehler ist egal (der Speicher ist nur Beschleunigung). */
function schreibeJson(datei, wert) {
  const tmp = `${datei}.${process.pid}.tmp`
  try {
    fs.mkdirSync(path.dirname(datei), { recursive: true })
    fs.writeFileSync(tmp, JSON.stringify(wert))
    fs.renameSync(tmp, datei)
  } catch { try { fs.rmSync(tmp, { force: true }) } catch {} }
}

/**
 * `aufZweig(kopf)`: liegt der Kopf in einem origin-Zweig (`refs/remotes`; lokale Zweige sichern nichts, E140 04.12.2026)? Spitzen aller Remote-Zweige
 * einmal als Menge (ein Prozess); nur Köpfe, die keine Spitze sind, fragen weiter `git branch -r --contains` — dessen Urteil bleibt maßgeblich.
 */
function zweigPruefer(git, haupt) {
  let spitzen = null
  const lade = () => {
    try { return new Set(git(haupt, 'for-each-ref', '--format=%(objectname)', 'refs/remotes').split(/\r?\n/).filter(Boolean)) } catch { return new Set() }
  }
  return (kopf) => {
    spitzen ??= lade()
    if (spitzen.has(kopf)) return true
    try { return git(haupt, 'branch', '-r', '--contains', kopf) !== '' } catch { return false }
  }
}

/**
 * Urteile „geändert“ je Worktree-Pfad mit der jüngsten Änderungszeit, bei der sie gefällt wurden. `bekannt` gilt nur bei gleicher Zeit und
 * Urteil jünger als 24 h. Ein späteres „sauber“ löscht den Eintrag. Ohne Zeit (erneute Prüfung vor dem Entfernen) wird nichts gelesen oder gemerkt.
 */
function geaendertSpeicher(datei, jetzt) {
  const daten = liesJson(datei) ?? {}
  let schmutzig = false
  const schluessel = L.norm
  const gueltig = (ms) => Number.isFinite(ms)
  return {
    bekannt(pfad, ms) {
      const u = daten[schluessel(pfad)]
      const alter = u ? jetzt() - u.zeit : -1
      return gueltig(ms) && alter >= 0 && alter < TAG_MS && u.ms === ms
    },
    merke(pfad, ms, geaendert) {
      if (!gueltig(ms)) return
      if (geaendert) daten[schluessel(pfad)] = { ms, zeit: jetzt() }
      else delete daten[schluessel(pfad)]
      schmutzig = true
    },
    speichere() {
      if (!schmutzig) return
      for (const [k, u] of Object.entries(daten)) if (!(jetzt() - u.zeit < TAG_MS)) delete daten[k]
      schreibeJson(datei, daten)
    },
  }
}

const ghOptionen = (haupt) => ({ cwd: haupt, encoding: 'utf8', windowsHide: true, maxBuffer: 256 * 1024 * 1024 })

/**
 * PR-Liste für die Entscheidung. Offene PRs immer frisch (`--state open`: sie schützen einen Worktree, übersehen werden darf keiner).
 * Gemergte/geschlossene aus der Datei, nur das Neuere seit dem letzten Stand per Suche nachgeladen; ohne brauchbare Datei, nach 7 Tagen
 * oder bei vollem Nachlade-Limit die ganze Liste wie bisher. `felder` enthält `number` (Schlüssel beim Zusammenführen).
 */
function prListe({ gh, haupt, felder, datei, jetzt }) {
  const abfrage = (limit, ...zusatz) => JSON.parse(gh('gh', ['pr', 'list', '--limit', String(limit), '--json', felder, ...zusatz], ghOptionen(haupt)))
  const beginn = jetzt()
  const alt = liesJson(datei)
  const frisch = alt && alt.prs && beginn >= alt.stand && beginn - alt.stand < PR_VOLL_MS
  const nachgeladen = frisch ? versucheNachladen(abfrage, alt.stand) : null
  if (!nachgeladen) {
    const alle = L.pruefePrZahl(abfrage(L.PR_LIMIT, '--state', 'all'))
    speichereErledigte(datei, beginn, alle)
    return alle
  }
  const offen = L.pruefePrZahl(abfrage(OFFEN_LIMIT, '--state', 'open'), OFFEN_LIMIT)
  const erledigte = Object.values(alt.prs).filter((p) => !nachgeladen.some((n) => n.number === p.number))
  const liste = [...offen, ...erledigte, ...nachgeladen.filter((p) => p.state !== 'OPEN')]
  speichereErledigte(datei, beginn, liste)
  return liste
}

/** Seit dem letzten Stand geänderte PRs (alle Stände); null, wenn die Suche scheitert oder ihr Limit erreicht (dann lieber alles holen). */
function versucheNachladen(abfrage, stand) {
  try {
    const neu = abfrage(NACHLADE_LIMIT, '--state', 'all', '--search', `updated:>=${new Date(stand - PR_RAND_MS).toISOString()}`)
    return neu.length >= NACHLADE_LIMIT ? null : neu
  } catch { return null }
}

function speichereErledigte(datei, stand, liste) {
  const prs = {}
  for (const p of liste) if (p.state !== 'OPEN' && Number.isFinite(p.number)) prs[p.number] = p
  schreibeJson(datei, { stand, prs })
}

module.exports = { zweigPruefer, geaendertSpeicher, prListe, TAG_MS, PR_VOLL_MS, PR_RAND_MS, NACHLADE_LIMIT }
