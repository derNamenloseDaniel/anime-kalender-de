/**
 * Zusicherung (25.12.2026, DRAMAtical Murder): Die Karte der News-Liste sagt „zurückgezogen“, nicht erst die aufgeklappte Zeile.
 * Eigene Beispieldaten. Aufruf: `npm run check:logic`.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { NewsEintrag, NewsMeldung } from '../shared/types.ts'
import { NewsTag } from '../web/src/components/news-tag.tsx'
import { NewsFilterKnoepfe } from '../web/src/components/news-eintrag.tsx'
import { NEWS_FARBE } from '../web/src/components/news-farben.ts'
import { translate } from '../web/src/lib/i18n.tsx'
import { teileGleichmelder, type NewsGruppe } from '../web/src/lib/news-gruppen.ts'
import { artLabel } from '../web/src/lib/news-text.ts'
import { useNewsListe, type NewsListe } from '../web/src/lib/use-news-liste.ts'
import '../web/src/lib/i18n-spaet.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.log(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const meldung = (art: NewsMeldung['art'], datum: string, weg: boolean): NewsMeldung =>
  ({ art, datum, platform: 'primevideo', ...(weg ? { zurueckgezogen: { grund: 'x' } } : {}) }) as NewsMeldung

function karte(meldungen: NewsMeldung[]): string {
  const e = { am: '2026-12-21', titelId: 900001, titel: 'Beispiel', slug: '900001', meldungen } as NewsEintrag
  return renderToStaticMarkup(createElement(NewsTag, { tag: e.am, alle: [e], offen: new Set<string>(), gleichOffen: false, schalteGleich: () => {}, umschalten: () => {}, oeffne: () => {}, verlaeufe: { vorgaenger: new Map() } } as never))
}
const text = (h: string): string => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const gestrichen = (h: string): string[] => [...h.matchAll(/<span class="[^"]*line-through[^"]*">(.*?)<\/span>/g)].map((m) => m[1]!)

const zurueck = karte([meldung('angekuendigt', '2026-12-21', true)])
pruefe('zurückgezogen: die Karte sagt es', text(zurueck).includes('zurückgezogen'), text(zurueck))
pruefe('… Art und Termin gestrichen', gestrichen(zurueck).join('|').includes('Angekündigt') && gestrichen(zurueck).join('|').includes('21.12.2026'), gestrichen(zurueck))

const gilt = karte([meldung('angekuendigt', '2026-12-21', false)])
pruefe('geltende Meldung: nichts gestrichen, kein Hinweis', !text(gilt).includes('zurückgezogen') && !gilt.includes('line-through'), text(gilt))

/* Eine von zwei Meldungen derselben Art gilt: Chip bleibt, die Kurzform nennt die geltende. */
const halb = karte([meldung('disc', '2027-01-15', true), meldung('disc', '2027-02-05', false)])
pruefe('eine gilt: kein „zurückgezogen“ auf der Karte', !text(halb).includes('zurückgezogen') && !halb.includes('line-through'), text(halb))
pruefe('zwei Meldungen einer Art: Zähler 2 am Chip', /Auf Disc<span[^>]*>2<\/span>/.test(halb), halb)
pruefe('eine Meldung: kein Zähler', !gilt.includes("Angekündigt<span"), gilt)
pruefe('… und sie steht in der Kurzform', text(halb).includes('05.02.2027') && !text(halb).includes('15.01.2027'), text(halb))

/* Zwei Arten, eine zurückgezogen: nur deren Chip ist gestrichen. */
const zwei = karte([meldung('angekuendigt', '2026-12-21', false), meldung('disc', '2027-01-15', true)])
pruefe('nur die zurückgezogene Art ist gestrichen', gestrichen(zwei).length === 1 && gestrichen(zwei)[0]!.includes('Disc') && text(zwei).split('zurückgezogen').length === 2, gestrichen(zwei))

/* Weiterer Anbieter ist eine eigene Gruppe: eigene Pille, hinter „Neu auf Deutsch“, eigener Filter (27.12.2026). */
const bei = (platform: string, weiterer: boolean): NewsMeldung => ({ art: 'neu', datum: '2026-12-21', platform, ...(weiterer ? { weiterer } : {}) }) as NewsMeldung
const gemischt = text(karte([bei('adn', true), bei('crunchyroll', false)]))
pruefe('erste Fassung vor neuem Anbieter, zwei Pillen', gemischt.indexOf('Neu auf Deutsch') >= 0 && gemischt.indexOf('Neu auf Deutsch') < gemischt.indexOf('Neu bei ADN'), gemischt)
pruefe('… die Kurzform nennt die erste Fassung', gemischt.includes('bei Crunchyroll') && !gemischt.includes('mit deutscher Synchro'), gemischt)
const zweiAnbieter = text(karte([bei('adn', true), bei('netflix', true)]))
pruefe('zwei neue Anbieter: die Zahl steht nur im Namen', zweiAnbieter.includes('Neu bei 2 Anbietern') && !zweiAnbieter.includes('Anbietern 2'), zweiAnbieter)
const zweimalEiner = text(karte([bei('adn', true), bei('adn', true)]))
pruefe('zwei Meldungen bei einem neuen Anbieter: Name und Zähler', zweimalEiner.includes('Neu bei ADN 2'), zweimalEiner)
const nurWeiterer = text(karte([bei('adn', true)]))
pruefe('nur neuer Anbieter: Pille nennt ihn, Kurzform wiederholt ihn nicht', nurWeiterer.includes('Neu bei ADN') && nurWeiterer.includes('mit deutscher Synchro') && !nurWeiterer.includes('Neu auf Deutsch') && !nurWeiterer.includes('auch bei'), nurWeiterer)

