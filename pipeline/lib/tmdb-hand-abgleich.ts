/**
 * Abgleich der Handzuordnungen (`data/tmdb-von-hand.yaml`, AniList-Titel → TMDB-Eintrag) gegen die AniList-Daten im Repo:
 * Name, Startdatum, Folgenzahl. Reine Funktionen ohne Dateizugriff; der Aufrufer (`tools/tmdb-hand-abgleich.ts`) liest die Dateien.
 * Nur Messung: sie meldet Abweichungen, korrigiert nichts.
 */
import type { VonHandEintrag } from './tmdb-von-hand.ts'

export interface AniListMedia {
  title?: { romaji?: string | null; english?: string | null; native?: string | null }
  episodes?: number | null
  startDate?: { year?: number | null; month?: number | null; day?: number | null }
}
export interface TmdbFolge {
  s: number
  e: number
  datum?: string | null
}

/** Höchstabstand zwischen AniList-Start und TMDB-Erstausstrahlung in Tagen; TMDB führt manche Serien mit Streaming- statt TV-Datum. */
export const DATUM_TOLERANZ_TAGE = 31

export type Feld = 'Name' | 'Startdatum' | 'Folgenzahl'
export interface Abweichung {
  anilistId: number
  tmdbId: number
  titel: string
  feld: Feld
  anilist: string
  tmdb: string
}
export interface Bilanz {
  abweichungen: Abweichung[]
  /** Geprüft je Feld (beide Seiten vorhanden). */
  geprueft: Record<Feld, number>
  /** Übersprungen je Feld, weil eine Seite fehlt. */
  unpruefbar: Record<Feld, number>
  ohneEintrag: number[]
  ohneAnilist: number[]
}

/** Kleinschreibung, nur Buchstaben und Ziffern (Unicode), damit „Dragonball Z“ und „Dragon Ball Z“ zusammenfallen. */
export function normiere(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
}

/** Gleich oder einer enthält den anderen (ab 4 Zeichen, sonst reicht ein Zufallstreffer). */
export function nameGleich(a: string, b: string): boolean {
  const x = normiere(a)
  const y = normiere(b)
  if (!x || !y) return false
  if (x === y) return true
  const [kurz, lang] = x.length <= y.length ? [x, y] : [y, x]
  return kurz.length >= 4 && lang.includes(kurz)
}

function anilistNamen(m: AniListMedia): string[] {
  return [m.title?.romaji, m.title?.english, m.title?.native].filter((n): n is string => !!n)
}

function anilistStart(m: AniListMedia): string | undefined {
  const { year, month, day } = m.startDate ?? {}
  if (!year) return undefined
  const p = (n: number) => String(n).padStart(2, '0')
  return month ? (day ? `${year}-${p(month)}-${p(day)}` : `${year}-${p(month)}`) : String(year)
}

/** Erstes Datum je Staffel ab 1 (Staffel 0 sind Specials), nach Datum sortiert; ein TMDB-Eintrag führt oft mehrere AniList-Titel als Staffeln. */
export function tmdbStarts(folgen: TmdbFolge[]): string[] {
  const je = new Map<number, string>()
  for (const f of folgen) {
    if (f.s < 1 || !f.datum) continue
    const alt = je.get(f.s)
    if (!alt || f.datum < alt) je.set(f.s, f.datum)
  }
  return [...je.values()].sort()
}

/** Abstand in Tagen bei gleicher Genauigkeit; nur Jahr (Rückfall `jpYear`, Saisonjahr): ±1 Jahr, nur Monat: gleicher Monat. */
export function datumAbweichung(anilist: string, tmdb: string): boolean {
  if (anilist.length === 4) return Math.abs(Number(anilist) - Number(tmdb.slice(0, 4))) > 1
  if (anilist.length < 10) return !tmdb.startsWith(anilist)
  const tage = Math.abs(Date.parse(anilist) - Date.parse(tmdb.slice(0, 10))) / 86_400_000
  return !(tage <= DATUM_TOLERANZ_TAGE)
}

