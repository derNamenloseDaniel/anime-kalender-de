import type { Release, Title } from '@shared/types.ts'
import { BEREICHE, type Bereich } from '../../src/lib/db-demnaechst.ts'
import { groupByFranchise } from '../../src/lib/db-gruppen.ts'
import { ordneListe, type ListenEintrag } from '../../src/lib/db-liste.ts'

/**
 * Mockup `demnaechst-lanes`, Varianten A und C: die Kacheln unter „Demnächst“ als Zeilen. Die Regel und Variante B sind gebaut
 * (`web/src/lib/db-demnaechst.ts`, Issue 7902); hier bleiben nur die Zeilen der verworfenen Entwürfe.
 */
export interface Zeile {
  art: Bereich
  eintraege: ListenEintrag[]
}

export const ZEILEN_NAME: Record<Bereich, string> = {
  stream: 'Stream',
  kino: 'Kino',
  disc: 'Disc',
  tv: 'Fernsehen',
  offen: 'Ort noch offen',
  angekuendigt: 'Ohne Termin',
}

/** Die Einträge mit Bereich (`ordneListe` hat sie schon geordnet) je Zeile; leere Zeilen fehlen. */
export const zeilenAus = (liste: ListenEintrag[]): Zeile[] =>
  BEREICHE.map((art) => ({ art, eintraege: liste.filter((e) => e.bereich === art) })).filter((z) => z.eintraege.length > 0)

/** Aus dem ganzen Bestand: was die Seite unter „Demnächst“ zeigt. */
export const baldListe = (titel: Title[], releasesByTitle: Map<number, Release[]>, today: string) => {
  const { liste, zahlen } = ordneListe(groupByFranchise(titel), 'relevanz', '', releasesByTitle, today)
  return { liste: liste.filter((e) => e.art === 'bald'), zahlen }
}

/** Wie viele Karten alle Zeilen zusammen tragen (Zahl an „Demnächst“). */
export const zaehleKarten = (zeilen: Zeile[]): number => zeilen.reduce((n, z) => n + z.eintraege.length, 0)
