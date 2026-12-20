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

/* Die echte dialogOeffnen aus disney-dialog.js. */
const quelle = lies('disney-dialog.js')
const von = quelle.indexOf('  function dialogOeffnen() {')
const bis = quelle.indexOf('\n  }\n', von)
const el = () => ({ style: {}, children: [], appendChild(k) { this.children.push(k); return k }, getBoundingClientRect: () => ({ top: 500 }) })
function dialogLauf(zurueckAn, zurueckFn = bisFuer) {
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
    zurueckBis: zurueckFn,
    disneyKasten: () => el(),
    durchgangKnopf: () => {},
    dialogUebernahmeHinweis: () => {},
    dialogUmschalter: (_kopf, ...rest) => umschalter.push(rest),
    dialogZeile: (e) => (zeilen.push(e.url), el()),
    dialogSchliessen: () => {},
  })
  vm.runInContext(`${quelle.slice(von, bis + 5)}\ndialogOeffnen()`, seite)
  return { zeilen, umschalter, zeigeZurueck: seite.zeigeZurueck }
}
const normal = dialogLauf(false)
pruefe('Dialog: keine Zeile für den zurückgestellten Titel', normal.zeilen.join() === 'u2,u3', normal.zeilen)
pruefe('Dialog: der Umschalter bekommt die zurückgestellten Titel', urls(normal.umschalter[0]?.[1]) === 'u1', normal.umschalter[0])
const ansicht = dialogLauf(true)
pruefe('Ansicht „zurückgestellt“: nur der zurückgestellte Titel als Zeile', ansicht.zeilen.join() === 'u1', ansicht.zeilen)

/* Der echte Umschalter (`dialogUmschalter` aus disney-dialog.js, `akDisneyUmschalter` aus disney-durchgang.js): Beschriftung, Klick, Neuzeichnen. */
const uVon = quelle.indexOf('  function dialogUmschalter(')
const uBis = quelle.indexOf('\n  }\n', uVon)
function umschalterLauf(zurueckAn, ruhende, gemeldete = []) {
  const knoepfe = []
  const ablauf = []
  const s = vm.createContext({
    globalThis: kontext,
    document: { createElement: el },
    dialogSchliessen: () => ablauf.push('zu'),
    dialogOeffnen: () => ablauf.push('auf'),
    kopf: { appendChild: (k) => knoepfe.push(k) },
    ruhende,
    gemeldete,
  })
  vm.runInContext(`let zeigeErledigte = false\nlet zeigeZurueck = ${zurueckAn}\n${quelle.slice(uVon, uBis + 5)}\ndialogUmschalter(kopf, gemeldete, ruhende)`, s)
  return { knoepfe, ablauf, zeigeZurueck: () => vm.runInContext('zeigeZurueck', s) }
}
const aus = umschalterLauf(false, [{ url: 'u1' }])
pruefe('Umschalter: ein Knopf „1 zurückgestellt zeigen“', aus.knoepfe.length === 1 && aus.knoepfe[0].textContent === '1 zurückgestellt zeigen', aus.knoepfe.map((k) => k.textContent))
aus.knoepfe[0].onclick()
pruefe('Umschalter: Klick schaltet die Ansicht ein und zeichnet neu (zu, auf)', aus.zeigeZurueck() === true && aus.ablauf.join() === 'zu,auf', { z: aus.zeigeZurueck(), a: aus.ablauf })
const an = umschalterLauf(true, [{ url: 'u1' }])
pruefe('Umschalter: in der Ansicht heißt der Knopf „ausblenden“', an.knoepfe[0]?.textContent === '1 zurückgestellt ausblenden', an.knoepfe.map((k) => k.textContent))
an.knoepfe[0].onclick()
pruefe('Umschalter: zweiter Klick schaltet zurück', an.zeigeZurueck() === false && an.ablauf.join() === 'zu,auf', an.ablauf)
pruefe('Umschalter: ohne Zurückgestellte kein Knopf', umschalterLauf(false, []).knoepfe.length === 0)
const beide = umschalterLauf(false, [{ url: 'u1' }], [{ url: 'u4' }])
pruefe('Umschalter: Gemeldete und Zurückgestellte haben je einen Knopf', beide.knoepfe.map((k) => k.textContent).join() === '1 gemeldet zeigen,1 zurückgestellt zeigen', beide.knoepfe.map((k) => k.textContent))

/* Rückfall: die Ansicht „zurückgestellt“ ohne Zurückgestellte (alle abgelaufen) zeigt wieder die normale Liste. */
const leer = dialogLauf(true, () => null)
pruefe('Rückfall: ohne Zurückgestellte steht die normale Liste da, die Ansicht ist aus', leer.zeilen.join() === 'u1,u2,u3' && leer.zeigeZurueck === false, { z: leer.zeilen, an: leer.zeigeZurueck })
pruefe('Ansicht „zurückgestellt“: kein „gemeldet“-Knopf, der dort nichts ändert', ansicht.umschalter[0]?.[0]?.length === 0, ansicht.umschalter[0])

console.log(fehler.length ? `\n${fehler.length} Prüfung(en) fehlgeschlagen.` : '\nAlle Prüfungen bestanden.')
process.exit(fehler.length ? 1 : 0)
