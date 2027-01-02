import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { FilterState } from './filters.ts'
import type { AppRoute, ViewId } from './router.ts'
import { BERUEHRUNG } from './lesestelle.ts'

/**
 * **Jeder Reiter merkt sich seine Stelle** (27.12.2026). Alle Ansichten scrollen dasselbe Fenster; ohne das hier stand die Datenbank nach einem
 * Abstecher in den Kalender dort, wo der Kalender stand.
 *
 * Zusagen (je ein Test in `pipeline/check-reiter-stelle.ts`, im Browser `tools/seiten-bedienung/scroll-stelle.mjs`):
 * - Klick auf einen Reiter: der erste Besuch beginnt oben, jeder weitere an der alten Stelle. Hat die Ansicht inzwischen eine andere Liste
 *   (Suche, Filter, Sortierung, Schalter, anderer Zeitraum), beginnt sie oben; ebenso, wenn sich die Liste in der offenen Datenbank ändert.
 * - Zurück und Vor im Browser rühren wir nicht an: Dort setzt der Browser die Stelle. Woche ↔ Monat bleibt bei `useAnsichtOben`.
 * - Ist die Seite für die Stelle noch zu kurz (News lädt nach), wird sie gesetzt, sobald der Platz da ist, höchstens `FRIST_MS` lang und nie gegen den Besucher.
 * - Eine Ansicht, die beim Verlassen noch lud, überschreibt keine gemerkte Stelle.
 * - Nur für diesen Besuch: Nach dem Neuladen gilt allein die Lesestelle (`lesestelle.ts`).
 */
const FRIST_MS = 3_000
/** So lange nach einem weichen Sprung zu „heute“ gilt sein Ziel als Stelle, nicht der Punkt mitten in der Bewegung. */
const SPRUNG_MS = 1_500
/** … und danach, solange die Seite noch rollt: erst nach so langer Ruhe ist er vorbei (lange Wege dauern über `SPRUNG_MS`). */
const RUHE_MS = 200
/** So viele Listen behalten ihre aufgeklappten Karten; die älteste fällt heraus. */
const MERK_LISTEN = 20

/** Höhe je Karte (Nummer in der Liste) außerhalb des Bildes, gültig bei dieser Fensterbreite (`karten-platz.ts`). */
export interface Platz {
  breite: number
  hoehen: Map<number, number>
}
interface Ansicht {
  view: ViewId
  liste: string
}
interface Stelle {
  y: number
  liste: string
  platz?: Platz
}
interface Stand {
  y: number
  /** Die Ansicht stand schon (kein Platzhalter). */
  bereit: boolean
  /** Der weiche Sprung zu „heute“ lief noch. */
  springt: boolean
  platz?: Platz
}

const stellen = new Map<ViewId, Stelle>()
const werte = new Map<string, number>()
/** Der nächste Wechsel kommt von einem Klick in der Seite, nicht von Zurück/Vor. */
let gewollt = false
let sprung: { y: number; bis: number } | undefined
let wocheSteht = false
/** Bricht das Warten auf eine Stelle ab, für die die Seite noch zu kurz ist. */
let warten: (() => void) | undefined
let vermesse: (() => Platz) | undefined

const istKalender = (view: ViewId): boolean => view === 'woche' || view === 'monat'

/** Der Router meldet jeden Schritt, den die Seite selbst auslöst. */
export function meldeWechsel(): void {
  gewollt = true
}

/** Jeder Rollschritt eines noch laufenden Sprungs schiebt sein Ende hinaus; ein abgelaufener lebt nicht wieder auf. */
function sprungRollt(): void {
  const jetzt = performance.now()
  if (sprung && jetzt < sprung.bis) sprung.bis = Math.max(sprung.bis, jetzt + RUHE_MS)
}
function sprungVorbei(): void {
  sprung = undefined
  window.removeEventListener('scroll', sprungRollt)
}
const sprungRest = (): number => (sprung ? sprung.bis - performance.now() : 0)

/** Der Sprung zu „heute“ (`woche-sprung.ts`) nennt sein Ziel; es gilt, bis das Scrollen endet (ältere Safari ohne `scrollend`: `SPRUNG_MS` und Ruhe). */
export function meldeSprung(y: number): void {
  sprung = { y, bis: performance.now() + SPRUNG_MS }
  window.addEventListener('scroll', sprungRollt, { passive: true })
  window.addEventListener('scrollend', sprungVorbei, { once: true })
}

/** Ruft `f`, sobald kein weicher Sprung zu „heute“ mehr läuft: Rollte die Seite dazwischen von selbst (`StelleHalten`), bräche er mitten in der Woche ab. */
export function nachSprung(f: () => void): void {
  if (sprungRest() <= 0) return f()
  let frist = 0
  const los = () => {
    window.clearTimeout(frist)
    window.removeEventListener('scrollend', los)
    f()
  }
  const warte = () => {
    const noch = sprungRest()
    if (noch <= 0) return los()
    frist = window.setTimeout(warte, noch)
  }
  warte()
  window.addEventListener('scrollend', los)
}

/** Das Logo heißt „zu heute“: Der Kalender springt danach wie beim ersten Besuch. */
export function vergissWoche(): void {
  stellen.delete('woche')
}

/** Die gemerkte Stelle einer Ansicht; keine, solange der Besucher sie noch nicht verlassen hat. */
export function stelleVon(view: ViewId): Stelle | undefined {
  return stellen.get(view)
}

