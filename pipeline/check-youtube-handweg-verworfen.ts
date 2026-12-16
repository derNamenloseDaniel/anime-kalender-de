/**
 * Zusicherung: **Ein YouTube-Handweg, den der Bau verwirft, steht mit Kennung und Grund im Bau-Protokoll** (N-402, Folge aus N-398:
 * Infamomo 10019036 fiel seit PR 6493 still, weil `entferneStummeYoutubeWege` jeden YouTube-Weg ohne `dub: true` verwirft).
 * Die Regel „ohne Synchro-Beleg kein Weg" bleibt; geprüft wird nur die Meldung. Lauf gegen eine Kulisse (`AK_ROOT`): Handwege aus
 * `watch-links.yaml` und `verweise-von-hand.yaml`, durch `bereinigeWege` (Verdrahtung) und direkt (Gründe, Fremdwege nur gezählt).
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'youtube-handweg-'))
process.env.AK_ROOT = kulisse
const fehler: string[] = []
let pruefungen = 0
const erwarte = (name: string, ist: unknown, soll: unknown) => {
  pruefungen++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}
const yt = (id: string) => `https://www.youtube.com/watch?v=${id}`
const DE = 'Testkanal Deutsch'

/** Fängt `console.log`/`console.warn` des Baus auf. */
function fange<T>(f: () => T): { ergebnis: T; zeilen: string[] } {
  const zeilen: string[] = []
  const log = console.log
  const warn = console.warn
  console.log = (...a: unknown[]) => void zeilen.push(a.join(' '))
  console.warn = (...a: unknown[]) => void zeilen.push(a.join(' '))
  try {
    return { ergebnis: f(), zeilen }
  } finally {
    console.log = log
    console.warn = warn
  }
}

