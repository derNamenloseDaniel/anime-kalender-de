import type { ReleaseEvent } from '@shared/types.ts'
import { formateJeDatum, istKommend, type Variante } from './disc-varianten.ts'

/*
  Kalendertermine für Disc-Varianten, die nur ein aniSearch-Artikel kennt (Daniel, 06.12.2026: „Warum kalender icon nicht bei allen
  einträgen?“). Der Termin kommt aus dem Artikel; kein Datum, kein Knopf. Sie leben nur im Knopf: Kalender-Abo, Newsletter und
  „Meine Woche“ lesen den Bestand und kennen sie nicht.
*/

const VOLLES_DATUM = /^\d{4}-\d{2}-(?!00)\d{2}$/

const FORMAT_NAME = { b: 'Blu-ray', d: 'DVD', u: '4K UHD' } as const

/** Die Artikelnummer aus der Quelladresse der Variante („…/article/123“); ohne Artikel keine Kennung. */
const artikelNummer = (quelle?: string): string => /article\/(\d+)/.exec(quelle ?? '')?.[1] ?? ''

/**
 * Die künftigen Termine einer Variante ohne Bestandstermin, je Datum einer (Blu-ray 13.03., DVD 19.03. sind zwei).
 * Die Kennung `anisearch-artikel-<Nr>@<Datum>` stammt aus dem Artikel und kollidiert nicht mit `<slug>@<Datum>` des Bestands.
 */
export function aniSearchTermine(v: Variante, titel: { id: number; name: string }, today: string): ReleaseEvent[] {
  const artikel = artikelNummer(v.quelle)
  if (v.release || !artikel || !v.quelle) return []
  const gruppen = formateJeDatum(v).filter((g) => VOLLES_DATUM.test(g.datum) && istKommend(g.datum, today))
  const basis = [titel.name, [v.name, v.edition].filter(Boolean).join(' · ')].filter(Boolean).join(' – ')
  return gruppen
    .sort((a, b) => a.datum.localeCompare(b.datum))
    .map((g) => ({
      id: `anisearch-artikel-${artikel}@${g.datum}`,
      releaseSlug: `anisearch-artikel-${artikel}`,
      titleId: titel.id,
      date: g.datum,
      releaseType: 'disc',
      platform: 'disc',
      /* Gibt es mehrere Tage, sagt der Name, welches Format an welchem Tag erscheint. */
      name: gruppen.length > 1 ? `${basis} · ${g.formate.map((f) => FORMAT_NAME[f]).join(' + ')}` : basis,
      quelle: v.quelle,
    }))
}
