import { startTransition, useEffect, useState } from 'react'
import { useAbSm } from './use-breit.ts'

/** So viele weitere Kacheln stehen im nächsten Bild: jeweils sechs Reihen, mehr als ein Bildschirm (am Handy zwei Spalten, am Rechner bis zu sechs). Der Rest folgt in Schüben. */
export const NACHSCHUB_SOFORT = { handy: 12, breit: 36 }
export const NACHSCHUB_SCHUB = 24

/** Eine Liste (`name`), wie viele Kacheln sie zeigen soll und wie viele schon stehen. */
export interface Nachschub {
  name: string
  ziel: number
  steht: number
}

/** Wächst dieselbe Liste, stehen zuerst nur `sofort` mehr; eine andere Liste steht sofort ganz. */
export function neuesZiel(alt: Nachschub, name: string, ziel: number, sofort: number): Nachschub {
  if (alt.name === name && alt.ziel === ziel) return alt
  const waechst = alt.name === name && ziel > alt.ziel
  return { name, ziel, steht: waechst ? Math.min(ziel, alt.steht + sofort) : ziel }
}

export const naechsterSchub = (s: Nachschub): Nachschub => ({ ...s, steht: Math.min(s.ziel, s.steht + NACHSCHUB_SCHUB) })

/**
 * **„Weitere anzeigen“, ohne dass der Tipp hängt** (N220): 120 neue Kacheln auf einmal hielten am Handy (CPU 4×) das nächste Bild rund eine halbe Sekunde auf.
 * Die Schübe wachsen unter dem Sichtfeld, es springt nichts; jeder zeichnet nachrangig und weicht dem nächsten Tipp.
 */
export function useNachschub(name: string, ziel: number): number {
  const sofort = useAbSm() ? NACHSCHUB_SOFORT.breit : NACHSCHUB_SOFORT.handy
  const [stand, setStand] = useState<Nachschub>({ name, ziel, steht: ziel })
  const jetzt = neuesZiel(stand, name, ziel, sofort)
  if (jetzt !== stand) setStand(jetzt)
  useEffect(() => {
    if (jetzt.steht >= jetzt.ziel) return
    const bild = window.requestAnimationFrame(() => startTransition(() => setStand((s) => (s === jetzt ? naechsterSchub(s) : s))))
    return () => window.cancelAnimationFrame(bild)
  }, [jetzt])
  return jetzt.steht
}
