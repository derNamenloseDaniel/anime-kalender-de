/**
 * Zusicherung: **Trägt eine Crunchyroll-Serie den Namen eines anderen Titels, sagt ihr deutscher Ton nichts über unseren** (23.12.2026,
 * Steins;Gate an „Steins;Gate 0“, Record of Lodoss War an „Record of Grancrest War“, Code Geass: Rozé an „Lelouch of the Rebellion“).
 *
 * Teil 1 prüft die Regel (`lib/cr-fremde-serie.ts`), Teil 2 die Aufrufer im Bau und im Lader auf einer Kulisse (`AK_ROOT`): Phase 09-4,
 * Nachbewertung 09-6-4, Staffelzuordnung samt Katalog-Runde 09-6-2, JustWatch-Runden 11-2 und 11-2-5, Kennungslader des Dub-Abrufs.
 * Teil 1 prüft auch, dass eine jüngere Meldung „Seite nicht gefunden“ für jede Adresse derselben Kennung gilt (`lib/cr-abgeloest.ts`, Steins;Gate 0).
 * Die Suche selbst prüft `tools/cr-suchwerkzeuge.test.mjs`, den Bestand `check-cr-fremde-serie-bestand.ts`. Läuft in `check:logic`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'
import type { CrSerie } from './lib/crunchyroll-dub.ts'
import { ohneAbgeloesteAbrufe } from './lib/cr-abgeloest.ts'
import { blockJeFolge, fremdeFolge, fremderTitel, namensverzeichnis, namensWoerter, nurFremdeBloecke, type Benannt } from './lib/cr-fremde-serie.ts'

const wurzel = mkdtempSync(join(tmpdir(), 'cr-fremde-serie-'))
process.env.AK_ROOT = wurzel
let fehler = 0
let faelle = 0
function gleich(name: string, ist: unknown, soll: unknown): void {
  faelle++
  if (JSON.stringify(ist) === JSON.stringify(soll)) return console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}
const schreibe = (pfad: string, inhalt: unknown): void => writeFileSync(join(wurzel, 'data', pfad), typeof inhalt === 'string' ? inhalt : JSON.stringify(inhalt))
const CR = 'https://www.crunchyroll.com'
const TOR = `${CR}/de/steinsgate`
const TOR0 = `${CR}/watch/GK9U35DG2`
const CODE = `${CR}/de/series/GY2P9ED0Y/code-geass`

type Weg = { platform: string; url: string; dub?: boolean; zugang?: string }
const weg = (url: string, mehr: object = {}): Weg => ({ platform: 'crunchyroll', url, zugang: 'abo', ...mehr })
const titel = (id: number, titleEn: string, format: string, episodes: number, streams: Weg[] = [], mehr: object = {}): Title =>
  ({ id, slug: `fremd-${id}`, titleEn, format, episodes, jpYear: 2011, streams, watchLinks: [], keywords: [], genres: [], ...mehr }) as unknown as Title
const alsMap = (liste: Title[]): Map<number, Title> => new Map(liste.map((t) => [t.id, t]))
const dubVon = (t: Map<number, Title>, id: number): unknown => t.get(id)!.streams.map((s) => s.dub ?? null)

/* ── Teil 1: die Regel ─────────────────────────────────────────────────────────────────────────────────── */
const N = (id: number, titleEn: string, mehr: Partial<Benannt> = {}): Benannt => ({ id, titleEn, ...mehr })
const lodoss = N(900001, 'Record of Lodoss War', { titleRomaji: 'Lodoss-tou Senki' })
const tor = N(900002, 'Steins;Gate')
const natsume2 = N(900003, "Natsume's Book of Friends Season 2")
const fruits = N(900004, 'Fruits Basket Season 2')
const alle = namensverzeichnis([
  N(900010, 'Vor dem Treffer'),
  N(900011, 'Record of Grancrest War', { titleRomaji: 'Grancrest Senki' }),
  N(900012, 'Steins;Gate 0'),
  N(900013, "Natsume's Book of Friends"),
  N(900014, 'Fruits Basket (2019)'),
  N(900015, 'Fruits Basket'),
  lodoss,
  tor,
  natsume2,
  fruits,
])
gleich('Wörter: Füllwörter, Akzente, Apostroph, „(DE)“ und Jahreszahl fallen weg, Dubletten auch', namensWoerter("(DE) The Sōma's Sōmas of 2019, Staffel 2 – 12"), ['somas', '2', '12'])
gleich('Wörter: „(DE)“ nur am Anfang ist eine Ausgabe', namensWoerter('Kino (DE) Weg'), ['kino', 'de', 'weg'])
gleich('Lodoss: „Record of Grancrest War“ gehört dem anderen Titel', fremderTitel('Record of Grancrest War', lodoss, alle)?.id, 900011)
gleich('Steins;Gate: „(DE) Steins;Gate 0“ gehört dem anderen Titel', fremderTitel('(DE) Steins;Gate 0', tor, alle)?.id, 900012)
gleich('der romanisierte Name des anderen zählt auch', fremderTitel('Grancrest Senki', lodoss, alle)?.id, 900011)
gleich('die Reihenfolge der Wörter zählt nicht', fremderTitel('Grancrest War: Record', lodoss, alle)?.id, 900011)
gleich('Staffel 2 an der Serie ihrer Reihe ist nicht fremd', fremderTitel("Natsume's Book of Friends", natsume2, alle), undefined)
gleich('eine Jahreszahl macht den Reihennamen nicht fremd', fremderTitel('Fruits Basket (2019)', fruits, alle), undefined)
gleich('ein Name, den keiner unserer Titel trägt, ist nicht fremd', fremderTitel('Steins;Gate: Egoistic Poriomania', tor, alle), undefined)
gleich('der eigene Name ist nicht fremd', fremderTitel('Record of Lodoss War', lodoss, alle), undefined)
gleich('ein Synonym des eigenen Titels entlastet', fremderTitel('Steins;Gate 0', { ...tor, synonyme: ['steinsgate', 'steins-gate-0'] }, alle), undefined)
gleich('ohne Namen keine Aussage', [fremderTitel(undefined, tor, alle), fremderTitel('The', tor, alle)], [undefined, undefined])

