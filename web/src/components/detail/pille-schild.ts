/** Farbe und Text des Sprach-Schilds je Zustand; `DubStatusArt` wohnt in `pille.tsx` (hier nur als Typ gebraucht). */
import type { DubStatusArt } from './pille.tsx'
import { bereicheGekuerzt, dubBild, type DubBereich } from '@shared/dub-grenze.ts'

/* Kontrast (14.10.2026, dunkel / hell): belegt 10,0 / 5,5 und offen 6,2 / 5,6 aus `tools/design-kontrast.mjs`; Weiß auf dem Fremdangabe-Grau 7,6 von Hand gerechnet. */
const FREMDANGABE = 'bg-ak-fremd text-ak-auf-fremd'
export const STATUS_KLASSE: Record<Exclude<DubStatusArt, 'omu'>, string> = {
  belegt: 'bg-ak-gut text-ak-auf-gut',
  jwDeutsch: 'bg-ak-gut text-ak-auf-gut',
  justwatch: FREMDANGABE,
  schwester: FREMDANGABE,
  annahme: FREMDANGABE,
  anbieter: FREMDANGABE,
  offen: 'bg-ak-flaeche-2 text-ak-leise',
}
export const STATUS_TEXT = { belegt: 'detail.statusDeutsch', jwDeutsch: 'detail.statusDeutsch', justwatch: 'detail.statusJustwatch', schwester: 'detail.statusSchwester', annahme: 'detail.statusAnnahme', anbieter: 'detail.statusAnbieter', offen: 'detail.statusOffen' } as const

/** Schild-Arten: die Sprachzustände des Wegs plus „teilweise deutsch“ (mit Bereich) und „nur OmU“ (Ausgabe ohne deutschen Ton). */
export type SchildArt = DubStatusArt | 'teilweise' | 'nurOmu'

/**
 * **Das Schild steht nur bei Abweichung** (Daniel, 20.12.2026: „überall deutsch, das sieht komisch und redundant aus“).
 * Voll deutsch (belegt, JustWatch-Ton an genau dieser Seite) bleibt ohne sichtbares Schild; „Sprache offen“ entfällt, wo der Kopf
 * des Kastens es schon sagt; Untertitel-Wege zeigt die Seite nie. Alles Abgeleitete (laut JustWatch, Schwester-Shop, Annahme,
 * laut Anbieter) bleibt sichtbar: es ist Deutsch ohne eigenen Beleg am Weg und darf nicht wie ein Beleg aussehen.
 */
export function schildSichtbar(art: SchildArt, kopfOffen = false): boolean {
  if (art === 'belegt' || art === 'jwDeutsch' || art === 'omu') return false
  return art === 'offen' ? !kopfOffen : true
}

/** Voll deutsch: kein Schild, aber Tooltip und Vorlesetext sagen „deutsche Synchro“. */
export const istVollDeutsch = (art: SchildArt): boolean => art === 'belegt' || art === 'jwDeutsch'

/** Trägt diese Pille (oder Terminzeile) deutsche Synchro ohne Abweichung? Der Kasten sagt es dann im Kopf einmal für alle. */
export function pilleIstVollDeutsch(p: unknown): boolean {
  const props = (p as { props?: { vollDeutsch?: boolean; deutsch?: unknown } } | null)?.props
  return Boolean(props?.vollDeutsch ?? props?.deutsch)
}

/** Farbe der Schilder, die nicht aus `STATUS_KLASSE` kommen: Teilbereich in Grün (Deutsch ist dort belegt), „Nur OmU“ im Fehlerton (Kontrast `auf-fehler`/`fehler` ≥ 4,5 in `tools/design-kontrast.mjs`). */
export const SCHILD_KLASSE = {
  teilweise: 'bg-ak-gut text-ak-auf-gut',
  nurOmu: 'bg-ak-fehler text-ak-auf-fehler',
} as const

/**
 * Die deutschen Folgen einer **teilweise** deutschen Pille („1–155“), sonst `undefined`. Teilweise heißt: Es gibt deutsche Folgen **und**
 * entweder Folgen ohne deutschen Ton am selben Weg oder (nur bei abgeschlossener deutscher Fassung) Folgen, die der Anbieter nicht führt.
 * Bei einem laufenden Titel sind die noch fehlenden Folgen keine Abweichung.
 */
export function teilweiseBereich(dubRanges: DubBereich[] | undefined, folgen: number | undefined, abgeschlossen: boolean): string | undefined {
  const bild = dubBild(dubRanges, folgen)
  if (!bild?.deutsch.length) return undefined
  if (!bild.ohneTon.length && !(abgeschlossen && bild.nichtImAngebot.length)) return undefined
  const { text, rest } = bereicheGekuerzt(bild.deutsch)
  return rest ? `${text} +${rest}` : text
}
