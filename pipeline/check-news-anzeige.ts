/**
 * Zusicherung (27.12.2026): Was auf der News-Seite wirklich steht: Kopf einer Tagesausgabe, Gesicht des Tages, Bündel mit Einklapper, große Kacheln und
 * Favoriten-Kasten. Was ausgewählt wird, prüft `check-news-ueberblick.ts`. Eigene Beispieldaten. Aufruf: `npm run check:logic`.
 */
import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { addDays } from '../shared/time.ts'
import type { NewsEintrag, NewsMeldung } from '../shared/types.ts'
import { NewsAufmacher } from '../web/src/components/news-aufmacher.tsx'
import { NewsAusgabe, offenVorn } from '../web/src/components/news-ausgabe.tsx'
import { NewsFavoriten } from '../web/src/components/news-favoriten.tsx'
import { NewsBilderFrei } from '../web/src/components/news-kachel.tsx'
import { newsSpaetVorab } from '../web/src/components/news-spaet-lazy.tsx'
import { ignoriereCss } from '../tools/mini-dom.ts'
import { festeUhr } from '../tools/feste-uhr.ts'
import { ausgabeDatum } from '../web/src/lib/news-buendel.ts'
import '../web/src/lib/i18n-spaet.ts'
import '../web/src/lib/i18n-spaet-news.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown): void => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), ist)

