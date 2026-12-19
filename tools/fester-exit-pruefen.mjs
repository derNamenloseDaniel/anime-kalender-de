/**
 * Ratsche „fester Exit-Zeitgeber in Tests“ (N-631, 19.12.2026). Anlass N-627 (PR 7356): extension/amazon-uebersicht.test.cjs endete mit `setTimeout(…, 2600)` und `process.exit`.
 * Stand die Ereignisschleife länger als 2,6 s still, fielen die inneren Wartestufen hinter die 2600 ms, `process.exit(0)` kam vor ihnen, sieben Zusicherungen liefen nie, der Exit blieb 0.
 * Gesucht wird (Syntaxbaum, kein Regex; typescript) in `extension/**` (`*.test.*`), `tools/*.test.*` und `pipeline/check-*.ts` jeder `setTimeout`/`setInterval`-Aufruf, dessen Rückruf das Ende des Prozesses auslöst:
 *   direkt      – der Rückruf (Pfeil, `function`) enthält `process.exit(…)`, `exit(…)` oder `process.kill(process.pid, …)`;
 *   Hilfsfunktion – der Rückruf nennt eine Funktion derselben Datei (`setTimeout(ende, 2600)`, `() => ende()`), die (auch weiter verschachtelt) so endet;
 *   Hülle       – eine Funktion mit Parameter als Wartezeit, deren Zeitgeber so endet (`beendeNach(ms)`): gezählt wird dann der Aufruf mit der Wartezeit, die er übergibt.
 * Die Wartezeit ist ein Zahlwert, eine Konstante derselben Datei oder eine einfache Rechnung daraus (`2 * 1000`); sonst bleibt sie „?“.
 * Drei Arten: „stumm“ (feste lesbare Wartezeit, Ende mit Exit 0, ohne Zahl oder mit nicht lesbarem Wert; der Fall von PR 7356, Lauf bleibt grün, Zusicherungen fehlen), „Wachhund“ (nur Exit mit
 * fester Zahl ≥ 1: ein Hänger macht den Lauf laut rot, nichts geht still verloren) und „dynamisch“ (Wartezeit aus Argument oder Umgebung, kein fester Zeitgeber, z. B. Kindmodus eines Tests).
 * Gezählt und von der Ratsche gehalten wird nur „stumm“; die beiden anderen nennt `--liste` zur Information.
 * Vierte Art „Prüfgegenstand“ (N-716): ein stummer Fund, der selbst der Prüfgegenstand eines Tests ist (z. B. ein Kindmodus-Wrapper, der absichtlich endet), zählt nicht, wenn in derselben Zeile oder
 * in der Kommentarzeile direkt davor `// fester-exit: Prüfgegenstand – <Grund>` steht (Grund mindestens 9 Zeichen). Ohne Grund oder an anderer Zeile bleibt er „stumm“.
 * Grenze: Zahl je Datei in tools/fester-exit-grenze.json (nur Dateien mit Funden), Grundstand 19.12.2026. Neue Funde oder mehr je Datei sind rot, weniger sind grün mit Hinweis zum Nachziehen
 * (`--festschreiben`; senkt, erhöht nie; nur der Bestandsbau, nie ein PR). Basis wie tools/mutantenname-zeile.mjs (erster Elternteil des Merge-Commits, sonst origin/zug bei aktivem Sammelzug).
 * Beheben: die Zusicherungen mitzählen (je Wartestufe `gelaufen++`) und am Ende gegen ein Literal prüfen, statt das Ende an eine Uhrzeit zu hängen (Muster aus PR 7356).
 * Nicht erkannt: Ende über `await warte(ms)` und danach `process.exit` (die Zusicherungen stehen dann vor dem Ende), Zeitgeber aus `node:timers/promises`, Ende über ein Ereignis.
 * Aufruf: node tools/fester-exit-pruefen.mjs [--liste] [--festschreiben] [<basis-ref>]. Test: tools/fester-exit-pruefen.test.mjs.
 */
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import ts from 'typescript'
import { angehobeneListen, basisImOrdner, basisRefImOrdner } from './ratsche-basis.mjs'

