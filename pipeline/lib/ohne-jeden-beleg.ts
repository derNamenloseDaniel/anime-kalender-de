import type { Title } from '../../shared/types.ts'

/** Was die Regel vom Bestand liest: Titel, die Titel-Kennungen mit Termin, aniSearchs Dub-Marken und die Handbelege (`synchro-von-hand.yaml`). */
export interface BelegBestand {
  titles: readonly Title[]
  releases: ReadonlyArray<{ titleId: number }>
  /** aniSearch-Dub-Marke je AniList-Kennung (`data/anisearch-dubs.json`). */
  anisearchDubs: Readonly<Record<string, string>>
  /** aniSearch-Dub-Marke je aniSearch-Kennung, für reine aniSearch-Titel (`data/anisearch-dub-ids.json`). */
  anisearchDubIds: Readonly<Record<string, string>>
  /** AniList-Kennungen mit Handbeleg der deutschen Synchro (mindestens zwei Quellen). */
  synchroVonHand: ReadonlySet<number>
}

export interface OhneBeleg {
  titel: Title
  /** aniSearchs Dub-Marke des Titels (`p` = nur geplant), falls vorhanden. */
  marke?: string
}

export interface BelegMessung {
  /** Alle Titel des Hauptbestands: auf sie trifft die Regel zu. */
  geprueft: number
  treffer: OhneBeleg[]
}

/** aniSearchs Dub-Kennzeichen des Titels: AniList-Kennung zuerst, sonst über seine aniSearch-Kennung (reine aniSearch-Titel). */
export const dubMarke = (b: Pick<BelegBestand, 'anisearchDubs' | 'anisearchDubIds'>, t: Title): string | undefined =>
  b.anisearchDubs[String(t.id)] ?? b.anisearchDubIds[String(t.anisearchId ?? '')]

/**
 * DD-24 des Daten-Detektivs (B-01): ein Titel im Hauptbestand, für den nichts eine deutsche Synchro belegt. Ein Beleg ist ein Stream mit
 * `dub: true`, ein Termin, eine Erstausgabe, ein Weg (`watchLinks`), eine Ankündigung (auch `synchroAnkuendigung`: Der Anbieter nennt die Synchro, aber
 * keinen Tag), eine westliche Herkunft, ein Handbeleg oder aniSearchs Marke `d` (vertont) und `c` (abgebrochen); `p` (geplant) ist keiner.
 * Bis 25.12.2026 fehlte `synchroAnkuendigung`: Ein solcher Titel verlässt den Toggle am Tag seines japanischen Starts, und die Bestandswache hätte ab dem
 * 05.01.2027 jeden Bau angehalten (MARRIAGETOXIN Staffel 2, bis zum 14.01. vier weitere aus Crunchyrolls Winterliste).
 */
export function ohneJedenBeleg(b: BelegBestand): BelegMessung {
  const mitRelease = new Set(b.releases.map((r) => r.titleId))
  const treffer = b.titles
    .filter((t) => !t.streams.some((s) => s.dub === true) && !mitRelease.has(t.id) && !t.deErstausgabe && !t.watchLinks?.length && !t.ankuendigung && !t.synchroAnkuendigung && !t.westlich && !b.synchroVonHand.has(t.id) && !['d', 'c'].includes(dubMarke(b, t) ?? ''))
    .map((t) => ({ titel: t, marke: dubMarke(b, t) }))
  return { geprueft: b.titles.length, treffer }
}

export interface BelegUrteil {
  /** Funde, die weder der Detektiv (`bekannt`) noch die offene Liste der Bestandsprüfung kennt: rot. */
  neu: OhneBeleg[]
  /** Einträge der offenen Liste, die der Bestand nicht mehr trifft: gehören gestrichen (Ratsche sinkt). */
  veraltet: string[]
  /** Funde, die der Detektiv schon führt. */
  vomDetektiv: number
  /** Funde der offenen Liste. */
  offen: number
}

/**
 * Ratsche zu `ohneJedenBeleg`: Bekannt ist, was die Wochenwache des Detektivs führt (Schlüssel = Titel-Kennung als Text) oder die offene
 * Liste der Bestandsprüfung; jeder weitere Fund ist neu. Die offene Liste darf nur kürzer werden, die Zahl aller Funde also nur sinken.
 */
export function belegNeuGegenBekannt(treffer: readonly OhneBeleg[], bekannt: ReadonlySet<string>, offen: Readonly<Record<string, string>>): BelegUrteil {
  const ids = new Set(treffer.map((t) => String(t.titel.id)))
  const neu = treffer.filter((t) => !bekannt.has(String(t.titel.id)) && !(String(t.titel.id) in offen))
  return {
    neu,
    veraltet: Object.keys(offen).filter((s) => !ids.has(s)),
    vomDetektiv: treffer.filter((t) => bekannt.has(String(t.titel.id))).length,
    offen: treffer.filter((t) => !bekannt.has(String(t.titel.id)) && String(t.titel.id) in offen).length,
  }
}
