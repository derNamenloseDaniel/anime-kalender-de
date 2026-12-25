/**
 * Prozesstest zu `fetch-cartoons.ts`: der Abruf läuft als eigener Prozess gegen eine Kulisse (`AK_ROOT` im Temp-Ordner) mit
 * vorgetäuschtem `fetch`. Die Namen und Übersetzungen sind aus TMDB kopiert (25.12.2026), die Kennungen ab 900000 erfunden.
 * Zugesichert: nichtlateinische Originalnamen bekommen den englischen Namen und bleiben über die Suche auffindbar, und der Lauf
 * endet mit der Lücken-Stichprobe aus `main()`.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { spawnSync } from 'node:child_process'
import { alsTitel, type CartoonEintrag } from './lib/cartoons.ts'
import { tmdbNamen, type Uebersetzung } from './lib/cartoon-namen.ts'
import { ohneDoppelteSerie } from './lib/cartoon-aufnahme.ts'
import { eigeneNamen } from '../web/src/lib/eigene-namen.ts'
import { normalize } from '../web/src/lib/search.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const wurzel = mkdtempSync(join(tmpdir(), 'cartoon-lauf-'))
mkdirSync(join(wurzel, 'data'), { recursive: true })
writeFileSync(join(wurzel, 'data', 'cartoon-handliste.yaml'), 'eintraege: []\n')
const anfragen = join(wurzel, 'anfragen.log')
const stub = join(wurzel, 'stub-fetch.mjs')
writeFileSync(stub, `
import { appendFileSync } from 'node:fs'
const antwort = (daten) => ({ ok: true, json: async () => daten })
const namen = { 900001: 'Фиксики', 900002: 'Кошечки-Собачки', 900003: 'Bluey' }
const uebersetzt = {
  900001: [{ iso_639_1: 'de', iso_3166_1: 'DE', data: { name: '' } }, { iso_639_1: 'en', iso_3166_1: 'US', data: { name: 'The Fixies' } }],
  900002: [{ iso_639_1: 'en', iso_3166_1: 'US', data: { name: '' } }],
}
const serie = (id) => ({ id, name: namen[id], original_name: namen[id], first_air_date: '2011-03-24', genres: [{ id: 16, name: 'Animation' }], origin_country: ['RU'], networks: [], production_companies: [], seasons: [], images: {}, keywords: { results: [] }, 'watch/providers': { results: { DE: { flatrate: [{ provider_name: 'Netflix' }] } } } })
globalThis.fetch = async (url) => {
  const u = new URL(url)
  appendFileSync(${JSON.stringify(anfragen)}, u.pathname + '\\n')
  if (u.pathname.endsWith('/discover/tv')) {
    /* Nur die Stichprobe fragt nach Status 2 allein; der Sammler sieht diesen Titel nie. */
    if (u.searchParams.get('with_status') === '2') return antwort({ results: [{ id: 900009, name: 'Sternenmacht', original_language: 'fr' }], total_pages: 1 })
    if (u.searchParams.get('watch_region') === 'DE') return antwort({ results: [900001, 900002, 900003].map((id) => ({ id, original_language: 'ru', first_air_date: '2011-03-24' })), total_pages: 1 })
    return antwort({ results: [], total_pages: 0 })
  }
  const t = /\\/tv\\/(\\d+)\\/translations$/.exec(u.pathname)
  if (t) return antwort({ translations: uebersetzt[t[1]] ?? [] })
  const e = /\\/tv\\/(\\d+)$/.exec(u.pathname)
  return e && namen[e[1]] ? antwort(serie(Number(e[1]))) : { ok: false, status: 404, json: async () => null }
}
`)
/* Altbestand: kyrillisch gespeichert und erst viel später wieder fällig; der fehlende Originalname allein löst den Abruf aus. */
writeFileSync(join(wurzel, 'data', 'cartoons.json'), JSON.stringify({ '-900001': { id: -900001, tmdbId: 900001, titleEn: 'Фиксики', genres: ['Animation'], anbieterDe: ['Netflix'], land: [], stand: 4, geholtAm: '2999-12-31' } }))

const skript = fileURLToPath(new URL('./fetch-cartoons.ts', import.meta.url))
function lauf(): { status: number; out: string; err: string } {
  const r = spawnSync(process.execPath, ['--import', 'tsx', '--import', pathToFileURL(stub).href, skript], {
    encoding: 'utf8',
    windowsHide: true,
    timeout: 60_000,
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, AK_ROOT: wurzel, TMDB_API_KEY: 'x' },
  })
  return { status: r.status ?? -1, out: r.stdout, err: r.stderr }
}
const gespeichert = () => JSON.parse(readFileSync(join(wurzel, 'data', 'cartoons.json'), 'utf8')) as Record<string, CartoonEintrag>
const uebersetzungsAbrufe = () => readFileSync(anfragen, 'utf8').split('\n').filter((z) => z.endsWith('/translations'))
const findet = (e: CartoonEintrag, suche: string) => eigeneNamen(alsTitel(e)).some((n) => normalize(n).includes(normalize(suche)))

try {
  const eins = lauf()
  pruefe('Lauf endet mit Exit 0', eins.status === 0, eins)
  const bestand = gespeichert()
  const fixies = bestand['-900001']!
  pruefe('„Фиксики“ heißt englisch, der Originalname bleibt', fixies.titleEn === 'The Fixies' && fixies.titleNative === 'Фиксики' && !fixies.titleDe, fixies)
  pruefe('die Suche findet ihn unter beiden Namen', findet(fixies, 'фиксики') && findet(fixies, 'fixies'), eigeneNamen(alsTitel(fixies)))
  const ohne = bestand['-900002']!
  pruefe('leerer englischer Name: der Originalname bleibt stehen', ohne.titleEn === 'Кошечки-Собачки' && ohne.titleNative === 'Кошечки-Собачки', ohne)
  pruefe('und steht nicht doppelt als Originalname am Titel', alsTitel(ohne).titleNative === undefined, alsTitel(ohne))
  pruefe('lateinischer Name: unverändert, ohne Originalnamen', bestand['-900003']?.titleEn === 'Bluey' && !bestand['-900003'].titleNative, bestand['-900003'])
  pruefe('Übersetzungen nur für die beiden fremdschriftlichen', uebersetzungsAbrufe().sort().join() === '/3/tv/900001/translations,/3/tv/900002/translations', uebersetzungsAbrufe())
  pruefe('main() endet mit der Lücken-Stichprobe und nennt den fehlenden Titel', /WARNUNG: Lücken-Stichprobe: 1 .*Sternenmacht \(TMDB 900009\)/.test(eins.out + eins.err), eins)

  const zwei = lauf()
  pruefe('zweiter Lauf: keine Übersetzung wird erneut geholt', zwei.status === 0 && uebersetzungsAbrufe().length === 2, uebersetzungsAbrufe())
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
/* Randfälle der beiden Regeln direkt: Rang der englischen Fassungen, keine Antwort, Gleichstände. */
const en = (land: string, name: string): Uebersetzung => ({ iso_639_1: 'en', iso_3166_1: land, data: { name } })
const nameAus = async (u: Uebersetzung[] | null) => tmdbNamen({ id: 1, name: 'Фиксики', original_name: 'Фиксики' }, async () => u)
pruefe('englisch: US vor GB vor den übrigen', (await nameAus([en('AU', 'au'), en('GB', 'gb'), en('US', 'us')])).titleEn === 'us' && (await nameAus([en('AU', 'au'), en('GB', 'gb')])).titleEn === 'gb')
pruefe('keine Antwort: kein Originalname-Vermerk, der nächste Lauf fragt wieder', (await nameAus(null)).titleNative === undefined, await nameAus(null))
const serie = (tmdbId: number, o: Partial<CartoonEintrag> = {}) => ({ tmdbId, titleEn: 'Bautrupp', start: '2023-02-03', studios: ['A'], anbieterDe: [], ...o }) as unknown as CartoonEintrag
const bleibt = (...e: CartoonEintrag[]) => ohneDoppelteSerie(e).map((x) => x.tmdbId).join()
pruefe('doppelt: ADN-Kennung vor Stimmen', bleibt(serie(1, { stimmen: 9 }), serie(2, { adnId: 7 })) === '2', bleibt(serie(1, { stimmen: 9 }), serie(2, { adnId: 7 })))
pruefe('doppelt: ohne Stimmen entscheiden die Folgen, dann die ältere Kennung', bleibt(serie(1, { episodes: 3 }), serie(2, { episodes: 9 })) === '2' && bleibt(serie(5), serie(4)) === '4')
pruefe('doppelt: ein bloßes Jahr als Start reicht nicht', bleibt(serie(1, { start: '2023' }), serie(2, { start: '2023' })) === '1,2')

if (fehler) process.exit(1)
