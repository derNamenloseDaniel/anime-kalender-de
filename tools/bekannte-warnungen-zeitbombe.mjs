/**
 * Zeitbomben-Wächter für `tools/bekannte-warnungen.json` (N-438, 17.12.2026). Anlass: ein Eintrag „bis 2026-12-16“ lief ab,
 * `tools/laeufe-abruf.test.mjs` startete `laeufe-aufraeumen.mjs` mit echter Datei und echter Uhr und war danach auf jeder
 * PR-Kette rot (19 h Zug-Stillstand, behoben in PR 7088 mit `BEKANNTE_WARNUNGEN_DATEI`).
 *
 * Leser: jede Datei unter `tools/` und `pipeline/` (ohne Tests), deren Code `bekannte-warnungen.json` oder
 * `bekannte-warnungen.mjs` nennt, dazu jede, die einen Leser relativ importiert (Hülle bis zum Fixpunkt).
 * Fund in einem Test:
 * - **Prozess:** ein Start (`spawnSync`, `spawnMitLimit`, `execFileSync`, `execFile`, `execSync`, `spawn`, `fork` oder eine
 *   Hülle im selben Test, die einen davon ruft), dessen Text samt Definitionen der darin genannten Namen (nächste Bindung vor
 *   der Stelle, sonst die nächste danach; bis Tiefe 4) einen Leser nennt, aber weder `BEKANNTE_WARNUNGEN_DATEI` noch eine
 *   feste Uhr (`Date.now=`). Steckt der Fund schon im Start einer Hülle, zählen ihre Aufrufe nicht noch einmal.
 * - **Direkt:** `ladeBekannte()` ohne Pfad in einem Test, der die echte Uhr liest (`Date.now()`, `new Date()`).
 * Grenzen: Text, kein Syntaxbaum. Kommentare zählen nie; Zeichenketten zählen für Leser, Schalter und Uhr (Kulissen stehen
 * dort). `process.env.BEKANNTE_WARNUNGEN_DATEI = …` für den ganzen Test erkennt der Wächter nicht: der Schalter gehört in die
 * Umgebung jedes Starts (Form aus PR 7088). Eine Kulisse in einer eigenen Datei (`--import file://…`) sieht er nicht.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { basename, join } from 'node:path'

export const SCHALTER = 'BEKANNTE_WARNUNGEN_DATEI'
const STARTER = ['spawnSync', 'spawnMitLimit', 'execFileSync', 'execFile', 'execSync', 'spawn', 'fork']
const START_RE = new RegExp(`\\b(?:${STARTER.join('|')})\\s*\\(`, 'g')
const FESTE_UHR = /\bDate\.now\s*=(?!=)/
const ECHTE_UHR = /\bDate\.now\s*\(\s*\)|\bnew Date\s*\(\s*\)/
const LADE_OHNE_PFAD = /\bladeBekannte\s*\(\s*\)/
const NAME = /[A-Za-z_$][\w$]*/g
const TIEFE = 4
const VOR_REGEX = '(,=:[!&|?{};+-*%<>~^'

/** Kommentare raus (`ohne`), dazu Zeichenketten-Inhalt raus (`code`); beide gleich lang, Zeilenumbrüche bleiben. */
export function maskiere(text) {
  const ohne = [...text]
  const code = [...text]
  const stapel = []
  let modus = 'code'
  let letztes = ''
  // Zeilenumbrüche bleiben in beiden Masken (Zeilennummern der Funde); Kommentare leeren beide, Zeichenketten nur `code`.
  const leereCode = (i) => {
    if (text[i] !== '\n') code[i] = ' '
  }
  const leereBeide = (i) => {
    leereCode(i)
    if (text[i] !== '\n') ohne[i] = ' '
  }
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (modus === 'zeile') {
      if (c === '\n') modus = 'code'
      else leereBeide(i)
    } else if (modus === 'block') {
      leereBeide(i)
      if (c === '*' && text[i + 1] === '/') {
        leereBeide(++i)
        modus = 'code'
      }
    } else if (modus === 'code') {
      if (c === '/' && text[i + 1] === '/') modus = 'zeile'
      else if (c === '/' && text[i + 1] === '*') modus = 'block'
      else if (c === '/' && (letztes === '' || VOR_REGEX.includes(letztes))) modus = 'regex'
      else if (c === "'" || c === '"' || c === '`') modus = c
      else if (c === '{' && stapel.length) stapel[stapel.length - 1]++
      else if (c === '}' && stapel.length && stapel[stapel.length - 1]-- === 0) {
        stapel.pop()
        modus = '`'
      }
      if (modus === 'zeile' || modus === 'block') leereBeide(i)
      if (!/\s/.test(c)) letztes = c
    } else if (modus === 'regex' || modus === 'klasse') {
      // Regex-Inhalt wie eine Zeichenkette; `/` in einer Klasse [...] oder nach `\` beendet ihn nicht.
      if (c === '\\') leereCode(i++)
      else if (c === '[') modus = 'klasse'
      else if (modus === 'klasse' && c === ']') modus = 'regex'
      else if (modus === 'regex' && c === '/') modus = 'code'
      if (modus !== 'code') leereCode(i)
    } else if (c === '\\') {
      leereCode(i)
      leereCode(++i)
    } else if (c === modus) modus = 'code'
    else if (modus === '`' && c === '$' && text[i + 1] === '{') {
      // ${…}: Code bis zur passenden `}`; `letztes` = `{`, damit ein Regex gleich am Anfang erkannt wird.
      stapel.push(0)
      modus = 'code'
      letztes = '{'
      i++
    } else leereCode(i)
  }
  return { ohne: ohne.join(''), code: code.join('') }
}

