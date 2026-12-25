/**
 * Takte im verdeckten Tab (17.12.2026, Takt-Wache): Am 16.12.2026 lief ein Takt der Erweiterung im Hintergrund-Tab
 * ungebremst weiter. Hier im Verhalten, mit falscher Uhr und verdeckbarer Seite:
 *
 * 1. `akSichtbarerTakt` (`sichtbarer-takt.js`): sichtbar so oft wie `setInterval`, verdeckt still, beim Zurückkehren sofort ein
 *    Schlag; `auchVerdeckt` hält ihn verdeckt am Laufen (Durchgang). Aufrufe je Minute stehen in der Ausgabe.
 * 2. `box.js`: die Beobachter trennen sich verdeckt und verbinden sich beim Zurückkehren neu.
 * 3. `netflix-stumm.js`: der Beobachter ruht verdeckt ohne Durchgang, mit Durchgang bleibt er.
 * 4. Die Seitenwelt (`leser.js`, `amazon-leser.js`) liest den Durchgangs-Merker (`akMerkerDa`) unter demselben Namen wie
 *    `melder.js`/`amazon.js`.
 * 1b. `akSichtbareKette` (Prime-Takt in `amazon.js`): dasselbe als `setTimeout`-Kette, auch nach einem Wurf.
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const { amazonQuelltext } = require('./test-lader.cjs')

const lies = (n) => readFileSync(`${__dirname}/${n}`, 'utf8')
const fehler = []
function pruefe(name, bedingung, gefunden) {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

/** Falsche Uhr mit setInterval/clearInterval/setTimeout, ein sessionStorage und eine Seite, die man verdecken kann. */
function welt() {
  let jetzt = 0
  let nummer = 0
  const uhren = new Map()
  const hoerer = []
  const dokument = {
    hidden: false,
    addEventListener: (art, f) => art === 'visibilitychange' && hoerer.push(f),
  }
  const w = {
    dokument,
    setInterval: (f, ms) => (uhren.set(++nummer, { f, ms, naechster: jetzt + ms }), nummer),
    setTimeout: (f, ms) => (uhren.set(++nummer, { f, ms, naechster: jetzt + ms, einmal: true }), nummer),
    merker: new Map(),
    clearInterval: (id) => uhren.delete(id),
    /** Lässt `ms` Millisekunden vergehen und feuert fällige Takte in zeitlicher Reihenfolge. */
    vergehen(ms) {
      const ende = jetzt + ms
      for (;;) {
        const faellig = [...uhren.entries()].filter(([, u]) => u.naechster <= ende).sort((a, b) => a[1].naechster - b[1].naechster)[0]
        if (!faellig) break
        const [id, u] = faellig
        jetzt = u.naechster
        u.naechster += u.ms
        if (u.einmal) uhren.delete(id)
        else if (!uhren.has(id)) continue
        try {
          u.f()
        } catch (e) {
          if (!u.einmal) throw e /* eine Kette fängt ihren Wurf selbst (finally); im Browser meldet ihn nur die Konsole */
        }
      }
      jetzt = ende
    },
    verdecken(verdeckt) {
      dokument.hidden = verdeckt
      for (const f of hoerer) f()
    },
    laufend: () => uhren.size,
  }
  const sessionStorage = { getItem: (name) => w.merker.get(name) ?? null }
  const kontext = { document: dokument, setInterval: w.setInterval, clearInterval: w.clearInterval, setTimeout: w.setTimeout, sessionStorage }
  kontext.globalThis = kontext
  vm.createContext(kontext)
  vm.runInContext(lies('sichtbarer-takt.js'), kontext, { filename: 'sichtbarer-takt.js' })
  w.akSichtbarerTakt = kontext.akSichtbarerTakt
  w.akSichtbareKette = kontext.akSichtbareKette
  w.akMerkerDa = kontext.akMerkerDa
  w.akHandlauf = kontext.akHandlauf
  w.akHandlaufDa = kontext.akHandlaufDa
  return w
}

console.log('Takte im verdeckten Tab\n')

