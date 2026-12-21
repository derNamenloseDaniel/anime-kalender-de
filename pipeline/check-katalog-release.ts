/**
 * Zusicherung: `katalog` (Katalog-Release, Daniel 13.10.2026) steht nur an Terminen, deren ganze Staffel an ihrem Starttag erscheint,
 * und `belegt` nur mit ausdrücklichem Beleg (`data/katalog-release-von-hand.yaml`), sonst `abgeleitet`.
 * Fall und Gegenfall: Batch mit Erscheinungsdatum, nie „im Angebot seit“, ein Special, eine Doppelfolge, geratene Folgenzahl,
 * Finale-Tag, ausgebliebener Termin; dazu die fünf Befunde des Prüfers vom 13.10.2026 (Beelzebub, The Beginning After the End,
 * Honey Lemon Soda, Snowball Earth, Teil einer Staffel). Aufruf: `npm run check:logic`.
 */
import type { Release, ReleaseEvent } from '../shared/types.ts'
import { KATALOG_MIN_FOLGEN, schreibeKatalogRelease, type KatalogBelege } from '../shared/katalog-release.ts'
import { expandEvents } from '../shared/logic.ts'
import type { Beobachtungen } from '../shared/vermutung-beleg.ts'
import { zeitplanAusVorschlag } from './lib/meldungen.ts'
import { katalogBelegBestandFehler, katalogBelegFehler, katalogBelege, ladeKatalogBelegEintraege } from './lib/katalog-belege.ts'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const OHNE: KatalogBelege = new Map()
const TEIL: KatalogBelege = new Map([['b', 'teil']])
const BELEGT: KatalogBelege = new Map([['b', 'belegt']])
const rel = (slug: string, o: Partial<Release> = {}): Release =>
  ({ slug, titleId: 1, name: slug, platform: 'crunchyroll', releaseType: 'weekly', schedule: { firstEpisodeDate: '2026-10-18', episodeCount: 14 }, ...o }) as unknown as Release
const ev = (slug: string, episode: number | undefined, o: Partial<ReleaseEvent> = {}): ReleaseEvent =>
  ({ id: `${slug}@${episode ?? 'alle'}`, releaseSlug: slug, titleId: 1, name: 'X', date: '2026-10-18', releaseType: 'weekly', platform: 'crunchyroll', episode, episodeCount: 14, ...o }) as unknown as ReleaseEvent
const katalog = (events: ReleaseEvent[], releases: Release[], belege: KatalogBelege = OHNE): (string | undefined)[] => {
  schreibeKatalogRelease(events, releases, belege)
  return events.map((e) => e.katalog)
}
const batch = (n: number | undefined, o: Partial<Release> = {}, belege: KatalogBelege = OHNE) =>
  katalog([ev('b', undefined, { releaseType: 'batch', episodeCount: n })], [rel('b', { releaseType: 'batch', ...o })], belege)[0]
const woche = (tage: string[], zahl: number, start: string) => {
  const folgen = Array.from({ length: zahl }, (_, i) => ev('w', i + 1, { episodeCount: zahl, date: tage[i % tage.length]! }))
  const r = rel('w', { schedule: { firstEpisodeDate: start, episodeCount: zahl } as Release['schedule'] })
  return katalog(folgen, [r])
}

function katalogRelease(): void {
  console.log('\nKatalog-Release — die ganze Staffel an einem Tag:')
  pruefe('Batch mit 13 Folgen und Erscheinungsdatum, ohne Beleg: abgeleitet', batch(13) === 'abgeleitet', batch(13))
  pruefe('Gegenfall: Batch ohne Folgenzahl ist nur ein Starttermin aus einer Meldung', batch(undefined) === undefined)
  pruefe('Gegenfall „im Angebot seit“ (Katalogzugang) ist keiner', batch(13, { dateMeaning: 'available-from' }) === undefined)
  pruefe('Gegenfall: ein einzelnes Special', batch(1) === undefined)
  pruefe(`Gegenfall: unter ${KATALOG_MIN_FOLGEN} Folgen`, batch(KATALOG_MIN_FOLGEN - 1) === undefined)
  pruefe('Wochen-Release mit allen 12 Folgen an seinem Starttag: abgeleitet', woche(['2026-10-18'], 12, '2026-10-18').every((k) => k === 'abgeleitet'))
  const teil = Array.from({ length: 4 }, (_, i) => ev('w', 10 + i, { episodeCount: 13 }))
  pruefe('gegenprobe: Folge 10–13 am selben Tag (Finale-Tag) ist keiner', katalog(teil, [rel('w', { schedule: { firstEpisodeDate: '2026-10-18', episodeCount: 13 } as Release['schedule'] })]).every((k) => !k))
  const geraten = Array.from({ length: 12 }, (_, i) => ev('w', i + 1, { episodeCount: 12 }))
  const geratenR = rel('w', { schedule: { firstEpisodeDate: '2026-10-18', episodeCount: 12, episodeCountAssumed: true } as Release['schedule'] })
  pruefe('gegenprobe: geratene Folgenzahl macht keinen Katalog-Release', katalog(geraten, [geratenR]).every((k) => !k))
  const verpasst = [ev('w', 1, { episodeCount: 3 }), ev('w', 2, { episodeCount: 3 }), ev('w', 3, { episodeCount: 3, verpasst: { erwartetAm: '2026-10-18' } })]
  pruefe('gegenprobe: ein ausgebliebener Termin im Paket', katalog(verpasst, [rel('w', { schedule: { firstEpisodeDate: '2026-10-18', episodeCount: 3 } as Release['schedule'] })]).every((k) => !k))
}

