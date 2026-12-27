/**
 * Die westlichen Animationsfilme (`public/data/animationsfilme.json`, Kennung unter -100 Mio.) für die Prüflisten der Erweiterung und den
 * Rückweg der Meldungen (27.12.2026, Ray Gunn bei Netflix: deutscher Ton da, die Seite zeigte „Sprache offen“).
 * Listen (`tools/pruef-bestand.mjs`) und Zuordner (`pruef-titel.ts`) lesen sie nur hier.
 */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { addDays } from '../../shared/time.ts'
import type { StreamLink, Title } from '../../shared/types.ts'
import { schluesselAdresse } from './zuordnung.ts'

const DATEI = 'public/data/animationsfilme.json'

/** Die Anbieter mit Prüfliste. Andere Wege der Filme bleiben draußen: Bei YouTube trägt jede Adresse denselben Schlüssel (`schluesselAdresse` lässt `?v=` weg). */
const MIT_LISTE: ReadonlySet<string> = new Set(['netflix', 'primevideo', 'disneyplus'])

/**
 * So viele Filme ohne Urteil stehen je Anbieter höchstens auf der Liste (dieselbe Zahl wie `HOECHSTENS` in `tools/pruefliste-angenommen.mjs`):
 * Sie lädt auf jeder Seite des Anbieters. Wird einer gemeldet, rückt der nächste nach.
 */
export const FILME_HOECHSTENS = 150

/** Ein Film ist eine Folge; ohne die Zahl schriebe eine Meldung „Folge 1“ einen Folgenbereich an ihn. */
export type PruefFilm = Title & { westfilm: true }

/** Alle Filme mit ihren Wegen bei den Anbietern mit Prüfliste. Eine fehlende oder leere Datei ist ein Ausfall und wird gemeldet. */
export function leseFilme(wurzel: string): PruefFilm[] {
  const pfad = resolve(wurzel, DATEI)
  const roh = existsSync(pfad) ? (JSON.parse(readFileSync(pfad, 'utf8')) as Title[]) : []
  if (!roh.length) console.warn(`⚠ WARNUNG ${DATEI} fehlt oder ist leer: Prüflisten ohne Filme`)
  return roh.map((t) => ({ ...t, streams: t.streams.filter((s) => MIT_LISTE.has(s.platform)), episodes: 1, westfilm: true }))
}

/** Nimmt den Filmen jeden Weg, dessen Adresse schon ein Titel oder Cartoon führt: Die Seite steht einmal da, und ihre Meldung gehört dem anderen. */
export function ohneGeteilteAdressen(filme: PruefFilm[], andere: readonly Pick<Title, 'streams'>[]): { filme: PruefFilm[]; geteilt: StreamLink[] } {
  const adressen = andere.flatMap((t) => (t.streams ?? []).flatMap((s) => [s.url, s.seite]))
  const belegt = new Set(adressen.filter((u): u is string => Boolean(u)).map(schluesselAdresse))
  const istGeteilt = (s: StreamLink): boolean => Boolean(s.url) && belegt.has(schluesselAdresse(s.url))
  return {
    filme: filme.map((t) => ({ ...t, streams: t.streams.filter((s) => !istGeteilt(s)) })),
    geteilt: filme.flatMap((t) => t.streams).filter(istGeteilt),
  }
}

/** Start in den letzten zwölf Monaten; der Tag vor 365 Tagen zählt noch. */
export const istNeuerFilm = (t: Pick<Title, 'jpStart'>, heute: string): boolean => Boolean(t.jpStart && t.jpStart >= addDays(heute, -365))

export type FilmLage = 'beantwortet' | 'offen' | 'wartend' | 'lautQuelle' | 'ohneAdresse'

interface WahlRegeln {
  /** Kennungen mit Wiedervorlage: Sie kommen immer auf die Liste. */
  erbeten: { has(id: number): boolean }
  /** Nennt eine Quelle, der wir dafür folgen, an diesem Weg schon Deutsch? */
  lautQuelle: (t: PruefFilm, s: StreamLink) => boolean
  hoechstens?: number
}

/**
 * Welche Filmwege eines Anbieters auf die Liste kommen: neueste zuerst, höchstens `hoechstens` ohne Urteil. Die Filme behalten nur Wege,
 * die beantwortet sind oder jetzt gemessen werden sollen; was draußen bleibt, steht mit Grund in `zahl`.
 */
export function waehleFilme(filme: PruefFilm[], plattform: string, { erbeten, lautQuelle, hoechstens = FILME_HOECHSTENS }: WahlRegeln): { filme: PruefFilm[]; zahl: Record<FilmLage, number> } {
  const zahl: Record<FilmLage, number> = { beantwortet: 0, offen: 0, wartend: 0, lautQuelle: 0, ohneAdresse: 0 }
  const lage = (t: PruefFilm, s: StreamLink): FilmLage => {
    if (!s.url) return 'ohneAdresse'
    if (s.dub !== undefined) return 'beantwortet'
    if (erbeten.has(t.id)) return 'offen'
    if (lautQuelle(t, s)) return 'lautQuelle'
    return zahl.offen < hoechstens ? 'offen' : 'wartend'
  }
  const start = (t: PruefFilm): string => t.jpStart ?? String(t.jpYear ?? '')
  const neuesteZuerst = [...filme].sort((a, b) => start(b).localeCompare(start(a)))
  const gewaehlt = neuesteZuerst.map((t) => {
    const streams = t.streams.filter((s) => {
      if (s.platform !== plattform) return false
      const l = lage(t, s)
      zahl[l]++
      return l === 'beantwortet' || l === 'offen'
    })
    return { ...t, streams }
  })
  return { filme: gewaehlt, zahl }
}
