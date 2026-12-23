import { useState, type ReactNode } from 'react'
import type { Title } from '@shared/types.ts'
import { todayIso } from '@shared/time.ts'
import { DetailPanel } from '../../src/components/DetailPanel.tsx'
import type { Dataset } from '../../src/lib/data.ts'
import { useDatensatz, useTitelListen } from '../ausschnitte/datensatz.ts'
import { mockup, type Entwurf } from '../register.ts'
import { DemnaechstAnsicht, rasterMitZeilen, type Variante } from './demnaechst-lanes-teile.tsx'

/**
 * „Demnächst“ nach Erscheinungsart, Staffel und Datum als Abzeichen im Cover (Issue 7885). Zwei Ansichten derselben Varianten:
 * `demnaechst-lanes` zeigt nur die geteilte Gruppe (Ausschnitt `entwurf`, je Fall), `demnaechst-lanes-kachel` dieselben Zeilen im echten Raster.
 * Gebaut ist Variante B (Issue 7902): Regel in `web/src/lib/db-demnaechst.ts`, Bauteil in `web/src/components/db-demnaechst.tsx`.
 */
const LEER = new Set<number>()
const nichts = () => {}

/** Lädt den Bestand des Falls; ein Klick auf eine Karte öffnet das echte Detail-Panel wie im Ausschnitt `kachel` (Escape und Kreuz schließen es). */
function MitPanel({ zeige }: { zeige: (p: { data: Dataset; titel: Title[]; today: string; oeffne: (id: number) => void }) => ReactNode }) {
  const data = useDatensatz()
  const listen = useTitelListen(data)
  const [offen, setOffen] = useState<number>()
  if (!data || !listen) return null
  return (
    <>
      {zeige({ data, titel: [...listen.mit, ...listen.ohne], today: todayIso(), oeffne: setOffen })}
      {offen !== undefined && (
        <DetailPanel data={data} titleId={offen} favorites={LEER} hidden={LEER} onToggleFavorite={nichts} onToggleHidden={nichts} onClose={() => setOffen(undefined)} onOpenTitle={setOffen} onFilterBy={nichts} />
      )}
    </>
  )
}

const nachher = (variante: Variante): Entwurf =>
  function Nachher() {
    return <MitPanel zeige={(p) => <DemnaechstAnsicht variante={variante} {...p} />} />
  }

/* Gebaut ist B: „Vorher“ zeigt den Stand der Seite. */
const Vorher: Entwurf = nachher('B')

const NOTIZ: Record<Variante, string> = {
  A: 'Zeilen untereinander, jede mit eigener Überschrift; Abzeichen als Pille unten links im Cover.',
  B: 'Kurze Zeilen teilen sich eine Reihe (Stream neben Fernsehen), volle nehmen die ganze Breite; Abzeichen als Blatt mit großem Datum.',
  C: 'Die Überschrift ist die erste Kachel der Zeile, eine einzelne Karte steht so nie allein; Abzeichen als Leiste am Fuß des Covers.',
}

const VARIANTEN: Variante[] = ['A', 'B', 'C']

mockup({
  name: 'demnaechst-lanes',
  titel: 'Datenbank: „Demnächst“ nach Erscheinungsart, Abzeichen im Cover',
  ausschnitt: 'entwurf',
  faelle: ['demnaechst-alle', 'bride-barrier-master', 'witch-holy-night', 'bocchi-the-rock', 'digimon-tri-tv', 'a-new-dawn', 'black-clover-s2', 'inazuma-eleven-film'],
  mit360: true,
  vorher: Vorher,
  varianten: Object.fromEntries(VARIANTEN.map((v) => [v, { ersatz: {}, entwurf: nachher(v), notiz: NOTIZ[v] }])),
})

mockup({
  name: 'demnaechst-lanes-kachel',
  titel: 'Datenbank: „Demnächst“ nach Erscheinungsart im echten Raster',
  ausschnitt: 'kachel',
  faelle: ['demnaechst-alle'],
  varianten: Object.fromEntries(VARIANTEN.map((v) => [v, { ersatz: v === 'B' ? {} : { DbRaster: rasterMitZeilen(v) }, notiz: NOTIZ[v] }])),
})
