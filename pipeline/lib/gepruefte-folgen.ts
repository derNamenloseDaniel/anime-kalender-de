import type { DubCheck } from './dub-confirmed.ts'

/**
 * Wie viele Folgen ein Ja-Beleg geprüft hat („alle 14 Folgen geprüft" in der Notiz der Erweiterung); Neins und Belege ohne Zahl zählen 0.
 * Maßstab für gleich alte Belege verschiedener Seiten desselben Titels: Die Seite mit den meisten geprüften Folgen steht vorn.
 */
export function gepruefteFolgen(c: DubCheck): number {
  if (c.dub !== true) return 0
  return Number(/alle (\d+) Folgen geprüft/.exec(c.note ?? '')?.[1] ?? 0)
}