/** Folgenzahlen der TMDB-Staffeln ab 1: Gesamtzahl und je Staffel (ein Franchise-Eintrag bei TMDB führt mehrere AniList-Titel). */
export function tmdbZahlen(folgen: TmdbFolge[]): { gesamt: number; jeStaffel: number[] } {
  const je = new Map<number, number>()
  for (const f of folgen) if (f.s >= 1) je.set(f.s, (je.get(f.s) ?? 0) + 1)
  return { gesamt: [...je.values()].reduce((a, b) => a + b, 0), jeStaffel: [...je.values()] }
}

export interface Eingabe {
  eintraege: VonHandEintrag[]
  /** AniList-Daten je Kennung. */
  anilist: Record<string, AniListMedia | undefined>
  /** `data/tmdb-titles.json`: Name bei TMDB je AniList-Kennung. */
  tmdbTitel: Record<string, { nameDe?: string } | undefined>
  /** `data/tmdb-folgen.json`: Folgen je AniList-Kennung. */
  tmdbFolgen: Record<string, { tmdbId?: number; folgen?: TmdbFolge[] } | undefined>
}

export function gleicheAb(e: Eingabe): Bilanz {
  const b: Bilanz = {
    abweichungen: [],
    geprueft: { Name: 0, Startdatum: 0, Folgenzahl: 0 },
    unpruefbar: { Name: 0, Startdatum: 0, Folgenzahl: 0 },
    ohneEintrag: [],
    ohneAnilist: [],
  }
  for (const h of e.eintraege) {
    if (!h.anilistId || !h.tmdbId || h.ohne) {
      if (h.ohne) b.ohneEintrag.push(h.anilistId)
      continue
    }
    const k = String(h.anilistId)
    const m = e.anilist[k]
    if (!m) {
      b.ohneAnilist.push(h.anilistId)
      continue
    }
    const namen = anilistNamen(m)
    const titel = namen[0] ?? k
    const melde = (feld: Feld, anilist: string, tmdb: string) =>
      b.abweichungen.push({ anilistId: h.anilistId, tmdbId: h.tmdbId!, titel, feld, anilist, tmdb })
    pruefeName(e.tmdbTitel[k]?.nameDe, namen, b, melde)
    const folgen = e.tmdbFolgen[k]?.tmdbId === h.tmdbId ? e.tmdbFolgen[k]?.folgen : undefined
    pruefeStart(folgen, anilistStart(m), b, melde)
    pruefeZahl(folgen, m.episodes, b, melde)
  }
  return b
}

type Melde = (feld: Feld, anilist: string, tmdb: string) => void

function pruefeName(tmdbName: string | undefined, namen: string[], b: Bilanz, melde: Melde): void {
  if (!tmdbName || !namen.length) return void b.unpruefbar.Name++
  b.geprueft.Name++
  if (!namen.some((n) => nameGleich(n, tmdbName))) melde('Name', namen.join(' / '), tmdbName)
}

function pruefeStart(folgen: TmdbFolge[] | undefined, start: string | undefined, b: Bilanz, melde: Melde): void {
  const t = folgen ? tmdbStarts(folgen) : []
  if (!t.length || !start) return void b.unpruefbar.Startdatum++
  b.geprueft.Startdatum++
  if (t.every((d) => datumAbweichung(start, d))) melde('Startdatum', start, `${t.length} Staffelstarts, erster ${t[0]}, letzter ${t[t.length - 1]}`)
}

function pruefeZahl(folgen: TmdbFolge[] | undefined, episodes: number | null | undefined, b: Bilanz, melde: Melde): void {
  const z = folgen && tmdbZahlen(folgen)
  if (!z?.gesamt || !episodes) return void b.unpruefbar.Folgenzahl++
  b.geprueft.Folgenzahl++
  if (z.gesamt !== episodes && !z.jeStaffel.includes(episodes)) {
    melde('Folgenzahl', String(episodes), `${z.gesamt} (Staffeln: ${z.jeStaffel.join('+')})`)
  }
}
