import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import { ROOT } from './util.ts'
import type { NichtZugeordnet } from './sammel-unzugeordnet.ts'

/**
 * **Titel außerhalb des Umfangs „Animation“** (11.12.2026, Sonic the Hedgehog 2): Anime2You führt Realfilme mit CG-Figuren in „Netflix: Alle
 * Anime-Neuzugänge“, der Bau fand keinen Titel und die Meldung stand als „Ton ohne Release“ auf `nicht-zugeordnet.json`. Ein Titel, dem eine
 * Quelle den Realfilm bescheinigt, kommt nie in den Bestand; seine Meldung ist kein verpasster Termin. Ohne Quelle zählt ein Eintrag nicht.
 */
export interface Ausserhalb {
  titel: string
  /** Was der Titel statt Animation ist (Realfilm mit CG-Figuren, …). */
  art: string
  zitat?: string
  sources: string[]
}

const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')

/** `data/ausserhalb-umfang.yaml`; fehlt die Datei, gilt kein Ausschluss. Einträge ohne Titel oder ohne Quelle zählen nicht. */
export function ausserhalbVonHand(): Ausserhalb[] {
  const pfad = resolve(ROOT, 'data/ausserhalb-umfang.yaml')
  if (!existsSync(pfad)) return []
  const roh = (yaml.load(readFileSync(pfad, 'utf8')) ?? []) as Partial<Ausserhalb>[]
  return roh.filter((e): e is Ausserhalb => Boolean(e.titel && e.art && e.sources?.length))
}

/**
 * Trennt die Meldungen der Liste in die, die ein Ausschluss trifft (voller Name gleich, ohne Staffel- oder Teilzusatz abzuschneiden: „Sonic the
 * Hedgehog 2“ trifft nicht „Sonic the Hedgehog“), und den Rest. Eine Meldung mit Teilzusatz hinter dem Gedankenstrich bleibt auf der Liste.
 */
export function ohneAusserhalb(liste: NichtZugeordnet[], ausschluss: Ausserhalb[]): { bleibt: NichtZugeordnet[]; raus: NichtZugeordnet[] } {
  const namen = new Set(ausschluss.map((a) => glatt(a.titel)))
  const bleibt: NichtZugeordnet[] = []
  const raus: NichtZugeordnet[] = []
  for (const e of liste) (namen.has(glatt(e.titel)) ? raus : bleibt).push(e)
  return { bleibt, raus }
}

/**
 * Der Ausschluss-Eintrag, den ein Titel trifft (voller Name gleich, nur Schreibweise egal): der Sammelartikel-Leser ordnet eine solche Aussage
 * nie einem Katalogtitel zu, auch wenn ein Anime denselben Namen trägt („Sonic the Hedgehog“ gegen die OVA von 1996, 12.12.2026).
 */
export function ausschlussFuer(titel: string, ausschluss: Ausserhalb[]): Ausserhalb | undefined {
  const name = glatt(titel)
  return ausschluss.find((a) => glatt(a.titel) === name)
}
