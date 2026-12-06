import { ankuendigungOffen } from '@shared/ankuendigung.ts'
import { formatDate } from '@shared/time.ts'
import { PLATFORMS, type Title } from '@shared/types.ts'
import { type Antwort } from './antwort-typ.ts'

/**
 * Der Beleg unter „Netflix ab 25.06.2027 · deutsche Fassung noch offen“: „Laut Netflix, Stand 04.12.2026 ↗“ als Link zur Quelle
 * (Daniel, 06.12.2026). Nur bei einer Ankündigung mit offener Fassung (`ankuendigungOffen`), sonst nichts.
 */
export function OffeneAnkuendigungQuelle({ title, antwort, T }: { title: Title; antwort: Antwort; T: (k: string, v?: Record<string, string | number>) => string }) {
  const a = ankuendigungOffen(title, antwort.art)
  const url = a?.quellen[0]
  if (!a || !url) return null
  const anbieter = PLATFORMS[a.platform]?.name ?? a.platform
  const LINK = 'inline-flex min-h-11 items-center underline decoration-dotted underline-offset-2 hover:text-ak-text'
  return (
    <div className="text-t4 text-ak-leise">
      {/* Der Grund der Erwartung steht mit Beleg-Link da: erwartet ist weder angekündigt noch belegt. */}
      {a.erwartet && (
        <p>
          <a href={a.erwartet.beleg} target="_blank" rel="noopener noreferrer" title={a.erwartet.vorstaffel} className={LINK}>
            {T('antwort.erwartetGrund', { anbieter })}
            <span aria-hidden="true">&nbsp;↗</span>
          </a>
        </p>
      )}
      <p>
        <a href={url} target="_blank" rel="noopener noreferrer" className={LINK}>
          {T('antwort.ankuendigungQuelle', { anbieter, datum: formatDate(a.stand) })}
          <span aria-hidden="true">&nbsp;↗</span>
        </a>
      </p>
    </div>
  )
}
