import { ohneAffiliate, produktPasst, type AktionProdukt, type Preisaktion } from '@shared/preisaktion.ts'
import type { Variante } from './disc-varianten.ts'

/** Ein Aktionsbereich: die Aktion, ihre Disc-Pillen (Variante mit dem Shop als einzigem Händler) und Disc-Produkte ohne passende Variante. */
export interface AktionsTeil {
  aktion: Preisaktion
  varianten: Variante[]
  ohneVariante: AktionProdukt[]
}

/**
 * **Die Pillen eines Anbieters mit laufender Aktion stehen in einem eigenen Bereich** (Daniel, 09.12.2026). Eine Variante, die ein
 * Disc-Produkt der Aktion ist, wandert aus ihrer Gruppe in den Bereich und führt zum Shop-Produkt, ohne Partner-Zusatz; der Artikel
 * zur Aktion steht nie an der Pille (nur in News und Beleg). Eine Variante gehört höchstens einer Aktion, der ersten.
 */
export function teileNachAktion(alle: Variante[], aktionen: readonly Preisaktion[]): { teile: AktionsTeil[]; rest: Variante[] } {
  const vergeben = new Set<string>()
  const teile = aktionen.map((aktion) => {
    const varianten: Variante[] = []
    const ohneVariante: AktionProdukt[] = []
    for (const p of aktion.produkte) {
      if (!p.disc) continue
      const passend = alle.filter((v) => !vergeben.has(v.schluessel) && produktPasst(p.disc!, v))
      if (!passend.length) {
        if (p.url) ohneVariante.push({ ...p, url: ohneAffiliate(p.url) })
        continue
      }
      for (const v of passend) {
        vergeben.add(v.schluessel)
        varianten.push({ ...v, haendler: p.url ? [{ name: aktion.anbieter, url: ohneAffiliate(p.url) }] : v.haendler })
      }
    }
    return { aktion, varianten, ohneVariante }
  })
  return { teile, rest: alle.filter((v) => !vergeben.has(v.schluessel)) }
}

/** „Blu-ray Band 1, Limited Edition (19,99 €)“ — was reduziert ist, wie die Quelle es nennt; Preis nur, wenn sie ihn nennt. */
export function reduziertText(aktion: Preisaktion): string {
  return aktion.produkte.map((p) => (p.preis ? `${p.name} (${p.preis})` : p.name)).join(', ')
}
