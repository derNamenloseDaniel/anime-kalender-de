/**
 * N-385 (14.12.2026): Ein vorhandener Weg ohne Adresse (`url: ''`) bekommt sie aus dem JustWatch-Abruf, wenn sie eindeutig ist
 * `pipeline/bau/11-2-8-weg-adresse-aus-jw.ts`. Fixtures: zwei Kanäle, zwei Staffeln, Mehrdeutigkeit, Handverweis; dazu ein Lauf der echten
 * Runde (`schliesseWegeAb`) im Kindprozess mit Wegwerf-`AK_ROOT`, der die Verdrahtung belegt.
 *
 * Aufruf: `npx tsx pipeline/check-weg-adresse-aus-jw.ts`
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import type { StreamLink, Title } from '../shared/types.ts'
import { adresseZeile, fuelleWegAdressen } from './bau/11-2-8-weg-adresse-aus-jw.ts'
import type { JwEintrag } from './bau/11-2-2-wege-ohne-weg.ts'

const AMAZON = (gti: string) => `https://watch.amazon.de/detail?gti=amzn1.dv.gti.${gti}`
const angebot = (anbieter: string, url: string, art = 'FLATRATE') => ({ anbieter, art, audio: ['de', 'ja'], url })
const leer = (kanal: string | undefined, extra: Partial<StreamLink> = {}): StreamLink => ({ platform: 'primevideo', url: '', ...(kanal ? { kanal } : {}), ...extra }) as StreamLink
const titel = (id: number, streams: StreamLink[], extra: Record<string, unknown> = {}) => ({ id, streams, keywords: [], genres: [], ...extra }) as unknown as Title

/** Kindprozess: der echte Abschluss der Wege (`schliesseWegeAb`) liest `data/justwatch-audio.json` und `data/verweise-von-hand.yaml` aus der Wegwerf-Wurzel. */
async function kind(): Promise<void> {
  const { schliesseWegeAb } = await import('./bau/11-wege-abschluss.ts')
  const anime = (id: number, streams: StreamLink[]) => titel(id, streams, { titleRomaji: `Erfunden ${id}`, jpYear: 2024, watchLinks: [] })
  const titles = new Map([
    [1, anime(1, [leer('Crunchyroll', { herkunft: 'termin' })])],
    [2, anime(2, [leer('Crunchyroll', { herkunft: 'termin' })])],
    [3, anime(3, [{ platform: 'aniverse', url: '', dub: true, dubBeleg: 'hand@2026-12-06' } as StreamLink])],
  ])
  schliesseWegeAb({
    titles,
    anisearch: {},
    releases: [],
    zugangJeAdresse: new Map(),
    tmdbMehrdeutig: new Set(),
    toteAdressen: new Set(),
    linkBefunde: {},
    verweiseEntfernt: [],
    crAdresseZu: () => undefined,
    beantworteteSuchen: new Set(),
    suchOffen: [],
    alleChecks: [],
    lautPruefungTot: () => false,
    checksJePlattform: new Map(),
    belegFuer: () => undefined,
  } as never)
  console.log(JSON.stringify([...titles.values()].map((t) => [t.id, t.streams.map((s) => [s.url, s.dub ?? null])])))
  const { handVerweisSchluessel } = await import('./lib/verweise-von-hand.ts')
  console.log(`HAND ${JSON.stringify([...handVerweisSchluessel()])}`)
}

let fehler = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const lauf = (titles: Title[], jw: Record<string, JwEintrag>, hand: string[] = [], istTot: (u: string) => boolean = () => false) =>
  fuelleWegAdressen({ titles: new Map(titles.map((t) => [t.id, t])), jw, tmdbMehrdeutig: new Set(), istTot, handVerweise: new Set(hand) })
const urls = (t: Title) => t.streams.map((s) => s.url)

