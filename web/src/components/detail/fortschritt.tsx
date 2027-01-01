import { nowHhMm, todayIso } from '@shared/time.ts'
import type { Title } from '@shared/types.ts'
import type { Dataset } from '../../lib/data.ts'
import { useLang } from '../../lib/i18n.tsx'
import { neuesteErschienen, neuSeitGesehen, useGesehen } from '../../lib/gesehen.ts'
import { Tooltip } from '../ui.tsx'
import type { Antwort } from './antwort-typ.ts'
import { verfuegbareFolgen } from './verfuegbare-folgen.ts'

/** „alle gesehen“: gesperrt, sobald die neueste Folge eingetragen ist. */
const ALLE_KNOPF =
  'min-h-11 cursor-pointer rounded-full border border-ak-rand px-4 font-semibold transition enabled:hover:bg-ak-flaeche-2 disabled:cursor-default disabled:opacity-45'

/**
 * „Gesehen bis Folge n" im Panel eines Favoriten — seit dem 26.09.2026 hier statt im entfallenen
 * Favoriten-Reiter. Gezählt wird bis zur neuesten erschienenen Folge des Kalenders; ohne Termin dort bis zu dem, was der Antwortkasten
 * als verfügbar nennt (`verfuegbareFolgen`). „N neu“ zählt nur Kalendertermine. Ein Film und eine Einzelfolge bekommen ein Häkchen.
 */
export function Fortschritt({ data, title, antwort }: { data: Dataset; title: Title; antwort: Antwort | undefined }) {
  const { t } = useLang()
  const [bis, setzen] = useGesehen(title.id)
  const heute = todayIso()
  const imKalender = neuesteErschienen(data.events, title.id, heute, nowHhMm())
  const neueste = Math.max(imKalender, verfuegbareFolgen(antwort, { title, releases: data.releasesByTitle.get(title.id), heute }))
  if (!neueste) return null
  if (neueste === 1 && (title.format === 'MOVIE' || title.episodes === 1)) return <GesehenHaken gesehen={(bis ?? 0) >= 1} setzen={(an) => setzen(an ? 1 : undefined)} />
  const neu = neuSeitGesehen(bis, imKalender)
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-ak-rand bg-ak-flaeche px-4 py-2 text-t3 text-ak-text">
      <Tooltip text={t('fav.gesehenHinweis', { n: neueste })} seite="unten" ohneTabHalt>
        <label className="flex items-center gap-2">
          <span className="font-semibold">{t('fav.gesehenBis')}</span>
          <input
            type="number"
            min={0}
            max={neueste}
            value={bis ?? ''}
            placeholder="–"
            onChange={(e) => {
              const wert = e.target.value === '' ? undefined : Math.min(neueste, Math.max(0, Number(e.target.value)))
              /* Gekappt ins Feld zurück: Bleibt der Zustand gleich, setzt Preact die Eingabe nicht selbst zurück. */
              if (wert !== undefined && wert !== Number(e.target.value)) e.target.value = String(wert)
              setzen(wert)
            }}
            className="w-16 rounded-lg border border-ak-rand bg-transparent px-2 py-1 text-right tabular-nums"
          />
          <span className="text-ak-leise">/ {neueste}</span>
        </label>
      </Tooltip>
      <button type="button" disabled={(bis ?? 0) >= neueste} onClick={() => setzen(neueste)} className={ALLE_KNOPF}>
        {t('fav.alleGesehen')}
      </button>
      {neu > 0 && (
        <span className="rounded-full bg-ak-akzent/15 px-2 py-0.5 text-t4 font-bold text-ak-akzent-text">{t('fav.neuSeit', { n: neu })}</span>
      )}
    </div>
  )
}

function GesehenHaken({ gesehen, setzen }: { gesehen: boolean; setzen: (an: boolean) => void }) {
  const { t } = useLang()
  return (
    <label className="flex min-h-11 cursor-pointer items-center gap-2 rounded-2xl border border-ak-rand bg-ak-flaeche px-4 py-2 text-t3 font-semibold text-ak-text">
      <input type="checkbox" checked={gesehen} onChange={(e) => setzen(e.target.checked)} className="h-4 w-4 shrink-0 accent-ak-akzent" />
      {t('verpasst.gesehen')}
    </label>
  )
}
