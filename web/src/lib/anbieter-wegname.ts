import type { PlatformId } from '@shared/types.ts'
import { ALIASE } from './anbieter-des-wegs.ts'

/** Die Plattform hinter dem Namen eines Bezugswegs, wenn er nur anders geschrieben ist als in `PLATFORMS`. */
export function plattformVonWegName(name: string): PlatformId | undefined {
  const kern = name.toLowerCase().replace(/(^|\S)\s*\(.*$/, '$1').replace(/(^|\S)\s+über\s.*$/, '$1').trim()
  // Nur eigene Einträge: „constructor“ oder „__proto__“ träfe sonst Geerbtes des Objekts.
  return Object.hasOwn(ALIASE, kern) ? ALIASE[kern] : undefined
}
