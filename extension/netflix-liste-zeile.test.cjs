/**
 * Netflix-Prüfliste: eine Zeile je Titel (`netflix-liste-zeile.js`, aus `dialogOeffnen()` herausgelöst).
 * Die Abhängigkeiten `d` sind Attrappen mit festen Antworten; geprüft wird, was die Zeile daraus baut: Verweise, Film-Marke,
 * Pillen je Staffel (gemeldet, offen, erneut), das ✕ nur bei aufgelöster Kennung, „nichts da?“ samt Zweistufigkeit, Klassen.
 */
const { readFileSync } = require('node:fs')
const { resolve } = require('node:path')
const vm = require('node:vm')
const { baueUmgebung, alleElemente } = require('./test-melder-sandkasten.cjs')

const fehler = []
const pruefe = (name, bedingung, gefunden) => {
  if (bedingung) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const { umgebung } = baueUmgebung('/title/1')
const timer = []
umgebung.setTimeout = (fn, ms) => timer.push({ fn, ms })
vm.runInContext(readFileSync(resolve(__dirname, 'netflix-liste-zeile.js'), 'utf8'), vm.createContext(umgebung))

/** Attrappen mit Protokoll: jede Abhängigkeit schreibt ihren Aufruf mit. */
function abhaengigkeiten({ zustand = () => ({ zustand: 'melden' }), titelId = () => 501, tot = false, abgehakt = false, zurueck = false } = {}) {
  const log = []
  const d = {
    klick: (el, fn) => log.push({ klick: el.className, fn }),
    schreiben: (o) => log.push({ schreiben: o }),
    tab: 'tab-A',
    staffelnVon: (id, e) => e.staffeln,
    kuerzelErledigt: (id, k) => k === 'Film 2',
    folgeZustand: (id, st, n) => zustand(st, n),
    zustandZeilen: (zs) => [`${zs.length} Folgen`],
    alsBereiche: (ns) => [ns.join('+')],
    titelIdFuer: (id, nr) => titelId(nr),
    staffelWegMelden: async (id, st, tid, titel) => (log.push({ weg: [id, st.nr, tid, titel] }), { ok: true, text: '' }),
    totMelden: async (id, titel) => (log.push({ tot: [id, titel] }), { ok: true, text: '' }),
    totGilt: () => tot,
    fertig: () => abgehakt,
    zurueckgestellt: () => zurueck,
  }
  return { d, log }
}

const bauen = (d, id, eintrag) => umgebung.akNetflixListeZeile.zeile(d, id, eintrag)
const mit = (zeile, klasse) => alleElemente(zeile).filter((el) => String(el.className).split(/\s+/).includes(klasse))
const staffel = (nr, folgen, extra = {}) => ({ nr, folgen, film: false, offen: true, ...extra })

console.log('Netflix-Prüfliste: Zeile je Titel\n')

{
  const { d, log } = abhaengigkeiten()
  const zeile = bauen(d, '70302573', { titel: 'Sword Art Online', asId: '5000', staffeln: [staffel(1, 3), staffel(2, 2)] })
  const titel = mit(zeile, 'ak-titel')[0]
  pruefe('Zeile: Suchtext ist der kleingeschriebene Titel', zeile.dataset.suchtext === 'sword art online', zeile.dataset.suchtext)
  pruefe('Titel-Verweis führt auf die Titelseite, nicht den Player', titel.href === 'https://www.netflix.com/title/70302573' && titel.textContent === 'Sword Art Online', titel.href)
  pruefe('aniSearch-Verweis mit Kennung, im neuen Tab', mit(zeile, 'ak-quelle')[0]?.href === 'https://www.anisearch.de/anime/5000/episodes' && mit(zeile, 'ak-quelle')[0].target === '_blank')
  pruefe('zwei Staffeln: zwei Pillen mit „S1“ und „S2“', mit(zeile, 'ak-st').map((n) => n.textContent).join() === 'S1,S2', mit(zeile, 'ak-st').map((n) => n.textContent))
  pruefe('Pille nennt die offenen Folgen als Bereich („E1+2+3“)', alleElemente(zeile).some((el) => el.textContent === 'E1+2+3'))
  pruefe('✕ je Staffel, weil die Kennung aufgelöst ist und Folgen offen sind', mit(zeile, 'ak-staffel-weg').length === 2)
  let geklickt = 0
  titel.click = () => geklickt++
  const klickZeile = log.find((l) => l.klick === 'ak-zeile').fn
  klickZeile({ target: { closest: (sel) => (sel === 'a, button' ? {} : null) } })
  pruefe('Klick auf einen Knopf der Zeile öffnet den Titel nicht', geklickt === 0)
  klickZeile({ target: { closest: (sel) => (sel === 'a, button' ? null : {}) } })
  pruefe('Klick auf die freie Zeile öffnet den Titel', geklickt === 1)
  const klickTitel = log.find((l) => l.klick === 'ak-titel')
  klickTitel.fn()
  pruefe('Klick auf den Titel merkt Auftrag und Tab', JSON.stringify(log.find((l) => l.schreiben)?.schreiben?.zuletztGeoeffnet) === JSON.stringify({ id: '70302573', zeit: log.find((l) => l.schreiben).schreiben.zuletztGeoeffnet.zeit, tab: 'tab-A' }), log.find((l) => l.schreiben))
  pruefe('ohne Meldung: „nichts da?“ offen, Zeile weder abgehakt noch zurückgestellt', mit(zeile, 'ak-tot')[0].textContent === 'nichts da?' && !zeile.classList.contains('ak-abgehakt') && !zeile.classList.contains('ak-zurueck'))
}
{
  const { d } = abhaengigkeiten({ titelId: () => null })
  const zeile = bauen(d, '1', { titel: 'A', staffeln: [staffel(1, 3), staffel(2, 2)] })
  pruefe('ohne aufgelöste Kennung kein ✕', mit(zeile, 'ak-staffel-weg').length === 0)
}
{
  const { d } = abhaengigkeiten()
  const eine = bauen(d, '1', { titel: 'Eine', staffeln: [staffel(1, 3)] })
  pruefe('eine Staffel: weder Nummer noch ✕', mit(eine, 'ak-st').length === 0 && mit(eine, 'ak-staffel-weg').length === 0)
  const fertig = bauen(abhaengigkeiten({ zustand: () => ({ zustand: 'gemeldet' }) }).d, '1', { titel: 'Fertig', staffeln: [staffel(1, 3), staffel(2, 2)] })
  pruefe('alles gemeldet: Häkchen-Bereich, Pille „fertig“, kein ✕', alleElemente(fertig).some((el) => el.className === 'ak-durch' && el.textContent === '✓ E1+2+3') && mit(fertig, 'ak-staffel-weg').length === 0)
  pruefe('Pille: „fertig“ nur ohne offene Folgen', alleElemente(fertig).filter((el) => el.className === 'ak-folge ak-fertig' && el.kinder?.length).length === 2 && alleElemente(eine).filter((el) => el.className === 'ak-folge ak-fertig' && el.kinder?.length).length === 0)
  const erneut = bauen(abhaengigkeiten({ zustand: (st) => ({ zustand: st === 1 ? 'erneut' : 'melden' }) }).d, '1', { titel: 'Erneut', staffeln: [staffel(1, 3), staffel(2, 2)] })
  pruefe('erneut zu melden: eigene Marke mit ↻', alleElemente(erneut).some((el) => /ak-erneut/.test(el.className) && el.textContent === '↻ E1+2+3'))
  const nurErneut = bauen(abhaengigkeiten({ zustand: (st) => ({ zustand: st === 1 ? 'erneut' : 'gemeldet' }) }).d, '1', { titel: 'Nur erneut', staffeln: [staffel(1, 3), staffel(2, 2)] })
  pruefe('erneut zählt als offen: Pille nicht „fertig“, ✕ steht an genau dieser Staffel', alleElemente(nurErneut).filter((el) => el.className === 'ak-folge ak-fertig' && el.kinder?.length).length === 1 && mit(nurErneut, 'ak-staffel-weg').length === 1)
}
{
  const { d } = abhaengigkeiten()
  const film = bauen(d, '2', { titel: 'Reihe mit Film', staffeln: [staffel(1, 6), { nr: 2, folgen: 1, film: true, offen: true }] })
  const marken = alleElemente(film).filter((el) => /^Film/.test(String(el.textContent)))
  pruefe('Film in einer Reihe: Kürzel „Film 2“ ist gemeldet', marken.length === 1 && marken[0].textContent === 'Film gemeldet' && /ak-fertig/.test(marken[0].className), marken.map((m) => m.textContent))
  const einzeln = bauen(d, '3', { titel: 'Film', staffeln: [{ nr: 1, folgen: 1, film: true, offen: true }] })
  const offen = mit(einzeln, 'ak-folge')
  pruefe('einzelner Film: Kürzel „Film“, offen', offen.length === 1 && offen[0].textContent === 'Film — öffnen und melden', offen.map((m) => m.textContent))
  const leer = bauen(d, '4', { titel: '', staffeln: [staffel(1, 0)] })
  pruefe('ohne Titel steht „Titel <Kennung>“, ohne Folgen „keine Folgenangabe“ und keine Pille', mit(leer, 'ak-titel')[0].textContent === 'Titel 4' && alleElemente(leer).some((el) => el.textContent === 'keine Folgenangabe') && mit(leer, 'ak-folge').length === 0)
  const ersteNull = bauen(d, '8', { titel: 'Ohne erste', staffeln: [staffel(1, 2, { erste: NaN }), staffel(2, 2, { erste: 5 })] })
  pruefe('Folgennummern: ohne gültige erste Folge ab 1, sonst ab `erste`', alleElemente(ersteNull).filter((el) => /^E\d/.test(String(el.textContent)) && !el.kinder?.length).map((el) => el.textContent).join() === 'E1+2,E5+6', alleElemente(ersteNull).map((el) => el.textContent).filter((t) => /^E\d/.test(t)))
  const ausser = bauen(d, '5', { titel: 'X', staffeln: [staffel(1, 2), staffel(2, 2, { ausserhalb: true, name: 'Part 2 mit sehr langem Namen für den Rand des Dialogs' })] })
  pruefe('außerhalb der Anbieterzählung: Name statt S2, auf 42 Zeichen gekürzt', mit(ausser, 'ak-st')[1].textContent === 'Part 2 mit sehr langem Namen für den Rand ', mit(ausser, 'ak-st').map((n) => n.textContent))
}
{
  const { d, log } = abhaengigkeiten({ tot: true, abgehakt: true, zurueck: true })
  const zeile = bauen(d, '6', { titel: 'Gemeldet', wiedervorlage: 'Zweite Quelle widerspricht', staffeln: [staffel(1, 2)] })
  const tot = mit(zeile, 'ak-tot')[0]
  pruefe('gemeldeter Titel: „nichts da ✓“ gesperrt, Zeile abgehakt und zurückgestellt', tot.textContent === 'nichts da ✓' && tot.disabled === true && zeile.classList.contains('ak-abgehakt') && zeile.classList.contains('ak-zurueck'))
  pruefe('Wiedervorlage: Klasse und Grund als Tooltip', zeile.classList.contains('ak-wiedervorlage') && zeile.title === 'Zweite Quelle widerspricht')
  pruefe('nichts gemeldet, solange niemand klickt', log.every((l) => !l.tot && !l.weg))
}
/** Eine Antwort, die der Test selbst freigibt: so ist der Zustand während des Abrufs zu sehen. */
function offeneAntwort() {
  let frei
  const warte = new Promise((r) => { frei = r })
  return { warte, frei }
}

{
  /* Bereiche stehen mit „, “ getrennt; drei Zustände in einer Staffel, je eine Marke. */
  const { d } = abhaengigkeiten({ zustand: (st, n) => ({ zustand: ['gemeldet', 'melden', 'erneut'][n - 1] }) })
  d.alsBereiche = (ns) => [`${ns.join('+')}`, 'x']
  const zeile = bauen(d, '9', { titel: 'Bereiche', staffeln: [staffel(1, 3)] })
  const texte = alleElemente(zeile).filter((el) => /^(✓ |↻ )?E\d/.test(String(el.textContent)) && !el.kinder?.length).map((el) => el.textContent)
  pruefe('mehrere Bereiche stehen mit „, “ getrennt (gemeldet, offen, erneut)', texte.join('|') === '✓ E1, x|E2, x|↻ E3, x', texte)
  const tooltip = alleElemente(zeile).find((el) => el.title === '3 Folgen')
  pruefe('Pille trägt die Auskunft der Zeilenfunktion als Tooltip', Boolean(tooltip))
}
{
  const { d } = abhaengigkeiten()
  const mitName = bauen(d, '10', { titel: 'Name ohne außerhalb', staffeln: [staffel(1, 2), staffel(2, 2, { name: 'Part 2' })] })
  pruefe('Name allein genügt nicht: Tooltip und Nummer bleiben bei der Staffel', mit(mitName, 'ak-staffel-weg')[1].title === 'Staffel 2 gibt es hier nicht — nur diese Staffel melden' && mit(mitName, 'ak-st')[1].textContent === 'S2', mit(mitName, 'ak-staffel-weg').map((w) => w.title))
  const ausser = bauen(d, '11', { titel: 'Außerhalb', staffeln: [staffel(1, 2), staffel(2, 2, { ausserhalb: true, name: 'Part 2' })] })
  pruefe('außerhalb mit Name: Tooltip nennt den Namen', mit(ausser, 'ak-staffel-weg')[1].title === '„Part 2" gibt es hier nicht — nur diese Ausgabe melden', mit(ausser, 'ak-staffel-weg').map((w) => w.title))
  const ohneFolgen = bauen(d, '12', { titel: 'Ohne Feld', staffeln: [{ nr: 1, film: false, offen: true }] })
  pruefe('Staffel ohne Folgenzahl: keine Pille', mit(ohneFolgen, 'ak-folge').length === 0)
}
async function laufendeMeldung() {
  /* Während des Abrufs: „…“ und gesperrt; danach bei Fehler Text der Antwort und wieder bedienbar. */
  const { d, log } = abhaengigkeiten()
  const antwort = offeneAntwort()
  d.totMelden = () => antwort.warte
  d.staffelWegMelden = () => antwort.warte
  const zeile = bauen(d, '13', { titel: 'Laufend', staffeln: [staffel(1, 2), staffel(2, 2)] })
  const tot = mit(zeile, 'ak-tot')[0]
  const totKlick = log.find((l) => l.klick === 'ak-tot').fn
  await totKlick()
  const lauf = totKlick()
  pruefe('„nichts da?“ während des Abrufs: „…“ und gesperrt', tot.textContent === '…' && tot.disabled === true, [tot.textContent, tot.disabled])
  antwort.frei({ ok: false, text: 'Fehler 500' })
  await lauf
  pruefe('Fehler: Text der Antwort, wieder bedienbar, Zeile nicht abgehakt, Frage zurückgenommen', tot.textContent === 'Fehler 500' && tot.disabled === false && !zeile.classList.contains('ak-abgehakt') && !tot.classList.contains('ak-frage'), [tot.textContent, tot.disabled])
  const weg = mit(zeile, 'ak-staffel-weg')[0]
  const wegKlick = log.filter((l) => l.klick === 'ak-staffel-weg')[0].fn
  const ereignis = { gestoppt: 0, verhindert: 0, stopPropagation() { this.gestoppt++ }, preventDefault() { this.verhindert++ } }
  await wegKlick(ereignis)
  const wegLauf = wegKlick(ereignis)
  pruefe('✕ während des Abrufs: „…“ und gesperrt', weg.textContent === '…' && weg.disabled === true, [weg.textContent, weg.disabled])
  pruefe('✕: Klick wird weder weitergereicht noch als Navigation ausgeführt', ereignis.gestoppt === 2 && ereignis.verhindert === 2, ereignis)
  antwort.frei({ ok: false, text: 'Fehler 500' })
  await wegLauf
  const pille = alleElemente(zeile).find((el) => el.tagName === 'SPAN' && el.kinder?.includes(weg))
  pruefe('✕ Fehler: Text der Antwort, wieder bedienbar, Pille nicht abgehakt', weg.textContent === 'Fehler 500' && weg.disabled === false && !pille.classList.contains('ak-abgehakt') && !weg.classList.contains('ak-frage'), [weg.textContent, weg.disabled])
  /* Frist verstrichen, ohne zweiten Klick: Knopf und Frage sind zurückgesetzt, auch die Markierung. */
  const { d: d2, log: log2 } = abhaengigkeiten()
  const z2 = bauen(d2, '14', { titel: 'Frist', staffeln: [staffel(1, 2), staffel(2, 2)] })
  timer.length = 0
  await log2.find((l) => l.klick === 'ak-tot').fn()
  await log2.filter((l) => l.klick === 'ak-staffel-weg')[0].fn(ereignis)
  pruefe('beide Fragen setzen eine Frist von 4000 ms', timer.length === 2 && timer.every((t) => t.ms === 4000), timer.map((t) => t.ms))
  timer.splice(0).forEach((t) => t.fn())
  pruefe('Frist ohne zweiten Klick: Markierung ak-frage weg, Text zurück', !mit(z2, 'ak-tot')[0].classList.contains('ak-frage') && !mit(z2, 'ak-staffel-weg')[0].classList.contains('ak-frage') && mit(z2, 'ak-staffel-weg')[0].textContent === '✕')
}

async function zweistufigeKlicks() {
  await laufendeMeldung()
  const { d, log } = abhaengigkeiten()
  const zeile = bauen(d, '7', { titel: 'Zweistufig', staffeln: [staffel(1, 2), staffel(2, 2)] })
  const tot = mit(zeile, 'ak-tot')[0]
  const totKlick = log.find((l) => l.klick === 'ak-tot').fn
  await totKlick()
  pruefe('erster Klick fragt nach („wirklich?“), meldet nichts', tot.textContent === 'wirklich?' && tot.classList.contains('ak-frage') && !log.some((l) => l.tot))
  timer.splice(0).forEach((t) => t.fn())
  pruefe('nach der Frist ist die Frage zurückgenommen', tot.textContent === 'nichts da?' && tot.dataset.sicher === '')
  await totKlick()
  await totKlick()
  pruefe('zweiter Klick meldet genau einmal und hakt die Zeile ab', JSON.stringify(log.filter((l) => l.tot)) === JSON.stringify([{ tot: ['7', 'Zweistufig'] }]) && tot.textContent === 'nichts da ✓' && tot.disabled === true && zeile.classList.contains('ak-abgehakt'), log.filter((l) => l.tot))
  const weg = mit(zeile, 'ak-staffel-weg')[1]
  const wegKlick = log.filter((l) => l.klick === 'ak-staffel-weg')[1].fn
  const ereignis = { stopPropagation() {}, preventDefault() {} }
  await wegKlick(ereignis)
  await wegKlick(ereignis)
  pruefe('✕ meldet titelgenau die zweite Staffel und hakt ihre Pille ab', JSON.stringify(log.filter((l) => l.weg)) === JSON.stringify([{ weg: ['7', 2, 501, 'Zweistufig'] }]) && weg.textContent === '✓' && weg.disabled === true, log.filter((l) => l.weg))
  pruefe('… und nur eine Pille trägt ak-abgehakt', alleElemente(zeile).filter((el) => el.tagName === 'SPAN' && el.classList.contains('ak-abgehakt')).length === 1)
  if (fehler.length) {
    console.error(`\n${fehler.length} Zusicherung(en) rot.`)
    process.exit(1)
  }
  console.log('\nZeile je Titel: alle Zusicherungen erfüllt.')
}
zweistufigeKlicks()
