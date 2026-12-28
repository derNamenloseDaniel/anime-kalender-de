/**
 * Zusicherungen zu den von Hand eingetragenen Anbieter-Wegen (28.12.2026, YouTube-Weg zu 10019036):
 * (1) Ein Stream aus `watch-links.yaml` oder `verweise-von-hand.yaml` überlebt die Begrenzung der Titel nur bei aniSearch und der eigenen
 *     Titel, erratene Wege daneben fallen weiter, ein Nein-Handbeleg geht vor. Geprüft durch `schliesseWegeAb`, den Aufrufer im Bau.
 * (2) Am Bauende steht jeder Eintrag, der seinen Titel nicht erreicht, gezählt im Protokoll; ohne bekannten Grund als WARNUNG.
 * Alles gegen eine Kulisse (`AK_ROOT`), kein Echtdatenstand.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { StreamLink, Title } from '../shared/types.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'handwege-'))
process.env.AK_ROOT = kulisse
let verletzt = 0
function erwarte(name: string, ist: unknown, soll: unknown): void {
  if (JSON.stringify(ist) === JSON.stringify(soll)) return void console.log(`  ✓ ${name}`)
  verletzt++
  console.error(`  ✖ ${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const A = 19_900_001
const B = 19_900_002
const C = 19_900_003
const D = 19_900_004
const EIGEN = 5_900_001
const BASIS = 10_000_000
const ANILIST = 900_001
const yt = (id: string) => `https://www.youtube.com/watch?v=${id}`
const nf = (id: number) => `https://www.netflix.com/title/${id}`
const cr = (id: string) => `https://www.crunchyroll.com/de/series/${id}/probe`

const datei = (ordner: string, name: string, inhalt: string): void => {
  mkdirSync(join(kulisse, ordner), { recursive: true })
  writeFileSync(join(kulisse, ordner, name), inhalt)
}
const watchLinks = (eintraege: { id: number; links?: string[]; streams?: [string, string][] }[]): void =>
  datei(
    'data',
    'watch-links.yaml',
    JSON.stringify(
      eintraege.map((e) => ({
        anilistId: e.id,
        links: e.links?.map((url) => ({ name: 'Probeshop', url, kind: 'buy' })),
        streams: e.streams?.map(([platform, url]) => ({ platform, url })),
        sources: ['https://example.org/beleg'],
      })),
    ),
  )
const verweise = (eintraege: object[]): void => datei('data', 'verweise-von-hand.yaml', JSON.stringify(eintraege))

/** Fängt die Zeilen des Baus auf (`log` und `warn`). */
function zeilenVon(lauf: () => void): string[] {
  const zeilen: string[] = []
  const { log, warn } = console
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  console.warn = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    lauf()
  } finally {
    Object.assign(console, { log, warn })
  }
  return zeilen
}

