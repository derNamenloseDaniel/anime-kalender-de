/**
 * Verdrahtung des bisherigen Umzugs im Bau (`bau/cartoon-zu-anime.ts` `ordneCartoonsZuAnime` → `findeZwillinge`, 4. Argument): Ein Cartoon, der
 * schon auf einen Anime umgezogen ist, zieht weiter dorthin, auch wenn die TMDB-Serie inzwischen zwei Staffel-Anime als Kandidaten hat.
 * Dazu der doppelte Cartoon (`SERIE_VON_HAND`): seine alte Kennung zieht auf den bleibenden um; und die Warnung für einen Cartoon, der Japan
 * nennt, aber keinen Anime trifft. Erfundene Titel (die Paare der Handliste mit ihrer Kennung), Wegwerf-Ordner über `AK_ROOT`.
 * Aufruf: npx tsx pipeline/check-cartoon-umzug-bau.ts
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

let verletzt = 0
function pruefe(name: string, ok: boolean, gefunden?: unknown): void {
  if (ok) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'cartoon-umzug-bau-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })

for (const leer of ['kino-ankuendigungen.yaml', 'anisearch-ids-hand.yaml']) writeFileSync(join(wurzel, 'data', leer), '[]\n')
const lies = <T>(pfad: string): T => JSON.parse(readFileSync(join(wurzel, pfad), 'utf8')) as T
const schreibe = (pfad: string, wert: unknown) => writeFileSync(join(wurzel, pfad), JSON.stringify(wert))

try {
  const { ordneCartoonsZuAnime, umzuegeDoppelter } = await import('./bau/cartoon-zu-anime.ts')
  const { SERIE_VON_HAND } = await import('./lib/cartoon-aufnahme.ts')
  const { HERKUNFT_GEPRUEFT } = await import('./lib/cartoon-zwilling.ts')
  const cartoon = { id: -900001, slug: 'zz-insel', tmdbId: 900001, titleEn: 'Zz Insel Probe', jpYear: 2999, episodes: 24, streams: [] }
  const staffel = (id: number, titleEn: string) => ({ id, slug: `anime-${id}`, titleEn, jpYear: 2999, episodes: 12, streams: [] })
  schreibe('public/data/cartoons.json', [cartoon])
  schreibe('public/data/titles.json', [staffel(900100, 'Zz Insel Probe'), staffel(900101, 'Zz Insel Probe 2')])
  schreibe('data/tmdb-titles.json', { 900100: { tmdbId: 900001, kind: 'tv' }, 900101: { tmdbId: 900001, kind: 'tv' } })
  schreibe('data/cartoons.json', {})
  schreibe('data/cartoon-umzug.json', [[-900001, 900100]])
  const alt = { log: console.log, warn: console.warn }
  console.log = () => undefined
  const warnungen: string[] = []
  console.warn = (...a: unknown[]) => void warnungen.push(a.join(' '))
  const bauen = () => {
    try {
      ordneCartoonsZuAnime(() => false, [])
    } finally {
      console.log = alt.log
      console.warn = alt.warn
    }
  }
  bauen()
  const uebrig = lies<{ id: number }[]>('public/data/cartoons.json')
  pruefe('Umzug bekannt, zwei Staffel-Kandidaten: Cartoon verlässt cartoons.json', uebrig.length === 0, uebrig)
  const alteSeiten = lies<[number, string][]>('data/alte-seiten.json')
  pruefe('… und seine Adresse steht im Gedächtnis, auch wenn TMDB den Eintrag später löscht', JSON.stringify(alteSeiten) === '[[-900001,"zz-insel"]]', alteSeiten)
  const umzug = lies<[number, number][]>('data/cartoon-umzug.json')
  pruefe('Umzug bleibt auf der ersten Staffel (kein zweiter Eintrag, kein Wechsel)', JSON.stringify(umzug) === '[[-900001,900100]]', umzug)

  /* Zwei Paare der Handliste: beim ersten ist der bleibende Cartoon ausgeliefert, beim zweiten nicht. */
  const [[weicht, bleibt]] = Object.entries(SERIE_VON_HAND).map(([w, b]): [number, number] => [Number(w), b]) as [[number, number]]
  const geprueft = Number(Object.keys(HERKUNFT_GEPRUEFT)[0])
  const bleibender = { ...cartoon, id: bleibt, tmdbId: -bleibt, titleEn: 'Zz Bleibt' }
  const japanisch = (id: number) => ({ ...cartoon, id, tmdbId: -id, titleEn: `Zz Fremdname ${id}` })
  schreibe('public/data/cartoons.json', [cartoon, bleibender, japanisch(-900005), japanisch(geprueft)])
  schreibe('data/cartoons.json', Object.fromEntries([-900001, -900005, geprueft].map((id) => [id, { id, tmdbId: -id, titleEn: 'Zz', genres: [], anbieterDe: [], land: ['FR', 'JP'] }])))
  console.log = () => undefined
  console.warn = (...a: unknown[]) => void warnungen.push(a.join(' '))
  warnungen.length = 0
  bauen()
  const danach = lies<[number, number][]>('data/cartoon-umzug.json')
  pruefe('Doppelter Cartoon: seine alte Kennung zieht auf den bleibenden um, das Bisherige bleibt', JSON.stringify(danach) === JSON.stringify([[-900001, 900100], [weicht, bleibt]]), danach)
  pruefe('… und der bleibende steht weiter in cartoons.json', lies<{ id: number }[]>('public/data/cartoons.json').some((c) => c.id === bleibt))
  const gemeldet = warnungen.filter((w) => w.includes('trifft aber keinen Anime')).map((w) => /Cartoon (-\d+)/.exec(w)?.[1])
  pruefe('Herkunft Japan ohne Treffer: Warnung für den neuen Fall, nicht für den geprüften und nicht für den zugeordneten', gemeldet.join() === '-900005', warnungen)
  pruefe('Doppelter noch im Bestand oder bleibender fehlt: kein Umzug', umzuegeDoppelter([{ id: -900011 }, { id: -900012 }], { [-900011]: -900012 }).length === 0 && umzuegeDoppelter([{ id: -900013 }], { [-900011]: -900012 }).length === 0)

  /* Der Weg des Cartoons kommt nach den Urteilen dazu: Gemessenes Deutsch steht trotzdem daran, sonst bleibt die Sprache offen. */
  const weg = (platform: string) => ({ platform, url: `https://example.org/${platform}`, herkunft: 'tmdb', zugang: 'unbekannt' })
  const aufbau = () => {
    schreibe('public/data/cartoons.json', [{ ...cartoon, streams: [weg('disneyplus'), weg('netflix')] }, { ...bleibender, streams: [] }])
    schreibe('data/cartoon-umzug.json', [[-900001, 900100]])
    schreibe('data/cartoons.json', {})
  }
  const still = (releases: unknown[] = []) => {
    console.log = () => undefined
    console.warn = () => undefined
    try {
      ordneCartoonsZuAnime(() => false, releases as never)
    } finally {
      console.log = alt.log
      console.warn = alt.warn
    }
  }
  const sprachen = () => lies<{ id: number; streams: { platform: string; dub?: boolean }[] }[]>('public/data/titles.json').find((t) => t.id === 900100)?.streams.map((s) => `${s.platform}:${s.dub}`).join()
  aufbau()
  schreibe('public/data/titles.json', [staffel(900100, 'Zz Insel Probe')])
  schreibe('data/urteile.json', { '900100|disneyplus|1': { urteil: 'deutsch', art: 'gemessen' }, '900100|netflix|1': { urteil: 'original', art: 'gemessen' } })
  still()
  pruefe('Übernommener Weg mit gemessenem Deutsch ist belegt, der ohne bleibt offen', sprachen() === 'disneyplus:true,netflix:undefined', sprachen())
  aufbau()
  schreibe('public/data/titles.json', [staffel(900100, 'Zz Insel Probe')])
  still([{ titleId: 900100, platform: 'disneyplus', sprache: 'offen' }])
  pruefe('… außer alle Termine des Anbieters tragen eine Sprachkennzeichnung', sprachen() === 'disneyplus:undefined,netflix:undefined', sprachen())

  /* Ein Amazon-Kanal des Cartoons (28.12.2026): Hat der Anime den Anbieter dahinter, kommt nichts dazu; sonst behält der Prime-Weg seinen Kanalnamen. */
  const kanal = { platform: 'primevideo', url: 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.1', kanal: 'RTL+ Max', zugang: 'abo' }
  const mitKanal = (streams: unknown[], wege: unknown[] = [kanal]) => {
    schreibe('public/data/cartoons.json', [{ ...cartoon, streams: wege }])
    schreibe('data/cartoon-umzug.json', [[-900001, 900100]])
    schreibe('data/cartoons.json', {})
    schreibe('public/data/titles.json', [{ ...staffel(900100, 'Zz Insel Probe'), streams }])
    still()
    return lies<{ streams: Record<string, string>[] }[]>('public/data/titles.json')[0]!.streams.map((s) => [s.platform, s.kanal, s.zugang].filter(Boolean).join(' '))
  }
  const beiRtl = mitKanal([{ platform: 'rtlplus', url: 'https://plus.rtl.de/zz' }])
  pruefe('Kanal des Anbieters, den der Anime schon hat: kein zweiter Weg', beiRtl.join() === 'rtlplus', beiRtl)
  const ohneRtl = mitKanal([{ platform: 'netflix', url: '' }])
  pruefe('Kanal eines Anbieters, der dem Anime fehlt: Prime mit Kanalname', ohneRtl.join() === 'netflix,primevideo RTL+ Max abo', ohneRtl)
  const ganz = lies<{ streams: object[] }[]>('public/data/titles.json')[0]!.streams[1]
  pruefe('… mit Adresse und Herkunft', JSON.stringify(ganz) === JSON.stringify({ platform: 'primevideo', url: kanal.url, herkunft: 'tmdb', zugang: 'abo', kanal: 'RTL+ Max' }), ganz)
  const doppelt = mitKanal([{ platform: 'netflix', url: '' }], [{ platform: 'netflix', url: '' }, { platform: 'disneyplus', url: '' }, kanal])
  pruefe('ein Anbieter, den der Anime schon hat, kommt nicht noch einmal dazu, der Kanal daneben behält seinen Namen', doppelt.join() === 'netflix,disneyplus unbekannt,primevideo RTL+ Max abo', doppelt)
  schreibe('data/justwatch-audio.json', { '-900001': { angebote: [{ anbieter: 'RTL+ Max Amazon Channel', art: 'FLATRATE', url: kanal.url }] } })
  schreibe('public/data/cartoons.json', [{ ...bleibender, streams: [] }])
  schreibe('data/cartoons.json', { '-900001': { id: -900001, tmdbId: 900001, titleEn: 'Zz Insel Probe', genres: [], anbieterDe: ['RTL+ Max Amazon Channel'], land: ['US'] } })
  schreibe('public/data/titles.json', [staffel(900100, 'Zz Insel Probe')])
  still()
  const ausRohem = lies<{ streams: Record<string, string>[] }[]>('public/data/titles.json')[0]!.streams.map((s) => [s.platform, s.kanal, s.url].join(' '))
  schreibe('data/justwatch-audio.json', {})
  schreibe('public/data/titles.json', [staffel(900100, 'Zz Insel Probe')])
  still()
  const nurTmdb = lies<{ streams: Record<string, string>[] }[]>('public/data/titles.json')[0]!.streams.map((s) => [s.platform, s.kanal, s.url].join(' '))
  pruefe('… und ohne JustWatch reicht der Name laut TMDB', nurTmdb.join() === 'primevideo RTL+ Max ', nurTmdb)
  pruefe('Cartoon nur noch im rohen Stand: sein Kanal heißt auch dann nicht RTL+ und trägt die Adresse aus JustWatch', ausRohem.join() === `primevideo RTL+ Max ${kanal.url}`, ausRohem)

  /* Der Anime ist zurückgestellt: Der Cartoon kommt nicht wieder hervor, der Umzug bleibt. */
  aufbau()
  schreibe('public/data/titles.json', [{ ...staffel(900101, 'Zz Insel Probe 2'), jpYear: 3005 }]) // wie Miraculous: die zweite Staffel passt nicht, kein Ersatzziel
  const liste = join(wurzel, 'quarantaene.json')
  writeFileSync(liste, JSON.stringify([{ titleId: 900100, pruefung: 'probe', grund: 'probe' }]))
  process.env.BAU_QUARANTAENE = liste
  still()
  delete process.env.BAU_QUARANTAENE
  const nachQ = lies<{ id: number }[]>('public/data/cartoons.json').map((c) => c.id)
  pruefe('Anime zurückgestellt: sein Cartoon bleibt weg, andere Cartoons bleiben', nachQ.join() === String(bleibt), nachQ)
  const umzugQ = lies<[number, number][]>('data/cartoon-umzug.json')
  pruefe('… und der Umzug steht unverändert', JSON.stringify(umzugQ[0]) === '[-900001,900100]' && !umzugQ.some(([c, a]) => c === -900001 && a !== 900100), umzugQ)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nCartoon-Umzug im Bau: alle Zusicherungen erfüllt')
