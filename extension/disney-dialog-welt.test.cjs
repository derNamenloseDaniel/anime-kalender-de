/**
 * Die Welt von `disney-dialog.js` ist vollständig — und enthält nichts Überflüssiges (Nahtstelle des Umbaus aus `disney.js`).
 *
 * Die Prüfliste läuft in `with (AK_DISNEY_DIALOG_WELT)`. Ein Name, der in der Welt fehlt, löst sich dort still gegen
 * `globalThis` auf (und liefert `undefined` statt eines Fehlers); eine Zuweisung an einen Namen ohne Setter geht im
 * Sloppy-Modus ohne Meldung verloren. Diese Prüfung vergleicht deshalb über den Syntaxbaum (ESLint `no-undef` ohne eigene
 * Globals plus zwei kleine Regeln) die freien und die zugewiesenen Namen der ausgelagerten Datei mit den Einträgen, die
 * `disney.js` in `Object.defineProperties(AK_DISNEY_DIALOG_WELT, …)` setzt. Danach läuft die Funktion selbst über die Welt
 * (Setter, Getter, Aufrufe), zuletzt die Ladereihenfolge im Manifest.
 *
 * Erlaubt ohne Welt sind nur echte Browser-Namen und `globalThis` — die Liste steht hier fest, nicht aus dem Prüfling.
 */
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { Linter } = require('eslint')

const BROWSER = ['document', 'window', 'globalThis']
const EIGENE = ['AK_DISNEY_DIALOG_WELT', 'AK_DISNEY_DIALOG']

/** Meldet jeden Eintrag des Objektliterals, das in die Welt geschrieben wird, als `welt:<art>:<name>`. */
const weltEintraege = {
  meta: { type: 'problem', schema: [] },
  create(kontext) {
    return {
      CallExpression(knoten) {
        const f = knoten.callee
        if (f.type !== 'MemberExpression' || f.property.name !== 'defineProperties') return
        if (!kontext.sourceCode.getText(knoten.arguments[0]).endsWith('AK_DISNEY_DIALOG_WELT')) return
        for (const p of knoten.arguments[1].arguments[0].properties.filter((e) => e.key.name !== '__proto__')) {
          kontext.report({ node: p, message: `welt:${p.kind}:${p.key.name}` })
        }
      },
    }
  },
}

/** Meldet jeden Namen, dem zugewiesen wird (`=`, `+=`, `++`), als `zu:<name>`. */
const zuweisungen = {
  meta: { type: 'problem', schema: [] },
  create(kontext) {
    const melde = (knoten, ziel) => {
      if (ziel.type === 'Identifier') kontext.report({ node: knoten, message: 'zu:' + ziel.name })
    }
    return {
      AssignmentExpression: (k) => melde(k, k.left),
      UpdateExpression: (k) => melde(k, k.argument),
    }
  },
}

function lint(text, regeln) {
  return new Linter().verify(text, [
    {
      files: ['**/*.js'],
      plugins: { lokal: { rules: { welt: weltEintraege, zu: zuweisungen } } },
      languageOptions: { ecmaVersion: 2023, sourceType: 'script', globals: {} },
      rules: regeln,
    },
  ], 'datei.js')
}

/** Liefert die Probleme zwischen den Namen von `disney-dialog.js` und der Welt aus `disney.js`. */
function weltProbleme(dialogText, disneyText) {
  const welt = lint(disneyText, { 'lokal/welt': 'error' }).map((m) => m.message.split(':')).filter((t) => t[0] === 'welt')
  const hat = new Set(welt.map((t) => t[2]))
  const setter = new Set(welt.filter((t) => t[1] === 'set').map((t) => t[2]))
  const meldungen = lint(dialogText, { 'no-undef': 'error', 'lokal/zu': 'error' })
  const frei = new Set(meldungen.filter((m) => m.ruleId === 'no-undef').map((m) => /^'(.+)' is not defined/.exec(m.message)[1]))
  const zugewiesen = new Set(meldungen.filter((m) => m.ruleId === 'lokal/zu').map((m) => m.message.slice(3)))
  for (const n of [...EIGENE, ...BROWSER]) frei.delete(n)
  const probleme = []
  if (!hat.size) probleme.push('keine Dialog-Welt in disney.js gefunden')
  for (const n of frei) if (!hat.has(n)) probleme.push(`fehlt in der Welt: ${n}`)
  for (const n of hat) if (!frei.has(n)) probleme.push(`Welt-Eintrag ohne Nutzer: ${n}`)
  for (const n of zugewiesen) if (hat.has(n) && !setter.has(n)) probleme.push(`Zuweisung ohne Setter: ${n}`)
  return probleme
}

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const lies = (n) => fs.readFileSync(path.resolve(__dirname, n), 'utf8')
const dialogText = lies('disney-dialog.js')
const disney = lies('disney.js')