/** Die fünf Befunde des Prüfers (13.10.2026): jeder war mit dem alten Stand ein „Alle N Folgen auf einmal“. */
function befundeDesPruefers(): void {
  console.log('\nBefunde des Prüfers — nur mit Beleg „alle auf einmal“:')
  const beelzebub = 'Zum Start am 25.07.2026 standen 24 der 60 Folgen bereit; die restlichen Folgen kamen am 28.09.2026 hinzu, seitdem sind alle 60 da.'
  pruefe('Beelzebub: „24 der 60 Folgen zum Start“ ist kein Katalog-Release', batch(60, { herkunft: beelzebub }) === undefined, batch(60, { herkunft: beelzebub }))
  pruefe('Beelzebub: auch ohne diesen Text, wenn die Handdatei „teil“ sagt', batch(60, {}, TEIL) === undefined)
  pruefe('Gachiakuta: „12 von 24“ (Handdatei „teil“) ist keiner', batch(12, {}, TEIL) === undefined)
  const tage = Array.from({ length: 12 }, () => '2026-07-15')
  pruefe('The Beginning After the End: alle 12 Folgen am 15.07., Start war der 29.04. — Wochentakt mit Stempel, kein Release', woche(tage, 12, '2026-04-29').every((k) => !k))
  pruefe('Tamon’s B-side: alle 13 Folgen am 30.07., Start war der 07.05.', woche(Array.from({ length: 13 }, () => '2026-07-30'), 13, '2026-05-07').every((k) => !k))
  pruefe('Honey Lemon Soda: Batch plus Zahl, keine Quelle sagt „komplett“ — abgeleitet, nicht belegt', batch(12, { platform: 'disneyplus' }) === 'abgeleitet')
  pruefe('Beleg in der Handdatei (Quelle: „Episoden: 10 (komplett)“ zum Starttag) macht den Katalog-Release belegt', batch(10, {}, BELEGT) === 'belegt')
  pruefe('Cyberpunk: Edgerunners II ohne Handeintrag bleibt abgeleitet, „(komplett)“ heißt dort nur „Staffel danach vollständig“', batch(10) === 'abgeleitet' && !ladeKatalogBelegEintraege().some((e) => e.slug === 'cyberpunk-edgerunners-2-netflix'))
  const snow = rel('b', { releaseType: 'batch', herkunft: 'Crunchyroll führt nur die letzte Folge (13 von 13): abgeleitet als Komplettabwurf.' })
  const einzeln = (belege: KatalogBelege) => katalog([ev('b', undefined, { releaseType: 'batch', episodeCount: 13 })], [snow], belege)[0]
  pruefe('Snowball Earth: „Alle 13 auf einmal“ ist ohne Beobachtung abgeleitet', einzeln(OHNE) === 'abgeleitet', einzeln(OHNE))
  pruefe('Snowball Earth: mit beobachteten 13 Folgen am Tag belegt', einzeln(BELEGT) === 'belegt')
}

