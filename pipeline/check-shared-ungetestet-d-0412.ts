/**
 * Tests für drei bisher ungetestete Funktionen aus `shared/` (Nacht-Auftrag Q6l, Issue 4420), die Anzeige und Daten zugleich speisen:
 * `quelleAnzeigeName` (Hostname → Anzeigename, Crunchyroll-News-Sonderfall), `teilEinerFrueherenStaffel` (Split-Cour „Teil N" gehört
 * zur Staffel davor) und `passtAmTermin` (Plattform und Art gegen Einschluss und Ausschluss, Ausschluss gewinnt).
 * Soll-Werte sind Literale, keine Rückgabe des Prüflings. Läuft in `check:logic`.
 */
import { teilEinerFrueherenStaffel } from '../shared/staffel-part.ts'
import { passtAmTermin } from '../shared/push-filter.ts'
import { quelleAnzeigeName } from '../shared/quelle.ts'

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (ist === soll) return
  fehler++
  console.error(`FEHLER: ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)
}

/* quelleAnzeigeName: der Host, außer ADNs Gateway (eigener Name) und Crunchyroll-News (nur mit /news/ im Pfad, Sprachpräfix erlaubt). */
gleich('anzeige: gewöhnlicher Host bleibt', quelleAnzeigeName('anime2you.de'), 'anime2you.de')
gleich('anzeige: zweiter gewöhnlicher Host', quelleAnzeigeName('netflix.com', '/de/title/1'), 'netflix.com')
gleich('anzeige: ADN-Gateway heißt ADN API', quelleAnzeigeName('gw.api.animationdigitalnetwork.com'), 'ADN API')
gleich('anzeige: ADN-Gateway mit Pfad', quelleAnzeigeName('gw.api.animationdigitalnetwork.com', '/calendar'), 'ADN API')
gleich('anzeige: ADN-Webseite bleibt Host', quelleAnzeigeName('animationdigitalnetwork.com'), 'animationdigitalnetwork.com')
gleich('anzeige: Crunchyroll ohne Pfad', quelleAnzeigeName('crunchyroll.com'), 'crunchyroll.com')
gleich('anzeige: Crunchyroll-Serie', quelleAnzeigeName('crunchyroll.com', '/de/series/GRDV0019R/x'), 'crunchyroll.com')
gleich('anzeige: Crunchyroll News mit Sprache', quelleAnzeigeName('crunchyroll.com', '/de/news/x'), 'Crunchyroll News')
gleich('anzeige: Crunchyroll News ohne Sprache', quelleAnzeigeName('crunchyroll.com', '/news/x'), 'Crunchyroll News')
gleich('anzeige: Crunchyroll News mit Region', quelleAnzeigeName('crunchyroll.com', '/en-us/news/x'), 'Crunchyroll News')
gleich('anzeige: Crunchyroll News groß geschrieben', quelleAnzeigeName('crunchyroll.com', '/DE/NEWS/x'), 'Crunchyroll News')
gleich('anzeige: news ohne Schrägstrich dahinter', quelleAnzeigeName('crunchyroll.com', '/de/newsletter/x'), 'crunchyroll.com')
gleich('anzeige: news nicht am Pfadanfang', quelleAnzeigeName('crunchyroll.com', '/de/series/news/x'), 'crunchyroll.com')
gleich('anzeige: dreibuchstabiges Sprachpräfix', quelleAnzeigeName('crunchyroll.com', '/deu/news/x'), 'crunchyroll.com')
gleich('anzeige: News-Pfad bei anderem Host', quelleAnzeigeName('anime2you.de', '/de/news/x'), 'anime2you.de')
gleich('anzeige: News-Pfad bei www-Host', quelleAnzeigeName('www.crunchyroll.com', '/de/news/x'), 'www.crunchyroll.com')

/* teilEinerFrueherenStaffel: „Teil N" (N ≥ 2) am Ende, Basisname wortgleich zu einem früheren Eintrag, der jüngste gewinnt. */
const aot = { name: 'Attack on Titan: Finale Staffel' }
const ks = { name: 'Saint Seiya: Knights of the Zodiac' }
const fooA = { name: 'Foo' }
const fooB = { name: 'Foo Teil 1' }
const fooS2 = { name: 'Foo Staffel 2' }
const fooT2 = { name: 'Foo Teil 2' }
const cafe = { name: 'Pokemon' }
const quote = { name: '«Foo»' }

const r1 = teilEinerFrueherenStaffel('Attack on Titan: Finale Staffel Teil 2', [aot])
gleich('teil: Finale Staffel Teil 2 trifft den früheren Eintrag', r1?.eintrag, aot)
gleich('teil: Finale Staffel Teil 2 trägt die Nummer', r1?.nr, 2)
const r2 = teilEinerFrueherenStaffel('Knights of the Zodiac: Saint Seiya Teil 3', [ks])
gleich('teil: Wortreihenfolge egal', r2?.eintrag, ks)
gleich('teil: Wortreihenfolge egal, Nummer 3', r2?.nr, 3)
gleich('teil: Teil 1 ist kein späterer Teil', teilEinerFrueherenStaffel('Foo Teil 1', [fooA]), undefined)
gleich('teil: Teil 0 ist kein Teil', teilEinerFrueherenStaffel('Foo Teil 0', [fooA]), undefined)
gleich('teil: ohne Teilangabe', teilEinerFrueherenStaffel('Foo', [fooA]), undefined)
gleich('teil: Teil nicht am Ende', teilEinerFrueherenStaffel('Foo Teil 2 Special', [fooA]), undefined)
gleich('teil: keine früheren Einträge', teilEinerFrueherenStaffel('Foo Teil 2', []), undefined)
gleich('teil: anderer Basisname', teilEinerFrueherenStaffel('Bar Teil 2', [fooA, aot]), undefined)
gleich('teil: nur ein Teil der Wörter', teilEinerFrueherenStaffel('Foo Bar Teil 2', [fooA]), undefined)
gleich('teil: Name nur „Teil 2" ohne Basis', teilEinerFrueherenStaffel('Teil 2', [{ name: '-' }]), undefined)
gleich('teil: ungültige römische Zahl', teilEinerFrueherenStaffel('Foo Teil IIII', [fooA]), undefined)
gleich('teil: jüngster früherer Eintrag gewinnt', teilEinerFrueherenStaffel('Foo Teil 2', [fooA, fooB])?.eintrag, fooB)
gleich('teil: Reihenfolge der Liste zählt, nicht der Name', teilEinerFrueherenStaffel('Foo Teil 2', [fooB, fooA])?.eintrag, fooA)
gleich('teil: früherer Eintrag mit eigenem Teil 2', teilEinerFrueherenStaffel('Foo Teil 3', [fooT2])?.eintrag, fooT2)
gleich('teil: früherer Eintrag mit eigenem Teil 2, Nummer', teilEinerFrueherenStaffel('Foo Teil 3', [fooT2])?.nr, 3)
gleich('teil: Staffelangabe gehört zur Basis, fehlt beim Früheren', teilEinerFrueherenStaffel('Foo Staffel 2 Teil 2', [fooA]), undefined)
gleich('teil: Staffelangabe gehört zur Basis, steht beim Früheren', teilEinerFrueherenStaffel('Foo Staffel 2 Teil 2', [fooA, fooS2])?.eintrag, fooS2)
gleich('teil: Klammerform „(Teil 2)"', teilEinerFrueherenStaffel('Foo (Teil 2)', [fooA])?.nr, 2)
gleich('teil: Doppelpunkt vor Teil', teilEinerFrueherenStaffel('Foo: Teil 2', [fooA])?.nr, 2)
gleich('teil: Gedankenstrich vor Teil', teilEinerFrueherenStaffel('Foo – Teil 2', [fooA])?.nr, 2)
gleich('teil: römisch II', teilEinerFrueherenStaffel('Foo Teil II', [fooA])?.nr, 2)
gleich('teil: römisch klein geschrieben', teilEinerFrueherenStaffel('Foo teil iv', [fooA])?.nr, 4)
gleich('teil: Teil groß geschrieben', teilEinerFrueherenStaffel('Foo TEIL 5', [fooA])?.nr, 5)
gleich('teil: Akzente zählen nicht', teilEinerFrueherenStaffel('Pokémon Teil 2', [cafe])?.eintrag, cafe)
gleich('teil: Wortgrenzen zählen', teilEinerFrueherenStaffel('A Bc Teil 2', [{ name: 'Ab C' }]), undefined)
gleich('teil: Groß/Klein zählt nicht', teilEinerFrueherenStaffel('FOO Teil 2', [fooA])?.eintrag, fooA)
gleich('teil: Satzzeichen zählen nicht', teilEinerFrueherenStaffel('«Foo» Teil 2', [fooA])?.eintrag, fooA)
gleich('teil: Satzzeichen beim Früheren zählen nicht', teilEinerFrueherenStaffel('Foo Teil 2', [quote])?.eintrag, quote)

/* passtAmTermin: Ausschluss schlägt Einschluss; leere Liste heißt „alles"; Plattform und Art müssen beide passen. */
const leer = { platforms: [], releaseTypes: [], excluded: { platforms: [], releaseTypes: [] } }
gleich('passt: leerer Filter, Crunchyroll', passtAmTermin('crunchyroll', 'dub', leer), true)
gleich('passt: leerer Filter, TV', passtAmTermin('tv', 'sub', leer), true)
const nurPlattform = { ...leer, platforms: ['crunchyroll', 'netflix'] }
gleich('passt: Plattform eingeschlossen (erste)', passtAmTermin('crunchyroll', 'dub', nurPlattform), true)
gleich('passt: Plattform eingeschlossen (zweite)', passtAmTermin('netflix', 'dub', nurPlattform), true)
gleich('passt: Plattform nicht eingeschlossen', passtAmTermin('tv', 'dub', nurPlattform), false)
const nurArt = { ...leer, releaseTypes: ['dub', 'sub'] }
gleich('passt: Art eingeschlossen (erste)', passtAmTermin('tv', 'dub', nurArt), true)
gleich('passt: Art eingeschlossen (zweite)', passtAmTermin('tv', 'sub', nurArt), true)
gleich('passt: Art nicht eingeschlossen', passtAmTermin('tv', 'omu', nurArt), false)
const beides = { ...leer, platforms: ['netflix'], releaseTypes: ['dub'] }
gleich('passt: Plattform und Art passen', passtAmTermin('netflix', 'dub', beides), true)
gleich('passt: nur die Plattform passt', passtAmTermin('netflix', 'sub', beides), false)
gleich('passt: nur die Art passt', passtAmTermin('tv', 'dub', beides), false)
const ohnePlattform = { ...leer, excluded: { platforms: ['tv', 'rtl'], releaseTypes: [] } }
gleich('passt: Plattform ausgeschlossen (erste)', passtAmTermin('tv', 'dub', ohnePlattform), false)
gleich('passt: Plattform ausgeschlossen (zweite)', passtAmTermin('rtl', 'dub', ohnePlattform), false)
gleich('passt: andere Plattform bleibt', passtAmTermin('netflix', 'dub', ohnePlattform), true)
const ohneArt = { ...leer, excluded: { platforms: [], releaseTypes: ['omu', 'sub'] } }
gleich('passt: Art ausgeschlossen (erste)', passtAmTermin('netflix', 'omu', ohneArt), false)
gleich('passt: Art ausgeschlossen (zweite)', passtAmTermin('netflix', 'sub', ohneArt), false)
gleich('passt: andere Art bleibt', passtAmTermin('netflix', 'dub', ohneArt), true)
const streit = { platforms: ['tv'], releaseTypes: ['dub'], excluded: { platforms: ['tv'], releaseTypes: [] } }
gleich('passt: Ausschluss der Plattform schlägt Einschluss', passtAmTermin('tv', 'dub', streit), false)
const streitArt = { platforms: ['tv'], releaseTypes: ['dub'], excluded: { platforms: [], releaseTypes: ['dub'] } }
gleich('passt: Ausschluss der Art schlägt Einschluss', passtAmTermin('tv', 'dub', streitArt), false)
const gemischt = { platforms: ['netflix', 'tv'], releaseTypes: ['dub', 'sub'], excluded: { platforms: ['tv'], releaseTypes: ['sub'] } }
gleich('passt: gemischt, übrig bleibt Netflix + dub', passtAmTermin('netflix', 'dub', gemischt), true)
gleich('passt: gemischt, Netflix + sub fällt', passtAmTermin('netflix', 'sub', gemischt), false)
gleich('passt: gemischt, TV + dub fällt', passtAmTermin('tv', 'dub', gemischt), false)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('OK: check-shared-ungetestet-d-0412')