const FORTSETZUNG_VOR = '=,([{+?:&|>.'
const FORTSETZUNG_NACH = '.?:+&|,'
/** Erstes Zeichen ab `i + schritt` in Richtung `schritt`, das kein Leerraum ist (auch über Zeilen und geleerte Kommentare; am Rand `undefined`). */
const naechstes = (code, i, schritt) => {
  let j = i + schritt
  while (/\s/.test(code[j])) j += schritt
  return code[j]
}

/** Ende einer Anweisung ab `ab` (Index des ersten Zeichens danach): `;`, schließende Klammer oder Zeilenende auf Tiefe 0 ohne Fortsetzung. */
export function anweisungsEnde(code, ab) {
  let tiefe = 0
  for (let i = ab; i < code.length; i++) {
    const c = code[i]
    if ('([{'.includes(c)) tiefe++
    else if (')]}'.includes(c)) {
      if (tiefe === 0) return i
      tiefe--
    } else if (tiefe === 0 && c === ';') return i
    else if (tiefe === 0 && c === '\n' && !FORTSETZUNG_VOR.includes(naechstes(code, i, -1)) && !FORTSETZUNG_NACH.includes(naechstes(code, i, 1))) return i
  }
  return code.length
}

/** Ende des Aufrufs, dessen `(` bei `auf` steht (Index der passenden `)`). */
const aufrufEnde = (code, auf) => anweisungsEnde(code, auf + 1)

