/**
 * Der Endkasten ist nur gelb, wenn der Mensch etwas tun kann, und sagt dann, was. Schon Gemeldetes, gesperrte Seiten
 * und Staffeln ohne Folgen stehen eingeklappt mit Grund, Zahl und Link. Ein Fehler bleibt rot, eine unbekannte Ursache
 * bleibt „selbst prüfen“. Titel sind erfunden.
 */
const { readFileSync } = require('node:fs')
const vm = require('node:vm')
const { miniDom } = require('./test-mini-dom.cjs')

const fehler = []
const pruefe = (name, ok, gefunden) => {
  if (ok) return console.log(`  ✓ ${name}`)
  fehler.push(name)
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const k = vm.createContext({})
k.globalThis = k
for (const d of ['durchgang-ende.js', 'prime-titelseite.js', 'netflix-uebernahme.js', 'netflix-durchgang-steuerung.js']) {
  vm.runInContext(readFileSync(`${__dirname}/${d}`, 'utf8'), k, { filename: d })
}

const URL_A = 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.00000000-0000-0000-0000-000000900001'
const prime = (...zeilen) => k.akPrimeEndeDaten({ grund: 'nichts mehr offen', erledigt: zeilen.length, seiten: 0, uebersprungen: zeilen })
const modell = (d) => k.akDurchgangEndeModell(d)
const gruppen = (d) => modell(d).gruppen.map((g) => `${g.art}:${g.eintraege.length}`).join()

console.log('Prime')
{
  const ruhig = prime(
    `Film A – schon gemeldet, wird noch zugeordnet → ${URL_A}`,
    'Serie B · Staffel 2 – Knopf blieb bei: Diese Staffel führt bei Amazon keine Folgen → https://www.amazon.de/gp/video/detail/B000900002',
    'Serie C – nicht gesendet: in dieser Region gesperrt → https://www.amazon.de/gp/video/detail/B000900003',
  )
  pruefe('nur Wartendes und Leeres: grün', modell(ruhig).stufe === 'gut', modell(ruhig).stufe)
  pruefe('zwei ruhige Gruppen, alles zählbar', gruppen(ruhig) === 'wartet:1,zurueck:2', gruppen(ruhig))
  const [wartet, zurueck] = modell(ruhig).gruppen
  pruefe('Gruppe heißt „schon gemeldet, wird noch zugeordnet“', wartet.name === 'schon gemeldet, wird noch zugeordnet', wartet.name)
  pruefe('mit Link', wartet.eintraege[0].url === URL_A && zurueck.eintraege.every((e) => e.url))
  pruefe('leere Staffel: verständlicher Grund statt „Knopf blieb bei“', zurueck.eintraege[0].grund === 'Amazon zeigt hier keine Folgen, nichts zu melden', zurueck.eintraege[0].grund)

  const lage = (grund) => modell(prime(`Serie D – ${grund} → ${URL_A}`))
  for (const grund of [
    'nichts gesendet (andere Staffel geöffnet), der Worker führt die Seite weiter offen',
    'nichts gesendet (kein Knopf), der Worker führt die Seite weiter offen',
    'Knopf blieb bei: Diese Staffel führt bei Amazon keine Folgen (von 12 fehlen Folge 3)',
    'Fehler: Fehler 500',
  ]) {
    pruefe(`bleibt gelb „selbst prüfen“: ${grund.slice(0, 50)}`, lage(grund).stufe === 'pruefen' && lage(grund).gruppen[0].art === 'pruefen', lage(grund).gruppen)
  }
  const gemischt = prime(`Film A – schon gemeldet, wird noch zugeordnet → ${URL_A}`, 'Serie D – Frame antwortet nicht')
  pruefe('neben Handarbeit: gelb, das Wartende bleibt eigene Gruppe', modell(gemischt).stufe === 'pruefen' && gruppen(gemischt) === 'pruefen:1,wartet:1', gruppen(gemischt))
  const abbruch = { ...prime(`Film A – schon gemeldet, wird noch zugeordnet → ${URL_A}`), fertig: false, grund: 'Störung E1' }
  pruefe('ein echter Fehler bleibt rot', modell(abbruch).stufe === 'fehler')
}

console.log('Netflix')
{
  const ende = (grund) => ({ grund: 'kein offener Auftrag mehr', uebersprungen: ['900004'], zaehlung: { besucht: 1, gemessen: 0, wartend: 0, nichtDa: 0, gruende: { [grund.split(',')[0]]: 1 } }, rot: false })
  const daten = (grund) => k.akNetflixEndeDaten(ende(grund), 0, () => ({ titel: 'Serie E', grund }))
  const wartet = daten('schon gemessen, steht noch auf der Prüfliste')
  pruefe('schon gemessen: ruhige Gruppe mit demselben Wortlaut', modell(wartet).stufe === 'gut' && gruppen(wartet) === 'wartet:1' && modell(wartet).gruppen[0].eintraege[0].grund === 'schon gemeldet, wird noch zugeordnet', [modell(wartet).stufe, gruppen(wartet)])
  const offen = daten('nach 2 Versuchen noch offen')
  pruefe('nach 2 Versuchen offen: bleibt gelb', modell(offen).stufe === 'pruefen' && gruppen(offen) === 'uebersprungen:1', gruppen(offen))
  const beantwortet = daten('Staffel gibt es bei Netflix nicht')
  pruefe('andere Antworten bleiben unter „gemeldet“', gruppen(beantwortet) === 'gemeldet:1', gruppen(beantwortet))
}

console.log('Kasten')
{
  const doc = miniDom()
  const g = (art) => ({ art, eintraege: [{ titel: art, url: 'https://x/' + art }] })
  const kasten = k.akDurchgangEndeBauen(doc, { fertig: true, gruppen: ['pruefen', 'uebersprungen', 'wartet', 'zurueck'].map(g) }, () => {})
  const alle = []
  const lauf = (el) => (alle.push(el), (el.kinder ?? []).forEach(lauf))
  lauf(kasten)
  const details = alle.filter((e) => /ak-ende-gruppe\b/.test(e.className ?? ''))
  pruefe('wartende Gruppe ist eingeklappt', details.find((d) => /ak-ende-g-wartet/.test(d.className))?.open === false)
  const tun = alle.filter((e) => e.className === 'ak-ende-tun').map((e) => e.textContent)
  pruefe('nur die gelben Gruppen sagen, was zu tun ist', tun.join('|') === 'Titel anklicken und auf der Seite nachsehen.|Noch einmal durchgehen; bleibt einer stehen, Titel anklicken.', tun)
  const css = readFileSync(`${__dirname}/melder.css`, 'utf8')
  pruefe('die wartende Gruppe ist nicht gelb gefärbt', !/ak-ende-g-(?:wartet|zurueck)/.test(css))
}

if (fehler.length) {
  console.error(`\n${fehler.length} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\nAlle Zusicherungen erfüllt.')
