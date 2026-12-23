/**
 * Verschiebungszeilen über den Titelnamen (`lib/disc-verschiebungen-titelname.ts`): „Digimon Adventure 02 (Komplettbox)“ trifft unsere
 * Disc „Digimon 02“, aber nur eindeutig und mit passender Zählung. Aufruf: npx tsx pipeline/check-disc-verschiebung-titelname.ts
 */
import assert from 'node:assert/strict'
import type { Release, Title } from '../shared/types.ts'
import { verschiebungenAnwenden, type Verschiebung } from './lib/disc-verschiebungen.ts'
import { titelnamenKetten, titelnamenZuordnung, zaehlungPasst } from './lib/disc-verschiebungen-titelname.ts'

const ALT = '2026-12-10'
const NEU = '2027-01-28'
const t = (id: number, titleDe: string, titleRomaji?: string, titleEn?: string) => [id, { id, titleDe, titleRomaji, titleEn } as unknown as Title] as const
const titel = new Map<number, Title>([t(900001, 'Probe 02', 'Probe Adventure 02', 'Probe Two'), t(900002, 'Nachbar'), t(900003, 'Doppel'), t(900004, 'Doppel'), t(900005, 'Serie X Staffel 2', 'Serie X')])
const disc = (name: string, titleId: number, datum = ALT, releaseType = 'disc') =>
  ({ slug: `${name}-${datum}`, titleId, name, platform: 'disc', releaseType, schedule: { firstEpisodeDate: datum }, sources: ['https://www.anisearch.de/a'] }) as unknown as Release
const zeile = (titelDerZeile: string, alt = ALT, neu = NEU): Verschiebung => ({ titel: titelDerZeile, alt, neu })

/** Läuft durch den echten Weg und gibt je Disc den Tag danach zurück. */
function tage(releases: Release[], ...zeilen: Verschiebung[]): string[] {
  verschiebungenAnwenden(releases, [{ articleUrl: 'https://www.anime2you.de/news/900009/', publishedAt: '2026-12-19', verschiebungen: zeilen }], '2026-12-23', titel)
  return releases.map((r) => r.schedule.firstEpisodeDate!)
}

let fehler = 0
function fall(name: string, ist: () => unknown, soll: unknown): void {
  try {
    assert.deepEqual(ist(), soll)
    console.log(`ok   ${name}`)
  } catch (e) {
    fehler++
    console.log(`FEHL ${name}: ${(e as Error).message}`)
  }
}

const drei = () => [disc('Nachbar', 900002), disc('Probe 02', 900001), disc('Probe 02 – Film', 900001, '2026-11-01')]
fall('Romaji-Name mit Klammer trifft die eine Disc am alten Tag', () => tage(drei(), zeile('Probe Adventure 02 (Komplettbox)')), [ALT, NEU, '2026-11-01'])
fall('englischer Name trifft ebenso', () => tage(drei(), zeile('Probe Two')), [ALT, NEU, '2026-11-01'])
fall('deutscher Name, anderer Name der Disc', () => tage([disc('Probe 02 Gesamtausgabe', 900001)], zeile('Probe 02')), [NEU])
fall('Band 1 der Zeile trifft die Disc ohne Zählung', () => tage(drei(), zeile('Probe Adventure 02 – Vol. 1 (Limited Edition)')), [ALT, NEU, '2026-11-01'])
fall('Band 2 trifft die Disc ohne Zählung nicht', () => tage(drei(), zeile('Probe Adventure 02 – Vol. 2')), [ALT, ALT, '2026-11-01'])
fall('„Vol. 9“ trifft nie „Box 9“', () => tage([disc('Probe 02 – Box 9', 900001)], zeile('Probe 02 – Vol. 9')), [ALT])
fall('andere Bandnummer trifft nicht', () => tage([disc('Probe 02 – Vol. 3', 900001)], zeile('Probe Two – Vol. 2')), [ALT])
fall('gleiche Bandnummer trifft', () => tage([disc('Probe 02 – Volume 3', 900001)], zeile('Probe Two – Vol. 3')), [NEU])
fall('am neuen oder einem anderen Tag trifft nichts', () => tage([disc('Probe 02', 900001, NEU), disc('Probe 02 X', 900001, '2026-12-11')], zeile('Probe Two')), [NEU, '2026-12-11'])
fall('zwei Discs des Titels am alten Tag: keine Zuordnung', () => tage([disc('Probe 02', 900001), disc('Probe 02 – Vol. 1', 900001)], zeile('Probe Two')), [ALT, ALT])
fall('zwei Titel gleichen Namens mit Disc am Tag: keine Zuordnung', () => tage([disc('A', 900003), disc('B', 900004)], zeile('Doppel')), [ALT, ALT])
fall('zwei Titel gleichen Namens, nur einer mit Disc am Tag', () => tage([disc('A', 900003), disc('B', 900004, '2026-11-01')], zeile('Doppel')), [NEU, '2026-11-01'])
fall('keine Disc, keine Zuordnung', () => tage([disc('Probe 02', 900001, ALT, 'batch')], zeile('Probe Two')), [ALT])
fall('führt eine Disc den Namen der Zeile selbst, gehört die Zeile ihr', () => tage([disc('Nachbar', 900001), disc('Probe Two', 900002, '2026-11-01')], zeile('Probe Two')), [ALT, '2026-11-01'])
fall('der vorhandene Weg über den Namen geht vor', () => tage([disc('Probe 02', 900001)], zeile('Probe 02', ALT, '2027-03-01'), zeile('Probe Two')), ['2027-03-01'])

