/**
 * Zusicherungen für den Wochentakt je Titel in `autoReleaseWidersprueche` (`lib/auto-release-pruefung.ts`): Der Takt eines Nachbarn im selben
 * Artikel hält den Bau nicht mehr an, ein echter Widerspruch bleibt einer. Zitate wörtlich aus `data/proposals/` (Stand 22.12.2026).
 *
 * Aufruf: npx tsx pipeline/check-auto-release-je-titel.ts
 */
import type { Release } from '../shared/types.ts'
import { autoReleaseFehler } from './bau/13-5-kerndateien.ts'
import { autoReleaseWidersprueche, type TitelZeile } from './lib/auto-release-pruefung.ts'
import type { Vorschlag } from './lib/meldungen.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const GUIDE = 'https://www.anime2you.de/news/1088208/streaming-guide-52-2026/'
const GUIDE_KOPF = 'Streaming-Guide: 22 Neuzugänge bei Netflix und Co. in KW 52/2026'
const TWISTED = '23. Dezember: »Disney Twisted-Wonderland« – Staffel 2 Episoden: 1 von 8 Sprache: Japanisch (UT) Hinweis: Neue Episoden erscheinen wöchentlich; eine deutsche Sprachfassung ist noch nicht bestätigt'
const DURARARA = '21. Dezember: »Durarara!!« Episoden: 26 (inklusive Specials) Sprache: Deutsch, Japanisch (UT)'
const OSHI = '26. Dezember: »Oshi no Ko« – Staffel 1\nEpisoden: 1 von 11\nSprache: Deutsch\nHinweis: Neue Episoden erscheinen jeweils nach der TV-Ausstrahlung auf ProSieben MAXX\nStream: Joyn (kostenlos)'

/** Ein automatischer Termin „alle Folgen“ aus der Zeile »name«zusatz. */
const termin = (name: string, zusatz = '', url = GUIDE, extra: object = {}): Release =>
  ({ slug: 'auto-900001-joyn', titleId: 900001, name, platform: 'joyn', releaseType: 'batch', automatisch: true, sprache: 'offen', schedule: { firstEpisodeDate: '2026-12-26' }, herkunft: `Automatisch übernommen aus „»${name}«${zusatz}".`, sources: [url], ...extra }) as unknown as Release
const meldung = (articleTitle: string, zitat: string, articleUrl = GUIDE): Vorschlag =>
  ({ articleTitle, articleUrl, publishedAt: '2026-12-20', dub: 'zugesagt', dates: [{ iso: '2026-12-26', context: zitat }] }) as Vorschlag
const zeile = (titel: string, text: string, url = GUIDE): TitelZeile => ({ url, titel, text })
const alarm = (r: Release, v: Vorschlag[], z: TitelZeile[]): number => autoReleaseWidersprueche([r], v, z).length

