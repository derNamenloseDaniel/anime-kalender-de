/**
 * Zusicherung (25.12.2026, DRAMAtical Murder): Die Karte der News-Liste sagt „zurückgezogen“, nicht erst die aufgeklappte Zeile.
 * Eigene Beispieldaten. Aufruf: `npm run check:logic`.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import type { NewsEintrag, NewsMeldung } from '../shared/types.ts'
import { NewsAusgabe } from '../web/src/components/news-ausgabe.tsx'
import { NewsFilterKnoepfe } from '../web/src/components/news-eintrag.tsx'
import { NEWS_FARBE } from '../web/src/components/news-farben.ts'
import { translate } from '../web/src/lib/i18n.tsx'
import type { NewsGruppe } from '../web/src/lib/news-gruppen.ts'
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

/** Eine Tagesausgabe ohne Hover und Klick; `auf`: die aufgeklappten Bündel. */
const ausgabe = (alle: NewsEintrag[], mehr: object = {}): string =>
  renderToStaticMarkup(createElement(NewsAusgabe, { tag: '2026-12-21', alle, offen: new Set<string>(), buendelOffen: new Set<string>(), schalteBuendel: () => {}, umschalten: () => {}, oeffne: () => {}, verlaeufe: { vorgaenger: new Map() } as never, ...mehr }))

const karte = (meldungen: NewsMeldung[]): string => ausgabe([{ am: '2026-12-21', titelId: 900001, titel: 'Beispiel', slug: '900001', meldungen } as NewsEintrag])
const text = (h: string): string => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ')
const gestrichen = (h: string): string[] => [...h.matchAll(/<span class="[^"]*line-through[^"]*">(.*?)<\/span>/g)].map((m) => m[1]!)

const zurueck = karte([meldung('angekuendigt', '2026-12-21', true)])
pruefe('zurückgezogen: die Karte sagt es', text(zurueck).includes('zurückgezogen'), text(zurueck))
pruefe('… und steht unter einer eigenen Überschrift, nicht unter den Ankündigungen', text(zurueck).includes('Angabe zurückgezogen') && !text(zurueck).includes('Neu angekündigt'), text(zurueck))
pruefe('… Art und Termin gestrichen', gestrichen(zurueck).join('|').includes('Angekündigt') && gestrichen(zurueck).join('|').includes('21.12.2026'), gestrichen(zurueck))

const gilt = karte([meldung('angekuendigt', '2026-12-21', false)])
pruefe('geltende Meldung: nichts gestrichen, kein Hinweis', !text(gilt).includes('zurückgezogen') && !gilt.includes('line-through'), text(gilt))

/* Eine von zwei Meldungen derselben Art gilt: Chip bleibt, die Kurzform nennt die geltende. */
const halb = karte([meldung('disc', '2027-01-15', true), meldung('disc', '2027-02-05', false)])
pruefe('eine gilt: kein „zurückgezogen“ auf der Karte', !text(halb).includes('zurückgezogen') && !halb.includes('line-through'), text(halb))
pruefe('zwei Meldungen einer Art: Zähler 2 am Chip', /Auf Disc<span[^>]*>2<\/span>/.test(halb), halb)
pruefe('… und sie steht in der Kurzform', text(halb).includes('05.02.2027') && !text(halb).includes('15.01.2027'), text(halb))

/* Zwei Arten, eine zurückgezogen: nur deren Chip ist gestrichen. */
const zwei = karte([meldung('angekuendigt', '2026-12-21', false), meldung('disc', '2027-01-15', true)])
pruefe('nur die zurückgezogene Art ist gestrichen', gestrichen(zwei).length === 1 && gestrichen(zwei)[0]!.includes('Disc') && text(zwei).split('zurückgezogen').length === 2 && text(zwei).includes('Neu angekündigt'), gestrichen(zwei))
pruefe('eine Meldung je Art: kein Zähler', text(zwei).includes('Angekündigt') && text(zwei).includes('Auf Disc') && !/(Angekündigt|Auf Disc)<span/.test(zwei), zwei)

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