/** Fool Night (26.11.2026): Netflix-ONA, Meldung ohne Folgenzahl, AniList-Ende am Starttag — vom Zeitplan der Meldung bis zum Termin. */
function komplettstart(): void {
  console.log('\nKomplettstart aus einer Meldung ohne Folgenzahl (Fool Night):')
  const tag = '2026-11-26'
  type Meldung = Parameters<typeof zeitplanAusVorschlag>[0]
  const plan = (t: Parameters<typeof zeitplanAusVorschlag>[3], platform = 'netflix', v: Meldung = {}, art: 'batch' | 'weekly' | 'movie' = 'batch') =>
    zeitplanAusVorschlag({ articleTitle: 'Netflix-Termin', ...v }, art, tag, t, platform)
  const vomTitel = (t: Parameters<typeof zeitplanAusVorschlag>[3], platform = 'netflix', v: Meldung = {}): string | undefined => {
    const r = { slug: 'auto-1-netflix', titleId: 1, name: 'X', platform, ...plan(t, platform, v) } as unknown as Release
    const events = expandEvents(r)
    schreibeKatalogRelease(events, [r], OHNE)
    return events[0]?.katalog
  }
  const fool = { episodes: 12, jpYear: 2026, format: 'ONA', jpEnd: tag } as const
  pruefe('Netflix-ONA, 12 Folgen, AniList-Ende = Starttag: Katalog-Release (abgeleitet)', vomTitel(fool) === 'abgeleitet', vomTitel(fool))
  pruefe('gegenprobe: Ende erst später (Wochenfolgen)', vomTitel({ ...fool, jpEnd: '2027-02-12' }) === undefined)
  pruefe('gegenprobe: kein ONA (Katalogzugang einer Serie)', vomTitel({ ...fool, format: 'TV' }) === undefined)
  /* `woechentlich: false` hält crunchyroll im Batch-Zweig; ohne das ginge es in den Wochenzweig und erreichte komplettstartZahl nie. */
  pruefe('gegenprobe: anderer Anbieter im Batch-Zweig', plan(fool, 'crunchyroll', { woechentlich: false }).schedule.episodeCount === undefined && vomTitel(fool, 'crunchyroll', { woechentlich: false }) === undefined)
  pruefe(`gegenprobe: unter ${KATALOG_MIN_FOLGEN} Folgen`, vomTitel({ ...fool, episodes: KATALOG_MIN_FOLGEN - 1 }) === undefined)
  pruefe(`gegenprobe: unter ${KATALOG_MIN_FOLGEN} Folgen setzt auch keine Zahl`, plan({ ...fool, episodes: KATALOG_MIN_FOLGEN - 1 }).schedule.episodeCount === undefined)
  pruefe(`genau ${KATALOG_MIN_FOLGEN} Folgen setzen die Zahl`, plan({ ...fool, episodes: KATALOG_MIN_FOLGEN }).schedule.episodeCount === KATALOG_MIN_FOLGEN)
  pruefe('Die Zahl der Meldung gilt vor AniList (2 gegen 12)', plan(fool, 'netflix', { folgen: 2 }).schedule.episodeCount === 2, plan(fool, 'netflix', { folgen: 2 }).schedule)
  pruefe('gegenprobe: Art weekly setzt keine Zahl', plan(fool, 'netflix', {}, 'weekly').schedule.episodeCount === undefined)
  pruefe('gegenprobe: Art movie setzt keine Zahl', plan(fool, 'netflix', {}, 'movie').schedule.episodeCount === undefined)
}

