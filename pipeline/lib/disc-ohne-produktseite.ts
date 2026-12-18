import type { Release } from '../../shared/types.ts'
import { amazonLinkArt } from '../../shared/plattform-suche.ts'

/** Eine Disc, deren „Kaufen“ nicht auf eine Produktseite führt. */
export interface DiscOhneProduktseite {
  slug: string
  name: string
  /** `ohne-kaufweg`: kein `buyUrl`; `suche`: der Kaufweg ist eine Amazon-Namenssuche. */
  art: 'ohne-kaufweg' | 'suche'
  buyUrl?: string
}

export interface DiscMessung {
  /** Alle Disc-Termine: auf sie trifft die Regel zu. */
  geprueft: number
  treffer: DiscOhneProduktseite[]
}

/**
 * DD-16 des Daten-Detektivs (B-09): ein Disc-Termin ohne Kaufweg oder mit einer Amazon-Namenssuche als Kaufweg. Die EAN-Suche zeigt
 * genau ein Produkt, eine Produktseite ist das Ziel; beide zählen nicht. Andere Termin-Arten (Stream, Wochenreihe) sind nie gemeint.
 */
export function discOhneProduktseite(releases: readonly Release[]): DiscMessung {
  const treffer: DiscOhneProduktseite[] = []
  const discs = releases.filter((r) => r.releaseType === 'disc')
  for (const r of discs) {
    if (!r.buyUrl) treffer.push({ slug: r.slug, name: r.name, art: 'ohne-kaufweg' })
    else if (amazonLinkArt(r.buyUrl) === 'name') treffer.push({ slug: r.slug, name: r.name, art: 'suche', buyUrl: r.buyUrl })
  }
  return { geprueft: discs.length, treffer }
}
