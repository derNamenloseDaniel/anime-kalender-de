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

/*
  Die Welt der Debug-Leiste (`AK_DEBUGLEISTE_WELT`, `amazon-debugleiste.js`): dieselbe Namensprüfung, dann die Funktion
  selbst über die Welt (der Knopf „Bericht laden“ ruft den Namen aus der Welt), dann die Ladereihenfolge aus dem Manifest.
*/
const vm = require('node:vm')
const { amazonQuellen } = require('./test-lader.cjs')
const leisteText = fs.readFileSync(path.resolve(__dirname, 'amazon-debugleiste.js'), 'utf8')
function leisteProbleme(text, amazonText) {
  weltName = 'AK_DEBUGLEISTE_WELT'
  const welt = lint(amazonText, { 'lokal/welt': 'error' }).map((m) => m.message.split(':')).filter((t) => t[0] === 'welt')
  weltName = 'AK_ZEICHNEN_WELT'
  const hat = new Set(welt.map((t) => t[2]))
  const meldungen = lint(text, { 'no-undef': 'error', 'lokal/zu': 'error' })
  const frei = new Set(meldungen.filter((m) => m.ruleId === 'no-undef').map((m) => /^'(.+)' is not defined/.exec(m.message)[1]))
  for (const n of ['AK_DEBUGLEISTE_WELT', 'AK_DEBUGLEISTE', 'document', 'CustomEvent']) frei.delete(n)
  const probleme = []
  if (!hat.size) probleme.push('keine Debug-Leisten-Welt in amazon.js gefunden')
  for (const n of frei) if (!hat.has(n)) probleme.push(`fehlt in der Welt: ${n}`)
  for (const n of hat) if (!frei.has(n)) probleme.push(`Welt-Eintrag ohne Nutzer: ${n}`)
  for (const m of meldungen.filter((k) => k.ruleId === 'lokal/zu')) probleme.push(`Zuweisung in der Leiste: ${m.message.slice(3)}`)
  return probleme
}
const leisteEcht = leisteProbleme(leisteText, amazon)
pruefe('Debug-Leiste: freie Namen von amazon-debugleiste.js passen zur Welt, kein Überschuss', leisteEcht.length === 0, leisteEcht)
const leisteOhne = amazon.replace('    get berichtHerunterladen() { return berichtHerunterladen },\n', '')
pruefe('Debug-Leiste-Fall: Name aus der Welt entfernt -> rot', leisteOhne !== amazon && leisteProbleme(leisteText, leisteOhne).includes('fehlt in der Welt: berichtHerunterladen'))

/** Eine Seite mit Kasten, in die die Debug-Leiste zeichnet; `herunterladen` ist das, was `amazon.js` in die Welt legt. */
function leisteLaufen(herunterladen) {
  const klick = []
  const knoten = (tag) => ({
    tag,
    className: '',
    title: '',
    textContent: '',
    kinder: [],
    hoerer: {},
    classList: { toggle() {}, contains: () => false },
    addEventListener(art, f) { this.hoerer[art] = f },
    append(...k) { this.kinder.push(...k) },
    appendChild(k) { this.kinder.push(k); return k },
    querySelector() { return null },
  })
  const platz = knoten('div')
  const document = {
    documentElement: { classList: { contains: () => false } },
    dispatchEvent: () => klick.push('ak-ruhig'),
    querySelector: (wahl) => (wahl === '.ak-amazon-suchhinweis .ak-z-debug' ? platz : null),
    createElement: knoten,
  }
  const kontext = vm.createContext({ document, CustomEvent: function CustomEvent() {} })
  kontext.globalThis = kontext
  vm.runInContext(leisteText, kontext, { filename: 'amazon-debugleiste.js' })
  Object.defineProperties(kontext.AK_DEBUGLEISTE_WELT, Object.getOwnPropertyDescriptors({ __proto__: null, get berichtHerunterladen() { return herunterladen } }))
  kontext.AK_DEBUGLEISTE.zeichnen()
  const leiste = platz.kinder[0]
  const knoepfe = leiste?.kinder.map((paar) => paar.kinder[0]) ?? []
  return { leiste, knoepfe, klick, platz }
}
let geladen = 0
const l = leisteLaufen(() => { geladen += 1 })
pruefe('Debug-Leiste: zeichnet zwei Schalter in den Kasten', l.leiste?.className === 'ak-debugleiste' && l.knoepfe.length === 2)
pruefe('Debug-Leiste: Beschriftungen und Titel stehen', l.leiste.kinder.map((p) => p.kinder[1].textContent).join('|') === 'Ruhemodus für Aufnahmen|Bericht laden')
l.knoepfe[1].hoerer.click()
pruefe('Debug-Leiste: „Bericht laden“ erreicht berichtHerunterladen über die Welt', geladen === 1)
l.knoepfe[0].hoerer.click()
pruefe('Debug-Leiste: der Ruhemodus-Schalter löst ak-ruhig aus', l.klick.join() === 'ak-ruhig' && geladen === 1)

