import type { Release, Title } from '@shared/types.ts'
import { anzeigeName } from '@shared/titles.ts'
import { groupByFranchise } from '../../src/lib/db-gruppen.ts'
import { gruppiereNachRelevanz, stufeTitelEin } from '../../src/lib/db-relevanz.ts'
import { markeOhneDoppel, staffelMarken } from '../../src/lib/db-staffel-marke.ts'
import { BEREICHE, abzeichenVon, angekuendigtMitQuelle, datumKurz, erscheinungsArt, type Bereich } from '../../src/lib/db-demnaechst.ts'

export { abzeichenVon, datumKurz, erscheinungsArt }

/**
 * Mockup `demnaechst-lanes`: „Demnächst“ geteilt nach Erscheinungsart. Rein, ohne Oberfläche; was unter „Demnächst“ steht,
 * entscheidet weiter die Seite (`gruppiereNachRelevanz`), hier kommt nur die Zeile dazu.
 */
export type ZeilenArt = Bereich

export const ZEILEN_NAME: Record<ZeilenArt, string> = {
  stream: 'Stream',
  kino: 'Kino',
  disc: 'Disc',
  tv: 'Fernsehen',
  offen: 'Ort noch offen',
  angekuendigt: 'Ohne Termin',
}

interface Kachel {
  main: Title
  members: Title[]
}

export interface ZeilenEintrag {
  gruppe: Kachel
  art: ZeilenArt
  /** Der früheste Termin; fehlt in der Zeile „Angekündigt“. */
  ab?: string
  titelId: number
  staffel?: string
  /** Stream und Disc am selben Tag: die Karte steht unter „Stream“, das Abzeichen nennt die Disc dazu. */
  auchDisc?: boolean
  /** Nur „Angekündigt“: der Zeitraum, den die Quelle nennt („2027“). */
  zeitraum?: string
}

export interface Zeile {
  art: ZeilenArt
  eintraege: ZeilenEintrag[]
}

/** Titel mit angekündigter Synchro, die weder laufen noch einen Termin haben noch erschienen sind; nach Namen. */
export function angekuendigteOhneTermin(titel: Title[], releasesByTitle: Map<number, Release[]>, today: string): ZeilenEintrag[] {
  const reihen = new Map<number, Title[]>()
  for (const t of titel) {
    const schluessel = t.franchiseId ?? t.id
    const liste = reihen.get(schluessel)
    if (liste) liste.push(t)
    else reihen.set(schluessel, [t])
  }
  const treffer: ZeilenEintrag[] = []
  for (const t of titel) {
    if (!angekuendigtMitQuelle(t) || stufeTitelEin(t, releasesByTitle.get(t.id) ?? [], today).art !== 'unbekannt') continue
    const reihe = reihen.get(t.franchiseId ?? t.id)!
    const staffel = reihe.length > 1 ? markeOhneDoppel(staffelMarken(reihe).get(t.id), t) : undefined
    treffer.push({ gruppe: { main: t, members: [t] }, art: 'angekuendigt', titelId: t.id, staffel, zeitraum: t.synchroAnkuendigung?.zeitraum })
  }
  return treffer.sort((a, b) => anzeigeName(a.gruppe.main).localeCompare(anzeigeName(b.gruppe.main), 'de'))
}

/** Die Einträge unter „Demnächst“ (in der Reihenfolge der Seite) je Erscheinungsart, dazu die angekündigten ohne Termin. */
export function teileInZeilen(
  bald: { gruppe: Kachel; ab?: string; titelId?: number; staffel?: string }[],
  angekuendigt: ZeilenEintrag[],
  releasesByTitle: Map<number, Release[]>,
  today: string,
): Zeile[] {
  const korb = new Map<ZeilenArt, ZeilenEintrag[]>()
  for (const e of bald) {
    const releases = e.gruppe.members.flatMap((m) => releasesByTitle.get(m.id) ?? [])
    const { art, auchDisc } = erscheinungsArt(releases, e.ab, today)
    const eintrag: ZeilenEintrag = { gruppe: e.gruppe, art, ab: e.ab, titelId: e.titelId ?? e.gruppe.main.id, staffel: e.staffel, ...(auchDisc && { auchDisc }) }
    const liste = korb.get(art)
    if (liste) liste.push(eintrag)
    else korb.set(art, [eintrag])
  }
  if (angekuendigt.length) korb.set('angekuendigt', angekuendigt)
  return BEREICHE.filter((art) => korb.has(art)).map((art) => ({ art, eintraege: korb.get(art)! }))
}

/** Aus dem ganzen Bestand: was die Seite unter „Demnächst“ zeigt, in Zeilen. */
export function bildeZeilen(titel: Title[], releasesByTitle: Map<number, Release[]>, today: string): Zeile[] {
  const bald = gruppiereNachRelevanz(groupByFranchise(titel), releasesByTitle, today).find((g) => g.art === 'bald')?.eintraege ?? []
  return teileInZeilen(bald, angekuendigteOhneTermin(titel, releasesByTitle, today), releasesByTitle, today)
}

/** Wie viele Karten alle Zeilen zusammen tragen (Zahl an „Demnächst“). */
export const zaehleKarten = (zeilen: Zeile[]): number => zeilen.reduce((n, z) => n + z.eintraege.length, 0)
