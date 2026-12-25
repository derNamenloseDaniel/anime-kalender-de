/**
 * Die Welt von `netflix-leiste-zeigen.js` ist vollständig — und enthält nichts Überflüssiges.
 *
 * Die Funktionen der Leiste laufen in `with (AK_LEISTE_WELT)`. Ein Name, der in der Welt fehlt, löst sich dort still
 * gegen `globalThis` auf (und liefert `undefined` statt eines Fehlers); eine Zuweisung an einen Namen ohne Setter
 * ginge im Sloppy-Modus ohne Meldung verloren. Diese Prüfung vergleicht deshalb über den Syntaxbaum (ESLint
 * `no-undef` ohne eigene Globals plus eine kleine Regel für Zuweisungen) die freien und die zugewiesenen Namen der
 * ausgelagerten Datei mit den Einträgen, die `melder.js` in `Object.defineProperties(AK_LEISTE_WELT, …)` setzt.
 *
 * Erlaubt ohne Welt sind nur Namen aus anderen Dateien der Gruppe und echte Browser-Namen — die Liste steht hier
 * fest, nicht aus dem Prüfling. Danach läuft die Datei in einem Sandkasten über die Welt, und die Manifest-Reihenfolge
 * (Leiste vor `melder.js`) samt Gegenprobe wird geprüft.
 */
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { Linter } = require('eslint')

/* Browser-Namen und Namen aus `box.js` / `netflix-durchgang-steuerung.js`, die die Leiste ohne Welt erreicht. */
const OHNE_WELT = ['document', 'akKlick', 'akNetflixKnopfZahl', 'akNetflixStaffelUnklar']
const WELT = 'AK_LEISTE_WELT'

