import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import { ROOT } from './util.ts'
import type { Title } from '../../shared/types.ts'

/**
 * **Deutsche Erstausgabe von Hand** (`data/erstausgabe-von-hand.yaml`): Datum, wo aniSearchs Start nicht die Synchro meint.
 * Optional trägt ein Eintrag `deFolgen`, wenn nur ein Teil der Folgen auf Deutsch vorliegt (12.10.2026) — mit Quelle und kurzem Zitat.
 */
export const ERSTAUSGABE_VON_HAND = 'data/erstausgabe-von-hand.yaml'

/** Höchstzahl Wörter im Zitat der Quelle: ein Beleg, kein Abschnitt. */
export const ZITAT_MAX_WOERTER = 15

export interface DeFolgenHand {
  /** Zahl der Folgen in deutscher Fassung. */
  n: number
  name: string
  url: string
  zitat: string
}

export interface ErstausgabeVonHand {
  anilistId?: number
  title?: string
  von?: string
  /** Wortlaut der Quelle, wo sie nur einen Zeitraum ohne Tag nennt („Februar 2024“); statt `von`, nie beides. */
  zeitraum?: string
  /** An `von` lief die deutsche Fassung schon, der Beginn ist unbekannt („spätestens seit“); ohne `publisher`. */
  spaetestens?: true
  /** Die Quelle nennt Datum und Sender, aber nicht, dass diese Ausstrahlung deutsch gesprochen war. */
  spracheAngenommen?: true
  publisher?: string
  sources?: string[]
  deFolgen?: DeFolgenHand
}

export function ladeErstausgabeVonHand(pfad = resolve(ROOT, ERSTAUSGABE_VON_HAND)): ErstausgabeVonHand[] {
  if (!existsSync(pfad)) return []
  return (yaml.load(readFileSync(pfad, 'utf8')) as ErstausgabeVonHand[] | null) ?? []
}

/** Strukturfehler der deutschen Folgenzahl, je Eintrag lesbar; leer = in Ordnung. Ein Eintrag ohne Quelle oder ohne Zitat zählt nicht. */
export function deFolgenFehler(eintraege: ErstausgabeVonHand[]): string[] {
  const fehler: string[] = []
  for (const e of eintraege) {
    const f = e.deFolgen
    if (!f) continue
    const at = `Erstausgabe von Hand ${e.anilistId} (${e.title ?? '?'}): deFolgen`
    if (!Number.isInteger(f.n) || f.n < 1) fehler.push(`${at}: n ist keine Folgenzahl`)
    if (!f.name?.trim()) fehler.push(`${at}: Quellenname fehlt`)
    if (!/^https:\/\//.test(f.url ?? '')) fehler.push(`${at}: Quelle braucht eine https-Adresse`)
    const woerter = (f.zitat ?? '').trim().split(/\s+/).filter(Boolean).length
    if (!woerter) fehler.push(`${at}: Zitat fehlt`)
    else if (woerter >= ZITAT_MAX_WOERTER) fehler.push(`${at}: Zitat hat ${woerter} Wörter, erlaubt sind unter ${ZITAT_MAX_WOERTER}`)
    if (!e.von || !e.sources?.length) fehler.push(`${at}: der Eintrag braucht auch Datum und Quelle der Erstausgabe`)
  }
  return fehler
}

/** Gilt die deutsche Folgenzahl für diesen Titel? Nur wenn sie unter der Folgenzahl des Werks liegt. */
export const deFolgenGilt = (f: DeFolgenHand | undefined, episodes: number | undefined): boolean =>
  Boolean(f && episodes && f.n < episodes)

/** Strukturfehler von Datum und Zeitraum je Eintrag; leer = in Ordnung. Genau eines von beiden, und mit Quelle. */
export function datumFehler(eintraege: ErstausgabeVonHand[]): string[] {
  return eintraege.flatMap((e) => {
    const at = `Erstausgabe von Hand ${e.anilistId} (${e.title ?? '?'})`
    if (e.von && e.zeitraum) return [`${at}: von und zeitraum zugleich`]
    if (!e.von && !e.zeitraum?.trim()) return [`${at}: weder von noch zeitraum`]
    if (e.spaetestens !== undefined && (e.spaetestens !== true || !e.von || e.publisher)) return [`${at}: spaetestens nur als true, mit Tag (von) und ohne publisher`]
    return e.sources?.length ? [] : [`${at}: Quelle fehlt`]
  })
}

/** Ein echter Starttag, der nicht nach dem „spätestens“-Tag des Eintrags liegt, bleibt stehen: Er sagt mehr. */
export function echterStartGehtVor(e: ErstausgabeVonHand, alt: Title['deErstausgabe']): boolean {
  if (!e.spaetestens || !alt?.von || alt.spaetestens) return false
  return Boolean(alt.synchro || alt.quelle === 'wikipedia') && /^\d{4}-\d{2}-\d{2}$/.test(alt.von) && alt.von <= e.von!
}

/** `deErstausgabe` aus einem Handeintrag; `teil`, wenn die deutsche Fassung kürzer ist als das Werk (der Panel-Kasten sagt dann nicht „alle“). */
export function handErstausgabe(e: ErstausgabeVonHand, title: Title): NonNullable<Title['deErstausgabe']> {
  return {
    ...(e.von ? { von: e.von } : { zeitraum: e.zeitraum }),
    ...(e.spaetestens ? { spaetestens: true as const, quelle: 'beleg' as const } : {}),
    ...(e.publisher ? { publisher: e.publisher } : {}),
    synchro: true,
    ...(e.spracheAngenommen ? { spracheAngenommen: true as const } : {}),
    ...(deFolgenGilt(e.deFolgen, title.episodes) ? { teil: true } : {}),
  }
}
