/**
 * Zusicherung: **Der YouTube-Sammler holt den Befund auch für Handwege ohne Befund** (N-417, Folge aus N-407: Infamomo 10019036
 * stand in keiner Kandidatenliste, weil der Bau Handwege ohne Befund vor titles.json verwirft und der Sammler nur titles.json las).
 * Der Befund bleibt Kanal und Tonangabe aus dem Abruf; geprüft wird nur, wen der Abruf betrifft. Reine Funktion plus Lauf des
 * Handleser gegen eine Kulisse (`AK_ROOT`), je zwei Glieder je Rolle.
 */
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const kulisse = mkdtempSync(join(tmpdir(), 'youtube-kandidaten-'))
process.env.AK_ROOT = kulisse
const fehler: string[] = []
let pruefungen = 0
const erwarte = (name: string, ist: unknown, soll: unknown) => {
  pruefungen++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}
const yt = (id: string) => `https://www.youtube.com/watch?v=${id}`

try {
  mkdirSync(join(kulisse, 'data'), { recursive: true })
  writeFileSync(
    join(kulisse, 'data', 'watch-links.yaml'),
    [
      '- anilistId: 21',
      '  title: Hand ohne Befund',
      '  streams:',
      '    - platform: youtube',
      `      url: ${yt('handohne001')}`,
      '- anilistId: 22',
      '  title: Hand mit Befund',
      '  streams:',
      '    - platform: youtube',
      `      url: ${yt('handbefund01')}`,
      '',
    ].join('\n'),
  )
  writeFileSync(
    join(kulisse, 'data', 'verweise-von-hand.yaml'),
    [
      '- anilistId: 23',
      '  title: Verweis ohne Befund',
      '  platform: youtube',
      `  url: ${yt('verweisohne1')}`,
      "  belegtAm: '2026-12-01'",
      '  beleg: Test',
      '- anilistId: 24',
      '  title: Verweis mit Befund',
      '  platform: youtube',
      `  url: ${yt('verweisbefu1')}`,
      "  belegtAm: '2026-12-01'",
      '  beleg: Test',
      '',
    ].join('\n'),
  )
  const { handYoutubeWege } = await import('./lib/hand-youtube.ts')
  const { youtubeKandidaten } = await import('./lib/youtube-kandidaten.ts')

  const hand = handYoutubeWege()
  erwarte('handYoutubeWege: vier Wege mit Kennung aus beiden Dateien', hand, [
    { id: 21, url: yt('handohne001') },
    { id: 22, url: yt('handbefund01') },
    { id: 23, url: yt('verweisohne1') },
    { id: 24, url: yt('verweisbefu1') },
  ])

  const titel = [
    { id: 31, titleDe: 'Offen Eins', streams: [{ platform: 'youtube', url: yt('titeloffen01') }] },
    { id: 32, titleEn: 'Offen Zwei', streams: [{ platform: 'youtube', url: yt('titeloffen02') }] },
    { id: 33, titleDe: 'Mit Angabe', streams: [{ platform: 'youtube', url: yt('titelmitdub1'), dub: true }] },
    { id: 34, titleDe: 'Mit Angabe nein', streams: [{ platform: 'youtube', url: yt('titelmitdub2'), dub: false }] },
    { id: 35, titleDe: 'Kein YouTube', streams: [{ platform: 'primevideo', url: 'https://www.amazon.de/dp/B000000035' }] },
    // Dublette: derselbe Weg steht in titles.json offen und in den Handdateien (21).
    { id: 21, titleDe: 'Hand ohne Befund', streams: [{ platform: 'youtube', url: yt('handohne001') }] },
  ]
  const bestand = { [yt('handbefund01')]: { kanal: 'X' }, [yt('verweisbefu1')]: { kanal: 'Y' } }
  const kand = youtubeKandidaten(titel, hand, bestand)
  erwarte('Kandidaten: titles.json wie bisher, dann Handwege ohne Befund; Dublette nur einmal', kand.map((k) => k.url), [
    yt('titeloffen01'),
    yt('titeloffen02'),
    yt('handohne001'),
    yt('verweisohne1'),
  ])
  erwarte('Kandidat aus titles.json trägt Kennung und Titel', kand.slice(0, 2).map((k) => [k.id, k.titel]), [
    [31, 'Offen Eins'],
    [32, 'Offen Zwei'],
  ])
  erwarte('Dublette bleibt der Eintrag aus titles.json (Titelname)', kand.find((k) => k.url === yt('handohne001')), {
    id: 21,
    titel: 'Hand ohne Befund',
    url: yt('handohne001'),
  })
  erwarte('Handweg ohne Befund: Kennung aus der Handdatei, Name aus titles.json oder Kennung', kand.slice(3).map((k) => [k.id, k.titel]), [[23, '23']])
  erwarte('Handweg mit Befund (Watch-Links und Verweise) wird nicht Kandidat', kand.some((k) => [yt('handbefund01'), yt('verweisbefu1')].includes(k.url)), false)
  erwarte('titles.json-Weg mit Angabe (dub true, dub false) bleibt draußen', kand.some((k) => k.id === 33 || k.id === 34), false)
  erwarte('Ohne Handwege und ohne Befund: nur die zwei offenen titles.json-Wege', youtubeKandidaten(titel.slice(0, 5), [], {}).length, 2)
  erwarte('Alle Handwege ohne Befund und ohne titles.json: beide Handwege', youtubeKandidaten([], [hand[0], hand[2]], {}).map((k) => k.id), [21, 23])
  erwarte('Dieselbe Adresse zweimal in den Handdateien: einmal', youtubeKandidaten([], [hand[0], hand[0]], {}).length, 1)

  // Verdrahtung: der Sammler fragt mit den Handwegen und dem Bestand, nicht mehr nur mit titles.json.
  const sammler = readFileSync(join(process.cwd(), 'pipeline', 'check-youtube.mjs'), 'utf8')
  erwarte('check-youtube.mjs ruft youtubeKandidaten mit Handwegen und Bestand', sammler.includes('youtubeKandidaten(liste, handYoutubeWege(), bestand)'), true)
  erwarte('check-youtube.mjs sammelt nicht mehr selbst aus titles.json', /const offen = \[\]/.test(sammler), false)
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}
if (fehler.length) {
  console.error(`FEHL check-youtube-kandidaten:\n  ${fehler.join('\n  ')}`)
  process.exit(1)
}
console.log(`check-youtube-kandidaten: ${pruefungen} Prüfungen ok.`)
