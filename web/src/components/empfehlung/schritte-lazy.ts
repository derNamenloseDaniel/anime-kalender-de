import type { ComponentProps } from 'react'
import { lazyMitRueckfall } from '../lazy-mit-rueckfall.tsx'

type Paket = typeof import('./Schritte.tsx')
const laden = () => import('./Schritte.tsx')

/** Duell, Vorschläge und Leinwand zeichnet „Entdecken“ erst nach der Einleitung: Ihr Code (rund 14 KB) lädt mit dem Pool, nicht vor dem ersten Bild. */
export const Duell = lazyMitRueckfall<ComponentProps<Paket['Duell']>>(laden, (m) => m.Duell)
export const Leinwand = lazyMitRueckfall<ComponentProps<Paket['Leinwand']>>(laden, (m) => m.Leinwand)
export const Vorschlaege = lazyMitRueckfall<ComponentProps<Paket['Vorschlaege']>>(laden, (m) => m.Vorschlaege)

/** Lädt das Paket. Der Pool gilt erst als da, wenn es da ist (`empfehlung-daten.ts`): So zeichnet jeder Schritt ohne Platzhalter. */
export const schritteVorab = (): Promise<unknown> => Promise.all([Duell.vorab(), Leinwand.vorab(), Vorschlaege.vorab()])
