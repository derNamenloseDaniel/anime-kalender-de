/**
 * Zusicherungen „nie eine Suchadresse, jede Pille ohne Titelseite sagt es“ (Daniel, 17.12.2026, Heidi auf RTL+; 20:10: „keine
 * suchadresse fallback … dürfen wir auch nirgends benutzen“). Läuft in `check:logic`; kein Netz, kein Browser (die echten Komponenten
 * werden mit `renderToStaticMarkup` zu HTML).
 *
 * 1. `pillenZiel` (shared): Adresse → bei TV/Kino die Quelle → sonst kein Ziel; eine Suchadresse zählt wie keine Adresse
 *    (Ausnahme: Disc-Kauflinks über die Amazon-Suche, bis Daniel entscheidet).
 * 2. Bau-Wächter: `suchadressenFehler` meldet jede Suchadresse an Termin, Weg und Pille; `termineOhneTitelseite` nennt Titel und Anbieter.
 * 3. Die echten Pillen: mit Ziel ein `<a href>`, ohne Ziel kein Link und „Link folgt“; nirgends eine Suchadresse im HTML.
 * 4. Jede `<Pille` in `web/src/components` bekommt `ziel=` und nie `url=`.
 */
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { istDiscSuchausnahme, istSuchadresse, pillenZiel } from '../shared/pillen-ziel.ts'
import { amazonEanUrl, primeVideoSearchUrl } from '../shared/plattform-suche.ts'
import type { Release, Title } from '../shared/types.ts'
import { discSuchausnahmen, suchadressenFehler, termineOhneTitelseite } from './lib/pillen-ziel-fehler.ts'
import { pickPlatformUrl } from './bau/titel-hilfen.ts'
import { TerminZeile } from '../web/src/components/detail/termin-zeile.tsx'
import { DiscPillen } from '../web/src/components/detail/disc-pillen.tsx'
import { Pille } from '../web/src/components/detail/pille.tsx'
import type { Variante } from '../web/src/components/detail/disc-varianten.ts'
import type { CuratedEntry } from './lib/curated.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

