/**
 * Verdrahtung tote TMDB-Kennungen im Bau (`lib/cartoon-aufnahme.ts` `ohneTote`): Die Leser von `data/cartoons.json` in `bau/08-news-tv.ts`
 * (Anime2You-Meldung → Termin) und `bau/cartoon-zu-anime.ts` (Anbieter des Cartoons für den Anime-Zwilling) sehen keinen Eintrag mit
 * `tmdbTot`, der nicht durch ADN belegt ist; ein ADN-belegter Eintrag bleibt. Läuft gegen einen Wegwerf-Ordner (`AK_ROOT`).
 * Aufruf: npx tsx pipeline/check-cartoon-tote-bau.ts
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

const wurzel = mkdtempSync(join(tmpdir(), 'cartoon-tote-bau-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data', 'proposals'), { recursive: true })
mkdirSync(join(wurzel, 'data', 'curated'), { recursive: true })
mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')

const eintrag = (tmdbId: number, name: string, extra: Record<string, unknown> = {}) => ({
  id: -tmdbId,
  tmdbId,
  titleEn: name,
  jahr: 2999,
  genres: ['Animation'],
  anbieterDe: ['Netflix'],
  land: ['US'],
  stand: 3,
  geholtAm: '2026-10-01',
  ...extra,
})
const meldung = (titleId: number) => ({
  articleTitle: `Meldung ${titleId}`,
  articleUrl: `https://www.anime2you.de/news/${Math.abs(titleId)}/x/`,
  publishedAt: '2026-11-01T10:00:00+01:00',
  titleId,
  category: 'termin',
  platforms: ['netflix'],
  dates: [{ iso: '2999-01-10', context: 'startet am 10. Januar 2999' }],
  dub: 'deutsch',
})

try {
  const { ergaenzeTermineAusNewsUndTv } = await import('./bau/08-news-tv.ts')
  const baue = (cartoons: Record<string, unknown>) => {
    writeFileSync(join(wurzel, 'data', 'cartoons.json'), JSON.stringify(cartoons))
    writeFileSync(join(wurzel, 'data', 'proposals', 'anime2you.json'), JSON.stringify({ proposals: [meldung(-111), meldung(-222), meldung(-333)] }))
    const releases: import('../shared/types.ts').Release[] = []
    const alt = console.log
    console.log = () => undefined
    try {
      ergaenzeTermineAusNewsUndTv({ titles: new Map(), releases } as unknown as Parameters<typeof ergaenzeTermineAusNewsUndTv>[0])
    } finally {
      console.log = alt
    }
    return new Set(releases.map((r) => r.titleId))
  }
  const ids = baue({
    '-111': eintrag(111, 'Alpha'),
    '-222': eintrag(222, 'Beta', { tmdbTot: '2026-11-11' }),
    '-333': eintrag(333, 'Gamma', { tmdbTot: '2026-11-11', adnId: 9 }),
  })
  pruefe('lebender Cartoon: Meldung wird zum Termin (Kontrolle, dass die Kulisse trägt)', ids.has(-111), [...ids])
  pruefe('tmdbTot ohne ADN: keine Meldung auf seiner Kennung', !ids.has(-222), [...ids])
  pruefe('tmdbTot mit ADN-Kennung: bleibt sichtbar, Meldung wirkt', ids.has(-333), [...ids])

  /* `ordneCartoonsZuAnime`: Anbieter des Cartoons für den Anime-Zwilling; die Cartoons -444/-555/-666 stehen nur im rohen Bestand (schon umgezogen). */
  const { ordneCartoonsZuAnime } = await import('./bau/cartoon-zu-anime.ts')
  const { alsTitel } = await import('./lib/cartoons.ts')
  const anime = (id: number) => ({ id, slug: `anime-${id}`, titleEn: `Anime ${id}`, streams: [] })
  writeFileSync(join(wurzel, 'data', 'cartoon-umzug.json'), JSON.stringify([[-444, 100], [-555, 101], [-666, 102]]))
  writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify([anime(100), anime(101), anime(102)]))
  writeFileSync(join(wurzel, 'public', 'data', 'cartoons.json'), JSON.stringify([alsTitel(eintrag(999, 'Unbeteiligt'))]))
  writeFileSync(join(wurzel, 'data', 'justwatch-audio.json'), JSON.stringify({
    100: { angebote: [{ anbieter: 'Netflix', art: 'FLATRATE', url: 'https://www.netflix.com/title/900' }] },
    102: { angebote: [{ anbieter: 'Disney Plus', art: 'FLATRATE', url: 'https://www.disneyplus.com/x' }] },
  }))
  writeFileSync(join(wurzel, 'data', 'cartoons.json'), JSON.stringify({
    '-444': eintrag(444, 'Lebend'),
    '-555': eintrag(555, 'Tot', { tmdbTot: '2026-11-11' }),
    '-666': eintrag(666, 'TotMitAdn', { tmdbTot: '2026-11-11', adnId: 9 }),
  }))
  const alt = console.log
  const altWarn = console.warn
  const warnungen: string[] = []
  console.log = () => undefined
  console.warn = (...a: unknown[]) => void warnungen.push(a.join(' '))
  try {
    ordneCartoonsZuAnime()
  } finally {
    console.log = alt
    console.warn = altWarn
  }
  pruefe('Zwilling: der Umzug mit totem Cartoon (-555→101) wird im Lauf gewarnt, die lebenden und ADN-belegten nicht', warnungen.some((w) => w.includes('-555→101')) && !warnungen.some((w) => w.includes('-444→100') || w.includes('-666→102')), warnungen)
  const titel = JSON.parse(readFileSync(join(wurzel, 'public', 'data', 'titles.json'), 'utf8')) as { id: number; streams: unknown[] }[]
  const anbieter = (id: number) => titel.find((t) => t.id === id)?.streams.length
  pruefe('Zwilling: Anbieter des lebenden Cartoons kommen an (Kontrolle)', anbieter(100) === 1, titel)
  pruefe('Zwilling: Anbieter eines tmdbTot-Cartoons ohne ADN kommen nicht an', anbieter(101) === 0, titel)
  pruefe('Zwilling: tmdbTot mit ADN-Kennung bleibt Quelle der Anbieter', anbieter(102) === 1, titel)

  /* Adresse aus JustWatch (My Daemon 10018789, Miraculous 10011124): TMDB nennt nur den Dienst, der Anime-Eintrag bei JustWatch die Seite. */
  const { adresseLautJustWatch, fehlendeAnbieter } = await import('./bau/cartoon-zu-anime.ts')
  const { adressKern, dubKey } = await import('./lib/dub-confirmed.ts')
  const NF = 'https://www.netflix.com/title/900'
  const angebot = (anbieterName: string, url?: string, art = 'FLATRATE') => ({ anbieter: anbieterName, art, url })
  const netflix = [angebot('Disney Plus', 'https://www.disneyplus.com/browse/entity-9'), angebot('Netflix', NF), angebot('Netflix Standard with Ads', NF), angebot('Apple TV Store', 'https://tv.apple.com/x', 'BUY')]
  pruefe('JustWatch-Adresse: Abo und Werbetarif zeigen auf dieselbe Seite', adresseLautJustWatch('netflix', netflix) === NF && adresseLautJustWatch('disneyplus', netflix) === 'https://www.disneyplus.com/browse/entity-9')
  pruefe('JustWatch-Adresse: zwei Seiten, keine Adresse, fremder Dienst oder keine Angebote: leer', [
    [...netflix, angebot('Netflix', `${NF}1`)], [angebot('Netflix')], [angebot('Disney Plus', 'https://www.disneyplus.com/x')], [],
  ].every((a) => adresseLautJustWatch('netflix', a) === ''))
  pruefe('JustWatch-Adresse: Kauf und Leihe zählen nicht', adresseLautJustWatch('primevideo', [angebot('Amazon Prime Video', 'https://watch.amazon.de/detail?gti=1', 'BUY'), angebot('Amazon Prime Video', 'https://watch.amazon.de/detail?gti=2', 'RENT')]) === '')
  pruefe('JustWatch-Adresse: der Crunchyroll-Kanal bei Amazon ist nicht Crunchyroll, Prime behält seine Amazon-Seite',
    adresseLautJustWatch('crunchyroll', [angebot('Crunchyroll Amazon Channel', 'https://watch.amazon.de/detail?gti=3')]) === '' && adresseLautJustWatch('primevideo', [angebot('Amazon Prime Video', 'https://watch.amazon.de/detail?gti=4')]) === 'https://watch.amazon.de/detail?gti=4')
  const quelle = (url: string) => ({ streams: [{ platform: 'netflix', url }] }) as never
  pruefe('Anbieter mit eigener Adresse behält sie, ohne nimmt er die von JustWatch',
    fehlendeAnbieter(quelle('https://www.netflix.com/title/1'), { id: 5 }, new Set(), netflix)[0]?.url === 'https://www.netflix.com/title/1' && fehlendeAnbieter(quelle(''), { id: 5 }, new Set(), netflix)[0]?.url === NF)
  pruefe('Verneint ein Handbeleg genau diese Seite, kommt der Anbieter nicht dazu', fehlendeAnbieter(quelle(''), { id: 5 }, new Set([`${dubKey(5, 'netflix')}|${adressKern(NF)}`]), netflix).length === 0)
  const streams = (id: number) => titel.find((t) => t.id === id)?.streams as { url: string }[]
  pruefe('Im Lauf: der Anime 100 trägt die Seite aus data/justwatch-audio.json, 102 (dort nur ein anderer Dienst) bleibt ohne', streams(100)[0]?.url === NF && streams(102)[0]?.url === '', titel)

  /* Ein Umzug mit totem Cartoon (Gundam SEED Destiny -339346 → 94, tmdbTot 03.12.2026) verliert die Anbieter nicht mehr stumm. */
  const { umzuegeMitTotemCartoon } = await import('./bau/cartoon-zu-anime.ts')
  const gundam = (extra: Record<string, unknown>) => ({ '-339346': eintrag(339346, 'Kidou Senshi Gundam Seed Destiny', { anbieterDe: ['Crunchyroll'], ...extra }) }) as never
  const paar: [number, number][] = [[-339346, 94]]
  pruefe('Umzug mit totem Cartoon: als Ausfall gezählt', umzuegeMitTotemCartoon(paar, gundam({ tmdbTot: '2026-12-03' })).length === 1)
  pruefe('Umzug mit lebendem oder ADN-belegtem Cartoon: kein Ausfall', umzuegeMitTotemCartoon(paar, gundam({})).length === 0 && umzuegeMitTotemCartoon(paar, gundam({ tmdbTot: '2026-12-03', adnId: 9 })).length === 0)
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nCartoon tote Kennungen im Bau: alle Zusicherungen erfüllt')
