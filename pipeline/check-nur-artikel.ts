/**
 * Ein zitierter Artikel ist keine Messung (`DubCheck.nurArtikel`, 24.12.2026). Anlass: Heidi (2225) bei RTL+ kam aus einem Anime2You-Artikel und
 * stand als „Von Hand geprüft“ im Panel und als gemessen in DD-58. Je Leser ein Fall mit dem Artikel und einer mit derselben Zeile als Messung.
 * Der Seiten-Detektiv und die Prüflisten stehen in `tools/nur-artikel.test.mjs`.
 */
import assert from 'node:assert/strict'
import { anbieterStand, type StandBeleg } from '../shared/anbieter-stand.ts'
import { kennzeichneNachzumessen, vorRueckkehrGemessen } from '../shared/rueckkehr-nachmessen.ts'
import type { Geschichten, Release, StreamLink, Title } from '../shared/types.ts'
import { setzeSpaetestensSeit } from './bau/erstausgabe-spaetestens.ts'
import { leiteErwartetAb } from './lib/ankuendigung-erwartet.ts'
import { ARTIKEL_SAGT, hatHandbelegQuelle, quelleAusHandbeleg } from './lib/deutsch-belegt.ts'
import { dubChecksAusTerminen } from './lib/dub-aus-terminen.ts'
import { verschmelze, type DubCheck } from './lib/dub-confirmed.ts'
import { bestaetigeFaellige } from './lib/faellig-bestaetigung.ts'
import { waehleNetflixFilme } from './lib/netflix-tonspur-lauf.ts'
import { artikelMarkeFehler } from './lib/nur-artikel.ts'
import { belegZeilen } from './lib/synchro-beleg-auswahl.ts'

const A2Y = 'https://www.anime2you.de/news/1084799/streaming-guide-51-2026/'
const RTL = 'https://plus.rtl.de/heidi-classics-p_269133'
const zeile = (o: Partial<DubCheck> = {}): DubCheck => ({ anilistId: 900001, platform: 'rtlplus', dub: true, checkedAt: '2026-12-15', ...o }) as DubCheck
const artikel = (o: Partial<DubCheck> = {}): DubCheck => zeile({ nurArtikel: true, note: `Anime2You-Automatik: Artikel ${A2Y} (2026-12-13): „Sprache: Deutsch“`, ...o })

let fehler = 0
function fall(name: string, ist: () => unknown, soll: unknown): void {
  try {
    assert.deepEqual(ist(), soll)
    console.log(`  ✓ ${name}`)
  } catch (e) {
    fehler++
    console.error(`  ✖ ${name}: ${(e as Error).message}`)
  }
}

console.log('\nWer das Feld setzt:')
const auto = { anilistId: 900001, titel: 'Heidi', plattform: 'rtlplus', zitat: 'Sprache: Deutsch', artikelId: '1084799', quelle: A2Y, veroeffentlicht: '2026-12-13' }
fall('die Automatik schreibt es in jede Zeile', () => belegZeilen(auto, '2026-12-15').filter((z) => z.includes('nurArtikel')), ['  nurArtikel: true'])
const termin = { slug: 't', anilistId: 900001, platform: 'netflix', dub: true, dubQuelle: A2Y, dubZitat: 'mit deutscher Synchronisation', dubGeprueftAm: '2026-12-02', sources: [A2Y] } as never
fall('das Zitat am kuratierten Termin trägt es', () => dubChecksAusTerminen([termin], []).map((c) => c.nurArtikel), [true])

console.log('\nZwei Zeilen derselben Seite (verschmelze):')
const marke = (a: DubCheck, b: DubCheck) => verschmelze(a, b).nurArtikel
const spaeter = { checkedAt: '2026-12-20' }
fall('zwei Artikel: bleibt Artikel', () => marke(artikel(), artikel(spaeter)), true)
fall('jüngere Messung mit Ja hebt es auf', () => marke(artikel(), zeile(spaeter)), undefined)
fall('ältere Messung mit Ja hebt es auf', () => marke(zeile(), artikel(spaeter)), undefined)
fall('älteres Nein, dann der Artikel: das Ja bleibt Artikel', () => marke(zeile({ dub: false }), artikel(spaeter)), true)
fall('jüngeres Nein: das Ergebnis ist die Messung', () => marke(artikel(), zeile({ dub: false, ...spaeter })), undefined)
fall('jüngeres „nicht verfügbar“ ebenso', () => marke(artikel(), zeile({ dub: undefined, available: false, ...spaeter })), undefined)
fall('jüngere Zeile nur mit Adresse sagt nichts zum Ton', () => marke(artikel(), zeile({ dub: undefined, ...spaeter })), true)