try {
  mkdirSync(join(kulisse, 'data', 'curated'), { recursive: true })
  datei('data', 'kino-ankuendigungen.yaml', '')
  datei('data', 'shop-wege-falsches-ziel.yaml', '[]\n')
  datei('data', 'dub-confirmed.yaml', '# leer\n')
  watchLinks([
    { id: 900_009, links: ['https://shop.example.org/box'] },
    { id: A, streams: [['youtube', yt('handwegaaa1')]] },
    { id: C, streams: [['netflix', nf(903)], ['disneyplus', 'https://www.disneyplus.com/de-de/series/probe/c3']] },
    { id: EIGEN, streams: [['crunchyroll', cr('GEIGEN')]] },
  ])
  verweise([
    { anilistId: B, platform: 'netflix', url: nf(902), belegtAm: '2026-12-01' },
    { anilistId: B, platform: 'netflix' },
    { platform: 'netflix', url: nf(999) },
    { anilistId: ANILIST, platform: 'primevideo', url: 'https://www.amazon.de/dp/B0PROBE001' },
  ])

  const { schliesseWegeAb } = await import('./bau/11-wege-abschluss.ts')
  const { ladeHandwege, handwegSchluessel, handwegeOhneWirkung } = await import('./lib/handwege.ts')
  const { meldeHandwege } = await import('./bau/13-16-handwege.ts')
  type Checks = Parameters<typeof schliesseWegeAb>[0]['alleChecks']

  console.log('Lader:')
  erwarte(
    'Bezugswege und Streams beider Dateien; ohne Kennung oder Adresse zählt nichts',
    ladeHandwege().map((w) => [w.id, w.datei, w.name, w.platform]),
    [
      [900_009, 'watch-links.yaml', 'Probeshop', undefined],
      [A, 'watch-links.yaml', 'youtube', 'youtube'],
      [C, 'watch-links.yaml', 'netflix', 'netflix'],
      [C, 'watch-links.yaml', 'disneyplus', 'disneyplus'],
      [EIGEN, 'watch-links.yaml', 'crunchyroll', 'crunchyroll'],
      [B, 'verweise-von-hand.yaml', 'netflix', 'netflix'],
      [ANILIST, 'verweise-von-hand.yaml', 'primevideo', 'primevideo'],
    ],
  )

  console.log('Begrenzung (schliesseWegeAb):')
  const weg = (platform: string, url: string, rest: Partial<StreamLink> = {}) => ({ platform, url, ...rest }) as StreamLink
  const titel = (id: number, streams: StreamLink[]): [number, Title] => [id, { id, episodes: 1, jpYear: 2020, streams, keywords: [], genres: [] } as unknown as Title]
  const abschluss = (alleChecks: Checks): Map<number, Title> => {
    const titles = new Map([
      titel(A, [weg('crunchyroll', cr('GRATEN')), weg('youtube', yt('handwegaaa1'), { dub: true })]),
      titel(B, [weg('netflix', nf(902)), weg('netflix', nf(777))]),
      titel(C, [weg('netflix', nf(903)), weg('disneyplus', 'https://www.disneyplus.com/de-de/series/probe/c3')]),
      titel(D, [weg('netflix', nf(902)), weg('youtube', yt('handwegaaa1'), { dub: true })]),
      titel(BASIS, [weg('netflix', nf(6))]),
      titel(EIGEN, [weg('crunchyroll', cr('GEIGEN')), weg('netflix', nf(5))]),
      titel(ANILIST, [weg('netflix', nf(1)), weg('crunchyroll', cr('GANILIST'))]),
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
      alleChecks,
      lautPruefungTot: () => false,
      checksJePlattform: new Map(),
      belegFuer: () => undefined,
    })
    return titles
  }
  let gebaut = new Map<number, Title>()
  const nein = [{ anilistId: C, platform: 'netflix', url: nf(903), dub: false, checkedAt: '2026-12-02' }] as Checks
  zeilenVon(() => (gebaut = abschluss(nein)))
  const wege = (id: number) => gebaut.get(id)!.streams.map((s) => [s.platform, s.url, s.herkunft, s.dub])
  erwarte('watch-links: der YouTube-Weg bleibt mit seinem Urteil, der erratene Crunchyroll-Weg fällt', wege(A), [['youtube', yt('handwegaaa1'), 'handbeleg', true]])
  erwarte('verweise-von-hand: der eingetragene Netflix-Weg bleibt ohne Tonurteil, die andere Adresse fällt', wege(B), [['netflix', nf(902), 'handbeleg', undefined]])
  erwarte('Nein-Handbeleg nimmt nur die verneinte Adresse', wege(C), [['disneyplus', 'https://www.disneyplus.com/de-de/series/probe/c3', 'handbeleg', undefined]])
  erwarte('die Einträge anderer Titel tragen nichts', wege(D), [])
  erwarte('die unterste Kennung des aniSearch-Raums wird begrenzt', wege(BASIS), [])
  erwarte('ein eigener Titel behält seinen Handweg', wege(EIGEN), [['crunchyroll', cr('GEIGEN'), 'handbeleg', undefined]])
  erwarte('AniList-Titel: unberührt, ohne Herkunft', wege(ANILIST), [['netflix', nf(1), undefined, undefined], ['crunchyroll', cr('GANILIST'), undefined, undefined]])

  const hw = (id: number, url: string, platform?: string) => ({ id, datei: 'watch-links.yaml', name: platform ?? 'Probeshop', url, platform })
  erwarte(
    'ein Nein zu einer Adresse lässt die anderen desselben Anbieters stehen; Bezugswege geben keinen Schlüssel',
    [...handwegSchluessel([hw(A, nf(31), 'netflix'), hw(A, nf(32), 'netflix'), hw(A, nf(33), 'netflix'), hw(A, 'https://shop.example.org/box')], new Set([`${A}|netflix|netflix.com/title/32`]))],
    [`${A}|netflix|netflix.com/title/31`, `${A}|netflix|netflix.com/title/33`],
  )

  console.log('Einträge ohne Wirkung (handwegeOhneWirkung):')
  const lage = {
    titel: new Map<number, Title>([
      titel(1, [weg('primevideo', 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.1', { seite: 'https://www.amazon.de/dp/B0PROBE001' })]),
      titel(2, []),
      [3, { id: 3, watchLinks: [{ name: 'Probeshop', url: 'https://shop.example.org/box', kind: 'buy' }] } as unknown as Title],
      titel(4, [weg('netflix', nf(4))]),
    ]),
    hinterToggle: new Set([7]),
    nein: new Set(['2|netflix', '4|netflix|netflix.com/title/42']),
    istTot: (url: string) => url === nf(22),
  }
  const gruende = (w: ReturnType<typeof hw>[]) => handwegeOhneWirkung(w, lage).map((o) => [o.weg.id, o.grund])
  erwarte('am Titel: Adresse in `seite`, Bezugsweg und gleiche Seite in anderer Schreibweise', gruende([hw(1, 'https://www.amazon.de/dp/B0PROBE001', 'primevideo'), hw(3, 'https://shop.example.org/box'), hw(4, 'https://netflix.com/title/4?x=1', 'netflix')]), [])
  erwarte('jeder Grund einzeln, unbekannt bleibt leer', gruende([hw(7, nf(7), 'netflix'), hw(2, nf(22), 'disneyplus'), hw(2, nf(23), 'netflix'), hw(2, nf(24), 'disneyplus'), hw(2, 'https://shop.example.org/weg'), hw(8, nf(8), 'netflix'), hw(4, nf(41), 'netflix'), hw(4, nf(42), 'netflix')]), [
    [7, 'Titel ohne Synchro'],
    [2, 'Seite tot oder gesperrt'],
    [2, 'Nein-Handbeleg'],
    [2, undefined],
    [2, undefined],
    [8, undefined],
    [4, undefined],
    [4, 'Nein-Handbeleg'],
  ])

  console.log('Meldung am Bauende (meldeHandwege):')
  const bestand = (name: string, liste: object[]) => datei(join('public', 'data'), name, JSON.stringify(liste))
  datei('data', 'dub-confirmed.yaml', `- anilistId: ${C}\n  platform: netflix\n  url: ${nf(903)}\n  dub: false\n  checkedAt: '2026-12-02'\n`)
  watchLinks([
    { id: A, streams: [['youtube', yt('handwegaaa1')]] },
    { id: B, streams: [['netflix', nf(902)]] },
    { id: C, streams: [['netflix', nf(903)]] },
    { id: D, links: ['https://shop.example.org/tot', 'https://shop.example.org/tot2'] },
    { id: 900_007, streams: [['netflix', nf(907)]] },
    { id: 900_006, streams: [['netflix', nf(906)]] },
    { id: -23, links: ['https://shop.example.org/cartoon'] },
  ])
  verweise([{ anilistId: 900_008, platform: 'netflix', url: nf(908) }])
  const ohneDateien = zeilenVon(() => meldeHandwege(() => false))
  erwarte('ohne gebaute Dateien bricht nichts ab: kein Eintrag steht am Titel', ohneDateien[0]?.startsWith('[pipeline] Handwege: 0 von 9 Einträgen stehen am Titel'), true)
  bestand('titles.json', [{ id: A, streams: [weg('youtube', yt('handwegaaa1'))] }, { id: B, streams: [] }, { id: C, streams: [] }, { id: D, streams: [] }])
  bestand('cartoons.json', [{ id: -23, streams: [], watchLinks: [{ name: 'Probeshop', url: 'https://shop.example.org/cartoon', kind: 'buy' }] }])
  bestand('ohne-synchro.json', [{ id: 900_006 }, { id: 900_007 }])
  const istTot = (url: string) => url.startsWith('https://shop.example.org/tot')
  const zeilen = zeilenVon(() => meldeHandwege(istTot))
  erwarte('Zählung und Gründe mit Kennung, WARNUNG nur für die zwei ohne Grund', zeilen, [
    `[pipeline] Handwege: 2 von 9 Einträgen stehen am Titel; ohne Wirkung mit Grund: Nein-Handbeleg 1 (${C}); Seite tot oder gesperrt 2 (${D}); Titel ohne Synchro 2 (900007, 900006)`,
    `[pipeline] ⚠  WARNUNG: Handwege ohne Wirkung: 2 ohne bekannten Grund — ${B} netflix ${nf(902)} (watch-links.yaml); 900008 netflix ${nf(908)} (verweise-von-hand.yaml)`,
  ])
  watchLinks([{ id: A, streams: [['youtube', yt('handwegaaa1')]] }])
  verweise([])
  erwarte('alles am Titel: nur die Zählung', zeilenVon(() => meldeHandwege(istTot)), ['[pipeline] Handwege: 1 von 1 Einträgen stehen am Titel'])
  watchLinks([])
  erwarte('keine Handwege: keine Zeile', zeilenVon(() => meldeHandwege(istTot)), [])

  const { pruefeAufrufAnweisung } = await import('./lib/eigene-titel-verdrahtung.ts')
  erwarte('build.ts: liefereAus meldet nach dem letzten Schreiber, mit dem Tot-Urteil des Baus', pruefeAufrufAnweisung(readFileSync(new URL('./build.ts', import.meta.url), 'utf8'), 'liefereAus', 'meldeHandwege', 'rest.istTot', 'schreibeKatalogPruefliste'), [])
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}
console.log(verletzt ? `\n${verletzt} Zusicherung(en) verletzt.` : '\nAlle Zusicherungen halten.')
process.exit(verletzt ? 1 : 0)