/* 1. Der Helfer: Aufrufe je Minute sichtbar und verdeckt (1-s-Takt wie Adresswächter, 250 ms wie leser.js). */
for (const ms of [150, 250, 1000, 2000, 5000]) {
  const w = welt()
  let n = 0
  w.akSichtbarerTakt(() => n++, ms)
  w.vergehen(60_000)
  const sichtbar = n
  w.verdecken(true)
  n = 0
  w.vergehen(60_000)
  const verdeckt = n
  w.verdecken(false)
  const sofort = n
  w.vergehen(60_000)
  console.log(`    ${ms} ms: sichtbar ${sichtbar}/min, verdeckt ${verdeckt}/min, zurück ${n - sofort}/min (+${sofort} sofort)`)
  pruefe(`${ms} ms sichtbar: so oft wie setInterval (${60_000 / ms}/min)`, sichtbar === 60_000 / ms, sichtbar)
  pruefe(`${ms} ms verdeckt: kein Aufruf`, verdeckt === 0, verdeckt)
  pruefe(`${ms} ms zurück: sofort ein Aufruf, dann wieder ${60_000 / ms}/min`, sofort === 1 && n - sofort === 60_000 / ms, [sofort, n - sofort])
  pruefe(`${ms} ms: verdeckt läuft keine Uhr`, (w.verdecken(true), w.vergehen(ms), w.laufend() === 0), w.laufend())
}

/* Durchgang: auchVerdeckt hält den Takt verdeckt am Laufen; endet er verdeckt, ruht der Takt ab dem nächsten Schlag. */
{
  const w = welt()
  let n = 0
  let durchgang = true
  w.akSichtbarerTakt(() => n++, 1000, { auchVerdeckt: () => durchgang })
  w.verdecken(true)
  w.vergehen(60_000)
  pruefe('Durchgang verdeckt: weiter 60/min', n === 60, n)
  durchgang = false
  n = 0
  w.vergehen(60_000)
  pruefe('Durchgang verdeckt beendet: kein Aufruf mehr', n === 0, n)
  w.verdecken(false)
  pruefe('zurück: sofort ein Aufruf', n === 1, n)
}

/* Verdeckt geladen: erst beim Sichtbarwerden; mit laufendem Durchgang (Neuladen im Hintergrund) sofort. */
{
  const w = welt()
  w.dokument.hidden = true
  let n = 0
  w.akSichtbarerTakt(() => n++, 1000)
  w.vergehen(10_000)
  pruefe('verdeckt geladen: kein Aufruf', n === 0, n)
  w.verdecken(false)
  w.vergehen(10_000)
  pruefe('verdeckt geladen, dann sichtbar: 1 sofort + 10', n === 11, n)
  const v = welt()
  v.dokument.hidden = true
  let m = 0
  v.akSichtbarerTakt(() => m++, 1000, { auchVerdeckt: () => true })
  v.vergehen(10_000)
  pruefe('verdeckt geladen mit Durchgang: läuft', m === 10, m)
}

/* Ein Wurf beim Nachholen beendet den Takt nicht; stopp beendet ihn endgültig; Sichtbarkeit ohne Pause startet keinen zweiten. */
{
  const w = welt()
  let n = 0
  w.akSichtbarerTakt(() => {
    n++
    if (n === 1) throw new Error('einmal')
  }, 1000)
  w.verdecken(true)
  w.vergehen(1000)
  try {
    w.verdecken(false)
  } catch {
    /* wie im Browser: der Hörer wirft, der Takt bleibt */
  }
  w.vergehen(3000)
  pruefe('Wurf beim Nachholen: Takt läuft weiter', n === 4, n)
  const s = welt()
  let k = 0
  const t = s.akSichtbarerTakt(() => k++, 1000)
  s.verdecken(false)
  s.vergehen(5000)
  pruefe('sichtbar ohne Pause: kein zweiter Takt', k === 5 && s.laufend() === 1, [k, s.laufend()])
  t.stopp()
  s.verdecken(true)
  s.verdecken(false)
  s.vergehen(5000)
  pruefe('stopp: endgültig, auch nach Sichtbarwechsel', k === 5 && s.laufend() === 0, [k, s.laufend()])
}

