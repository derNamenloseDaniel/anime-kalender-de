import type { StreamLink, Title } from '../../shared/types.ts'
import { geteilteAdresse } from './teilseiten.ts'

/** Ein Weg, dessen `sharedWith` nicht der Zahl der Titel gleicht, die dieselbe Adresse tragen. */
export interface GeteiltAbweichung {
  titleId: number
  platform: string
  url: string
  /** Titel im Bestand, die Plattform und Adresse teilen (mit dem eigenen). */
  ist: number
  /** Was am Weg steht (`undefined`: kein Vermerk). */
  steht: number | undefined
}

export interface GeteiltMessung {
  /** Wege mit Adresse: die Einheiten, auf die die Regel zutrifft. */
  geprueft: number
  abweichungen: GeteiltAbweichung[]
}

/**
 * DD-18, Teil `sharedWith`, als harte Regel am gebauten Bestand: `sharedWith` ist die Zahl der Titel im Bestand, die dieselbe Plattform und
 * Adresse tragen (`vermerkeGeteilteAdressen`, `bau/geteilte-adressen.ts`), und fehlt, wenn niemand sie teilt. Zählt (auch für die weiche
 * Regel des Detektivs, `wegFelder`) bewusst nur den Hauptbestand und richtet Prime-Adressen wie der Bau (Café Terrace 16.11.2026, Iruma-kun 107693/184492:
 * Wege ohne Vermerk zeigten „eine Seite, ein Titel“, wo zwei Staffeln auf derselben Seite standen).
 */
export function geteiltVermerkAbweichungen(titles: readonly Title[]): GeteiltMessung {
  const nutzer = new Map<string, Set<number>>()
  const schluessel = (s: StreamLink): string => `${s.platform}|${geteilteAdresse(s)}`
  for (const t of titles) {
    for (const s of t.streams ?? []) {
      if (!s.url) continue
      const k = schluessel(s)
      nutzer.set(k, (nutzer.get(k) ?? new Set()).add(t.id))
    }
  }
  const abweichungen: GeteiltAbweichung[] = []
  let geprueft = 0
  for (const t of titles) {
    for (const s of t.streams ?? []) {
      if (!s.url) continue
      geprueft++
      const ist = nutzer.get(schluessel(s))?.size ?? 1
      const soll = ist > 1 ? ist : undefined
      if (s.sharedWith !== soll) abweichungen.push({ titleId: t.id, platform: s.platform, url: s.url, ist, steht: s.sharedWith })
    }
  }
  return { geprueft, abweichungen }
}
