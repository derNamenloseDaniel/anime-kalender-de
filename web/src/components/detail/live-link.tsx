import { Tooltip } from '../ui.tsx'

/** Spielzeichen (Dreieck): gefüllt, solange die Sendung läuft, sonst nur der Umriss. */
function SpielZeichen({ gefuellt }: { gefuellt: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" width={14} height={14} className="size-3.5 shrink-0" fill={gefuellt ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinejoin="round">
      <path d="M7 4v16l13-8z" />
    </svg>
  )
}

const RUHIG = 'border border-ak-leise/60 text-t4 text-ak-leise hover:border-ak-leise hover:text-ak-text'
const LAEUFT = 'bg-ak-akzent text-t3 font-semibold text-ak-auf-akzent hover:bg-ak-akzent-hover'

/**
 * Führt zum Livestream des Senders. Vor der Sendung ein kleiner grauer Umriss, gefüllt erst, wenn sie läuft (Daniel, 27.12.2026:
 * zwölf Tage vorher sah der Knopf aus, als liefe der Film gerade). Der Hinweis gehört zum vorgelesenen Namen, der sichtbare Text steht vorn (WCAG 2.5.3).
 */
export function LiveLink({ url, text, hinweis, laeuft }: { url: string; text: string; hinweis: string; laeuft: boolean }) {
  return (
    <Tooltip text={hinweis} seite="oben" eigenerFokus className="mt-3.5 max-w-full">
      <a href={url} target="_blank" rel="noopener" aria-label={`${text}. ${hinweis}`} data-live={laeuft ? 'laeuft' : 'ruhig'} className={`inline-flex min-h-11 min-w-0 items-center gap-2 rounded-full px-4 transition ${laeuft ? LAEUFT : RUHIG}`}>
        <SpielZeichen gefuellt={laeuft} />
        <span className="truncate">{text}</span>
      </a>
    </Tooltip>
  )
}
