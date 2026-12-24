/**
 * `shared/rueckkehr-nachmessen.ts` (Issue 8043, Typen in `verdacht-ungemessene-folgen.d.mts`): Eine Messung vor der Rückkehr gilt nicht mehr. Fixtures nach den Titeln aus dem Issue,
 * Stand 24.12.2026. Der Teil gegen die Prüfliste läuft über `verdachtsfaelle` an einer Wegwerf-Wurzel.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { kennzeichneNachzumessen, rueckkehren, vorRueckkehrGemessen } from '../shared/rueckkehr-nachmessen.ts'
import { addDays, todayIso } from '../shared/time.ts'
import type { GeschichteEintrag, PlatformId, Release, ReleaseEvent, StreamLink, Title } from '../shared/types.ts'
import { ladeWiedervorlageSeit } from '../pipeline/lib/beleg-datum-vorruecken.ts'
import { berechneAntwort } from '../web/src/components/detail/antwort-berechnen.ts'
import { teilweiseHaupt, teilweiseNeben } from '../web/src/components/detail/antwort-regeln.ts'
import { folgenAuskunft } from '../web/src/components/detail/folgen-angabe.ts'
import { ungemessenHinweis, vorRueckkehr } from './verdacht-ungemessene-folgen.mjs'
import { antwortAb, verdachtHinweis, verdachtsfaelle } from './verdacht.mjs'

const HEUTE = '2026-12-24'
const A2Y = 'https://www.anime2you.de/news/1087056/x/'
const e = (art: GeschichteEintrag['art'], am: string, platform: PlatformId, extra: Partial<GeschichteEintrag> = {}): GeschichteEintrag => ({ art, am, platform, beleg: { url: A2Y, name: 'anime2you.de' }, ...extra })
const beleg = (anilistId: number, platform: string, checkedAt: string, extra: object = { dub: true }) => ({ anilistId, platform, checkedAt, ...extra })
const release = (titleId: number, platform: string, tag: string, extra: Partial<Release> = {}): Release =>
  ({ slug: `r${titleId}-${platform}-${tag}`, titleId, platform, releaseType: 'batch', sources: [A2Y], schedule: { firstEpisodeDate: tag, episodeCount: 24 }, platformUrl: `https://example.org/${titleId}`, ...extra }) as Release

const GESCHICHTEN = {
  100182: [e('rueckkehr', '2026-12-18', 'netflix'), e('abgang', '2025-12-31', 'netflix')],
  108759: [e('rueckkehr', '2026-12-18', 'netflix')],
  112300: [e('rueckkehr', '2026-03-02', 'primevideo')],
  101922: [e('rueckkehr', '2026-12-22', 'crunchyroll')],
  20763: [e('rueckkehr', '2026-01-20', 'primevideo')],
  9181: [e('rueckkehr', '2026-12-21', 'primevideo')],
}
const BELEGE = [
  beleg(100182, 'netflix', '2026-08-22', { dub: true, dubRanges: [{ from: 24, to: 24, dub: true }] }),
  /* Nur eine Adresse: keine Messung, sonst gälte der Titel als nach der Rückkehr gemessen. */
  beleg(100182, 'netflix', '2026-12-19', { url: 'https://www.netflix.com/title/70302573' }),
  beleg(112300, 'primevideo', '2026-08-30'),
  beleg(9181, 'primevideo', '2026-10-13'),
]

// ---- die Titel aus dem Issue ----
{
  const offen = vorRueckkehrGemessen(GESCHICHTEN, [], BELEGE, HEUTE)
  assert.deepEqual([...offen.keys()].sort(), ['100182|netflix', '9181|primevideo'])
  assert.deepEqual(offen.get('100182|netflix'), { titleId: 100182, platform: 'netflix', am: '2026-12-18', quelle: 'Anime2You', gemessen: '2026-08-22' })
}

