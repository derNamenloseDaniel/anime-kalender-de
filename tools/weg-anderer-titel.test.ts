/** Tests für shared/weg-anderer-titel.ts: Wann ein Weg nicht zu diesem Titel der Reihe gehört (Black Clover Staffel 2, 19.12.2026). */
import { belegteVerweisKerne, seitenKerne, staffelAusName, staffelImPfad, wegVonAnderemTitel, type Geschwister } from '../shared/weg-anderer-titel.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const NETFLIX = 'https://www.netflix.com/title/80238012'
const PLUTO_S1 = 'http://pluto.tv/on-demand/series/black-clover/season/1/episode/das-versprechen-der-jungs-teil-1-2017-1-1'
const mitBereichen = (urls: string[]): Geschwister => ({
  id: 97940,
  adressen: seitenKerne(urls),
  verweise: belegteVerweisKerne(urls.map((url) => ({ url, dubRanges: [{ from: 1, to: 155, dub: true }] }))),
})
const ohneBereiche = (urls: string[]): Geschwister => ({ id: 97940, adressen: seitenKerne(urls), verweise: belegteVerweisKerne(urls.map((url) => ({ url }))) })

console.log('staffelImPfad')
pruefe('Pluto: season/1', staffelImPfad(PLUTO_S1) === 1, staffelImPfad(PLUTO_S1))
pruefe('Plex: season/3 mit Parametern', staffelImPfad('https://watch.plex.tv/show/x/season/3/episode/1?catalog=1') === 3)
pruefe('s02e01 im Pfad', staffelImPfad('https://x.de/serie/name-s02e01') === 2)
pruefe('Akibapass „Season-22“ ist keine Staffel 22', staffelImPfad('https://akibapassshop.de/Fire-Force-Season-22-DIGITAL') === undefined)
pruefe('Shop-Name „…-Season-2“ ohne Pfadsegment ist keine Staffelangabe', staffelImPfad('https://akibapassshop.de/Fire-Force-Season-2') === undefined)
pruefe('Netflix ohne Staffel im Pfad', staffelImPfad(NETFLIX) === undefined)
pruefe('dreistellige Zahl zählt nicht', staffelImPfad('https://x.de/season/100/') === undefined)

console.log('staffelAusName')
pruefe('„Staffel 2“ im deutschen Titel', staffelAusName({ titleDe: 'Black Clover: Staffel 2' }) === 2)
pruefe('„Season 2“ englisch', staffelAusName({ titleEn: 'Black Clover Season 2' }) === 2)
pruefe('„2nd Season“ romaji', staffelAusName({ titleRomaji: 'Black Clover 2nd Season' }) === 2)
pruefe('ohne Zahl: undefined', staffelAusName({ titleDe: 'Black Clover' }) === undefined)
pruefe('Name ohne Staffelwort: undefined', staffelAusName({ titleDe: 'Mob Psycho 100' }) === undefined)

console.log('wegVonAnderemTitel')
pruefe('Netflix: Geschwister trägt die Seite mit Bereichen, dieser Titel keinen Verweis → adresse', wegVonAnderemTitel(NETFLIX, new Set(), 2, [mitBereichen([NETFLIX])]) === 'adresse')
pruefe('derselbe Weg mit Sprachsegment/Parameter → adresse', wegVonAnderemTitel('https://www.netflix.com/title/80238012?x=1', new Set(), undefined, [mitBereichen([NETFLIX])]) === 'adresse')
pruefe('eigener Verweis auf die Seite → bleibt', wegVonAnderemTitel(NETFLIX, seitenKerne([NETFLIX]), 2, [mitBereichen([NETFLIX])]) === undefined)
pruefe('Geschwister-Verweis ohne Folgenbereiche → bleibt (keine Quelle sagt, was die Seite trägt)', wegVonAnderemTitel(NETFLIX, new Set(), 2, [ohneBereiche([NETFLIX])]) === undefined)
pruefe('Geschwister hat die Seite nur als offenen Weg → bleibt', wegVonAnderemTitel(NETFLIX, new Set(), 2, [{ id: 1, adressen: seitenKerne([NETFLIX]), verweise: new Set() }]) === undefined)
pruefe('keine Geschwister → bleibt', wegVonAnderemTitel(NETFLIX, new Set(), 2, []) === undefined)
pruefe('Pluto Staffel 1 an Staffel 2 → staffel', wegVonAnderemTitel(PLUTO_S1, new Set(), 2, []) === 'staffel')
pruefe('Pluto Staffel 1 an Staffel 1 → bleibt', wegVonAnderemTitel(PLUTO_S1, new Set(), 1, []) === undefined)
pruefe('Pluto Staffel 1, Titel ohne Staffelzahl → bleibt', wegVonAnderemTitel(PLUTO_S1, new Set(), undefined, []) === undefined)
pruefe('Sammelseite (Startseite) zählt nie als fremd', wegVonAnderemTitel('https://www.netflix.com', new Set(), 2, [{ id: 1, adressen: new Set(['netflix.com']), verweise: new Set(['netflix.com']) }]) === undefined)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
