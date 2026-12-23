import type { HTMLAttributes } from 'react'

/** Streifen am unteren Rand eines Covers (Kachel „ohne Synchro“ und „Synchro angekündigt“, Art am Poster im Panel); Lage, Farbe und Schrift gibt der Aufrufer. */
export function CoverStreifen({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return <span {...rest} className={`px-1.5 py-1 text-center uppercase tracking-wide ${className ?? ''}`} />
}
