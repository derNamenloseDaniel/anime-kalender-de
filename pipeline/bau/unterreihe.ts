import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import type { FranchiseMember } from '../../shared/types.ts'
import { ROOT, warn } from '../lib/util.ts'

/**
 * **Unterreihen: Teile einer Reihe, die die deutsche Quelle als eigene Serie mit eigener Staffelfolge führt** (Baki 2018 und
 * Baki Hanma stehen bei fernsehserien.de je als eigene Serie mit „Staffel 1, 2“, in der AniList-Reihe liefen sie als „Staffel 3, 4, 5“).
 * Der erste Teil der Unterreihe trägt `FranchiseMember.neueZaehlung`; er und alles danach zählt für sich von 1 (`zaehlgruppen()`).
 * Anders als eine Neuverfilmung (`remake-von.ts`) ist die Unterreihe keine Wiedererzählung, sondern ein Ableger mit eigener Zählung.
 */
export const UNTERREIHE_DATEI = 'data/unterreihe-von-hand.yaml'

export interface UnterreiheVonHand {
  /** AniList-Kennung des ersten Teils der Unterreihe. */
  beginn: number
  titel: string
  grund: string
  quelle: string
  belegtAm: string
}

/** Die Handeinträge; ohne Grund, https-Quelle oder Lesetag bricht der Bau ab, fehlt die Datei, gibt es keine. */
export function ladeUnterreihenHand(datei = resolve(ROOT, UNTERREIHE_DATEI)): UnterreiheVonHand[] {
  const liste = existsSync(datei) ? ((yaml.load(readFileSync(datei, 'utf8')) as UnterreiheVonHand[] | null) ?? []) : []
  const kaputt = liste.filter((e) => !Number.isInteger(e.beginn) || !e.grund || !e.titel || !/^https:\/\//.test(e.quelle ?? '') || !/^\d{4}-\d{2}-\d{2}$/.test(e.belegtAm ?? ''))
  if (kaputt.length) throw new Error(`${UNTERREIHE_DATEI}: Eintrag ohne beginn, titel, grund, https-Quelle oder belegtAm (${JSON.stringify(kaputt[0])})`)
  return liste
}

let standardBeginne: Set<number> | undefined

/** Die Kennungen, die eine Unterreihe beginnen; für die Zähler der Pipeline, die nur `Title`s sehen. Die Standarddatei wird je Lauf einmal gelesen (die Zähler rufen es je Titel). */
export function unterreihenBeginne(hand?: UnterreiheVonHand[]): Set<number> {
  if (hand) return new Set(hand.map((e) => e.beginn))
  standardBeginne ??= new Set(ladeUnterreihenHand().map((e) => e.beginn))
  return standardBeginne
}

/** Setzt `neueZaehlung` an den Teilen, die eine Unterreihe beginnen; ein Eintrag, der in keiner Reihe steht, warnt. */
export function markiereUnterreihen(reihen: Record<number, FranchiseMember[]>, hand: UnterreiheVonHand[] = ladeUnterreihenHand()): Record<number, FranchiseMember[]> {
  const beginne = unterreihenBeginne(hand)
  const gesehen = new Set<number>()
  for (const mitglieder of Object.values(reihen)) {
    for (const m of mitglieder) {
      if (!beginne.has(m.id)) continue
      m.neueZaehlung = true
      gesehen.add(m.id)
    }
  }
  for (const e of hand) if (!gesehen.has(e.beginn)) warn(`${UNTERREIHE_DATEI}: ${e.beginn} steht in keiner Reihe`)
  return reihen
}
