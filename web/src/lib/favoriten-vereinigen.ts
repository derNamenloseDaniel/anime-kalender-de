import { gesehenAusText, gesehenText, vereinigeGesehen, type GesehenStand } from './gesehen-vereinigen.ts'

/**
 * Drei-Wege-Vereinigung: `basis` ist der Stand des letzten erfolgreichen Abgleichs.
 * Dazugekommenes beider Seiten bleibt; entfernt wird, was eine Seite seit der Basis
 * entfernt hat. Ohne Basis (erster Abgleich) wird nur vereinigt, nie gelöscht.
 */
export function vereinigeFavoriten(basis: Set<number> | null, lokal: Set<number>, server: Set<number>): Set<number> {
  const ergebnis = new Set([...lokal, ...server])
  if (!basis) return ergebnis
  for (const id of basis) if (!lokal.has(id) || !server.has(id)) ergebnis.delete(id)
  return ergebnis
}

/** Was der Dienst gespeichert hat; `gesehen` fehlt, solange der Dienst „gesehen bis“ noch nicht kennt. */
export interface ServerStand {
  favoriten: number[]
  gesehen?: GesehenStand
}

/** Alles, was ein Abgleich von außen braucht — im Browser echt, im Test eine Attrappe. */
export interface AbgleichAnschluss {
  hole: () => Promise<ServerStand>
  /** `gesehen` nur, wenn es vom Serverstand abweicht. */
  sende: (ids: number[], gesehen?: GesehenStand) => Promise<unknown>
  lokal: () => Set<number>
  setzeLokal: (ids: Set<number>) => void
  basis: () => string | null
  merkeBasis: (text: string) => void
  /** „Gesehen bis“, mit eigener Basis. */
  gesehen: {
    lokal: () => GesehenStand
    setzeLokal: (stand: GesehenStand) => void
    basis: () => string | null
    merkeBasis: (text: string) => void
  }
}

export const standText = (ids: Iterable<number>): string => [...ids].sort((a, b) => a - b).join(',')
const stand = standText

/** Ohne Basis (erster Abgleich) kommen die Titel der Datums-Ablage dazu, danach nichts mehr. */
export function ergaenzungBeimErstabgleich(basis: string | null, mitDatum: number[]): number[] {
  return basis === null ? mitDatum : []
}

/** Ein Teil des Abgleichs: was zu senden ist, und der Abschluss nach gelungenem Senden. */
interface Plan<T> {
  vereint: T
  senden: boolean
  abschliessen: () => void
}

function planeFavoriten(a: AbgleichAnschluss, vomServer: number[]): Plan<Set<number>> {
  const server = new Set(vomServer)
  const lokal = a.lokal()
  const roh = a.basis()
  const basis = roh === null ? null : new Set(roh.split(',').filter(Boolean).map(Number))
  const vereint = vereinigeFavoriten(basis, lokal, server)
  const text = stand(vereint)
  const abschliessen = () => {
    if (stand(a.lokal()) !== stand(lokal)) return
    // Vor dem lokalen Schreiben, damit der Hook die Änderung nicht noch einmal abgleicht.
    a.merkeBasis(text)
    if (text !== stand(lokal)) a.setzeLokal(vereint)
  }
  return { vereint, senden: text !== stand(server), abschliessen }
}

function planeGesehen(a: AbgleichAnschluss['gesehen'], server: GesehenStand): Plan<GesehenStand> {
  const lokal = a.lokal()
  const roh = a.basis()
  const vereint = vereinigeGesehen(roh === null ? null : gesehenAusText(roh), lokal, server)
  const text = gesehenText(vereint)
  const abschliessen = () => {
    if (gesehenText(a.lokal()) !== gesehenText(lokal)) return
    a.merkeBasis(text)
    if (text !== gesehenText(lokal)) a.setzeLokal(vereint)
  }
  return { vereint, senden: text !== gesehenText(server), abschliessen }
}

/**
 * Holt den Serverstand, führt ihn mit dem lokalen zusammen und schickt ihn zurück, wenn er abweicht: Favoriten und „gesehen bis“ in
 * einer Anfrage, jedes mit eigener Basis.
 *
 * Die Basis wird erst nach gelungenem Senden gemerkt. Änderte der Nutzer während des Sendens
 * einen Stern oder eine Folge, wird für diesen Teil nichts geschrieben und keine Basis gemerkt: das Lokale
 * gewinnt, der nächste Abgleich vereinigt erneut.
 */
export async function gleicheAb(a: AbgleichAnschluss): Promise<void> {
  const server = await a.hole()
  const favoriten = planeFavoriten(a, server.favoriten)
  const gesehen = server.gesehen && planeGesehen(a.gesehen, server.gesehen)
  if (favoriten.senden || gesehen?.senden) {
    await a.sende([...favoriten.vereint].sort((x, y) => x - y), gesehen?.senden ? gesehen.vereint : undefined)
  }
  favoriten.abschliessen()
  gesehen?.abschliessen()
}