/** Meldet jeden Eintrag des Objektliterals, das in die Welt geschrieben wird, als `welt:<art>:<name>`. */
const weltEintraege = {
  meta: { type: 'problem', schema: [] },
  create(kontext) {
    return {
      CallExpression(knoten) {
        const f = knoten.callee
        if (f.type !== 'MemberExpression' || f.property.name !== 'defineProperties') return
        if (!kontext.sourceCode.getText(knoten.arguments[0]).endsWith(WELT)) return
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

/** Liefert die Probleme zwischen den Namen der Leisten-Datei und der Welt aus melder.js. */
function weltProbleme(leisteText, melderText) {
  const welt = lint(melderText, { 'lokal/welt': 'error' }).map((m) => m.message.split(':')).filter((t) => t[0] === 'welt')
  const hat = new Set(welt.map((t) => t[2]))
  const setter = new Set(welt.filter((t) => t[1] === 'set').map((t) => t[2]))
  const meldungen = lint(leisteText, { 'no-undef': 'error', 'lokal/zu': 'error' })
  const frei = new Set(meldungen.filter((m) => m.ruleId === 'no-undef').map((m) => /^'(.+)' is not defined/.exec(m.message)[1]))
  const zugewiesen = new Set(meldungen.filter((m) => m.ruleId === 'lokal/zu').map((m) => m.message.slice(3)))
  frei.delete(WELT)
  frei.delete('AK_LEISTE')
  const probleme = []
  if (!hat.size) probleme.push('keine Welt in melder.js gefunden')
  for (const n of frei) if (!hat.has(n) && !OHNE_WELT.includes(n)) probleme.push(`fehlt in der Welt: ${n}`)
  for (const n of hat) if (!frei.has(n)) probleme.push(`Welt-Eintrag ohne Nutzer: ${n}`)
  for (const n of OHNE_WELT) if (!frei.has(n)) probleme.push(`Name ohne Nutzer: ${n}`)
  for (const n of zugewiesen) if (hat.has(n) && !setter.has(n)) probleme.push(`Zuweisung ohne Setter: ${n}`)
  return probleme
}

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const lies = (datei) => fs.readFileSync(path.resolve(__dirname, datei), 'utf8')
const leiste = lies('netflix-leiste-zeigen.js')
const melder = lies('melder.js')

console.log('Zusicherungen: die Welt der Durchlauf-Leiste (netflix-leiste-zeigen.js)\n')

const echt = weltProbleme(leiste, melder)
pruefe('freie Namen der Leisten-Datei passen zur Welt in melder.js, kein Überschuss', echt.length === 0, echt)

const GET_DURCHLAUF = '  get DURCHLAUF() { return DURCHLAUF },\n'
const ohneName = melder.replace(GET_DURCHLAUF, '')
pruefe('Fall: Name aus der Welt entfernt -> rot', ohneName !== melder && weltProbleme(leiste, ohneName).includes('fehlt in der Welt: DURCHLAUF'))

const mitNeuem = leiste.replace('if (DURCHLAUF.leiste) {\n      const ziel', 'if (DURCHLAUF.leiste && nirgendwoDefiniert) {\n      const ziel')
pruefe('Fall: neuer freier Name in der Leisten-Datei -> rot', mitNeuem !== leiste && weltProbleme(mitNeuem, melder).includes('fehlt in der Welt: nirgendwoDefiniert'))

const mitUeberschuss = melder.replace(GET_DURCHLAUF, GET_DURCHLAUF + '  get ueberfluessig() { return 1 },\n')
pruefe('Fall: Welt-Eintrag ohne Nutzer -> rot', mitUeberschuss !== melder && weltProbleme(leiste, mitUeberschuss).includes('Welt-Eintrag ohne Nutzer: ueberfluessig'))

const mitZuweisung = leiste.replace('const lohntAbbruch =', 'selbstAn = false\n    const lohntAbbruch =')
pruefe('Fall: Zuweisung an einen Namen ohne Setter -> rot', mitZuweisung !== leiste && weltProbleme(mitZuweisung, melder).includes('Zuweisung ohne Setter: selbstAn'))

/* Die Datei läuft über die Welt: Getter werden bei jedem Aufruf gelesen (live, nie als Kopie). */
function sandkasten(welt) {
  const kontext = { document: { createElement: () => ({}) }, akNetflixKnopfZahl: () => null, akNetflixStaffelUnklar: () => null, akKlick: () => {} }
  kontext.globalThis = kontext
  vm.createContext(kontext)
  /* Wie im Browser: erst legt die Datei die leere Welt an, danach füllt `melder.js` sie. */
  vm.runInContext(leiste, kontext, { filename: 'netflix-leiste-zeigen.js' })
  welt(kontext)
  return kontext
}
const knopf = () => ({ textContent: '', title: '', disabled: true, classList: { remove() {}, add() {}, toggle() {} }, hidden: false })
const welt = (kontext, eintraege) => {
  /* Ohne Spread: der würde die Getter schon beim Anlegen lesen. */
  Object.defineProperties(kontext.AK_LEISTE_WELT, Object.getOwnPropertyDescriptors(eintraege))
}

{
  const durchlauf = { knopf: knopf(), stoerung: 'M7353', laeuft: false, grenzKnopf: knopf(), nochmalKnopf: knopf() }
  let ersterLesezugriff = 0
  const k = sandkasten((kontext) => welt(kontext, {
    get DURCHLAUF() { ersterLesezugriff++; return durchlauf },
  }))
  pruefe('die Datei legt neun Einstiege in AK_LEISTE', Object.keys(k.AK_LEISTE).sort().join() === 'abraeumen,alleStaffeln,fertig,grenze,laeuft,offen,schalterVerbergen,stoerung,umhaengen', Object.keys(k.AK_LEISTE))
  pruefe('beim Laden wird nichts aus der Welt gelesen', ersterLesezugriff === 0, ersterLesezugriff)
  k.AK_LEISTE.stoerung()
  pruefe('stoerung: Wiedergabe-Code (M7…) rät zu anderen Tabs', durchlauf.knopf.textContent === '⚠ M7353 — andere Tabs schließen' && durchlauf.knopf.disabled === false, durchlauf.knopf.textContent)
  durchlauf.stoerung = 'E103'
  k.AK_LEISTE.stoerung()
  pruefe('stoerung: Titel-Code (E1…) sagt „hier nicht abrufbar“ (der Getter liest live)', durchlauf.knopf.textContent === '⚠ E103 — hier nicht abrufbar', durchlauf.knopf.textContent)
  durchlauf.laeuft = true
  k.AK_LEISTE.schalterVerbergen()
  pruefe('schalterVerbergen: während des Laufs sind Grenz- und Nochmal-Knopf versteckt', durchlauf.grenzKnopf.hidden === true && durchlauf.nochmalKnopf.hidden === true)
  durchlauf.laeuft = false
  k.AK_LEISTE.schalterVerbergen()
  pruefe('schalterVerbergen: nach dem Lauf wieder sichtbar', durchlauf.grenzKnopf.hidden === false && durchlauf.nochmalKnopf.hidden === false)
  pruefe('die Funktionsnamen der Leiste liegen nicht im Global (sonst „already been declared“ in melder.js)', !['durchlaufOffenText', 'durchlaufStoerungZeigen', 'alleStaffelnKnopfZeigen'].some((n) => n in k), Object.keys(k))
}

{
  let wirft = null
  const k = sandkasten((kontext) => welt(kontext, {
    get DURCHLAUF() { throw new ReferenceError("Cannot access 'DURCHLAUF' before initialization") },
  }))
  try {
    k.AK_LEISTE.stoerung()
  } catch (e) {
    wirft = e.message
  }
  pruefe('ein noch nicht angelegtes `const` wirft über den Getter wie vorher', /before initialization/.test(wirft ?? ''), wirft)
}

/* Manifest-Reihenfolge: die Leiste lädt vor `melder.js`, sonst fehlt `AK_LEISTE` beim Destrukturieren. */
const { skripteBis } = require('./test-lader.cjs')
const reihe = skripteBis('melder.js')
pruefe('Manifest: netflix-leiste-zeigen.js steht vor melder.js', reihe.indexOf('netflix-leiste-zeigen.js') >= 0 && reihe.indexOf('netflix-leiste-zeigen.js') < reihe.indexOf('melder.js'), reihe.slice(-4))
pruefe('Gegenprobe: hinter melder.js geladen (kein AK_LEISTE da) -> melder.js bricht ab', (() => {
  const kontext = { document: {}, globalThis: null }
  kontext.globalThis = kontext
  vm.createContext(kontext)
  try {
    vm.runInContext(`globalThis.AK_LEISTE_WELT = { __proto__: null }\n${melder.slice(melder.indexOf('const {\n  umhaengen: durchlaufLeisteUmhaengen'), melder.indexOf('// Die Namen, die netflix-leiste-zeigen.js liest'))}`, kontext)
    return false
  } catch (e) {
    return /Cannot destructure property 'umhaengen' of 'globalThis.AK_LEISTE'/.test(e?.message ?? '')
  }
})())

if (fehler.length) {
  console.error(`\n${fehler.length} Zusicherung(en) rot.`)
  process.exit(1)
}
console.log('\nWelt der Durchlauf-Leiste: alle Zusicherungen erfüllt.')