function kanaele(): void {
  const cr = angebot('Crunchyroll Amazon Channel', AMAZON('cr-kanal'))
  const av = angebot('Aniverse Amazon Channel', AMAZON('av-kanal'))
  const e = { angebote: [angebot('Crunchyroll', 'https://www.crunchyroll.com/watch/X'), cr, av] }
  const a = titel(11, [leer('Crunchyroll', { dub: true, dubRanges: [{ from: 1, to: 6, dub: true }] })])
  const b = titel(12, [leer('aniverse')])
  const b2 = titel(13, [leer('Aniverse')])
  const bilanz = lauf([a, b, b2], { 11: e, 12: e, 13: e })
  pruefe('Kanal Crunchyroll: Adresse des Crunchyroll-Amazon-Kanals, nicht die des Aniverse-Kanals', urls(a)[0] === AMAZON('cr-kanal'), urls(a))
  pruefe('Kanal aniverse: Adresse des Aniverse-Kanals', urls(b)[0] === AMAZON('av-kanal'), urls(b))
  pruefe('Kanalname gilt ohne Groß-/Kleinschreibung', urls(b2)[0] === AMAZON('av-kanal'), urls(b2))
  pruefe('Ton bleibt, wie er war (dub, dubRanges)', a.streams[0]!.dub === true && a.streams[0]!.dubRanges?.[0]?.to === 6, a.streams)
  pruefe('Bilanz nennt die drei gefüllten Titel', bilanz.gefuellt.join(',') === '11,12,13', bilanz)

  const nurKauf = titel(14, [leer('Crunchyroll')])
  const keinKanal = titel(15, [leer('ADN')])
  const eigene = titel(16, [leer(undefined)])
  const b3 = lauf([nurKauf, keinKanal, eigene], {
    14: { angebote: [angebot('Amazon Video', AMAZON('kauf'), 'BUY'), angebot('Crunchyroll Amazon Channel', AMAZON('miete'), 'RENT')] },
    15: { angebote: [cr] },
    16: { angebote: [angebot('Amazon Prime Video', AMAZON('prime')), angebot('Amazon Prime Video with Ads', AMAZON('prime'), 'ADS'), cr] },
  })
  pruefe('Kauf und Leihe geben dem Weg keine Adresse', urls(nurKauf)[0] === '', urls(nurKauf))
  pruefe('Anderer Kanal (ADN gegen Crunchyroll): keine Adresse', urls(keinKanal)[0] === '', urls(keinKanal))
  pruefe('Prime ohne Kanal: das Prime-Angebot, zwei Angebote mit derselben Adresse sind eindeutig', urls(eigene)[0] === AMAZON('prime'), urls(eigene))
  pruefe('Bilanz zählt „ohne passendes Angebot“ (zwei)', b3.keinAngebot === 2 && b3.gefuellt.length === 1, b3)

  const partner = titel(17, [leer('Crunchyroll')])
  lauf([partner], { 17: { angebote: [angebot('Crunchyroll Amazon Channel', `${AMAZON('partner')}&tag=movie0c6-21`)] } })
  pruefe('Partnerkennung wird entfernt', urls(partner)[0] === AMAZON('partner'), urls(partner))
}

