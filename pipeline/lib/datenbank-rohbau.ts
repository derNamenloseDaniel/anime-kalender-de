/**
 * Die ersten Karten der Datenbank im HTML von `/datenbank/` (28.12.2026): der Rohbau (`ansicht-rohbau.ts`) aus ihrer Kopfdatei. Mit gemerkten Listen, Filter oder Ecchi gilt
 * er nicht: Dann hat `bilderSkript` in `tools/vite-vorladen.ts` das erste Cover nicht vorgeladen, und daran erkennt es das Skript.
 */
import { createElement as h } from 'react'
import { DB_KOPF_DATEI, kopfSeite, type DatenbankKopf } from '../../shared/datenbank-kopf.ts'
import type { DataMeta } from '../../shared/types.ts'
import { nichts, zeichneRohbau, type Rohbau } from './ansicht-rohbau.ts'

/** Zwei Reihen: Sie füllen jedes Handy bis `ROHBAU_HOEHE` (`rohbau-skript.ts`). */
export const ROHBAU_KARTEN = 4

/** Das HTML der ersten Bildschirmseite für `heute`; leer, wenn die Kopfdatei an diesem Tag nicht gilt. */
export async function datenbankHtml(kopf: DatenbankKopf, meta: DataMeta, heute: string): Promise<string> {
  const seite = kopfSeite(kopf, heute)
  if (seite.stand !== heute || seite.titles.length < ROHBAU_KARTEN) return ''
  const liste = seite.titles.slice(0, ROHBAU_KARTEN)
  return zeichneRohbau('datenbank', async () => {
    const [{ DatenbankBereich }, { baueDataset }, { EMPTY_FILTERS }] = await Promise.all([
      import('../../web/src/components/DatenbankBereich.tsx'),
      import('../../web/src/lib/data.ts'),
      import('../../web/src/lib/filters.ts'),
    ])
    return h(DatenbankBereich, {
      data: baueDataset(liste, kopf.releases, [], meta),
      route: { view: 'datenbank', date: heute, filters: EMPTY_FILTERS },
      navigate: nichts,
      setFilters: nichts,
      geladen: true,
      titles: { liste, fundstellen: new Map() },
      quelle: liste,
      grouped: false,
      onGroupedChange: nichts,
      ohneSynchro: false,
      onOhneSynchroChange: nichts,
      laedt: false,
      teil: seite.gesamt,
      favorites: new Set<number>(),
      hidden: new Set<number>(),
      onToggleFavorite: nichts,
      onToggleHidden: nichts,
    })
  })
}

export const DATENBANK_ROHBAU: Rohbau<DatenbankKopf> = { ansicht: 'datenbank', kopfDatei: DB_KOPF_DATEI, html: datenbankHtml }