const TV = { ...tor, format: 'TV' }
const NULLTOR = { name: 'Steins;Gate 0', deutsch: 23 }
const OVA = { name: 'OVA', deutsch: 1 }
gleich('Blöcke: nur der andere Titel deutsch', nurFremdeBloecke([NULLTOR], TV, alle), true)
gleich('Blöcke: anderer Titel und Sonderblock', nurFremdeBloecke([NULLTOR, OVA], TV, alle), true)
gleich('Blöcke: der andere Titel leer, nur der Sonderblock deutsch (Abruf vom 30.11.2026)', nurFremdeBloecke([{ name: 'Steins;Gate 0', deutsch: 0 }, OVA], TV, alle), true)
gleich('Blöcke: „OADs (German Dub)“ ist auch ein Sonderblock', nurFremdeBloecke([NULLTOR, { name: 'OADs (German Dub)', deutsch: 2 }], TV, alle), true)
gleich('Blöcke: ein eigener Block daneben, auch ohne deutsche Folge', nurFremdeBloecke([NULLTOR, { name: 'STEINS;GATE', deutsch: 0 }], TV, alle), false)
gleich('Blöcke: der eigene Block trägt nur ein Wort', nurFremdeBloecke([NULLTOR, { name: 'Lodoss', deutsch: 0 }], { ...N(900005, 'Lodoss'), format: 'TV' }, alle), false)
gleich('Blöcke: ein deutscher Block mit unbekanntem Namen', nurFremdeBloecke([NULLTOR, { name: 'Season 1', deutsch: 24 }], TV, alle), false)
gleich('Blöcke: ein leerer Block mit unbekanntem Namen stört nicht', nurFremdeBloecke([NULLTOR, { name: 'Season 1', deutsch: 0 }], TV, alle), true)
gleich('Blöcke: ein Block ohne tragendes Wort („Season“) ist nicht unserer', nurFremdeBloecke([NULLTOR, { name: 'Season', deutsch: 0 }], TV, alle), true)
gleich('Blöcke: nur ein Sonderblock sagt nichts', nurFremdeBloecke([OVA], TV, alle), false)
gleich('Blöcke: ONA wie TV, Film und OVA ausgenommen', ['ONA', 'MOVIE', 'OVA'].map((format) => nurFremdeBloecke([NULLTOR], { ...tor, format }, alle)), [true, false, false])
gleich('Blöcke: keine Blöcke, keine Aussage', [nurFremdeBloecke([], TV, alle), nurFremdeBloecke(undefined, TV, alle)], [false, false])

