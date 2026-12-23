import type { HTMLAttributes } from 'react'

/** Streifen über die volle Breite am unteren Rand eines Covers (Kachel „ohne Synchro“, Art am Poster im Panel); Farbe und Schrift gibt der Aufrufer. */
export function CoverStreifen({ className, ...rest }: HTMLAttributes<HTMLSpanElement>) {
  return <span {...rest} className={`absolute inset-x-0 bottom-0 px-1.5 py-1 text-center uppercase tracking-wide ${className ?? ''}`} />
}
