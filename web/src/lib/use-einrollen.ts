import { useEffect, type RefObject } from 'react'
import { einrollSchritt, type EinrollZustand } from './einrollen-kern.ts'

const NACHLAUF_MS = 1500

/**
 * Die Kopfleiste rollt beim Abwärtsscrollen ein und beim Hochscrollen wieder aus (`data-kopf-weg`, CSS in `styles.css`).
 * Nur Nutzer-Scroll zählt (Touch, Mausrad, Tasten) — ein Sprung per `scrollTo` lässt sie stehen. Oben auf der Seite,
 * bei Fokus in einem Eingabefeld der Leiste bleibt sie sichtbar. Offen steht das Filterfenster, die Seite scrollt dann nicht.
 *
 * Last: Der Scroll-Hörer liest nur bei Nutzer-Scroll (`scrollY`), nie beim Sprung per Code (kein erzwungenes Layout beim Start).
 * Die Leistenhöhe kommt zwischengespeichert aus einem ResizeObserver, „oben auf der Seite“ meldet ein IntersectionObserver
 * auf einer Marke über der Leistenhöhe (beide laufen nach dem Layout).
 */
export function useEinrollen(kopf: RefObject<HTMLElement | null>, aktiv: boolean, ansicht: string): void {
  useEffect(() => {
    const el = kopf.current
    if (el) delete el.dataset.kopfWeg
  }, [kopf, ansicht, aktiv])
  useEffect(() => {
    const el = kopf.current
    if (!aktiv || !el) return
    let nutzer = false
    let timer: number | undefined
    let z: EinrollZustand = { letzte: 0, summe: 0 }
    let hoehe = -1
    // Marke von der Seitenoberkante bis zur Leistenhöhe: sichtbar heißt „oben“ (Leiste bleibt da, Summe zurück auf 0).
    const marke = document.createElement('div')
    marke.setAttribute('aria-hidden', 'true')
    marke.style.cssText = 'position:absolute;top:0;left:0;width:1px;height:1px;pointer-events:none;visibility:hidden'
    document.body.appendChild(marke)
    const oben = new IntersectionObserver((eintraege) => {
      if (!eintraege[eintraege.length - 1]?.isIntersecting) return
      const y = window.scrollY // nach dem Layout, kostet nichts; der Rand (y == hoehe) berührt die Marke, zählt aber wie früher nicht als oben
      if (y >= hoehe) return
      delete el.dataset.kopfWeg
      z = { letzte: y, summe: 0 }
    })
    oben.observe(marke)
    const beobachter = new ResizeObserver(() => {
      hoehe = el.offsetHeight
      marke.style.height = `${Math.max(1, hoehe)}px`
    })
    beobachter.observe(el)
    const nutzerScroll = (dauer: number) => {
      if (!nutzer) z = { letzte: window.scrollY, summe: 0 } // Ausgangspunkt erst beim ersten Nutzer-Ereignis lesen, nicht beim Start
      nutzer = true
      window.clearTimeout(timer)
      timer = window.setTimeout(() => (nutzer = false), dauer)
    }
    const sperre = () => el.contains(document.activeElement) && document.activeElement instanceof HTMLInputElement
    const scroll = () => {
      if (hoehe < 0) return // noch nicht gemessen
      if (!nutzer) {
        // Sprung per Code: kein scrollY lesen; nur die Fokus-Sperre wirkt wie früher bei jedem Ereignis
        if (sperre()) {
          delete el.dataset.kopfWeg
          z = { letzte: z.letzte, summe: 0 }
        }
        return
      }
      const r = einrollSchritt(z, window.scrollY, hoehe, nutzer, sperre)
      z = r.z
      if (r.kopf === 'verstecken') el.dataset.kopfWeg = '1'
      else if (r.kopf === 'zeigen') delete el.dataset.kopfWeg
    }
    const touchStart = () => nutzerScroll(60000)
    const touchEnd = () => nutzerScroll(NACHLAUF_MS)
    const rad = () => nutzerScroll(300)
    const taste = (e: KeyboardEvent) => ['PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', ' ', 'End', 'Home'].includes(e.key) && nutzerScroll(500)
    window.addEventListener('scroll', scroll, { passive: true })
    window.addEventListener('touchstart', touchStart, { passive: true })
    window.addEventListener('touchend', touchEnd, { passive: true })
    window.addEventListener('touchcancel', touchEnd, { passive: true })
    window.addEventListener('wheel', rad, { passive: true })
    window.addEventListener('keydown', taste)
    return () => {
      window.clearTimeout(timer)
      oben.disconnect()
      beobachter.disconnect()
      marke.remove()
      window.removeEventListener('scroll', scroll)
      window.removeEventListener('touchstart', touchStart)
      window.removeEventListener('touchend', touchEnd)
      window.removeEventListener('touchcancel', touchEnd)
      window.removeEventListener('wheel', rad)
      window.removeEventListener('keydown', taste)
    }
  }, [kopf, aktiv])
}