const folgen = blockJeFolge([{}, { staffeln: [{ name: 'Steins;Gate 0', deutscheFolgen: [{ guid: 'GK9U35DG2' }, {}] }, { name: 'STEINS;GATE', deutscheFolgen: [{ guid: 'GR09N5K9R' }] }, { deutscheFolgen: [{ guid: 'GOHNE' }] }] }])
gleich('Folgen: jede Kennung führt zu ihrem Block', [...folgen], [['GK9U35DG2', 'Steins;Gate 0'], ['GR09N5K9R', 'STEINS;GATE']])
gleich('Folge des anderen Titels, mit und ohne Sprachteil', [TOR0, `${CR}/de/watch/GK9U35DG2/missing-link`].map((u) => fremdeFolge(u, tor, folgen, alle)?.id), [900012, 900012])
gleich('eigene Folge, unbekannte Folge, Serienseite, fremder Host, keine Adresse', [`${CR}/watch/GR09N5K9R`, `${CR}/watch/GXXXXXXXX`, TOR, 'https://example.test/watch/GK9U35DG2', undefined].map((u) => fremdeFolge(u, tor, folgen, alle)?.id), [undefined, undefined, undefined, undefined, undefined])

/* Die drei Schreibweisen von `GYW4D15K6`, wie sie am 23.12.2026 im Bestand stehen, dazu je Bedingung ein Eintrag, der bleiben muss. */
const abruf = (url: string, seriesId: string | undefined, geprueftAm: string, mehr: object): CrSerie => ({ url, seriesId, quelle: 'api', katalog: 'de', geprueftAm, ...mehr }) as unknown as CrSerie
const GUT = { deutschImAngebot: true, staffeln: [{ name: '(DE) Steins;Gate 0', deutsch: 24, folgen: 24 }] }
const WEG = { nichtVerfuegbar: true, fehler: '404 - Seite nicht gefunden' }
const abrufe = [
  abruf('/de/steinsgate-0', 'GNULL', '2026-09-21', GUT),
  abruf('/steinsgate-0', 'GNULL', '2026-10-05', WEG),
  abruf('/steinsgate-0-alt', 'GNULL', '2026-08-21', WEG),
  abruf('/jünger-gut', 'GNULL', '2026-10-06', GUT),
  abruf('/gleicher-tag', 'GNULL', '2026-10-05', GUT),
  abruf('/andere-serie', 'GANDERE', '2026-09-21', GUT),
  abruf('/us-gut', 'GUS', '2026-09-21', GUT),
  abruf('/us-weg', 'GUS', '2026-10-05', { ...WEG, katalog: 'us' }),
  abruf('/stumm-gut', 'GSTUMM', '2026-09-21', GUT),
  abruf('/stumm', 'GSTUMM', '2026-10-05', { fehler: 'keine Auskunft' }),
  abruf('/ohne-kennung-gut', undefined, '2026-09-21', GUT),
  abruf('/ohne-kennung-weg', undefined, '2026-10-05', WEG),
]
const abgeloest = ohneAbgeloesteAbrufe(abrufe)
gleich('Abgelöst: nur ältere Einträge der Kennung melden jetzt auch „nicht gefunden“', abgeloest.filter((s) => s.nichtVerfuegbar).map((s) => `${s.url} ${s.geprueftAm}`), ['/de/steinsgate-0 2026-10-05', '/steinsgate-0 2026-10-05', '/steinsgate-0-alt 2026-10-05', '/us-weg 2026-10-05', '/ohne-kennung-weg 2026-10-05'])
gleich('Abgelöst: ohne Staffeln, die übrigen Einträge unverändert', [abgeloest[0]!.staffeln ?? null, abgeloest.slice(3).every((s, i) => s === abrufe[i + 3])], [null, true])

