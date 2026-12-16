// PreToolUse(Read), Lese-Tor für Markdown (16.12.2026, Auftrag md-lese-tor-1612): Ein Read auf eine .md-Datei über 5 KB ohne
// offset/limit wird abgelehnt. Anlass (Daniel, 16.12.2026): „kein unnötigen context laden … gilt für alle .md files die größer
// sind als 5kb“. Weg statt Volllesen: `grep -n '^#' <datei>`, dann den Abschnitt mit offset/limit lesen.
// Ausnahmen nur über .claude/hooks/md-lese-tor-ausnahmen.json (Pfad relativ zur Repo-Wurzel → Begründung), nie im Code.
// Fail open: unlesbare Datei, kaputte Eingabe oder kaputte Ausnahmeliste → kein deny (Lesen darf nie wegen des Tors ausfallen).
// Die Grenze steht nur hier; tools/md-groesse.mjs liest sie von hier.
const fs = require('node:fs')
const path = require('node:path')

const GRENZE = 5 * 1024
// Einstieg eines Ordners, in dieser Reihenfolge gesucht.
const EINSTIEGE = ['INDEX.md', 'README.md', 'SKILL.md', 'karte.md']
const AUSNAHMEN = path.join(__dirname, 'md-lese-tor-ausnahmen.json')

/** Ausnahmen { pfad: grund }; fehlt die Datei oder ist sie kaputt: leer. */
function leseAusnahmen(datei) {
  try {
    const j = JSON.parse(fs.readFileSync(datei, 'utf8'))
    return j && typeof j.ausnahmen === 'object' && j.ausnahmen ? j.ausnahmen : {}
  } catch {
    return {}
  }
}

function einstiegVon(datei) {
  const ordner = path.dirname(datei)
  for (const name of EINSTIEGE) {
    const p = path.join(ordner, name)
    if (p !== datei && fs.existsSync(p)) return name
  }
  return null
}

/** Grund (Text) für die Verweigerung oder null. `o` nur für Tests: { ausnahmen: Dateipfad, wurzel }. */
function pruefe(input, o = {}) {
  if (!/(^|__)Read$/.test(String(input?.tool_name))) return null
  const ti = input.tool_input || {}
  if (typeof ti.file_path !== 'string' || !/\.md$/i.test(ti.file_path)) return null
  if (ti.offset != null || ti.limit != null) return null
  const datei = path.resolve(input.cwd || process.cwd(), ti.file_path)
  let groesse
  try {
    groesse = fs.statSync(datei).size
  } catch {
    return null
  }
  if (groesse <= GRENZE) return null
  const wurzel = o.wurzel ?? path.resolve(__dirname, '..', '..')
  const rel = path.relative(wurzel, datei).split(path.sep).join('/')
  if (Object.hasOwn(leseAusnahmen(o.ausnahmen ?? AUSNAHMEN), rel)) return null
  const kb = (groesse / 1024).toFixed(1).replace('.', ',')
  const einstieg = einstiegVon(datei)
  const hinweis = einstieg ? `; Einstieg: ${path.join(path.dirname(ti.file_path), einstieg).split(path.sep).join('/')}` : ''
  return `${ti.file_path} hat ${kb} KB: erst \`grep -n '^#' ${ti.file_path}\`, dann den Abschnitt mit offset/limit lesen${hinweis}. (Lese-Tor, Daniel 16.12.2026, Hook .claude/hooks/md-lese-tor.js; Ausnahmen: md-lese-tor-ausnahmen.json mit Begründung)`
}

module.exports = { pruefe, GRENZE }

if (require.main === module) {
  let s = ''
  process.stdin.on('data', (d) => (s += d)).on('end', () => {
    let grund = null
    try {
      grund = pruefe(JSON.parse(s))
    } catch {}
    if (grund) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny', permissionDecisionReason: grund } }))
    process.exit(0)
  })
}
