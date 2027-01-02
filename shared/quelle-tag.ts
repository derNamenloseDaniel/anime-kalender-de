/**
 * **Was eine Quelle heute zum Tag eines Termins sagt** (02.01.2027, Bitte zieh dich an, Takamine! Vol. 1: „05.02.2027 — laut anime2you.de
 * vom 31.07.2026“, der Artikel nennt den 04.09.). Grundlage sind unsere eigenen Angaben zur Quelle, die jüngste zuerst: letzter
 * Kalender-Abruf (`bestaetigt`), Messung der Produktseite (`ausgabeAm`), erste Aussage (`sagt`, oft unser Termin von damals).
 *
 * `offen`: Wir kennen keinen Tag. Ebenso im Fernsehen: Dort ist `sagt` der Sichtungstag des laufenden Programms, kein Gegenbeweis.
 */
import type { Quelle } from './quelle-typ.ts'
import type { PlatformId } from './types.ts'

const ISO_TAG = /^\d{4}-\d{2}-\d{2}$/

export type TagAussage = 'nennt' | 'anderer' | 'offen'

export function tagAussage(platform: PlatformId, q: Pick<Quelle, 'sagt' | 'ausgabeAm' | 'bestaetigt'>, tag: string): TagAussage {
  const heute = [q.bestaetigt, q.ausgabeAm, q.sagt].find((t) => ISO_TAG.test(t ?? ''))
  if (heute === tag) return 'nennt'
  return heute && platform !== 'tv' ? 'anderer' : 'offen'
}