const zuordnung = (discs: Release[], zeilen: string[], versorgt: Release[] = []) => {
  const nachName = new Map(zeilen.map((z) => [z, [{ alt: ALT }]]))
  const { ketten, mehrdeutig } = titelnamenZuordnung(discs, titel, nachName, new Set(versorgt), (n) => n.toLowerCase())
  return { zugeordnet: [...ketten.keys()].map((r) => r.name), mehrdeutig }
}
fall('zwei Discs am Tag: Zeile wird gemeldet', () => zuordnung([disc('A', 900001), disc('B', 900001)], ['probe two']), { zugeordnet: [], mehrdeutig: ['probe two'] })
fall('zwei Zeilen auf eine Disc: beide gemeldet', () => zuordnung([disc('A', 900001)], ['probe two', 'probe 02']), { zugeordnet: [], mehrdeutig: ['probe two', 'probe 02'] })
fall('eine Disc mit eigener Kette zählt mit, bekommt aber keine zweite', () => {
  const versorgt = disc('A', 900001)
  return zuordnung([versorgt, disc('B', 900001)], ['probe two'], [versorgt])
}, { zugeordnet: [], mehrdeutig: ['probe two'] })
fall('nur versorgte Disc: weder Zuordnung noch Meldung', () => {
  const versorgt = disc('A', 900001)
  return zuordnung([versorgt], ['probe two'], [versorgt])
}, { zugeordnet: [], mehrdeutig: [] })
fall('Staffel im Titelnamen bleibt Teil des Namens', () => zuordnung([disc('A', 900005)], ['serie x staffel 2']), { zugeordnet: [], mehrdeutig: [] })
fall('… und trifft mit derselben Staffel an der Disc', () => zuordnung([disc('A Staffel 2', 900005)], ['serie x staffel 2']).zugeordnet, ['A Staffel 2'])

const meldungen = (lauf: () => void): string[] => {
  const protokoll: string[] = []
  const log = console.log
  console.log = (...a: unknown[]) => void protokoll.push(a.join(' '))
  try {
    lauf()
  } finally {
    console.log = log
  }
  return protokoll.filter((z) => z.includes('mehrdeutig')).map((z) => z.replace(/^\[pipeline\] /, ''))
}
fall('mehrdeutige Zeilen stehen gezählt und benannt im Protokoll', () => meldungen(() => tage([disc('Probe 02', 900001), disc('Probe 02 X', 900001), disc('A', 900003), disc('B', 900004)], zeile('Probe Two'), zeile('Doppel'))), ['2 Disc-Verschiebungen über den Titelnamen mehrdeutig, nicht zugeordnet: probe two | doppel'])
fall('eine Disc mit eigener Kette wird nicht als mehrdeutig gemeldet', () => meldungen(() => tage([disc('Probe 02', 900001)], zeile('Probe 02'), zeile('Probe Two'), zeile('Probe Adventure 02'))), [])

fall('die Ketten tragen die Zeile der einen Disc', () => {
  const d = disc('A', 900001)
  return titelnamenKetten([d], titel, new Map([['probe two', [{ alt: ALT }]]]), new Set(), (n) => n.toLowerCase()).get(d)
}, [{ alt: ALT }])

fall('Zählung: Box, Staffel und Teil brauchen dieselbe Nummer in der Zeile', () => [
  zaehlungPasst('x', 'x box 1'),
  zaehlungPasst('x box 2', 'x box 2'),
  zaehlungPasst('x staffel 2', 'x season 2'),
  zaehlungPasst('x teil 2', 'x part 2'),
  zaehlungPasst('x teil 2', 'x cour 2'),
  zaehlungPasst('x vol. 1', 'x teil 2 vol. 1'),
  zaehlungPasst('x teil 2 vol. 1', 'x vol. 1'),
  zaehlungPasst('x vol. 2', 'x band 2'),
  zaehlungPasst('x', 'x'),
  zaehlungPasst('x staffel 2', 'x'),
], [false, true, true, true, true, false, false, true, true, false])

console.log(fehler ? `${fehler} Fälle rot` : 'Verschiebung über den Titelnamen: alle Fälle grün')
process.exit(fehler ? 1 : 0)
