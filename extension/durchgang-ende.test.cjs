/**
 * Endkasten „Durchgang fertig" (`durchgang-ende.js`, 13.12.2026): Aufbau, Farbregel je Fall, Links statt Adressen,
 * Einklappen, Schließen und Platz im Kasten. Die Plattformen rufen ihn auf (`durchgang-ende-plattformen.test.cjs`).
 */
const vm = require('node:vm')
const { readFileSync } = require('node:fs')
const { miniDom } = require('./test-mini-dom.cjs')

const faelle = []
const pruefe = (name, ok, gefunden) => {
  faelle.push(ok)
  console.log(ok ? `  ✓ ${name}` : `  ✖ ${name} — ${JSON.stringify(gefunden)}`)
}

const speicher = new Map()
const k = vm.createContext({
  sessionStorage: { getItem: (s) => speicher.get(s) ?? null, setItem: (s, w) => speicher.set(s, String(w)) },
})
vm.runInContext(readFileSync(`${__dirname}/durchgang-ende.js`, 'utf8'), k)
const { akDurchgangEndeModell: modell, akDurchgangEndeText: text, akDurchgangEndeBauen: bauen, akDurchgangEndeZeigen: zeigen } = k

console.log('Farbregel')
const stufe = (d) => modell(d).stufe
pruefe('reguläres Ende ohne Offenes: grün', stufe({ fertig: true, grund: 'nichts mehr offen' }) === 'gut')
pruefe('reguläres Ende, nur Gemeldetes und Zurückgestelltes: grün', stufe({ fertig: true, gruppen: [{ art: 'gemeldet', eintraege: [{ titel: 'A' }] }, { art: 'zurueck', eintraege: [{ titel: 'B' }] }] }) === 'gut')
pruefe('etwas selbst prüfen: gelb', stufe({ fertig: true, gruppen: [{ art: 'pruefen', eintraege: [{ titel: 'A' }] }] }) === 'pruefen')
pruefe('übersprungen, bleibt offen: gelb', stufe({ fertig: true, gruppen: [{ art: 'uebersprungen', eintraege: [{ titel: 'A' }] }] }) === 'pruefen')
pruefe('Zahl mit Achtung > 0: gelb', stufe({ fertig: true, zahlen: [{ n: 2, wort: 'ohne Inhalt', achtung: true }] }) === 'pruefen')
pruefe('Zahl mit Achtung = 0: grün', stufe({ fertig: true, zahlen: [{ n: 0, wort: 'ohne Inhalt', achtung: true }] }) === 'gut')
pruefe('leere Gruppe zählt nicht: grün', stufe({ fertig: true, gruppen: [{ art: 'pruefen', eintraege: [] }] }) === 'gut')
for (const grund of ['von Hand', 'von Hand übernommen', 'abgebrochen', 'Tageslimit erreicht, weiter ab 02:00']) {
  pruefe(`Abbruch „${grund}“: neutral, kein Fehler`, stufe({ fertig: false, grund }) === 'neutral')
}
for (const grund of ['Störung E1', 'Fehler: x', 'kein Token in den Optionen', 'Server antwortet nicht, nächster Versuch 14:30', 'Schutz: zu viele Sprünge', 'Profilauswahl: nicht angemeldet']) {
  pruefe(`Abbruch „${grund}“: rot`, stufe({ fertig: false, grund }) === 'fehler')
}
pruefe('Fehlertext bei regulärem Ende: rot', stufe({ fertig: true, fehler: 'nichts gemessen' }) === 'fehler')
pruefe('Fehler schlägt „selbst prüfen“', stufe({ fertig: true, fehler: 'x', gruppen: [{ art: 'pruefen', eintraege: [{ titel: 'A' }] }] }) === 'fehler')
pruefe('von Hand mit „selbst prüfen“: gelb', stufe({ fertig: false, grund: 'von Hand', gruppen: [{ art: 'pruefen', eintraege: [{ titel: 'A' }] }] }) === 'pruefen')

