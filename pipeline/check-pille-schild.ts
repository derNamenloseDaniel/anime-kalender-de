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
pruefe('Terminzeile mit deutscher Fassung zählt als deutsch', pilleIstVollDeutsch({ props: { deutsch: { folgen: '1 Fg.' } } }) && !pilleIstVollDeutsch({ props: {} }) && !pilleIstVollDeutsch(null))

if (verletzt) {
  console.error(`\n✖ ${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\n✓ Schild-Regel der Pillen hält')
