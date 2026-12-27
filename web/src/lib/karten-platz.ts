import { startTransition, useEffect, useState } from 'react'
import { setzeVermesser, stelleVon, type Platz } from './reiter-stelle.ts'

/**
 * **Schnelle Rückkehr in eine lange Datenbank** (27.12.2026): Zuerst stehen die Karten rund ums Bild, die übrigen halten mit ihrer gemerkten Höhe
 * den Platz und folgen im Hintergrund. 300 aufgeklappte Karten auf einmal kosteten am Handy (CPU 4×) rund 1 s, 900 rund 3 s.
 * Eigene Datei, damit sie mit der Datenbank lädt und nicht mit der Startseite.
 */

/** Die Höhen der Karten, die weiter als eine Fensterhöhe vom Bild entfernt sind. */
export function missKarten(): Platz {
  const hoehen = new Map<number, number>()
  const rand = window.innerHeight
  for (const karte of document.querySelectorAll<HTMLElement>('[data-karte]')) {
    const r = karte.getBoundingClientRect()
    if (r.bottom < -rand || r.top > 2 * rand) hoehen.set(Number(karte.dataset.karte), r.height)
  }
  return { breite: window.innerWidth, hoehen }
}

/** Die Karten (Nummer → Höhe), die nach der Rückkehr in dieselbe Liste vorerst nur ihren Platz halten; nach dem ersten Bild keine mehr. */
export function usePlatzhalter(liste: string): Map<number, number> | undefined {
  const [platz, setPlatz] = useState(() => {
    const s = stelleVon('datenbank')
    return s?.liste === liste && s.platz?.breite === window.innerWidth ? s.platz.hoehen : undefined
  })
  const [fuer] = useState(liste)
  useEffect(() => {
    setzeVermesser(missKarten)
    return () => setzeVermesser(undefined)
  }, [])
  useEffect(() => {
    if (!platz) return
    const bild = window.requestAnimationFrame(() => startTransition(() => setPlatz(undefined)))
    return () => window.cancelAnimationFrame(bild)
  }, [platz])
  return fuer === liste ? platz : undefined
}