function staffeln(): void {
  const jw = (): JwEintrag => ({
    jwId: 'ts1',
    angebote: [angebot('Crunchyroll Amazon Channel', AMAZON('s1'))],
    staffeln: [
      { nr: 1, folgen: 12, angebote: [angebot('Crunchyroll Amazon Channel', AMAZON('s1'))] },
      { nr: 2, folgen: 6, angebote: [angebot('Crunchyroll Amazon Channel', AMAZON('s2'))] },
    ],
  })
  const reihe = { franchiseId: 500, format: 'TV', jpYear: 2021 }
  const s1 = titel(21, [leer('Crunchyroll')], { ...reihe, episodes: 12, title: { romaji: 'Serie' } })
  const s2 = titel(22, [leer('Crunchyroll')], { ...reihe, episodes: 13, jpYear: 2026, title: { romaji: 'Serie Season 2' } })
  const b = lauf([s1, s2], { 21: jw(), 22: jw() })
  pruefe('Staffel 1 (12 Folgen, JustWatch Staffel 1 mit 12): Adresse der Staffel 1', urls(s1)[0] === AMAZON('s1'), { u: urls(s1), b })
  pruefe('Staffel 2 (laufend, JustWatch zählt erst 6 von 13): Adresse der Staffel 2', urls(s2)[0] === AMAZON('s2'), { u: urls(s2), b })

  const allein = titel(23, [leer('Crunchyroll')], { episodes: 24 })
  const allein2 = titel(24, [leer('Crunchyroll')], { episodes: 24 })
  const z = lauf([allein, allein2], { 23: jw(), 24: jw() })
  pruefe('Staffel nicht bestimmbar (zwei Staffeln bei JustWatch): nichts eingetragen', urls(allein)[0] === '' && urls(allein2)[0] === '', [urls(allein), urls(allein2)])
  pruefe('Staffelzweifel wird gezählt und mit Kennung gemeldet', z.staffelzweifel.join(',') === '23,24' && adresseZeile(z).includes('2 Staffelzweifel (23, 24)'), adresseZeile(z))

  const eine = titel(25, [leer('Crunchyroll')], { episodes: 24 })
  lauf([eine], { 25: { angebote: [angebot('Crunchyroll Amazon Channel', AMAZON('serie'))], staffeln: [{ nr: 1, folgen: 24, angebote: [] }] } })
  pruefe('Eine JustWatch-Staffel: das Angebot der Serie gilt', urls(eine)[0] === AMAZON('serie'), urls(eine))

  /* Staffel 2 von 3: eine mittlere Staffel zählt nicht als laufende; Staffel 2 mit mehr Folgen als der Titel auch nicht. */
  const stf = (nr: number, folgen: number, g: string) => ({ nr, folgen, angebote: [angebot('Crunchyroll Amazon Channel', AMAZON(g))] })
  const mitte = titel(26, [leer('Crunchyroll')], { ...reihe, franchiseId: 501, episodes: 13, jpYear: 2026, title: { romaji: 'Mitte Season 2' } })
  const mitte1 = titel(27, [], { ...reihe, franchiseId: 501, episodes: 12, title: { romaji: 'Mitte' } })
  const mehr = titel(28, [leer('Crunchyroll')], { ...reihe, franchiseId: 502, episodes: 13, jpYear: 2026, title: { romaji: 'Mehr Season 2' } })
  const mehr1 = titel(29, [], { ...reihe, franchiseId: 502, episodes: 12, title: { romaji: 'Mehr' } })
  const eintrag = (liste: ReturnType<typeof stf>[]): JwEintrag => ({ jwId: 'ts9', angebote: [], staffeln: liste })
  const zm = lauf([mitte, mitte1, mehr, mehr1], { 26: eintrag([stf(1, 12, 'm1'), stf(2, 6, 'm2'), stf(3, 4, 'm3')]), 28: eintrag([stf(1, 12, 'n1'), stf(2, 20, 'n2')]) })
  pruefe('Mittlere JustWatch-Staffel mit weniger Folgen: Zweifel, nichts eingetragen', urls(mitte)[0] === '' && zm.staffelzweifel.includes(26), { u: urls(mitte), zm })
  pruefe('JustWatch-Staffel mit mehr Folgen als der Titel: Zweifel, nichts eingetragen', urls(mehr)[0] === '' && zm.staffelzweifel.includes(28), { u: urls(mehr), zm })
}