/** Mutationsprobe N-600: Grenzen, Zählung und Beobachtungen von `schreibeKatalogRelease`; die Soll-Werte stehen als Literale da. */
function grenzenUndBeobachtungen(): void {
  console.log('\nGrenzen, Zählung und Beobachtungen:')
  const start = '2026-10-18'
  const plan = (zahl: number, o: Partial<Release['schedule']> = {}) => ({ firstEpisodeDate: start, episodeCount: zahl, ...o }) as Release['schedule']
  const folgen = (nummern: number[], zahl: number, o: Partial<ReleaseEvent> = {}) => nummern.map((n) => ev('w', n, { episodeCount: zahl, ...o }))
  const lauf = (events: ReleaseEvent[], releases: Release[], belege: KatalogBelege = OHNE, beob?: Beobachtungen) => {
    const anzahl = schreibeKatalogRelease(events, releases, belege, beob)
    return { anzahl, katalog: events.map((e) => e.katalog) }
  }
  const alle = (k: (string | undefined)[], wert: string | undefined) => k.length > 0 && k.every((x) => x === wert)
  const batchEv = (o: Partial<ReleaseEvent> = {}) => ev('b', undefined, { releaseType: 'batch', episodeCount: 13, ...o })
  const batchRel = (o: Partial<Release> = {}) => rel('b', { releaseType: 'batch', ...o })

  pruefe('Die Schwelle ist 3 Folgen', KATALOG_MIN_FOLGEN === 3)
  pruefe('Batch mit genau 3 Folgen ist ein Katalog-Release (Grenze zählt mit)', batch(3) === 'abgeleitet', batch(3))
  pruefe('gegenprobe: Batch-Termin einer TV-Sichtung ist keiner', lauf([batchEv({ sichtung: true })], [batchRel()]).katalog[0] === undefined)
  pruefe('gegenprobe: Batch-Termin auf Fernsehen ist keiner', lauf([batchEv({ platform: 'tv' })], [batchRel()]).katalog[0] === undefined)
  pruefe('gegenprobe: Batch-Termin mit „im Angebot seit“ am Release ist keiner', lauf([batchEv()], [batchRel({ dateMeaning: 'available-from' })]).katalog[0] === undefined)

  const drei = lauf(folgen([1, 2, 3], 3), [rel('w', { schedule: plan(3) })])
  pruefe('Wochen-Release mit genau 3 Folgen am Starttag: abgeleitet, 3 Termine gezählt', alle(drei.katalog, 'abgeleitet') && drei.anzahl === 3, drei)
  const ab5 = lauf(folgen([5, 6, 7], 7), [rel('w', { schedule: plan(7, { firstEpisodeNumber: 5 }) })])
  pruefe('Wochen-Release ab Folge 5 (Staffel 2 zählt fort): Folgen 5 bis 7 am Starttag sind einer', alle(ab5.katalog, 'abgeleitet') && ab5.anzahl === 3, ab5)
  const angebot = lauf(folgen([1, 2, 3], 3), [rel('w', { dateMeaning: 'available-from', schedule: plan(3) })])
  pruefe('gegenprobe: Wochen-Release mit „im Angebot seit“ ist keiner', alle(angebot.katalog, undefined) && angebot.anzahl === 0, angebot)
  const alsBatch = lauf(folgen([1, 2, 3], 3), [rel('w', { releaseType: 'batch', schedule: plan(3) })])
  pruefe('gegenprobe: Release vom Typ Batch mit Wochen-Terminen geht den Wochen-Weg nicht', alle(alsBatch.katalog, undefined) && alsBatch.anzahl === 0, alsBatch)
  const einzeln = lauf(folgen([1], 14), [rel('w', { schedule: plan(14) })])
  pruefe('gegenprobe: eine einzelne Wochenfolge am Starttag ist keiner (und wirft nicht)', alle(einzeln.katalog, undefined) && einzeln.anzahl === 0, einzeln)
  const doppelt = lauf(folgen([1, 2], 2), [rel('w', { schedule: plan(2) })])
  pruefe('gegenprobe: ein Wochen-Release mit nur 2 Folgen ist eine Doppelfolge', alle(doppelt.katalog, undefined) && doppelt.anzahl === 0, doppelt)
  const zweimal = lauf(folgen([1, 2, 3, 3], 3), [rel('w', { schedule: plan(3) })])
  pruefe('gegenprobe: dieselbe Folge zweimal am Starttag (4 Termine, 3 Folgen) ist keiner', alle(zweimal.katalog, undefined) && zweimal.anzahl === 0, zweimal)
  const luecke = lauf(folgen([1, 2, 3, 5], 4), [rel('w', { schedule: plan(4) })])
  pruefe('gegenprobe: Folge 4 fehlt, Folge 5 liegt über der Zahl: kein Katalog-Release', alle(luecke.katalog, undefined) && luecke.anzahl === 0, luecke)

  const keiner = lauf([batchEv()], [batchRel()], TEIL)
  pruefe('Rückgabe: 0, wenn nichts gesetzt wird (Handdatei „teil“)', keiner.anzahl === 0 && alle(keiner.katalog, undefined), keiner)
  const eins = lauf([batchEv()], [batchRel()])
  pruefe('Rückgabe: ein Batch-Termin zählt 1', eins.anzahl === 1 && alle(eins.katalog, 'abgeleitet'), eins)
  const zwei = lauf([batchEv(), batchEv({ releaseSlug: 'c', id: 'c@alle' })], [batchRel(), rel('c', { releaseType: 'batch' })])
  pruefe('Rückgabe: zwei Release-Tage zählen zusammen 2', zwei.anzahl === 2, zwei)

  const beobachtet = (am: string, folge: number, slug = 'b'): Beobachtungen => new Map([[slug, [{ am, folge }]]])
  const urteil = (beob: Beobachtungen) => lauf([batchEv()], [batchRel()], OHNE, beob).katalog[0]
  pruefe('Beobachtung: letzte Folge (13) am Starttag gesehen — belegt', urteil(beobachtet(start, 13)) === 'belegt', urteil(beobachtet(start, 13)))
  pruefe('Beobachtung: Folge über der Zahl am Vortag — belegt', urteil(beobachtet('2026-10-17', 14)) === 'belegt')
  pruefe('gegenprobe: erst am Tag nach dem Start gesehen — bleibt abgeleitet', urteil(beobachtet('2026-10-19', 13)) === 'abgeleitet')
  pruefe('gegenprobe: am Starttag nur 12 von 13 Folgen gesehen — bleibt abgeleitet', urteil(beobachtet(start, 12)) === 'abgeleitet')
  pruefe('gegenprobe: Beobachtung eines anderen Releases zählt nicht', urteil(beobachtet(start, 13, 'andere')) === 'abgeleitet')
  const woche3 = lauf(folgen([1, 2, 3], 3), [rel('w', { schedule: plan(3) })], OHNE, beobachtet(start, 3, 'w'))
  pruefe('Beobachtung am Wochen-Release mit allen 3 Folgen am Starttag — belegt', alle(woche3.katalog, 'belegt'), woche3)
  const handBelegt = lauf([batchEv()], [batchRel()], BELEGT, beobachtet('2026-10-19', 1))
  pruefe('Handdatei „belegt“ gilt auch ohne passende Beobachtung', alle(handBelegt.katalog, 'belegt'), handBelegt)
}

