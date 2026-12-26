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
      ordneCartoonsZuAnime(() => false)
    } finally {
      console.log = alt.log
      console.warn = alt.warn
    }
  }
  bauen()
  const uebrig = lies<{ id: number }[]>('public/data/cartoons.json')
  pruefe('Umzug bekannt, zwei Staffel-Kandidaten: Cartoon verlässt cartoons.json', uebrig.length === 0, uebrig)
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
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}

if (verletzt) {
  console.error(`\n${verletzt} Zusicherung(en) verletzt`)
  process.exit(1)
}
console.log('\nCartoon-Umzug im Bau: alle Zusicherungen erfüllt')
