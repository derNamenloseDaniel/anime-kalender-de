/**
 * Jede Plattform mit Durchgang zeigt ihr Ende über den gemeinsamen Endkasten (`durchgang-ende.js`, 13.12.2026):
 * Netflix, Prime und Disney+ rufen `akDurchgangEndeZeigen` mit ihrem Kasten und ihren Daten; keine baut den Bericht
 * mehr selbst. Daniel, 13.12.2026: „es herrscht keine einheitlichkeit in der app".
 */
const vm = require('node:vm')
const { readFileSync } = require('node:fs')
const { amazonQuelltext } = require('./test-lader.cjs')

const lies = (n) => readFileSync(`${__dirname}/${n}`, 'utf8')
const faelle = []
const pruefe = (name, ok, gefunden) => {
  faelle.push(ok)
  console.log(ok ? `  ✓ ${name}` : `  ✖ ${name} — ${JSON.stringify(gefunden)}`)
}
/** Ein Sandkasten mit Attrappe des Endkastens: merkt sich jeden Aufruf. */
const sandkasten = (extra = {}) => {
  const aufrufe = []
  const k = vm.createContext({ console, ...extra })
  k.globalThis = k
  k.akDurchgangEndeZeigen = (box, daten) => aufrufe.push({ box, daten })
  return { k, aufrufe }
}

console.log('Manifest')
const manifest = JSON.parse(lies('manifest.json'))
for (const [plattform, skript] of [['Netflix', 'melder.js'], ['Prime', 'amazon.js'], ['Disney+', 'disney.js']]) {
  const js = manifest.content_scripts.find((c) => c.js.includes(skript))?.js ?? []
  pruefe(`${plattform}: durchgang-ende.js lädt nach box.js und vor ${skript}`, js.includes('durchgang-ende.js') && js.indexOf('box.js') < js.indexOf('durchgang-ende.js') && js.indexOf('durchgang-ende.js') < js.indexOf(skript), js)
}

console.log('Netflix')
{
  const { k, aufrufe } = sandkasten()
  vm.runInContext(lies('netflix-durchgang-steuerung.js'), k)
  const kasten = { name: 'netflix' }
  k.akNetflixEndeZeigen(() => kasten, { grund: 'kein offener Auftrag mehr', uebersprungen: [], zaehlung: { besucht: 1, gemessen: 1, wartend: 0 } }, 0, () => null)
  pruefe('akNetflixEndeZeigen ruft den gemeinsamen Endkasten mit dem Netflix-Kasten', aufrufe.length === 1 && aufrufe[0].box === kasten && aufrufe[0].daten.fertig === true, aufrufe)
  const melder = lies('melder.js')
  pruefe('melder.js reicht netflixKasten, Zahl der Zurückgestellten und Titel durch', /akNetflixEndeZeigen\(netflixKasten, durchgangEnde, selbstUebersprungen\.zurueckAnzahl\(\), \(id\) => \(\{ titel: offeneTitel\[id\]\?\.titel, grund: selbstUebersprungen\.get\(id\) \}\)\)/.test(melder))
  pruefe('keine eigene Endzeile mehr (ak-durchgang-ende, ak-durchgang-rot)', !/ak-durchgang-(?:ende|rot)\b/.test(lies('netflix-durchgang-steuerung.js') + melder))
}