// ---- welche Rückkehr zählt ----
{
  const am = (g: GeschichteEintrag[], releases: Release[] = []) => rueckkehren({ 1: g }, releases, HEUTE).get('1|netflix')?.am
  assert.equal(am([e('rueckkehr', HEUTE, 'netflix')]), HEUTE)
  assert.equal(am([e('rueckkehr', addDays(HEUTE, 1), 'netflix')]), undefined, 'erst angekündigt')
  assert.equal(am([e('rueckkehr', '2026-03-01', 'netflix'), e('rueckkehr', '2026-12-01', 'netflix')]), '2026-12-01', 'die jüngste')
  assert.equal(am([e('rueckkehr', '2026-12-01', 'netflix'), e('rueckkehr', '2026-03-01', 'netflix')]), '2026-12-01')
  assert.equal(am([e('lief', '2026-12-01', 'netflix')]), undefined)
  assert.equal(am([e('rueckkehr', '2026-12-01', 'netflix'), e('abgang', '2026-12-10', 'netflix')]), undefined, 'wieder weg')
  assert.equal(am([e('rueckkehr', '2026-12-01', 'netflix'), e('abgang', HEUTE, 'netflix')]), '2026-12-01', 'geht erst heute')
  assert.equal(am([e('rueckkehr', '2026-12-01', 'netflix'), e('abgang', '2026-11-01', 'netflix')]), '2026-12-01')
  assert.equal(am([e('rueckkehr', '2026-12-01', 'netflix'), e('abgang', '2026-12-10', 'crunchyroll')]), '2026-12-01')
  assert.equal(am([e('rueckkehr', '2026-12-01', 'netflix'), e('messung', '2026-12-05', 'netflix', { widerlegt: '2026-12-01' })]), undefined, 'widerlegt')
  assert.equal(am([e('rueckkehr', '2026-12-01', 'netflix'), e('messung', '2026-12-05', 'netflix', { widerlegt: '2026-11-01' })]), '2026-12-01')
  /* Release aus data/curated oder Sammelartikel: nur mit `rueckkehr`. */
  assert.equal(am([], [release(1, 'netflix', '2026-12-18', { rueckkehr: true })]), '2026-12-18')
  assert.equal(am([], [release(1, 'netflix', '2026-12-18')]), undefined)
  assert.equal(am([e('rueckkehr', '2026-12-01', 'netflix')], [release(1, 'netflix', '2026-12-18', { rueckkehr: true })]), '2026-12-18')
  assert.equal(am([], [release(1, 'netflix', addDays(HEUTE, 1), { rueckkehr: true })]), undefined)
  assert.equal(rueckkehren({}, [release(1, 'netflix', '2026-12-18', { rueckkehr: true, sources: ['https://example.org/x'] })], HEUTE).get('1|netflix')?.quelle, undefined)
}

// ---- welche Messung zählt ----
{
  const offen = (...belege: object[]) => vorRueckkehrGemessen({ 1: [e('rueckkehr', '2026-12-18', 'netflix')] }, [], belege as never, HEUTE).get('1|netflix')?.gemessen
  assert.equal(offen(), undefined, 'ohne Messung ist nichts überholt')
  assert.equal(offen(beleg(1, 'netflix', '2026-12-17')), '2026-12-17')
  assert.equal(offen(beleg(1, 'netflix', '2026-12-18')), undefined, 'am Tag der Rückkehr')
  assert.equal(offen(beleg(1, 'netflix', '2026-12-17T09:00:00Z')), '2026-12-17')
  assert.equal(offen(beleg(1, 'netflix', '2026-08-01'), beleg(1, 'netflix', '2026-12-19')), undefined, 'die jüngste entscheidet')
  assert.equal(offen(beleg(1, 'netflix', '2026-12-19'), beleg(1, 'netflix', '2026-08-01')), undefined)
  assert.equal(offen(beleg(1, 'netflix', '2026-08-01', { dub: false, nachgemessenAm: '2026-12-19' })), undefined, 'Nachmessung')
  assert.equal(offen(beleg(1, 'netflix', '2026-08-01'), beleg(1, 'netflix', '2026-12-19', { available: false })), undefined, 'nicht verfügbar ist eine Messung')
  assert.equal(offen(beleg(1, 'netflix', '2026-08-01'), beleg(1, 'netflix', '2026-12-19', { dubRanges: [{ from: 1, to: 1, dub: true }] })), undefined)
  assert.equal(offen(beleg(1, 'netflix', '2026-08-01'), beleg(1, 'netflix', '2026-12-19', { dubRanges: [] })), '2026-08-01', 'leere Bereiche sagen nichts')
  assert.equal(offen(beleg(1, 'primevideo', '2026-08-01')), undefined)
  assert.equal(offen(beleg(2, 'netflix', '2026-08-01')), undefined)
}

