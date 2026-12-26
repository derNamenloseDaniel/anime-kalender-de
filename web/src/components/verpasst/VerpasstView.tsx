import '../../lib/i18n-spaet.ts' // Texte der nachgeladenen Ansichten
import { useState } from 'react'
import { nowHhMm, todayIso } from '@shared/time.ts'
import type { Dataset } from '../../lib/data.ts'
import { gesehenLesen, gesehenSchreiben, useFremdesGesehen } from '../../lib/gesehen.ts'
import { useLang, type TranslationKey } from '../../lib/i18n.tsx'
import { Ladeplatz } from '../Ladeplatz.tsx'
import { verfuegbarLautPanel } from '../../lib/verpasst-stream.ts'
import { VERPASST_BEREICHE, naechsterWechsel, ordneVerpasst, verpasstTag, type VerpasstBereich, type VerpasstEintrag } from '../../lib/verpasst.ts'
import { useNeuZeichnenUm } from '../../lib/zeitpunkt-takt.ts'
import { VerpasstKarte } from './VerpasstKarte.tsx'
import { VerpasstKopf, VerpasstNichts } from './VerpasstKopf.tsx'

const UEBERSCHRIFT: Record<VerpasstBereich, TranslationKey> = {
  einmal: 'verpasst.einmal',
  mehrmals: 'verpasst.mehrmals',
  katalog: 'verpasst.katalog',
  kino: 'verpasst.kino',
  tvHandel: 'verpasst.tvHandel',
}

/**
 * **„Verpasst?“** (Daniel, 07.12.2026): Favoriten mit Erschienenem, das noch nicht gesehen ist, in fünf Bereichen
 * (`ordneVerpasst`). Gelesen wird bei jedem Zeichnen, damit ein im Panel geänderter Stand nach dem Schließen gilt.
 * Bleibt der Reiter offen, zeichnet er neu, sobald ein Termin eines Favoriten erscheint oder der Berliner Tag wechselt und „Heute“/„Gestern“ weiterrutschen (`naechsterWechsel`).
 */
export function VerpasstView({ data, favorites, oeffne }: { data: Dataset; favorites: Set<number>; oeffne: (id: number) => void }) {
  const { t } = useLang()
  const [, neuZeichnen] = useState(0)
  useFremdesGesehen()
  const [zuletzt, setZuletzt] = useState<{ id: number; name: string; vorher?: number }>()
  /* Aus `meta.json` allein (`data.teil`) steht nur der Kopf; die Liste der Favoriten kommt mit dem vollen Datensatz. */
  const wartetAufVoll = data.teil === true && favorites.size > 0
  const heute = todayIso()
  const jetzt = nowHhMm()
  const eintraege = ordneVerpasst(data.events, favorites, gesehenLesen(), heute, jetzt, verfuegbarLautPanel(data, heute, jetzt))
  useNeuZeichnenUm(naechsterWechsel(data.events, favorites, eintraege, heute, jetzt), () => neuZeichnen((n) => n + 1))
  const setze = (id: number, bis: number | undefined) => {
    gesehenSchreiben(id, bis)
    neuZeichnen((n) => n + 1)
  }
  const gesehen = (e: VerpasstEintrag, name: string) => {
    setZuletzt({ id: e.titelId, name, vorher: gesehenLesen()[e.titelId] })
    setze(e.titelId, e.allesGesehen)
  }
  return (
    <section aria-labelledby="verpasst-titel" className="mx-auto max-w-6xl px-4 py-5">
      <VerpasstKopf />
      {zuletzt && (
        <p role="status" className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          {t('verpasst.eingetragen', { name: zuletzt.name })}
          <button
            type="button"
            onClick={() => {
              setze(zuletzt.id, zuletzt.vorher)
              setZuletzt(undefined)
            }}
            className="min-h-11 cursor-pointer font-bold text-ak-akzent-text underline"
          >
            {t('verpasst.rueckgaengig')}
          </button>
        </p>
      )}
      {wartetAufVoll && <Ladeplatz />}
      {eintraege.length === 0 && !wartetAufVoll && <VerpasstNichts text={favorites.size ? 'verpasst.leer' : 'verpasst.keineFavoriten'} />}
      {VERPASST_BEREICHE.map((b) => {
        const liste = eintraege.filter((e) => e.bereich === b)
        return (
          liste.length > 0 && (
            <div key={b} className="mt-5">
              <h2 className="mb-2 text-sm font-bold text-ak-leise">
                {t(UEBERSCHRIFT[b])} <span className="font-normal">· {liste.length}</span>
              </h2>
              <ul className={`grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3${liste.some((e) => verpasstTag(e, heute)) ? ' pt-3' : ''}`}>
                {liste.map((e) => (
                  <VerpasstKarte key={e.titelId} e={e} tag={verpasstTag(e, heute)} data={data} jahr={heute.slice(0, 4)} oeffne={oeffne} gesehen={gesehen} />
                ))}
              </ul>
            </div>
          )
        )
      })}
    </section>
  )
}