/* ── Teil 2: die Aufrufer ──────────────────────────────────────────────────────────────────────────────── */
const nummern = (n: number, vorsatz: string) => Array.from({ length: n }, (_, i) => ({ nummer: i + 1, laufend: i + 1, guid: i === 0 && vorsatz === 'NULL' ? 'GK9U35DG2' : `G${vorsatz}${i + 1}` }))
const block = (name: string, staffelId: string, anzahl: number, deutsch: number, vorsatz: string) => ({ name, staffelId, folgen: anzahl, kacheln: anzahl, deutsch, fremd: anzahl - deutsch, deutscheFassung: deutsch === anzahl, deutscheFolgen: nummern(deutsch, vorsatz) })
const serie = (url: string, seriesId: string, staffeln: ReturnType<typeof block>[]) => ({ url, seriesId, quelle: 'api', katalog: 'de', geprueftAm: '2026-11-04', deutschImAngebot: true, staffeln })
const torTitel = () =>
  alsMap([
    titel(900101, 'Steins;Gate', 'TV', 24, [weg(TOR)]),
    titel(900102, 'Steins;Gate 0', 'TV', 23, [weg(TOR0)]),
    titel(900103, 'Kulisse Kontrolle', 'TV', 12, [weg(`${CR}/de/kulisse-kontrolle`)]),
  ])
const kontrolle = serie(`${CR}/de/kulisse-kontrolle`, 'GKONTROLL', [block('Kulisse Kontrolle', 'GSK', 12, 12, 'KON')])
/** Die Serie `GYWE7W5GY`, wie der deutsche Katalog sie führt: am 04.11.2026 beide Blöcke deutsch, am 30.11.2026 „Steins;Gate 0“ ohne Folgen. */
const torAbrufe = {
  'beide Blöcke deutsch': [block('Steins;Gate 0', 'GYG518W8Y', 23, 23, 'NULL'), block('OVA', 'GR19CPXV3', 1, 1, 'OVA')],
  'nur der Sonderblock deutsch': [block('Steins;Gate 0', 'GYG518W8Y', 23, 0, 'NULL'), block('OVA', 'GR19CPXV3', 1, 1, 'OVA')],
}

async function phase094(): Promise<void> {
  const { werteCrunchyrollDubAus } = await import('./bau/09-4-crunchyroll-dub.ts')
  const { bewerteErgaenzteWegeNach } = await import('./bau/09-6-4-nachbewertung.ts')
  for (const [name, staffeln] of Object.entries(torAbrufe)) {
    const crDub = { scrapedAt: '2026-11-04T00:00:00Z', serien: [serie(TOR, 'GYWE7W5GY', staffeln), kontrolle] }
    const titles = torTitel()
    werteCrunchyrollDubAus({ crDub: crDub as never, titles, usNeinWiderlegt: () => false, verweiseEntfernt: [], katalogEintraege: [], anisearch: {}, releases: [] })
    gleich(`Phase 09-4, ${name}: Steins;Gate bekommt kein Deutsch, der Weg bleibt`, dubVon(titles, 900101), [null])
    gleich(`Phase 09-4, ${name}: der Titel mit eigenem Block schon`, dubVon(titles, 900103), [true])
  }
  /* Die erste Runde allein: Sonst setzte die Runde über die Blöcke dahinter dasselbe Urteil und verdeckte sie. */
  const { ordneCrSerienZu } = await import('./bau/09-4-1-serien.ts')
  const allein = torTitel()
  const crDub = { scrapedAt: '2026-11-04T00:00:00Z', serien: [serie(TOR, 'GYWE7W5GY', torAbrufe['beide Blöcke deutsch']), kontrolle] }
  const { belegt } = ordneCrSerienZu({ titles: allein, crDub: crDub as never, usNeinWiderlegt: () => false, verweiseEntfernt: [] })
  gleich('Phase 09-4-1 allein: kein Deutsch an Steins;Gate, die Kontrolle bekommt es und zählt', [dubVon(allein, 900101), dubVon(allein, 900103), belegt], [[null], [true], 1])
  const ohneDeutsch = torTitel()
  ordneCrSerienZu({ titles: ohneDeutsch, crDub: { ...crDub, serien: [{ ...serie(TOR, 'GYWE7W5GY', [block('Steins;Gate 0', 'GYG518W8Y', 23, 0, 'NULL')]), deutschImAngebot: false }] } as never, usNeinWiderlegt: () => false, verweiseEntfernt: [] })
  gleich('Phase 09-4-1: ein Nein der Serie wirkt weiter', dubVon(ohneDeutsch, 900101), [false])
  const spaet = torTitel()
  bewerteErgaenzteWegeNach({ crDub: crDub as never, titles: spaet, belegFuer: () => undefined, crOffeneBefunde: {}, crSerienJeKennung: new Map(), adnArchiv: { serien: new Map() } as never, adnStreamSchaerfen: () => false, verweiseEntfernt: [] })
  gleich('Nachbewertung 09-6-4: kein Deutsch an Steins;Gate, aber an der Kontrolle', [dubVon(spaet, 900101), dubVon(spaet, 900103)], [[null], [true]])
  const nein = { ...crDub, serien: [{ ...serie(TOR, 'GYWE7W5GY', [block('Steins;Gate 0', 'GYG518W8Y', 23, 0, 'NULL')]), deutschImAngebot: false }] }
  const verneint = torTitel()
  bewerteErgaenzteWegeNach({ crDub: nein as never, titles: verneint, belegFuer: () => undefined, crOffeneBefunde: {}, crSerienJeKennung: new Map(), adnArchiv: { serien: new Map() } as never, adnStreamSchaerfen: () => false, verweiseEntfernt: [] })
  gleich('Nachbewertung: ein Nein der Serie wirkt weiter (der Weg fällt)', dubVon(verneint, 900101), [])
}