export const GRENZE_PFAD = 'tools/fester-exit-grenze.json'
const ZEITGEBER = new Set(['setTimeout', 'setInterval'])
const SORTIERT = (a, b) => (a < b ? -1 : a > b ? 1 : 0)

const scriptArt = (datei) => (/\.[cm]?ts$/.test(datei) ? ts.ScriptKind.TS : ts.ScriptKind.JS)
const nameDesAufrufs = (aufruf) => (ts.isIdentifier(aufruf.expression) ? aufruf.expression.text : ts.isPropertyAccessExpression(aufruf.expression) ? aufruf.expression.name.text : null)
const istProcess = (knoten) => ts.isIdentifier(knoten) && knoten.text === 'process'

/** Zahl hinter einem Ausdruck: Zahl, Konstante derselben Datei, Klammer, `+ - * /` daraus; sonst `null`. */
function zahlWert(knoten, konstanten, tiefe = 0) {
  if (!knoten || tiefe > 8) return null
  if (ts.isNumericLiteral(knoten)) return Number(knoten.text.replace(/_/g, ''))
  if (ts.isParenthesizedExpression(knoten)) return zahlWert(knoten.expression, konstanten, tiefe + 1)
  if (ts.isIdentifier(knoten)) return konstanten.has(knoten.text) ? zahlWert(konstanten.get(knoten.text), konstanten, tiefe + 1) : null
  if (!ts.isBinaryExpression(knoten)) return null
  const a = zahlWert(knoten.left, konstanten, tiefe + 1)
  const b = zahlWert(knoten.right, konstanten, tiefe + 1)
  if (a === null || b === null) return null
  const rechne = { [ts.SyntaxKind.PlusToken]: a + b, [ts.SyntaxKind.MinusToken]: a - b, [ts.SyntaxKind.AsteriskToken]: a * b, [ts.SyntaxKind.SlashToken]: a / b }
  return rechne[knoten.operatorToken.kind] ?? null
}

/** Art eines Aufrufs als Prozessende: `'stumm'` (Exit 0, ohne Zahl, unlesbar), `'wachhund'` (feste Zahl ≥ 1) oder `null` (kein Prozessende). */
function exitArt(aufruf) {
  const f = aufruf.expression
  const exit = (ts.isPropertyAccessExpression(f) && istProcess(f.expression) && f.name.text === 'exit') || (ts.isIdentifier(f) && f.text === 'exit')
  if (exit) {
    const arg = aufruf.arguments[0]
    if (arg === undefined) return 'stumm'
    return ts.isNumericLiteral(arg) && Number(arg.text) >= 1 ? 'wachhund' : 'stumm'
  }
  const kill = ts.isPropertyAccessExpression(f) && istProcess(f.expression) && f.name.text === 'kill'
  return kill && aufruf.arguments[0]?.getText().replace(/\s/g, '') === 'process.pid' ? 'stumm' : null
}

const staerker = (a, b) => (a === 'stumm' || b === 'stumm' ? 'stumm' : a ?? b)

/** Namen → Rumpf aller benannten Funktionen und Namen → Ausdruck aller Konstanten (`const X = …`) der Datei; Parameternamen der Funktionen kommen mit. */
function sammle(sf) {
  const funktionen = new Map()
  const konstanten = new Map()
  const besuche = (k) => {
    if (ts.isFunctionDeclaration(k) && k.name && k.body) funktionen.set(k.name.text, { rumpf: k.body, parameter: k.parameters.map((p) => p.name.getText()) })
    if (ts.isVariableDeclaration(k) && ts.isIdentifier(k.name) && k.initializer) {
      const i = k.initializer
      if (ts.isArrowFunction(i) || ts.isFunctionExpression(i)) funktionen.set(k.name.text, { rumpf: i.body, parameter: i.parameters.map((p) => p.name.getText()) })
      else if ((k.parent.flags & ts.NodeFlags.Const) !== 0) konstanten.set(k.name.text, i)
    }
    ts.forEachChild(k, besuche)
  }
  besuche(sf)
  return { funktionen, konstanten }
}