/** N-387: Erst prüfen, ob JustWatch den Anbieter des Wegs überhaupt führt; erst dann zählt die Staffelwahl. */
function einordnung(): void {
  const stf = (nr: number, g: string, anbieter = 'Crunchyroll Amazon Channel', url = AMAZON(g)) => ({ nr, folgen: 12, angebote: [angebot(anbieter, url)] })
  const eintrag = (liste: ReturnType<typeof stf>[]): JwEintrag => ({ jwId: 'tx', angebote: [], staffeln: liste })
  const rtl = (id: number) => titel(id, [{ platform: 'rtlplus', url: '' } as StreamLink], { episodes: 24 })
  const netflix = (id: number) => titel(id, [{ platform: 'netflix', url: '' } as StreamLink], { episodes: 24 })

  /* (a) Weg ohne jedes passende Angebot bei mehreren Staffeln: ohne passendes Angebot, kein Staffelzweifel (zwei Plattformen). */
  const a1 = rtl(51)
  const a2 = netflix(52)
  const fremd = eintrag([stf(1, 'a1'), stf(2, 'a2')])
  const a = lauf([a1, a2], { 51: fremd, 52: fremd })
  pruefe('Mehrere Staffeln, JustWatch führt RTL+ nicht: ohne passendes Angebot, kein Staffelzweifel', a.keinAngebot === 2 && a.staffelzweifel.length === 0, a)
  pruefe('Mehrere Staffeln, kein Angebot der Plattform: nichts eingetragen', urls(a1)[0] === '' && urls(a2)[0] === '', [urls(a1), urls(a2)])

  /* (b) Mehrere Staffeln, nur eine trägt ein passendes Angebot: diese gilt (zwei Glieder). */
  const b1 = rtl(53)
  const b2 = netflix(54)
  const gemischt = (g: string, anbieter: string, url: string) => eintrag([stf(1, 'b1'), stf(2, g, anbieter, url), stf(3, 'b3')])
  const b = lauf([b1, b2], {
    53: gemischt('rtl', 'RTL+', 'https://plus.rtl.de/video-tv/serien/x-1'),
    54: gemischt('nf', 'Netflix', 'https://www.netflix.com/title/81000001'),
  })
  pruefe('Nur eine Staffel führt RTL+: ihre Adresse wird eingetragen', urls(b1)[0] === 'https://plus.rtl.de/video-tv/serien/x-1', { u: urls(b1), b })
  pruefe('Nur eine Staffel führt Netflix: ihre Adresse wird eingetragen', urls(b2)[0] === 'https://www.netflix.com/title/81000001', { u: urls(b2), b })
  pruefe('Gefüllt, kein Staffelzweifel', b.gefuellt.join(',') === '53,54' && b.staffelzweifel.length === 0, b)

  /* (c) Zwei Staffeln mit passendem Angebot und verschiedener Adresse bleiben Staffelzweifel (zwei Glieder). */
  const c1 = rtl(55)
  const c2 = netflix(56)
  const zwei = (anbieter: string, u1: string, u2: string) => eintrag([stf(1, 'c1', anbieter, u1), stf(2, 'c2', anbieter, u2), stf(3, 'c3')])
  const c = lauf([c1, c2], {
    55: zwei('RTL+', 'https://plus.rtl.de/video-tv/serien/y-1', 'https://plus.rtl.de/video-tv/serien/y-2'),
    56: zwei('Netflix', 'https://www.netflix.com/title/81000002', 'https://www.netflix.com/title/81000003'),
  })
  pruefe('Zwei Staffeln mit passendem Angebot: Staffelzweifel, nichts eingetragen', c.staffelzweifel.join(',') === '55,56' && urls(c1)[0] === '' && urls(c2)[0] === '', { u: [urls(c1), urls(c2)], c })
  pruefe('Logzeile nennt die Plattform der Staffelzweifel', adresseZeile(c).includes('rtlplus') && adresseZeile(c).includes('netflix'), adresseZeile(c))
}

