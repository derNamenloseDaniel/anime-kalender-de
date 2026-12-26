/**
 * Der Quelltext-Leser (`amazon-quelltext.js`): Ohne Änderung am Dokument keine zweite Lesung, nach
 * jeder Änderung eine frische. Dazu der Nachrichten-Hörer aus `amazon.js`: Nur der eigene Mitleser
 * verwirft den Zwischenspeicher.
 *
 * Aufruf: node --require ./extension/test-kontext.cjs extension/amazon-quelltext.test.cjs
 */
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')

const fehler = []
function pruefe(name, bedingung, zusatz) {
  if (bedingung) return console.log(`  ✔ ${name}`)
  fehler.push(name)
  console.log(`  ✗ ${name}${zusatz === undefined ? '' : ` — ${JSON.stringify(zusatz)}`}`)
}

const code = readFileSync(resolve(__dirname, 'amazon-quelltext.js'), 'utf8')

/** Ein Dokument mit Beobachter wie im Browser: Aufzeichnungen sammeln sich, der Rückruf kommt später. */
function kulisse({ mitBeobachter = true } = {}) {
  const k = { lesungen: 0, inhalt: 'a', beobachter: null, optionen: null }
  const wurzel = () => ({ get innerHTML() { return (k.lesungen++, k.inhalt) } })
  k.dok = { documentElement: wurzel() }
  k.neueWurzel = () => { k.dok.documentElement = wurzel() }
  class Beobachter {
    constructor(rueckruf) { this.rueckruf = rueckruf; this.offen = []; this.aktiv = false; k.beobachter = this }
    observe(ziel, optionen) { this.aktiv = true; k.optionen = optionen }
    disconnect() { this.aktiv = false; this.offen = [] }
    takeRecords() { const o = this.offen; this.offen = []; return o }
  }
  /** Die Seite ändert sich; `melden` liefert den Rückruf aus wie der Browser nach dem laufenden Skript. */
  k.aendern = (inhalt, melden, target = {}) => {
    k.inhalt = inhalt
    const b = k.beobachter
    if (!b?.aktiv) return
    b.offen.push({ target })
    if (melden) b.rueckruf(b.takeRecords())
  }
  const welt = {}
  new Function('globalThis', 'MutationObserver', code)(welt, mitBeobachter ? Beobachter : undefined)
  k.lies = welt.akAmazonQuelltextLeser(k.dok)
  return k
}

console.log('Quelltext-Leser: nur bei Änderung lesen\n')
{
  const k = kulisse()
  pruefe('erste Lesung liefert den Quelltext', k.lies() === 'a' && k.lesungen === 1)
  pruefe('ohne Änderung keine zweite Lesung', k.lies() === 'a' && k.lies() === 'a' && k.lesungen === 1, k.lesungen)
  k.aendern('b', true)
  pruefe('nach gemeldeter Änderung frisch', k.lies() === 'b' && k.lesungen === 2, k.lesungen)
  pruefe('danach wieder aus dem Speicher', k.lies() === 'b' && k.lesungen === 2, k.lesungen)
  k.aendern('c', false)
  pruefe('Änderung im selben Durchlauf, noch vor dem Rückruf: frisch', k.lies() === 'c' && k.lesungen === 3, k.lesungen)
  k.neueWurzel()
  k.inhalt = 'd'
  pruefe('ausgetauschtes Wurzelelement: frisch', k.lies() === 'd' && k.lesungen === 4, k.lesungen)
  const o = k.optionen
  pruefe('beobachtet wird alles, was innerHTML ändert', o.subtree && o.childList && o.attributes && o.characterData, o)
  const icon = { closest: (s) => (s === '.ak-icon' ? {} : null) }
  k.aendern('d', false, icon)
  k.lies()
  k.aendern('d', true, { nodeType: 3, parentElement: icon })
  pruefe('das eigene Icon (Element und Text) verwirft nichts', k.lies() === 'd' && k.lesungen === 4 && k.beobachter.aktiv, k.lesungen)
  k.aendern('d2', false, icon)
  k.aendern('d2', false, { closest: () => null })
  pruefe('Icon und Seite zusammen: frisch', k.lies() === 'd2' && k.lesungen === 5, k.lesungen)
  k.aendern('e', true)
  pruefe('nach der ersten Änderung ruht der Beobachter (keine Last auf einer unruhigen Seite)', k.beobachter.aktiv === false)
}
{
  const k = kulisse({ mitBeobachter: false })
  k.lies()
  k.inhalt = 'b'
  pruefe('ohne MutationObserver wird jedes Mal gelesen', k.lies() === 'b' && k.lesungen === 2)
  k.dok.documentElement = null
  pruefe('ohne Wurzelelement leer', k.lies() === '')
}

/* Der Hörer: aus amazon.js geschnitten bis zum Ende des Verwerfens, damit die echte Zeile läuft. */
{
  const q = readFileSync(resolve(__dirname, 'amazon.js'), 'utf8')
  const von = q.indexOf("window.addEventListener('message', (e) => {")
  const bis = q.indexOf('\n    /**', von)
  pruefe('der Hörer ist auffindbar', von > 0 && bis > von && q.slice(von, bis).includes('htmlNeuLesen'))
  let verworfen = 0
  let hoerer = null
  const jetzt = 1_000_000
  const bauen = (fortschritt, wechsel) => new Function('window', 'antwortUeberholt', 'htmlNeuLesen', 'letzterFortschritt', 'letzterAdresswechsel', 'WECHSEL_FRISCH_MS', 'Date', `${q.slice(von, bis)}\n})`)({ addEventListener: (_, f) => (hoerer = f) }, () => false, () => verworfen++, fortschritt, wechsel, 10_000, { now: () => jetzt })
  bauen(jetzt - 10_000, jetzt - 60_000)
  for (const data of [undefined, 'text', {}, { marke: 'fremd' }, { type: 'amazon-intern' }]) hoerer({ data })
  pruefe('fremde Nachrichten verwerfen den Quelltext im ruhigen Stand nicht', verworfen === 0, verworfen)
  hoerer({ data: { marke: 'ak-amazon-folgen' } })
  pruefe('die Antwort des eigenen Mitlesers schon', verworfen === 1, verworfen)
  bauen(jetzt - 9_999, jetzt - 60_000)
  hoerer({ data: {} })
  pruefe('kurz nach Fortschritt frischt auch eine fremde Nachricht auf', verworfen === 2, verworfen)
  bauen(jetzt - 60_000, jetzt - 9_999)
  hoerer({ data: {} })
  pruefe('kurz nach einem Adresswechsel ebenso (Staffelwechsel nie langsamer)', verworfen === 3, verworfen)
}

if (fehler.length) {
  console.error(`\n${fehler.length} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen halten.')
