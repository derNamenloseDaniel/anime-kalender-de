/**
 * **„Erinnern“ ohne Datum bei einem Titel, den wir als abrufbar führen, ist ein Abgang** (Daniel, 21.12.2026, F181).
 *
 * Anlass: Sonic X: The Metarex Saga (`/title/81172267`) war seit 30.11.2024 nicht mehr bei Netflix, die Seite zeigt nur „Erinnern“; der Durchgang stellte
 * ihn 7 Tage zurück, der Weg blieb auf der Seite. Jetzt melden Knopf und Durchgang „nicht abrufbar“ — aber nur, wenn die Liste (`kommtAm`) den Titel als
 * abrufbar führt; angekündigt (Termin in der Zukunft) oder unbekannt bleibt die Zurückstellung, mit Datum bleibt alles wie bisher.
 */
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const vm = require('node:vm')

const fehler = []
const pruefe = (name, bedingung, gefunden) => {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — ${JSON.stringify(gefunden)}`}`)
}
const lies = (datei) => readFileSync(resolve(__dirname, datei), 'utf8')

console.log('Netflix: „Erinnern“ ohne Datum — Abgang oder Ankündigung')

const kontext = { globalThis: null }
kontext.globalThis = kontext
vm.createContext(kontext)
vm.runInContext(lies('netflix-erinnern.js'), kontext)
vm.runInContext(lies('netflix-durchgang-steuerung.js'), kontext)

/* ---- Wer ist „abrufbar“? Die Liste (`kommtAm`) und der Tag von heute (Berlin). ---- */
const HEUTE = Date.parse('2026-12-21T10:00:00Z')
const liste = {
  81172267: { titel: 'Sonic X: The Metarex Saga', kommtAm: null },
  80107103: { titel: 'One Piece', kommtAm: '2027-02-04' },
  70177034: { titel: 'Yu-Gi-Oh!', kommtAm: '2026-10-20' },
  70205010: { titel: 'Heute', kommtAm: '2026-12-21' },
  70155614: { titel: 'Ohne Merkmal' },
}
const abrufbar = (id) => kontext.akNetflixAbrufbar?.(liste, id, HEUTE)
pruefe('abrufbar: kommtAm null (kein Termin bei uns)', abrufbar('81172267') === true, abrufbar('81172267'))
pruefe('angekündigt: Termin in der Zukunft', abrufbar('80107103') === false, abrufbar('80107103'))
pruefe('abrufbar: Termin liegt in der Vergangenheit', abrufbar('70177034') === true, abrufbar('70177034'))
pruefe('abrufbar: Termin ist heute', abrufbar('70205010') === true, abrufbar('70205010'))
pruefe('Merkmal fehlt (kein kommtAm): nicht abrufbar, nie raten', abrufbar('70155614') === false, abrufbar('70155614'))
pruefe('Titel nicht in der Liste: nicht abrufbar', abrufbar('1') === false, abrufbar('1'))
pruefe('Berliner Tag zählt: 21.12. 23:30 UTC ist schon der 22.', kontext.akNetflixAbrufbar?.({ 1: { kommtAm: '2026-12-22' } }, '1', Date.parse('2026-12-21T23:30:00Z')) === true)

/* ---- Der Melde-Knopf ---- */
const knopf = (termin, zurueck, ab) => kontext.akNetflixErinnernKnopf(termin, zurueck, ab)
let k = knopf(null, null, true)
pruefe('Knopf ohne Datum, abrufbar: „Nicht abrufbar — melden“, aktiv', k.text === 'Nicht abrufbar — melden' && k.klasse === 'ak-nein' && k.aktiv === true, k)
k = knopf(null, { grund: 'Erinnern-Knopf ohne Datum', bis: Date.parse('2026-12-28T00:00:00Z') }, true)
pruefe('… auch wenn er schon zurückgestellt ist (Abgang gewinnt)', k.text === 'Nicht abrufbar — melden' && k.aktiv === true, k)
k = knopf(null, null, false)
pruefe('Knopf ohne Datum, angekündigt: bleibt „Zurückstellen“', /^Zurückstellen/.test(k.text) && k.aktiv === true, k)
k = knopf(null, null)
pruefe('Knopf ohne Datum, Merkmal fehlt (kein dritter Wert): „Zurückstellen“', /^Zurückstellen/.test(k.text), k)
k = knopf('10. Dezember', null, true)
pruefe('Knopf mit Datum, abrufbar: weiter „ab <Termin>“ melden', k.text === 'Noch nicht da — „ab 10. Dezember" melden', k)