/** Ein Block ohne Titel geht an das Geschwister; steht die Serie nur unter einer Folgenseite im Bestand, gibt es dafür keine Adresse. */
async function geschwister(): Promise<void> {
  const { ordneGeschwisterBloeckeZu } = await import('./bau/09-4-2-1-geschwister.ts')
  const zuordnen = (url: string) => {
    const titles = alsMap([titel(900101, 'Steins;Gate', 'TV', 24, [], { franchiseId: 900101 }), titel(900102, 'Steins;Gate 0', 'TV', 23, [], { franchiseId: 900101 })])
    const nachSerienId = new Map([['GYWE7W5GY', { serie: serie(url, 'GYWE7W5GY', torAbrufe['beide Blöcke deutsch']) as unknown as CrSerie, titel: alsMap([titles.get(900101)!]) }]])
    ordneGeschwisterBloeckeZu({ nachSerienId, titles, katalogEintraege: [], handNein: new Set() })
    return titles.get(900102)!.streams.map((s) => s.url)
  }
  gleich('Geschwister: die Serienseite wird zum Weg des Titels mit diesem Block', zuordnen(`${CR}/de/series/GYWE7W5GY/steinsgate`), [`${CR}/de/series/GYWE7W5GY/steinsgate`])
  gleich('Geschwister: eine Folgenseite nicht', [zuordnen(`${CR}/steinsgate-0/episode-24-valentines-850036`), zuordnen(TOR0)], [[], []])
}

