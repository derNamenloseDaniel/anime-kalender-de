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

/** Höhe des Menüs: zwei Einträge zu je `py-2` (16 px) und einer Zeile `text-t4` (18 px), dazu 2 px Rand. */
export const MERKEN_MENUE_HOEHE = 70

/**
 * Wo das Menü steht: unter dem Knopf, über ihm, wenn darunter kein Platz ist. Unten im Handy-Fenster öffnete es sich sonst
 * außerhalb des Bilds, und Rollen schließt es (23.12.2026, Issue 7883). Passt es weder noch, bleibt es am unteren Rand im Bild.
 */
export function merkenMenueLage(knopf: { top: number; bottom: number }, fensterHoehe: number): { top: number } | { bottom: number } {
  if (knopf.bottom + 4 + MERKEN_MENUE_HOEHE <= fensterHoehe) return { top: knopf.bottom + 4 }
  return knopf.top - 4 - MERKEN_MENUE_HOEHE >= 0 ? { bottom: fensterHoehe - knopf.top + 4 } : { bottom: 4 }
}

/** Hat sich der Knopf seit dem Öffnen bewegt? Bruchteile eines Pixels (Zoom, Rundung) zählen nicht. */
export function merkenKnopfBewegt(vorher: { top: number; left: number }, jetzt: { top: number; left: number }): boolean {
  return Math.abs(jetzt.top - vorher.top) > 1 || Math.abs(jetzt.left - vorher.left) > 1
}