console.log('Prime')
{
  const { k, aufrufe } = sandkasten()
  vm.runInContext(lies('prime-titelseite.js'), k)
  vm.runInContext(lies('prime-listen-zeilen.js'), k)
  let ende = { grund: 'nichts mehr offen', erledigt: 2, seiten: 3, uebersprungen: ['Naruto – Grund → https://www.amazon.de/gp/video/detail/B1'] }
  const zeilen = k.akPrimeListenZeilen({ primeLaufEndeLesen: () => ende, suchOffen: () => [1] })
  const box = { name: 'prime' }
  zeilen.durchgangEndeZeigen(box)
  const d = aufrufe[0]?.daten
  pruefe('Prime ruft den gemeinsamen Endkasten mit dem Kasten unten rechts', aufrufe[0]?.box === box && d.fertig === true, aufrufe)
  pruefe('… mit Zahlen und „selbst prüfen“ als Link (keine rohe Adresse als Titel)', d.zahlen.map((z) => `${z.n} ${z.wort}`).join('|') === '2 Titel|3 Seiten gemeldet|1 Suchaufträge von Hand' && d.gruppen[0].eintraege[0].titel === 'Naruto' && d.gruppen[0].eintraege[0].url === 'https://www.amazon.de/gp/video/detail/B1', d)
  ende = null
  zeilen.durchgangEndeZeigen(box)
  pruefe('… ohne gespeichertes Ende räumt er den Platz (null)', aufrufe[1]?.box === box && aufrufe[1]?.daten === null, aufrufe[1])
  const kaputt = k.akPrimeListenZeilen({ primeLaufEndeLesen: () => { throw new Error('unlesbar') }, suchOffen: () => [] })
  let geworfen = null
  try {
    kaputt.durchgangEndeZeigen(box)
  } catch (e) {
    geworfen = e
  }
  pruefe('… wirft nie (unlesbares Ende darf die übrigen Kastenzeilen nicht mitnehmen)', geworfen === null, String(geworfen))
  const ohne = sandkasten()
  delete ohne.k.akDurchgangEndeZeigen
  vm.runInContext(lies('prime-listen-zeilen.js'), ohne.k)
  geworfen = null
  try {
    ohne.k.akPrimeListenZeilen({ primeLaufEndeLesen: () => ({ grund: 'x' }), suchOffen: () => [] }).durchgangEndeZeigen(box)
  } catch (e) {
    geworfen = e
  }
  pruefe('… auch ohne geladenen Endkasten (Kulisse ohne durchgang-ende.js)', geworfen === null, String(geworfen))
  const amazon = amazonQuelltext()
  pruefe('amazon.js: der Bericht kommt als letzte Zeile des Kasten-Takts, nach meldeZeileTakt', /meldeZeileTakt\(kasten\)\n {6}listenZeilen\(\)\.durchgangEndeZeigen\(kasten\)\n {4}\} catch/.test(amazon))
  pruefe('amazon.js zeichnet ihn im Kasten-Takt, nicht mehr in der Prüfliste', /\n {6}listenZeilen\(\)\.durchgangEndeZeigen\(kasten\)\n/.test(amazon) && !/durchgangEndeZeile/.test(amazon))
  pruefe('kein eigener Prime-Text mehr (akPrimeEndeText)', !/akPrimeEndeText/.test(amazon + lies('prime-titelseite.js') + lies('prime-listen-zeilen.js')))
}

console.log('Disney+')
{
  const disney = lies('disney.js')
  pruefe('zeigeEnde ruft den gemeinsamen Endkasten mit dem Disney-Kasten und akDisneyEndeDaten', /zeigeEnde: \(info\) =>\n\s+globalThis\.akDurchgangEndeZeigen\(disneyKasten\(\), globalThis\.akDisneyEndeDaten\(info,/.test(disney))
  pruefe('der Bericht steht nicht mehr im Melde-Knopf (kein akDisneyEndeText)', !/akDisneyEndeText/.test(disney + lies('disney-durchgang.js')))
  const { k } = sandkasten({ JSON })
  vm.runInContext(lies('disney-durchgang.js'), k)
  const d = k.akDisneyEndeDaten({ grund: 'nichts mehr offen', erledigt: 1, uebersprungen: [{ url: 'https://www.disneyplus.com/a', grund: 'g' }] }, () => 'Aoashi')
  pruefe('akDisneyEndeDaten liefert Daten im gemeinsamen Aufbau', d.fertig === true && d.zahlen[0].n === 1 && d.gruppen[0].art === 'pruefen' && d.gruppen[0].eintraege[0].titel === 'Aoashi', d)
}

console.log('Stil')
{
  const css = lies('melder.css')
  pruefe('melder.css hat keine Einzelstile der alten Berichte mehr', !/\.ak-durchgang-(?:ende|rot)\b/.test(css))
  pruefe('… und genau eine Regel je Farbstufe des Endkastens', ['gut', 'pruefen', 'fehler'].every((s) => css.split(`.ak-ende-${s} {`).length === 2))
}

const rot = faelle.filter((x) => !x).length
console.log(rot ? `\n${rot} von ${faelle.length} rot` : `\nAlle ${faelle.length} grün`)
process.exit(rot ? 1 : 0)
