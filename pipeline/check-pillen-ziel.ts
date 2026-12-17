/**
 * Zusicherungen „jede Pille führt irgendwohin“ (Daniel, 17.12.2026, Heidi auf RTL+: „kein Klick möglich … das muss immer funktionieren").
 * Läuft in `check:logic`; kein Netz, kein Browser (die echten Komponenten werden mit `renderToStaticMarkup` zu HTML, der `<a>` mit `href` ist derselbe).
 *
 * 1. `pillenZiel` (shared): Adresse → Suche mit gekürztem Titel → TV/Kino zur Quelle; Prime behält seine Suche.
 * 2. `pillenZielFehler` (Bau-Wächter): ein Termin oder Weg ohne jedes Ziel wird gemeldet.
 * 3. Die echten Pillen (Termin, Disc) tragen ein `href`, die Suche ist als Suche erkennbar (`data-suche`, Hinweis).
 * 4. Jede `<Pille` in `web/src/components` bekommt `ziel=` und nie `url=` (eine nicht umgestellte Stelle würde sonst still tot bleiben).
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { pillenZiel, suchNameVon } from '../shared/pillen-ziel.ts'
import { searchableName } from '../shared/plattform-suche.ts'
import type { Release, Title } from '../shared/types.ts'
import { pillenZielFehler } from './lib/pillen-ziel-fehler.ts'
import { TerminZeile } from '../web/src/components/detail/termin-zeile.tsx'
import { DiscPillen } from '../web/src/components/detail/disc-pillen.tsx'
import type { Variante } from '../web/src/components/detail/disc-varianten.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

/* 1. Die eine Funktion. */
const rtl = pillenZiel({ platform: 'rtlplus', name: 'Heidi' })
pruefe('RTL+ ohne Adresse: Suche bei RTL+', rtl?.url === 'https://plus.rtl.de/suche?q=Heidi' && rtl.suche && rtl.anbieter === 'RTL+', rtl)
pruefe('Adresse geht vor, ohne Kennzeichnung', pillenZiel({ platform: 'rtlplus', name: 'Heidi', url: 'https://plus.rtl.de/x' })?.suche === false)
pruefe('Kaufadresse geht vor Anbieteradresse', pillenZiel({ platform: 'disc', url: 'https://a/', buyUrl: 'https://b/' })?.url === 'https://b/')
pruefe('Suche kürzt den Titel (Staffel)', pillenZiel({ platform: 'joyn', name: 'Wickie – Staffel 2' })?.url === 'https://www.joyn.de/suche?search=Wickie')
pruefe('Prime: Suche mit dem Namen unverändert', pillenZiel({ platform: 'primevideo', name: 'Reborn: Test!' })?.url === 'https://www.amazon.de/s?k=Reborn%3A%20Test!&i=instant-video')
pruefe('Prime: auch der Staffelzusatz bleibt in der Suche', pillenZiel({ platform: 'primevideo', name: 'Reborn – Staffel 2' })?.url.includes('Staffel%202') === true)
pruefe('Disc ohne Shop: Amazon-Suche, gekennzeichnet', pillenZiel({ platform: 'disc', name: 'Naruto Box 1' })?.anbieter === 'Amazon')
pruefe('TV: Programm (ersatz) vor Quelle', pillenZiel({ platform: 'tv', ersatz: 'https://tv/p', sources: ['https://q'] })?.url === 'https://tv/p')
pruefe('TV ohne Programm: erste Quelle', pillenZiel({ platform: 'tv', sources: ['https://q'] })?.url === 'https://q')
pruefe('TV: eine API-Adresse wird nie Klickziel, die nächste echte Seite schon', pillenZiel({ platform: 'tv', sources: ['https://api.example.de/v1/x', 'https://q'] })?.url === 'https://q' && pillenZiel({ platform: 'tv', sources: ['https://api.example.de/v1/x'] }) === undefined)
pruefe('Kino: Kinoheld-Filmseite vor der Meldung', pillenZiel({ platform: 'kino', sources: ['https://www.anime2you.de/a', 'https://www.kinoheld.de/film/x'] })?.url === 'https://www.kinoheld.de/film/x')
pruefe('Kino nur mit Meldung: die Meldung (keine erfundene Kinosuche)', pillenZiel({ platform: 'kino', sources: ['https://www.anime2you.de/a'] })?.art === 'quelle')
pruefe('Ohne Namen und Adresse: kein Ziel (der Wächter meldet es)', pillenZiel({ platform: 'netflix' }) === undefined)
pruefe('Titelname: deutsch vor englisch vor Romaji', suchNameVon({ titleEn: 'E', titleRomaji: 'R' }) === 'E' && suchNameVon({ titleDe: 'D', titleEn: 'E' }) === 'D')
/* searchableName: Umbau-Beleg „Verhalten gleich“ (Körper aus `titel-hilfen.ts` verschoben). */
pruefe('searchableName: Staffel, Jahr, Bindestrich-Zusatz, Doppelpunkt bleibt', searchableName('Yu-Gi-Oh! – Staffel 2') === 'Yu-Gi-Oh!' && searchableName('Berserk (2016)') === 'Berserk' && searchableName('Doukyuusei -Classmates-') === 'Doukyuusei' && searchableName('Horimiya: The Missing Pieces') === 'Horimiya: The Missing Pieces' && searchableName(undefined) === undefined)

