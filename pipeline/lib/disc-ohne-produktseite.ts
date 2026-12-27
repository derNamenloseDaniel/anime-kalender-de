import type { Release } from '../../shared/types.ts'
import { amazonLinkArt } from '../../shared/plattform-suche.ts'
import { readJson } from './util.ts'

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

/** Alle Slugs, die der Detektiv (DD-16) oder die offene Liste der Bestandsprüfung schon führt: an ihnen wird die Bestandsprüfung nicht rot. */
export function bekannteDiscSlugs(lies: typeof readJson = readJson): Set<string> {
  const detektiv = lies<Record<string, Record<string, unknown>>>('data/detektiv-bekannt.json', {})['DD-16'] ?? {}
  return new Set([...Object.keys(detektiv), ...Object.keys(lies<Record<string, string>>('tools/disc-ohne-produktseite-offen.json', {}))])
}

export interface DiscUrteil {
  /** Funde, die weder der Detektiv (`bekannt`) noch die offene Liste der Bestandsprüfung kennt: rot. */
  neu: DiscOhneProduktseite[]
  /** Einträge der offenen Liste, die der Bestand nicht mehr trifft: gehören gestrichen (Ratsche sinkt). */
  veraltet: string[]
  /** Funde, die der Detektiv schon führt. */
  vomDetektiv: number
  /** Funde der offenen Liste. */
  offen: number
}

/**
 * Ratsche zu `discOhneProduktseite`: Bekannt ist, was die Wochenwache des Detektivs führt (Schlüssel = Slug) oder die offene Liste der
 * Bestandsprüfung; jeder weitere Fund ist neu. Die offene Liste darf nur kürzer werden, die Zahl aller Funde also nur sinken.
 */
export function discNeuGegenBekannt(treffer: readonly DiscOhneProduktseite[], bekannt: ReadonlySet<string>, offen: Readonly<Record<string, string>>): DiscUrteil {
  const slugs = new Set(treffer.map((t) => t.slug))
  const neu = treffer.filter((t) => !bekannt.has(t.slug) && !(t.slug in offen))
  return {
    neu,
    veraltet: Object.keys(offen).filter((s) => !slugs.has(s)),
    vomDetektiv: treffer.filter((t) => bekannt.has(t.slug)).length,
    offen: treffer.filter((t) => !bekannt.has(t.slug) && t.slug in offen).length,
  }
}
