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

/**
 * Altliste, nur sinkend: Titel, deren Handbeleg heute noch in Netflix-Nummern über dem Sprung steht, `Kennung → Grund`. Black Clover (97940): Der Beleg nennt
 * 1–155 und 156–170 in Netflix-Nummern, unsere Zählung liegt ab Netflix 104 um 1 darunter; PR 7515 berichtigt den Beleg und macht den Eintrag hier überflüssig.
 * Wird ein Eintrag nicht mehr gefunden, meldet die Prüfung rot und verlangt, ihn zu streichen.
 */
export const NUMMERNSPRUNG_ALT: Readonly<Record<number, string>> = {
  97940: 'Black Clover: Handbeleg in Netflix-Nummern (1–155, 156–170), Nummer 103 fehlt; Berichtigung in PR 7515',
}
const HOECHSTENS_ALT = 1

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
const neu = funde.filter((f) => !(f.anilistId in NUMMERNSPRUNG_ALT))
const veraltet = Object.keys(NUMMERNSPRUNG_ALT).map(Number).filter((id) => !funde.some((f) => f.anilistId === id))
for (const id of new Set(neu.map((f) => f.anilistId))) melde(id, 'handbeleg-nummernsprung-bestand', 'Handbeleg nennt Bereiche über dem Nummernsprung der Netflix-Zählung ohne Umrechnung')
for (const f of neu) console.error(`FEHLER: Handbeleg ${f.text}`)
for (const id of veraltet) console.error(`FEHLER: ${id} steht in NUMMERNSPRUNG_ALT, der Handbeleg ist aber nicht mehr betroffen — Eintrag streichen`)
const zuviele = Object.keys(NUMMERNSPRUNG_ALT).length > HOECHSTENS_ALT
if (zuviele) console.error(`FEHLER: NUMMERNSPRUNG_ALT darf nur sinken (höchstens ${HOECHSTENS_ALT})`)

const mitSprung = Object.values(listen).filter((l) => findeSpruenge(l?.staffeln).length > 0).length
const betroffen = new Set(funde.map((f) => f.anilistId)).size
console.log(`Nummernsprung: ${Object.keys(listen).length} Netflix-Listen, ${mitSprung} mit Sprung, ${betroffen} Titel mit betroffenem Handbeleg (${funde.length - neu.length} in der Altliste)`)
const verstoesse = neu.length + veraltet.length + (zuviele ? 1 : 0)
console.log(`VERSTÖSSE: ${verstoesse}`)
process.exit(verstoesse ? 1 : 0)