// ---- Kennzeichnen ----
const weg = (platform: PlatformId, extra: Partial<StreamLink> = {}): StreamLink => ({ platform, url: `https://example.org/${platform}`, dub: true, zugang: 'abo', ...extra })
const ranges = [{ from: 24, to: 24, dub: true }]
{
  const titel = { id: 100182, streams: [weg('netflix', { dubRanges: ranges, dubBeleg: 'hand@2026-08-22' }), weg('netflix', { dubBeleg: 'katalog@2026-12-18', dubRanges: ranges }), weg('netflix', { dub: false, dubRanges: ranges }), weg('crunchyroll', { dubRanges: ranges })] } as unknown as Title
  const releases = [release(100182, 'netflix', '2026-12-18'), release(100182, 'netflix', '2021-07-01'), release(100182, 'crunchyroll', '2026-12-18'), release(5, 'netflix', '2026-12-18')]
  const events = releases.map((r) => ({ releaseSlug: r.slug })) as ReleaseEvent[]
  const offen = vorRueckkehrGemessen(GESCHICHTEN, [], BELEGE, HEUTE)
  assert.equal(kennzeichneNachzumessen({ releases, events, titles: new Map([[100182, titel]]) }, offen), 1)
  const [alt, katalog, nein, cr] = titel.streams
  assert.deepEqual([alt!.dubRanges, alt!.nachzumessen, alt!.gemeldet, alt!.dub], [undefined, true, 'Anime2You', true])
  assert.deepEqual([katalog!.dubRanges, katalog!.nachzumessen], [ranges, undefined], 'Beleg seit der Rückkehr bleibt')
  assert.deepEqual([nein!.dubRanges, nein!.nachzumessen], [ranges, undefined], 'ein Nein nennt ohnehin keinen Haken')
  assert.equal(cr!.nachzumessen, undefined)
  assert.deepEqual(releases.map((r) => r.gemeldet), ['Anime2You', undefined, undefined, undefined])
  assert.deepEqual(events.map((x) => x.gemeldet), ['Anime2You', undefined, undefined, undefined])

  /* Ohne Magazin als Quelle: keine Folgenangabe, aber auch kein „laut“. */
  const still = { id: 1, streams: [weg('netflix', { dubRanges: ranges })] } as unknown as Title
  const r2 = [release(1, 'netflix', '2026-12-18')]
  kennzeichneNachzumessen({ releases: r2, events: [], titles: new Map([[1, still]]) }, new Map([['1|netflix', { titleId: 1, platform: 'netflix', am: '2026-12-18', gemessen: '2026-08-01' }]]))
  assert.deepEqual([still.streams[0]!.nachzumessen, still.streams[0]!.gemeldet, r2[0]!.gemeldet], [true, undefined, undefined])
}

// ---- die Seite behauptet weder „nur Folge 24“ noch „alle“ ----
const t = (key: string, werte: Record<string, unknown> = {}) => `${key}:${Object.values(werte).join(',')}`
const titel = (streams: StreamLink[]) => ({ id: 1, slug: 't1', format: 'TV', episodes: 24, jpYear: 2018, jpEnd: '2019-01-01', dubConfidence: 'high', genres: [], keywords: [], streams }) as unknown as Title
const antwortVon = (streams: StreamLink[]) => berechneAntwort({ title: titel(streams), releases: [], today: HEUTE, jetzt: new Date('2026-12-24T11:00:00Z') })!
{
  const angabe = (s: StreamLink) => folgenAuskunft({ releases: [], title: titel([s]), t, releaseJePlattform: new Map(), today: HEUTE })(s)
  assert.notEqual(angabe(weg('netflix', { dubRanges: ranges })), '', 'Gegenprobe: ohne Kennzeichen nennt der Weg eine Zahl')
  assert.equal(angabe(weg('netflix', { nachzumessen: true })), '')

  assert.equal(antwortVon([weg('netflix')]).art, 'fertig', 'Gegenprobe: ohne Kennzeichen „alle“')
  const nur = antwortVon([weg('netflix', { nachzumessen: true, gemeldet: 'Anime2You' })])
  assert.equal(nur.art, 'teilweise')
  assert.ok(nur.art === 'teilweise')
  assert.deepEqual([nur.raus, nur.zurueck], [undefined, 'Anime2You'])
  assert.equal(teilweiseHaupt(nur, t), 'antwort.zurueckUngemessen:Anime2You')
  assert.equal(teilweiseNeben(nur, t), '')
  /* Ein zweiter, gültiger Weg entscheidet allein. */
  const mit = antwortVon([weg('netflix', { nachzumessen: true, gemeldet: 'Anime2You' }), weg('crunchyroll', { dubRanges: [{ from: 1, to: 23, dub: true }] })])
  assert.ok(mit.art === 'teilweise' || mit.art === 'fertig')
  assert.equal(mit.art === 'teilweise' ? mit.zurueck : undefined, undefined)
  assert.equal(antwortVon([weg('netflix', { nachzumessen: true, gemeldet: 'Anime2You' }), weg('adn')]).art, 'fertig')
  assert.equal(antwortVon([weg('netflix', { nachzumessen: true })]).art, 'fertig', 'ohne Magazin kein eigener Satz')
  const zwei = antwortVon([weg('netflix', { nachzumessen: true }), weg('primevideo', { nachzumessen: true, gemeldet: 'Anime2You' })])
  assert.equal(zwei.art === 'teilweise' ? zwei.zurueck : undefined, 'Anime2You', 'der Weg mit Magazin zählt')
}

