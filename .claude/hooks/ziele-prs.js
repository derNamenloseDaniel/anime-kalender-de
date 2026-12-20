// Ziele-Kasten (Mod arbeitsliste): PRs mit Ziel-Tag nach ~/.claude/hooks/state/ziele-prs.json (Daniel, 13.12.2026: „zuletzt“, „aktiv“,
// Kugelfarbe je Ziel). Das Tag setzen tools/pr-einreichen.sh und tools/cloud-abgabe.mjs (Label ziel-<name>, Liste in tools/zweig-kategorien.mjs).
// Der Mod ruft gh nicht selbst: `$.process.run` kennt kein Fensterflag, gh.exe ließe je Lauf ein Konsolenfenster aufblitzen. Dieser Hook ruft gh
// mit windowsHide (ghAufruf aus stand-prs.js), gleiche Drossel wie dort: ändernde gh-pr-Befehle sofort, sonst höchstens alle 5 min.
// Einträge in `.claude/settings.json` (PostToolUse(Bash) und UserPromptSubmit, async). Von Hand: node .claude/hooks/ziele-prs.js --jetzt
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { ghAufruf, sollLaufen } = require('./stand-prs.js')

const REPO = 'derNamenloseDaniel/anime-kalender-de'
const LABELS = ['ziel-token', 'ziel-daten', 'ziel-autonomie', 'ziel-fehlerfrei', 'ziel-schnell-live']
// Je Ziel eine Abfrage: eine gemeinsame mit Grenze verdrängte die stillen Ziele (Fehlerfrei hatte 160 PRs in einer Woche, Autonomie 9).
// Je Ziel zählen nur der letzte gemergte und die offenen PRs; die 20 jüngsten (nach Anlage) enthalten sie.
const JE_ZIEL = 20
const argsFuer = (label) => ['pr', 'list', '--repo', REPO, '--state', 'all', '--label', label, '--limit', String(JE_ZIEL), '--json', 'number,title,state,mergedAt,createdAt,updatedAt,labels']

const ziel = (env = process.env) => env.ZIELE_PRS_DATEI || path.join(os.homedir(), '.claude', 'hooks', 'state', 'ziele-prs.json')

/** gh-Antworten (je Ziel eine) → [{ nr, titel, zustand, gemergt, erstellt, geaendert, ziele }], je PR einmal; wirft bei kaputter Antwort. */
function verdichte(...antworten) {
  const je = new Map()
  for (const roh of antworten) {
    const liste = JSON.parse(roh)
    if (!Array.isArray(liste)) throw new Error('Antwort ist keine Liste')
    for (const p of liste) {
      je.set(p.number, {
        nr: p.number,
        titel: String(p.title ?? ''),
        zustand: p.state,
        gemergt: p.mergedAt || null,
        erstellt: p.createdAt || null,
        geaendert: p.updatedAt || null,
        ziele: (p.labels ?? []).map((l) => l.name).filter((n) => LABELS.includes(n)),
      })
    }
  }
  return [...je.values()]
}

/** Ein Durchgang: schreibt { t, stand, prs } atomar; bei Fehler { t, fehler } mit den alten prs und altem `stand` (Zeit des letzten Erfolgs).
 * Der Mod wertet Daten, deren `stand` älter als eine Stunde ist, als unbekannt (grau). */
function lauf(input, { env = process.env, gh = ghAufruf, jetzt = Date.now() } = {}) {
  const datei = ziel(env)
  let alt = {}
  try {
    alt = JSON.parse(fs.readFileSync(datei, 'utf8'))
  } catch {}
  if (!input.jetzt && !sollLaufen(input, Number(alt.t) || 0, jetzt)) return 'übersprungen'
  let neu
  try {
    neu = { t: jetzt, prs: verdichte(...LABELS.map((l) => gh(argsFuer(l)))) }
  } catch (e) {
    neu = { t: jetzt, fehler: String(e.message).split('\n')[0], prs: Array.isArray(alt.prs) ? alt.prs : [], stand: alt.stand ?? null }
  }
  if (!neu.fehler) neu.stand = jetzt
  fs.mkdirSync(path.dirname(datei), { recursive: true })
  fs.writeFileSync(`${datei}.neu`, JSON.stringify(neu))
  fs.renameSync(`${datei}.neu`, datei)
  return neu.fehler ? `Fehler: ${neu.fehler}` : `${neu.prs.length} PRs`
}

module.exports = { argsFuer, LABELS, verdichte, lauf }

if (require.main === module) {
  if (process.argv.includes('--jetzt')) process.stdout.write(`ziele-prs: ${lauf({ jetzt: true })}\n`)
  else {
    let s = ''
    process.stdin.on('data', (d) => (s += d)).on('end', () => {
      let eingabe = {}
      try {
        eingabe = JSON.parse(s)
      } catch {}
      lauf(eingabe)
    })
  }
}