/** Stärkste Endeart in `knoten` samt dem Weg (`direkt` oder `hilfe`, wenn über eine benannte Funktion der Datei); `besucht` verhindert Kreise. */
function endeIn(knoten, funktionen, besucht = new Set(), ueberHilfe = false) {
  let art = null
  let weg = 'direkt'
  const besuche = (k) => {
    if (ts.isCallExpression(k)) {
      const a = exitArt(k)
      if (a) {
        if (staerker(art, a) !== art) weg = ueberHilfe ? 'hilfe' : 'direkt'
        art = staerker(art, a)
      }
      const name = ts.isIdentifier(k.expression) ? k.expression.text : null
      if (name && funktionen.has(name) && !besucht.has(name)) {
        besucht.add(name)
        const innen = endeIn(funktionen.get(name).rumpf, funktionen, besucht, true)
        if (staerker(art, innen.art) !== art) weg = 'hilfe'
        art = staerker(art, innen.art)
      }
    }
    ts.forEachChild(k, besuche)
  }
  besuche(knoten)
  return { art, weg }
}

/** Rückruf eines Zeitgebers als Knoten, den `endeIn` durchsucht; ein Name steht für den Aufruf der benannten Funktion. */
function rueckrufEnde(arg, funktionen) {
  if (!arg) return { art: null, weg: 'direkt' }
  if (ts.isArrowFunction(arg) || ts.isFunctionExpression(arg)) return endeIn(arg.body, funktionen)
  if (ts.isIdentifier(arg) && funktionen.has(arg.text)) return { ...endeIn(funktionen.get(arg.text).rumpf, funktionen, new Set([arg.text]), true), weg: 'hilfe' }
  return { art: null, weg: 'direkt' }
}

const zeileVon = (sf, knoten) => sf.getLineAndCharacterOfPosition(knoten.getStart(sf)).line + 1

/** Hüllen: Funktionen, deren Zeitgeber mit einem Parameter als Wartezeit das Prozessende auslöst → `{ name → { index, art } }`. */
function huellen(sf, funktionen, konstanten) {
  const ergebnis = new Map()
  for (const [name, f] of funktionen) {
    const besuche = (k) => {
      if (ts.isCallExpression(k) && ZEITGEBER.has(nameDesAufrufs(k) ?? '')) {
        const wartezeit = k.arguments[1]
        const index = wartezeit && ts.isIdentifier(wartezeit) ? f.parameter.indexOf(wartezeit.text) : -1
        const { art } = rueckrufEnde(k.arguments[0], funktionen)
        if (index >= 0 && art && !konstanten.has(wartezeit.text)) ergebnis.set(name, { index, art })
      }
      ts.forEachChild(k, besuche)
    }
    besuche(f.rumpf)
  }
  return ergebnis
}

/** Marke „Prüfgegenstand“: `// fester-exit: Prüfgegenstand – <Grund>` mit mindestens 9 Zeichen Grund, in derselben Zeile oder als reine Kommentarzeile direkt davor. Ohne Grund oder woanders: keine Marke. */
const MARKE_PRUEFGEGENSTAND = /\/\/\s*fester-exit:\s*Prüfgegenstand\s*[–-]\s*\S.{8,}/
function hatPruefgegenstandMarke(sf, zeile) {
  const zeilen = sf.text.split('\n')
  const vorher = zeilen[zeile - 2]?.trim() ?? ''
  return MARKE_PRUEFGEGENSTAND.test(zeilen[zeile - 1] ?? '') || (vorher.startsWith('//') && MARKE_PRUEFGEGENSTAND.test(vorher))
}

/** Art nach Wartezeit und Marke: „dynamisch“ ohne lesbare feste Wartezeit (kein fester Zeitgeber, nur Information); „pruefgegenstand“ für einen stummen Fund mit Marke (Wrapper, der absichtlich endet, nur Information). */
const artMitMarke = (sf, zeile, warte, art) => (art !== 'stumm' ? art : warte === null ? 'dynamisch' : hatPruefgegenstandMarke(sf, zeile) ? 'pruefgegenstand' : 'stumm')