/* 2. Der Bau-Wächter. */
const termin = (platform: string, extra: Partial<Release> = {}): Release =>
  ({ slug: `t-${platform}`, titleId: 1, name: 'Heidi', platform, releaseType: 'batch', schedule: { firstEpisodeDate: '2026-12-15' }, sources: ['https://www.anime2you.de/news/1/'], ...extra }) as unknown as Release
const titel = { id: 1, slug: 'heidi', titleDe: 'Heidi', streams: [{ platform: 'rtlplus', url: '' }, { platform: 'aniverse', url: '' }] } as unknown as Title
pruefe('Wächter: Heidi (RTL+ ohne Adresse) und Wege ohne Adresse sind in Ordnung', pillenZielFehler([termin('rtlplus'), termin('tv'), termin('kino')], [titel]).length === 0)
pruefe('Wächter: Anbieter ohne Suche und ohne Adresse wird gemeldet', pillenZielFehler([termin('unbekannt')], []).length === 1)
pruefe('Wächter: Weg ohne Adresse und ohne Titelnamen wird gemeldet', pillenZielFehler([], [{ ...titel, titleDe: undefined } as unknown as Title]).length === 2)
pruefe('Wächter: Termin ohne eigenen Namen sucht wie die Oberfläche nach dem Titelnamen', pillenZielFehler([termin('netflix', { name: undefined })], [titel]).length === 0 && pillenZielFehler([termin('netflix', { name: undefined })], []).length === 1)
pruefe('Wächter: TV ohne jede Quelle wird gemeldet',pillenZielFehler([termin('tv', { sources: [] })], []).length === 1)