/* 1b. Die Kette (500 ms wie der Prime-Takt): sichtbar 120/min, verdeckt nach dem fälligen Schritt still, zurück sofort weiter. */
{
  const w = welt()
  let n = 0
  w.akSichtbareKette(() => n++, 500)
  w.vergehen(60_000)
  const sichtbar = n
  w.verdecken(true)
  n = 0
  w.vergehen(60_000)
  const verdeckt = n
  w.verdecken(false)
  const sofort = n - verdeckt
  w.vergehen(60_000)
  const zurueck = n - verdeckt - sofort
  console.log(`    Kette 500 ms: sichtbar ${sichtbar}/min, verdeckt ${verdeckt}/min, zurück ${zurueck}/min (+${sofort} sofort)`)
  pruefe('Kette sichtbar: 120/min', sichtbar === 120, sichtbar)
  pruefe('Kette verdeckt: nur der schon fällige Schritt, dann still', verdeckt === 1, verdeckt)
  pruefe('Kette verdeckt: keine Uhr läuft', (w.verdecken(true), w.vergehen(500), w.laufend() === 0), w.laufend())
  w.verdecken(false)
  pruefe('Kette zurück: sofort ein Schritt, dann 120/min, nur eine Kette', sofort === 1 && zurueck === 120 && w.laufend() === 1, [sofort, zurueck, w.laufend()])
}
{
  const w = welt()
  let n = 0
  let lauf = true
  let wurf = true
  w.akSichtbareKette(() => {
    n++
    if (n === 2 && wurf) throw ((wurf = false), new Error('einmal'))
  }, 500, { auchVerdeckt: () => lauf })
  w.verdecken(true)
  w.vergehen(60_000)
  pruefe('Kette verdeckt mit Lauf: 120/min, auch über einen Wurf hinweg', n === 120, n)
  lauf = false
  n = 0
  w.vergehen(60_000)
  pruefe('Kette: Lauf verdeckt beendet, nach dem nächsten Schritt still', n === 1, n)
  w.verdecken(false)
  w.verdecken(false)
  pruefe('Kette: zweimal sichtbar startet keine zweite Kette', w.laufend() === 1, w.laufend())
  w.merker.set('ak-probe', '{"bis":1}')
  pruefe('akMerkerDa: gesetzt ja, fehlend nein', w.akMerkerDa('ak-probe') === true && w.akMerkerDa('ak-fehlt') === false)
}

/* 1c. Der Handlauf: die Marke steht vom Klick bis zum Ende, auch über einen Wurf und über zwei überlappende Läufe hinweg. */
async function handlaufFaelle() {
  const w = welt()
  pruefe('Handlauf: ohne Lauf keine Marke, auch ohne <html>', w.akHandlaufDa() === false)
  const html = { dataset: {} }
  w.dokument.documentElement = html
  const griffe = []
  const lauf = () => new Promise((fertig, scheitern) => griffe.push({ fertig, scheitern }))
  let n = 0
  w.akSichtbarerTakt(() => n++, 250, { auchVerdeckt: w.akHandlaufDa })
  const erster = w.akHandlauf(lauf)
  pruefe('Handlauf: die Marke steht sofort beim Klick', w.akHandlaufDa() === true && html.dataset.akHandlauf === '1', html.dataset)
  w.verdecken(true)
  w.vergehen(60_000)
  pruefe('Handlauf verdeckt: der Takt läuft weiter (240/min)', n === 240, n)
  const zweiter = w.akHandlauf(lauf)
  griffe[0].fertig('ergebnis')
  pruefe('Handlauf: das Ergebnis des Laufs kommt zurück', (await erster) === 'ergebnis')
  pruefe('Handlauf: ein überlappender zweiter Lauf hält die Marke', w.akHandlaufDa() === true && html.dataset.akHandlauf === '1', html.dataset)
  griffe[1].scheitern(new Error('einmal'))
  const wurf = await zweiter.then(() => null, (e) => e.message)
  pruefe('Handlauf: ein Wurf kommt beim Aufrufer an und räumt die Marke ab', wurf === 'einmal' && w.akHandlaufDa() === false && !('akHandlauf' in html.dataset), [wurf, html.dataset])
  n = 0
  w.vergehen(60_000)
  pruefe('Handlauf verdeckt beendet: kein Aufruf mehr', n === 0 && w.laufend() === 0, [n, w.laufend()])
}