/** Ein Fund; „stumm“ nur mit lesbarer fester Wartezeit und ohne Prüfgegenstand-Marke mit Grund, sonst „dynamisch“ oder „pruefgegenstand“. */
const fund = (sf, knoten, warte, art, weg) => {
  const zeile = zeileVon(sf, knoten)
  return { zeile, warte, art: artMitMarke(sf, zeile, warte, art), weg }
}

/** Alle Funde einer Datei: `{ zeile, warte (Zahl oder null), art, weg }`; `weg` ist `direkt`, `hilfe` oder `huelle`. */
export function findeFesteExits(text, datei = 'x.js') {
  const sf = ts.createSourceFile(datei, text, ts.ScriptTarget.Latest, true, scriptArt(datei))
  const { funktionen, konstanten } = sammle(sf)
  const huelle = huellen(sf, funktionen, konstanten)
  const funde = []
  const besuche = (k) => {
    if (ts.isCallExpression(k)) {
      const name = nameDesAufrufs(k)
      if (ZEITGEBER.has(name ?? '')) {
        const { art, weg } = rueckrufEnde(k.arguments[0], funktionen)
        const wartezeit = k.arguments[1]
        const innenHuelle = wartezeit && ts.isIdentifier(wartezeit) && !konstanten.has(wartezeit.text) && imRumpfEinerHuelle(k, huelle)
        if (art && !innenHuelle) funde.push(fund(sf, k, zahlWert(wartezeit, konstanten), art, weg))
      } else if (ts.isIdentifier(k.expression) && huelle.has(name) && !imRumpfEinerHuelle(k, huelle)) {
        const h = huelle.get(name)
        funde.push(fund(sf, k, zahlWert(k.arguments[h.index], konstanten), h.art, 'huelle'))
      }
    }
    ts.forEachChild(k, besuche)
  }
  besuche(sf)
  return funde
}

/** Liegt `knoten` im Rumpf einer Hülle (dort zählt der Aufruf der Hülle, nicht ihr innerer Zeitgeber)? Aufrufe der Hülle im Rumpf einer Hülle zählen nie (sonst doppelt). */
function imRumpfEinerHuelle(knoten, huelle) {
  for (let e = knoten.parent; e; e = e.parent) {
    const name = ts.isFunctionDeclaration(e) ? e.name?.text : ts.isVariableDeclaration(e) && ts.isIdentifier(e.name) ? e.name.text : null
    if (name && huelle.has(name)) return true
  }
  return false
}

/** Dateien, die die Ratsche liest (Pfade mit `/`, sortiert): `extension/**` mit `.test.`, `tools/*.test.*`, `pipeline/check-*.ts`. */
export function pruefDateien(wurzel) {
  const gehe = (ordner, rekursiv) => {
    const voll = join(wurzel, ordner)
    if (!existsSync(voll)) return []
    return readdirSync(voll, { withFileTypes: true }).flatMap((e) => {
      if (e.isDirectory()) return rekursiv && e.name !== 'node_modules' ? gehe(`${ordner}/${e.name}`, true) : []
      return [`${ordner}/${e.name}`]
    })
  }
  const ext = gehe('extension', true).filter((p) => /\.test\.[cm]?[jt]s$/.test(p))
  const tools = gehe('tools', false).filter((p) => /\.test\.[cm]?[jt]s$/.test(p))
  const pipeline = gehe('pipeline', false).filter((p) => /\/check-[^/]*\.ts$/.test(p))
  return [...ext, ...tools, ...pipeline].sort(SORTIERT)
}

/** Funde je Datei (nur Dateien mit Funden): `{ datei → [Fund] }`. */
export function fundeJeDatei(wurzel) {
  const aus = {}
  for (const d of pruefDateien(wurzel)) {
    const text = readFileSync(join(wurzel, d), 'utf8')
    if (!/setTimeout|setInterval/.test(text)) continue // ohne Zeitgeber kein Fund: den Syntaxbaum sparen (Vorfilter, rund 2000 Dateien)
    const f = findeFesteExits(text, d)
    if (f.length > 0) aus[d] = f
  }
  return aus
}

/** Zahl „stumm“ je Datei (nur Dateien mit mindestens einem). */
export function stummJeDatei(funde) {
  const aus = {}
  for (const [d, f] of Object.entries(funde)) {
    const n = f.filter((x) => x.art === 'stumm').length
    if (n > 0) aus[d] = n
  }
  return aus
}