/* Reihenfolge und Farbe (überlebende Mutanten der ersten Probe). */
const andersherum = text(karte([bei('crunchyroll', false), bei('adn', true)]))
pruefe('erste Fassung bleibt vorn, auch wenn sie zuerst kommt', andersherum.indexOf('Neu auf Deutsch') < andersherum.indexOf('Neu bei ADN') && andersherum.includes('bei Crunchyroll') && !andersherum.includes('mit deutscher Synchro'), andersherum)
pruefe('Pille „Neu bei“ in der Farbe der Art „neu“', karte([bei('adn', true)]).includes(NEWS_FARBE.neu) && !karte([bei('adn', true)]).includes('undefined'), karte([bei('adn', true)]))

/* Bündel: Überschrift aus dem Zusammenhang, der Rest hinter einem Knopf, der ihn benennt (27.12.2026). */
const fuenf = [1, 2, 3, 4, 5].map((n) => eintrag(900010 + n, [bei('adn', true)]))
const zu = text(ausgabe(fuenf))
pruefe('fünf neue Titel bei einem Anbieter: eine Überschrift nennt ihn und die Zahl', zu.includes('5 Titel neu bei ADN'), zu)
pruefe('… drei stehen offen, der Knopf sagt, was fehlt', ['11', '12', '13'].every((n) => zu.includes(`Beispiel 9000${n} mit`)) && zu.includes('2 weitere Beispiel 900014, Beispiel 900015'), zu)
const auf = ausgabe(fuenf, { buendelOffen: new Set(['2026-12-21|neuBei|ADN']) })
pruefe('… aufgeklappt stehen alle da, der Knopf klappt wieder ein', fuenf.every((e) => text(auf).includes(`${e.titel} mit`)) && text(auf).includes('Weniger anzeigen') && auf.includes('aria-expanded="true"') && !text(auf).includes('weitere'), text(auf))
pruefe('ein einzelner Rest wird nicht versteckt', !text(ausgabe(fuenf.slice(0, 4))).includes('weitere'), text(ausgabe(fuenf.slice(0, 4))))
pruefe('mit Filter steht alles offen', !text(ausgabe(fuenf, { filter: 'neuBei' })).includes('weitere'))

/* Mit Filter spricht der Eintrag für die gewählte Art (Dragon Ball stand unter „Demnächst im Fernsehen“, gefiltert war „Auf Disc“). */
const beides = [eintrag(900020, [{ art: 'angekuendigt', platform: 'tv', anbieter: 'ProSieben MAXX', datum: '2026-12-31' } as NewsMeldung, meldung('disc', '2027-03-19', false)])]
const [ungefiltert, gefiltert] = [text(ausgabe(beides)), text(ausgabe(beides, { filter: 'disc' }))]
pruefe('ohne Filter: Fernsehtermin vorn, beide Etiketten', ungefiltert.includes('Demnächst im Fernsehen') && ungefiltert.includes('31.12.2026') && ungefiltert.includes('Angekündigt') && ungefiltert.includes('Auf Disc'), ungefiltert)
pruefe('mit Filter „Auf Disc“: Überschrift und Termin der Disc', gefiltert.includes('Neu auf Disc') && gefiltert.includes('19.03.2027') && !gefiltert.includes('Fernsehen'), gefiltert)

/* Das Gesicht des Tages steht groß da und in keinem Bündel. */
const gesicht = { ...eintrag(900030, [{ ...meldung('angekuendigt', '2099-01-19', false), platform: 'netflix' } as NewsMeldung]), banner: 'https://image.tmdb.org/t/p/w500/b.jpg' }
const mitGesicht = ausgabe([gesicht, ...fuenf], { gesicht })
pruefe('das Gesicht des Tages steht einmal, mit Frist und Termin', mitGesicht.split('data-gesicht').length === 2 && text(mitGesicht).split('Beispiel 900030').length === 2 && /noch \d+ Tage/.test(text(mitGesicht)) && text(mitGesicht).includes('19.01.2099'), text(mitGesicht))

pruefe('neuer Anbieter ohne Namen', artLabel({ art: 'neu', weiterer: true } as NewsMeldung) === 'Neuer Anbieter', artLabel({ art: 'neu', weiterer: true } as NewsMeldung))
pruefe('„weiterer“ macht aus keiner anderen Art eine Ankündigung', artLabel({ art: 'disc', weiterer: true } as NewsMeldung) === 'Auf Disc', artLabel({ art: 'disc', weiterer: true } as NewsMeldung))

if (verletzt) {
  console.error(`check-news-karte-zurueckgezogen: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('check-news-karte-zurueckgezogen: in Ordnung')
