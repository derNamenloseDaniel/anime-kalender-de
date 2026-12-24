/** Typen zu `verdacht-ungemessene-folgen.mjs` für die Aufrufer in `pipeline/`. */
import type { Geschichten, Release } from '../shared/types.ts'
import type { RueckkehrBeleg } from '../shared/rueckkehr-nachmessen.ts'
import type { Verdachtsfall } from './verdacht.d.mts'
export function vorRueckkehr(geschichten: Geschichten, releases: Release[], belege: RueckkehrBeleg[] | Record<string, unknown>[], plattform: string, heute: string): Map<number, Verdachtsfall>
export function ungemessenHinweis(angabe: { folgen?: number; am?: string; rueckkehr?: string }): string