console.log('\nTermine: ein Artikel bestätigt keine Meldung eines Magazins:')
const rel = (o: Partial<Release> = {}): Release =>
  ({ slug: 's', titleId: 900001, name: 'Heidi', platform: 'rtlplus', platformUrl: RTL, releaseType: 'batch', dateMeaning: 'available-from', schedule: { firstEpisodeDate: '2026-12-15', estimated: true }, year: 2026, sources: [A2Y], ...o }) as Release
const faellig = (b: DubCheck) => bestaetigeFaellige([rel()], {}, '2026-12-24', [b])
fall('„≈“ bleibt mit dem Artikel', () => faellig(artikel({ url: RTL })), [])
fall('„≈“ fällt mit der Messung', () => faellig(zeile({ url: RTL })), ['s'])
const stand = (b: DubCheck[], streams: Partial<StreamLink>[] = []) => anbieterStand(rel(), b as StandBeleg[], streams as StreamLink[])
fall('Zustand mit dem Artikel: gemeldet', () => stand([artikel()]), 'gemeldet')
fall('Zustand mit der Messung: bestätigt', () => stand([zeile()]), 'bestaetigt')
const weg = (dubBeleg: string): Partial<StreamLink> => ({ platform: 'rtlplus', url: RTL, dub: true, dubBeleg })
fall('Weg mit artikel@: gemeldet', () => stand([], [weg('artikel@2026-12-15')]), 'gemeldet')
fall('Weg mit hand@: bestätigt', () => stand([], [weg('hand@2026-12-15')]), 'bestaetigt')
const weggefallen = zeile({ dub: undefined, available: false, checkedAt: '2026-12-16' })
fall('ein Artikel hebt ein gemessenes „nicht da“ nicht auf', () => stand([weggefallen, artikel({ checkedAt: '2026-12-16' })]), 'widerlegt')
fall('eine Messung am selben Tag schon', () => stand([weggefallen, zeile({ checkedAt: '2026-12-16' })]), 'bestaetigt')
const quelle = (b: DubCheck) => quelleAusHandbeleg(rel(), b)
fall('Quelle am Termin: der Artikel mit seiner Adresse', () => quelle(artikel()), { url: A2Y, name: 'anime2you.de', gesehenAm: '2026-12-15', stand: 'aktuell', sagt: 'Deutsche Synchro laut Artikel (2026-12-15)' })
fall('Quelle am Termin: die Messung mit der Seite', () => [quelle(zeile({ note: `siehe ${A2Y}` })).url, quelle(zeile()).sagt], [RTL, 'Deutscher Ton am Anbieter gemessen (2026-12-15)'])
fall('Artikel ohne Adresse in der Notiz: die Seite des Termins', () => quelle(artikel({ note: 'ohne' })).url, RTL)
fall('beide gelten dem Wächter als Quelle, eine dritte nicht', () => [quelle(artikel()), quelle(zeile()), { sagt: `x ${ARTIKEL_SAGT}` }].map((q) => hatHandbelegQuelle(rel({ quellen: [q as never] }))), [true, true, false])

console.log('\nRückkehr, Erwartung, Erstausgabe:')
const zurueck = { 900001: [{ art: 'rueckkehr', am: '2026-12-10', platform: 'rtlplus', beleg: { url: A2Y, name: 'anime2you.de' } }] } as unknown as Geschichten
const vorher = (...b: DubCheck[]) => [...vorRueckkehrGemessen(zurueck, [], b, '2026-12-24').values()].map((v) => v.gemessen)
fall('ein Artikel nach der Rückkehr ersetzt die alte Messung nicht', () => vorher(zeile({ checkedAt: '2026-08-01' }), artikel()), ['2026-08-01'])
fall('eine Messung nach der Rückkehr schon', () => vorher(zeile({ checkedAt: '2026-08-01' }), zeile()), [])
const nachzumessen = (dubBeleg: string) =>
  kennzeichneNachzumessen(
    { releases: [], events: [], titles: new Map([[900001, { id: 900001, streams: [weg(dubBeleg)] } as unknown as Title]]) },
    new Map([['900001|rtlplus', { titleId: 900001, platform: 'rtlplus', am: '2026-12-10', gemessen: '2026-08-01' }]]),
  )
