import { TIPPFLAECHE } from './tippziel.ts'

/**
 * Klassen des Kalender-Knopfs („Merken") an Pillen. Mit Farbe sitzt er als Eckknopf auf der Pille; die Trefferfläche
 * ist 44 px groß (`TIPPFLAECHE`), optisch unverändert.
 */
export function merkenHuelleKlasse(mitFarbe: boolean): string {
  if (!mitFarbe) return 'relative ml-2 shrink-0'
  return 'absolute -bottom-1.5 -right-1.5 z-10'
}

/** In einer Anbieterzeile: ein 44-px-Knopf neben dem Link, ohne Eckplatz. */
export const MERKEN_ZEILE_HUELLE = 'relative shrink-0'
export const MERKEN_ZEILE_KNOPF =
  'grid size-11 shrink-0 cursor-pointer place-items-center rounded-full border border-ak-rand text-ak-text transition hover:border-ak-leise hover:bg-ak-flaeche-2'

export function merkenKnopfKlasse(mitFarbe: boolean): string {
  const basis = mitFarbe
    ? 'grid size-6 shrink-0 cursor-pointer place-items-center rounded-full bg-ak-pille text-ak-text transition hover:bg-ak-pille-hover'
    : 'grid size-7 shrink-0 cursor-pointer place-items-center rounded-full bg-ak-flaeche-2 text-ak-text transition hover:bg-ak-flaeche-3'
  return `${basis} ${TIPPFLAECHE}`
}

export const merkenSymbolKlasse = (mitFarbe: boolean): string => (mitFarbe ? 'size-3.5' : 'size-4')

/** Höhe des Menüs mit seinen zwei Wegen (zweimal `py-2` + `text-t4`), samt Rand. */
export const MERKEN_MENUE_HOEHE = 88

/**
 * Wo das Menü steht: unter dem Knopf, und über ihm, wenn darunter kein Platz ist. Unten im Handy-Fenster öffnete es sich sonst
 * außerhalb des Bilds, und Rollen schließt es (23.12.2026, Issue 7883).
 */
export function merkenMenueLage(knopf: { top: number; bottom: number }, fensterHoehe: number): { top: number } | { bottom: number } {
  return knopf.bottom + 4 + MERKEN_MENUE_HOEHE <= fensterHoehe ? { top: knopf.bottom + 4 } : { bottom: fensterHoehe - knopf.top + 4 }
}
