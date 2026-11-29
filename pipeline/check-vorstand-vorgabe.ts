/**
 * Zusicherung: Zwei Bau-Stellen, die den vorigen Bestand (`public/data/titles.json`) nur als Vorgabe eines Parameters lesen, treffen ihre
 * Ladezeile (`ladeVorstand`) wirklich: Die Tests der Stellen reichen den Bestand als Parameter ein, dort läuft die Vorgabe nie.
 * Kulisse: `AK_ROOT` auf einen Temp-Ordner mit eigener `titles.json`; die Funktionen werden ohne den Parameter aufgerufen.
 * 1. `werteLinkpruefungAus` (`bau/09-2-linkpruefung.ts`): Der Bestand führte den Weg mit deutschem Ton, also bleibt er trotz 404 (Regel 2904).
 * 2. `aufgegangeneSammeltitel` (`bau/mal-teilung.ts`): Der Sammeltitel steht nur im Bestand, nicht in der Ausgabe, und gilt als aufgegangen.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Title } from '../shared/types.ts'

const kulisse = mkdtempSync(join(tmpdir(), 'vorstand-vorgabe-'))
process.env.AK_ROOT = kulisse
const fehler: string[] = []
let pruefungen = 0
const erwarte = (name: string, ist: unknown, soll: unknown) => {
  pruefungen++
  if (JSON.stringify(ist) !== JSON.stringify(soll)) fehler.push(`${name}: ${JSON.stringify(ist)} statt ${JSON.stringify(soll)}`)
}
const schreibeBestand = (titel: object[]) => writeFileSync(join(kulisse, 'public/data/titles.json'), JSON.stringify(titel))
const nf = (id: number) => `https://www.netflix.com/title/${id}`

try {
  mkdirSync(join(kulisse, 'public/data'), { recursive: true })
  mkdirSync(join(kulisse, 'data/curated'), { recursive: true })
  writeFileSync(join(kulisse, 'data/kino-ankuendigungen.yaml'), '[]\n')
  writeFileSync(join(kulisse, 'data/dub-confirmed.yaml'), '# leer\n')
  writeFileSync(join(kulisse, 'data/justwatch-audio.json'), '{}')
  /* Ruhiger Lauf: 20 Adressen, nur die des Titels tot (404), kein Massenlauf. */
  const befunde: Record<string, unknown> = { [nf(80000603)]: { status: 404, geprueftAm: '2026-11-04' } }
  for (let i = 0; i < 19; i++) befunde[nf(5000 + i)] = { status: 200, geprueftAm: '2026-11-04' }
  writeFileSync(join(kulisse, 'data/link-check.json'), JSON.stringify(befunde))
  const { werteLinkpruefungAus } = await import('./bau/09-2-linkpruefung.ts')
  const { aufgegangeneSammeltitel } = await import('./bau/mal-teilung.ts')

  /* 1. Linkprüfung ohne `vorherTitles`. */
  const wegeNach404 = () => {
    const titles = new Map<number, Title>([[1735, { id: 1735, streams: [{ platform: 'netflix', url: nf(80000603) }], entfernteStreams: [] } as unknown as Title]])
    werteLinkpruefungAus({ ytKanal: {}, ytKauf: new Set(), titles, checksJePlattform: new Map(), youtubeBefunde: {}, belegFuer: () => undefined, vonHandBelegtAm: new Map(), checks: new Map() })
    return titles.get(1735)?.streams.length
  }
  schreibeBestand([{ id: 1735, streams: [{ platform: 'netflix', url: nf(80000603), dub: true }] }])
  erwarte('Bestand führt den Weg mit deutschem Ton: bleibt trotz 404', wegeNach404(), 1)
  schreibeBestand([{ id: 1735, streams: [{ platform: 'netflix', url: nf(1), dub: true }] }])
  erwarte('Bestand führt ihn nur unter anderer Adresse: Weg geht (Gegenprobe)', wegeNach404(), 0)
  schreibeBestand([])
  erwarte('Bestand leer: Weg geht', wegeNach404(), 0)

  /* 2. Verlust-Riegel ohne `vorher`: Quellen als Parameter, der Bestand kommt aus der Kulisse. */
  const quellen = { hand: new Set<number>(), katalog: [], eintraege: { 6984: { mal: 8408, f: 1, dub: 'd' }, 6986: { mal: 8408, f: 1, dub: 'd' } } } as unknown as Parameters<typeof aufgegangeneSammeltitel>[3]
  const seiten = new Set([10_000_000 + 6984, 10_000_000 + 6986, 6746])
  schreibeBestand([{ id: 8408, malId: 8408, episodes: 2 }, { id: 6746, malId: 6746, episodes: 24 }])
  erwarte('Sammeltitel steht nur im Bestand: aufgegangen', aufgegangeneSammeltitel(seiten, new Set(), undefined, quellen), [8408])
  schreibeBestand([{ id: 6746, malId: 6746, episodes: 24 }])
  erwarte('Bestand ohne den Sammeltitel: nichts aufgegangen (Gegenprobe)', aufgegangeneSammeltitel(seiten, new Set(), undefined, quellen), [])
} finally {
  rmSync(kulisse, { recursive: true, force: true })
}

if (fehler.length) {
  for (const f of fehler) console.error(`✖ ${f}`)
  process.exit(1)
}
console.log(`✓ vorstand-vorgabe: ${pruefungen} Fälle (Linkprüfung 09-2, Verlust-Riegel mal-teilung)`)
