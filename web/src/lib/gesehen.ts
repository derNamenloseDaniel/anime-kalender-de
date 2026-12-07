import { useState } from 'react'

/**
 * **„Gesehen bis Folge n" — was der Nutzer selbst einträgt** (18.09.2026, Feature-Vergleich:
 * animeschedule.net, Simkl). Die Seite schätzt nichts: Wer mag, trägt seine Folge ein, und es wird
 * gezählt, wie viele deutsche Folgen seither erschienen sind. Nur im Browser gespeichert; die Zahl
 * ist die Folgennummer des Kalenders — derselbe Anbieter, dieselbe Zählung.
 */
const GESEHEN = 'gesehenBis'

export function gesehenLesen(): Record<string, number> {
  try {
    return JSON.parse(localStorage.getItem(GESEHEN) ?? '{}') as Record<string, number>
  } catch {
    return {}
  }
}

function gesehenSchreiben(titelId: number, n: number | undefined): void {
  const alle = gesehenLesen()
  if (n === undefined) delete alle[titelId]
  else alle[titelId] = n
  try {
    localStorage.setItem(GESEHEN, JSON.stringify(alle))
  } catch {
    /* Gesperrter Speicher: dann gilt es nur für diesen Besuch. */
  }
}

/** Eingetragener Stand eines Titels samt Setzer. */
export function useGesehen(titelId: number): [number | undefined, (n: number | undefined) => void] {
  const [bis, setBis] = useState<number | undefined>(() => gesehenLesen()[titelId])
  const setzen = (n: number | undefined) => {
    gesehenSchreiben(titelId, n)
    setBis(n)
  }
  return [bis, setzen]
}

/** Wie viele Folgen seit dem eingetragenen Stand erschienen sind — 0 ohne Eintrag. */
export function neuSeitGesehen(bis: number | undefined, neueste: number): number {
  return bis === undefined ? 0 : Math.max(0, neueste - bis)
}

type Termin = { titleId: number; date: string; time?: string; episode?: number; platform: string; sichtung?: unknown }

/**
 * Die neueste erschienene Folge eines Titels — nur Streaming, nur schon Erschienenes. Fernsehen
 * zählt eigene Folgennummern und bleibt deshalb außen vor (dieselbe Zählung wie „gesehen bis").
 */
export function neuesteErschienen(termine: Termin[], titelId: number, heute: string, jetzt: string): number {
  let max = 0
  for (const e of termine) {
    if (e.titleId !== titelId) continue
    const bis = gezaehltBis(e)
    if (bis > max && istErschienen(e, heute, jetzt)) max = bis
  }
  return max
}

/** Die höchste Folge, die dieser Termin in der Zählung von „gesehen bis“ liefert; 0, wenn er dort nicht zählt. */
export function gezaehltBis(e: Termin): number {
  if (!e.episode || e.sichtung || e.platform === 'tv') return 0
  return e.episode
}

/** Erschienen ist ein Termin ab seinem Tag in Berlin, mit Uhrzeit erst ab dieser; ohne Uhrzeit zählt der ganze Tag. */
export function istErschienen(e: Pick<Termin, 'date' | 'time'>, heute: string, jetzt: string): boolean {
  return e.date < heute || (e.date === heute && (!e.time || e.time <= jetzt))
}
