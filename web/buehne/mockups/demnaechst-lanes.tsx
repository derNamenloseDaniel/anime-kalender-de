import { useState, type ReactNode } from 'react'
import type { Title } from '@shared/types.ts'
import { todayIso } from '@shared/time.ts'
import { DetailPanel } from '../../src/components/DetailPanel.tsx'
import type { Dataset } from '../../src/lib/data.ts'
import { useDatensatz, useTitelListen } from '../ausschnitte/datensatz.ts'
import { mockup, type Entwurf } from '../register.ts'
import { DemnaechstAnsicht, DemnaechstVorher, rasterMitZeilen, type KartenRahmen, type Variante } from './demnaechst-lanes-teile.tsx'

/**
 * „Demnächst“ nach Erscheinungsart, Staffel und Datum als Abzeichen im Cover (Issue 7885). Zwei Ansichten derselben Varianten:
 * `demnaechst-lanes` zeigt nur die geteilte Gruppe (Ausschnitt `entwurf`, je Fall), `demnaechst-lanes-kachel` dieselben Zeilen im echten Raster.
 * Die Regel steht in `demnaechst-lanes-art.ts`, die Bauteile in `demnaechst-lanes-teile.tsx`.
 */
const LEER = new Set<number>()
const nichts = () => {}

/** Lädt den Bestand des Falls. Ein Klick auf eine Karte öffnet das echte Detail-Panel wie im Ausschnitt `kachel` (Escape und Kreuz schließen es), der Stern merkt den Titel in der Zelle. */
function MitPanel({ zeige }: { zeige: (p: { data: Dataset; titel: Title[]; today: string; rahmen: Partial<KartenRahmen> }) => ReactNode }) {
  const data = useDatensatz()
  const listen = useTitelListen(data)
  const [offen, setOffen] = useState<number>()
  const [gemerkt, setGemerkt] = useState(LEER)
  if (!data || !listen) return null
  const merke = (id: number) => setGemerkt((alt) => new Set(alt.has(id) ? [...alt].filter((x) => x !== id) : [...alt, id]))
  return (
    <>
      {zeige({ data, titel: [...listen.mit, ...listen.ohne], today: todayIso(), rahmen: { onOpenTitle: setOffen, favorites: gemerkt, onToggleFavorite: merke } })}
      {offen !== undefined && (
        <DetailPanel data={data} titleId={offen} favorites={gemerkt} hidden={LEER} onToggleFavorite={merke} onToggleHidden={nichts} onClose={() => setOffen(undefined)} onOpenTitle={setOffen} onFilterBy={nichts} />
      )}
    </>
  )
}

const nachher = (variante: Variante): Entwurf =>
  function Nachher() {
    return <MitPanel zeige={(p) => <DemnaechstAnsicht variante={variante} {...p} />} />
  }

const Vorher: Entwurf = () => <MitPanel zeige={(p) => <DemnaechstVorher {...p} />} />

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
  varianten: Object.fromEntries(VARIANTEN.map((v) => [v, { ersatz: { DbRaster: rasterMitZeilen(v) }, notiz: NOTIZ[v] }])),
})
