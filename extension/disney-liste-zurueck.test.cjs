/**
 * Disney+: zurückgestellte Titel sind in der Liste keine Einträge (Daniel, 13.12.2026: „warum ist der zurückgestellte nicht
 * weggefiltert? … wie bei netflix“). Wie bei Netflix steht die Zahl „N zurückgestellt“ als Knopf in der Kopfzeile; erst der
 * Klick tauscht die Liste gegen die zurückgestellten Titel. Geprüft: die Auswahl (`akDisneyListe`) und die echte
 * `dialogOeffnen` aus `disney.js` (Zeilen und Umschalter).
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

const kontext = { JSON, Math, Date, Intl, globalThis: {} }
kontext.globalThis = kontext
vm.runInNewContext(lies('disney-durchgang.js'), kontext)

const JETZT = Date.parse('2026-12-13T17:00:00Z')
const titel = (n) => ({ url: `u${n}`, titel: `Titel ${n}`, offen: 1, staffeln: [{ offen: true, folgen: 12 }] })
const alle = [1, 2, 3, 4].map(titel)
const ruht = new Set(['u1']) /* Children of the Sea: zurückgestellt bis 20.12. */
const bisFuer = (url) => (ruht.has(url) ? JETZT + 7 * 86400000 : null)
const erledigt = (e) => e.url === 'u4'
const urls = (l) => (l ?? []).map((e) => e.url).join()

console.log('Disney+: Liste ohne Zurückgestellte\n')
pruefe('Auswahl ist vorhanden', typeof kontext.akDisneyListe === 'function')
const liste = (o) => kontext.akDisneyListe?.(alle, erledigt, bisFuer, o)
pruefe('Standard: offene Titel, weder zurückgestellt noch gemeldet', urls(liste({})) === 'u2,u3', urls(liste({})))
pruefe('„gemeldet zeigen“: Gemeldete dazu, Zurückgestellte weiter nicht', urls(liste({ erledigte: true })) === 'u2,u3,u4', urls(liste({ erledigte: true })))
pruefe('„zurückgestellt“ angeklickt: nur die Zurückgestellten', urls(liste({ zurueck: true })) === 'u1', urls(liste({ zurueck: true })))

/* Die echte dialogOeffnen aus disney.js. */
const quelle = lies('disney.js')
const von = quelle.indexOf('  function dialogOeffnen() {')
const bis = quelle.indexOf('\n  }\n', von)
const el = () => ({ style: {}, children: [], appendChild(k) { this.children.push(k); return k }, getBoundingClientRect: () => ({ top: 500 }) })
function dialogLauf(zurueckAn) {
  const zeilen = []
  const umschalter = []
  const seite = vm.createContext({
    globalThis: kontext,
    dialog: null,
    zeigeErledigte: false,
    zeigeZurueck: zurueckAn,
    window: { innerHeight: 900 },
    document: { createElement: el, body: el() },
    offeneEintraege: () => alle,
    istErledigt: erledigt,
    zurueckBis: bisFuer,
    disneyKasten: () => el(),
    durchgangKnopf: () => {},
    dialogUebernahmeHinweis: () => {},
    dialogUmschalter: (_kopf, ...rest) => umschalter.push(rest),
    dialogZeile: (e) => (zeilen.push(e.url), el()),
    dialogSchliessen: () => {},
  })
  vm.runInContext(`${quelle.slice(von, bis + 5)}\ndialogOeffnen()`, seite)
  return { zeilen, umschalter }
}
const normal = dialogLauf(false)
pruefe('Dialog: keine Zeile für den zurückgestellten Titel', normal.zeilen.join() === 'u2,u3', normal.zeilen)
pruefe('Dialog: der Umschalter bekommt die zurückgestellten Titel', urls(normal.umschalter[0]?.[1]) === 'u1', normal.umschalter[0])
const ansicht = dialogLauf(true)
pruefe('Ansicht „zurückgestellt“: nur der zurückgestellte Titel als Zeile', ansicht.zeilen.join() === 'u1', ansicht.zeilen)

console.log(fehler.length ? `\n${fehler.length} Prüfung(en) fehlgeschlagen.` : '\nAlle Prüfungen bestanden.')
process.exit(fehler.length ? 1 : 0)
