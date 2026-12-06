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
  return (
    <p className="text-t4 text-ak-leise">
      <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center underline decoration-dotted underline-offset-2 hover:text-ak-text">
        {T('antwort.ankuendigungQuelle', { anbieter, datum: formatDate(a.stand) })}
        <span aria-hidden="true">&nbsp;↗</span>
      </a>
    </p>
  )
}