/** Steins;Gate 0 und seine OVA an der Seite, die es nicht mehr gibt: Der Weg fällt in der Synchro-Phase, statt stehenzubleiben. */
async function toteSeite(): Promise<void> {
  const { pruefeSynchroJePlattform } = await import('./bau/09-synchro.ts')
  const SEITE = `${CR}/de/steinsgate-0`
  const titles = alsMap([titel(900102, 'Steins;Gate 0', 'TV', 23, [weg(SEITE)]), titel(900104, "Steins;Gate 0: Valentine's", 'OVA', 1, [weg(SEITE)]), titel(900103, 'Kulisse Kontrolle', 'TV', 12, [weg(`${CR}/de/kulisse-kontrolle`)])])
  const { staffeln: _ohne, ...gleiche } = serie(`${CR}/steinsgate-0`, 'GYW4D15K6', [])
  schreibe('crunchyroll-dub.json', {
    scrapedAt: '2026-12-21T00:00:00Z',
    serien: [{ ...serie(SEITE, 'GYW4D15K6', [block('(DE) Steins;Gate 0', 'G6ZXCMXD1', 24, 24, 'ALT')]), geprueftAm: '2026-09-21' }, { ...gleiche, geprueftAm: '2026-10-05', deutschImAngebot: undefined, nichtVerfuegbar: true, fehler: '404 - Seite nicht gefunden' }, kontrolle],
  })
  pruefeSynchroJePlattform({ releases: [], titles, crBySeriesId: new Map(), tmdbMehrdeutig: new Set(), tmdbTitles: {}, tvJeTmdb: new Set(), toteAdressen: new Set(), anisearch: {}, verweiseEntfernt: [], katalogEintraege: [], adnKatalog: { shows: [] } as never, adnVerweiseErgaenzt: 0, vorherTitles: [], schreibWurzel: wurzel, handbelege: [] as never })
  gleich('Synchro-Phase: die tote Seite fällt an beiden Titeln, die Kontrolle behält ihren deutschen Weg', [900102, 900104, 900103].map((id) => dubVon(titles, id)), [[], [], [true]])
}

async function staffelzuordnung(): Promise<void> {
  const { entferneFremdeNachStaffeln, vergebeneSerien, kennungAusAdresse } = await import('./bau/cr-serie-geteilt.ts')
  const { ergaenzeCrWegeAusKatalog } = await import('./bau/09-6-2-cr-katalog.ts')
  const LELOUCH = 'Code Geass: Lelouch of the Rebellion'
  const codeTitel = (mehr: Title[] = []) =>
    alsMap([
      titel(900201, `${LELOUCH} R2`, 'TV', 25, [weg(CODE)]),
      titel(900202, LELOUCH, 'TV', 25, [weg(CODE)]),
      titel(900203, 'Code Geass: Rozé of the Recapture', 'ONA', 12, [weg(CODE)]),
      titel(900204, `${LELOUCH} I - Initiation`, 'MOVIE', 1, [weg(CODE), { platform: 'netflix', url: CODE, zugang: 'abo' }]),
      ...mehr,
    ])
  const kennung = kennungAusAdresse()
  const wegeVon = (t: Map<number, Title>) => [...t.values()].map((x) => x.streams.map((s) => s.platform).join('+'))

  const titles = codeTitel()
  gleich('vor dem Entfernen ist die Serie nicht vergeben: zwei Titel haben keine Staffel dort', [...vergebeneSerien(titles, kennung)], [])
  gleich('Code Geass: die zwei Titel ohne Staffel verlieren den Weg', entferneFremdeNachStaffeln(titles, kennung), 2)
  gleich('beide Staffeln behalten ihn, der andere Anbieter bleibt', wegeVon(titles), ['crunchyroll', 'crunchyroll', '', 'netflix'])
  gleich('danach ist die Serie vergeben', [...vergebeneSerien(titles, kennung)], ['GY2P9ED0Y'])

  const katalogRunde = (t: Map<number, Title>) =>
    ergaenzeCrWegeAusKatalog({ titles: t, crAdresseZu: () => CODE, crKatalogDeutsch: new Set(['GY2P9ED0Y']), adressKern: (u) => u, frueherEntfernt: { has: () => false }, toteCrSerien: new Set(), belegFuer: () => undefined, lautPruefungTot: () => false })
  katalogRunde(titles)
  gleich('die Katalog-Runde legt den entfernten Weg nicht wieder an', wegeVon(titles), ['crunchyroll', 'crunchyroll', '', 'netflix'])
  const allein = alsMap([titel(900202, LELOUCH, 'TV', 25, [weg(CODE)]), titel(900203, 'Code Geass: Rozé of the Recapture', 'ONA', 12)])
  katalogRunde(allein)
  gleich('ist eine Staffel der Serie noch frei, legt sie ihn wie bisher an', wegeVon(allein), ['crunchyroll', 'crunchyroll'])

  const eineStaffel = new Map([['GY2P9ED0Y', [{ name: LELOUCH, folgen: 25 }]]])
  gleich('ein einziger Titel an einer Serie mit einer Staffel vergibt sie nicht', [...vergebeneSerien(alsMap([titel(900202, LELOUCH, 'TV', 25, [weg(CODE)])]), kennung, eineStaffel)], [])

  const doppelt = codeTitel([titel(900205, LELOUCH, 'TV', 25, [weg(CODE)])])
  gleich('zwei Titel mit genau dem Namen der Staffel: nicht eindeutig, nichts entfernt', entferneFremdeNachStaffeln(doppelt, kennung), 0)
}