// ---- Prüfliste ----
const URL_R = 'https://example.org/100182'
assert.deepEqual(
  vorRueckkehr(GESCHICHTEN, [release(100182, 'netflix', '2026-12-18'), release(100182, 'primevideo', '2026-12-18', { platformUrl: 'https://example.org/prime' })], BELEGE as never, 'netflix', HEUTE).get(100182),
  { ungemessen: { rueckkehr: '2026-12-18', am: '2026-08-22' }, seit: '2026-12-18', url: URL_R },
)
assert.deepEqual([...vorRueckkehr(GESCHICHTEN, [], BELEGE as never, 'netflix', HEUTE).keys()], [100182])
assert.deepEqual([...vorRueckkehr(GESCHICHTEN, [], BELEGE as never, 'primevideo', HEUTE).keys()], [9181])
assert.equal('url' in vorRueckkehr(GESCHICHTEN, [], BELEGE as never, 'netflix', HEUTE).get(100182)!, false)
assert.equal(ungemessenHinweis({ rueckkehr: '2026-12-18', am: '2026-08-22' }), 'Zurück seit 2026-12-18, die letzte Messung ist vom 2026-08-22 — bitte alle Folgen neu melden')
assert.equal(verdachtHinweis({ ungemessen: { rueckkehr: '2026-12-18', am: '2026-08-22' } }), ungemessenHinweis({ rueckkehr: '2026-12-18', am: '2026-08-22' }))

const heute = todayIso() // uhr-echt: verdachtsfaelle und ladeWiedervorlageSeit lesen selbst den heutigen Tag
function welt<T>(checkedAt: string, lies: (wurzel: string) => T): T {
  const wurzel = mkdtempSync(join(tmpdir(), 'rueckkehr-'))
  const schreibe = (pfad: string, inhalt: unknown) => {
    mkdirSync(join(wurzel, pfad, '..'), { recursive: true })
    writeFileSync(join(wurzel, pfad), JSON.stringify(inhalt))
  }
  try {
    schreibe('public/data/titles.json', [])
    schreibe('public/data/releases.json', [])
    schreibe('public/data/geschichte.json', { 100182: [e('rueckkehr', addDays(heute, -6), 'netflix')] })
    schreibe('data/dub-confirmed.yaml', [beleg(100182, 'netflix', checkedAt)])
    schreibe('data/pruefliste-regeln.json', { erweitert: true })
    return lies(wurzel)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}
const alt = addDays(heute, -100)
const fall = welt(alt, (w) => verdachtsfaelle(w, 'netflix').get(100182))
assert.equal(fall?.ungemessen?.rueckkehr, addDays(heute, -6))
assert.deepEqual(antwortAb(fall!), { antwortAb: addDays(heute, -6) })
assert.equal(welt(heute, (w) => verdachtsfaelle(w, 'netflix').get(100182)), undefined, 'die neue Meldung schließt')
/* Auch eine wortgleiche Meldung rückt das Datum vor. */
assert.equal(welt(alt, (w) => ladeWiedervorlageSeit(join(w, 'data')).get('100182|netflix')), addDays(heute, -6))

console.log('rueckkehr-nachmessen: ok')
