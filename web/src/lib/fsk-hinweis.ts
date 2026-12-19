import type { Title } from '@shared/types.ts'
import type { TranslationKey } from './i18n.tsx'

/** Woher eine abgeleitete FSK stammt (`Title.fskQuelle`); gesetzt heißt: keine Freigabe. */
export type FskQuelle = NonNullable<Title['fskQuelle']>

/** Der Hinweistext je Quelle (Tooltip am Zeichen, Hinweis im Kopf); eine Funktion für beide Stellen, damit Zeichen und Hinweis nie auseinanderlaufen. */
export const FSK_HINWEIS: Record<FskQuelle, TranslationKey> = {
  justwatch: 'antwort.fskAnbieter',
  franchise: 'antwort.fskFranchise',
  'tmdb-geteilt': 'antwort.fskTmdbGeteilt',
  termin: 'antwort.fskAnbieter', // die Freigabe steht am Termin des Anbieters (ADN): derselbe Hinweis wie bei JustWatch
}

/** Das „≈“ vor der Angabe steht bei allem, was aus anderen Titeln geschlossen ist; der Anbieterwert ist eine fremde Einstufung, kein Schluss. */
export const FSK_GESCHLOSSEN: ReadonlySet<FskQuelle> = new Set<FskQuelle>(['franchise', 'tmdb-geteilt'])
