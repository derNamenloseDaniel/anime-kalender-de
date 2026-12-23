/**
 * Zusicherung: **Ein Befund zu `/watch/<Kennung>` gilt nicht für einen Titel, dessen Staffel der gespeicherte Abruf ausschließt** (23.12.2026).
 * „Karakai Jozu no Takagi-san: Staffel 2“ trug `watch/GEVUZE9V9`, Folge 1 der ersten Staffel, und damit deren Deutsch.
 *
 * Geprüft: die Regel (`lib/cr-folge-staffel.ts`) und jede Stelle des Baus, die den Befund anwendet (09-4-3-3, 09-6-4, Schritt 13).
 * Aufruf: `npx tsx pipeline/check-cr-folge-staffel.ts`, läuft in `check:logic`.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'cr-folge-staffel-'))
process.env.AK_ROOT = kulisse
const fehler: string[] = []
let pruefungen = 0
const erwarte = (name: string, ist: unknown, soll: unknown) => {
  pruefungen++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}

const CR = (kennung: string) => `https://www.crunchyroll.com/watch/${kennung}`
const block = (name: string | undefined, ...guids: (string | undefined)[]) => ({ name, deutscheFolgen: guids.map((guid) => ({ guid })) })
/* Dieselbe Folge je Abruf unter anderem Namen, wie bei GEVUZE9V9; Blöcke ohne Namen oder ohne Folgen zählen nicht. */
const serien = [
  { url: 'https://www.crunchyroll.com/series/A/takagi', staffeln: [block('Nicht schon wieder, Takagi-san', 'ALT1', 'ALT2', 'ALT3'), block('TAKAGI-SAN: Season 1 (German Dub)', 'ALT1', 'ALT2', 'ALT3')] },
  { url: 'https://www.crunchyroll.com/series/B/gate', staffeln: [block('Gate 0', 'NULL1'), block('Gate Season 3', 'DRITT'), block('Gate Season 2', 'DRITT')] },
  { url: 'https://www.crunchyroll.com/series/C/leer', staffeln: [block(undefined, 'OHNENAME'), block('Leer Season 1', undefined), { name: 'Leer Season 5' }] },
  { url: 'https://www.crunchyroll.com/series/D/ohne' },
]

const weg = (url: string) => ({ platform: 'crunchyroll', url, zugang: 'abo' })
const titel = (id: number, name: string, url: string, mehr: object = {}) =>
  ({ id, slug: `folge-${id}`, titleDe: name, episodes: 12, streams: [weg(url)], ...mehr }) as unknown as Title

/** [Name, Kennung, fremd?] */
const faelle: [string, string, boolean][] = [
  ['Takagi-san: Staffel 2', 'ALT1', true],
  ['Takagi-san Season 3', 'ALT2', true],
  ['Takagi-san Season 1', 'ALT1', false],
  ['Nicht schon wieder, Takagi-san', 'ALT1', false],
  ['Takagi-san', 'ALT1', false],
  ['Gate 0', 'NULL1', false],
  ['Gate Season 2', 'DRITT', false],
  ['Gate Season 4', 'DRITT', true],
  ['Gate Season 2', 'NULL1', false],
  ['Leer Season 2', 'OHNENAME', false],
  ['Leer Season 2', 'UNBEKANNT', false],
]