function mehrdeutigUndHand(): void {
  const zwei = titel(31, [leer('Crunchyroll')])
  const gleich = titel(32, [leer('Crunchyroll')])
  const m = lauf([zwei, gleich], {
    31: { angebote: [angebot('Crunchyroll Amazon Channel', AMAZON('a')), angebot('Crunchyroll Amazon Channel', AMAZON('b'))] },
    32: { angebote: [angebot('Crunchyroll Amazon Channel', AMAZON('a')), angebot('Crunchyroll Amazon Channel', AMAZON('a'))] },
  })
  pruefe('Zwei verschiedene Adressen: nichts eingetragen', urls(zwei)[0] === '', urls(zwei))
  pruefe('Dieselbe Adresse zweimal ist eindeutig', urls(gleich)[0] === AMAZON('a'), urls(gleich))
  pruefe('Mehrdeutigkeit wird mit Kennung gemeldet', m.mehrdeutig.join(',') === '31' && adresseZeile(m).includes('1 mehrdeutig (31)'), adresseZeile(m))

  const e = { angebote: [angebot('Crunchyroll Amazon Channel', AMAZON('x'))] }
  const hand = titel(33, [leer('Crunchyroll')])
  const ohneHand = titel(34, [leer('Crunchyroll')])
  const h = lauf([hand, ohneHand], { 33: e, 34: e }, ['33|primevideo'])
  pruefe('Handverweis für Titel und Anbieter: die Regel trägt nichts ein', urls(hand)[0] === '' && h.hand === 1, [urls(hand), h])
  pruefe('Titel ohne Handverweis in derselben Runde bekommt die Adresse', urls(ohneHand)[0] === AMAZON('x'), urls(ohneHand))
  const andere = titel(35, [leer('Crunchyroll')])
  lauf([andere], { 35: e }, ['35|crunchyroll'])
  pruefe('Handverweis eines anderen Anbieters sperrt nicht', urls(andere)[0] === AMAZON('x'), urls(andere))
}

function sonstiges(): void {
  const e = { angebote: [angebot('Crunchyroll Amazon Channel', AMAZON('x')), angebot('Aniverse Amazon Channel', AMAZON('y'))] }
  const tot = titel(41, [leer('Crunchyroll')])
  const t = lauf([tot], { 41: e }, [], () => true)
  pruefe('Tote Adresse wird nicht eingetragen und gezählt', urls(tot)[0] === '' && t.tot === 1, t)
  const doppelt = titel(42, [{ platform: 'primevideo', url: AMAZON('x'), kanal: 'Crunchyroll' } as StreamLink, leer('Crunchyroll')])
  const d = lauf([doppelt], { 42: e })
  pruefe('Adresse steht schon bei einem anderen Weg des Titels: nicht doppelt eintragen', urls(doppelt)[1] === '' && d.doppelt === 1, d)
  const platte = titel(43, [{ platform: 'aniverse', url: '' } as StreamLink])
  lauf([platte], { 43: e })
  const nurCr = titel(48, [{ platform: 'aniverse', url: '' } as StreamLink])
  lauf([nurCr], { 48: { angebote: [angebot('Crunchyroll Amazon Channel', AMAZON('x'))] } })
  pruefe('Plattform aniverse: Adresse des Aniverse-Kanals bei Amazon (alle Aniverse-Wege im Bestand führen dorthin)', urls(platte)[0] === AMAZON('y'), urls(platte))
  pruefe('Plattform aniverse: der Crunchyroll-Kanal gibt keine Adresse', urls(nurCr)[0] === '', urls(nurCr))
  const kauf = titel(46, [leer(undefined, { zugang: 'kauf' })])
  lauf([kauf], { 46: { angebote: [angebot('Amazon Prime Video', AMAZON('prime'))] } })
  pruefe('Prime-Weg „kauf“ ohne Kanal bekommt keine Abo-Adresse', urls(kauf)[0] === '', urls(kauf))
  const cr = titel(47, [{ platform: 'crunchyroll', url: '' } as StreamLink])
  lauf([cr], { 47: { angebote: [e.angebote[0]!, angebot('Crunchyroll', 'https://www.crunchyroll.com/watch/Q')] } })
  pruefe('Weg Crunchyroll: die Adresse bei Crunchyroll, nicht die des Amazon-Kanals', urls(cr)[0] === 'https://www.crunchyroll.com/watch/Q', urls(cr))
  const hatte = titel(44, [{ platform: 'primevideo', url: AMAZON('alt'), kanal: 'Crunchyroll' } as StreamLink])
  lauf([hatte], { 44: e })
  pruefe('Ein Weg mit Adresse bleibt unberührt', urls(hatte)[0] === AMAZON('alt'), urls(hatte))
  const ohne = titel(45, [leer('Crunchyroll')])
  const o = lauf([ohne], { 45: { ohneTreffer: true, angebote: e.angebote } })
  pruefe('JustWatch ohne Treffer: nichts eingetragen, gezählt', urls(ohne)[0] === '' && o.keinAngebot === 1, o)
}

