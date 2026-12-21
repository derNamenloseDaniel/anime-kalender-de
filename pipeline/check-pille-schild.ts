/**
 * Zusicherungen zur Schild-Regel der Anbieter-Pillen (Daniel, 20.12.2026: „überall deutsch, das sieht komisch und redundant aus“):
 * welcher Fall welches Schild trägt. Voll deutsch: keins (nur Vorlesetext); teilweise deutsch: „Deutsch Fg. 1–155“; ungeklärt:
 * „Sprache offen“; kein Deutsch: „Nur OmU“; der Kasten sagt „alle mit deutscher Synchro“ nur, wenn jede Pille voll deutsch ist.
 * Aufruf: `npm run check:logic`.
 */
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { DubStatus, KopfSagtOffen, Pille } from '../web/src/components/detail/pille.tsx'
import { pilleIstVollDeutsch, schildSichtbar, teilweiseBereich, type SchildArt } from '../web/src/components/detail/pille-schild.ts'
import { KastenPillen } from '../web/src/components/detail/antwort-kasten-teile.tsx'
import { pillenName, shopName } from '../web/src/components/detail/pille-name.ts'
import { discZeilen, streamZeilen } from '../web/src/components/detail/wege-zeilen.tsx'
import { sortiereNachZugang } from '../web/src/components/detail/wege-sortieren.ts'
import { translate } from '../web/src/lib/i18n.tsx'
import type { StreamLink, Title } from '../shared/types.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

console.log('\nWelcher Zustand trägt ein sichtbares Schild:')
const zeigt = (art: SchildArt, kopfOffen = false): boolean => schildSichtbar(art, kopfOffen)
pruefe('belegt: keins', !zeigt('belegt'))
pruefe('JustWatch-Ton an genau dieser Seite (sieht aus wie belegt): keins', !zeigt('jwDeutsch'))
pruefe('Untertitel-Weg: keins (die Seite zeigt ihn nie)', !zeigt('omu'))
pruefe('Sprache offen: grau, sichtbar', zeigt('offen'))
pruefe('Sprache offen, Kopf sagt es schon: keins', !zeigt('offen', true))
pruefe('Abgeleitetes Deutsch (laut JustWatch, Schwester-Shop, Annahme, laut Anbieter) bleibt sichtbar', (['justwatch', 'schwester', 'annahme', 'anbieter'] as const).every((a) => zeigt(a)))
pruefe('teilweise und „Nur OmU“: sichtbar', zeigt('teilweise') && zeigt('nurOmu'))

console.log('\nBereich der teilweise deutschen Pille:')
const r = (from: number, to: number, dub: boolean) => ({ from, to, dub })
pruefe('alles deutsch: kein Bereich', teilweiseBereich([r(1, 12, true)], 12, true) === undefined)
pruefe('ohne Bereiche: kein Bereich', teilweiseBereich(undefined, 12, true) === undefined)
pruefe('Folgen ohne deutschen Ton am Weg: Bereich der deutschen', teilweiseBereich([r(1, 155, true), r(156, 170, false)], 170, false) === '1–155')
pruefe('abgeschlossen, Folgen nicht im Angebot: Bereich', teilweiseBereich([r(1, 75, true)], 100, true) === '1–75')
pruefe('laufend, Folgen noch nicht erschienen: kein Bereich', teilweiseBereich([r(1, 5, true)], 12, false) === undefined)
pruefe('nur ohne Ton, nichts deutsch: kein „Deutsch“-Schild', teilweiseBereich([r(1, 12, false)], 12, true) === undefined)
pruefe('mehr als zwei Bereiche: gekürzt mit „+n“', teilweiseBereich([r(1, 2, true), r(4, 5, true), r(7, 8, true), r(10, 10, false)], 12, true) === '1–2, 4–5 +1')

console.log('\nSchild im Markup:')
const html = (art: Parameters<typeof DubStatus>[0]['art'], teilweise?: string, kopfOffen = false) =>
  renderToStaticMarkup(createElement(KopfSagtOffen.Provider, { value: kopfOffen }, createElement(DubStatus, { art, teilweise })))
