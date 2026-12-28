/** Gemeinsame Hilfen der Seiten-Detektiv-Regeln (`regeln-seite.ts`, `regeln-seite-reiter.ts`) und ihr Bestand. */
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { ladeHandbelege, type DubCheck } from '../../pipeline/lib/dub-confirmed.ts'
import { ladeYaml } from '../../pipeline/lib/lauf-speicher.ts'
import { leseZugeordnet } from '../../pipeline/lib/prime-meldung-riegel.ts'
import { ladeKatalogBelegEintraege, type KatalogBelegEintrag } from '../../pipeline/lib/katalog-belege.ts'
import { berlinToUtc, toIsoDate, todayIso, utcZeitInBerlin } from '../../shared/time.ts'
import type { DiscAusgabe, Geschichten, Title } from '../../shared/types.ts'
import { ladeBestand, WURZEL, type Bestand } from './laden.ts'
import type { Meldungen } from '../ton-nie-gemessen.ts'
import type { AussageKurz } from './regeln-seite-rueckkehr.ts'
import type { LiveSkripte } from './regeln-seite-skripte.ts'
import type { BelegZeile } from './regeln-seite-vollmeldung.ts'

/** Die Folgenliste eines Titels (`public/data/folgen/<id>.json`), soweit die Staffel-Reiter sie lesen. */
export interface FolgenListeKurz { f: [nr: number, titel: string, minuten?: number][]; de: [number, number][]; s?: [number, number, number?][]; sn?: Record<string, string>; c?: unknown }

/** Der Bestand des Detektivs plus das, was nur der Seiten-Detektiv liest. */
export interface SeitenBestand extends Bestand {
  /** Der Zeitpunkt der Rechnung; ohne Angabe Mittag des Stichtags in Berlin. */
  jetzt?: Date
  /** Handbelege für den Katalog-Release (`data/katalog-release-von-hand.yaml`). */
  katalogBelege?: KatalogBelegEintrag[]
  /** Meldungen der Erweiterung je Adresse (`data/prime-zugeordnet.json`), für DD-64. */
  primeMeldungen?: Meldungen
  /** Handbelege (`data/dub-confirmed.yaml`), für DD-53. */
  handbelege?: DubCheck[]
  /** Dieselbe Datei Zeile für Zeile, unverschmolzen, für DD-59. */
  belegZeilen?: BelegZeile[]
  /** Folgenliste eines Titels, `undefined` ohne Datei (Staffel-Reiter). */
  folgenListe?: (titelId: number) => FolgenListeKurz | undefined
  /** Disc-Ausgaben je Titel (`public/data/disc/*.json`), wie der Disc-Reiter sie lädt. */
  discAusgaben?: Record<number, DiscAusgabe[]>
  /** Belegte Geschichte je Titel (`public/data/geschichte.json`), wie das Panel sie lädt. */
  geschichten?: Geschichten
  /** Weitere Namen je Titel, die die Suche kennt (`public/data/synonyme.json`). */
  synonyme?: Record<number, string[]>
  /** Der Sammelfeed des Kalender-Abos (`public/data/feeds/all.ics`). */
  aboFeed?: string
  /** Der Aussagen-Speicher (`data/proposals/aussagen.json`): Zitat je Meldung. */
  aussagen?: AussageKurz[]
  /** Messung an der gerenderten Live-Seite (`tools/seiten-skripte.mjs`), für DD-65. */
  liveSkripte?: LiveSkripte
}

const DATEN = resolve(WURZEL, 'public/data')

/** Eine Datei der Projektwurzel; `undefined`, wenn sie fehlt. */
const liesWurzel = (pfad: string): string | undefined => (existsSync(resolve(WURZEL, pfad)) ? readFileSync(resolve(WURZEL, pfad), 'utf8') : undefined)

const liesText = (pfad: string): string | undefined => (existsSync(resolve(DATEN, pfad)) ? readFileSync(resolve(DATEN, pfad), 'utf8') : undefined)

function liesJson<T>(pfad: string): T | undefined {
  const text = liesText(pfad)
  return text === undefined ? undefined : (JSON.parse(text) as T)
}

function ladeDiscAusgaben(): Record<number, DiscAusgabe[]> {
  const ordner = resolve(DATEN, 'disc')
  const dateien = existsSync(ordner) ? readdirSync(ordner).filter((d) => d.endsWith('.json')) : []
  return Object.assign({}, ...dateien.map((d) => liesJson(`disc/${d}`))) as Record<number, DiscAusgabe[]>
}

export function ladeSeitenBestand(heute = todayIso()): SeitenBestand {
  return {
    ...ladeBestand(heute),
    jetzt: heute === todayIso() ? new Date() : undefined,
    katalogBelege: ladeKatalogBelegEintraege(resolve(WURZEL, 'data/katalog-release-von-hand.yaml')),
    handbelege: ladeHandbelege(),
    primeMeldungen: leseZugeordnet() as unknown as Meldungen,
    belegZeilen: ladeYaml(liesWurzel('data/dub-confirmed.yaml') ?? '[]') as BelegZeile[],
    folgenListe: (id) => liesJson<FolgenListeKurz>(`folgen/${id}.json`),
    discAusgaben: ladeDiscAusgaben(),
    geschichten: liesJson('geschichte.json'),
    synonyme: liesJson('synonyme.json'),
    aboFeed: liesText('feeds/all.ics'),
    aussagen: (JSON.parse(liesWurzel('data/proposals/aussagen.json') ?? '{}') as { aussagen?: AussageKurz[] }).aussagen,
  }
}

/** Der Zeitpunkt der Rechnung: der des Bestands, sonst Mittag des Stichtags in Berlin. */
export const jetztVon = (b: Pick<SeitenBestand, 'heute' | 'jetzt'>): Date => b.jetzt ?? berlinToUtc(b.heute, '12:00')

/** Tag und Uhrzeit (Berlin) eines Zeitpunkts, wie die Oberfläche sie an `neuesteErschienen` gibt. */
export function tagUndUhr(jetzt: Date): { heute: string; uhr: string } {
  const iso = jetzt.toISOString()
  return { heute: toIsoDate(jetzt), uhr: utcZeitInBerlin(iso.slice(0, 10), iso.slice(11, 16)) }
}

/** Jeder Titel, dessen Panel sich öffnen lässt: Anime, Cartoons und Animationsfilme (28.12.2026, The Mighty Nein lief an den Panel-Regeln vorbei). */
export const panelTitelAlle = (b: Pick<SeitenBestand, 'titles' | 'cartoons' | 'filme'>): Title[] => [...b.titles, ...(b.cartoons ?? []), ...(b.filme ?? [])]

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
