/**
 * Tests für fünf Sichtbarkeitsregeln aus `shared/` (Nacht-Auftrag Q6ai, Issue 4420), die im Browser und im Bau zugleich laufen:
 * `istNurUntertitel` / `fuerBesucher` (nur `sprache: 'omu'` ist Untertitel und fällt für Besucher weg), `tvSichtbar` und
 * `terminSichtbar` (ausgeblendetes Fernsehen lässt Premieren stehen), `istStreaming` (tv, disc, kino, unbekannt und die Art disc
 * sind kein Streaming) und `premiereBelegtTv` (nur ein Fernseh-Release mit Handbeleg `weg: 'tv'`).
 * Soll-Werte sind Literale, keine Rückgabe des Prüflings; `passtAmTermin` bleibt außen vor (anderer Test). Läuft in `check:logic`.
 */
import { fuerBesucher, istNurUntertitel } from '../shared/nur-deutsch.ts'
import { premiereBelegtTv } from '../shared/premiere.ts'
import { terminSichtbar, tvSichtbar, type TerminFilter } from '../shared/push-filter.ts'
import type { Release, ReleaseEvent } from '../shared/types.ts'
import { istStreaming } from '../shared/zweitanbieter.ts'

let fehler = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return
  fehler++
  console.error(`FEHLER: ${name}: ist ${JSON.stringify(ist)}, soll ${JSON.stringify(soll)}`)
}

/* istNurUntertitel: genau der Wert 'omu' (klein) zählt; fehlendes Feld, 'de' und andere Schreibweisen sind sichtbar. */
gleich('omu: sprache omu ist nur Untertitel', istNurUntertitel({ sprache: 'omu' }), true)
gleich('omu: sprache de ist deutsch', istNurUntertitel({ sprache: 'de' }), false)
gleich('omu: sprache fehlt ist sichtbar', istNurUntertitel({}), false)
gleich('omu: sprache undefined ist sichtbar', istNurUntertitel({ sprache: undefined }), false)
gleich('omu: OmU groß/klein gemischt zählt nicht', istNurUntertitel({ sprache: 'OmU' }), false)
gleich('omu: OMU groß zählt nicht', istNurUntertitel({ sprache: 'OMU' }), false)
gleich('omu: leerer Text zählt nicht', istNurUntertitel({ sprache: '' }), false)
gleich('omu: omu mit Leerzeichen zählt nicht', istNurUntertitel({ sprache: 'omu ' }), false)

/* fuerBesucher: nur die Nicht-OmU-Glieder, in alter Reihenfolge, Doppelte bleiben, Eingabe bleibt unverändert, Felder bleiben. */
const eingabe = [
  { id: 1, sprache: 'de' },
  { id: 2, sprache: 'omu' },
  { id: 3 },
  { id: 3 },
  { id: 4, sprache: 'omu' },
  { id: 5, sprache: 'OmU' },
  { id: 6, sprache: 'de', extra: 'x' },
]
const kopie = JSON.stringify(eingabe)
gleich(
  'besucher: OmU fällt weg, Reihenfolge und Doppelte bleiben',
  fuerBesucher(eingabe).map((r) => r.id),
  [1, 3, 3, 5, 6],
)
gleich('besucher: Eingabe bleibt unverändert', JSON.stringify(eingabe), kopie)
gleich('besucher: Felder bleiben am Glied', fuerBesucher(eingabe).at(-1), { id: 6, sprache: 'de', extra: 'x' })
gleich('besucher: leere Liste', fuerBesucher([]), [])
gleich('besucher: nur OmU ergibt leer', fuerBesucher([{ sprache: 'omu' }, { sprache: 'omu' }]), [])
gleich('besucher: nur deutsch bleibt ganz', fuerBesucher([{ id: 1 }, { id: 2, sprache: 'de' }]).length, 2)
const gleichesGlied = { id: 9, sprache: 'de' }
gleich('besucher: dasselbe Objekt, keine Kopie', fuerBesucher([gleichesGlied])[0] === gleichesGlied, true)

/* tvSichtbar: alle acht Kombinationen aus (Plattform tv ja/nein) x (Premiere ja/nein) x (tvAus true/false); tvAus undefined = false. */
const tvTabelle: Array<[string, string, boolean, boolean | undefined, boolean]> = [
  ['tv, keine Premiere, TV an', 'tv', false, false, true],
  ['tv, Premiere, TV an', 'tv', true, false, true],
  ['tv, keine Premiere, TV aus', 'tv', false, true, false],
  ['tv, Premiere, TV aus', 'tv', true, true, true],
  ['Stream, keine Premiere, TV an', 'netflix', false, false, true],
  ['Stream, Premiere, TV an', 'netflix', true, false, true],
  ['Stream, keine Premiere, TV aus', 'netflix', false, true, true],
  ['Stream, Premiere, TV aus', 'netflix', true, true, true],
  ['tv, keine Premiere, tvAus fehlt', 'tv', false, undefined, true],
  ['Disc, keine Premiere, TV aus', 'disc', false, true, true],
  ['andere Stream-Plattform, TV aus', 'crunchyroll', false, true, true],
  ['Großschreibung TV ist kein tv', 'TV', false, true, true],
]
for (const [name, plattform, premiere, tvAus, soll] of tvTabelle) gleich(`tvSichtbar: ${name}`, tvSichtbar(plattform, premiere, tvAus), soll)

