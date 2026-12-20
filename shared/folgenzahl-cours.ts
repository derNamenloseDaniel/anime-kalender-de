/**
 * **Belegleiter der Folgenzahl** (Daniel, 20.12.2026): Aus einer Cours-Aussage einer Quelle („zwei aufeinanderfolgende Cours“)
 * leitet der Bau eine Folgenzahl ab. Gespeichert wird die Tatsache (`Schedule.cours`), nie die Zahl; sie bleibt „≈“.
 *
 * Stufen, von oben nach unten (eine niedrigere überschreibt nie eine höhere):
 * 1. ausdrückliche Gesamtzahl (Anbieter, AniList, aniSearch ohne „vorläufig“, Disc-Listen) — belegt, ohne „≈“
 * 2. Cours-Aussage (`episodeCountSource: 'cours'`) — „≈“, mit Quelle und Datum im Hinweis
 * 3. aniSearch „vorläufig“ (`'anisearch'`) — „≈“
 * 4. Pauschale zwölf — „≈“
 *
 * Die Zahlen je Cours sind gemessen, nicht angenommen: Median je Gruppe, beendete TV-Serien ab 2015 in `public/data/titles.json`
 * (778 Serien; 1 Cour 8–16 Folgen n=647: Q1 12, Median 12, Q3 12; 2 Cours 20–30 n=103: Q1 24, Median 24, Q3 25, P10 22, P90 25;
 * 4 Cours 44–56 n=9: Q1 50, Median 51, Q3 52). Der Einzelwert genügt: vier von fünf Serien liegen bei zwei Cours in 22–25, also
 * höchstens zwei Folgen daneben; eine Spanne („22–26“) wäre in Marke, Kalender und ICS („Folge 3/≈24“) nicht darstellbar.
 * Vier Cours: 50 statt des Medians 51 (nur neun Serien; die niedrigere Zahl erzeugt weniger Termine, die es vielleicht nicht gibt).
 * Drei Cours: 36 = 3 × 12, nicht gemessen (kaum Serien mit drei durchgehenden Cours).
 */
import type { CoursAussage } from './cours-typ.ts'
import type { Schedule } from './types.ts'

/** Folgen je Anzahl Cours (Median der Messung, siehe oben). */
export const COURS_FOLGEN: Readonly<Record<CoursAussage['anzahl'], number>> = { 1: 12, 2: 24, 3: 36, 4: 50 }

/** Eine geteilte Reihe (Split-Cour) wird nur mit Cour 1 geplant; Cour 2 hat noch keinen Termin. */
export function coursFolgenzahl(anzahl: CoursAussage['anzahl'], geteilt?: boolean): number {
  return geteilt ? COURS_FOLGEN[1] : COURS_FOLGEN[anzahl]
}

const datumDe = (iso: string): string => `${iso.slice(8, 10)}.${iso.slice(5, 7)}.${iso.slice(0, 4)}`

/** „2 Cours laut ANN, 10.11.2026“ — der Satz, den Tooltip und Kalendereintrag nennen; leer, wo die Zahl nicht aus einer Cours-Aussage stammt. */
export function coursHinweis(s: Pick<Schedule, 'episodeCountAssumed' | 'episodeCountSource' | 'cours'>): string | undefined {
  const c = s.cours
  if (!s.episodeCountAssumed || s.episodeCountSource !== 'cours' || !c) return undefined
  const zahl = c.geteilt ? `${c.anzahl} Cours (geteilt)` : `${c.anzahl} ${c.anzahl === 1 ? 'Cour' : 'Cours'}`
  return `${zahl} laut ${c.quelle}, ${datumDe(c.datum)}${c.geteilt ? ' – Cour 2 ohne Termin' : ''}`
}

/** Das Feld `zahlHinweis` eines Termins — leer, wo die Zahl nicht aus einer Cours-Aussage stammt. */
export function zahlHinweisFeld(s: Parameters<typeof coursHinweis>[0]): { zahlHinweis?: string } {
  const hinweis = coursHinweis(s)
  return hinweis ? { zahlHinweis: hinweis } : {}
}

/**
 * Setzt die abgeleitete Zahl an einen Termin ohne ausdrückliche Gesamtzahl. `mindestens` ist die höchste bereits gesichtete Folge:
 * Eine Ableitung unter dem, was gesendet wurde, wäre widerlegt. Das „≈“ bleibt immer.
 */
export function wendeCoursAn(s: Schedule, aussage: CoursAussage, mindestens = 0): boolean {
  if (s.episodeCount && !s.episodeCountAssumed) return false // Stufe 1 bleibt, eine niedrigere überschreibt sie nie
  s.episodeCount = Math.max(coursFolgenzahl(aussage.anzahl, aussage.geteilt), mindestens)
  s.episodeCountAssumed = true
  s.episodeCountSource = 'cours'
  s.cours = aussage
  return true
}

/** Nimmt `cours` weg, wo die Zahl nicht mehr aus ihr stammt (belegt, von AniList abgelöst, durchgezählt); liefert die Kennungen. */
export function raeumeCoursAuf(releases: { slug: string; schedule: Schedule }[]): string[] {
  const weg: string[] = []
  for (const r of releases) {
    if (!r.schedule.cours || (r.schedule.episodeCountAssumed && r.schedule.episodeCountSource === 'cours')) continue
    delete r.schedule.cours
    weg.push(r.slug)
  }
  return weg
}

/**
 * **Eine Zahl nahe der gesendeten Folgen ist keine Gesamtzahl** (Falle, 20.12.2026, Devils' Crest): Die en-Wikipedia-Tabelle hatte neun Zeilen,
 * gesendet waren acht, die neunte war angekündigt; TMDB listete drei, Crunchyroll bei PSYREN sieben. Bei einer laufenden Serie belegt
 * eine Zahl höchstens gesendet + 1 nichts — es sei denn, eine zweite, unabhängige Quelle nennt dieselbe Zahl.
 */
export function istGesamtzahlGlaubwuerdig(zahl: number, gesendet: number, laufend: boolean, unabhaengigBestaetigt = false): boolean {
  if (!laufend || unabhaengigBestaetigt) return true
  return zahl > gesendet + 1
}
