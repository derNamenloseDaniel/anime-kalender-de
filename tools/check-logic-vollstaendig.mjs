/**
 * Wächter für `check:logic`: Eine Prüfdatei, die in keiner Liste steht, läuft nie und fällt nicht auf.
 * Geprüft werden die Ordner der Liste (`tools/check-logic-liste.txt`, heute pipeline/ und tools/), nicht rekursiv:
 * jede `check-*.ts` und jede `*.test.mjs|ts` muss laufen über
 *  - `tools/check-logic-liste.txt` oder `tools/check-bestand-liste.txt`,
 *  - `tools/*.test.mjs` (läuft vollständig über `tools/tests-alle.mjs`, also `check:workflows`; in einer Liste ist er ein Fehler: er liefe doppelt),
 *  - einen Pfad in einem Skript von `package.json` oder
 *  - `tools/check-logic-liste-ausnahmen.txt` (eine Datei je Zeile, `#` beginnt einen Kommentar; Grund dahinter).
 * Eine Ausnahme, die nicht mehr nötig ist (Datei fehlt oder läuft anderswo), ist selbst ein Fehler.
 * Dazu (unten): npx/npm ohne `shell`-Option gestartet ist rot (Windows findet die `.cmd`-Dateien sonst nicht).
 * Aufruf: `node tools/check-logic-vollstaendig.mjs`; `check-logic-alle.mjs` ruft es vor `check:logic` auf.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const PRUEFDATEI = /^check-.+\.ts$|\.test\.(mjs|ts)$/

const zeilen = (text) => text.split(/\r?\n/).map((z) => z.replace(/#.*/, '').trim()).filter(Boolean)
const maskiere = (pfad) => pfad.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Läuft die Datei über einen Pfad in einem `package.json`-Skript? Das Zeichen dahinter darf nicht Teil eines längeren Namens sein. */
const imSkript = (pfad, skripte) => new RegExp(`${maskiere(pfad)}(?![\\w.-])`).test(skripte)

const TESTS_ALLE = /^tools\/[^/]+\.test\.mjs$/

/** Wo läuft die Datei schon? Leer, wenn nirgends. */
function laeuftDurch(pfad, { listen, skripte }) {
  if (TESTS_ALLE.test(pfad)) return 'tests-alle'
  if (listen.has(pfad)) return 'Liste'
  return imSkript(pfad, skripte) ? 'package.json' : ''
}

/**
 * Eingabe: `dateien` (Pfade der Prüfdateien), `listen` (Set aller Listen-Einträge), `skripte` (Text der package.json-Skripte),
 * `ausnahmen` (Pfade). Ausgabe: Fehlertexte, leer = in Ordnung.
 */
export function unverdrahtet({ dateien, listen, skripte, ausnahmen }) {
  const fehler = []
  for (const pfad of dateien) {
    if (!laeuftDurch(pfad, { listen, skripte }) && !ausnahmen.includes(pfad)) {
      fehler.push(`${pfad} steht in keiner Prüfliste: in tools/check-logic-liste.txt aufnehmen (sortiert) oder mit Grund in tools/check-logic-liste-ausnahmen.txt.`)
    }
  }
  for (const pfad of [...listen].filter((p) => TESTS_ALLE.test(p))) {
    fehler.push(`${pfad} steht in einer Prüfliste, läuft aber schon über tools/tests-alle.mjs: aus der Liste streichen (sonst läuft er doppelt).`)
  }
  for (const pfad of ausnahmen) {
    if (!dateien.includes(pfad)) fehler.push(`Ausnahme ${pfad}: Datei gibt es nicht (mehr) oder sie ist keine Prüfdatei: streichen.`)
    else if (laeuftDurch(pfad, { listen, skripte })) fehler.push(`Ausnahme ${pfad}: läuft inzwischen anderswo (${laeuftDurch(pfad, { listen, skripte })}): streichen.`)
  }
  return fehler
}

/*
 * Zweiter Wächter: `spawnSync`, `execFileSync`, `spawn` und `execFile` mit npx oder npm als erstem Argument brauchen eine `shell`-Option.
 * Unter Windows sind beide `.cmd`-Dateien; ohne Shell findet Node sie nicht (Status null, der Lauf bleibt aus). Der Weg ohne Shell ist
 * `process.execPath` mit dem JS-Einstieg (`tools/npx-start.mjs`, `node --import tsx`). Als Option gilt jedes `shell:` außer `shell: false`.
 * Geprüft werden pipeline/, tools/ und shared/ (rekursiv, ohne node_modules). Hier statt in einer eigenen Datei, damit die Runner-Kopien
 * der Verdrahtungstests (`KOPIEN`) unverändert bleiben.
 */