const quellen = amazonQuellen()
const leisteVorAmazon = (liste) => liste.indexOf('amazon-debugleiste.js') !== -1 && liste.indexOf('amazon-debugleiste.js') < liste.indexOf('amazon.js')
pruefe('Debug-Leiste: im Manifest vor amazon.js', leisteVorAmazon(quellen))
const vertauscht = [...quellen]
vertauscht.splice(vertauscht.indexOf('amazon-debugleiste.js'), 1)
vertauscht.splice(vertauscht.indexOf('amazon.js') + 1, 0, 'amazon-debugleiste.js')
pruefe('Debug-Leiste-Fall: nach amazon.js geladen -> rot', !leisteVorAmazon(vertauscht))
{
  /* Gegenprobe an der echten Aufnahme: ohne die Leiste vorher wirft die Zeile in amazon.js. */
  const zeile = /^ *const \{ zeichnen: debugLeisteZeichnen \} = globalThis\.AK_DEBUGLEISTE$/m.exec(amazon)
  let wirft = false
  try { vm.runInNewContext(`const o = globalThis; ${zeile?.[0] ?? 'throw 1'}`, { globalThis: {} }) } catch { wirft = true }
  pruefe('Debug-Leiste-Fall: Aufnahme in amazon.js ohne vorher geladene Leiste wirft', Boolean(zeile) && wirft)
}

/*
  Die Welt des Listen-Dialogs (`AK_DIALOG_WELT`, `amazon-dialog.js`): dieselbe Namensprüfung (hier mit Zuweisung: `letzteSignatur`
  braucht einen Setter), dann die Funktion selbst über die Welt, dann die Ladereihenfolge aus dem Manifest.
*/
const dialogText = fs.readFileSync(path.resolve(__dirname, 'amazon-dialog.js'), 'utf8')
function dialogProbleme(text, amazonText) {
  weltName = 'AK_DIALOG_WELT'
  const welt = lint(amazonText, { 'lokal/welt': 'error' }).map((m) => m.message.split(':')).filter((t) => t[0] === 'welt')
  weltName = 'AK_ZEICHNEN_WELT'
  const hat = new Set(welt.map((t) => t[2]))
  const setter = new Set(welt.filter((t) => t[1] === 'set').map((t) => t[2]))
  const meldungen = lint(text, { 'no-undef': 'error', 'lokal/zu': 'error' })
  const frei = new Set(meldungen.filter((m) => m.ruleId === 'no-undef').map((m) => /^'(.+)' is not defined/.exec(m.message)[1]))
  const zugewiesen = new Set(meldungen.filter((m) => m.ruleId === 'lokal/zu').map((m) => m.message.slice(3)))
  for (const n of ['AK_DIALOG_WELT', 'AK_DIALOG', 'document']) frei.delete(n)
  const probleme = []
  if (!hat.size) probleme.push('keine Dialog-Welt in amazon.js gefunden')
  for (const n of frei) if (!hat.has(n)) probleme.push(`fehlt in der Welt: ${n}`)
  for (const n of hat) if (!frei.has(n)) probleme.push(`Welt-Eintrag ohne Nutzer: ${n}`)
  for (const n of zugewiesen) if (!setter.has(n)) probleme.push(`Zuweisung ohne Setter: ${n}`)
  return probleme
}
const dialogEcht = dialogProbleme(dialogText, amazon)
pruefe('Dialog: freie Namen von amazon-dialog.js passen zur Welt, kein Überschuss, Zuweisung mit Setter', dialogEcht.length === 0, dialogEcht)
const dialogOhne = amazon.replace('    get listenKopfBauen() { return listenKopfBauen },\n', '')
pruefe('Dialog-Fall: Name aus der Welt entfernt -> rot', dialogOhne !== amazon && dialogProbleme(dialogText, dialogOhne).includes('fehlt in der Welt: listenKopfBauen'))
const dialogUeber = amazon.replace('    get listenKopfBauen() { return listenKopfBauen },\n', '    get listenKopfBauen() { return listenKopfBauen },\n    get ueberfluessig() { return 1 },\n')
pruefe('Dialog-Fall: Welt-Eintrag ohne Nutzer -> rot', dialogUeber !== amazon && dialogProbleme(dialogText, dialogUeber).includes('Welt-Eintrag ohne Nutzer: ueberfluessig'))
const dialogOhneSetter = amazon.replace('    set letzteSignatur(wert) { letzteSignatur = wert },\n', '')
pruefe('Dialog-Fall: Setter fehlt (Zuweisung ginge still verloren) -> rot', dialogOhneSetter !== amazon && dialogProbleme(dialogText, dialogOhneSetter).includes('Zuweisung ohne Setter: letzteSignatur'))

