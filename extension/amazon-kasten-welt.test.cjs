/**
 * Die Welt der Kasten-Helfer (`amazon-kasten.js`, `AK_KASTEN_WELT`) ist vollständig — und enthält nichts Überflüssiges.
 *
 * Die Helfer laufen in `with (AK_KASTEN_WELT)`. Ein Name, der in der Welt fehlt, löst sich dort still gegen `globalThis`
 * auf (und liefert `undefined` statt eines Fehlers); eine Zuweisung an einen Namen ohne Setter ginge im Sloppy-Modus
 * ohne Meldung verloren. Diese Prüfung vergleicht deshalb über den Syntaxbaum (ESLint `no-undef` ohne eigene Globals
 * plus eine kleine Regel) die freien und die zugewiesenen Namen der ausgelagerten Datei mit den Einträgen, die
 * `amazon.js` in `Object.defineProperties(AK_KASTEN_WELT, …)` setzt. Die Helfer weisen nichts zu: kein Eintrag hat einen Setter.
 *
 * Erlaubt ohne Welt sind nur echte Browser-Namen und `akBox` aus `box.js` — die Liste steht hier fest, nicht aus dem Prüfling.
 */
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const { Linter } = require('eslint')
const { amazonQuellen } = require('./test-lader.cjs')

const BROWSER = ['document', 'location', 'URLSearchParams', 'akBox']
const WELT = 'AK_KASTEN_WELT'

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

/** Liefert die Probleme zwischen den freien Namen der Kasten-Datei und der Welt aus amazon.js. */
function weltProbleme(kastenText, amazonText) {
  const welt = lint(amazonText, { 'lokal/welt': 'error' }).map((m) => m.message.split(':')).filter((t) => t[0] === 'welt')
  const hat = new Set(welt.map((t) => t[2]))
  const meldungen = lint(kastenText, { 'no-undef': 'error', 'lokal/zu': 'error' })
  const frei = new Set(meldungen.filter((m) => m.ruleId === 'no-undef').map((m) => /^'(.+)' is not defined/.exec(m.message)[1]))
  const zugewiesen = new Set(meldungen.filter((m) => m.ruleId === 'lokal/zu').map((m) => m.message.slice(3)))
  for (const n of [WELT, 'AK_KASTEN', ...BROWSER]) frei.delete(n)
  const probleme = []
  if (!hat.size) probleme.push('keine Kasten-Welt in amazon.js gefunden')
  for (const n of frei) if (!hat.has(n)) probleme.push(`fehlt in der Welt: ${n}`)
  for (const n of hat) if (!frei.has(n)) probleme.push(`Welt-Eintrag ohne Nutzer: ${n}`)
  /* Nur freie Namen zählen: eine Zuweisung an eine lokale Variable (`text = …`) ist keine an die Welt. */
  for (const n of zugewiesen) if (frei.has(n)) probleme.push(`Zuweisung ohne Setter: ${n}`)
  for (const t of welt) if (t[1] === 'set') probleme.push(`Setter ohne Zuweisung: ${t[2]}`)
  return probleme
}

const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const kastenText = fs.readFileSync(path.resolve(__dirname, 'amazon-kasten.js'), 'utf8')
const amazon = fs.readFileSync(path.resolve(__dirname, 'amazon.js'), 'utf8')

const echt = weltProbleme(kastenText, amazon)
pruefe('freie und zugewiesene Namen von amazon-kasten.js passen zur Welt, kein Überschuss, kein Setter', echt.length === 0, echt)

const GET_ID = '    get id() { return id },\n'
/* Die anderen Welten in amazon.js tragen auch `get id()`-Zeilen; geändert wird nur der Block der Kasten-Welt. */
const WELT_AB = amazon.indexOf('Object.defineProperties(globalThis.AK_KASTEN_WELT')
const imBlock = (text, von, nach) => text.slice(0, WELT_AB) + text.slice(WELT_AB).replace(von, nach)
const ohneId = imBlock(amazon, GET_ID, '')
pruefe('Fall: Name aus der Welt entfernt -> rot', WELT_AB > 0 && ohneId !== amazon && weltProbleme(kastenText, ohneId).includes('fehlt in der Welt: id'))

const mitNeuem = kastenText.replace('listenId ? liste[listenId] : undefined', 'listenId ? nirgendwoDefiniert[listenId] : undefined')
pruefe('Fall: neuer freier Name in der Kasten-Datei -> rot', mitNeuem !== kastenText && weltProbleme(mitNeuem, amazon).includes('fehlt in der Welt: nirgendwoDefiniert'))

const mitUeberschuss = imBlock(amazon, GET_ID, GET_ID + '    get ueberfluessig() { return 1 },\n')
pruefe('Fall: Welt-Eintrag ohne Nutzer -> rot', mitUeberschuss !== amazon && weltProbleme(kastenText, mitUeberschuss).includes('Welt-Eintrag ohne Nutzer: ueberfluessig'))

const mitZuweisung = kastenText.replace("kasten.classList.remove('ak-nur-huelle')", "kasten.classList.remove('ak-nur-huelle')\n    gesehen = null")
pruefe('Fall: Zuweisung an einen Welt-Namen (ginge still verloren) -> rot', mitZuweisung !== kastenText && weltProbleme(mitZuweisung, amazon).includes('Zuweisung ohne Setter: gesehen'))

/** Lädt `amazon-kasten.js` in eine Sandkiste mit `zusatz` als Browser-Namen, legt die Welt aus `zustand` (Getter) an und liefert `AK_KASTEN`. */
function kastenLaufen(zustand, zusatz) {
  const kontext = vm.createContext({ ...zusatz })
  kontext.globalThis = kontext
  vm.runInContext(kastenText, kontext, { filename: 'amazon-kasten.js' })
  Object.defineProperties(kontext.AK_KASTEN_WELT, Object.getOwnPropertyDescriptors(zustand))
  return kontext.AK_KASTEN
}

