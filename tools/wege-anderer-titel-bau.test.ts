/**
 * Tests für pipeline/bau/11-3-4-wege-anderer-titel.ts (`entferneWegeAndererTitel`): Black Clover Staffel 2 verliert Netflix und Pluto TV (Staffel 1),
 * behält, was keine Quelle widerlegt. Mit `--bestand` zusätzlich Vorher/Nachher über public/data/titles.json (Nachweis für den PR-Text).
 */
import { readFileSync } from 'node:fs'
import type { Release, Title } from '../shared/types.ts'
import { entferneWegeAndererTitel } from '../pipeline/bau/11-3-4-wege-anderer-titel.ts'
import { messeOffene } from './sprache-offen-inventur.ts'

let fehler = 0
function pruefe(name: string, bedingung: boolean, gefunden?: unknown): void {
  if (bedingung) return void console.log(`  ✓ ${name}`)
  fehler++
  console.error(`  ✗ ${name}${gefunden === undefined ? '' : ` — gefunden: ${JSON.stringify(gefunden)}`}`)
}

const NETFLIX = 'https://www.netflix.com/title/80238012'
const PLUTO = 'http://pluto.tv/on-demand/series/black-clover/season/1/episode/x-2017-1-1'
const AMAZON = 'https://watch.amazon.de/detail?gti=amzn1.dv.gti.b36dfcee-e024-4127-9eae-bc9ace201a9f'
const titel = (id: number, titleDe: string, extra: Record<string, unknown>) => ({ id, titleDe, format: 'TV', franchiseId: 1, streams: [], watchLinks: [], ...extra }) as unknown as Title
const bau = () =>
  new Map<number, Title>([
    [1, titel(1, 'Black Clover', { streams: [{ platform: 'netflix', url: NETFLIX, dub: true, dubBeleg: 'hand@2026-08-31', dubRanges: [{ from: 1, to: 155, dub: true }] }] })],
    [
      2,
      titel(2, 'Black Clover: Staffel 2', {
        watchLinks: [
          { name: 'Netflix', url: NETFLIX, kind: 'stream' },
          { name: 'Pluto TV', url: PLUTO, kind: 'stream' },
          { name: 'Amazon Video', url: AMAZON, kind: 'stream' },
        ],
      }),
    ],
    [3, titel(3, 'Andere Reihe: Staffel 2', { franchiseId: 9, watchLinks: [{ name: 'Pluto TV', url: PLUTO, kind: 'stream' }] })],
  ])

const t = bau()
const zaehler = entferneWegeAndererTitel(t)
const namen = (id: number) => (t.get(id)!.watchLinks ?? []).map((w) => w.name)
pruefe('Staffel 2: Netflix (Seite trägt nur Staffel 1) und Pluto (Pfad Staffel 1) entfernt, Amazon Video bleibt', JSON.stringify(namen(2)) === '["Amazon Video"]', namen(2))
pruefe('gezählt: 1 Adresse, 2 Staffel (Pluto an Black Clover Staffel 2 und an der anderen Reihe)', zaehler.adresse === 1 && zaehler.staffel === 2, zaehler)
pruefe('Staffel 1 behält sein Netflix (Verweis) und bekommt keine Wege dazu', (t.get(1)!.streams ?? []).length === 1 && namen(1).length === 0)
pruefe('Reihe ohne Geschwister: Pluto Staffel 1 an „Staffel 2“ entfällt trotzdem über den Pfad', namen(3).length === 0, namen(3))

const ohneReihe = new Map<number, Title>([[5, titel(5, 'Ohne Reihe Staffel 2', { franchiseId: undefined, watchLinks: [{ name: 'Pluto TV', url: PLUTO, kind: 'stream' }] })]])
entferneWegeAndererTitel(ohneReihe)
pruefe('Titel ohne Reihe: der Pfad Staffel 1 an „Staffel 2“ entfällt trotzdem', ohneReihe.get(5)!.watchLinks!.length === 0)

const eigenerVerweis = bau()
eigenerVerweis.get(2)!.streams = [{ platform: 'netflix', url: NETFLIX, dub: true } as never]
entferneWegeAndererTitel(eigenerVerweis)
pruefe('Titel mit eigenem Verweis auf dieselbe Seite behält den Weg', eigenerVerweis.get(2)!.watchLinks!.some((w) => w.name === 'Netflix'))

const ohneBereiche = bau()
ohneBereiche.get(1)!.streams = [{ platform: 'netflix', url: NETFLIX, dub: true, dubBeleg: 'hand@2026-08-31' } as never]
entferneWegeAndererTitel(ohneBereiche)
pruefe('Geschwister-Verweis ohne Folgenbereiche: Netflix bleibt (keine Quelle sagt, was die Seite trägt)', ohneBereiche.get(2)!.watchLinks!.some((w) => w.name === 'Netflix'))

const prime = bau()
prime.get(2)!.watchLinks!.push({ name: 'Amazon Prime (Aniverse)', url: PLUTO.replace('pluto.tv', 'prime.example'), kind: 'stream' } as never)
entferneWegeAndererTitel(prime)
pruefe('Prime-Kanal-Weg bleibt unberührt (eigener Auftrag), auch wenn der Pfad Staffel 1 nennt', prime.get(2)!.watchLinks!.some((w) => w.name === 'Amazon Prime (Aniverse)'))

const hand = bau()
const handZaehler = entferneWegeAndererTitel(hand, new Set(['pluto.tv/on-demand/series/black-clover/season/1/episode/x-2017-1-1']))
pruefe('von Hand eingetragener Weg (watch-links.yaml) bleibt, Netflix fällt', JSON.stringify(hand.get(2)!.watchLinks!.map((w) => w.name)) === '["Pluto TV","Amazon Video"]' && handZaehler.adresse === 1, hand.get(2)!.watchLinks)

if (process.argv.includes('--bestand')) {
  const daten = JSON.parse(readFileSync('public/data/titles.json', 'utf8')) as Title[] | { titles: Title[] }
  const alle = Array.isArray(daten) ? daten : daten.titles
  const releases = JSON.parse(readFileSync('public/data/releases.json', 'utf8')) as Release[]
  const vorher = messeOffene(alle, releases)
  const kopie = new Map(alle.map((x) => [x.id, structuredClone(x)]))
  const z = entferneWegeAndererTitel(kopie)
  const nachher = messeOffene([...kopie.values()], releases)
  console.log(`Vorher: ${vorher.alle} Zeilen, ${vorher.zeilen.length} offen · Nachher: ${nachher.alle} Zeilen, ${nachher.zeilen.length} offen · entfernt ${JSON.stringify(z)}`)
  const bc = nachher.zeilen.filter((x) => x.titel === 195604)
  console.log('Black Clover Staffel 2 nachher offen:', bc.map((x) => `${x.ursache} ${x.anbieter}`).join(', '))
}

if (fehler) {
  console.error(`${fehler} Fehler`)
  process.exit(1)
}
