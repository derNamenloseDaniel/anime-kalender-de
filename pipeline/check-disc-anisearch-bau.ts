/**
 * Verdrahtung im Bau (`ergaenzeTermineAusNewsUndTv`): Ein Disc-Release mit dem Tag einer älteren Anime2You-Meldung bekommt den
 * Tag, den aniSearch später gelesen nennt (`lib/disc-anisearch-datum.ts`). Läuft gegen einen Wegwerf-Ordner (`AK_ROOT`);
 * die Tage liegen im Jahr 2999, damit die echte Uhr des Bauschritts nichts ändert.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const wurzel = mkdtempSync(join(tmpdir(), 'disc-anisearch-'))
process.env.AK_ROOT = wurzel

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✖ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const MELDUNG = 'https://www.anime2you.de/news/900005/verschoben/'
const ARTIKEL = 'https://www.anisearch.de/article/900006,dracheball-vol-1-blu-ray'

function schreibe(name: string, inhalt: unknown): void {
  writeFileSync(join(wurzel, 'data', name), JSON.stringify(inhalt))
}

async function main(): Promise<void> {
  mkdirSync(join(wurzel, 'data', 'proposals'), { recursive: true })
  writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
  writeFileSync(
    join(wurzel, 'data', 'proposals', 'anime2you.json'),
    JSON.stringify({ proposals: [{ articleTitle: 'Dracheball Vol. 1 erscheint später', articleUrl: MELDUNG, publishedAt: '2026-10-02', category: 'allgemein', platforms: [], dates: [], dub: 'unklar' }] }),
  )
  schreibe('disc-ausgaben.json', { 900005: [{ edition: 'Dracheball - Vol. 1/3 [Blu-ray]', datum: '2999-11-06', url: ARTIKEL, format: 'Blu-ray', kurz: 'Vol. 1/3' }] })
  schreibe('anisearch-artikel.json', { 900006: { ean: '4000000900005', publisher: 'Test', umfang: 'Einzelnes Vol.', fetchedAt: '2026-10-12T05:53:59.292Z' } })

  const zeilen: string[] = []
  const alt = console.log
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  const { ergaenzeTermineAusNewsUndTv } = await import('./bau/08-news-tv.ts')
  const titles = new Map([[900005, { id: 900005, franchiseId: 900005, titleEn: 'Dracheball', format: 'TV' }]])
  const releases = [
    { slug: 'dracheball-vol1', titleId: 900005, name: 'Dracheball – Vol. 1', platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2999-10-30' }, year: 2999, sources: [MELDUNG] },
  ]
  try {
    ergaenzeTermineAusNewsUndTv({ titles, releases } as unknown as Parameters<typeof ergaenzeTermineAusNewsUndTv>[0])
  } finally {
    console.log = alt
  }
  const zeile = zeilen.find((z) => z.includes('laut aniSearch'))
  pruefe('Bau: der Disc-Tag wechselt auf den aniSearch-Tag', releases[0]!.schedule.firstEpisodeDate === '2999-11-06', releases[0]!.schedule)
  pruefe('Bau: Logzeile nennt Titel, alten und neuen Tag', !!zeile && zeile.includes('Dracheball – Vol. 1 (2999-10-30 → 2999-11-06)'), zeile)

  /* Meldung nicht mehr im Vorschlagsbestand: der Lesetag kommt aus `data/quellen-historie.json` (die Releases tragen im Bau noch keine `quellen`). */
  const OHNE_MELDUNG = 'https://www.anime2you.de/news/900007/alt/'
  const historie = (g: string) => ({ 'dracheball-vol1': [{ url: OHNE_MELDUNG, name: 'anime2you.de', gesehenAm: g, sagt: '2999-10-30', stand: 'aktuell' }], 'andere-disc': [{ url: MELDUNG, name: 'anime2you.de', gesehenAm: '2026-10-20', stand: 'aktuell' }] })
  const nachBau = (g: string): string => {
    schreibe('quellen-historie.json', historie(g))
    const rs = [{ slug: 'dracheball-vol1', titleId: 900005, name: 'Dracheball – Vol. 1', platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2999-10-30' }, year: 2999, sources: [OHNE_MELDUNG] }]
    const alt2 = console.log
    console.log = () => undefined
    try {
      ergaenzeTermineAusNewsUndTv({ titles, releases: rs } as unknown as Parameters<typeof ergaenzeTermineAusNewsUndTv>[0])
    } finally {
      console.log = alt2
    }
    return rs[0]!.schedule.firstEpisodeDate
  }
  pruefe('Bau ohne bekannte Meldung: Erstsichtung vor der aniSearch-Lesung, der Tag wechselt', nachBau('2026-10-01') === '2999-11-06')
  pruefe('Bau ohne bekannte Meldung: Erstsichtung nach der aniSearch-Lesung, der Tag bleibt', nachBau('2026-10-20') === '2999-10-30')

  /* Zweiter Bau nach einem Lauf, der aniSearch schon angewendet hat (Sakamoto Days Vol. 2, 23.11.2026): die Historie führt die Meldung als überholt, der Handeintrag steht wieder auf dem alten Tag. */
  const nachAngewendetem = (): string => {
    const meldung = { url: OHNE_MELDUNG, name: 'anime2you.de', gesehenAm: '2026-10-01', sagt: '2999-10-30', stand: 'ueberholt', grund: 'Termin laut aniSearch: 2999-11-06' }
    schreibe('quellen-historie.json', { 'dracheball-vol1': [meldung, { url: ARTIKEL, name: 'anisearch.de', gesehenAm: '2026-11-23', sagt: '2999-11-06', stand: 'aktuell' }] })
    const rs = [{ slug: 'dracheball-vol1', titleId: 900005, name: 'Dracheball – Vol. 1', platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2999-10-30' }, year: 2999, sources: [OHNE_MELDUNG] }]
    const alt2 = console.log
    console.log = () => undefined
    try {
      ergaenzeTermineAusNewsUndTv({ titles, releases: rs } as unknown as Parameters<typeof ergaenzeTermineAusNewsUndTv>[0])
    } finally {
      console.log = alt2
    }
    return rs[0]!.schedule.firstEpisodeDate
  }
  pruefe('Bau nach einem Lauf, der aniSearch schon angewendet hat: der Tag bleibt der von aniSearch', nachAngewendetem() === '2999-11-06')


  pruefeGesamtausgabe(ergaenzeTermineAusNewsUndTv, titles)
  await pruefeUebersicht(ergaenzeTermineAusNewsUndTv, titles)
}

/** Café Terrace (02.01.2027): aniSearch nannte den 30.10. früher selbst und steht jetzt auf dem 04.12.; die Ausgabe trägt keine Nummer. */
function pruefeGesamtausgabe(ergaenzeTermineAusNewsUndTv: typeof import('./bau/08-news-tv.ts').ergaenzeTermineAusNewsUndTv, titles: Map<number, unknown>): void {
  schreibe('quellen-historie.json', {})
  schreibe('disc-ausgaben.json', { 900005: [{ edition: 'Dracheball - Gesamtausgabe [Blu-ray]', datum: '2999-12-04', url: ARTIKEL, format: 'Blu-ray', kurz: 'Gesamtausgabe' }] })
  schreibe('anisearch-artikel.json', { 900006: { tag: '2999-12-04', tagSeit: '2026-10-12', tageVorher: ['2999-10-30'], audio: ['Japanisch', 'Deutsch'], publisher: 'Test', fetchedAt: '2026-10-12T05:53:59.292Z' } })
  const rs = [{ slug: 'dracheball-box', titleId: 900005, name: 'Dracheball – Staffel 1', platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2999-10-30' }, year: 2999, sources: ['https://www.anime2you.de/news/900007/alt/'] }]
  const alt = console.log
  console.log = () => undefined
  try {
    ergaenzeTermineAusNewsUndTv({ titles, releases: rs } as unknown as Parameters<typeof ergaenzeTermineAusNewsUndTv>[0])
  } finally {
    console.log = alt
  }
  const tag = rs[0]!.schedule.firstEpisodeDate
  pruefe('Bau: eine Gesamtausgabe ohne Nummer folgt aniSearch auf den späteren Tag', tag === '2999-12-04', tag)
}

async function pruefeUebersicht(
  ergaenzeTermineAusNewsUndTv: typeof import('./bau/08-news-tv.ts').ergaenzeTermineAusNewsUndTv,
  titles: Map<number, unknown>,
): Promise<void> {
  /* Monatsübersicht: Vorschlag mit `discZeilen` → der geschätzte Disc-Tag im Bau ist bestätigt; die Zeile mit anderem Tag bestätigt nichts. */
  const UEBERSICHT = 'https://www.anime2you.de/news/900008/disc-neuheiten-januar-2999/'
  const zeile2 = (titel: string, datum: string) => ({ datum, titel, label: 'x', format: 'serie', medium: 'blu-ray', edition: '' })
  writeFileSync(
    join(wurzel, 'data', 'proposals', 'anime2you.json'),
    JSON.stringify({ proposals: [{ articleTitle: 'Disc-Neuheiten Januar 2999', articleUrl: UEBERSICHT, publishedAt: '2026-10-02', category: 'disc', platforms: [], dates: [], dub: 'unklar', discZeilen: [zeile2('Sternenhund – Vol. 1', '2999-01-15'), zeile2('Mondkatze – Vol. 1', '2999-01-16')] }] }),
  )
  schreibe('quellen-historie.json', {})
  const geschaetzt = (id: number, name: string) => ({ slug: name, titleId: id, name, platform: 'disc', releaseType: 'disc', schedule: { firstEpisodeDate: '2999-01-15', estimated: true }, year: 2999, sources: ['https://x.example/a'] })
  const zwei = [geschaetzt(900008, 'Sternenhund – Vol. 1'), geschaetzt(900009, 'Mondkatze – Vol. 1')]
  const alt3 = console.log
  console.log = () => undefined
  try {
    ergaenzeTermineAusNewsUndTv({ titles, releases: zwei } as unknown as Parameters<typeof ergaenzeTermineAusNewsUndTv>[0])
  } finally {
    console.log = alt3
  }
  pruefe('Bau: die Übersicht nennt den Tag → nicht mehr geschätzt, sie steht bei den Quellen', !zwei[0]!.schedule.estimated && zwei[0]!.sources.includes(UEBERSICHT), zwei[0])
  pruefe('Bau: die Übersicht nennt einen anderen Tag → bleibt geschätzt', zwei[1]!.schedule.estimated === true && !zwei[1]!.sources.includes(UEBERSICHT), zwei[1])
}

try {
  await main()
} finally {
  rmSync(wurzel, { recursive: true, force: true })
}
console.log(`Disc-Termin im Bau: ${fehler ? 'FEHLER' : 'alle Zusicherungen erfüllt'}`)
if (fehler) process.exit(1)