festeUhr('2026-12-27T12:00:00Z')
ignoriereCss()
await newsSpaetVorab() // die aufgeklappten Meldungen liegen in einem eigenen Paket
const HEUTE = '2026-12-27'
const GESTERN = addDays(HEUTE, -1)
const FERN = addDays(HEUTE, -5)
const tmdb = (name: string) => `https://image.tmdb.org/t/p/w500/${name}.jpg`
const m = (art: NewsMeldung['art'], datum?: string, mehr: object = {}): NewsMeldung => ({ art, platform: 'netflix', ...(datum ? { datum } : {}), ...mehr }) as NewsMeldung
const e = (titelId: number, meldungen: NewsMeldung[], mehr: object = {}): NewsEintrag => ({ am: HEUTE, titelId, titel: `Titel ${titelId}`, slug: String(titelId), beliebt: 20, meldungen, ...mehr }) as NewsEintrag
const disc = (n: number, datum = '2030-01-01') => e(n, [m('disc', datum)], { beliebt: 40 - n })
const male = <P extends object>(was: FunctionComponent<P>, eigenschaften: P, frei = true): string => renderToStaticMarkup(createElement(NewsBilderFrei, { value: frei }, createElement(was, eigenschaften)))
const text = (h: string): string => h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim()
const zeilen = { offen: new Set<string>(), umschalten: () => {}, oeffne: () => {}, verlaeufe: { vorgaenger: new Map() } as never }
const ausgabe = (tag: string, alle: NewsEintrag[], mehr: object = {}, frei = true): string => male(NewsAusgabe as never, { tag, alle, buendelOffen: new Set<string>(), schalteBuendel: () => {}, ...zeilen, ...mehr } as never, frei)
const titelIn = (h: string): number[] => [...h.matchAll(/<li\b.*?<\/li>/g)].map((x) => Number(/Titel (\d+)/.exec(x[0])?.[1]))
const kopf = (h: string): string => text(/<h2.*?<\/h2>/.exec(h)![0])
const klasse = (h: string): string => /<section data-buendel="[^"]*" class="([^"]*)"/.exec(h)![1]!

console.log('\nKopf einer Tagesausgabe')
gleich('heute und gestern beim Namen, sonst das Datum; eine Meldung in der Einzahl', [ausgabe(HEUTE, [disc(1), disc(2)]), ausgabe(GESTERN, [disc(1)]), ausgabe(FERN, [disc(1), disc(2)])].map(kopf), [`Heute ${ausgabeDatum(HEUTE, HEUTE)} · 2 Meldungen`, `Gestern ${ausgabeDatum(GESTERN, HEUTE)} · 1 Meldung`, `${ausgabeDatum(FERN, HEUTE)} 2 Meldungen`])

console.log('\nBündel und Einklapper')
{
  const viele = ausgabe(HEUTE, [1, 2, 3, 4, 5].map((n) => disc(n)))
  gleich('drei stehen offen, der Rest beim Namen genannt', [titelIn(viele), text(/<button[^>]*aria-expanded="false" class="ak-tz-gleich.*?<\/button>/.exec(viele)?.[0] ?? '')], [[1, 2, 3], '2 weitere Titel 4, Titel 5 ›'])
  const acht = text(ausgabe(HEUTE, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => disc(n))))
  pruefe('höchstens sechs Namen am Knopf', acht.includes('7 weitere') && acht.includes('Titel 9') && !acht.includes('Titel 10'), acht)
  gleich('ein einzelner Rest steht gleich da', [titelIn(ausgabe(HEUTE, [1, 2, 3, 4].map((n) => disc(n)))), text(ausgabe(HEUTE, [1, 2, 3, 4].map((n) => disc(n)))).includes('weitere')], [[1, 2, 3, 4], false])
  const auf = ausgabe(HEUTE, [disc(1), disc(2), disc(3), disc(4, '2030-06-01'), disc(5, '2030-02-01')], { buendelOffen: new Set([`${HEUTE}|disc`]) })
  gleich('aufgeklappt: der Rest nach Termin, der Knopf klappt wieder zu', [titelIn(auf), text(auf).includes('Weniger anzeigen'), text(auf).includes('weitere')], [[1, 2, 3, 5, 4], true, false])
  gleich('mit Filter steht alles offen', titelIn(ausgabe(HEUTE, [1, 2, 3, 4, 5].map((n) => disc(n)), { filter: 'disc' })), [1, 2, 3, 4, 5])
  gleich('offene Zeilen: am Rechner und bis gestern drei, am Handy davor eine', [offenVorn(FERN, GESTERN, true), offenVorn(GESTERN, GESTERN, false), offenVorn(HEUTE, GESTERN, false), offenVorn(FERN, GESTERN, false)], [3, 3, 3, 1])
  const spalten = (n: number, mehr: object = {}) => klasse(ausgabe(HEUTE, Array.from({ length: n }, (_, i) => disc(i + 1)), mehr)).replace('min-w-0', '').trim()
  gleich('kleine Bündel nebeneinander, große über die ganze Breite', [1, 2, 3, 5].map((n) => spalten(n)), ['', 'sm:col-span-2', 'sm:col-span-2 lg:col-span-3', 'col-span-full'])
  gleich('eine aufgeklappte Zeile braucht die ganze Breite', spalten(1, { offen: new Set([`${HEUTE}|1`]) }), 'col-span-full')
  const neuBei = (n: number) => e(n, [m('neu', undefined, { platform: 'joyn', weiterer: true })])
  gleich('der Anbieter steht auch bei gemeinsamer Überschrift an der Zeile, die Art „Auf Disc“ nicht doppelt', [text(ausgabe(HEUTE, [neuBei(1), neuBei(2)])).includes('Neu bei Joyn'), text(ausgabe(HEUTE, [disc(1)])).includes('Auf Disc')], [true, false])
}

console.log('\nGesicht des Tages')
{
  const g = e(7, [m('angekuendigt', addDays(HEUTE, 2)), m('disc', '2030-01-01')], { banner: tmdb('b'), cover: tmdb('c') })
  const bild = (x: NewsEintrag, mehr: object = {}, frei = true) => ausgabe(HEUTE, [x, disc(1)], { gesicht: x, ...mehr }, frei)
  const teil = (h: string): string => h.slice(h.indexOf('data-gesicht'), h.indexOf('data-buendel'))
  const h = teil(bild(g))
  gleich('Banner und Cover, Frist, Name, Arten', [h.includes('/b.jpg'), h.includes('/c.jpg'), /noch 2 Tage Titel 7 .*Angekündigt/.test(text(h)), text(h).includes('Disc')], [true, true, true, true])
  gleich('… steht dann in keinem Bündel', titelIn(bild(g)), [1])
  gleich('ohne Freigabe kein Bild', teil(bild(g, {}, false)).includes('<img'), false)
  const ohneFrist = [m('neu', GESTERN), m('disc', '2030-01'), m('disc')].map((x) => text(teil(bild(e(7, [x], { banner: tmdb('b') })))))
  gleich('Vergangenes, ein Monat und ein fehlender Tag tragen keine Frist; heute schon', [...ohneFrist.map((x) => /noch|Jetzt da/.test(x)), text(teil(bild(e(7, [m('kino', `${HEUTE}T20:00`)], { banner: tmdb('b') })))).includes('Heute')], [false, false, false, true])
  const morgen = addDays(HEUTE, 1)
  const mitAnkuendigung = (mehr: object) => text(teil(bild(e(7, [m('angekuendigt', morgen, mehr), m('disc')], { banner: tmdb('b') }))))
  gleich('eine Frist nur aus einem belegten Termin, nie aus einem geschätzten, ersetzten oder zurückgezogenen', [{}, { geschaetzt: true }, { ersetzt: {} }, { zurueckgezogen: '2026-12-26' }].map((x) => mitAnkuendigung(x).includes('Morgen')), [true, false, false, false])
  gleich('… dann spricht das Gesicht für die belegte Meldung', [mitAnkuendigung({ geschaetzt: true }).includes('28.'), mitAnkuendigung({ ersetzt: {} }).includes('28.')], [false, false])
  gleich('… auch allein trägt ein geschätzter Termin keine Frist', /Morgen|noch/.test(text(teil(bild(e(7, [m('angekuendigt', morgen, { geschaetzt: true })], { banner: tmdb('b') }))))), false)
  gleich('ohne Cover nur das Banner', teil(bild(e(7, [m('neu')], { banner: tmdb('b') }))).split('<img').length, 2)
  gleich('nur mehrere Meldungen klappen auf', [/aria-expanded="false"/.test(teil(bild(g))), teil(bild(e(7, [m('neu')], { banner: tmdb('b') }))).includes('aria-expanded')], [true, false])
  const aufgeklappt = teil(bild(g, { offen: new Set([`${HEUTE}|7`]) }))
  pruefe('… dann stehen beide Meldungen darunter', aufgeklappt.includes('aria-expanded="true"') && aufgeklappt.length > h.length + 200, [h.length, aufgeklappt.length])
}

console.log('\nGroße Kacheln')
{
  const zeige = (liste: object[], frei = true, gezeichnet = frei) => male(NewsAufmacher, { liste: liste as never, gezeichnet, frei, oeffne: () => {} })
  const gross = { e: e(1, [m('angekuendigt', '2030-01-19')], { banner: tmdb('b'), cover: tmdb('c') }), m: m('angekuendigt', '2030-01-19'), tage: 23 }
  const klein = (n: number, mehr: object = {}) => ({ e: e(n, [m('neu')], { cover: tmdb(`k${n}`) }), m: m('neu', undefined, mehr) })
  const h = zeige([gross, klein(2), klein(3, { teil: 'Kapitel 3' }), klein(4, { staffel: 'Staffel 2', teil: 'Titel 4' })])
  gleich('ohne Auswahl nichts', zeige([]), '')
  pruefe('die große: Frist, Name, Art und Termin', text(h).startsWith('noch 23 Tage Titel 1 Angekündigt · 19. Januar 2030 bei Netflix'), text(h).slice(0, 90))
  gleich('… mit hohem Vorrang und Banner, die kleinen erst nach der Freigabe', [/<img[^>]*fetchPriority="high"/i.test(h), /\/b\.jpg/.test(h), h.split('<img').length - 1, zeige([gross, klein(2)], false).split('<img').length - 1], [true, true, 4, 1])
  gleich('drei kleine, jede mit Frist, Name und Ort', [h.split('<li ').length - 1, /Jetzt da Titel 2 bei Netflix/.test(text(h))], [3, true])
  gleich('der Teil steht dabei; heißt er wie der Titel, die Staffel', [/Titel 3 Kapitel 3/.test(text(h)), /Titel 4 Staffel 2/.test(text(h))], [true, true])
  gleich('allein über die ganze Breite', [zeige([gross]).includes('<ul'), zeige([gross]).includes('lg:grid-cols'), h.includes('lg:grid-cols')], [false, false, true])
  const ohneBanner = zeige([{ ...gross, e: { ...gross.e, banner: undefined } }])
  pruefe('ohne Banner das Cover am Rand', /class="[^"]*right-0[^"]*"/.test(/<img[^>]*>/.exec(ohneBanner)![0]) && ohneBanner.includes('/c.jpg'), ohneBanner.slice(0, 300))
  const bilder = (gezeichnet: boolean, mehr: object = { banner: undefined }) => [...zeige([{ ...gross, e: { ...gross.e, ...mehr } }], false, gezeichnet).matchAll(/<img[^>]*>/g)].map((x) => x[0])
  const klasse = (b: string | undefined) => / class="([^"]*)"/.exec(b ?? '')?.[1]
  gleich('… sobald es zu sehen ist, liegt das scharfe darüber; ein Banner bleibt allein', [bilder(false).length, bilder(true).length, / sizes="([^"]*)"/.exec(bilder(true)[1]!)?.[1], bilder(true, {}).length], [1, 2, '180px', 1])
  gleich('… genau übereinander: gleiche Klassen, festes Seitenverhältnis', [klasse(bilder(true)[0]) === klasse(bilder(true)[1]), klasse(bilder(true)[0])?.includes('aspect-[2/3]')], [true, true])
  gleich('… mit hohem Vorrang, aber ohne das Merkmal des ersten Bilds', [/fetchPriority="high"/i.test(bilder(true)[1]!), bilder(true).map((b) => b.includes('data-kachel-bild'))], [true, [true, false]])
  gleich('ohne beides kein Bild', zeige([{ ...gross, e: { ...gross.e, banner: undefined, cover: undefined } }]).includes('<img'), false)
}

console.log('\nFavoriten-Kasten')
{
  const zeige = (favoriten: number[]) => male(NewsFavoriten as never, { tage: [[HEUTE, [disc(1), disc(2)]]], favorites: new Set(favoriten), ...zeilen } as never)
  gleich('Überschrift und nur die Favoriten; ohne Treffer nichts', [text(zeige([2])).includes('Neues zu deinen Favoriten'), titelIn(zeige([2])), zeige([9]), zeige([])], [true, [2], '', ''])
}

if (verletzt) {
  console.error(`\ncheck-news-anzeige: ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\ncheck-news-anzeige: in Ordnung')
