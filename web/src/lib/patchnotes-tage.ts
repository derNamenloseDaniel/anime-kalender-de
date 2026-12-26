import type { Patchnote } from '@shared/patchnotes.ts'

export type Filter = 'alles' | Patchnote['kategorie']
export interface PatchTag {
  datum: string
  hl: Patchnote[]
  zeilen: Patchnote[]
  /** Mindestens ein Eintrag des Tages ist noch nicht überarbeitet (Stift an der Überschrift). */
  entwurf: boolean
}

const HOECHSTENS_NAMEN = 3

/** Untertitel einer Sammelzeile: höchstens drei Namen; „u. a.“, sobald mehr Titel gemeint sind als dastehen. */
function namenZeile(eintraege: Patchnote[]): string | undefined {
  const namen = [...new Set(eintraege.flatMap((n) => n.titel ?? []))]
  if (!namen.length) return undefined
  const mehr = namen.length > HOECHSTENS_NAMEN || eintraege.some((n) => !n.titel)
  return `${mehr ? 'u. a. ' : ''}${namen.slice(0, HOECHSTENS_NAMEN).join(', ')}`
}

/** Fasst die Zeilen eines Tages mit gleichem `thema` zu einer zusammen und stellt sie ans Ende. */
export function buendle(zeilen: Patchnote[]): Patchnote[] {
  const jeThema = new Map<string, Patchnote[]>()
  for (const n of zeilen) if (n.thema) jeThema.set(n.thema, [...(jeThema.get(n.thema) ?? []), n])
  const sammel = [...jeThema.values()].map((liste) => ({ ...liste[0]!, untertitel: namenZeile(liste) }))
  return [...zeilen.filter((n) => !n.thema), ...sammel]
}

/** Gruppiert nach Tag; je Tag höchstens zwei Highlight-Banner, der Rest sind Zeilen, kleine Berichtigungen je Thema eine. */
export function tageVon(liste: Patchnote[], filter: Filter): PatchTag[] {
  const tage: PatchTag[] = []
  for (const n of liste) {
    if (filter !== 'alles' && n.kategorie !== filter) continue
    let tag = tage.find((t) => t.datum === n.datum)
    if (!tag) tage.push((tag = { datum: n.datum, hl: [], zeilen: [], entwurf: false }))
    if (n.entwurf) tag.entwurf = true
    if (n.highlight && tag.hl.length < 2) tag.hl.push(n)
    else tag.zeilen.push(n)
  }
  for (const tag of tage) tag.zeilen = buendle(tag.zeilen)
  return tage
}

/** Zeilen und Banner, die der Dialog zeigt (für die Zähler der Filter). */
export const anzahlZeilen = (tage: PatchTag[]): number => tage.reduce((summe, tag) => summe + tag.hl.length + tag.zeilen.length, 0)