/** Die Handdatei selbst: gültig, und jede Kennung steht einmal da. */
function handdatei(): void {
  console.log('\nHanddatei data/katalog-release-von-hand.yaml:')
  const eintraege = ladeKatalogBelegEintraege()
  const fehler = katalogBelegFehler(eintraege)
  pruefe(`${eintraege.length} Einträge, jeder mit Art, https-Quelle und kurzem Zitat`, eintraege.length > 0 && fehler.length === 0, fehler)
  const kaputt = katalogBelegFehler([{ slug: 'a', art: 'komplett', url: 'http://x', zitat: 'Episoden: 12' }, { slug: 'a', art: 'egal', url: '', zitat: '' }])
  pruefe('gegenprobe: ohne „(komplett)“, ohne https, doppelte Kennung, falsche Art, leeres Zitat sind Fehler', kaputt.length >= 6, kaputt)
  const eins = { slug: 'a', art: 'komplett', url: 'https://x/1', zitat: 'Episoden: 12 (komplett)' }
  const ok = katalogBelegBestandFehler([eins], [{ slug: 'a', sources: ['https://x/1'] }])
  const tot = katalogBelegBestandFehler([eins, { ...eins, slug: 'erfunden' }], [{ slug: 'a', sources: ['https://x/1'] }])
  const ohneQuelle = katalogBelegBestandFehler([eins], [{ slug: 'a', sources: ['https://x/2'] }])
  const abruf = katalogBelegBestandFehler([{ ...eins, art: 'beobachtet' }], [{ slug: 'a', sources: [] }])
  pruefe('Bestandsregel: Kennung da und Quelle in den sources — kein Fehler', ok.length === 0, ok)
  pruefe('gegenprobe: eine erfundene Kennung ist tot', tot.length === 1 && tot[0]!.includes('erfunden'), tot)
  pruefe('gegenprobe: eine Quelle außerhalb der sources ist ein Fehler', ohneQuelle.length === 1, ohneQuelle)
  pruefe('Art „beobachtet“ braucht keine Quelle in den sources', abruf.length === 0, abruf)
  const imAngebot = katalogBelegBestandFehler([eins, { ...eins, art: 'beobachtet', slug: 'b' }], [{ slug: 'a', sources: ['https://x/1'], dateMeaning: 'available-from' }, { slug: 'b', sources: [], dateMeaning: 'available-from' }])
  const erschienen = katalogBelegBestandFehler([eins], [{ slug: 'a', sources: ['https://x/1'], dateMeaning: 'premiere' }])
  pruefe('gegenprobe: ein Beleg an einem „im Angebot seit“-Release ist tot (jede Art, auch „beobachtet“)', imAngebot.length === 2 && imAngebot.every((f) => f.includes('available-from')), imAngebot)
  pruefe('Release mit Erscheinungsdatum (premiere) trägt den Beleg', erschienen.length === 0, erschienen)
  pruefe('Art „teil“ führt zu „teil“, die übrigen zu „belegt“', [...katalogBelege(eintraege).values()].every((v) => v === 'belegt' || v === 'teil'))
}

katalogRelease()
befundeDesPruefers()
komplettstart()
grenzenUndBeobachtungen()
handdatei()
console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
