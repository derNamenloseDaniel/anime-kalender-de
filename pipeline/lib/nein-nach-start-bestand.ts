import type { Release } from '../../shared/types.ts'
import type { DubCheck } from './dub-confirmed.ts'
import { widerlegeNeinNachStart } from '../bau/nein-nach-start-widerlegt.ts'

/** Ein ausgelieferter deutscher Termin, den die Regel `widerlegeNeinNachStart` widerlegt hätte, der aber unwiderlegt dasteht. */
export interface NeinNachStartTreffer {
  slug: string
  titleId: number
  name: string
}

/**
 * Welche ausgelieferten Termine stünden nach der Regel des Baus (`widerlegeNeinNachStart`) als widerlegt da, tun es aber nicht
 * (Last Boss Queen, 26.11.2026: Handbeleg „nur Originalton“ nach dem Starttag, der Termin blieb als „Im Angebot“ im Kalender).
 * Die Regel selbst wird aufgerufen, nicht nachgebaut; sie arbeitet auf Kopien. Belege, die nach dem Stichtag (Tag des Baus)
 * gemessen sind, kannte der Bau nicht und zählen nicht.
 */
export function neinNachStartUnwiderlegt(releases: readonly Release[], belege: readonly DubCheck[], stichtag: string): NeinNachStartTreffer[] {
  const kopien = releases.map((r) => structuredClone(r))
  const bekannte = belege.filter((b) => (b.checkedAt ?? '') <= stichtag)
  const slugs = new Set(widerlegeNeinNachStart(kopien, bekannte, stichtag))
  return releases.filter((r) => slugs.has(r.slug)).map((r) => ({ slug: r.slug, titleId: r.titleId, name: r.name }))
}
