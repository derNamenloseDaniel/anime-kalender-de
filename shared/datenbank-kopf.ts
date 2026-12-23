import { addDays } from './time.ts'
import type { Release, Title } from './types.ts'

/**
 * **Kopfdatei der Datenbank** (`datenbank-kopf.json`): die erste Seite der Liste, fertig geordnet, klein genug für den ersten Blick.
 *
 * Die Datenbank wartete mit dem ersten Bild auf den Kern (`titles-core.json`, `releases.json`, `events.json`), danach auf die Kachel-Datei und
 * `cartoons.json` (zusammen rund 1,35 MB, N-589: LCP im Median 10,6 s). Die Kopfdatei trägt nur, was die ersten `DB_SEITE` Karten der Vorgabe
 * (Relevanz, ohne Filter, ohne Suche, Staffeln einzeln, ohne Titel ohne Synchro, Ecchi aus) brauchen: die Titel in der Reihenfolge der Liste
 * (Cartoons dort, wo die Liste sie ordnet), ihre Releases und die Zahlen der ganzen Liste für Kopfzeile und Gruppenköpfe.
 * Alles Weitere (Kern, Kachel-Datei, Cartoons, `titles.json`) lädt danach im Hintergrund; die Kachel-Datei bleibt die vollständige Liste, die Kopfdatei
 * ist ihr Anfang (`pruefeDatenbankKopf`). Gilt nur für diese Vorgabe und nur an dem Tag, an dem sie gebaut ist (die Relevanz rechnet mit „heute“).
 */
export const DB_KOPF_DATEI = 'datenbank-kopf'

/** Karten der ersten Seite: genau `PAGE_SIZE` der Datenbank-Ansicht, damit die erste Seite aus der Kopfdatei so voll ist wie vorher. */
export const DB_SEITE = 60

/** Die Gruppen der Relevanz-Ansicht (`web/src/lib/db-relevanz.ts`, `RelevanzArt`). */
export type KopfArt = 'laeuft' | 'bald' | 'erschienen' | 'unbekannt'

/** Die Bereiche unter „Demnächst“ (`web/src/lib/db-demnaechst.ts`, `Bereich`). */
export type KopfBereich = 'stream' | 'kino' | 'disc' | 'tv' | 'offen' | 'angekuendigt'

/** Zahlen der ganzen Liste (nicht nur der Kopfdatei): Ergebnisse, davon mit belegter Synchro, und Karten je Gruppe. */
export interface KopfZahlen {
  ergebnisse: number
  mitSynchro: number
  zahlen: Partial<Record<KopfArt | KopfBereich, number>>
}

export interface DatenbankKopf {
  /** Der Tag des Baus (Europe/Berlin): Die Reihenfolge der Relevanz gilt für ihn. */
  stand: string
  titles: Title[]
  releases: Release[]
  gesamt: KopfZahlen
}

/**
 * Schneidet die Kopfdatei aus der geordneten Liste: die ersten `anzahl` Titel samt aller Releases, die zu ihnen gehören (in der Reihenfolge
 * von `releases.json`). `liste` ist die Liste der Datenbank so, wie die Seite sie in der Vorgabe zeigt.
 */
export function baueDatenbankKopf(liste: Title[], releases: Release[], gesamt: KopfZahlen, stand: string, anzahl: number = DB_SEITE): DatenbankKopf {
  const titles = liste.slice(0, anzahl)
  const ids = new Set(titles.map((t) => t.id))
  return { stand, titles, releases: releases.filter((r) => ids.has(r.titleId)), gesamt }
}

const gleich = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * Widersprüche zwischen Kopfdatei und der vollständigen Liste (leer = in Ordnung): genau die ersten `DB_SEITE` Titel der Liste, in ihrer Reihenfolge und
 * mit gleichem Inhalt, alle Releases dieser Titel und keine fremden, dieselben Zahlen, derselbe Tag.
 * `liste` ist die geordnete Liste der Vorgabe, so wie die Seite sie nach Kachel-Datei und Cartoons zusammensetzt (`web/src/lib/datenbank-vorgabe.ts`).
 */
export function pruefeDatenbankKopf(kopf: DatenbankKopf, liste: Title[], releases: Release[], gesamt: KopfZahlen, stand: string): string[] {
  const fehler: string[] = []
  const soll = liste.slice(0, DB_SEITE)
  if (kopf.stand !== stand) fehler.push(`Kopfdatei: Stand ${kopf.stand} statt ${stand}`)
  if (kopf.titles.length !== soll.length) fehler.push(`Kopfdatei: ${kopf.titles.length} Titel statt ${soll.length}`)
  kopf.titles.forEach((t, i) => {
    const s = soll[i]
    if (!s || t.id !== s.id) fehler.push(`Kopfdatei: Titel an Stelle ${i} ist ${t.id} statt ${s ? s.id : 'nichts'}`)
    else if (!gleich(t, s)) fehler.push(`Kopfdatei: Titel ${t.id} weicht von der Liste ab`)
  })
  const ids = new Set(soll.map((t) => t.id))
  const sollReleases = releases.filter((r) => ids.has(r.titleId))
  if (!gleich(kopf.releases, sollReleases)) fehler.push(`Kopfdatei: ${kopf.releases.length} Releases statt ${sollReleases.length} oder anderer Inhalt`)
  if (!gleich(kopf.gesamt, gesamt)) fehler.push('Kopfdatei: Zahlen weichen von der Liste ab')
  return fehler.slice(0, 20)
}

/**
 * Ob die Kopfdatei für den heutigen Besuch gilt: am Tag ihres Baus und am Tag danach (bis zum nächsten Bau; die Relevanz rechnet mit „heute“, über Nacht
 * wechseln nur wenige Titel die Gruppe). Ältere Dateien (Zwischenspeicher, Ausfall des Baus) gelten nicht: dann startet die Datenbank aus den vollen Dateien.
 */
export const kopfGiltHeute = (kopf: Pick<DatenbankKopf, 'stand'>, heute: string): boolean => kopf.stand === heute || addDays(kopf.stand, 1) === heute