/* terminSichtbar: ohne Filter alles; mit Filter greift tvSichtbar mit `tvPremiere === true` (nur echtes true, nie „truthy“). */
const leer: TerminFilter = { platforms: [], releaseTypes: [], excluded: { platforms: [], releaseTypes: [] }, zweitanbieterExcluded: false }
const tvAus: TerminFilter = { ...leer, tvAus: true }
gleich('termin: ohne Filter bleibt TV sichtbar', terminSichtbar({ platform: 'tv', releaseType: 'weekly' }, null), true)
gleich('termin: leerer Filter lässt TV stehen', terminSichtbar({ platform: 'tv', releaseType: 'weekly' }, leer), true)
gleich('termin: TV aus blendet TV-Folge aus', terminSichtbar({ platform: 'tv', releaseType: 'weekly' }, tvAus), false)
gleich('termin: TV aus blendet zweite TV-Folge aus', terminSichtbar({ platform: 'tv', releaseType: 'movie', tvPremiere: false }, tvAus), false)
gleich('termin: TV aus lässt TV-Premiere stehen', terminSichtbar({ platform: 'tv', releaseType: 'weekly', tvPremiere: true }, tvAus), true)
gleich('termin: TV aus lässt zweite TV-Premiere stehen', terminSichtbar({ platform: 'tv', releaseType: 'movie', tvPremiere: true }, tvAus), true)
gleich('termin: TV aus, Streaming bleibt', terminSichtbar({ platform: 'netflix', releaseType: 'weekly' }, tvAus), true)
gleich('termin: TV aus, zweites Streaming bleibt', terminSichtbar({ platform: 'crunchyroll', releaseType: 'weekly', tvPremiere: false }, tvAus), true)
gleich('termin: Termin ohne Plattform bleibt bei TV aus', terminSichtbar({}, tvAus), true)
gleich(
  'termin: Premiere rettet nicht vor dem Plattform-Ausschluss',
  terminSichtbar({ platform: 'tv', releaseType: 'weekly', tvPremiere: true }, { ...tvAus, excluded: { platforms: ['tv'], releaseTypes: [] } }),
  false,
)
gleich(
  'termin: Premiere rettet nicht vor dem Zweitanbieter-Ausschluss',
  terminSichtbar({ platform: 'tv', releaseType: 'weekly', tvPremiere: true, zweitanbieter: {} }, { ...tvAus, zweitanbieterExcluded: true }),
  false,
)

/* istStreaming: jede der vier Kein-Streaming-Plattformen, disc-Art auf Streaming-Plattform, mindestens zwei Streaming-Wege. */
const ereignis = (platform: string, releaseType: string): ReleaseEvent => ({ platform, releaseType }) as unknown as ReleaseEvent
for (const p of ['tv', 'disc', 'kino', 'unbekannt']) gleich(`streaming: ${p} ist kein Streaming`, istStreaming(ereignis(p, 'weekly')), false)
for (const p of ['netflix', 'crunchyroll', 'primevideo', 'joyn']) gleich(`streaming: ${p} weekly ist Streaming`, istStreaming(ereignis(p, 'weekly')), true)
gleich('streaming: Film im Stream zählt', istStreaming(ereignis('netflix', 'movie')), true)
gleich('streaming: Staffel auf einmal zählt', istStreaming(ereignis('adn', 'batch')), true)
gleich('streaming: disc-Art auf Streaming-Plattform ist kein Streaming', istStreaming(ereignis('netflix', 'disc')), false)
gleich('streaming: disc-Art auf zweiter Plattform ist kein Streaming', istStreaming(ereignis('crunchyroll', 'disc')), false)
gleich('streaming: tv mit Film-Art bleibt kein Streaming', istStreaming(ereignis('tv', 'movie')), false)
gleich('streaming: kino mit Film-Art bleibt kein Streaming', istStreaming(ereignis('kino', 'movie')), false)

/* premiereBelegtTv: nur tv-Plattform UND Handbeleg weg 'tv'; fehlendes Release oder fehlender Beleg ist false. */
const release = (platform: string, premiere?: { weg: string; quelle: string }): Release => ({ platform, premiere }) as unknown as Release
const beleg = (weg: string) => ({ weg, quelle: 'https://beispiel.invalid/a' })
gleich('belegt: tv mit tv-Beleg', premiereBelegtTv(release('tv', beleg('tv'))), true)
gleich('belegt: tv mit tv-Beleg und Vorher', premiereBelegtTv({ platform: 'tv', premiere: { weg: 'tv', quelle: 'q', vorher: 'disc', vorherDatum: '2020-01-01' } } as unknown as Release), true)
gleich('belegt: tv mit Stream-Beleg', premiereBelegtTv(release('tv', beleg('stream'))), false)
gleich('belegt: tv ohne Beleg', premiereBelegtTv(release('tv')), false)
gleich('belegt: Stream-Plattform mit tv-Beleg', premiereBelegtTv(release('netflix', beleg('tv'))), false)
gleich('belegt: zweite Plattform mit tv-Beleg', premiereBelegtTv(release('crunchyroll', beleg('tv'))), false)
gleich('belegt: Stream-Plattform mit Stream-Beleg', premiereBelegtTv(release('netflix', beleg('stream'))), false)
gleich('belegt: Release fehlt', premiereBelegtTv(undefined), false)
gleich('belegt: Release ohne Plattform', premiereBelegtTv({ premiere: beleg('tv') } as unknown as Release), false)

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
console.log('check-shared-sichtbarkeit-0412: ok')
