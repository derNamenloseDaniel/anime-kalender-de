/**
 * Flag-Wache für Werkzeuge, die Quelldateien verändern (N-175): `--help`/`-h` zeigt nur die Nutzung (Exit 0), ein unbekanntes
 * Flag (beginnt mit `-` und einem Buchstaben oder Strich) endet mit Exit 2. Beides vor jedem Schreiben und vor jedem Läuferstart.
 * Befund N-170: `diff-mutanten.mjs --help` ignorierte das Flag und mutierte echte Quelldateien.
 *
 * Aufruf im Werkzeug, ganz am Anfang von `main`:
 *   const ende = flagWache(argv, { name: 'x.mjs', nutzung: 'x.mjs [--a] [--b <wert>]', bekannt: { '--a': 0, '--b': 1 } })
 *   if (ende !== null) return ende
 * `bekannt`: Flag → Anzahl der Werte danach (Werte werden übersprungen, so bleibt `-1` als Wert erlaubt).
 * Fehlt ein Wert (Ende der Argumente) oder sieht er wie ein Schalter aus (`--` plus Buchstabe), endet das Werkzeug mit Exit 2, bevor etwas
 * läuft (N-722; Befund N-716: `--json` ohne Datei lief los und scheiterte erst spät an EISDIR). `zahlen`: Flags, deren erster Wert eine Zahl sein muss.
 */

const ALS_FLAG = /^-[A-Za-z-]/
const ALS_SCHALTER = /^--[A-Za-z]/
const ALS_ZAHL = /^-?\d+(\.\d+)?$/

/** Stellen der `anzahl` Werte nach `argv[i]`; die `zwischen`-Schalter (Flags ohne Wert) davor und dazwischen zählen nicht als Wert. */
function wertStellen(argv, i, anzahl, zwischen) {
  const stellen = []
  let j = i
  for (let k = 0; k < anzahl; k++) {
    j++
    while (zwischen.includes(argv[j])) j++
    stellen.push(j)
  }
  return stellen
}

/** Erstes Problem der Werte von `argv[i]` oder null: fehlender Wert, Schalter als Wert, Nicht-Zahl bei Zahl-Flags (N-722). */
function wertProblem(argv, i, stellen, zahl) {
  for (let k = 0; k < stellen.length; k++) {
    const w = argv[stellen[k]]
    if (w === undefined || ALS_SCHALTER.test(w)) return { art: 'wertfehlt', flag: argv[i], wert: w }
    if (zahl && k === 0 && !ALS_ZAHL.test(w)) return { art: 'keinezahl', flag: argv[i], wert: w }
  }
  return null
}

/**
 * `{ art: 'ok' | 'hilfe' | 'unbekannt' | 'wertfehlt' | 'keinezahl', flag }`; Hilfe gewinnt vor einem unbekannten Flag, dieses vor Wertfehlern.
 * `zwischen`: Schalter ohne Wert, die zwischen einem Flag und seinen Werten stehen dürfen (`--schieben --mit-neuen <datei> 3 2`); sie zählen nicht als Wert.
 */
export function pruefeFlags(argv, bekannt, zahlen = [], zwischen = []) {
  let unbekannt = null
  let wert = null
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--help' || a === '-h') return { art: 'hilfe' }
    if (Object.hasOwn(bekannt, a)) {
      const stellen = wertStellen(argv, i, bekannt[a], zwischen)
      wert ??= wertProblem(argv, i, stellen, zahlen.includes(a))
      i = Math.max(i, ...stellen.filter((j) => j < argv.length))
    } else if (ALS_FLAG.test(a) && unbekannt === null) unbekannt = a
  }
  if (unbekannt !== null) return { art: 'unbekannt', flag: unbekannt }
  return wert ?? { art: 'ok' }
}

/** Gibt den Exit-Code zurück (0 Hilfe, 2 unbekanntes Flag) oder `null`, wenn das Werkzeug normal weiterlaufen darf. */
export function flagWache(argv, { name, nutzung, bekannt, zahlen = [], zwischen = [] }) {
  const u = pruefeFlags(argv, bekannt, zahlen, zwischen)
  if (u.art === 'hilfe') {
    console.log(`Aufruf: node tools/${nutzung}`)
    return 0
  }
  if (u.art === 'unbekannt') {
    console.error(`${name}: unbekanntes Flag ${u.flag}, nichts getan.\nAufruf: node tools/${nutzung}`)
    return 2
  }
  if (u.art === 'wertfehlt' || u.art === 'keinezahl') {
    const was = u.art === 'keinezahl' ? `braucht eine Zahl, bekam „${u.wert}“` : u.wert === undefined ? 'braucht einen Wert, es kommt keiner' : `braucht einen Wert, bekam den Schalter ${u.wert}`
    console.error(`${name}: ${u.flag} ${was}, nichts getan.\nAufruf: node tools/${nutzung}`)
    return 2
  }
  return null
}
