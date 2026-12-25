import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ladeHandSeiten } from '../lib/anisearch-hand.ts'
import type { KennungsZeile } from '../lib/ausgabe-kennung.ts'
import { ROOT } from '../lib/util.ts'
import { ANISEARCH_ID_BASIS } from './anisearch-titel.ts'
import { aendereKennungen } from './eigene-titel-umhaengen.ts'

/**
 * **Geht eine aniSearch-Zeile in ihrem AniList-Titel auf, leitet ihre Adresse auf ihn** (`zuAk`): Links, Favoriten und versandte Mails nennen die alte Kennung.
 * Bisher war das ein Handgriff im Folge-PR nach dem Bestandsbau, und bei Demons' Crest (10021051, 07.11.2026) blieb er liegen.
 *
 * Gesetzt wird erst, wenn die Ausgabe die Zeile nicht mehr führt und den Titel führt: Solange `public/data` beide trägt, stünde dieselbe `ak` zweimal da (PR 3015).
 * Teilen sich mehrere Titel eine Seite, gibt es keinen eindeutigen Nachfolger. Eine gesetzte `zuAk` bleibt.
 * @param ausgabe Kennungen der geschriebenen Ausgabe; gelesen wird sie nur, wenn eine Zeile in Frage kommt
 */
export function setzeHandZuAk(zeilen: KennungsZeile[], hand: ReadonlyMap<string, number>, ausgabe: () => ReadonlySet<number>): KennungsZeile[] {
  const anwaerter = new Map<number, number[]>()
  for (const [anilist, seite] of hand) anwaerter.set(seite, [...(anwaerter.get(seite) ?? []), Number(anilist)])
  const jeKennung = new Map(zeilen.map((z) => [z[1], z]))
  const offen: [alt: KennungsZeile, ziel: KennungsZeile][] = []
  for (const [seite, titel] of anwaerter) {
    const alt = jeKennung.get(ANISEARCH_ID_BASIS + seite)
    const ziel = jeKennung.get(titel[0]!)
    if (titel.length === 1 && alt && alt[3] === undefined && ziel) offen.push([alt, ziel])
  }
  if (!offen.length) return []
  const da = ausgabe()
  const geaendert = offen.filter(([alt, ziel]) => !da.has(alt[1]) && da.has(ziel[1]))
  for (const [alt, ziel] of geaendert) alt[3] = ziel[3] ?? ziel[0]
  return geaendert.map(([alt]) => alt)
}

const ausgegeben = (wurzel: string): Set<number> =>
  new Set(
    ['titles.json', 'ohne-synchro.json'].flatMap((d) => {
      const pfad = resolve(wurzel, 'public/data', d)
      return existsSync(pfad) ? (JSON.parse(readFileSync(pfad, 'utf8')) as { id: number }[]).map((t) => t.id) : []
    }),
  )

export const schreibeHandZuAk = (wurzel: string = ROOT, hand: ReadonlyMap<string, number> = ladeHandSeiten(wurzel)): number =>
  aendereKennungen(wurzel, (zeilen) => setzeHandZuAk(zeilen, hand, () => ausgegeben(wurzel)), 'Kennungen aufgegangener aniSearch-Zeilen leiten auf ihren AniList-Titel um (zuAk)')