/** Lädt `amazon-dialog.js` mit einer Welt aus `zustand` (Getter wie in `amazon.js`, `letzteSignatur` mit Setter) und liefert `AK_DIALOG`. */
function dialogLaufen(zustand, document) {
  const kontext = vm.createContext({ document })
  kontext.globalThis = kontext
  vm.runInContext(dialogText, kontext, { filename: 'amazon-dialog.js' })
  Object.defineProperties(kontext.AK_DIALOG_WELT, Object.getOwnPropertyDescriptors(zustand))
  return kontext.AK_DIALOG
}
{
  const ruf = []
  const zustand = {
    dialog: null,
    listenId: 'B000TEST',
    letzteSignatur: null,
    listenSignatur: () => { ruf.push('signatur'); return 'sig-1' },
    dialogZustandMerken: () => { ruf.push('merken'); return { suche: '', scroll: 0, erledigte: false, altesFeld: null, hatteFokus: false } },
    listenKopfBauen: () => { ruf.push('kopf'); return { suche: { addEventListener() {}, focus: () => ruf.push('fokus') }, umschalter: {} } },
    listenZeilen: () => ({ listenAbschnitte: (_i, _e, id) => ruf.push('abschnitte:' + id), listenFilter: () => () => {} }),
    listenEintraegeSortiert: () => [],
    auswahlAbschnitt: () => ruf.push('auswahl'),
    suchAbschnittBauen: () => ruf.push('suche'),
    umschalterZeigen: () => {},
  }
  const knoten = () => ({ className: '', textContent: 'alt', appendChild() {}, classList: { add() {} } })
  const dialog = { ...knoten(), querySelector: () => (ruf.includes('gefuellt') ? {} : null) }
  const beschreibung = {
    dialog: { get: () => zustand.dialog },
    letzteSignatur: { get: () => zustand.letzteSignatur, set: (w) => { zustand.letzteSignatur = w } },
  }
  for (const n of Object.keys(zustand)) if (!beschreibung[n]) beschreibung[n] = { get: () => zustand[n] }
  const zustandMitGetter = Object.defineProperties({}, beschreibung)
  const dialogModul = dialogLaufen(zustandMitGetter, { createElement: knoten })
  dialogModul.fuellen()
  pruefe('Dialog-Funktion: ohne Dialog geschieht nichts', ruf.length === 0)
  zustand.dialog = dialog
  dialogModul.fuellen()
  pruefe('Dialog-Funktion: baut Kopf, Abschnitte, Auswahl und Suche in dieser Reihenfolge, Fokus am Ende', ruf.join() === 'signatur,merken,kopf,abschnitte:B000TEST,auswahl,suche,fokus', ruf)
  pruefe('Dialog-Funktion: setzt letzteSignatur über den Setter der Welt und leert den Dialog', zustand.letzteSignatur === 'sig-1' && dialog.textContent === '')
  ruf.length = 0
  ruf.push('gefuellt')
  dialogModul.fuellen()
  pruefe('Dialog-Funktion: gleiche Signatur und vorhandener Kasten -> kein Neuaufbau', ruf.join() === 'gefuellt,signatur')
}

const dialogQuellen = amazonQuellen()
const dialogVorAmazon = (liste) => liste.indexOf('amazon-dialog.js') !== -1 && liste.indexOf('amazon-dialog.js') < liste.indexOf('amazon.js')
pruefe('Dialog: im Manifest vor amazon.js', dialogVorAmazon(dialogQuellen))
const dialogVertauscht = [...dialogQuellen]
dialogVertauscht.splice(dialogVertauscht.indexOf('amazon-dialog.js'), 1)
dialogVertauscht.splice(dialogVertauscht.indexOf('amazon.js') + 1, 0, 'amazon-dialog.js')
pruefe('Dialog-Fall: nach amazon.js geladen -> rot', !dialogVorAmazon(dialogVertauscht))
{
  const zeile = /^ *const \{ fuellen: dialogFuellen \} = globalThis\.AK_DIALOG$/m.exec(amazon)
  let wirft = false
  try { vm.runInNewContext(`const o = globalThis; ${zeile?.[0] ?? 'throw 1'}`, { globalThis: {} }) } catch { wirft = true }
  pruefe('Dialog-Fall: Aufnahme in amazon.js ohne vorher geladenen Dialog wirft', Boolean(zeile) && wirft)
}

console.log(`\nAmazon-Welt: ${fehler.length ? fehler.length + ' Fehler' : 'ok'} (${echt.length} Probleme am echten Stand)`)
if (fehler.length) process.exit(1)