async function justwatch(): Promise<void> {
  const { ergaenzeWegeAusJustwatch } = await import('./bau/11-2-justwatch.ts')
  const { ergaenzeWegeNachBegrenzung } = await import('./bau/11-2-5-wege-nach-begrenzung.ts')
  const { ohneFremdeFolgen } = await import('./bau/11-2-10-jw-fremde-folgen.ts')
  const angebot = (folge: string) => ({ anbieter: 'Crunchyroll', art: 'FLATRATE', url: `${CR}/watch/${folge}` })
  const eintrag = { 900101: { jwId: 'ts1', angebote: [angebot('GK9U35DG2'), angebot('GUNBEKANNT')] }, 900102: { jwId: 'ts2', angebote: [angebot('GK9U35DG2')] }, 900199: { jwId: 'ts9' } }
  const zeilen: string[] = []
  const ausgabe = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  const gefiltert = ohneFremdeFolgen(eintrag as never, torTitel(), [{ staffeln: [{ name: 'Steins;Gate 0', deutscheFolgen: [{ guid: 'GK9U35DG2' }] }] }]) as unknown as typeof eintrag
  ohneFremdeFolgen(eintrag as never, torTitel(), [])
  console.log = ausgabe
  gleich('JustWatch: nur das fremde Angebot fällt, der übrige Befund bleibt', gefiltert, { ...eintrag, 900101: { jwId: 'ts1', angebote: [angebot('GUNBEKANNT')] } })
  gleich('JustWatch: ein Befund ohne Fund bleibt derselbe', gefiltert[900102] === eintrag[900102], true)
  gleich('JustWatch: gemeldet mit Zahl, Titel und Träger, ohne Fund still', zeilen.map((z) => z.replace(/^\[pipeline\] /, '')), [`1 JustWatch-Angebot(e) verworfen, die Folge gehört einem anderen Titel: 900101 ${TOR0} (Titel 900102)`])
  const jwTitel = () => alsMap([titel(900101, 'Steins;Gate', 'TV', 24), titel(900102, 'Steins;Gate 0', 'TV', 23), titel(900103, 'Kulisse Kontrolle', 'TV', 12)])
  const wegeVon = (t: Map<number, Title>, id: number) => [...t.get(id)!.streams.map((s) => s.url), ...(t.get(id)!.watchLinks ?? []).map((w) => w.url)]
  const erste = jwTitel()
  ergaenzeWegeAusJustwatch({ titles: erste, tmdbMehrdeutig: new Set(), istTot: () => false })
  gleich('erste Runde: Steins;Gate bekommt die Folge von Steins;Gate 0 nicht, Disney+ aus demselben Befund schon', [TOR0, 'https://www.disneyplus.com/de-de/browse/entity-1'].map((u) => wegeVon(erste, 900101).includes(u)), [false, true])
  gleich('erste Runde: Steins;Gate 0 bekommt seine Folge', wegeVon(erste, 900102).includes(TOR0), true)
  gleich('erste Runde: eine unbekannte Folge bleibt', wegeVon(erste, 900103).includes(`${CR}/watch/GUNBEKANNT`), true)
  const zweite = jwTitel()
  ergaenzeWegeNachBegrenzung({ titles: zweite, hatteStream: new Set([900101, 900102]), tmdbMehrdeutig: new Set(), istTot: () => false })
  gleich('zweite Runde: dasselbe', [wegeVon(zweite, 900101).includes(TOR0), wegeVon(zweite, 900102).includes(TOR0)], [false, true])
}

