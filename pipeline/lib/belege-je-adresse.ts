import { adressKern } from '../../shared/adresse-kern.ts'
import type { DubCheck } from './dub-confirmed.ts'

const verzeichnisse = new WeakMap<readonly DubCheck[], Map<string, DubCheck[]>>()

const schluessel = (plattform: string, kern: string): string => `${plattform}|${kern}`

function baueVerzeichnis(checks: readonly DubCheck[]): Map<string, DubCheck[]> {
  const je = new Map<string, DubCheck[]>()
  for (const c of checks) {
    const kern = adressKern(c.url)
    if (!kern) continue
    const k = schluessel(c.platform, kern)
    const vorhanden = je.get(k)
    if (vorhanden) vorhanden.push(c)
    else je.set(k, [c])
  }
  return je
}

/**
 * Die Belege eines Anbieters zu einer Adresse, in der Reihenfolge der Liste; verglichen wird wie in `adressGleich`.
 *
 * Das Verzeichnis entsteht einmal je Liste: Die Prime-Phase fragt es je Meldung, vorher lief jede Frage über alle Belege
 * (gut 4 s im Bau). Eine Liste, die schon befragt wurde, darf sich deshalb nicht mehr ändern (wie bei `kanalWissen`).
 */
export function belegeZurAdresse(checks: readonly DubCheck[], plattform: string, adresse: string | null | undefined): readonly DubCheck[] {
  const kern = adressKern(adresse ?? undefined)
  if (!kern) return []
  if (!verzeichnisse.has(checks)) verzeichnisse.set(checks, baueVerzeichnis(checks))
  return verzeichnisse.get(checks)!.get(schluessel(plattform, kern)) ?? []
}
