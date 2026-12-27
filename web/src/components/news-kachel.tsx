import { createContext, useContext } from 'react'
import { type NewsEintrag } from '@shared/types.ts'
import { coverBild } from '../lib/cover.ts'
import { useHoverCover } from './kalender/HoverCover.tsx'

const KACHEL = 'h-14 w-10 shrink-0 rounded'

/** Ob die Bilder der Liste laden dürfen: `NewsView` hält sie zurück, bis das vorderste Kinocover zu sehen ist. */
export const NewsBilderFrei = createContext(true)

/**
 * Das Bild einer News-Zeile. Ohne Cover steht eine graue Fläche.
 */
export function NewsCover({ e }: { e: NewsEintrag }): React.JSX.Element {
  const { zeiger, vorschau } = useHoverCover(e.cover)
  const frei = useContext(NewsBilderFrei)
  if (e.cover) {
    return (
      <span {...zeiger} className={KACHEL}>
        {frei && <img {...coverBild(e.cover, 40)} alt="" loading="lazy" className="size-full rounded object-cover" />}
        {vorschau}
      </span>
    )
  }
  return <span className={`${KACHEL} bg-ak-flaeche-2`} />
}

/** Die Datum-Plakette auf dem Kino-Cover. */
export function KinoPlakette({ kommt, text }: { kommt: boolean; text: string }): React.JSX.Element {
  return (
    <span className={`absolute left-1 top-1 rounded px-1 py-px text-[11px] font-semibold ${kommt ? 'bg-[rgba(8,12,18,.8)] text-white' : 'bg-ak-akzent text-ak-auf-akzent'}`}>
      {text}
    </span>
  )
}