/* 2. box.js: verdeckt getrennt, zurück neu verbunden; Kästen außerhalb des Dokuments fallen heraus. */
{
  const beobachter = []
  class Beobachter {
    constructor(f) {
      this.f = f
      this.ziele = new Set()
      beobachter.push(this)
    }
    observe(ziel) {
      this.ziele.add(ziel)
    }
    disconnect() {
      this.ziele.clear()
    }
  }
  const hoerer = []
  let rahmen = 0
  const html = { isConnected: true, classList: { toggle() {}, contains: () => false }, appendChild() {} }
  const el = () => ({ appendChild() {}, contains: () => false, classList: { toggle() {}, contains: () => false }, querySelectorAll: () => [] })
  const kasten = { isConnected: true, querySelector: () => null }
  const k = {
    location: { hostname: 'www.netflix.com', pathname: '/' },
    document: {
      hidden: false,
      documentElement: html,
      body: el(),
      createElement: el,
      querySelectorAll: (s) => (s === '.ak-box' ? [kasten] : []),
      addEventListener: (art, f) => art === 'visibilitychange' && hoerer.push(f),
    },
    window: { addEventListener() {}, navigation: { addEventListener() {} } },
    chrome: { storage: { local: { get: () => ({ then() {} }), set() {} }, onChanged: { addListener() {} } } },
    MutationObserver: Beobachter,
    requestAnimationFrame: (f) => (rahmen++, f(), 0),
  }
  vm.createContext(k)
  vm.runInContext(lies('box.js') + '\nakIconStarten()', k)
  const verbunden = () => beobachter.filter((b) => b.ziele.size).length
  pruefe('box.js sichtbar: drei Beobachter verbunden (Kasten, Kinder und Klasse von <html>)', beobachter.length === 3 && verbunden() === 3, [beobachter.length, verbunden()])
  k.document.hidden = true
  for (const f of hoerer) f()
  pruefe('box.js verdeckt: alle getrennt', verbunden() === 0, verbunden())
  const vorher = rahmen
  k.document.hidden = false
  for (const f of hoerer) f()
  pruefe('box.js zurück: alle verbunden, Stand sofort geprüft', verbunden() === 3 && rahmen === vorher + 1, [verbunden(), rahmen - vorher])
  kasten.isConnected = false
  k.document.hidden = true
  for (const f of hoerer) f()
  k.document.hidden = false
  for (const f of hoerer) f()
  pruefe('box.js: der abgehängte Kasten fällt heraus, beim nächsten Blick bekommt er einen neuen Beobachter', beobachter.length === 4, beobachter.length)
}

/* 3. netflix-stumm.js: verdeckt ohne Durchgang getrennt; mit Durchgang verbunden; endet er verdeckt, trennt der nächste Rückruf. */
{
  /* Feste Uhr: 17.12.2026, 19:00 Berlin. */
  const JETZT = 1_797_530_400_000
  const kontext = { Date: { now: () => JETZT } }
  kontext.globalThis = kontext
  vm.createContext(kontext)
  vm.runInContext(lies('netflix-stumm.js').replace(/globalThis\.akNetflixStummAmStart\(\)\s*$/, ''), kontext)
  const fall = (lauf) => {
    const hoerer = []
    const b = { verbunden: false, observe() { this.verbunden = true }, disconnect() { this.verbunden = false } }
    const werte = new Map(lauf ? [['ak-netflix-lauf', String(JETZT - 60_000)]] : [])
    const dokument = { hidden: false, documentElement: {}, addEventListener: (art, f) => art === 'visibilitychange' && hoerer.push(f) }
    const r = kontext.akNetflixStummStarten({
      fenster: { location: { pathname: '/watch/1' }, addEventListener() {} },
      dokument,
      speicher: { getItem: (x) => werte.get(x) ?? null },
      beobachter: b,
      takt: () => 1,
      taktStopp() {},
    })
    const verdecken = (v) => {
      dokument.hidden = v
      for (const f of hoerer) f()
    }
    return { b, r, verdecken, werte }
  }
  const ohne = fall(false)
  pruefe('stumm sichtbar ohne Durchgang: verbunden (Durchgang springt ohne Neuladen in den Player)', ohne.b.verbunden)
  ohne.verdecken(true)
  pruefe('stumm verdeckt ohne Durchgang: getrennt', !ohne.b.verbunden)
  ohne.verdecken(false)
  pruefe('stumm zurück: verbunden', ohne.b.verbunden)
  const mit = fall(true)
  mit.verdecken(true)
  pruefe('stumm verdeckt mit Durchgang: bleibt verbunden', mit.b.verbunden)
  mit.werte.clear()
  pruefe('stumm: Durchgang verdeckt beendet, ruht ab dem nächsten Rückruf', mit.r.ruht() === true && !mit.r.aktiv())
}
{
  const q = lies('netflix-stumm.js')
  pruefe('stumm: der Rückruf trennt, wenn der Beobachter ruht', /if \(lauf\.ruht\(\)\) return beobachter\.disconnect\(\)/.test(q))
}

