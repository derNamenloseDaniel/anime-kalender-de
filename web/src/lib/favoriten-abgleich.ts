import { useEffect, useRef } from 'react'
import { starteTakt } from './favoriten-takt.ts'
import { ergaenzungBeimErstabgleich, gleicheAb, standText, type AbgleichAnschluss } from './favoriten-vereinigen.ts'
import { favoritDatumPflegen, favoritenErgaenzen, favoritenMitDatum, favoritenSetzen, lesFavoriten } from './favorites.ts'
import { gesehenText } from './gesehen-vereinigen.ts'
import { beiGesehenEingabe, gesehenErsetzen, gesehenLesen } from './gesehen.ts'
import { gesehenBasis, getSyncToken, gesendeterStand, merkeGesehenBasis, merkeGesendet, pullStand, pushFavorites, vergissAltenSendestand } from './newsletterSync.ts'

const ENTPRELLUNG_MS = 2500

/** Was ein anderes Gerät entfernt hat, verliert auch sein Merk-Datum — sonst holt die Ergänzung unten es nach erneutem Verbinden zurück. */
function setzeLokal(ids: Set<number>): void {
  for (const id of lesFavoriten()) if (!ids.has(id)) favoritDatumPflegen(id, false)
  favoritenSetzen(ids)
}

const anschluss = (token: string): AbgleichAnschluss => ({
  hole: () => pullStand(token),
  sende: (ids, gesehen) => pushFavorites(token, ids, true, gesehen),
  lokal: lesFavoriten,
  setzeLokal,
  basis: gesendeterStand,
  merkeBasis: merkeGesendet,
  gesehen: { lokal: gesehenLesen, setzeLokal: gesehenErsetzen, basis: gesehenBasis, merkeBasis: merkeGesehenBasis },
})

/*
  Migration bis 31.12.2026 (danach Ergänzung und `vergissAltenSendestand` entfernen): Der Abgleich vom
  23.11.2026 19:47 las den alten Sendestand als Basis und löschte Titel, die ein anderes Gerät auf dem Server
  überschrieben hatte. Beim ersten Abgleich mit der neuen Basis kommen sie aus der Datums-Ablage zurück.
*/
function vorbereiten(): void {
  favoritenErgaenzen(ergaenzungBeimErstabgleich(gesendeterStand(), favoritenMitDatum()))
  vergissAltenSendestand()
}

/** Ein Abgleich nach dem anderen: Takt und Sternänderung dürfen sich nicht überholen. */
let kette: Promise<void> = Promise.resolve()
export function abgleichen(token: string): Promise<void> {
  kette = kette
    .then(() => {
      vorbereiten()
      return gleicheAb(anschluss(token))
    })
    .catch(() => undefined)
  return kette
}

/**
 * Hält Favoriten und „gesehen bis“ mit dem Server gleich: beim Öffnen, bei Rückkehr in den Tab und nach jeder
 * Änderung — immer als Vereinigung mit dem Serverstand, nie als blindes Überschreiben,
 * sonst löscht ein Gerät, was das andere gerade gemerkt hat.
 */
export function useFavoritenAbgleich(favorites: Set<number>): void {
  useEffect(
    () =>
      starteTakt({
        token: getSyncToken,
        sichtbar: () => document.visibilityState !== 'hidden',
        jetzt: Date.now,
        abgleichen,
        bei: (f) => document.addEventListener('visibilitychange', f),
        ab: (f) => document.removeEventListener('visibilitychange', f),
      }),
    [],
  )
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => sternGeaendert(favorites, timer), [favorites])
  useEffect(() => beiGesehenEingabe(gesehenGeaendert), [])
}

let gesehenTimer: ReturnType<typeof setTimeout> | undefined
/** Nach einer Eingabe bei „gesehen bis“ entprellt abgleichen (beim Tippen von „12“ erst nach der 2). */
export function gesehenGeaendert(): void {
  const token = getSyncToken()
  clearTimeout(gesehenTimer)
  if (!token || gesehenText(gesehenLesen()) === gesehenBasis()) return
  gesehenTimer = setTimeout(() => void abgleichen(token), ENTPRELLUNG_MS)
}

/** Nach einer Sternänderung entprellt abgleichen; gibt das Aufräumen für den Effekt zurück. */
export function sternGeaendert(favorites: Set<number>, timer: { current?: ReturnType<typeof setTimeout> }): (() => void) | undefined {
  const token = getSyncToken()
  if (!token || standText(favorites) === gesendeterStand()) return
  clearTimeout(timer.current)
  timer.current = setTimeout(() => void abgleichen(token), ENTPRELLUNG_MS)
  return () => clearTimeout(timer.current)
}
