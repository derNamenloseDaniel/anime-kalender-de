import { useEffect, useState } from 'react'
import type { EmpfehlungsDatei } from '@shared/empfehlung-pool.ts'
import { einstiegeOhneEcchi } from '@shared/entdecken-mosaik.ts'
import { baueKontext, type Kontext } from '@shared/empfehlung-vektor.ts'
import type { Title } from '@shared/types.ts'
import { schritteVorab } from '../components/empfehlung/schritte-lazy.ts'
import { loadAllTitles, loadJson, type Dataset } from './data.ts'
import { ecchiZeigen } from './ecchi.ts'
import { planeNachladen } from './start-daten.ts'

let kontextVersprechen: Promise<Kontext> | undefined

/** Die Datei ohne Ecchi-Einstiege, solange Ecchi ausgeblendet ist (`ecchi.ts`). */
export function ohneEcchiEinstiege(datei: EmpfehlungsDatei, zeigen = ecchiZeigen()): EmpfehlungsDatei {
  return zeigen ? datei : einstiegeOhneEcchi(datei)
}

/** Pool-Datei laden und den Merkmalsraum einmal rechnen; die Rechnung läuft nach dem ersten Bild (setTimeout), nicht im Ladeweg. */
export function ladeKontext(): Promise<Kontext> {
  kontextVersprechen ??= loadJson<EmpfehlungsDatei>('empfehlung.json').then(
    (datei) => new Promise<Kontext>((fertig) => setTimeout(() => fertig(baueKontext(ohneEcchiEinstiege(datei))), 0)),
  )
  return kontextVersprechen
}

export interface EmpfehlungsDaten {
  kontext?: Kontext
  /** Bilder, Handlung-Zubehör, Trailer und Links je Kennung; kommen etwas später als der Kontext. */
  titel?: Map<number, Title>
  fehler?: true
}

/** Lädt Pool und Titelbestand parallel (beim Start aus der Kopfdatei nacheinander); die Reise startet, sobald der Kontext und das Paket ihrer Schritte da sind, die Bilder folgen. */
export function useEmpfehlungsDaten(data: Dataset): EmpfehlungsDaten {
  const [stand, setStand] = useState<EmpfehlungsDaten>({})
  useEffect(() => {
    let aktiv = true
    const pool = () => void Promise.all([ladeKontext(), schritteVorab()]).then(([kontext]) => aktiv && setStand((s) => ({ ...s, kontext }))).catch(() => aktiv && setStand((s) => ({ ...s, fehler: true })))
    /* Aus der Kopfdatei (`data.teil`) steht die Einleitung ohne Pool: Er folgt nach ihren Bildern oder bei der ersten Bedienung, der Titelbestand mit dem vollen Datensatz. */
    const plan = data.teil ? planeNachladen(pool, 'main img') : undefined
    if (!data.teil) {
      pool()
      loadAllTitles(data)
        .then((alle) => aktiv && setStand((s) => ({ ...s, titel: new Map(alle.map((t) => [t.id, t])) })))
        .catch(() => undefined)
    }
    return () => {
      aktiv = false
      plan?.()
    }
  }, [data])
  return stand
}