const echt = weltProbleme(dialogText, disney)
pruefe('freie und zugewiesene Namen von disney-dialog.js passen zur Welt, kein Überschuss, Zuweisung mit Setter', echt.length === 0, echt)

const ohneNamen = disney.replace('    get uhrzeit() { return uhrzeit },\n', '')
pruefe('Fall: Name aus der Welt entfernt -> rot', ohneNamen !== disney && weltProbleme(dialogText, ohneNamen).includes('fehlt in der Welt: uhrzeit'))
const ueber = disney.replace('    get uhrzeit() { return uhrzeit },\n', '    get uhrzeit() { return uhrzeit },\n    get ueberfluessig() { return 1 },\n')
pruefe('Fall: Welt-Eintrag ohne Nutzer -> rot', ueber !== disney && weltProbleme(dialogText, ueber).includes('Welt-Eintrag ohne Nutzer: ueberfluessig'))
for (const n of ['dialog', 'zeigeErledigte', 'zeigeZurueck']) {
  const ohneSetter = disney.replace(`    set ${n}(wert) { ${n} = wert },\n`, '')
  pruefe(`Fall: Setter von ${n} fehlt (Zuweisung ginge still verloren) -> rot`, ohneSetter !== disney && weltProbleme(dialogText, ohneSetter).includes(`Zuweisung ohne Setter: ${n}`))
}
const neuerName = dialogText.replace('    dialog?.remove()', '    dialog?.remove(nirgendwoDefiniert)')
pruefe('Fall: neuer freier Name in der Dialog-Datei -> rot', neuerName !== dialogText && weltProbleme(neuerName, disney).includes('fehlt in der Welt: nirgendwoDefiniert'))

/** Lädt `disney-dialog.js` mit einer Welt aus `zustand` und liefert `AK_DISNEY_DIALOG`. */
function laden(zustand, document) {
  const kontext = vm.createContext({ document, window: { innerHeight: 800 } })
  kontext.globalThis = kontext
  vm.runInContext(dialogText, kontext, { filename: 'disney-dialog.js' })
  Object.defineProperties(kontext.AK_DISNEY_DIALOG_WELT, Object.getOwnPropertyDescriptors(zustand))
  return kontext.AK_DISNEY_DIALOG
}
{
  const ruf = []
  const zustand = { dialog: null, zeigeErledigte: false, zeigeZurueck: false }
  const knoten = () => ({ style: {}, remove: () => ruf.push('weg'), appendChild() {}, getBoundingClientRect: () => ({ top: 500 }) })
  const beschreibung = {}
  for (const n of Object.keys(zustand)) beschreibung[n] = { get: () => zustand[n], set: (w) => { zustand[n] = w } }
  Object.assign(beschreibung, {
    offeneEintraege: { get: () => () => [] },
    istErledigt: { get: () => () => false },
    zurueckBis: { get: () => () => null },
    disneyKasten: { get: () => knoten },
    briefkasten: { get: () => new Map() },
  })
  const modul = laden(Object.defineProperties({}, beschreibung), { createElement: knoten, body: knoten() })
  zustand.dialog = knoten()
  modul.schliessen()
  pruefe('Funktion: schliessen entfernt den Dialog und setzt ihn über den Setter der Welt zurück', zustand.dialog === null && ruf.join() === 'weg')
  modul.schliessen()
  pruefe('Funktion: zweites schliessen ohne Dialog tut nichts', ruf.join() === 'weg')
  pruefe('Funktion: oeffnen ist vorhanden', typeof modul.oeffnen === 'function')
}

const manifest = JSON.parse(lies('manifest.json'))
const gruppe = manifest.content_scripts.find((g) => g.js.includes('disney.js'))
const vorDisney = (liste) => liste.indexOf('disney-dialog.js') !== -1 && liste.indexOf('disney-dialog.js') < liste.indexOf('disney.js')
pruefe('im Manifest vor disney.js', vorDisney(gruppe.js))
const vertauscht = [...gruppe.js]
vertauscht.splice(vertauscht.indexOf('disney-dialog.js'), 1)
vertauscht.splice(vertauscht.indexOf('disney.js') + 1, 0, 'disney-dialog.js')
pruefe('Fall: nach disney.js geladen -> rot', !vorDisney(vertauscht))
{
  const zeile = /^ *const \{ schliessen: dialogSchliessen, oeffnen: dialogOeffnen \} = globalThis\.AK_DISNEY_DIALOG$/m.exec(disney)
  let wirft = false
  try { vm.runInNewContext(zeile?.[0] ?? 'throw 1', { globalThis: {} }) } catch { wirft = true }
  pruefe('Fall: Aufnahme in disney.js ohne vorher geladenen Dialog wirft', Boolean(zeile) && wirft)
}

console.log(`\nDisney-Dialog-Welt: ${fehler.length ? fehler.length + ' Fehler' : 'ok'} (${echt.length} Probleme am echten Stand)`)
if (fehler.length) process.exit(1)
