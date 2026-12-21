/** Gemeinsame Hilfen der Seiten-Detektiv-Regeln (`regeln-seite.ts`, `regeln-seite-reiter.ts`) und ihr Bestand. */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ladeKatalogBelegEintraege, type KatalogBelegEintrag } from '../../pipeline/lib/katalog-belege.ts'
import { berlinToUtc, toIsoDate, todayIso, utcZeitInBerlin } from '../../shared/time.ts'
import { ladeBestand, WURZEL, type Bestand } from './laden.ts'

/** Die Folgenliste eines Titels (`public/data/folgen/<id>.json`), soweit die Staffel-Reiter sie lesen. */
export interface FolgenListeKurz { f: [nr: number, titel: string, minuten?: number][]; de: [number, number][]; s?: [number, number, number?][]; sn?: Record<string, string>; c?: unknown }

/** Der Bestand des Detektivs plus das, was nur der Seiten-Detektiv liest. */
export interface SeitenBestand extends Bestand {
  /** Der Zeitpunkt der Rechnung; ohne Angabe Mittag des Stichtags in Berlin. */
  jetzt?: Date
  /** Handbelege für den Katalog-Release (`data/katalog-release-von-hand.yaml`). */
  katalogBelege?: KatalogBelegEintrag[]
  /** Folgenliste eines Titels, `undefined` ohne Datei (Staffel-Reiter). */
  folgenListe?: (titelId: number) => FolgenListeKurz | undefined
}

export function ladeSeitenBestand(heute = todayIso()): SeitenBestand {
  return {
    ...ladeBestand(heute),
    jetzt: heute === todayIso() ? new Date() : undefined,
    katalogBelege: ladeKatalogBelegEintraege(resolve(WURZEL, 'data/katalog-release-von-hand.yaml')),
    folgenListe: (id) => {
      const pfad = resolve(WURZEL, `public/data/folgen/${id}.json`)
      return existsSync(pfad) ? (JSON.parse(readFileSync(pfad, 'utf8')) as FolgenListeKurz) : undefined
    },
  }
}

/** Der Zeitpunkt der Rechnung: der des Bestands, sonst Mittag des Stichtags in Berlin. */
export const jetztVon = (b: Pick<SeitenBestand, 'heute' | 'jetzt'>): Date => b.jetzt ?? berlinToUtc(b.heute, '12:00')

/** Tag und Uhrzeit (Berlin) eines Zeitpunkts, wie die Oberfläche sie an `neuesteErschienen` gibt. */
export function tagUndUhr(jetzt: Date): { heute: string; uhr: string } {
  const iso = jetzt.toISOString()
  return { heute: toIsoDate(jetzt), uhr: utcZeitInBerlin(iso.slice(0, 10), iso.slice(11, 16)) }
}

/** Je Titelkennung die Einträge einer Liste (Releases oder Termine). */
export function jeTitel<T extends { titleId: number }>(liste: T[]): Map<number, T[]> {
  const je = new Map<number, T[]>()
  for (const x of liste) {
    const l = je.get(x.titleId)
    if (l) l.push(x)
    else je.set(x.titleId, [x])
  }
  return je
}