const eintrag = (titelId: number, meldungen: NewsMeldung[]): NewsEintrag => ({ am: '2026-12-21', titelId, titel: 'Beispiel ' + titelId, slug: String(titelId), meldungen }) as NewsEintrag
const bestand = [eintrag(900001, [bei('crunchyroll', false)]), eintrag(900002, [bei('adn', true)]), eintrag(900003, [bei('netflix', true)])]
function liste(filter: NewsGruppe | null): NewsListe {
  let gefunden: NewsListe | undefined
  const Sonde = (): null => ((gefunden = useNewsListe({ titleById: new Map() } as never, bestand, '2026-12-01', filter)), null)
  renderToStaticMarkup(createElement(Sonde))
  return gefunden!
}
const ids = (l: NewsListe): number[] => l.tage.flatMap(([, e]) => e.map((x) => x.titelId))
pruefe('Zähler je Gruppe: 1 erste Fassung, 2 neue Anbieter', liste(null).jeArt.get('neu') === 1 && liste(null).jeArt.get('neuBei') === 2, [...liste(null).jeArt])
pruefe('Filter trennt beide Gruppen', ids(liste('neu')).join() === '900001' && ids(liste('neuBei')).join() === '900002,900003' && ids(liste(null)).length === 3, [ids(liste('neu')), ids(liste('neuBei'))])
const knoepfe = renderToStaticMarkup(createElement(NewsFilterKnoepfe, { setFilter: () => {}, filter: null, t: translate as never, jeArt: liste(null).jeArt }))
pruefe('Filterknöpfe: beide Gruppen mit Name und Zahl', text(knoepfe).includes('Neu auf Deutsch 1') && text(knoepfe).includes('Neuer Anbieter 2'), text(knoepfe))
pruefe('… beide in der Farbe der Art „neu“', knoepfe.split(NEWS_FARBE.neu).length === 3, knoepfe)

const vier = [1, 2, 3, 4].map((n) => eintrag(900010 + n, [bei('adn', true)]))
const sammel = text(renderToStaticMarkup(createElement(NewsTag, { tag: '2026-12-21', alle: vier, offen: new Set<string>(), gleichOffen: false, schalteGleich: () => {}, umschalten: () => {}, oeffne: () => {}, verlaeufe: { vorgaenger: new Map() } } as never)))
pruefe('vier reine Anbieter-Meldungen eingeklappt', sammel.includes('4 weitere „Neu bei …“-Meldungen anzeigen'), sammel)

/* Reihenfolge, Farbe, Randfälle der Sammelzeile und der Pillentexte (überlebende Mutanten der ersten Probe). */
const andersherum = text(karte([bei('crunchyroll', false), bei('adn', true)]))
pruefe('erste Fassung bleibt vorn, auch wenn sie zuerst kommt', andersherum.indexOf('Neu auf Deutsch') < andersherum.indexOf('Neu bei ADN') && andersherum.includes('bei Crunchyroll') && !andersherum.includes('mit deutscher Synchro'), andersherum)
pruefe('Pille „Neu bei“ in der Farbe der Art „neu“', karte([bei('adn', true)]).includes(NEWS_FARBE.neu) && !karte([bei('adn', true)]).includes('undefined'), karte([bei('adn', true)]))

const tagMit = (alle: NewsEintrag[], gleichOffen: boolean): string =>
  text(renderToStaticMarkup(createElement(NewsTag, { tag: '2026-12-21', alle, offen: new Set<string>(), gleichOffen, schalteGleich: () => {}, umschalten: () => {}, oeffne: () => {}, verlaeufe: { vorgaenger: new Map() } } as never)))
pruefe('aufgeklappte Sammelzeile bietet das Einklappen an', tagMit(vier, true).includes('„Neu bei …“-Meldungen einklappen'), tagMit(vier, true))
const erstmals = [1, 2, 3, 4].map((n) => eintrag(900020 + n, [bei('adn', false)]))
pruefe('erste Fassungen werden nie eingeklappt', !tagMit(erstmals, false).includes('weitere „Neu bei'), tagMit(erstmals, false))
pruefe('Einträge ohne Meldung zählen nicht als Anbieter-Meldung', teileGleichmelder([1, 2, 3, 4].map((n) => eintrag(900030 + n, []))).gleich.length === 0)

pruefe('neuer Anbieter ohne Namen', artLabel({ art: 'neu', weiterer: true } as NewsMeldung) === 'Neuer Anbieter', artLabel({ art: 'neu', weiterer: true } as NewsMeldung))
pruefe('„weiterer“ macht aus keiner anderen Art eine Ankündigung', artLabel({ art: 'disc', weiterer: true } as NewsMeldung) === 'Auf Disc', artLabel({ art: 'disc', weiterer: true } as NewsMeldung))

if (verletzt) {
  console.error(`check-news-karte-zurueckgezogen: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-news-karte-zurueckgezogen: in Ordnung')
