/**
 * Die Welt von `amazon-knopf-zeichnen.js` ist vollständig — und enthält nichts Überflüssiges.
 *
 * `zeichnenRoh` läuft in `with (AK_ZEICHNEN_WELT)`. Ein Name, der in der Welt fehlt, löst sich dort still
 * gegen `globalThis` auf (und liefert `undefined` statt eines Fehlers); eine Zuweisung an einen Namen ohne
 * Setter geht im Sloppy-Modus ohne Meldung verloren. Diese Prüfung vergleicht deshalb über den Syntaxbaum
 * (ESLint `no-undef` ohne eigene Globals plus zwei kleine Regeln) die freien und die zugewiesenen Namen der
 * ausgelagerten Datei mit den Einträgen, die `amazon.js` in `Object.defineProperties(AK_ZEICHNEN_WELT, …)` setzt.
 *
 * Erlaubt ohne Welt sind nur echte Browser-Namen — die Liste steht hier fest, nicht aus dem Prüfling.
 */
const fs = require('node:fs')
const path = require('node:path')
const { Linter } = require('eslint')

const BROWSER = ['document', 'location']
/* Welche Welt `weltEintraege` gerade liest: die des Zeichnens oder die des Diagnoseberichts (`amazon-bericht.js`). */
let weltName = 'AK_ZEICHNEN_WELT'
/* Namen, die `amazon-knopf-ungeladen.js` selbst in die Welt legt (nicht `amazon.js`); der Eintrag wird unten fest geprüft. */
const AUS_TEILDATEI = ['zeichnenUngeladen']

