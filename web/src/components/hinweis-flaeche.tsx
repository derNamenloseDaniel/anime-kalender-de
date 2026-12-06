import { useCallback, useEffect, useId, useRef, useState, type MouseEvent, type TouchEvent } from 'react'
import { TooltipBlase, useBlasenPosition } from './tooltip-blase.tsx'
import { useEinzigeBlase } from './tooltip-einzeln.ts'
import { istGekuerzt } from '../lib/titel-bei-kuerzung.ts'

/**
 * Hinweise für lange Listen: **ein** Zustand und **eine** Blase für die ganze Fläche statt eines `Tooltip` je Zeile
 * (Patchnotes: über 500 Einträge mit je einem Symbol). Die Zeile trägt nur `data-hinweis="Text"`; die Blase
 * entsteht erst beim Zeigen oder Antippen und ist dieselbe wie beim `Tooltip` (`tooltip-blase.tsx`).
 * Nur für Anker, die weder Knopf noch Link sind und deren Aussage im Text schon steht (z. B. `sr-only`).
 * Trägt der Anker zusätzlich `data-hinweis-kuerzung`, zeigt die Blase den vollen Namen **nur**, wenn der Text gekürzt ist;
 * gemessen wird erst beim Zeigen (kein Beobachter je Karte). `selektor` wählt, welche Anker die Fläche beachtet.
 */
export function useFlaechenHinweis(selektor = '[data-hinweis]') {
  const [stand, setStand] = useState<{ text: string; el: HTMLElement }>()
  const anker = useRef<HTMLSpanElement | null>(null)
  const blase = useRef<HTMLSpanElement>(null)
  const perTouch = useRef(false)
  const zuTimer = useRef<number>(undefined)
  const blasenId = useId()
  const zu = useCallback(() => setStand(undefined), [])
  useEinzigeBlase(Boolean(stand), zu)
  const pos = useBlasenPosition(Boolean(stand), 'unten', anker, blase)
  const touchTimer = useRef<number>(undefined)
  /* Beim Abbau laufen keine Zeitgeber weiter (sonst setzt der Schließ-Timer Zustand einer entfernten Fläche). */
  useEffect(
    () => () => {
      window.clearTimeout(zuTimer.current)
      window.clearTimeout(touchTimer.current)
    },
    [],
  )

  useEffect(() => {
    if (!stand) return
    const draussen = (e: Event) => !stand.el.contains(e.target as Node) && zu()
    document.addEventListener('pointerdown', draussen, true)
    return () => document.removeEventListener('pointerdown', draussen, true)
  }, [stand, zu])

  const zeige = (e: MouseEvent | TouchEvent) => {
    const el = (e.target as Element).closest<HTMLElement>(selektor)
    if (!el || !e.currentTarget.contains(el)) return false
    if (el.hasAttribute('data-hinweis-kuerzung') && !istGekuerzt(el)) return false
    anker.current = el
    setStand({ text: el.dataset.hinweis ?? '', el })
    return true
  }
  const handler = {
    onMouseOver: (e: MouseEvent) => !perTouch.current && zeige(e),
    /* Ein Klick (die Karte öffnet sich) lässt die Blase nicht stehen; auf dem Handy schließt sie der Zeitgeber. */
    onClick: () => !perTouch.current && zu(),
    onMouseOut: (e: MouseEvent) => {
      if (perTouch.current || !stand || stand.el.contains(e.relatedTarget as Node | null)) return
      zu()
    },
    /* Auf dem Handy gibt es kein Überfahren: Antippen zeigt die Blase drei Sekunden, wie beim `Tooltip`. */
    onTouchStart: (e: TouchEvent) => {
      perTouch.current = true
      window.clearTimeout(touchTimer.current)
      touchTimer.current = window.setTimeout(() => (perTouch.current = false), 1000)
      if (!zeige(e)) return
      window.clearTimeout(zuTimer.current)
      zuTimer.current = window.setTimeout(zu, 3000)
    },
  }
  const blaseKnoten = stand?.text ? <TooltipBlase blase={blase} blasenId={blasenId} pos={pos} text={stand.text} /> : null
  return { handler, blase: blaseKnoten }
}

/**
 * Die eine gemeinsame Fläche für alle gekürzten Kartentitel der App (`kuerzungsHinweis`): ein Blatt ohne Kinder, das
 * Zustand und Blase hält und am Dokument lauscht. Kein Wrapper um die App: eine Komponentengrenze an der Wurzel hängt den
 * Kopf neu ein und nimmt den Fokus mit (Issue 4072, `tools/ansicht-such-icon-fokus.mjs`). Die Zuhörer werden mit jedem
 * Zeichnen neu gesetzt (nur beim Zeigen und Schließen), damit sie den aktuellen Zustand sehen.
 */
export function KuerzungsHinweisFlaeche() {
  const hinweis = useFlaechenHinweis('[data-hinweis-kuerzung]')
  useEffect(() => {
    /* Ereignisnamen als Literale (kein Parameter): der Wächter `check-escape-hoerer` löst nur Literale auf. */
    const h = hinweis.handler
    const over = (e: Event) => void h.onMouseOver(e as never)
    const out = (e: Event) => void h.onMouseOut(e as never)
    const touch = (e: Event) => void h.onTouchStart(e as never)
    const klick = () => void h.onClick()
    document.addEventListener('mouseover', over, { passive: true })
    document.addEventListener('mouseout', out, { passive: true })
    document.addEventListener('touchstart', touch, { passive: true })
    document.addEventListener('click', klick, { passive: true })
    return () => {
      document.removeEventListener('mouseover', over)
      document.removeEventListener('mouseout', out)
      document.removeEventListener('touchstart', touch)
      document.removeEventListener('click', klick)
    }
  })
  return hinweis.blase
}