console.log('Streaming-Guide KW 52: ein wöchentlicher Titel neben Katalogtiteln')
const guide = [meldung(GUIDE_KOPF, TWISTED), meldung(GUIDE_KOPF, DURARARA)]
const guideZeilen = [zeile('Disney Twisted-Wonderland – Staffel 2', TWISTED), zeile('Durarara!!', DURARARA), zeile('Oshi no Ko Staffel 1', OSHI)]
pruefe('Durarara!! ohne Folgenzahl neben Twisted-Wonderland: kein Alarm', alarm(termin('Durarara!!'), guide, guideZeilen) === 0)
pruefe('Oshi no Ko, eigene Zeile „Neue Episoden erscheinen …“: Alarm bleibt', alarm(termin('Oshi no Ko', ' – Staffel 1'), guide, guideZeilen) === 1)
pruefe('Twisted-Wonderland selbst: Alarm bleibt', alarm(termin('Disney Twisted-Wonderland', ' – Staffel 2'), guide, guideZeilen) === 1)
pruefe('ohne eigene Zeile bleibt der Alarm', alarm(termin('Beauty Water'), guide, guideZeilen) === 1)
pruefe('die Zeile eines anderen Artikels zählt nicht als eigene', alarm(termin('Durarara!!'), guide, [zeile('Durarara!!', DURARARA, 'https://www.anime2you.de/news/1/')]) === 1)
pruefe('ohne Zeilen gilt die alte Prüfung je Artikel', alarm(termin('Durarara!!'), guide, []) === 1)
pruefe('ganz ohne Titelzeilen aufgerufen: alte Prüfung', autoReleaseWidersprueche([termin('Durarara!!')], guide).length === 1)
pruefe('der Wochentakt steht erst in der zweiten Meldung des Artikels: Alarm', alarm(termin('Beauty Water'), [...guide].reverse(), guideZeilen) === 1)
pruefe('„Staffel 1“ in der Herkunft meint dasselbe wie keine Angabe', alarm(termin('Durarara!!', ' – Staffel 1', GUIDE, { name: 'Durarara (2010)' }), guide, guideZeilen) === 0)
pruefe('zwei eigene Zeilen, eine davon wöchentlich: Alarm bleibt', alarm(termin('Durarara!!'), guide, [...guideZeilen, zeile('Durarara!!', 'Neue Folgen jeden Montag')]) === 1)
pruefe('der Name im Bestand weicht ab, die Herkunftszeile passt', alarm(termin('Durarara!!', '', GUIDE, { name: 'Dararara' }), guide, guideZeilen) === 0)
pruefe('der Name im Bestand passt, die Herkunft nennt nur den Artikel', alarm(termin('Durarara!!', '', GUIDE, { herkunft: 'Automatisch übernommen aus Claude-Lesung von „Streaming-Guide“.' }), guide, guideZeilen) === 0)

console.log('\nÜberschrift ohne Titel meint alle, außer sie nennt daneben Katalogtitel')
const ZWEI = 'https://www.anime2you.de/news/1073585/crunchyroll-spice-and-wolf-und-mehr/'
const MEDAKA = '»Medaka Kuroiwa is Impervious to My Charms« – Staffel 2 Start: Januar 2027 Sprache: Japanisch (UT)'
const medaka = termin('Medaka Kuroiwa is Impervious to My Charms', ' – Staffel 2', ZWEI)
const medakaZeile = [zeile('Medaka Kuroiwa is Impervious to My Charms – Staffel 2', MEDAKA, ZWEI)]
pruefe('„zwei neue Simulcasts für Winter 2027“: Alarm bleibt', alarm(medaka, [meldung('Crunchyroll kündigt zwei neue Simulcasts für Winter 2027 an', MEDAKA, ZWEI)], medakaZeile) === 1)
const KATALOG = 'https://www.anime2you.de/news/1082980/crunchyroll-spirit-circle-und-mehr/'
const FAFNER = 'Ab sofort: »Fafner« – Special und Spin-off Episoden: jeweils 1 (komplett) Sprache: Japanisch mit englischen Untertiteln'
const SPIRIT = '»Spirit Circle« (Simulcast) Start: 27. Dezember 2026 Episoden: 18 Sprache: Japanisch (UT)'
const katalogKopf = 'Crunchyroll ergänzt zwei Katalogtitel und zwei Simulcasts'
pruefe('„zwei Katalogtitel und zwei Simulcasts“: der Katalogtitel löst nichts aus', alarm(termin('Fafner', ' – Special und Spin-off', KATALOG), [meldung(katalogKopf, FAFNER, KATALOG), meldung(katalogKopf, SPIRIT, KATALOG)], [zeile('Fafner Special und Spin-off', FAFNER, KATALOG), zeile('Spirit Circle', SPIRIT, KATALOG)]) === 0)
pruefe('ein Sendeplatz (»Anime Night«, wöchentlicher Anime-Block) meint alle: Alarm bleibt', alarm(termin('Chainsaw Man'), [meldung('Programm', 'ProSieben MAXX verzichtet auf seinen wöchentlichen Anime-Block und zeigt »Black Fox«')], [zeile('Chainsaw Man', 'die letzten Folgen von »Chainsaw Man«')]) === 1)

