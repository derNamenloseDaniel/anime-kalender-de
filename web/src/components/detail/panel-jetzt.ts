import { useEffect, useState } from 'react'
import { minutenTakt } from '../../lib/minuten-takt.ts'

/**
 * Die Uhr des Detail-Panels: zu jeder vollen Minute neu. Karte („Nächste Folge“, „10 von 12 erschienen“) und Reiter-Marken
 * rechnen alle mit dieser einen Uhr, damit sie um 17:00 zugleich umspringen (Daniel, 20.12.2026: Tooltip nannte noch Folge 10,
 * als die Karte schon Folge 11 zeigte). Ein Takt je offenem Panel, kein eigener Timer je Reiter.
 */
export function usePanelJetzt(): Date {
  const [jetzt, setJetzt] = useState(() => new Date())
  useEffect(() => minutenTakt(() => setJetzt(new Date())), [])
  return jetzt
}
