import { useEffect, useMemo, useRef } from 'react'
import { todayIso } from '@shared/time.ts'
import type { Dataset } from '../lib/data.ts'
import { useLang } from '../lib/i18n.tsx'
import { kinoFilme } from '../lib/kino-filme.ts'
import { datumKurz } from '../lib/news-text.ts'
import { useKachelBilderFrei } from '../lib/use-kachel-bilder.ts'
import { useUeberlaeuft } from '../lib/use-ueberlaeuft.ts'
import { KinoKarte } from './kino-karte.tsx'

/**
 * **Karussell für Kinofilme, die gerade laufen oder bald starten** (Daniel,
 * 17.09.2026: „füg oben bei news ein karussel hinzu für aktuell laufende und
 * kommende kinofilme").
 *
 * Quelle sind die Kino-Releases des Datensatzes. Laufende stehen vorn, dann die
 * kommenden nach Starttermin. Eine Karte öffnet das Detail-Panel.
 *
 * Zuerst lädt das vorderste Cover (am Handy das größte Bild der Seite), danach die übrigen und die Bilder der Liste (`beiFrei`): Sonst teilen sich
 * rund siebzig Bilder die Leitung.
 */
export function KinoKarussell({
  data,
  oeffne,
  beiFrei,
}: {
  data: Dataset
  oeffne: (titelId: number) => void
  beiFrei?: () => void
}): React.JSX.Element | null {
  const { t } = useLang()
  const leiste = useRef<HTMLUListElement>(null); const ueberlaeuft = useUeberlaeuft(leiste, data)
  const heute = todayIso()
  const filme = useMemo(() => kinoFilme(data, heute), [data, heute])
  const frei = useKachelBilderFrei(leiste, true)
  const erstes = filme.find((f) => data.titleById.get(f.titelId)?.coverImage)
  useEffect(() => {
    if (frei || !erstes) beiFrei?.()
  }, [frei, erstes, beiFrei])

  if (!filme.length) return null

  const blaettern = (richtung: 1 | -1) => {
    const el = leiste.current
    if (el) el.scrollBy({ left: richtung * el.clientWidth * 0.8, behavior: 'smooth' })
  }
  /* Ohne Jahr, solange es das laufende ist — „ab 26.01." im Januar 2027 wäre sonst mehrdeutig. */
  const kurz = (iso: string) => (iso.slice(0, 4) === heute.slice(0, 4) ? datumKurz(iso).slice(0, 6) : datumKurz(iso))

  return (
    <div className="mb-4">
      <div className="mb-1.5 flex items-center justify-between">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-ak-leise">
          {t('news.kino.titel')}
        </h2>
        <div className={ueberlaeuft ? 'hidden gap-1 sm:flex' : 'hidden'}>
          <button
            type="button"
            onClick={() => blaettern(-1)}
            aria-label={t('news.kino.zurueck')}
            className="rounded border border-ak-rand px-2 text-sm text-ak-leise hover:bg-ak-flaeche-2"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={() => blaettern(1)}
            aria-label={t('news.kino.weiter')}
            className="rounded border border-ak-rand px-2 text-sm text-ak-leise hover:bg-ak-flaeche-2"
          >
            ›
          </button>
        </div>
      </div>
      <ul ref={leiste} data-kino="" className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 [scrollbar-width:thin]">
        {filme.map((f) => (
          <KinoKarte key={f.titelId} film={f} data={data} heute={heute} bild={f === erstes ? 'zuerst' : frei ? 'frei' : 'wartet'} oeffne={oeffne} kurz={kurz} t={t} />
        ))}
      </ul>
    </div>
  )
}