/** Bindungen `const|let|var NAME =` und `function NAME(` mit Bereich [von, bis). */
export function bindungen(code) {
  const liste = []
  for (const m of code.matchAll(/\b(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=|\bfunction\s*\*?\s*([A-Za-z_$][\w$]*)\s*\(/g)) {
    // Ab dem letzten Zeichen des Treffers: `=` bei const, `(` der Parameter bei function (so gehört der Rumpf mit dazu).
    liste.push({ name: m[1] ?? m[2], von: m.index, bis: anweisungsEnde(code, m.index + m[0].length - 1) })
  }
  return liste
}

/** Bindung für `name` an der Stelle `pos`: die nächste davor, sonst die erste danach. */
const bindungAn = (liste, name, pos) => {
  const passend = liste.filter((b) => b.name === name)
  return passend.filter((b) => b.von < pos).at(-1) ?? passend.find((b) => b.von >= pos)
}

/** Text von [von, bis) samt Bindungen aller darin genannten Namen (bis Tiefe 4, jede Bindung einmal). */
export function erweitere({ ohne, code }, liste, von, bis) {
  const besucht = new Set()
  let text = ''
  const schritt = (a, b, tiefe) => {
    text += `${ohne.slice(a, b)}\n`
    if (tiefe >= TIEFE) return
    for (const m of code.slice(a, b).matchAll(NAME)) {
      const bindung = bindungAn(liste, m[0], a + m.index)
      if (!bindung || besucht.has(bindung)) continue
      besucht.add(bindung)
      schritt(bindung.von, bindung.bis, tiefe + 1)
    }
  }
  schritt(von, bis, 0)
  return text
}

const zeileVon = (text, index) => text.slice(0, index).split('\n').length
const nenntLeser = (text, leser) => leser.some((l) => text.includes(l))
const geschuetzt = (text) => text.includes(SCHALTER) || FESTE_UHR.test(text)

/**
 * Funde eines Tests (`text`) gegen die Leser-Dateinamen `leser` (z. B. `laeufe-aufraeumen.mjs`). Rückgabe: Liste
 * `{ zeile, art: 'prozess' | 'direkt' }`, aufsteigend nach Zeile, je Zeile höchstens ein Fund.
 */
export function zeitbombenFunde(text, leser) {
  const m = maskiere(text)
  const liste = bindungen(m.code)
  const funde = new Map()
  const huellenMitFund = new Set()
  const starts = [...m.code.matchAll(START_RE)].map((s) => ({ von: s.index, bis: aufrufEnde(m.code, s.index + s[0].length - 1) }))
  const huellen = liste.filter((b) => starts.some((s) => s.von >= b.von && s.bis <= b.bis))
  for (const s of starts) {
    if (!pruefeStart(m, liste, s, leser)) continue
    funde.set(zeileVon(text, s.von), 'prozess')
    for (const h of huellen) if (s.von >= h.von && s.bis <= h.bis) huellenMitFund.add(h.name)
  }
  const namen = [...new Set(huellen.map((h) => h.name))].filter((n) => !huellenMitFund.has(n))
  if (namen.length) {
    for (const a of m.code.matchAll(new RegExp(`\\b(?:${namen.join('|')})\\s*\\(`, 'g'))) {
      const s = { von: a.index, bis: aufrufEnde(m.code, a.index + a[0].length - 1) }
      if (pruefeStart(m, liste, s, leser)) funde.set(zeileVon(text, s.von), 'prozess')
    }
  }
  if (LADE_OHNE_PFAD.test(m.code) && ECHTE_UHR.test(m.code)) funde.set(zeileVon(text, m.code.search(LADE_OHNE_PFAD)), 'direkt')
  return [...funde].map(([zeile, art]) => ({ zeile, art })).sort((a, b) => a.zeile - b.zeile)
}

const istTest = (pfad) => /\.test\.(?:mjs|ts)$|-test\.mjs$|(?:^|\/)check-[^/]*\.ts$/.test(pfad)
// Relativer Import: `import … from './x'`, `import './x'` (nur Seiteneffekt) und `import('./x')`.
const IMPORT_RE = /\bimport\b[^'"`;]*?\bfrom\s*['"]\.{1,2}\/([^'"]+)['"]|\bimport\s*\(?\s*['"]\.{1,2}\/([^'"]+)['"]/g

/** Alle Dateien eines Ordners mit Endung, mit `rekursiv` auch in Unterordnern (ohne `node_modules`, `archiv`), Pfade relativ zur Wurzel mit `/`. */
function dateien(wurzel, ordner, endung, rekursiv = false) {
  const aus = []
  for (const e of readdirSync(join(wurzel, ordner), { withFileTypes: true })) {
    const rel = `${ordner}/${e.name}`
    if (e.isDirectory() && rekursiv && e.name !== 'node_modules' && e.name !== 'archiv') aus.push(...dateien(wurzel, rel, endung, true))
    else if (e.isFile() && e.name.endsWith(endung)) aus.push(rel)
  }
  return aus
}

/**
 * Leser-Dateinamen: Code nennt `bekannte-warnungen.json` oder `.mjs`, oder importiert relativ einen Leser (Fixpunkt).
 * `texte`: Map Pfad → Inhalt (nur Nicht-Tests).
 */
export function leserNamen(texte) {
  const leser = new Set()
  for (const [p, t] of texte) if (t.includes('bekannte-warnungen.') && /bekannte-warnungen\.(?:json|mjs)\b/.test(maskiere(t).ohne)) leser.add(basename(p))
  for (let neu = true; neu; ) {
    neu = false
    for (const [p, t] of texte) {
      if (leser.has(basename(p)) || ![...leser].some((l) => t.includes(l))) continue
      const ziele = [...maskiere(t).ohne.matchAll(IMPORT_RE)].map((m) => basename(m[1] ?? m[2]))
      if (!ziele.some((z) => leser.has(z))) continue
      leser.add(basename(p))
      neu = true
    }
  }
  return [...leser].sort()
}

/** Repo prüfen: Leser bestimmen, dann jeden Test unter `tools/`, `.claude/hooks/` und `pipeline/` nach Funden absuchen. */
export function pruefeRepo(wurzel) {
  const pfade = [...dateien(wurzel, 'tools', '.mjs'), ...dateien(wurzel, 'tools/lib', '.mjs'), ...dateien(wurzel, 'pipeline', '.ts', true), ...dateien(wurzel, '.claude/hooks', '.mjs')]
  const texte = new Map(pfade.map((p) => [p, readFileSync(join(wurzel, p), 'utf8')]))
  const leser = leserNamen(new Map([...texte].filter(([p]) => !istTest(p))))
  const tests = pfade.filter(istTest)
  const funde = []
  let mitLeser = 0
  for (const p of tests) {
    const t = texte.get(p)
    if (!nenntLeser(t, leser) && !t.includes('ladeBekannte')) continue
    mitLeser++
    for (const f of zeitbombenFunde(t, leser)) funde.push({ datei: p, ...f })
  }
  return { leser, tests: tests.length, mitLeser, funde }
}

/** Start `s` liest einen Leser ohne Schalter und ohne feste Uhr? */
function pruefeStart(m, liste, s, leser) {
  const text = erweitere(m, liste, s.von, s.bis)
  return nenntLeser(text, leser) && !geschuetzt(text)
}
