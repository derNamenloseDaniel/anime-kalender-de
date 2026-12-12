/**
 * Flag-Wache für Werkzeuge, die Quelldateien verändern (N-175): `--help`/`-h` zeigt nur die Nutzung (Exit 0), ein unbekanntes
 * Flag (beginnt mit `-` und einem Buchstaben oder Strich) endet mit Exit 2. Beides vor jedem Schreiben und vor jedem Läuferstart.
 * Befund N-170: `diff-mutanten.mjs --help` ignorierte das Flag und mutierte echte Quelldateien.
 *
 * Aufruf im Werkzeug, ganz am Anfang von `main`:
 *   const ende = flagWache(argv, { name: 'x.mjs', nutzung: 'x.mjs [--a] [--b <wert>]', bekannt: { '--a': 0, '--b': 1 } })
 *   if (ende !== null) return ende
 * `bekannt`: Flag → Anzahl der Werte danach (Werte werden übersprungen, so bleibt `-1` als Wert erlaubt).
 */

const ALS_FLAG = /^-[A-Za-z-]/

/** `{ art: 'ok' | 'hilfe' | 'unbekannt', flag }`; Hilfe gewinnt vor einem unbekannten Flag. */
export function pruefeFlags(argv, bekannt) {
  let unbekannt = null
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i]
    if (a === '--help' || a === '-h') return { art: 'hilfe' }
    if (Object.hasOwn(bekannt, a)) i += bekannt[a]
    else if (ALS_FLAG.test(a) && unbekannt === null) unbekannt = a
  }
  return unbekannt === null ? { art: 'ok' } : { art: 'unbekannt', flag: unbekannt }
}

/** Gibt den Exit-Code zurück (0 Hilfe, 2 unbekanntes Flag) oder `null`, wenn das Werkzeug normal weiterlaufen darf. */
export function flagWache(argv, { name, nutzung, bekannt }) {
  const u = pruefeFlags(argv, bekannt)
  if (u.art === 'hilfe') {
    console.log(`Aufruf: node tools/${nutzung}`)
    return 0
  }
  if (u.art === 'unbekannt') {
    console.error(`${name}: unbekanntes Flag ${u.flag}, nichts getan.\nAufruf: node tools/${nutzung}`)
    return 2
  }
  return null
}