const text = (m: string) => m.replace(/<[^>]+>/g, '')
pruefe('voll deutsch: nur unsichtbarer Vorlesetext „Deutsche Synchro“', html('belegt') === '<span data-beleg="allgemein" class="sr-only">Deutsche Synchro</span>', html('belegt'))
pruefe('teilweise: „Deutsch Fg. 1–155“ in Grün', text(html('belegt', '1–155')) === 'Deutsch Fg. 1–155' && html('belegt', '1–155').includes('bg-ak-gut'), html('belegt', '1–155'))
pruefe('ungeklärt: „Sprache offen“ grau', text(html('offen')) === 'Sprache offen' && html('offen').includes('bg-ak-flaeche-2'), html('offen'))
pruefe('kein Deutsch: „Nur OmU“ im Fehlerton', text(html('nurOmu')) === 'Nur OmU' && html('nurOmu').includes('bg-ak-fehler'), html('nurOmu'))
pruefe('Untertitel-Weg: nichts im Markup', html('omu') === '')
pruefe('abgeleitet: Schild bleibt grau, nie grün', html('anbieter').includes('bg-ak-fremd') && !html('anbieter').includes('bg-ak-gut'))
pruefe('Teilbereich gilt nur für belegtes Deutsch, nicht für „laut Anbieter“', text(html('anbieter', '1–5')) === 'Deutsch laut Anbieter', html('anbieter', '1–5'))

console.log('\nKopf des Kastens:')
const pille = (name: string, vollDeutsch: boolean | undefined) => createElement(Pille, { key: name, name, url: 'https://x', vollDeutsch })
const kasten = (pillen: ReturnType<typeof pille>[]) =>
  renderToStaticMarkup(createElement(KastenPillen, { pillen, mitBereichen: true, gruppeVon: () => 'abo' as const, kostenlosKopf: undefined, T: (k: string) => (k === 'detail.alleDeutsch' ? 'alle mit deutscher Synchro' : k === 'detail.einerDeutsch' ? 'mit deutscher Synchro' : k) }))
pruefe('alle voll deutsch: „alle mit deutscher Synchro“ einmal', kasten([pille('A', true), pille('B', true)]).split('alle mit deutscher Synchro').length === 2)
pruefe('eine einzige Pille: „mit deutscher Synchro“ ohne „alle“', /data-kasten-hinweis[^>]*>mit deutscher Synchro</.test(kasten([pille('A', true)])))
pruefe('eine weicht ab: kein Satz', !kasten([pille('A', true), pille('B', false)]).includes('deutscher Synchro'))
pruefe('Pille ohne Angabe zählt nicht als deutsch', !kasten([pille('A', true), pille('B', undefined)]).includes('deutscher Synchro'))
pruefe('ein Element, das keine Pille ist (Disc-Bereich), füllt die ganze Rasterzeile', kasten([createElement('div', { key: 'disc' }) as never]).includes('col-span-full') && !kasten([pille('A', true)]).includes('col-span-full'))
pruefe('Terminzeile mit deutscher Fassung zählt als deutsch', pilleIstVollDeutsch({ props: { deutsch: { folgen: '1 Fg.' } } }) && !pilleIstVollDeutsch({ props: {} }) && !pilleIstVollDeutsch(null))