async function lader(): Promise<void> {
  const { ladeKennungen } = await import('./lib/cr-dub-kennungen.ts')
  const suche = { geprueftAm: '2026-08-26', ziel: 'aus der Suche im deutschen Katalog' }
  schreibe('crunchyroll-series-ids.json', {
    aufgeloestAm: '',
    adressen: {
      'https://x/gestrichen': { seriesId: 'GALT', ...suche },
      'https://x/andere-kennung': { seriesId: 'GVORHER', ...suche },
      'https://x/gueltig': { seriesId: 'GNEU2', ...suche },
      'https://x/aus-der-adresse': { seriesId: 'GADR', geprueftAm: '2026-08-21', ziel: 'https://x/series/GADR' },
    },
  })
  schreibe('crunchyroll-de-kennungen.json', {
    kennungen: { 900301: { seriesId: 'GNEU2', url: 'https://x/gueltig', gesuchtAm: '2026-09-06' }, 900302: { seriesId: 'GJETZT', url: 'https://x/andere-kennung', gesuchtAm: '2026-09-06' } },
  })
  const zeilen: string[] = []
  const ausgabe = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  const { adressen } = ladeKennungen()
  schreibe('crunchyroll-series-ids.json', { aufgeloestAm: '', adressen })
  const zweites = ladeKennungen().adressen
  console.log = ausgabe
  gleich('Lader: meldet verworfen und übernommen mit Zahl, beim zweiten Mal nichts mehr', zeilen, ['2 gesuchte Kennungen verworfen: die Suchdatei führt sie nicht mehr', '1 Kennungen aus der deutschen Suche übernommen'])
  gleich('Lader: eine übernommene Kennung trägt die Marke der Suche und bleibt beim nächsten Laden', [adressen['https://x/andere-kennung']?.ziel, zweites['https://x/andere-kennung']?.seriesId], ['aus der Suche im deutschen Katalog', 'GJETZT'])
  gleich('Lader: die gestrichene Suchkennung fällt weg, gültige und aufgelöste bleiben, eine geänderte zieht nach', Object.fromEntries(Object.entries(adressen).map(([u, e]) => [u.slice(10), e.seriesId])), { gueltig: 'GNEU2', 'aus-der-adresse': 'GADR', 'andere-kennung': 'GJETZT' })
}

try {
  mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
  for (const leer of ['kino-ankuendigungen.yaml', 'shop-wege-falsches-ziel.yaml', 'dub-confirmed.yaml', 'anisearch-ids-hand.yaml']) schreibe(leer, '[]\n')
  schreibe('ankuendigungen.yaml', 'eintraege: []\n')
  schreibe('verweise-entfernt.json', { verweise: [] })
  schreibe('cr-katalog-de.json', { geholtAm: '2026-09-09T00:00:00Z', eintraege: [] })
  schreibe('crunchyroll-series-ids.json', { adressen: {} })
  schreibe('crunchyroll-dub.json', {
    scrapedAt: '2026-12-21T00:00:00Z',
    serien: [
      serie(TOR0, 'GYWE7W5GY', torAbrufe['beide Blöcke deutsch']),
      serie(CODE, 'GY2P9ED0Y', [block('Code Geass: Lelouch of the Rebellion', 'GYE5CQP30', 25, 25, 'LEL'), block('Code Geass: Lelouch of the Rebellion R2', 'GR75CD52N', 25, 25, 'ZWEI')]),
    ],
  })
  const cr = (folge: string) => ({ anbieter: 'Crunchyroll', art: 'FLATRATE', audio: ['de', 'ja'], url: `${CR}/watch/${folge}` })
  const befund = (jwId: string, angebote: object[]) => ({ geprueftAm: '2999-12-31', jwId, angebote })
  schreibe('justwatch-audio.json', {
    900101: befund('ts1', [cr('GK9U35DG2'), { anbieter: 'Disney Plus', art: 'FLATRATE', audio: ['de'], url: 'https://www.disneyplus.com/de-de/browse/entity-1' }]),
    900102: befund('ts2', [cr('GK9U35DG2')]),
    900103: befund('ts3', [cr('GUNBEKANNT')]),
  })
  await phase094()
  await geschwister()
  await staffelzuordnung()
  await justwatch()
  await lader()
  await toteSeite()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(`${faelle} Fälle`)
console.log(`VERSTÖSSE: ${fehler}`)
process.exit(fehler ? 1 : 0)
