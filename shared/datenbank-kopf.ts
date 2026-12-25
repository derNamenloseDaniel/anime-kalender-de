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
 * ist ihr Anfang (`pruefeDatenbankKopf`). Gilt nur für diese Vorgabe. Die Relevanz rechnet mit „heute“, darum trägt die Datei zwei erste Seiten: die des
 * Bautags und die des Folgetags (`morgen`), bis nach Mitternacht der nächste Bau läuft. Bis 25.12.2026 fehlten die Karten, die erst am Folgetag vorn stehen:
 * Sie schoben sich beim Nachladen vor die anderen (CLS 0,28 für jeden Besuch nach Mitternacht).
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

/** Die erste Seite am Tag nach dem Bau. `folge` nennt Plätze in `titles`, keine Kennungen: Die Übersetzung in eigene Kennungen (`ausgabe-kennung.ts`) lässt sie, wie sie sind. */
export interface KopfMorgen {
  tag: string
  folge: number[]
  gesamt: KopfZahlen
}

export interface DatenbankKopf {
  /** Der Tag des Baus (Europe/Berlin): Die Reihenfolge der Relevanz gilt für ihn. */
  stand: string
  /** Erst die Karten des Bautags in ihrer Reihenfolge, dahinter die, die erst am Folgetag auf die erste Seite kommen. */
  titles: Title[]
  releases: Release[]
  gesamt: KopfZahlen
  /** Fehlt nur in Dateien von vor dem 25.12.2026; die gelten dann allein am Bautag. */
  morgen?: KopfMorgen
}

/** Die Liste der Vorgabe an einem Tag samt ihren Zahlen (`vorgabeListe`). */
export interface VorgabeTag {
  liste: Title[]
  gesamt: KopfZahlen
}

/**
 * Schneidet die Kopfdatei aus der geordneten Liste: die ersten `anzahl` Titel samt aller Releases, die zu ihnen gehören (in der Reihenfolge
 * von `releases.json`). `liste` ist die Liste der Datenbank so, wie die Seite sie in der Vorgabe zeigt, `morgen` dieselbe am Folgetag.
 */
export function baueDatenbankKopf(liste: Title[], releases: Release[], gesamt: KopfZahlen, stand: string, anzahl: number = DB_SEITE, morgen?: VorgabeTag): DatenbankKopf {
  const titles = liste.slice(0, anzahl)
  const platz = new Map(titles.map((t, i) => [t.id, i]))
  const folge = morgen?.liste.slice(0, anzahl).map((t) => {
    if (!platz.has(t.id)) platz.set(t.id, titles.push(t) - 1)
    return platz.get(t.id)!
  })
  const kopf: DatenbankKopf = { stand, titles, releases: releases.filter((r) => platz.has(r.titleId)), gesamt }
  return morgen && folge ? { ...kopf, morgen: { tag: addDays(stand, 1), folge, gesamt: morgen.gesamt } } : kopf
}

/**
 * Die erste Seite für `heute`: am Folgetag des Baus die Seite `morgen`, sonst die des Bautags. `stand` ist der Tag, für den die Karten geordnet sind
 * (`kopfGiltHeute` vergleicht ihn).
 */
export function kopfSeite(kopf: Pick<DatenbankKopf, 'stand' | 'titles' | 'gesamt' | 'morgen'>, heute: string): Pick<DatenbankKopf, 'stand' | 'titles' | 'gesamt'> {
  const m = kopf.morgen
  if (m?.tag === heute) return { stand: m.tag, titles: m.folge.map((i) => kopf.titles[i]!), gesamt: m.gesamt }
  /* Beide Seiten sind gleich lang; was dahinter steht, gehört erst dem Folgetag. */
  return { stand: kopf.stand, titles: m ? kopf.titles.slice(0, m.folge.length) : kopf.titles, gesamt: kopf.gesamt }
}

const gleich = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b)

/**
 * Widersprüche zwischen Kopfdatei und der vollständigen Liste (leer = in Ordnung): genau die ersten `DB_SEITE` Titel der Liste, in ihrer Reihenfolge und
 * mit gleichem Inhalt, alle Releases dieser Titel und keine fremden, dieselben Zahlen, derselbe Tag; dazu die erste Seite des Folgetags (`morgen`).
 * `liste` ist die geordnete Liste der Vorgabe, so wie die Seite sie nach Kachel-Datei und Cartoons zusammensetzt (`web/src/lib/datenbank-vorgabe.ts`).
 */
export function pruefeDatenbankKopf(kopf: DatenbankKopf, liste: Title[], releases: Release[], gesamt: KopfZahlen, stand: string, morgen?: VorgabeTag): string[] {
  const fehler: string[] = []
  const { titles: soll, morgen: sollMorgen } = baueDatenbankKopf(liste, releases, gesamt, stand, DB_SEITE, morgen)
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
  if (!gleich(kopf.morgen, sollMorgen)) fehler.push('Kopfdatei: die erste Seite des Folgetags weicht von der Liste ab')
  return fehler.slice(0, 20)
}

/**
 * Ob eine erste Seite (`kopfSeite`) für den heutigen Besuch gilt: nur an dem Tag, für den sie geordnet ist. Ein einziger Titel, der über Nacht die Gruppe
 * wechselt, verschiebt sonst beim Nachladen alle Karten. Ältere Dateien (Zwischenspeicher, Ausfall des Baus) gelten nicht: dann startet die Datenbank aus den vollen Dateien.
 */
export const kopfGiltHeute = (seite: Pick<DatenbankKopf, 'stand'>, heute: string): boolean => seite.stand === heute
