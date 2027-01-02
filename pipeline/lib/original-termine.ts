/** Lädt `data/original-termine.yaml`: japanische Sendetage nach einer Pause, wie eine Meldung sie nennt (gelesen von `bau/synchro-nach-original.ts`). */
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import yaml from 'js-yaml'
import { ROOT } from './util.ts'

export interface OriginalTermin {
  anilistId: number
  /** Erste Folge nach der Pause. */
  folge: number
  /** Ihr Sendetag in Japan. */
  tag: string
  /** Tag der Meldung: Ein später gelesener TMDB-Eintrag geht vor. */
  stand: string
  quelle: string
  /** Wortlaut der Meldung. */
  zitat: string
}

const TAG = /^\d{4}-\d{2}-\d{2}$/

/** Ein unvollständiger oder doppelter Eintrag wirft: Still übergangen stünde der Termin weiter in der Pause. */
export function ladeOriginalTermine(datei = resolve(ROOT, 'data/original-termine.yaml')): Map<number, OriginalTermin> {
  if (!existsSync(datei)) return new Map()
  const zeilen = (yaml.load(readFileSync(datei, 'utf8')) as OriginalTermin[] | null) ?? []
  const je = new Map<number, OriginalTermin>()
  for (const z of zeilen) {
    const ganz = Number.isInteger(z.anilistId) && z.folge > 1 && TAG.test(z.tag) && TAG.test(z.stand) && z.quelle?.startsWith('https://') && z.zitat
    if (!ganz || je.has(z.anilistId)) throw new Error(`data/original-termine.yaml, Titel ${z.anilistId ?? '?'}: ${ganz ? 'steht doppelt' : 'anilistId, folge (ab 2), tag, stand, quelle und zitat sind Pflicht'}`)
    je.set(z.anilistId, z)
  }
  return je
}
