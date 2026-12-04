/**
 * Zusicherung für drei Entscheidungen aus `shared/` (Q6au, 04.12.2026):
 * - `zaehltPartAlsStaffel`: zählt „Teil N“ / „Part N“ als eigene Staffel? Ja nur, wenn der erste Name nach
 *   Ausstrahlung Teil 1 ist und mindestens drei Namen eine Teilnummer tragen (Teilnummer: `partNummer`);
 * - `isUnusablePrimeLink`: nur `https://amazon.de/…` und `https://www.amazon.de/…` sind brauchbar;
 * - `anbieterDesKanals`: Prime-Kanal (Groß-/Kleinschreibung egal) → Plattform, sonst `undefined`.
 * Sollwerte sind eigene Literale, nicht aus dem Prüfling gerechnet.
 *
 * Aufruf: npm run check:logic (steckt darin) oder `tsx pipeline/check-shared-part-prime-kanal-0412.ts`
 */
import { anbieterDesKanals } from '../shared/kanal-anbieter.ts'
import { isUnusablePrimeLink } from '../shared/plattform-suche.ts'
import { zaehltPartAlsStaffel } from '../shared/staffel-part.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}
function erwarte<T>(name: string, ist: T, soll: T): void {
  pruefe(name, ist === soll, ist)
}

console.log('\nzaehltPartAlsStaffel:')
erwarte('drei Namen „Teil 1/2/3“ → Staffeln', zaehltPartAlsStaffel(['Lupin Teil 1', 'Lupin Teil 2', 'Lupin Teil 3']), true)
erwarte('drei Namen mit Doppelpunkt/Gedankenstrich → Staffeln', zaehltPartAlsStaffel(['Foo: Teil 1', 'Foo - Teil 2', 'Foo – Teil 3']), true)
erwarte('vier Namen → Staffeln', zaehltPartAlsStaffel(['A Teil 1', 'A Teil 2', 'A Teil 3', 'A Teil 4']), true)
erwarte('nur zwei Teile → keine Staffeln', zaehltPartAlsStaffel(['Kengan Teil 1', 'Kengan Teil 2']), false)
erwarte('nur ein Name → keine Staffel', zaehltPartAlsStaffel(['Kengan Teil 1']), false)
erwarte('erster Name Teil 2 statt Teil 1 → keine Staffeln', zaehltPartAlsStaffel(['A Teil 2', 'A Teil 3', 'A Teil 4']), false)
erwarte('erster Name ohne Teilnummer → keine Staffeln', zaehltPartAlsStaffel(['A', 'A Teil 2', 'A Teil 3', 'A Teil 4']), false)
erwarte('erster Teil 1, aber nur zwei Nummern von vier Namen → keine Staffeln', zaehltPartAlsStaffel(['A Teil 1', 'A Special', 'A Teil 2', 'A Film']), false)
erwarte('erster Teil 1, drei Nummern unter vier Namen → Staffeln', zaehltPartAlsStaffel(['A Teil 1', 'A Special', 'A Teil 2', 'A Teil 3']), true)
erwarte('römische Ziffern „Part I/II/III“ → Staffeln', zaehltPartAlsStaffel(['Lupin Part I', 'Lupin Part II', 'Lupin Part III']), true)
erwarte('römisch, erster Name Part II → keine Staffeln', zaehltPartAlsStaffel(['Lupin Part II', 'Lupin Part III', 'Lupin Part IV']), false)
erwarte('gemischt „Teil 1“, „Part II“, „Teil 3“ → Staffeln', zaehltPartAlsStaffel(['Lupin Teil 1', 'Lupin Part II', 'Lupin Teil 3']), true)
erwarte('Kleinschreibung römisch „part i/ii/iii“ zählt', zaehltPartAlsStaffel(['a part i', 'a part ii', 'a part iii']), true)
erwarte('Kleinschreibung „teil 1“ zählt', zaehltPartAlsStaffel(['a teil 1', 'a teil 2', 'a teil 3']), true)
erwarte('„Teil 1“ ohne Reihennamen davor zählt', zaehltPartAlsStaffel(['Teil 1', 'Teil 2', 'Teil 3']), true)
erwarte('Nummer mitten im Namen („Teil 1 Special“) zählt nicht (muss am Namensende stehen) → keine Staffeln', zaehltPartAlsStaffel(['A Teil 1 Special', 'A Teil 2 Special', 'A Teil 3 Special']), false)
erwarte('Klammer „(Teil 1)“ trägt keine Nummer (vor „Teil“ muss Leerraum, Doppelpunkt oder Strich stehen) → keine Staffeln', zaehltPartAlsStaffel(['A (Teil 1)', 'A (Teil 2)', 'A (Teil 3)']), false)
erwarte('„Teil“ ohne Nummer → keine Staffeln', zaehltPartAlsStaffel(['A Teil', 'A Teil', 'A Teil']), false)
erwarte('„Part 1“ mit arabischer Ziffer trägt keine Nummer (Namen kommen eingedeutscht herein) → keine Staffeln', zaehltPartAlsStaffel(['A Part 1', 'A Part 2', 'A Part 3']), false)
erwarte('Staffelangabe im Namen unterdrückt die Nummer → keine Staffeln', zaehltPartAlsStaffel(['A Staffel 1 - Teil 1', 'A Staffel 1 - Teil 2', 'A Staffel 2 - Teil 1']), false)
erwarte('Teil mitten im Wort („Verteil 1“) zählt nicht', zaehltPartAlsStaffel(['A Verteil 1', 'A Verteil 2', 'A Verteil 3']), false)
erwarte('leere Liste → keine Staffeln', zaehltPartAlsStaffel([]), false)