fall('der Weg wird nachgemessen trotz artikel@, nicht nach hand@ oder katalog@', () => ['artikel@2026-12-15', 'hand@2026-12-15', 'katalog@2026-12-15', 'hand@2026-08-01'].map(nachzumessen), [1, 0, 0, 1])
const reihe = (id: number, jpStart: string, dubBeleg: string) => ({ id, titleEn: `S${id}`, franchiseId: 9, jpStart, streams: [{ platform: 'netflix', url: `https://www.netflix.com/title/${id}`, dub: true, dubBeleg }] }) as unknown as Title
const erwartet = leiteErwartetAb({ id: 900009, franchiseId: 9, jpStart: '2027-01-01' } as never, { synchro: 'offen', platform: 'netflix' } as never, new Map([[9, [reihe(900001, '2024-01-01', 'hand@2026-02-01'), reihe(900002, '2025-01-01', 'artikel@2026-03-01')]]]), new Set())
fall('Erwartung: die geprüfte Vorstaffel geht vor der aus dem Artikel', () => [erwartet?.vorstaffelId, erwartet?.belegtAm], [900001, '2026-02-01'])
const erst = { id: 900001, deErstausgabe: { von: '2026-12-20' }, streams: [weg('artikel@2026-12-15')] } as unknown as Title
setzeSpaetestensSeit([erst], [])
fall('„spätestens seit“: ein Artikel belegt das Angebot weiter', () => erst.deErstausgabe?.von, '2026-12-15')

console.log('\nNetflix-Filme: der Artikel ersetzt das Lesen der Titelseite nicht:')
const film = { id: 900001, format: 'MOVIE', titleDe: 'Film', streams: [{ platform: 'netflix', url: 'https://www.netflix.com/title/83162991' }] } as unknown as Title
const offen = (b: DubCheck) => waehleNetflixFilme({ titles: [film], checks: [b], erneut: new Map(), bestand: {}, grenze: '2026-12-01' }).length
fall('Artikel: offen, Messung: erledigt', () => [offen(artikel({ platform: 'netflix' })), offen(zeile({ platform: 'netflix' }))], [1, 0])

console.log('\nWächter: Feld und Notiz sagen dasselbe:')
const NOTIZ_HAND = 'Anime2You-Artikel (2026-08-01): „Sprache: Deutsch“. Aussage des Artikels; Seite des Anbieters nicht geprüft.'
const marken = (z: DubCheck) => artikelMarkeFehler([zeile({ note: 'Tonspuren: Deutsch' }), z, artikel()]).length
fall('Automatik-Notiz ohne Feld', () => marken(artikel({ nurArtikel: undefined })), 1)
fall('Artikel von Hand übernommen, ohne Feld', () => marken(zeile({ note: NOTIZ_HAND })), 1)
fall('Mehrzahl und „nicht abgerufen“', () => marken(zeile({ note: 'Aussage der Artikel, Amazon-Seite selbst nicht abgerufen' })), 1)
fall('Messung, die einen Artikel nur erwähnt', () => marken(zeile({ note: 'Daniel, Seite gesehen; Aussage des Artikels passt' })), 0)
fall('ungeprüfte Seite ohne Artikel (Festlegung RTL+)', () => marken(zeile({ note: 'RTL+ ist rein deutschsprachig; Seite nicht geprüft' })), 0)
fall('Nein aus einem Artikel braucht es nicht', () => marken(zeile({ dub: false, note: NOTIZ_HAND })), 0)
fall('Feld an einem Nein', () => marken(artikel({ dub: false })), 1)
fall('Feld an einer gelesenen Tonspur', () => marken(artikel({ note: 'Tonspuren: Deutsch' })), 1)

if (fehler) {
  console.error(`\n✖ ${fehler} Fall/Fälle verletzt`)
  process.exit(1)
}
console.log('\n✓ Artikel ist keine Messung: Zusicherungen ok')