/* 1. Die eine Funktion. */
const SUCHEN = [
  'https://plus.rtl.de/suche?q=Heidi',
  'https://www.netflix.com/search?q=LEGO%20One%20Piece',
  'https://www.amazon.de/s?k=Yu-Gi-Oh!&i=instant-video',
  'https://www.joyn.de/suche?search=Conan',
  'https://www.crunchyroll.com/de/search?q=X',
  'https://www.aniverse.de/?s=Heidi',
  'https://www.youtube.com/results?search_query=Heidi',
  'https://www.joyn.de/suche/heidi',
  'https://www.example.de/katalog?q=heidi',
]
pruefe('istSuchadresse erkennt die Suchen aller Anbieter', SUCHEN.every(istSuchadresse), SUCHEN.filter((u) => !istSuchadresse(u)))
const SEITEN = ['https://plus.rtl.de/heidi-classics-p_269133', 'https://animationdigitalnetwork.com/de/video/427-sailor-moon?s=2', 'https://www.amazon.de/gp/video/detail/B0TEST', 'https://www.youtube.com/watch?v=abc']
pruefe('istSuchadresse: Titelseiten (auch ADN ?s=2 = Staffel) sind keine Suche', !SEITEN.some(istSuchadresse), SEITEN.filter(istSuchadresse))
pruefe('istDiscSuchausnahme: nur der Disc-Kauflink über die Amazon-Suche (bis derNamenloseDaniel/anime-kalender-de#7146)', istDiscSuchausnahme('disc', 'https://www.amazon.de/s?k=4020628530846') && !istDiscSuchausnahme('primevideo', 'https://www.amazon.de/s?k=x') && !istDiscSuchausnahme('disc', 'https://www.netflix.com/search?q=x'))
pruefe('RTL+ ohne Adresse: kein Ziel (keine Suche)', pillenZiel({ platform: 'rtlplus' }) === undefined)
pruefe('Suchadresse als Adresse zählt wie keine', SUCHEN.every((u) => pillenZiel({ platform: 'rtlplus', url: u }) === undefined && pillenZiel({ platform: 'primevideo', buyUrl: u }) === undefined))
pruefe('Adresse geht vor', pillenZiel({ platform: 'rtlplus', url: 'https://plus.rtl.de/x' })?.art === 'direkt')
pruefe('Kaufadresse geht vor Anbieteradresse', pillenZiel({ platform: 'disc', url: 'https://a/', buyUrl: 'https://b/' })?.url === 'https://b/')
pruefe('Suche als Kaufadresse: die Anbieteradresse gilt', pillenZiel({ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0TEST', buyUrl: primeVideoSearchUrl('X') })?.url === 'https://www.amazon.de/gp/video/detail/B0TEST')
pruefe('Disc-Kauflink über die Amazon-EAN-Suche: Ausnahme, bleibt Ziel', pillenZiel({ platform: 'disc', buyUrl: amazonEanUrl('4020628531904') })?.url === amazonEanUrl('4020628531904'))
pruefe('… nur bei Disc: Prime mit derselben Adresse hat kein Ziel', pillenZiel({ platform: 'primevideo', buyUrl: amazonEanUrl('4020628531904') }) === undefined)
pruefe('TV: Programm (ersatz) vor Quelle', pillenZiel({ platform: 'tv', ersatz: 'https://tv/p', sources: ['https://q'] })?.url === 'https://tv/p')
pruefe('TV ohne Programm: erste Quelle', pillenZiel({ platform: 'tv', sources: ['https://q'] })?.art === 'quelle')
pruefe('TV: eine API-Adresse wird nie Klickziel, die nächste echte Seite schon', pillenZiel({ platform: 'tv', sources: ['https://api.example.de/v1/x', 'https://q'] })?.url === 'https://q' && pillenZiel({ platform: 'tv', sources: ['https://api.example.de/v1/x'] }) === undefined)
pruefe('TV: eine Suche ist auch als Quelle kein Ziel', pillenZiel({ platform: 'tv', sources: ['https://www.google.com/search?q=x'] }) === undefined)
pruefe('Kino: Kinoheld-Filmseite vor der Meldung', pillenZiel({ platform: 'kino', sources: ['https://www.anime2you.de/a', 'https://www.kinoheld.de/film/x'] })?.url === 'https://www.kinoheld.de/film/x')
pruefe('Kino nur mit Meldung: die Meldung (keine erfundene Kinosuche)', pillenZiel({ platform: 'kino', sources: ['https://www.anime2you.de/a'] })?.art === 'quelle')
pruefe('Ohne Adresse: kein Ziel', pillenZiel({ platform: 'netflix' }) === undefined)

/* Der Bau: kein Such-Rückfall mehr in `pickPlatformUrl` (Handtermine). */
const eintrag = { platform: 'netflix', titleDe: 'LEGO One Piece', search: 'LEGO One Piece' } as unknown as CuratedEntry
pruefe('pickPlatformUrl ohne Deeplink: keine Adresse (keine Suche)', pickPlatformUrl(eintrag, undefined) === undefined)
pruefe('pickPlatformUrl: Weg des Titels gilt', pickPlatformUrl(eintrag, { streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/1' }] } as unknown as Title) === 'https://www.netflix.com/title/1')
/* Yu-Gi-Oh! (481, PR-Datenbau 17.12.2026): der Prime-Weg des Titels war der AniList-Rückfall, eine Suche; 11-3-3 entfernt ihn erst nach Phase 05. */
const prime = { platform: 'primevideo', titleDe: 'Yu-Gi-Oh!' } as unknown as CuratedEntry
const yugioh = { streams: [{ platform: 'primevideo', url: 'https://www.amazon.de/s?k=Yu-Gi-Oh!&i=instant-video' }, { platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0X' }] } as unknown as Title
pruefe('pickPlatformUrl: Suche als Weg des Titels zählt nicht, der nächste Weg desselben Anbieters gilt', pickPlatformUrl(prime, yugioh) === 'https://www.amazon.de/gp/video/detail/B0X', pickPlatformUrl(prime, yugioh))
pruefe('pickPlatformUrl: nur eine Suche als Weg des Titels → keine Adresse', pickPlatformUrl(prime, { streams: [yugioh.streams[0]] } as unknown as Title) === undefined)

/* 2. Der Bau-Wächter. */
const termin = (platform: string, extra: Partial<Release> = {}): Release =>
  ({ slug: `t-${platform}`, titleId: 1, name: 'Heidi', platform, releaseType: 'batch', schedule: { firstEpisodeDate: '2026-12-15' }, sources: ['https://www.anime2you.de/news/1/'], ...extra }) as unknown as Release
const titel = { id: 1, slug: 'heidi', titleDe: 'Heidi', streams: [{ platform: 'rtlplus', url: '' }] } as unknown as Title
pruefe('Wächter: Termine und Wege ohne Adresse sind kein Fehler', suchadressenFehler([termin('rtlplus'), termin('tv'), termin('kino')], [titel]).length === 0)
pruefe('Wächter: Suchadresse am Termin ist rot', suchadressenFehler([termin('netflix', { platformUrl: SUCHEN[1] })], []).length >= 1)
pruefe('Wächter: Suchadresse als Kaufadresse ist rot', suchadressenFehler([termin('primevideo', { buyUrl: SUCHEN[2] })], []).length >= 1)
pruefe('Wächter: Suchadresse am Weg ist rot', suchadressenFehler([], [{ ...titel, streams: [{ platform: 'joyn', url: SUCHEN[3] }] } as unknown as Title]).length === 1)
pruefe('Wächter: Suchadresse an einem Ansehen-Weg (watchLinks) ist rot', suchadressenFehler([], [{ ...titel, watchLinks: [{ name: 'X', kind: 'stream', url: SUCHEN[0] }] } as unknown as Title]).length === 1)
pruefe('Wächter: Disc-Kauflinks über die Amazon-Suche sind die gezählte Ausnahme', suchadressenFehler([termin('disc', { buyUrl: amazonEanUrl('4020628531904') })], [{ ...titel, watchLinks: [{ name: 'Amazon', kind: 'buy', url: amazonEanUrl('1') }] } as unknown as Title]).length === 0 && discSuchausnahmen([termin('disc', { buyUrl: amazonEanUrl('4020628531904') })], [{ ...titel, watchLinks: [{ name: 'Amazon', kind: 'buy', url: amazonEanUrl('1') }] } as unknown as Title]) === 2)
const liste = termineOhneTitelseite([termin('rtlplus'), termin('tv'), termin('netflix', { platformUrl: 'https://www.netflix.com/title/1' })], new Map([[1, titel]]))
pruefe('Liste ohne Titelseite: nur Heidi bei RTL+, mit Titel und Anbieter', liste.length === 1 && liste[0]!.includes('Heidi') && liste[0]!.includes('rtlplus'), liste)

/* 3. Die echten Pillen. */
const anker = (html: string): string[] => html.match(/<a [^>]*>/g) ?? []
const hrefs = (html: string): string[] => [...html.matchAll(/ href="([^"]*)"/g)].map((m) => m[1]!.replace(/&amp;/g, '&'))
const zeile = (r: Release) => renderToStaticMarkup(createElement(TerminZeile, { release: r, titel: 'Heidi', today: '2026-12-17' }))
const heidi = zeile(termin('rtlplus'))
pruefe('Heidi (RTL+ ohne Adresse): keine Suchadresse im HTML', !hrefs(heidi).some(istSuchadresse) && !heidi.includes('/suche'), hrefs(heidi))
pruefe('Heidi: die Pille sagt „Link folgt“ und ist kein Link auf eine Suche', heidi.includes('data-link-folgt') && heidi.includes('Link folgt'), heidi.slice(0, 400))
const direktHtml = zeile(termin('rtlplus', { platformUrl: 'https://plus.rtl.de/heidi-classics-p_269133' }))
pruefe('Mit Adresse: Link auf die Titelseite, ohne „Link folgt“', direktHtml.includes('href="https://plus.rtl.de/heidi-classics-p_269133"') && !direktHtml.includes('data-link-folgt'))
const mitFuss = renderToStaticMarkup(createElement(Pille, { name: 'TOGGO · Staffel 1–2', fuss: createElement('a', { href: 'https://www.toggo.de/x' }, '1') }))
pruefe('Pille mit Fußzeile (TOGGO-Staffelknöpfe): kein „Link folgt“, die Knöpfe tragen die Links', !mitFuss.includes('data-link-folgt') && mitFuss.includes('href="https://www.toggo.de/x"'), mitFuss.slice(0, 300))
for (const p of ['joyn', 'primevideo', 'aniverse', 'crunchyroll', 'netflix']) {
  const h = zeile(termin(p))
  pruefe(`${p} ohne Adresse: keine Suche, „Link folgt“`, !hrefs(h).some(istSuchadresse) && h.includes('data-link-folgt'), hrefs(h))
}
const tv = zeile(termin('tv', { sender: 'ProSieben MAXX' }))
pruefe('TV ohne Adresse: die Pille führt zur Quelle', tv.includes('href="https://www.anime2you.de/news/1/"') && !tv.includes('data-link-folgt'), anker(tv))
const variante = { schluessel: 'v', art: 'vol', name: 'Vol. 1', edition: '', formate: ['bd'], datumJe: { bd: '2027-01-15' }, haendler: [] } as unknown as Variante
const disc = renderToStaticMarkup(createElement(DiscPillen, { liste: [variante], today: '2026-12-17', titel: { id: 1, name: 'Heidi' } }))
pruefe('Disc ohne Shop-Adresse: keine Suche, „Link folgt“', !hrefs(disc).some(istSuchadresse) && disc.includes('data-link-folgt'), hrefs(disc))

/* 4. Keine Stelle umgeht `ziel`. */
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
pruefe('Der Bau ruft den Wächter auf (13-5-kerndateien.ts)', readFileSync(join(wurzel, 'pipeline/bau/13-5-kerndateien.ts'), 'utf8').includes('fehler: suchadressenFehler(releases'))

if (fehler) process.exit(1)
console.log('check-pillen-ziel: ok')