try {
  mkdirSync(join(kulisse, 'data/curated'), { recursive: true })
  writeFileSync(join(kulisse, 'data/kino-ankuendigungen.yaml'), '[]\n')
  writeFileSync(join(kulisse, 'data/dub-confirmed.yaml'), '# leer\n')
  writeFileSync(
    join(kulisse, 'data', 'watch-links.yaml'),
    [
      '- anilistId: 1',
      '  title: Hand mit Beleg',
      '  streams:',
      '    - platform: youtube',
      `      url: ${yt('handbeleg01')}`,
      '- anilistId: 2',
      '  title: Hand ohne Beleg, Kanal gelistet',
      '  streams:',
      '    - platform: youtube',
      `      url: ${yt('handkanal01')}`,
      '- anilistId: 9',
      '  title: Hand, aber Prime',
      '  streams:',
      '    - platform: primevideo',
      `      url: https://www.amazon.de/dp/B000000009`,
      '',
    ].join('\n'),
  )
  writeFileSync(
    join(kulisse, 'data', 'verweise-von-hand.yaml'),
    [
      '- anilistId: 3',
      '  title: Verweis mit Beleg',
      '  platform: youtube',
      `  url: ${yt('verweisbel1')}`,
      "  belegtAm: '2026-12-01'",
      '  beleg: Test',
      '- anilistId: 4',
      '  title: Verweis ohne Beleg, Kanal fremd',
      '  platform: youtube',
      `  url: ${yt('verweisohn1')}`,
      "  belegtAm: '2026-12-01'",
      '  beleg: Test',
      '- anilistId: 11',
      '  title: Verweis auf Prime',
      '  platform: primevideo',
      '  url: https://www.amazon.de/dp/B000000011',
      "  belegtAm: '2026-12-01'",
      '  beleg: Test',
      '',
    ].join('\n'),
  )
  writeFileSync(join(kulisse, 'data/youtube-befunde.json'), JSON.stringify({
    [yt('handkanal01')]: { kanal: DE },
    [yt('verweisohn1')]: { kanal: 'Fremdkanal English' },
  }))
  writeFileSync(join(kulisse, 'data', 'curated', 'youtube-kanaele-deutsch.yaml'), `kanaele:\n  - name: ${DE}\n    handle: "@x"\n    begruendung: Test\n`)

  const { handYoutubeAdressen } = await import('./lib/hand-youtube.ts')
  const { ladeDeutscheKanaele } = await import('./lib/youtube-kanal-deutsch.ts')
  const { entferneStummeYoutubeWege } = await import('./bau/11-3-3-youtube-und-suche.ts')
  const { bereinigeWege } = await import('./bau/11-3-bereinigung.ts')

  const { leseVerweiseVonHand } = await import('./lib/verweise-von-hand.ts')
  erwarte('leseVerweiseVonHand: drei Einträge der Kulisse, Kennungen 3, 4, 11', leseVerweiseVonHand().map((e) => e.anilistId), [3, 4, 11])
  const hand = handYoutubeAdressen()
  erwarte('Handadressen: vier YouTube-Wege aus beiden Dateien, Prime nicht', [...hand].sort(), [yt('handbeleg01'), yt('handkanal01'), yt('verweisbel1'), yt('verweisohn1')].sort())

  const titel = (id: number, streams: object[], episodes?: number) => [id, { id, episodes, streams, jpYear: 2020 } as unknown as Title] as const
  const bau = () =>
    new Map<number, Title>([
      titel(1, [{ platform: 'youtube', url: yt('handbeleg01'), dub: true }]),
      titel(2, [{ platform: 'youtube', url: yt('handkanal01') }]),
      titel(3, [{ platform: 'youtube', url: yt('verweisbel1'), dub: true }]),
      titel(4, [{ platform: 'youtube', url: yt('verweisohn1') }]),
      titel(5, [{ platform: 'youtube', url: yt('fremdwegohn1') }]),
      titel(6, [{ platform: 'youtube', url: yt('handneinxx1'), dub: false }]),
      titel(7, [{ platform: 'youtube', url: yt('handluecke01'), dub: true, dubRanges: [{ from: 1, to: 3, dub: true }] }], 12),
      titel(8, [{ platform: 'youtube', url: yt('handbereich1'), dub: true, dubRanges: [{ from: 1, to: 12, dub: true }] }], 12),
      titel(10, [{ platform: 'youtube', url: yt('handohnebef') }]),
    ])
  const alleHand = new Set([...hand, yt('handneinxx1'), yt('handluecke01'), yt('handbereich1'), yt('handohnebef')])
  const kanaele = ladeDeutscheKanaele()
  const kanalZu = (url: string) => ({ [yt('handkanal01')]: DE, [yt('verweisohn1')]: 'Fremdkanal English' })[url]

  const titles = bau()
  const { zeilen } = fange(() => entferneStummeYoutubeWege({ titles, handAdressen: alleHand, kanalZu, deutscheKanaele: kanaele }))
  const bleibt = [...titles.values()].filter((t) => t.streams.length).map((t) => t.id)
  erwarte('Regel unverändert: nur belegte Wege bleiben (1, 3, 8)', bleibt, [1, 3, 8])
  const hws = zeilen.filter((z) => z.includes('Handweg verworfen'))
  erwarte('fünf Handwege gemeldet (2, 4, 6, 7, 10): Kennung, Adresse, Grund', hws.length, 5)
  const zeileZu = (id: number) => hws.find((z) => z.includes(`  Handweg verworfen: ${id} `)) ?? ''
  erwarte('Kennung 2: ohne Beleg, Kanal in der Liste', /2 .*handkanal01 — ohne Synchro-Beleg \(dub fehlt\) · Kanal Testkanal Deutsch steht in der Kanalliste/.test(zeileZu(2)), true)
  erwarte('Kennung 4: ohne Beleg, Kanal nicht in der Liste', /4 .*verweisohn1 — ohne Synchro-Beleg \(dub fehlt\) · Kanal Fremdkanal English steht nicht in der Kanalliste/.test(zeileZu(4)), true)
  erwarte('Kennung 6: Synchro verneint', /6 .*— Synchro verneint \(dub: false\)$/.test(zeileZu(6)), true)
  erwarte('Kennung 7: Bereiche enden vor der letzten Folge', /7 .*— Folgenbereiche enden vor der letzten Folge$/.test(zeileZu(7)), true)
  erwarte('Kennung 10: ohne Befund, Kanal unbekannt', /10 .*handohnebef — ohne Synchro-Beleg \(dub fehlt\) · Kanal unbekannt/.test(zeileZu(10)), true)
  erwarte('Zählzeile nennt fünf Handwege', zeilen.some((z) => /5 YouTube-Handwege vom Bau verworfen/.test(z)), true)
  erwarte('Fremdweg (nicht von Hand) bleibt in der Liste draußen', hws.some((z) => z.includes('fremdwegohn1')), false)
  erwarte('Gesamtzahl der entfernten Wege: sechs (2, 4, 5, 6, 7, 10)', zeilen.some((z) => z.includes('6 YouTube-Verweise entfernt')), true)

  const still = new Map<number, Title>([titel(1, [{ platform: 'youtube', url: yt('handbeleg01'), dub: true }]), titel(3, [{ platform: 'youtube', url: yt('verweisbel1'), dub: true }])])
  const leer = fange(() => entferneStummeYoutubeWege({ titles: still, handAdressen: alleHand, kanalZu, deutscheKanaele: kanaele }))
  erwarte('belegte Handwege: keine Meldung', leer.zeilen.filter((z) => z.includes('Handweg')), [])
  const einzeln = new Map<number, Title>([titel(1, [{ platform: 'youtube', url: yt('handbeleg01'), dub: true }]), titel(2, [{ platform: 'youtube', url: yt('handkanal01') }])])
  const eins = fange(() => entferneStummeYoutubeWege({ titles: einzeln, handAdressen: alleHand, kanalZu, deutscheKanaele: kanaele }))
  erwarte('ein einzelner Handweg: Zählzeile und Einzelzeile', [eins.zeilen.some((z) => /1 YouTube-Handwege vom Bau verworfen/.test(z)), eins.zeilen.some((z) => z.includes('Handweg verworfen: 2 '))], [true, true])

  // Verdrahtung: bereinigeWege reicht die Handadressen weiter (sonst bliebe die Meldung aus).
  const ueber = bau()
  const durch = fange(() =>
    bereinigeWege({
      titles: ueber,
      anisearch: {},
      istTot: () => false,
      linkBefunde: {},
      verweiseEntfernt: [],
      crAdresseZu: () => undefined,
      beantworteteSuchen: new Set(),
      suchOffen: [],
    } as never),
  )
  const imBau = durch.zeilen.filter((z) => z.includes('Handweg verworfen')).map((z) => z.replace(/^.*Handweg verworfen: (\d+) .*$/, '$1'))
  erwarte('durch bereinigeWege: Handwege 2 und 4 gemeldet (nur 2 und 4 stehen in den Handdateien der Kulisse)', imBau, ['2', '4'])
  erwarte('durch bereinigeWege: Kanalbefund kommt an (2: Kanal in der Liste)', durch.zeilen.some((z) => /Handweg verworfen: 2 .*Kanal Testkanal Deutsch steht in der Kanalliste/.test(z)), true)
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}
if (fehler.length) {
  console.error(`FEHL check-youtube-handweg-verworfen:\n  ${fehler.join('\n  ')}`)
  process.exit(1)
}
console.log(`check-youtube-handweg-verworfen: ${pruefungen} Prüfungen ok.`)