/** Rote Zeilen: mit Basis darf weder das Ist noch die Datei über der Basis liegen, ohne Basis zählt die eigene Datei; neue Dateien starten bei 0. */
export function ratscheRot(ist, eigen, basis) {
  const grenze = basis ?? eigen
  const ueber = Object.entries(ist).filter(([d, n]) => n > (grenze[d] ?? 0)).map(([d, n]) => `${d}: ${n} feste Exit-Zeitgeber (setTimeout/setInterval mit process.exit), erlaubt ${grenze[d] ?? 0} – Zusicherungen mitzählen und am Ende gegen ein Literal prüfen (Muster PR 7356), kein Ende per Uhrzeit`)
  return basis ? [...ueber, ...angehobeneListen(eigen, basis)] : ueber
}

/** Hinweise zum Nachziehen: Dateien, deren Ist unter der Grenze liegt (auch 0), mit der Zahl; sortiert. */
export const nachziehHinweise = (ist, eigen) => Object.entries(eigen).filter(([d, n]) => (ist[d] ?? 0) < n).map(([d, n]) => `${d}: nur noch ${ist[d] ?? 0} statt ${n}`).sort()

/** Grenze nach --festschreiben: nur Dateien mit Funden, nie höher als bisher. */
export const gesenkteGrenze = (ist, eigen) => Object.fromEntries(Object.entries(ist).filter(([d, n]) => n > 0 && n <= (eigen[d] ?? n)).sort(([a], [b]) => SORTIERT(a, b)))

/** Bestand eines Repo-Ordners: Funde, Ist, eigene Grenze, Basis (samt Ref und Grund), rote Zeilen und Nachzieh-Hinweise. */
export function bestand(wurzel, env = process.env, optionen = {}) {
  const eigen = JSON.parse(readFileSync(join(wurzel, GRENZE_PFAD), 'utf8'))
  const funde = fundeJeDatei(wurzel)
  const ist = stummJeDatei(funde)
  const gewaehlt = basisRefImOrdner(wurzel, optionen)
  const basis = basisImOrdner(wurzel, env, GRENZE_PFAD, gewaehlt.ref)
  return { funde, ist, eigen, basis, ref: gewaehlt.ref, grund: gewaehlt.grund, rot: ratscheRot(ist, eigen, basis), hinweise: nachziehHinweise(ist, eigen) }
}

const warteText = (f) => (f.warte === null ? '?' : `${f.warte} ms`)

/** Werkzeug-Lauf gegen eine Wurzel (Standard: dieses Repo); liefert den Exit-Code. */
export function main(argv, wurzel = fileURLToPath(new URL('../', import.meta.url))) {
  const b = bestand(wurzel, process.env, { argument: argv.find((a) => !a.startsWith('--')) })
  const summe = Object.values(b.ist).reduce((x, y) => x + y, 0)
  if (argv.includes('--liste')) {
    for (const [d, fs] of Object.entries(b.funde)) for (const f of fs) console.log(`${d}:${f.zeile} ${f.art} ${warteText(f)} (${f.weg})`)
  }
  if (argv.includes('--festschreiben')) {
    writeFileSync(join(wurzel, GRENZE_PFAD), JSON.stringify(gesenkteGrenze(b.ist, b.eigen), null, 2) + '\n')
    console.log(`Grenze gesetzt: ${summe} feste Exit-Zeitgeber in ${Object.keys(b.ist).length} Dateien.`)
    return 0
  }
  console.log(`Bestand (nur Info): feste Exit-Zeitgeber ohne Fehlerzahl: ${summe} in ${Object.keys(b.ist).length} Dateien (Basis ${b.ref}, ${b.grund}).`)
  for (const h of b.hinweise) console.log(`Nachziehen: ${h} – \`node tools/fester-exit-pruefen.mjs --festschreiben\` senkt die Grenze (nur im Bestandsbau).`)
  for (const z of b.rot) console.error(`✗ ${z}`)
  return b.rot.length === 0 ? 0 : 1
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exit(main(process.argv.slice(2)))