/** Die Datenbank misst beim Verlassen ihre Karten. */
export function setzeVermesser(f: (() => Platz) | undefined): void {
  vermesse = f
}

/** Rückkehr in den Kalender: Die Woche steht schon an ihrer alten Stelle, der Sprung zu „heute“ entfällt. */
export function wocheStehtSchon(): boolean {
  return wocheSteht
}

/** Woran die Datenbank eine Liste wiedererkennt: alles, was ihren Inhalt oder ihre Reihenfolge ändert. */
export function dbListe(filters: FilterState, sort: string | undefined, grouped: boolean, ohneSynchro: boolean): string {
  return JSON.stringify([filters, sort ?? 'relevanz', grouped, ohneSynchro])
}

function listeVon(route: AppRoute, grouped: boolean, ohneSynchro: boolean): string {
  if (route.view === 'datenbank') return dbListe(route.filters, route.sort, grouped, ohneSynchro)
  if (istKalender(route.view)) return route.date
  return route.view === 'saison' ? (route.saison ?? 'jetzt') : ''
}

/** Vor dem Tausch gelesen: Im Dokument steht noch die alte Ansicht, das Lesen erzwingt kein Layout. */
function leseStand(view: ViewId, verlaesst: boolean): Stand {
  const springt = view === 'woche' && sprungRest() > 0
  const bereit = !document.querySelector('main [data-ladeplatz]') && (view !== 'woche' || !!document.querySelector('section[data-datum]'))
  return { y: springt ? sprung!.y : window.scrollY, bereit, springt, platz: verlaesst ? vermesse?.() : undefined }
}

/** Setzt die Stelle; reicht die Seite noch nicht so weit, bei jedem Wachsen des Inhalts noch einmal. */
function setze(y: number, springt: boolean): void {
  const versuch = () => {
    window.scrollTo({ top: y, behavior: 'auto' })
    return window.scrollY >= y - 1
  }
  /* Eine laufende weiche Bewegung schiebt Chrome noch ein Stück nach (gemessen 24 bis 354 px): im nächsten Bild noch einmal setzen. */
  if (springt) window.requestAnimationFrame(versuch)
  const main = document.querySelector('main')
  if (versuch() || !main) return
  const beobachter = new ResizeObserver(() => versuch() && warten?.())
  const ende = () => {
    beobachter.disconnect()
    window.clearTimeout(frist)
    for (const art of BERUEHRUNG) window.removeEventListener(art, ende)
    warten = undefined
  }
  const frist = window.setTimeout(ende, FRIST_MS)
  for (const art of BERUEHRUNG) window.addEventListener(art, ende, { passive: true })
  warten = ende
  beobachter.observe(main)
}

function wechsle(alt: Ansicht, neu: Ansicht, stand: Stand, klick: boolean): void {
  const andere = alt.view !== neu.view
  if (andere && stand.bereit && !warten) stellen.set(alt.view, { y: stand.y, liste: alt.liste, platz: stand.platz })
  warten?.()
  wocheSteht = false
  if (!klick || (istKalender(alt.view) && istKalender(neu.view))) return
  const stelle = andere ? stellen.get(neu.view) : undefined
  const passt = stelle?.liste === neu.liste
  wocheSteht = neu.view === 'woche' && passt
  const y = passt ? stelle.y : 0
  /* Oben nach oben: nichts zu tun, und das Setzen erzwänge ein Layout (Tippen in der Suche). */
  if (y > 0 || stand.y > 0) setze(y, stand.springt)
}

/** Einmal in `AppInhalt`: merkt beim Verlassen die Stelle der alten Ansicht und setzt vor dem Zeichnen die der neuen. */
export function useReiterStelle(route: AppRoute, grouped: boolean, ohneSynchro: boolean): void {
  const neu: Ansicht = { view: route.view, liste: listeVon(route, grouped, ohneSynchro) }
  const vorher = useRef(neu)
  const alt = vorher.current
  const verlaesst = alt.view !== neu.view
  const stand = verlaesst || alt.liste !== neu.liste ? leseStand(alt.view, verlaesst) : undefined
  useLayoutEffect(() => {
    const klick = gewollt
    gewollt = false
    if (!stand) return
    vorher.current = neu
    wechsle(alt, neu, stand, klick)
  }, [route, neu.liste])
  /* Verweise im Text und im Fuß (`#/quellen`) gehen am Router vorbei. */
  useEffect(() => {
    const beiKlick = (e: MouseEvent) => {
      const ziel = (e.target as Element | null)?.closest?.('a[href^="#/"]')?.getAttribute('href')
      if (ziel && ziel !== window.location.hash && !e.ctrlKey && !e.metaKey && !e.shiftKey) meldeWechsel()
    }
    document.addEventListener('click', beiKlick, true)
    return () => document.removeEventListener('click', beiKlick, true)
  }, [])
}

/** Eine Zahl wie aus `useState`, die den Wechsel des Reiters überlebt (aufgeklappte Karten je Liste); ein neuer Name beginnt bei `start`. */
export function useGemerkteZahl(name: string, start: number): [number, (plus: number) => void] {
  const [, zeichne] = useState(0)
  const zahl = werte.get(name) ?? start
  const mehr = (plus: number) => {
    const neu = (werte.get(name) ?? start) + plus
    werte.delete(name)
    werte.set(name, neu)
    if (werte.size > MERK_LISTEN) werte.delete(werte.keys().next().value!)
    zeichne((n) => n + 1)
  }
  return [zahl, mehr]
}
