import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import type { Title } from '../../shared/types.ts'
import { istErweitert } from '../../tools/pruef-schaltung.mjs'
import { leseFilme, ohneGeteilteAdressen } from './pruef-filme.ts'

/**
 * Die Titel, unter denen eine Meldung der Erweiterung eine Adresse wiederfindet: der Hauptbestand und —
 * sobald `data/pruefliste-regeln.json` sie zuschaltet (`erweitert`) — die Cartoons und die westlichen Filme
 * (Kennung negativ, Filme mit `westfilm`). Dieselbe Schaltung wie bei den Listen (`tools/pruef-bestand.mjs`); ohne sie fände der Zuordner
 * die Adresse eines Cartoons nicht und ließe die Meldung unzugeordnet liegen.
 */
export function ladePruefTitel<T>(wurzel: string): T[] {
  const lies = (datei: string): T[] => {
    const roh = JSON.parse(readFileSync(resolve(wurzel, 'public/data', datei), 'utf8'))
    return Array.isArray(roh) ? roh : (roh.titles ?? Object.values(roh))
  }
  let datei: unknown
  try {
    datei = JSON.parse(readFileSync(resolve(wurzel, 'data/pruefliste-regeln.json'), 'utf8'))
  } catch {
    /* Ohne Regeldatei gilt der Hauptbestand allein. */
  }
  const erweitert = istErweitert(process.env.PRUEFLISTE_ERWEITERT, datei)
  if (!erweitert) return lies('titles.json')
  const serien = [...lies('titles.json'), ...lies('cartoons.json')]
  return [...serien, ...(ohneGeteilteAdressen(leseFilme(wurzel), serien as Title[]).filme as T[])]
}
