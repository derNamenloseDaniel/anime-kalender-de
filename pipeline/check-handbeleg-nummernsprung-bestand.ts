/**
 * Bestandswache zu `lib/handbeleg-nummernsprung.ts` (N-808): Kein Handbeleg in `data/dub-confirmed.yaml` nennt Folgenbereiche über dem Nummernsprung einer
 * Netflix-Staffelliste (`data/anbieter-staffeln.json`), ohne `Umrechnung:` in der `note` zu tragen. Rot, der Titel wird zurückgestellt (Marke).
 * Die Regel und ihre Fälle stehen in `check-handbeleg-nummernsprung.ts`. Liest `public/data` (Adressen und Folgenzahl der Titel) und gehört deshalb in `check:bestand`.
 */
import { readFileSync } from 'node:fs'
import yaml from 'js-yaml'
import { findeNummernsprung, findeSpruenge, type NummernListen } from './lib/handbeleg-nummernsprung.ts'
import { netflixKennungen } from './lib/handbeleg-anbieter-zaehlung.ts'
import { melde } from './lib/quarantaene.ts'
import type { DubCheck } from './lib/dub-confirmed.ts'
import type { Title } from '../shared/types.ts'

const ladeTitel = (datei: string): Title[] => {
  const roh = JSON.parse(readFileSync(datei, 'utf8')) as Title[] | Record<string, Title>
  return Array.isArray(roh) ? roh : Object.values(roh)
}
const titel = [...ladeTitel('public/data/titles.json'), ...ladeTitel('public/data/cartoons.json')]
const nachId = new Map(titel.map((t) => [t.id, t]))
const folgen = new Map(titel.map((t) => [t.id, t.episodes ?? 0]))
const listen = JSON.parse(readFileSync('data/anbieter-staffeln.json', 'utf8')) as NummernListen
const belege = (yaml.load(readFileSync('data/dub-confirmed.yaml', 'utf8')) ?? []) as DubCheck[]

const funde = findeNummernsprung(belege, listen, (id) => netflixKennungen(nachId.get(id)?.streams), folgen)
for (const id of new Set(funde.map((f) => f.anilistId))) melde(id, 'handbeleg-nummernsprung-bestand', 'Handbeleg nennt Bereiche über dem Nummernsprung der Netflix-Zählung ohne Umrechnung')
for (const f of funde) console.error(`FEHLER: Handbeleg ${f.text}`)

const mitSprung = Object.values(listen).filter((l) => findeSpruenge(l?.staffeln).length > 0).length
const betroffen = new Set(funde.map((f) => f.anilistId)).size
console.log(`Nummernsprung: ${Object.keys(listen).length} Netflix-Listen, ${mitSprung} mit Sprung, ${betroffen} Titel mit betroffenem Handbeleg`)
console.log(`VERSTÖSSE: ${funde.length}`)
process.exit(funde.length ? 1 : 0)
