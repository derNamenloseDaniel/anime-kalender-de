/**
 * Disney+: Der Knopf zählt Gemeldete nicht als offen und zieht mit dem Kasten nach (Daniel, 05.12.2026, 07:49 und 07:51).
 *
 * Auf der Titelseite stand im Kasten „1 Titel zu prüfen“ (später „Alles gemeldet“), am Knopf „2 offen“ (später „1 offen“):
 * Beide rechnen mit `akDisneyZaehlung` und `istErledigt`, der Knopf wurde aber nach einem lokal vermerkten Ergebnis
 * (Staffel-„nein“, Durchgang „schon gemeldet“, Meldung) nicht neu gezeichnet. Geprüft wird die echte `zeigeUebersicht`, die
 * echte Kopfzeile von `dialogOeffnen` und die echte Verdrahtung der Ereignisse aus `disney.js` (Kulisse mit festem Zustand).
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')

const lies = (n) => readFileSync(`${__dirname}/${n}`, 'utf8')
const fehler = []
function pruefe(name, ok, gefunden) {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const quelle = lies('disney.js')
const JETZT = Date.parse('2026-12-05T07:00:00Z')
const kontext = { JSON, Math, Date, Intl, globalThis: {} }
kontext.globalThis = kontext
vm.runInNewContext(lies('disney-durchgang.js'), kontext)

const titel = (n) => ({ id: `id${n}`, url: `https://www.disneyplus.com/browse/entity-${n}`, titel: `Titel ${n}`, offen: 1, staffeln: [{ offen: true, folgen: 12 }] })
const alle = [titel(1), titel(2)]

/** Baut eine Seite aus den echten Funktionen; `gemeldet` ist der veränderliche Zustand, `istErledigt` liest ihn wie die Seite. */
function seite() {
  const gemeldet = new Set()
  const hoerer = {}
  const knopf = { textContent: '', className: '', isConnected: true }
  const element = () => ({ style: {}, appendChild() {}, getBoundingClientRect: () => ({ top: 500 }) })
  let zahlAmKnopf = null
  const ctx = vm.createContext({
    globalThis: kontext,
    Date: class extends Date {
      static now() {
        return JETZT
      }
    },
    Math,
    window: { innerHeight: 800 },
    localStorage: { getItem: () => '{}' },
    offeneEintraege: () => alle,
    istErledigt: (e) => gemeldet.has(e.id),
    akZaehler: (_, zahl) => ((zahlAmKnopf = zahl), zahl),
    disneyKasten: element,
    disneyDebugZeile: () => {},
    document: { createElement: element, dispatchEvent: (ev) => (hoerer.letzte = ev.type) },
    CustomEvent: class {
      constructor(type, init) {
        this.type = type
        this.detail = init?.detail
      }
    },
    durchgangKnopf: () => {},
    uebersichtKnopf: knopf,
  })
  const zurueckBisZeile = quelle.split('\n').find((z) => z.startsWith('  const zurueckBis = '))
  const uVon = quelle.indexOf('  function zeigeUebersicht() {')
  const uBis = quelle.indexOf('\n  }\n', uVon) + 5
  /* `dialogOeffnen` steht in `disney-dialog.js`. */
  const dQuelle = lies('disney-dialog.js')
  const dVon = dQuelle.indexOf('  function dialogOeffnen() {')
  const dEnde = 'durchgangKnopf(kopf, zaehlung.offen)'
  const dBis = dQuelle.indexOf(dEnde, dVon) + dEnde.length
  const signalZeile = quelle.split('\n').find((z) => z.startsWith('  const signal = '))
  pruefe('Seite: disney.js zeichnet nach jedem Seitenergebnis (signal) den Knopf neu', Boolean(signalZeile) && /zeigeUebersicht\(\)/.test(signalZeile))
  vm.runInContext(
    `let dialog = null\nlet zeigeErledigte = false\nlet zeigeZurueck = false\n${zurueckBisZeile}\n${quelle.slice(uVon, uBis)}\n${dQuelle.slice(dVon, dBis)}\n return titelzeile.textContent }\n${signalZeile ?? ''}`,
    ctx,
  )
  return {
    gemeldet,
    knopf: () => knopf.textContent,
    kasten: () => vm.runInContext('dialog = null\ndialogOeffnen()', ctx),
    zahlAmKnopf: () => zahlAmKnopf,
    zeichneErst: () => vm.runInContext('zeigeUebersicht()', ctx),
    /** Wie `signal` der Seite: sendet das Ereignis und zeichnet den Knopf neu; liefert den Namen des gesendeten Ereignisses. */
    ereignis: (art) => (vm.runInContext(`signal('${art}', {})`, ctx), hoerer.letzte),
  }
}

console.log('Disney+: Gemeldete zählen nicht als offen, Knopf und Kasten zählen gleich\n')

const s = seite()
s.zeichneErst()
pruefe('0 gemeldet: Knopf „2 offen“, Kasten „2 Titel zu prüfen“', s.knopf() === 'Anime-Kalender: 2 offen' && s.kasten() === '2 Titel zu prüfen', [s.knopf(), s.kasten()])

s.gemeldet.add('id1')
s.ereignis('geprueft')
pruefe('1 von 2 gemeldet: Knopf „1 offen“, Kasten „1 Titel zu prüfen“', s.knopf() === 'Anime-Kalender: 1 offen' && s.kasten() === '1 Titel zu prüfen', [s.knopf(), s.kasten()])

s.gemeldet.add('id2')
s.ereignis('gemeldet')
pruefe('beide gemeldet: Knopf „Anime-Kalender ✓“, Kasten „Alles gemeldet“', s.knopf() === 'Anime-Kalender ✓' && s.kasten() === 'Alles gemeldet', [s.knopf(), s.kasten()])
pruefe('beide gemeldet: die Zahl am Kasten-Icon ist 0 (Badge „✓“)', s.zahlAmKnopf() === 0, s.zahlAmKnopf())

/* Daniels Fall 07:51: Der Durchgang meldet den letzten Titel, der Knopf darf nicht bei „1 offen“ hängen bleiben. */
const d = seite()
d.zeichneErst()
d.gemeldet.add('id1')
d.gemeldet.add('id2')
pruefe('ohne Ereignis bliebe der Knopf stehen (Belegt die Verdrahtung: der Test misst das Nachziehen)', d.knopf() === 'Anime-Kalender: 2 offen', d.knopf())
pruefe('signal sendet das Ereignis weiterhin', d.ereignis('gemeldet') === 'ak-disney-gemeldet')
pruefe('nach dem Ereignis stimmt der Knopf mit dem Kasten überein', d.knopf() === 'Anime-Kalender ✓' && d.kasten() === 'Alles gemeldet', [d.knopf(), d.kasten()])

/* Das lokal vermerkte „nein“ (Staffel nicht auf Disney+) zieht den Knopf noch vor dem Prüfen nach. */
const nach = quelle.indexOf('akDisneyFehlendeBeantworten(eintrag')
const zeile = quelle.indexOf('.finally(zeigeUebersicht)', nach)
const naechste = quelle.indexOf('const offeneDa', nach)
pruefe('vielleichtPruefen: nach dem „nein“ wird der Knopf neu gezeichnet', nach > 0 && zeile > nach && zeile < naechste)

if (fehler.length) {
  console.error(`\n${fehler.length} Zusicherung(en) gerissen.`)
  process.exit(1)
}
console.log('\nDisney+: Knopf und Kasten zählen Gemeldete gleich.')