console.log('\nVerdrahtung (echte Zeilen und echter Kasten):')
const tr = translate as never
const netflix = (extra: Partial<StreamLink>): StreamLink => ({ platform: 'netflix', url: 'https://www.netflix.com/title/1', zugang: 'abo', dub: true, ...extra }) as StreamLink
const kastenVon = (streams: StreamLink[], extra: Partial<Title> = {}, folgen = '', staffeln?: [number, number][]): string => {
  const titel = { id: 900004, slug: 'z', format: 'TV', episodes: 12, jpYear: 2025, streams, watchLinks: [], ...extra } as unknown as Title
  const sortiert = sortiereNachZugang({ title: titel })
  const pillen = streamZeilen({ sortiertNachZugang: sortiert, title: titel, t: tr, today: '2026-12-20', folgenAngabeFuer: () => folgen, dubZeilen: () => [], releaseJePlattform: new Map(), streamReleases: [], releases: [], tvVorbei: [], staffeln })
  const T = (k: string, v?: Record<string, string | number>) => (translate as (k: string, v?: Record<string, string | number>) => string)(k, v)
  return renderToStaticMarkup(createElement(KastenPillen, { pillen, mitBereichen: true, gruppeVon: () => 'abo' as const, kostenlosKopf: undefined, T }))
}
const voll = kastenVon([netflix({ dubRanges: [r(1, 12, true)] })])
pruefe('voll deutsch am echten Weg: kein Schild, Kasten sagt „mit deutscher Synchro“', !voll.includes('data-schild') && voll.includes('data-voll-deutsch') && voll.includes('mit deutscher Synchro'), voll.replace(/<[^>]+>/g, ' ').slice(0, 200))
const teils = kastenVon([netflix({ dubRanges: [r(1, 5, true), r(6, 12, false)] })])
pruefe('teilweise am echten Weg: Schild „Deutsch Fg. 1–5“, kein Satz im Kopf', teils.replace(/<[^>]+>/g, ' ').includes('Deutsch Fg. 1–5') && !teils.includes('deutscher Synchro') && !teils.includes('data-voll-deutsch'), teils.replace(/<[^>]+>/g, ' ').slice(0, 200))
const zwei = kastenVon([netflix({ dubRanges: [r(1, 12, true)] }), { ...netflix({ dubRanges: [r(1, 5, true), r(6, 12, false)] }), platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/series/X' } as StreamLink])
pruefe('eine weicht ab: der Kopf sagt nichts über „alle“', !zwei.includes('alle mit deutscher Synchro'), zwei.replace(/<[^>]+>/g, ' ').slice(0, 200))
const nurOmu = kastenVon([netflix({ dubRanges: [r(1, 12, true)] })], { ausgabenOhneDe: [{ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0OMU', kanal: 'Crunchyroll' }] } as Partial<Title>)
pruefe('Ausgabe ohne Deutsch: Schild „Nur OmU“, durchgestrichen, ohne „ohne DE“ in der Zeile', nurOmu.includes('Nur OmU') && nurOmu.includes('line-through') && !nurOmu.includes('ohne DE'), nurOmu.replace(/<[^>]+>/g, ' ').slice(0, 250))
const kanal = kastenVon([{ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0KANAL', kanal: 'Crunchyroll', zugang: 'abo' } as StreamLink])
pruefe('Prime-Kanal: sichtbar „Crunchyroll-Kanal“, voller Name im Hinweis und für Screenreader', kanal.includes('Crunchyroll-Kanal') && kanal.includes('sr-only') && kanal.includes('Prime Video (Crunchyroll)'), kanal.replace(/<[^>]+>/g, ' ').slice(0, 250))

/* Auflage 3 des Prüfers: die zweite Zeile wiederholt den Bereich des Schilds nicht; mit Staffelzählung bleibt sie. */
const zaehle = (m: string, was: string): number => m.replace(/<[^>]+>/g, ' ').split(was).length - 1
const ohneStaffel = kastenVon([netflix({ dubRanges: [r(1, 5, true), r(6, 12, false)] })], {}, 'Fg. 1–5')
pruefe('teilweise: „Fg. 1–5“ steht einmal (im Schild), die zweite Zeile wiederholt es nicht', zaehle(ohneStaffel, 'Fg. 1–5') === 1 && ohneStaffel.includes('Deutsch Fg. 1–5'), ohneStaffel.replace(/<[^>]+>/g, ' ').slice(0, 200))
const vollMitFolgen = kastenVon([netflix({ dubRanges: [r(1, 12, true)] })], {}, 'Fg. 1–12')
pruefe('voll deutsch: die Folgenangabe bleibt in der zweiten Zeile', zaehle(vollMitFolgen, 'Fg. 1–12') === 1 && !vollMitFolgen.includes('data-schild'), vollMitFolgen.replace(/<[^>]+>/g, ' ').slice(0, 200))
const mitStaffel = kastenVon([netflix({ dubRanges: [r(1, 5, true), r(6, 12, false)] })], { episodes: 12 }, 'Fg. 1–5', [[1, 1, 12]] as never)
pruefe('teilweise mit Staffelzählung: die Zeile mit der Staffel bleibt neben dem Schild', mitStaffel.replace(/<[^>]+>/g, ' ').includes('Staffel') && mitStaffel.includes('Deutsch Fg. 1–5'), mitStaffel.replace(/<[^>]+>/g, ' ').slice(0, 250))

/* Auflage 4: Kaufwege (Disc-Spalte) behandeln ein nur zum Teil deutsches Angebot wie die Anbieter-Pillen. */
const kaufwege = (dubRanges: { from: number; to: number; dub: boolean }[]): string => {
  const titel = { id: 900005, slug: 'k', format: 'TV', episodes: 12, jpYear: 2025, streams: [], watchLinks: [{ name: 'Amazon', url: 'https://www.amazon.de/dp/B0KAUF', kind: 'buy', dubRanges }] } as unknown as Title
  const zeilen = discZeilen({ sortiertNachZugang: sortiereNachZugang({ title: titel }), title: titel, t: tr, today: '2026-12-20', folgenAngabeFuer: () => 'Fg. 1–5', discAusgaben: [], discReleases: [] })
  return renderToStaticMarkup(createElement(KastenPillen, { pillen: zeilen, mitBereichen: true, gruppeVon: () => 'kauf' as const, kostenlosKopf: undefined, T: (k: string) => (translate as (k: string) => string)(k) }))
}
const kaufTeil = kaufwege([r(1, 5, true), r(6, 12, false)])
pruefe('Kaufweg nur zum Teil deutsch: Schild „Deutsch Fg. 1–5“, kein Satz „alle mit deutscher Synchro“, Bereich nicht doppelt', kaufTeil.replace(/<[^>]+>/g, ' ').includes('Deutsch Fg. 1–5') && !kaufTeil.includes('deutscher Synchro') && zaehle(kaufTeil, 'Fg. 1–5') === 1, kaufTeil.replace(/<[^>]+>/g, ' ').slice(0, 250))
const kaufVoll = kaufwege([r(1, 12, true)])
pruefe('Kaufweg ganz deutsch: kein Schild, der Kasten sagt „mit deutscher Synchro“', !kaufVoll.includes('data-schild') && kaufVoll.includes('mit deutscher Synchro'), kaufVoll.replace(/<[^>]+>/g, ' ').slice(0, 250))

console.log('\nName der Kanal-Pille:')
pruefe('Kanal: „<Kanal>-Kanal“, voll mit Klammer', pillenName('Prime Video', 'ADN').kurz === 'ADN-Kanal' && pillenName('Prime Video', 'ADN').voll === 'Prime Video (ADN)')
pruefe('ohne Kanal: Name unverändert', pillenName('Netflix').kurz === 'Netflix' && pillenName('Netflix').voll === 'Netflix')
pruefe('Bezugsweg „Amazon Prime (Crunchyroll)“ wird gekürzt', shopName('Amazon Prime (Crunchyroll)').kurz === 'Crunchyroll-Kanal' && shopName('Amazon Prime (Crunchyroll)').voll === 'Amazon Prime (Crunchyroll)')
pruefe('anderer Shop bleibt', shopName('maxdome').kurz === 'maxdome' && shopName('Videobuster (Test)').kurz === 'Videobuster (Test)')

if (verletzt) {
  console.error(`\n✖ ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\n✓ Schild-Regel der Pillen hält')