/* 4. Gleicher Merker in Seitenwelt und Isolated World. */
{
  const melder = /const LAUF_SCHLUESSEL = '([^']+)'/.exec(lies('melder.js'))?.[1]
  const leser = /akMerkerDa\('([^']+)'\)/.exec(lies('leser.js'))?.[1]
  pruefe('leser.js liest den Netflix-Merker unter dem Namen aus melder.js', Boolean(melder) && leser === melder, [leser, melder])
  const amazon = /const PRIME_LAUF = '([^']+)'/.exec(amazonQuelltext())?.[1]
  const aleser = /akMerkerDa\('([^']+)'\)/.exec(lies('amazon-leser.js'))?.[1]
  pruefe('amazon-leser.js liest den Prime-Merker unter dem Namen aus amazon.js', Boolean(amazon) && aleser === amazon, [aleser, amazon])
}

/*
  5. Verdrahtung je Aufrufstelle (Quelltext): welche Takte für einen laufenden Durchgang auch verdeckt weiterlaufen. Das Verhalten
  von `auchVerdeckt` prüft Teil 1; hier nur, dass jede Stelle den richtigen Durchgang nennt und keine ihn verliert.
*/
{
  const stellen = [
    ['adn.js', 'globalThis.akSichtbarerTakt(pruefeAdresse, 1000)\n'],
    ['disney.js', 'globalThis.akSichtbarerTakt(pruefeAdresse, 1000, { auchVerdeckt: () => Boolean(globalThis.AK_DISNEY_DURCHGANG?.laeuft()) })'],
    ['disney-durchgang.js', 'globalThis.akSichtbarerTakt(lauf.takt, 5000, { auchVerdeckt: lauf.laeuft })'],
    ['melder.js', 'globalThis.akSichtbarerTakt(pfadPruefen, 1000, { auchVerdeckt: () => selbstAn || globalThis.akHandlaufDa() })'],
    ['melder.js', '}, 1000, { auchVerdeckt: () => selbstAn })'],
    ['netflix-profilwahl.js', "}, AK_PROFILWAHL_TAKT_MS, { auchVerdeckt: () => typeof selbstAn !== 'undefined' && selbstAn })"],
    ['leser.js', "globalThis.akSichtbarerTakt(melden, 250, { auchVerdeckt: () => globalThis.akMerkerDa('ak-netflix-lauf') || globalThis.akHandlaufDa() })"],
    ['amazon.js', 'globalThis.akSichtbarerTakt(adresseNeuPruefen, 150, { auchVerdeckt: () => IM_FRAME || Boolean(primeLaufLesen()) })'],
    ['amazon.js', 'if (!IM_FRAME) globalThis.akSichtbareKette(primeTakt, 500, { auchVerdeckt: () => Boolean(primeLaufLesen()) })'],
    ['amazon.js', 'if (IM_FRAME) globalThis.akSichtbareKette(primeTakt, 500, { auchVerdeckt: () => true })'],
    ['amazon-leser.js', "globalThis.akSichtbarerTakt(takt, 2000, { auchVerdeckt: () => window !== window.top || globalThis.akMerkerDa('ak-prime-lauf') })"],
  ]
  for (const [datei, aufruf] of stellen) pruefe(`${datei}: ${aufruf.trim().slice(0, 90)}`, lies(datei).includes(aufruf))
  const manifest = JSON.parse(lies('manifest.json'))
  for (const gruppe of manifest.content_scripts) {
    const nutzer = gruppe.js.findIndex((d) => d !== 'sichtbarer-takt.js' && /akSichtbare(rTakt|Kette)\(|akMerkerDa\(|akHandlauf(Da)?\(/.test(lies(d)))
    if (nutzer < 0) continue
    const helfer = gruppe.js.indexOf('sichtbarer-takt.js')
    pruefe(`Manifest: sichtbarer-takt.js vor ${gruppe.js[nutzer]} (${gruppe.world ?? 'ISOLATED'})`, helfer >= 0 && helfer < nutzer, [helfer, nutzer])
  }
}

void handlaufFaelle().then(() => {
  if (fehler.length) {
    console.error(`\n${fehler.length} Zusicherung(en) gerissen.`)
    process.exit(1)
  }
  console.log('\nAlle Zusicherungen zu Takten im verdeckten Tab halten.')
})
