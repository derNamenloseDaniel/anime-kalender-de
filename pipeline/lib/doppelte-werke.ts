import type { Title } from '../../shared/types.ts'

/** Ein Fund: dasselbe Werk zweimal. `schluessel` ist stabil zwischen zwei Läufen (Art, Kennung oder Name, Form, Jahr) und zugleich der Schlüssel in der Bekannt-Liste des Detektivs. */
export interface DoppelFund {
  schluessel: string
  text: string
  /** Der Titel, den die Quarantäne-Marke trifft: bei einer Gruppe der mit der höchsten Kennung (der jüngere), bei „beides“ der Titel hinter dem Toggle. */
  marke: number
}

export interface DoppelMessung {
  /** Titel im Hauptbestand plus Titel hinter dem Toggle: die Einheiten, auf die die Regel zutrifft. */
  geprueft: number
  treffer: DoppelFund[]
}

/** Der Name mit Jahr und Folgenzahl, wie ihn der Detektiv zeigt (`titelName` in `tools/daten-detektiv/laden.ts`). */
function name(t: Title): string {
  return `${t.titleDe ?? t.titleRomaji ?? t.titleEn ?? t.id} (${t.jpYear ?? '?'}, ${t.episodes ?? '?'} Fg.)`
}

function doppelNach(titles: readonly Title[], schluessel: (t: Title) => string | undefined, art: string): DoppelFund[] {
  const gruppen = new Map<string, Title[]>()
  for (const t of titles) {
    const k = schluessel(t)
    if (k) (gruppen.get(k) ?? gruppen.set(k, []).get(k)!).push(t)
  }
  /* Staffeln einer Reihe sind kein Doppel: AniList verbindet sie per PREQUEL/SEQUEL, der Bau macht daraus dieselbe `franchiseId` (`pipeline/bau/03-1-reihen-bilden.ts`, Kanten `FRANCHISE_RELATIONS` in `shared/mappings.ts`); aniSearch teilt die Kennung nur (Gantz 384/395, `data/anisearch-ids-hand.yaml`). Ein Doppel braucht zwei verschiedene Reihen. */
  const reihen = (g: Title[]): number => new Set(g.map((t) => t.franchiseId ?? -t.id)).size
  return [...gruppen].filter(([, g]) => reihen(g) > 1).map(([k, g]) => ({ marke: Math.max(...g.map((t) => t.id)), schluessel: `${art}:${k}`, text: `${art} ${k}: ${g.map((t) => `${name(t)} [${t.id}]`).join(' / ')}` }))
}

/**
 * DD-07 des Daten-Detektivs: dasselbe Werk zweimal — gleiche MAL-/aniSearch-Kennung oder gleicher Name und Jahr (je aus mindestens zwei Reihen);
 * oder zugleich im Bestand und hinter dem Toggle (`ohne-synchro.json`). Ein Fund heißt „prüfen“: zwei Karten für ein Werk, Termine auf der falschen.
 */
export function doppelteWerke(titles: readonly Title[], ohneSynchro: readonly Title[]): DoppelMessung {
  /* Gleiche MAL allein ist keine Dublette (MAL fasst Specials zusammen, AniList trennt) — erst mit gleichem Format, gleicher Folgenzahl und gleichem Jahr (datensatz.md, 08.10.2026). */
  /* Einzelwerke (Filmreihen, OVAs) bündeln MAL und aniSearch unter einer Kennung — dort zählt nur ein gleicher Name. */
  const kern = (t: Title): string => (t.episodes ?? 0) > 1 ? `${t.episodes}|${t.jpYear}` : `${t.titleRomaji?.toLowerCase()}|${t.jpYear}`
  const treffer = [
    ...doppelNach(titles, (t) => t.malId ? `${t.malId}|${t.format}|${kern(t)}` : undefined, 'MAL'),
    ...doppelNach(titles, (t) => t.anisearchId ? `${t.anisearchId}|${kern(t)}` : undefined, 'aniSearch'),
    ...doppelNach(titles, (t) => t.titleRomaji && t.jpYear ? `${t.titleRomaji.toLowerCase()}|${t.jpYear}|${t.format}` : undefined, 'Name+Jahr'),
  ]
  const ids = new Set(titles.map((t) => t.id))
  const mal = new Map(titles.filter((t) => t.malId).map((t) => [t.malId!, t]))
  for (const o of ohneSynchro) {
    const im = o.malId ? mal.get(o.malId) : undefined
    if (ids.has(o.id)) treffer.push({ marke: o.id, schluessel: `beides:${o.id}`, text: `${name(o)} steht im Bestand und hinter dem Toggle` })
    else if (im && im.episodes === o.episodes && im.jpYear === o.jpYear)
      treffer.push({ marke: o.id, schluessel: `MAL-beides:${o.malId}`, text: `MAL ${o.malId}: ${name(o)} [${o.id}] hinter dem Toggle, ${name(im)} [${im.id}] im Bestand` })
  }
  return { geprueft: titles.length + ohneSynchro.length, treffer }
}

export interface DoppelUrteil {
  /** Funde, die der Detektiv (`bekannt`, Schlüssel = Fundschlüssel) nicht führt: rot. */
  neu: DoppelFund[]
  /** Funde, die der Detektiv schon führt. */
  vomDetektiv: number
}

/** Urteil zu `doppelteWerke`: bekannt ist nur, was die Wochenwache des Detektivs unter DD-07 führt; jeder weitere Fund ist neu. */
export function doppelNeuGegenBekannt(treffer: readonly DoppelFund[], bekannt: ReadonlySet<string>): DoppelUrteil {
  return { neu: treffer.filter((t) => !bekannt.has(t.schluessel)), vomDetektiv: treffer.filter((t) => bekannt.has(t.schluessel)).length }
}
