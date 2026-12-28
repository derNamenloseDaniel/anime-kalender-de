import type { FranchiseMember, Franchises, Release, ReleaseEvent, Title } from './types.ts'

/**
 * **Startdaten einer Titelseite** (`/t/<ak>/`): der Titel, seine Reihe und deren Veröffentlichungen, eingebettet in die Seite selbst.
 *
 * Wer über einen geteilten Link oder die Suche kommt, will genau einen Titel sehen. Das Panel wartete dafür auf den vollen Datensatz (Kern, Veröffentlichungen,
 * Termine: 488 KB gzip) und bei vier von fünf Titeln (ohne Termin) zusätzlich auf `titles.json` (878 KB). Die Seite trägt jetzt, was das Panel aus dem Datensatz
 * liest (Median 1,2 KB gzip); der volle Datensatz folgt danach. Die Reihe aus `franchises.json` (250 KB) liegt mit dabei: Kam sie erst nach dem Öffnen, schob sie
 * Kopf und Reiter ein (CLS 0,24 bei Titeln, die ihre Reihe anführen).
 *
 * Der Ausschnitt entspricht genau dem, was die App ohne ihn geladen hätte, damit das Panel dasselbe zeigt: Ein Titel aus dem Kern (`titles-core.json`) kennt von
 * seiner Reihe nur die Teile im Kern, jeder andere alle Teile aus dem Bestand (dort geht der Kern vor, wie in `loadAllTitles`).
 */
export interface TitelStartDaten {
  id: number
  /** Welche der `titles` der Kern kennt: Nur sie stehen in den Listen, die übrigen sind bloß nachschlagbar. */
  kern: number[]
  titles: Title[]
  /** Der Eintrag der Reihe in `franchises.json`, unverändert; leer, wenn sie keinen hat. */
  reihe: FranchiseMember[]
  releases: Release[]
  /** Nur die Termine des Titels selbst („gesehen bis“); die der übrigen Teile fragt das Panel nicht ab. */
  events: ReleaseEvent[]
}

/** Die ausgelieferten Dateien, aus denen der Ausschnitt entsteht: `titles-core.json`, `titles.json`, `cartoons.json`, `franchises.json`, `releases.json`, `events.json`. */
export interface TitelStartBestand {
  kern: Title[]
  titles: Title[]
  /** Westliche Serien und Filme (`cartoons.json`, `animationsfilme.json`). */
  cartoons: Title[]
  reihen: Franchises
  releases: Release[]
  events: ReleaseEvent[]
}

/** `id` des Skript-Elements mit den Daten (`application/json`), hinter `#root` der Titelseite. */
export const TITEL_START_ELEMENT = 'ak-titel-start'

/** Die Wurzel der Reihe, wie das Panel sie bildet (`reihenTeileVon`). */
export const reihenWurzel = (t: Title): number => t.franchiseId ?? t.id

function sammle<T>(liste: T[], schluessel: (e: T) => number): Map<number, T[]> {
  const je = new Map<number, T[]>()
  for (const e of liste) {
    const da = je.get(schluessel(e))
    if (da) da.push(e)
    else je.set(schluessel(e), [e])
  }
  return je
}

/** Schneidet die Startdaten je Titel; die Nachschlagewege entstehen einmal für alle Seiten. `undefined` für eine Kennung, die der Bestand nicht führt. */
export function titelStartBauer(bestand: TitelStartBestand): (id: number) => TitelStartDaten | undefined {
  const imKern = new Set(bestand.kern.map((t) => t.id))
  const bestandTitel = new Map(bestand.titles.map((t) => [t.id, t]))
  const alle = [...bestand.kern, ...[...bestand.titles, ...bestand.cartoons].filter((t) => !imKern.has(t.id))]
  const jeId = new Map(alle.map((t) => [t.id, t]))
  const jeReihe = sammle(alle, reihenWurzel)
  const releasesJe = sammle(bestand.releases, (r) => r.titleId)
  const eventsJe = sammle(bestand.events, (e) => e.titleId)
  return (id) => {
    const eigener = jeId.get(id)
    if (!eigener) return undefined
    const nurKern = imKern.has(id)
    const reihe = jeReihe.get(reihenWurzel(eigener))!.filter((t) => !nurKern || imKern.has(t.id))
    return {
      id,
      kern: reihe.filter((t) => imKern.has(t.id)).map((t) => t.id),
      titles: nurKern ? reihe : reihe.map((t) => ({ ...bestandTitel.get(t.id), ...t })),
      reihe: bestand.reihen[reihenWurzel(eigener)] ?? [],
      releases: reihe.flatMap((t) => releasesJe.get(t.id) ?? []),
      events: eventsJe.get(id) ?? [],
    }
  }
}