function verdrahtung(): void {
  const wurzel = mkdtempSync(join(tmpdir(), 'ak-weg-adresse-'))
  try {
    mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
    const s = (g: string) => ({ anbieter: 'Crunchyroll Amazon Channel', art: 'FLATRATE', audio: ['de'], url: AMAZON(g) })
    const av = { anbieter: 'Aniverse Amazon Channel', art: 'FLATRATE', audio: ['de'], url: AMAZON('lauf3') }
    writeFileSync(join(wurzel, 'data', 'justwatch-audio.json'), JSON.stringify({ 1: { angebote: [s('lauf1'), av] }, 2: { angebote: [s('lauf2')] }, 3: { angebote: [s('lauf4'), av] } }))
    writeFileSync(join(wurzel, 'data', 'verweise-von-hand.yaml'), '- anilistId: 2\n  platform: primevideo\n  url: https://www.amazon.de/gp/video/detail/B0TESTTEST\n')
    writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
    writeFileSync(join(wurzel, 'data', 'shop-wege-falsches-ziel.yaml'), '[]\n')
    const r = spawnSync(process.execPath, ['--import', 'tsx', fileURLToPath(import.meta.url), '--kind'], { env: { ...process.env, AK_ROOT: wurzel }, encoding: 'utf8', timeout: 120_000 })
    const zeile = r.stdout.split('\n').filter((z) => z.startsWith('[[')).pop()
    const erg = zeile ? (JSON.parse(zeile) as [number, [string, boolean | null][]][]) : undefined
    pruefe('Kindprozess lief', r.status === 0 && Boolean(erg), { status: r.status, err: r.stderr.slice(-400) })
    pruefe('Echte Runde: Prime-Weg mit Kanal ohne Adresse bekommt sie, Ton bleibt offen', erg?.[0]?.[1]?.[0]?.[0] === AMAZON('lauf1') && erg?.[0]?.[1]?.[0]?.[1] === null, erg)
    pruefe('Echte Runde: Handverweis der Datei sperrt die Regel', erg?.[1]?.[1]?.[0]?.[0] === '', erg)
    pruefe('handVerweisSchluessel nennt Titel und Plattform jedes Handverweises', r.stdout.includes('HAND ["2|primevideo"]'), r.stdout.slice(-300))
    pruefe('Echte Runde: Weg Plattform aniverse bekommt die Adresse des Aniverse-Kanals (nicht die des Crunchyroll-Kanals), Ton bleibt', erg?.[2]?.[1]?.[0]?.[0] === AMAZON('lauf3') && erg?.[2]?.[1]?.[0]?.[1] === true, erg)
  } finally {
    rmSync(wurzel, { recursive: true, force: true })
  }
}

if (process.argv[2] === '--kind') {
  await kind()
} else {
  kanaele()
  staffeln()
  einordnung()
  mehrdeutigUndHand()
  sonstiges()
  verdrahtung()
  console.log(fehler ? `\n${fehler} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
  process.exit(fehler ? 1 : 0)
}