/* ---- Notiz der Meldung ---- */
const notiz = (d, a) => kontext.akNetflixErinnernNotiz?.(d, a)
pruefe('Notiz ohne Datum, abrufbar: Grund des Abgangs', notiz(null, true) === 'Erinnern ohne Datum, bei uns abrufbar: Abgang', notiz(null, true))
pruefe('Notiz mit Datum: wie bisher', notiz('19. November', true) === 'Noch nicht abrufbar — Netflix nennt „19. November"', notiz('19. November', true))

/* ---- Der Durchgang (`listeWartenSchritt`) ---- */
const seite = { pfad: '/title/81172267', suche: '', titel: 'Sonic X – Netflix', folgenElemente: 0, dialoge: { anzahl: 1, anfang: 'Erinnern\n\nSonic und seine Freunde' } }
const ID = '81172267'
function takt({ ab, geladen = true, datum = null, urteil = true }) {
  const w = { uebersprungen: new Map(), weiter: 0, laden: 0, urteile: [] }
  const tun = {
    spur() {},
    uebersprungen: w.uebersprungen,
    weiter: () => w.weiter++,
    vollLaden: { versucht: () => geladen, laden: () => w.laden++ },
    bremse: { ok() {}, stoerung() {} },
    nichtDa: urteil ? { urteil: (id, grund) => (w.urteile.push([id, grund]), Promise.resolve(true)) } : undefined,
  }
  const o = { seite: ID, reihe: ID, erinnern: true, abrufbar: ab, datum: () => datum, durchlauf: { folgen: [] }, jetzt: 1_000_400, frist: 20000, merkmale: () => seite }
  kontext.akNetflixListeWarten({ seite: ID, seit: 1_000_000 }, o, tun)
  return w
}
let w = takt({ ab: true })
pruefe('abrufbar + ohne Datum: Urteil „nicht abrufbar“ mit Grund, Durchgang geht weiter', w.urteile.length === 1 && w.urteile[0][0] === ID && w.urteile[0][1] === 'Erinnern ohne Datum, bei uns abrufbar: Abgang' && w.weiter === 1, w)
pruefe('… und stellt ihn nicht zurück', w.uebersprungen.size === 0, w)
w = takt({ ab: false })
pruefe('angekündigt + ohne Datum: zurückgestellt, kein Urteil', w.urteile.length === 0 && w.uebersprungen.get(ID) === 'Erinnern-Knopf ohne Datum' && w.weiter === 1, w)
w = takt({ ab: undefined })
pruefe('Merkmal fehlt + ohne Datum: zurückgestellt, kein Urteil', w.urteile.length === 0 && w.uebersprungen.get(ID) === 'Erinnern-Knopf ohne Datum', w)
w = takt({ ab: true, datum: '19. November' })
pruefe('mit Datum (auch abrufbar): wie heute, Zurückstellung mit Datum, kein Urteil', w.urteile.length === 0 && w.uebersprungen.get(ID) === 'Erinnern-Knopf mit Datum (19.11.)', w)
w = takt({ ab: true, geladen: false })
pruefe('Billboard-Absicherung bleibt davor: erst voll laden, noch kein Urteil', w.laden === 1 && w.urteile.length === 0 && w.weiter === 0, w)
w = takt({ ab: true, urteil: false })
pruefe('ohne Urteilsweg (kein `nichtDa`): zurückgestellt wie heute', w.uebersprungen.get(ID) === 'Erinnern-Knopf ohne Datum' && w.weiter === 1, w)

/* ---- Verdrahtung in `melder.js` ---- */
const melder = lies('melder.js')
pruefe('melder.js: Knopf bekommt „abrufbar“', /akNetflixErinnernKnopf\([^\n]*akNetflixAbrufbar\(/.test(melder))
pruefe('melder.js: „Erinnern“ ohne Datum geht nur zurück, wenn der Titel nicht abrufbar ist', /ohneFolge && !erscheinungsdatum\(\) && !akNetflixAbrufbar\(/.test(melder))
pruefe('melder.js: Durchgang bekommt `abrufbar`', /erinnern: keineFolgeVorhanden\(\), abrufbar: akNetflixAbrufbar\(/.test(melder))
pruefe('melder.js: Durchgang bekommt den Urteilsweg `nichtDa`', /akNetflixListeWarten\(selbstWartet, ort, \{[^}]*nichtDa: nichtDaTun/.test(melder))
pruefe('melder.js: Notiz kommt aus `akNetflixErinnernNotiz`', /akNetflixErinnernNotiz\(/.test(melder))

if (fehler.length) {
  console.log(`\n${fehler.length} Prüfung(en) fehlgeschlagen`)
  process.exit(1)
}
console.log('\nalles ok')
