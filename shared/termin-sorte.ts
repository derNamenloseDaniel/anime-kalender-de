import type { ReleaseEvent } from './types.ts'

/** In welchem Topf der Woche ein Termin steht: Streaming (dazu Kino), „Im Handel“ oder „Im Fernsehen“. Danach zählen Tageskopf, Kopfzeile und Seitenbau. */
export type TerminSorte = 'stream' | 'disc' | 'tv'

/** Disc-Termine sind eine eigene Sorte: Sie gehören nicht in den Stream-Zähler. */
export const terminSorte = (e: Pick<ReleaseEvent, 'platform' | 'releaseType'>): TerminSorte => (e.releaseType === 'disc' ? 'disc' : e.platform === 'tv' ? 'tv' : 'stream')