console.log('\nisUnusablePrimeLink:')
const brauchbar = ['https://amazon.de/dp/B0H1QXXRG1', 'https://www.amazon.de/dp/B0H1QXXRG1', 'https://www.amazon.de/s?k=Lupin&i=instant-video', 'https://amazon.de/gp/video/detail/B0ABC']
const unbrauchbar: Array<[string, string]> = [
  ['http statt https (www)', 'http://www.amazon.de/dp/B0H1QXXRG1'],
  ['http statt https', 'http://amazon.de/dp/B0H1QXXRG1'],
  ['Subdomain smile.amazon.de', 'https://smile.amazon.de/dp/B0H1QXXRG1'],
  ['Täuschung amazon.de.example.com', 'https://amazon.de.example.com/dp/B0H1QXXRG1'],
  ['Täuschung www.amazon.de.example.com', 'https://www.amazon.de.example.com/'],
  ['Täuschung fremdamazon.de', 'https://fremdamazon.de/dp/X'],
  ['Punkt vor „de“ ist ein Punkt, kein Platzhalter', 'https://www.amazonXde/dp/X'],
  ['amazon.com', 'https://www.amazon.com/dp/B0H1QXXRG1'],
  ['amazon.com ohne www', 'https://amazon.com/dp/B0H1QXXRG1'],
  ['ohne Pfad (kein Schrägstrich nach .de)', 'https://amazon.de'],
  ['Zugangsdaten vor dem Host', 'https://amazon.de@example.com/'],
  ['Großbuchstaben im Schema', 'HTTPS://www.amazon.de/dp/X'],
  ['primevideo.com', 'https://www.primevideo.com/detail/X'],
  ['führendes Leerzeichen', ' https://www.amazon.de/dp/X'],
  ['leerer Text', ''],
]
for (const u of brauchbar) erwarte(`brauchbar: ${u}`, isUnusablePrimeLink(u), false)
for (const [was, u] of unbrauchbar) erwarte(`unbrauchbar: ${was}`, isUnusablePrimeLink(u), true)

console.log('\nanbieterDesKanals:')
erwarte('„crunchyroll“ → crunchyroll', anbieterDesKanals('crunchyroll'), 'crunchyroll')
erwarte('„Crunchyroll“ → crunchyroll', anbieterDesKanals('Crunchyroll'), 'crunchyroll')
erwarte('„CRUNCHYROLL“ → crunchyroll', anbieterDesKanals('CRUNCHYROLL'), 'crunchyroll')
erwarte('„adn“ → adn', anbieterDesKanals('adn'), 'adn')
erwarte('„ADN“ → adn', anbieterDesKanals('ADN'), 'adn')
erwarte('„Adn“ → adn', anbieterDesKanals('Adn'), 'adn')
erwarte('„Aniverse“ (bewusst ohne Eintrag) → undefined', anbieterDesKanals('Aniverse'), undefined)
erwarte('„RTL+“ (bewusst ohne Eintrag) → undefined', anbieterDesKanals('RTL+'), undefined)
erwarte('unbekannter Kanal → undefined', anbieterDesKanals('Irgendein Kanal'), undefined)
erwarte('Name mit Leerzeichen „crunchyroll “ → undefined (kein Trimmen)', anbieterDesKanals('crunchyroll '), undefined)
erwarte('leerer Text → undefined', anbieterDesKanals(''), undefined)
erwarte('undefined → undefined', anbieterDesKanals(undefined), undefined)

if (verletzt > 0) {
  console.error(`\n✖ ${verletzt} Zusicherung(en) verletzt.`)
  process.exit(1)
}
console.log('\n✓ alle Zusicherungen erfüllt')