console.log('Aufbau')
const daten = {
  fertig: true,
  grund: 'nichts mehr offen',
  zahlen: [{ n: 47, wort: 'Titel' }, { n: 95, wort: 'Seiten gemeldet' }],
  gruppen: [
    { art: 'gemeldet', eintraege: [{ titel: 'G', url: 'https://x/g' }] },
    { art: 'pruefen', eintraege: [{ titel: 'Naruto', url: 'https://www.amazon.de/gp/video/detail/B1', grund: 'Knopf blieb bei: 75 Folgen' }, { titel: 'Böse', url: 'javascript:alert(1)' }] },
    { art: 'zurueck', eintraege: [{ titel: 'Z' }] },
  ],
  hinweis: '2 Suchaufträge von Hand',
}
const m = modell(daten)
pruefe('Kopf ohne Grund bei regulärem Ende', m.kopf === 'Durchgang fertig' && m.grund === null)
pruefe('Abbruch: Kopf „abgebrochen“ und Grund', modell({ fertig: false, grund: 'von Hand' }).kopf === 'Durchgang abgebrochen' && modell({ fertig: false, grund: 'von Hand' }).grund === 'von Hand')
pruefe('Gruppen in fester Reihenfolge: selbst prüfen, zurückgestellt, gemeldet', m.gruppen.map((g) => g.art).join() === 'pruefen,zurueck,gemeldet', m.gruppen.map((g) => g.art))
pruefe('Zwei Gruppen derselben Art werden eine', modell({ fertig: true, gruppen: [{ art: 'gemeldet', eintraege: [{ titel: 'A' }] }, { art: 'gemeldet', eintraege: [{ titel: 'B' }] }] }).gruppen[0].eintraege.length === 2)
const t = text(daten)
pruefe('Text: Kopf, Zahlen, Gruppe mit Anzahl, Eintrag mit Grund', t.startsWith('Durchgang fertig\n47 Titel · 95 Seiten gemeldet\nselbst prüfen (2):\n• Naruto – Knopf blieb bei: 75 Folgen'), t)
pruefe('Text: keine rohe Adresse', !/https?:\/\//.test(t), t)

const doc = miniDom()
const zu = []
const kasten = bauen(doc, daten, () => zu.push(1))
pruefe('Kasten: Klassen für Stufe gelb', kasten.className === 'ak-ende ak-ende-pruefen', kasten.className)
pruefe('Kasten: role=status mit Beschriftung', kasten.getAttribute('role') === 'status' && kasten.getAttribute('aria-label') === 'Ergebnis des Durchgangs')
pruefe('Kasten: Kopfzeile mit Zeichen (verborgen), Titel, Schließen', kasten.querySelector('.ak-ende-titel').textContent === 'Durchgang fertig' && kasten.querySelector('.ak-ende-zeichen').getAttribute('aria-hidden') === 'true' && kasten.querySelector('.ak-ende-zu').getAttribute('aria-label') === 'Bericht schließen')
pruefe('Kasten: Zahlen als Liste', kasten.querySelectorAll('.ak-ende-zahl').map((z) => z.textContent).join('|') === '47 Titel|95 Seiten gemeldet')
const gruppen = kasten.querySelectorAll('.ak-ende-gruppe')
pruefe('Kasten: drei Gruppen als <details>, „selbst prüfen“ offen, die anderen zu', gruppen.length === 3 && gruppen.every((g) => g.tagName === 'DETAILS') && gruppen[0].open === true && gruppen[1].open === false && gruppen[2].open === false)
pruefe('Kasten: Gruppenkopf nennt die Anzahl', gruppen[0].querySelector('.ak-ende-gruppenkopf').textContent === 'selbst prüfen2')
const namen = kasten.querySelectorAll('.ak-ende-name')
pruefe('Titel mit https-Adresse ist ein Link in neuem Tab', namen[0].tagName === 'A' && namen[0].href === 'https://www.amazon.de/gp/video/detail/B1' && namen[0].target === '_blank' && namen[0].rel === 'noopener' && namen[0].textContent === 'Naruto')
pruefe('Titel mit fremdem Schema bleibt Text', namen[1].tagName === 'SPAN' && namen[1].href === undefined)
pruefe('Grund steht unter dem Titel', kasten.querySelector('.ak-ende-warum').textContent === 'Knopf blieb bei: 75 Folgen')
pruefe('Hinweis steht am Ende', kasten.kinder.at(-1).className === 'ak-ende-hinweis')
const lang = bauen(doc, { fertig: true, gruppen: [{ art: 'pruefen', eintraege: Array.from({ length: 13 }, (_, i) => ({ titel: `T${i}` })) }] }, () => {})
pruefe('Über 12 Einträge bleibt auch „selbst prüfen“ zu', lang.querySelector('.ak-ende-gruppe').open === false)
kasten.querySelector('.ak-ende-zu').klick()
pruefe('Schließen ruft den Rückruf', zu.length === 1)
const rot = bauen(doc, { fertig: false, grund: 'Störung E1', fehler: 'nichts gemessen' }, () => {})
pruefe('Fehler: rot, Grund- und Fehlerzeile', rot.className === 'ak-ende ak-ende-fehler' && rot.querySelector('.ak-ende-grund').textContent === 'Störung E1' && rot.querySelector('.ak-ende-meldung').textContent === 'nichts gemessen')

console.log('Platz im Kasten')
const box = doc.createElement('div')
for (const kl of ['ak-z-titel', 'ak-z-inhalt', 'ak-z-melden', 'ak-such-fuss']) {
  const z = doc.createElement('div')
  z.className = kl
  box.appendChild(z)
}
zeigen(box, daten)
const platz = box.querySelector('.ak-z-ende')
pruefe('Platz entsteht vor der Fußzeile', box.kinder.map((x) => x.className).join() === 'ak-z-titel,ak-z-inhalt,ak-z-melden,ak-z-ende,ak-such-fuss')
const erster = platz.firstChild
zeigen(box, daten)
pruefe('Gleicher Inhalt baut nicht neu (Gruppen bleiben, wie sie aufgeklappt sind)', platz.firstChild === erster)
zeigen(box, { ...daten, hinweis: 'neu' })
pruefe('Neuer Inhalt ersetzt den Kasten', platz.firstChild !== erster && platz.kinder.length === 1)
platz.firstChild.querySelector('.ak-ende-zu').klick()
pruefe('Schließen leert den Platz', platz.kinder.length === 0)
zeigen(box, { ...daten, hinweis: 'neu' })
pruefe('Derselbe Bericht bleibt nach dem Schließen zu', platz.kinder.length === 0)
zeigen(box, { ...daten, hinweis: 'anderer' })
pruefe('Ein neuer Bericht erscheint wieder', platz.kinder.length === 1)
zeigen(box, null)
pruefe('null leert den Platz', platz.kinder.length === 0)
zeigen(null, daten)
pruefe('Ohne Kasten kein Absturz', true)

const rotZahl = faelle.filter((x) => !x).length
console.log(rotZahl ? `\n${rotZahl} von ${faelle.length} rot` : `\nAlle ${faelle.length} grün`)
process.exit(rotZahl ? 1 : 0)
