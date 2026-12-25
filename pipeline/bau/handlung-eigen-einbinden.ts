import { log, warn } from '../lib/util.ts'
import { anisearchKanonisch, anisearchSeite } from '../lib/anisearch-seite.ts'
import { eigeneHandlungFehler, eigeneTexteAktiv, ladeEigeneHandlungen, type EigeneHandlung } from '../lib/handlung-eigen.ts'
import { type SynopsisEintrag } from './13-1-anreichern.ts'

/** Der Eintrag eines eigenen Textes in `public/data/synopses/`: Text, erste Quelle als `deSource`, alle Quellen samt Lizenz in `eigen`. */
function eigenerEintrag(e: EigeneHandlung, bisher: SynopsisEintrag | undefined, anisearchId: number | undefined): SynopsisEintrag {
  const quellen = e.quellen.map((q) => ({ name: q.name, url: anisearchKanonisch(q.url) }))
  return {
    ...bisher,
    de: e.text,
    deSource: quellen[0]!,
    eigen: { quellen, lizenz: e.lizenz, ...(e.umfang === 'reihe' ? { reihe: true as const } : {}) },
    ...(anisearchId === undefined ? {} : { asUrl: anisearchSeite(anisearchId) }),
  }
}

/**
 * **Eigene Texte für Titel ohne jede deutsche Handlung** (nach `baueAuslieferung`, wenn aniSearch, Archiv und TMDB ihren Platz hatten).
 * `hinterToggle` = `ohne-synchro.json`: Auch dort gilt der eigene Text (25.12.2026, Januar-Starts zeigten die Handlung des Vorgängers); das Panel lädt dieselbe Gruppendatei.
 * Eine fehlerhafte Datei bricht den Bau ab; ein Eintrag, der nicht mehr gebraucht wird, steht als Warnung im Protokoll.
 */
export function ergaenzeEigeneHandlungen(synopses: Record<number, SynopsisEintrag>, titel: { id: number; anisearchId?: number }[], hinterToggle: { id: number; anisearchId?: number }[]): number {
  const eintraege = ladeEigeneHandlungen()
  const fehler = eigeneHandlungFehler(eintraege)
  if (fehler.length) throw new Error(`data/handlung-eigen.yaml fehlerhaft:\n${fehler.join('\n')}`)
  /* Der sichtbare Eintrag steht hinten und gewinnt, falls eine Kennung in beiden Listen steht. */
  const asIds = new Map([...hinterToggle, ...titel].map((t) => [t.id, t.anisearchId]))
  const { aktiv, ungenutzt } = eigeneTexteAktiv(eintraege, (id) => !!synopses[id]?.de, (id) => asIds.has(id))
  for (const u of ungenutzt) warn(`Eigene Handlung ${u.id} ungenutzt (${u.grund}) — Eintrag in data/handlung-eigen.yaml löschen`)
  for (const e of aktiv) synopses[e.id] = eigenerEintrag(e, synopses[e.id], asIds.get(e.id))
  log(`Eigene Handlungstexte: ${aktiv.length} eingebunden, ${ungenutzt.length} ungenutzt`)
  return aktiv.length
}