/** Meldet jeden Eintrag des Objektliterals, das in die Welt geschrieben wird, als `welt:<art>:<name>`. */
const weltEintraege = {
  meta: { type: 'problem', schema: [] },
  create(kontext) {
    return {
      CallExpression(knoten) {
        const f = knoten.callee
        if (f.type !== 'MemberExpression' || f.property.name !== 'defineProperties') return
        if (!kontext.sourceCode.getText(knoten.arguments[0]).endsWith(weltName)) return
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
  const linter = new Linter()
  return linter.verify(text, [
    {
      files: ['**/*.js'],
      plugins: { lokal: { rules: { welt: weltEintraege, zu: zuweisungen } } },
      languageOptions: { ecmaVersion: 2023, sourceType: 'script', globals: {} },
      rules: regeln,
    },
  ], 'datei.js')
}

/** Liefert die Probleme zwischen den Namen der Zeichnen-Datei und der Welt aus amazon.js. */
function weltProbleme(zeichnenText, amazonText) {
  const welt = lint(amazonText, { 'lokal/welt': 'error' }).map((m) => m.message.split(':')).filter((t) => t[0] === 'welt')
  const hat = new Set(welt.map((t) => t[2]))
  const setter = new Set(welt.filter((t) => t[1] === 'set').map((t) => t[2]))
  const meldungen = lint(zeichnenText, { 'no-undef': 'error', 'lokal/zu': 'error' })
  const frei = new Set(meldungen.filter((m) => m.ruleId === 'no-undef').map((m) => /^'(.+)' is not defined/.exec(m.message)[1]))
  const zugewiesen = new Set(meldungen.filter((m) => m.ruleId === 'lokal/zu').map((m) => m.message.slice(3)))
  frei.delete('AK_ZEICHNEN_WELT')
  frei.delete('AK_KNOPF_ZEICHNEN')
  for (const n of AUS_TEILDATEI) frei.delete(n)
  const probleme = []
  if (!hat.size) probleme.push('keine Welt in amazon.js gefunden')
  for (const n of frei) if (!hat.has(n) && !BROWSER.includes(n)) probleme.push(`fehlt in der Welt: ${n}`)
  for (const n of hat) if (!frei.has(n)) probleme.push(`Welt-Eintrag ohne Nutzer: ${n}`)
  for (const n of BROWSER) if (!frei.has(n)) probleme.push(`Browser-Name ohne Nutzer: ${n}`)
  for (const n of zugewiesen) if (hat.has(n) && !setter.has(n)) probleme.push(`Zuweisung ohne Setter: ${n}`)
  return probleme
}

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const zeichnen = fs.readFileSync(path.resolve(__dirname, 'amazon-knopf-zeichnen.js'), 'utf8') + fs.readFileSync(path.resolve(__dirname, 'amazon-knopf-ungeladen.js'), 'utf8')
const amazon = fs.readFileSync(path.resolve(__dirname, 'amazon.js'), 'utf8')

const ungeladenText = fs.readFileSync(path.resolve(__dirname, 'amazon-knopf-ungeladen.js'), 'utf8')
for (const n of AUS_TEILDATEI) {
  pruefe(`die Teildatei legt ${n} in die Welt`, ungeladenText.includes(`globalThis.AK_ZEICHNEN_WELT.${n} = ${n}\n`))
}

const echt = weltProbleme(zeichnen, amazon)
pruefe('freie und zugewiesene Namen von zeichnenRoh passen zur Welt, kein Überschuss', echt.length === 0, echt)

const GET_KNOPF = '    get knopf() { return knopf },\n'
const SET_WEITER = '    set weiterText(wert) { weiterText = wert },\n'
/* Die Welt des Diagnoseberichts (`AK_BERICHT_WELT`) steht davor und trägt dieselben Zeilen; geändert wird nur der Block der Zeichnen-Welt. */
const WELT_AB = amazon.indexOf('Object.defineProperties(globalThis.AK_ZEICHNEN_WELT')
const imBlock = (text, von, nach) => text.slice(0, WELT_AB) + text.slice(WELT_AB).replace(von, nach)
const ohneKnopf = imBlock(amazon, GET_KNOPF, '')
pruefe('Fall: Name aus der Welt entfernt -> rot', ohneKnopf !== amazon && weltProbleme(zeichnen, ohneKnopf).includes('fehlt in der Welt: knopf'))

const mitNeuem = zeichnen.replace('if (sendetGerade) return', 'if (sendetGerade || nirgendwoDefiniert) return')
pruefe('Fall: neuer freier Name in der Zeichnen-Datei -> rot', mitNeuem !== zeichnen && weltProbleme(mitNeuem, amazon).includes('fehlt in der Welt: nirgendwoDefiniert'))

const mitUeberschuss = imBlock(amazon, GET_KNOPF, GET_KNOPF + '    get ueberfluessig() { return 1 },\n')
pruefe('Fall: Welt-Eintrag ohne Nutzer -> rot', mitUeberschuss !== amazon && weltProbleme(zeichnen, mitUeberschuss).includes('Welt-Eintrag ohne Nutzer: ueberfluessig'))

const ohneSetter = amazon.replace(SET_WEITER, '')
pruefe('Fall: Setter fehlt (Zuweisung ginge still verloren) -> rot', ohneSetter !== amazon && weltProbleme(zeichnen, ohneSetter).includes('Zuweisung ohne Setter: weiterText'))

/*
  Die Welt des Diagnoseberichts: dieselbe Prüfung für `amazon-bericht.js` (`AK_BERICHT_WELT`). Die Welt muss die freien Namen
  vollständig und ohne Überschuss tragen; eine Zuweisung gibt es dort nicht (der Bericht liest nur).
*/
const BERICHT_BROWSER = ['document', 'location', 'window', 'console', 'URL', 'Blob']
const berichtText = fs.readFileSync(path.resolve(__dirname, 'amazon-bericht.js'), 'utf8')
function berichtProbleme(text, amazonText) {
  weltName = 'AK_BERICHT_WELT'
  const welt = lint(amazonText, { 'lokal/welt': 'error' }).map((m) => m.message.split(':')).filter((t) => t[0] === 'welt')
  weltName = 'AK_ZEICHNEN_WELT'
  const hat = new Set(welt.map((t) => t[2]))
  const meldungen = lint(text, { 'no-undef': 'error', 'lokal/zu': 'error' })
  const frei = new Set(meldungen.filter((m) => m.ruleId === 'no-undef').map((m) => /^'(.+)' is not defined/.exec(m.message)[1]))
  frei.delete('AK_BERICHT_WELT')
  frei.delete('AK_BERICHT')
  const probleme = []
  if (!hat.size) probleme.push('keine Berichtswelt in amazon.js gefunden')
  for (const n of frei) if (!hat.has(n) && !BERICHT_BROWSER.includes(n)) probleme.push(`fehlt in der Welt: ${n}`)
  for (const n of hat) if (!frei.has(n)) probleme.push(`Welt-Eintrag ohne Nutzer: ${n}`)
  for (const m of meldungen.filter((k) => k.ruleId === 'lokal/zu')) probleme.push(`Zuweisung im Bericht: ${m.message.slice(3)}`)
  return probleme
}
const berichtEcht = berichtProbleme(berichtText, amazon)
pruefe('Bericht: freie Namen von amazon-bericht.js passen zur Welt, kein Überschuss', berichtEcht.length === 0, berichtEcht)
const berichtOhne = amazon.replace('    get erwartungsLage() { return erwartungsLage },\n', '')
pruefe('Bericht-Fall: Name aus der Welt entfernt -> rot', berichtOhne !== amazon && berichtProbleme(berichtText, berichtOhne).includes('fehlt in der Welt: erwartungsLage'))
const berichtUeber = amazon.replace('    get erwartungsLage() { return erwartungsLage },\n', '    get erwartungsLage() { return erwartungsLage },\n    get ueberfluessig() { return 1 },\n')
pruefe('Bericht-Fall: Welt-Eintrag ohne Nutzer -> rot', berichtUeber !== amazon && berichtProbleme(berichtText, berichtUeber).includes('Welt-Eintrag ohne Nutzer: ueberfluessig'))

console.log(`\nAmazon-Welt: ${fehler.length ? fehler.length + ' Fehler' : 'ok'} (${echt.length} Probleme am echten Stand)`)
if (fehler.length) process.exit(1)
