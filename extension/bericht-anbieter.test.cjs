/**
 * Jeder Diagnosebericht nennt den Anbieter im Dateinamen (`anime-kalender-<anbieter>-<Zeit>.json`) und als
 * Feld `anbieter` im Inhalt: Ein Bericht ist allein am Namen zuzuordnen. Gefahren wird je Anbieter der echte
 * Hörer bzw. die echte Funktion aus der Datei, mit dem echten Helfer aus `kontext.js`.
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')

const lies = (n) => readFileSync(__dirname + '/' + n, 'utf8')
const fehler = []
const pruefe = (name, bedingung, gefunden) => {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Eine Seite, die nur mitschreibt, was als Datei geladen wird. */
function seite() {
  const geladen = []
  const hoerer = {}
  let blob = null
  const k = {
    console: { log() {} },
    Blob: class {
      constructor(teile) {
        this.text = teile.join('')
      }
    },
    URL: { createObjectURL: (b) => ((blob = b), 'blob:x') },
    document: {
      addEventListener: (art, f) => (hoerer[art] = f),
      body: { appendChild() {} },
      createElement: () => ({
        click() {
          geladen.push({ name: this.download, inhalt: JSON.parse(blob.text) })
        },
        remove() {},
      }),
    },
  }
  k.globalThis = k
  vm.createContext(k)
  vm.runInContext(lies('kontext.js'), k)
  return { k, geladen, hoerer }
}

/** Der `ak-report`-Hörer, wörtlich aus der Datei. */
function hoererAus(datei) {
  const text = lies(datei).replace(/\r\n/g, '\n')
  const treffer = /^( *)document\.addEventListener\('ak-report', \(\) => \{\n[\s\S]*?\n\1\}\)/m.exec(text)
  if (!treffer) throw new Error(`kein ak-report-Hörer in ${datei}`)
  return treffer[0]
}

/** Die Zeile des Berichts-Objekts, die den Anbieter nennt, ausgewertet. */
function anbieterFeld(datei) {
  const treffer = /^\s*anbieter: '([a-z]+)',/m.exec(lies(datei))
  return treffer?.[1] ?? null
}

const ZEIT = '\\d{4}-\\d\\d-\\d\\dT\\d\\d-\\d\\d-\\d\\d-\\d{3}Z\\.json$'
const passt = (name, anbieter) => new RegExp(`^anime-kalender-${anbieter}-${ZEIT}`).test(String(name))

console.log('Amazon')
{
  const s = seite()
  s.k.location = { href: 'https://www.amazon.de/gp/video/detail/B000900001' }
  /* Die Welt des Berichts als Attrappe: jeder Name aus `amazon.js` liefert nichts. */
  const browser = ['globalThis', 'document', 'location', 'Date', 'JSON', 'URL', 'Blob', 'String', 'Object', 'Array', 'Number', 'Math', 'Boolean', 'console']
  s.k.welt = new Proxy({}, { has: (_, n) => typeof n === 'string' && !browser.includes(n), get: (_, n) => (typeof n === 'string' ? () => null : undefined) })
  /* Die Datei setzt ihre leere Welt selbst; die Attrappe bleibt stehen. */
  vm.runInContext("Object.defineProperty(globalThis, 'AK_BERICHT_WELT', { get: () => welt, set() {} })", s.k)
  vm.runInContext(lies('amazon-bericht.js'), s.k)
  s.k.AK_BERICHT.herunterladen()
  pruefe('Dateiname nennt amazon', passt(s.geladen[0]?.name, 'amazon'), s.geladen[0]?.name)
  pruefe('Inhalt nennt amazon', s.geladen[0]?.inhalt.anbieter === 'amazon', s.geladen[0]?.inhalt.anbieter)
}

for (const [anbieter, datei, funktion] of [
  ['netflix', 'melder.js', 'nfBericht'],
  ['disney', 'disney.js', 'disneyBericht'],
  ['adn', 'adn.js', 'bericht'],
]) {
  console.log(anbieter)
  const s = seite()
  const feld = anbieterFeld(datei)
  s.k[funktion] = () => ({ anbieter: feld })
  vm.runInContext(hoererAus(datei), s.k)
  s.hoerer['ak-report']?.()
  pruefe(`Dateiname nennt ${anbieter}`, passt(s.geladen[0]?.name, anbieter), s.geladen[0]?.name)
  pruefe(`Inhalt nennt ${anbieter}`, s.geladen[0]?.inhalt.anbieter === anbieter, s.geladen[0]?.inhalt.anbieter)
}

console.log('Netflix-Leser (MAIN-Welt, ohne kontext.js)')
{
  const text = lies('leser.js').replace(/\r\n/g, '\n')
  const block = /try \{\n\s*const blob = new Blob\([\s\S]*?\n\s*\} catch/.exec(text)?.[0].replace(/\} catch$/, '} catch {}')
  const s = seite()
  s.k.raus = { adresse: '/title/900001' }
  if (block) vm.runInContext(block, s.k)
  pruefe('Dateiname nennt netflix', passt(s.geladen[0]?.name, 'netflix-leser'), s.geladen[0]?.name)
  pruefe('Inhalt nennt netflix', s.geladen[0]?.inhalt.anbieter === 'netflix', s.geladen[0]?.inhalt.anbieter)
}

if (fehler.length) {
  console.error(`\n${fehler.length} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt.')
