/**
 * Liest die von Hand belegten Laufzeiten aus `data/laufzeit-hand.yaml` (Mängelart `laufzeit`).
 * Steht in `lib/`, damit Prüfungen die Datei ohne Bau laden können.
 */
import { readFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import { ROOT } from './util.ts'

export interface LaufzeitHand {
  /** Unsere Titel-Kennung. */
  id: number
  /** Minuten je Folge (Film: Gesamtlänge). */
  min: number
  /** Die Quelle, die genau diesen Titel (Name, Jahr, Folgenzahl) mit dieser Laufzeit führt. */
  quelle: string
}

export function ladeLaufzeitHand(): Map<number, number> {
  const pfad = resolve(ROOT, 'data/laufzeit-hand.yaml')
  if (!existsSync(pfad)) return new Map()
  const daten = (yaml.load(readFileSync(pfad, 'utf8')) as LaufzeitHand[] | null) ?? []
  for (const e of daten) {
    if (!(e.id > 0) || !(e.min > 0) || !e.quelle) throw new Error(`data/laufzeit-hand.yaml: id, min und quelle sind Pflicht (${JSON.stringify(e)})`)
  }
  return new Map(daten.map((e) => [e.id, e.min]))
}