try {
  mkdirSync(join(kulisse, 'data'), { recursive: true })
  const befund = (dub: boolean) => ({ herkunft: 'video', dub, titel: 'Ein Folgenname', geprueftAm: '2026-12-14' })
  const offene = { [CR('ALT1')]: befund(true), [CR('ALT2')]: befund(false), [CR('ALT3')]: befund(true), [CR('NULL1')]: befund(true), [CR('DRITT')]: befund(true) }
  writeFileSync(join(kulisse, 'data', 'ankuendigungen.yaml'), 'eintraege: []\n')
  writeFileSync(join(kulisse, 'data', 'crunchyroll-offene.json'), JSON.stringify(offene))
  writeFileSync(join(kulisse, 'data', 'crunchyroll-dub.json'), JSON.stringify({ serien }))
  for (const leer of ['kino-ankuendigungen.yaml', 'shop-wege-falsches-ziel.yaml', 'dub-confirmed.yaml', 'anisearch-ids-hand.yaml']) writeFileSync(join(kulisse, 'data', leer), '[]\n')

  const { blockNamenJeFolge, folgeAusAndererStaffel } = await import('./lib/cr-folge-staffel.ts')
  const bloecke = blockNamenJeFolge(serien)
  erwarte('Blocknamen je Folge, aus allen Abrufen', [...(bloecke.get('ALT1') ?? [])], ['Nicht schon wieder, Takagi-san', 'TAKAGI-SAN: Season 1 (German Dub)'])
  erwarte('Folge ohne Kennung und Block ohne Name fehlen', [bloecke.has('OHNENAME'), bloecke.size], [false, 5])
  for (const [name, kennung, fremd] of faelle) erwarte(`${name} an ${kennung}`, folgeAusAndererStaffel(CR(kennung), titel(1, name, CR(kennung)), bloecke), fremd)
  erwarte('Adresse mit /de/ und Namensteil', folgeAusAndererStaffel('https://www.crunchyroll.com/de/watch/ALT1/folge-eins', titel(1, 'X Season 2', ''), bloecke), true)
  erwarte('Serienadresse ist keine Folge', folgeAusAndererStaffel('https://www.crunchyroll.com/series/ALT1', titel(1, 'X Season 2', ''), bloecke), false)
  erwarte('ein zweiter Name des Titels genügt für die Staffel', folgeAusAndererStaffel(CR('DRITT'), titel(1, 'Ohne Nummer', '', { titleEn: 'Gate Season 3' }), bloecke), false)

  const stimme = (name: string, url: string, mehr: object = {}) => folgeAusAndererStaffel(url, titel(1, name, url, mehr), bloecke)
  erwarte('die Staffelnummer steht nur im zweiten Namen', stimme('Ohne Nummer', CR('ALT1'), { titleEn: 'Takagi-san Season 2' }), true)
  erwarte('ein passender Block entlastet, auch wenn ein anderer Name eine andere Staffel nennt', stimme('Nicht schon wieder, Takagi-san', CR('ALT1'), { titleEn: 'Takagi-san Season 2' }), false)
  erwarte('gleiche Nummer bei anderem Namen beweist nichts Fremdes', stimme('Anders Season 1', CR('ALT1')), false)
  erwarte('eine von mehreren Blocknummern genügt', stimme('Anders Season 2', CR('DRITT')), false)

  const frisch = () => [
    titel(960101, 'Takagi-san: Staffel 2', CR('ALT1')),
    titel(960102, 'Takagi-san Season 3', CR('ALT2')),
    titel(960103, 'Takagi-san Season 1', CR('ALT3')),
    titel(960104, 'Gate 0', CR('NULL1')),
  ]
  const urteile = (l: Title[]) => l.map((t) => t.streams[0]?.dub ?? 'offen')
  /* Staffel 2 und 3 bleiben offen (Ja wie Nein der fremden Folge), Staffel 1 und „Gate 0“ bekommen ihr Ja. */
  const soll = ['offen', 'offen', true, true]
  const crDub = { serien } as never

  const { beurteileOffeneCrVerweise } = await import('./bau/09-4-3-3-offene-verweise.ts')
  const frueh = frisch()
  beurteileOffeneCrVerweise({ crDub, titles: new Map(frueh.map((t) => [t.id, t])), verweiseEntfernt: [] })
  erwarte('09-4-3-3: fremde Folge ohne Urteil', urteile(frueh), soll)

  const { bewerteErgaenzteWegeNach } = await import('./bau/09-6-4-nachbewertung.ts')
  const { serienNachKennung } = await import('./lib/cr-nein-ueberholt.ts')
  const nach = frisch()
  bewerteErgaenzteWegeNach({ crDub, titles: new Map(nach.map((t) => [t.id, t])), belegFuer: () => undefined, crOffeneBefunde: offene, crSerienJeKennung: serienNachKennung([]), adnArchiv: { serien: new Map() } as never, adnStreamSchaerfen: () => false, verweiseEntfernt: [] })
  erwarte('09-6-4: fremde Folge ohne Urteil', urteile(nach), soll)

  /* Die Nachbarregel an derselben Zeile: ein Nein, das der jüngere Dub-Bestand widerlegt, gilt auch hier nicht. */
  const nein = { ...befund(false), seriesId: 'S1', titel: 'Season 1' }
  const juenger = { url: 'https://www.crunchyroll.com/series/S1/x', seriesId: 'S1', geprueftAm: '2026-12-20', staffeln: [{ name: 'Season 1', deutsch: 5 }] }
  const ueberholt = [titel(960107, 'Widerlegt Season 1', CR('NEINALT'))]
  bewerteErgaenzteWegeNach({ crDub, titles: new Map(ueberholt.map((t) => [t.id, t])), belegFuer: () => undefined, crOffeneBefunde: { [CR('NEINALT')]: nein }, crSerienJeKennung: serienNachKennung([juenger as never]), adnArchiv: { serien: new Map() } as never, adnStreamSchaerfen: () => false, verweiseEntfernt: [] })
  erwarte('09-6-4: überholtes Nein entfernt den Weg nicht', ueberholt.map((t) => [t.streams.length, t.streams[0]?.dub ?? 'offen']), [[1, 'offen']])

  const { uebernehmeSpaeteBefunde, befundAnSpaetenWegen } = await import('./bau/offene-befunde-spaet.ts')
  /* Ein Lauf mit genauem Befund und Befund unter anderer Schreibweise braucht die Blöcke an zwei Stellen. */
  let zweimal = 0
  const beide = [titel(960105, 'Takagi-san Season 1', CR('ALT3')), titel(960106, 'Ein Folgenname', 'https://www.crunchyroll.com/de/watch/NULL1')]
  befundAnSpaetenWegen(beide, offene, () => (zweimal++, serien))
  erwarte('beide Prüfungen lesen den Abruf zusammen einmal', zweimal, 1)

  const spaet = frisch()
  uebernehmeSpaeteBefunde(spaet)
  erwarte('Schritt 13: fremde Folge ohne Urteil', urteile(spaet), soll)
  const ohne = frisch()
  const e = befundAnSpaetenWegen(ohne, offene)
  erwarte('ohne gespeicherten Abruf beweist nichts eine fremde Staffel', [urteile(ohne), e.neinOffen], [[true, 'offen', true, true], 1])
  erwarte('die fremde Folge zählt auch nicht als offenes Nein', befundAnSpaetenWegen(frisch(), offene, () => serien).neinOffen, 0)
  let gelesen = 0
  befundAnSpaetenWegen(frisch(), offene, () => (gelesen++, serien))
  erwarte('der Abruf wird je Lauf einmal gelesen', gelesen, 1)
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}

if (fehler.length) {
  console.error(`check-cr-folge-staffel: ${fehler.length} von ${pruefungen} Prüfungen rot`)
  for (const f of fehler) console.error(`  ${f}`)
  process.exit(1)
}
console.log(`check-cr-folge-staffel: ${pruefungen} Prüfungen grün`)
