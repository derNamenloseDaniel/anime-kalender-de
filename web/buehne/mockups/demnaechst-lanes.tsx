import { todayIso } from '@shared/time.ts'
import { useDatensatz, useTitelListen } from '../ausschnitte/datensatz.ts'
import { mockup, type Entwurf } from '../register.ts'
import { DemnaechstAnsicht, DemnaechstVorher, rasterMitZeilen, type Variante } from './demnaechst-lanes-teile.tsx'

/**
 * „Demnächst“ nach Erscheinungsart, Staffel und Datum als Abzeichen im Cover (Issue 7885). Zwei Ansichten derselben Varianten:
 * `demnaechst-lanes` zeigt nur die geteilte Gruppe (Ausschnitt `entwurf`, je Fall), `demnaechst-lanes-kachel` dieselben Zeilen im echten Raster.
 * Die Regel steht in `demnaechst-lanes-art.ts`, die Bauteile in `demnaechst-lanes-teile.tsx`.
 */
const nachher = (variante: Variante): Entwurf =>
  function Nachher() {
    const data = useDatensatz()
    const listen = useTitelListen(data)
    return data && listen ? <DemnaechstAnsicht variante={variante} data={data} titel={[...listen.mit, ...listen.ohne]} today={todayIso()} /> : null
  }

const Vorher: Entwurf = () => {
  const data = useDatensatz()
  const listen = useTitelListen(data)
  return data && listen ? <DemnaechstVorher data={data} titel={[...listen.mit, ...listen.ohne]} today={todayIso()} /> : null
}

const NOTIZ: Record<Variante, string> = {
  A: 'Zeilen untereinander, jede mit eigener Überschrift; Abzeichen als Pille unten links im Cover.',
  B: 'Kurze Zeilen teilen sich eine Reihe (Stream neben Kino), volle nehmen die ganze Breite; Abzeichen als Blatt mit großem Datum.',
  C: 'Die Überschrift ist die erste Kachel der Zeile, eine einzelne Karte steht so nie allein; Abzeichen als Leiste am Fuß des Covers.',
}

const VARIANTEN: Variante[] = ['A', 'B', 'C']

mockup({
  name: 'demnaechst-lanes',
  titel: 'Datenbank: „Demnächst“ nach Erscheinungsart, Abzeichen im Cover',
  ausschnitt: 'entwurf',
  faelle: ['alle', 'bride-barrier-master', 'witch-holy-night', 'bocchi-the-rock', 'digimon-tri-tv', 'a-new-dawn', 'black-clover-s2', 'inazuma-eleven-film'],
  mit360: true,
  vorher: Vorher,
  varianten: Object.fromEntries(VARIANTEN.map((v) => [v, { ersatz: {}, entwurf: nachher(v), notiz: NOTIZ[v] }])),
})

mockup({
  name: 'demnaechst-lanes-kachel',
  titel: 'Datenbank: „Demnächst“ nach Erscheinungsart im echten Raster',
  ausschnitt: 'kachel',
  faelle: ['alle'],
  varianten: Object.fromEntries(VARIANTEN.map((v) => [v, { ersatz: { DbRaster: rasterMitZeilen(v) }, notiz: NOTIZ[v] }])),
})