console.log('\nVerwandte Namen gelten als derselbe Titel')
const kurz = (name: string, stelle: string) => alarm(termin(name), [meldung('Neues im Januar', stelle)], [zeile(name, `»${name}« Sprache: Deutsch`)])
pruefe('„Black Clover“ gegen „Black Clover Second Season“ im Simulcast: Alarm bleibt', kurz('Black Clover', '»Black Clover Second Season« ist im Simulcast zu sehen') === 1)
pruefe('abgebrochener Name am Ende der Fundstelle: Alarm bleibt', kurz('Spice & Wolf: Merchant Meets the Wise Wolf', 'Zwei Fortsetzungen im Simulcast: »Spice & Wolf: Merchant Meets th') === 1)
pruefe('eine Stelle nennt den Titel neben einem anderen: Alarm bleibt', kurz('Gantz', '»Gantz« und »Bleach« laufen im Simulcast') === 1)
pruefe('eine Stelle nennt nur einen anderen Titel: kein Alarm', kurz('Gantz', '»Bleach« läuft im Simulcast') === 0)

console.log('\nBau: autoReleaseFehler liest die Titelzeilen aus Claude-Lesung und aussagen.json')
const lesung = (titel: string, zitat: string) => ({ titel, zitat, quelle: GUIDE, artikel: GUIDE_KOPF, veroeffentlicht: '2026-12-20', datum: '2026-12-26', sprache: 'deutsch' })
const lies = (dateien: Record<string, unknown>) => ((pfad: string, vorgabe: unknown) => dateien[pfad.replace('data/proposals/', '')] ?? vorgabe) as Parameters<typeof autoReleaseFehler>[1]
const claude = { 'anime2you-extraktion.json': { vorschlaege: [lesung('Disney Twisted-Wonderland – Staffel 2', TWISTED), lesung('Durarara!!', DURARARA)] } }
const aussage = (titel: string, zusatz: string | undefined, zitat: string) => ({ ergebnis: { quelle: { url: GUIDE }, titel, zusatz, zitat } })
const aussagen = { 'aussagen.json': { aussagen: [aussage('Oshi no Ko', 'Staffel 1', OSHI), aussage('Beauty Water', undefined, '25. Dezember: »Beauty Water«\nLaufzeit: 85 Minuten\nSprache: Deutsch')] } }
pruefe('Claude-Zeile des Katalogtitels: kein Fehler', autoReleaseFehler([termin('Durarara!!')], lies(claude)).length === 0)
pruefe('Beauty Water steht nur in aussagen.json: kein Fehler', autoReleaseFehler([termin('Beauty Water')], lies({ ...claude, ...aussagen })).length === 0)
pruefe('Oshi no Ko steht nur in aussagen.json, wöchentlich: Fehler', autoReleaseFehler([termin('Oshi no Ko', ' – Staffel 1')], lies({ ...claude, ...aussagen })).length === 1)
pruefe('Zusatz gehört zum Titel: Staffel 2 ist nicht die Zeile von Staffel 1', autoReleaseFehler([termin('Beauty Water', ' – Staffel 2', GUIDE, { name: 'Beauty Water 2' })], lies({ ...claude, ...aussagen })).length === 1)
const x2 = { 'anime2you-extraktion.json': { vorschlaege: [claude['anime2you-extraktion.json'].vorschlaege[0]] }, 'aussagen.json': { aussagen: [aussage('Durarara!!', 'Staffel 2', '21. Dezember: »Durarara!!« – Staffel 2')] } }
pruefe('die Zeile von Staffel 2 ist nicht die eigene Zeile von Staffel 1: Fehler bleibt', autoReleaseFehler([termin('Durarara!!')], lies(x2)).length === 1)

if (fehler) {
  console.error(`\n✖ ${fehler} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nAlles grün.')