const ERWARTET = ['adresse', 'skelett', 'ladeRing', 'hinweisKasten', 'ohneParameter', 'gemeldetMarke', 'verweis', 'kennungAus', 'auswahl', 'knopf']
{
  const ruf = []
  const kasten = { dataset: {}, classList: { remove: () => ruf.push('huelle-weg') } }
  const zustand = {
    get debugLeisteZeichnen() { return () => ruf.push('leiste') },
    get gesehen() { return { gesehen: true } },
    get erwartungsMarke() { return () => 'marke-1' },
    get kastenZeile() { return (klasse, text) => ({ klasse, text }) },
  }
  const zeile = { kinder: [], querySelector: () => null, appendChild(k) { this.kinder.push(k) } }
  const modul = kastenLaufen(zustand, {
    akBox: (klasse, adresse) => { ruf.push(`box:${klasse}:${adresse}`); return kasten },
    location: { pathname: '/gp/video/detail/B0TEST', search: '?k=one+punch&ref_=x' },
    URLSearchParams,
    document: { querySelector: () => zeile },
  })
  pruefe('Kasten: AK_KASTEN trägt genau die zehn Einstiege', Object.keys(modul).sort().join() === [...ERWARTET].sort().join(), Object.keys(modul))
  pruefe('Kasten-Funktion: die Adresse trägt nur den Suchbegriff, keine Verfolgungsmarken', modul.adresse() === '/gp/video/detail/B0TEST?k=one punch', modul.adresse())
  pruefe('Kasten-Funktion: das Skelett nimmt die Adresse für akBox und zeichnet danach die Debug-Leiste aus der Welt', modul.skelett() === kasten && ruf.join() === 'box:ak-amazon-suchhinweis:/gp/video/detail/B0TEST?k=one punch,leiste', ruf)
  pruefe('Kasten-Funktion: die Marke „gemeldet ✓“ nutzt kastenZeile aus der Welt', (modul.gemeldetMarke(true), zeile.kinder.length === 1 && zeile.kinder[0].klasse === 'ak-such-fertig' && zeile.kinder[0].text === 'gemeldet ✓'), zeile.kinder)
  pruefe('Kasten-Funktion: kennungAus schneidet Parameter ab und nimmt ASIN wie GTI', modul.kennungAus('/gp/video/detail/B0FQSW7VV7?qid=1&sr=1-1') === 'B0FQSW7VV7' && modul.kennungAus('/detail/0ABCDEFGHIJKLMNOPQRSTUVWXY?ref_=x') === '0ABCDEFGHIJKLMNOPQRSTUVWXY' && modul.kennungAus('/kein/treffer') === null)
  pruefe('Kasten-Funktion: ohneParameter lässt eine saubere Adresse stehen', modul.ohneParameter('/a/b?x=1') === '/a/b' && modul.ohneParameter(undefined) === '')
}
{
  /* Die Welt wird live gelesen, nie als Kopie: ein später gesetzter Name erreicht die Funktion. */
  let gelesen = 0
  const kasten = { dataset: {}, classList: { remove() {} } }
  const zeile = { querySelector: () => null, appendChild() {} }
  const modul = kastenLaufen(
    { get kastenZeile() { gelesen += 1; return () => ({}) } },
    { akBox: () => kasten, location: { pathname: '/', search: '' }, URLSearchParams, document: { querySelector: () => zeile } },
  )
  pruefe('Kasten-Welt: nichts wird beim Laden gelesen, erst beim Aufruf (live, nie als Kopie)', gelesen === 0)
  modul.gemeldetMarke(true)
  modul.gemeldetMarke(true)
  pruefe('Kasten-Welt: jeder Aufruf liest den Namen neu aus der Welt', gelesen === 2, gelesen)
  let wirft = false
  try { kastenLaufen({}, { akBox: () => kasten, location: { pathname: '/', search: '' }, URLSearchParams }).skelett() } catch { wirft = true }
  pruefe('Kasten-Welt: fehlt der Name in der Welt, läuft die Funktion nicht stumm weiter', wirft)
}

const quellen = amazonQuellen()
const kastenVorAmazon = (liste) => liste.indexOf('amazon-kasten.js') !== -1 && liste.indexOf('amazon-kasten.js') < liste.indexOf('amazon.js')
pruefe('Kasten: im Manifest vor amazon.js', kastenVorAmazon(quellen))
const vertauscht = [...quellen]
vertauscht.splice(vertauscht.indexOf('amazon-kasten.js'), 1)
vertauscht.splice(vertauscht.indexOf('amazon.js') + 1, 0, 'amazon-kasten.js')
pruefe('Kasten-Fall: nach amazon.js geladen -> rot', !kastenVorAmazon(vertauscht))
{
  const zeile = /^ *\} = globalThis\.AK_KASTEN$/m.exec(amazon)
  let wirft = false
  try { vm.runInNewContext('const { adresse: kastenAdresse } = globalThis.AK_KASTEN', { globalThis: {} }) } catch { wirft = true }
  pruefe('Kasten-Fall: Aufnahme in amazon.js ohne vorher geladene Kasten-Datei wirft', Boolean(zeile) && wirft)
}

console.log(`\nAmazon-Kasten-Welt: ${fehler.length ? fehler.length + ' Fehler' : 'ok'} (${echt.length} Probleme am echten Stand)`)
if (fehler.length) process.exit(1)