/* 3. Die echten Pillen. */
const anker = (html: string): string[] => html.match(/<a [^>]*>/g) ?? []
const hrefOhne = (html: string): string[] => anker(html).filter((a) => !/ href="/.test(a))
const zeile = (r: Release) => renderToStaticMarkup(createElement(TerminZeile, { release: r, titel: 'Heidi', today: '2026-12-17' }))
const heidi = zeile(termin('rtlplus'))
pruefe('Heidi (RTL+ ohne Adresse): jede Pille hat ein href', anker(heidi).length > 0 && hrefOhne(heidi).length === 0, anker(heidi))
pruefe('Heidi: das Ziel ist die RTL+-Suche', heidi.includes('href="https://plus.rtl.de/suche?q=Heidi"'))
pruefe('Heidi: als Suche erkennbar (Marke, Lupe, Hinweis „Bei RTL+ suchen“)', heidi.includes('data-suche') && heidi.includes('<svg') && heidi.includes('Bei RTL+ suchen'), heidi.slice(0, 400))
const direktHtml = zeile(termin('rtlplus', { platformUrl: 'https://plus.rtl.de/heidi' }))
pruefe('Mit Adresse: direkt und ohne Suchmarke', direktHtml.includes('href="https://plus.rtl.de/heidi"') && !direktHtml.includes('data-suche') && !direktHtml.includes('Bei RTL+ suchen'))
for (const p of ['joyn', 'primevideo', 'aniverse', 'crunchyroll', 'kino']) pruefe(`${p} ohne Adresse: jede Pille hat ein href`, hrefOhne(zeile(termin(p))).length === 0, p)
const tv = zeile(termin('tv', { sender: 'ProSieben MAXX' }))
pruefe('TV ohne Adresse: die Pille führt zur Quelle', hrefOhne(tv).length === 0 && tv.includes('href="https://www.anime2you.de/news/1/"'), anker(tv))
const variante = { schluessel: 'v', art: 'vol', name: 'Vol. 1', edition: '', formate: ['bd'], datumJe: { bd: '2027-01-15' }, haendler: [] } as unknown as Variante
const disc = renderToStaticMarkup(createElement(DiscPillen, { liste: [variante], today: '2026-12-17', titel: { id: 1, name: 'Heidi' } }))
pruefe('Disc ohne Shop-Adresse: href zur Amazon-Suche, gekennzeichnet', hrefOhne(disc).length === 0 && disc.includes('amazon.de/s?k=Vol.%201') && disc.includes('data-suche'), anker(disc))

/* 4. Keine Stelle bleibt auf der alten Adresse stehen. */
function dateien(ordner: string): string[] {
  return readdirSync(ordner, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? dateien(join(ordner, e.name)) : e.name.endsWith('.tsx') ? [join(ordner, e.name)] : []))
}
const wurzel = fileURLToPath(new URL('..', import.meta.url))
/** Die Eigenschaften jedes `<Pille …>`-Aufrufs: bis zum schließenden `>` außerhalb von `{…}`; Blockkommentare sind vorher entfernt. */
function pillenKoepfe(quelle: string): string[] {
  const text = quelle.replace(/\/\*[\s\S]*?\*\//g, '')
  const koepfe: string[] = []
  for (const m of text.matchAll(/<Pille\b/g)) {
    let tiefe = 0
    let i = m.index! + m[0].length
    const von = i
    for (; i < text.length; i++) {
      const c = text[i]
      if (c === '{') tiefe++
      else if (c === '}') tiefe--
      else if (c === '>' && tiefe === 0) break
    }
    koepfe.push(text.slice(von, i))
  }
  return koepfe
}
let pillenStellen = 0
for (const datei of dateien(join(wurzel, 'web/src/components'))) {
  for (const kopf of pillenKoepfe(readFileSync(datei, 'utf8'))) {
    pillenStellen++
    pruefe(`${datei.slice(wurzel.length)}: <Pille ohne ziel=`, /\bziel=/.test(kopf), kopf.slice(0, 80))
    pruefe(`${datei.slice(wurzel.length)}: <Pille mit url= (alte Adresse, kein Rückfall)`, !/\burl=(?!\{undefined\})/.test(kopf), kopf.slice(0, 80))
  }
}
pruefe('mindestens acht Pillen-Stellen gefunden (Muster greift)', pillenStellen >= 8, pillenStellen)
pruefe('Der Bau ruft den Wächter auf (13-5-kerndateien.ts)', readFileSync(join(wurzel, 'pipeline/bau/13-5-kerndateien.ts'), 'utf8').includes('...pillenZielFehler(releases'))

if (fehler) process.exit(1)
console.log('check-pillen-ziel: ok')
