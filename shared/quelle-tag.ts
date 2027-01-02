/**
 * **Was eine Quelle zum Tag eines Termins sagt** (02.01.2027, Bitte zieh dich an, Takamine! Vol. 1: „05.02.2027 — laut anime2you.de vom
 * 31.07.2026“, der Artikel nennt den 04.09.). Grundlage sind unsere eigenen Angaben zur Quelle: `sagt`, `ausgabeAm` (heutige Messung der
 * Produktseite) und `bestaetigt` (Kalender-Abruf). Nennt eine davon den Tag, gilt er als genannt, auch wenn eine ältere abweicht.
 *
 * `offen`: Wir kennen keinen Tag. Ebenso im Fernsehen: Dort ist `sagt` der Sichtungstag des laufenden Programms, kein Gegenbeweis.
 */
import type { Quelle } from './quelle-typ.ts'
import type { PlatformId } from './types.ts'

const ISO_TAG = /^\d{4}-\d{2}-\d{2}$/

export type TagAussage = 'nennt' | 'anderer' | 'offen'

export function tagAussage(platform: PlatformId, q: Pick<Quelle, 'sagt' | 'ausgabeAm' | 'bestaetigt'>, tag: string): TagAussage {
  const genannt = [q.sagt, q.ausgabeAm, q.bestaetigt].filter((t) => ISO_TAG.test(t ?? ''))
  if (genannt.includes(tag)) return 'nennt'
  return genannt.length && platform !== 'tv' ? 'anderer' : 'offen'
}