const SPAWN_AUFRUF = /\b(?:spawnSync|execFileSync|spawn|execFile)\(\s*(['"`])(npx|npm)\1/g
const SPAWN_BEREICHE = ['pipeline', 'tools', 'shared']
const SPAWN_QUELLE = /\.(?:ts|mts|mjs|cjs|js)$/

/** Text des Aufrufs ab der öffnenden Klammer bis zur schließenden (Zeichenketten werden übersprungen). */
function aufrufText(text, von) {
  let tiefe = 0
  for (let i = von; i < text.length; i++) {
    const c = text[i]
    if (c === "'" || c === '"' || c === '`') {
      i = text.indexOf(c, i + 1)
      if (i < 0) break
    } else if (c === '(') tiefe++
    else if (c === ')' && --tiefe === 0) return text.slice(von, i + 1)
  }
  return text.slice(von)
}

/** Fundstellen `{ zeile, befehl }` aller Aufrufe von npx/npm ohne `shell`-Option in einem Quelltext. */
export function npxOhneShell(text) {
  const funde = []
  for (const m of text.matchAll(SPAWN_AUFRUF)) {
    const zeilenStart = text.lastIndexOf('\n', m.index) + 1
    if (/^\s*(\*|\/\/|\/\*)/.test(text.slice(zeilenStart, m.index))) continue // Beispiel in einem Kommentar
    const aufruf = aufrufText(text, m.index + m[0].indexOf('('))
    if (/\bshell\s*:\s*(?!false\b)\S/.test(aufruf)) continue
    funde.push({ zeile: text.slice(0, m.index).split('\n').length, befehl: m[2] })
  }
  return funde
}

function quellenIn(wurzel, ordner) {
  if (!existsSync(join(wurzel, ordner))) return []
  return readdirSync(join(wurzel, ordner), { withFileTypes: true }).flatMap((e) => {
    if (e.name === 'node_modules') return []
    if (e.isDirectory()) return quellenIn(wurzel, `${ordner}/${e.name}`)
    return SPAWN_QUELLE.test(e.name) ? [`${ordner}/${e.name}`] : []
  })
}

/** Fehlertexte für alle Dateien unter `wurzel`; leer = in Ordnung. */
export function pruefeSpawnOhneShell(wurzel) {
  return SPAWN_BEREICHE.flatMap((b) => quellenIn(wurzel, b)).flatMap((pfad) =>
    npxOhneShell(readFileSync(join(wurzel, pfad), 'utf8')).map(
      (f) => `${pfad}:${f.zeile}: ${f.befehl} ohne Shell gestartet (Windows findet ${f.befehl}.cmd nicht): process.execPath mit JS-Einstieg nutzen (tools/npx-start.mjs, node --import tsx) oder shell setzen.`,
    ),
  )
}

/** Liest Listen, Ordner und package.json unter `wurzel` und ruft `unverdrahtet` auf. */
export function pruefeVollstaendig(wurzel) {
  const lies = (datei) => (existsSync(join(wurzel, datei)) ? readFileSync(join(wurzel, datei), 'utf8') : '')
  const logik = zeilen(lies('tools/check-logic-liste.txt'))
  const listen = new Set([...logik, ...zeilen(lies('tools/check-bestand-liste.txt'))])
  const ordner = [...new Set(logik.map((p) => dirname(p)))]
  const dateien = ordner.flatMap((o) => readdirSync(join(wurzel, o)).filter((f) => PRUEFDATEI.test(f)).map((f) => `${o}/${f}`)).sort()
  const skripte = Object.values(JSON.parse(lies('package.json')).scripts).join('\n')
  const verdrahtung = unverdrahtet({ dateien, listen, skripte, ausnahmen: zeilen(lies('tools/check-logic-liste-ausnahmen.txt')) })
  return [...verdrahtung, ...pruefeSpawnOhneShell(wurzel)]
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const fehler = pruefeVollstaendig(join(dirname(fileURLToPath(import.meta.url)), '..'))
  for (const f of fehler) console.error(`check:logic: ${f}`)
  if (fehler.length) process.exit(1)
  console.log('check-logic-vollstaendig: alle Prüfdateien verdrahtet.')
}
