import type { Release, Title } from '@shared/types.ts'
import { titelSynchroAngekuendigt } from '@shared/ankuendigung.ts'
import { releaseStatus } from '@shared/logic.ts'
import { anzeigeName } from '@shared/titles.ts'
import { groupByFranchise } from '../../src/lib/db-gruppen.ts'
import { gruppiereNachRelevanz, stufeTitelEin } from '../../src/lib/db-relevanz.ts'
import { markeOhneDoppel, staffelMarken } from '../../src/lib/db-staffel-marke.ts'

/**
 * Mockup `demnaechst-lanes`: „Demnächst“ geteilt nach Erscheinungsart. Rein, ohne Oberfläche; was unter „Demnächst“ steht,
 * entscheidet weiter die Seite (`gruppiereNachRelevanz`), hier kommt nur die Zeile dazu.
 */
export type ZeilenArt = 'stream' | 'kino' | 'disc' | 'tv' | 'offen' | 'angekuendigt'

/** Feste Reihenfolge der Zeilen; leere fallen weg. */
export const ZEILEN_REIHENFOLGE: readonly ZeilenArt[] = ['stream', 'kino', 'disc', 'tv', 'offen', 'angekuendigt']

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

const startVon = (r: Release): string => r.schedule?.firstEpisodeDate ?? ''

/** Die Erscheinungsart eines Termins. */
export function artVon(r: Pick<Release, 'platform' | 'releaseType'>): ZeilenArt {
  if (r.platform === 'kino') return 'kino'
  if (r.platform === 'tv') return 'tv'
  if (r.platform === 'disc' || r.releaseType === 'disc') return 'disc'
  return 'stream'
}

/** Am selben Tag: Stream vor Kino vor Disc vor Fernsehen. */
const RANG: readonly ZeilenArt[] = ['stream', 'kino', 'disc', 'tv']

/**
 * Wo erscheint der Titel am Tag `ab`? Es zählen die Termine dieses Tages; nennt keiner den Tag (Datum aus der Erstausgabe),
 * der früheste kommende. Ein Stream ohne Datum zählt nicht, so führt Stream ohne Datum plus Disc mit Datum zu „Disc“.
 * Ohne jeden Termin bleibt der Ort offen.
 */
export function erscheinungsArt(releases: Release[], ab: string | undefined, today: string): { art: ZeilenArt; auchDisc: boolean } {
  const gueltig = releases.filter((r) => startVon(r) && releaseStatus(r, today) !== 'unbekannt')
  let amTag = gueltig.filter((r) => startVon(r) === ab)
  if (!amTag.length) {
    const kommend = gueltig.filter((r) => startVon(r) > today).sort((a, b) => startVon(a).localeCompare(startVon(b)))
    amTag = kommend.filter((r) => startVon(r) === startVon(kommend[0]!))
  }
  const arten = new Set(amTag.map(artVon))
  const art = RANG.find((a) => arten.has(a)) ?? 'offen'
  return { art, auchDisc: art === 'stream' && arten.has('disc') }
}

/** Eine Ankündigung zählt nur mit Quelle, die eine deutsche Fassung nennt (`angekuendigt`, nicht `offen`). */
export function angekuendigtMitQuelle(t: Title): boolean {
  if (!titelSynchroAngekuendigt(t)) return false
  return Boolean(t.synchroAnkuendigung?.quelle) || (t.ankuendigung?.synchro === 'angekuendigt' && t.ankuendigung.quellen.length > 0)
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
  return ZEILEN_REIHENFOLGE.filter((art) => korb.has(art)).map((art) => ({ art, eintraege: korb.get(art)! }))
}

/** Aus dem ganzen Bestand: was die Seite unter „Demnächst“ zeigt, in Zeilen. */
export function bildeZeilen(titel: Title[], releasesByTitle: Map<number, Release[]>, today: string): Zeile[] {
  const bald = gruppiereNachRelevanz(groupByFranchise(titel), releasesByTitle, today).find((g) => g.art === 'bald')?.eintraege ?? []
  return teileInZeilen(bald, angekuendigteOhneTermin(titel, releasesByTitle, today), releasesByTitle, today)
}

/** „07.11.“; liegt der Tag in einem anderen Jahr als heute, „06.01.27“. */
export function datumKurz(ab: string, today: string): string {
  const tag = `${ab.slice(8, 10)}.${ab.slice(5, 7)}.`
  return ab.slice(0, 4) === today.slice(0, 4) ? tag : `${tag}${ab.slice(2, 4)}`
}

/** Das Abzeichen im Cover: groß das Datum oder der Zeitraum (mit „+ Disc“), klein die Staffel; ohne Datum steht die Staffel groß. Die Art steht an der Zeile. */
export function abzeichenVon(e: ZeilenEintrag, today: string): { haupt: string; klein?: string } | undefined {
  const wann = e.ab ? datumKurz(e.ab, today) : e.zeitraum
  if (wann) return { haupt: e.auchDisc ? `${wann} + Disc` : wann, ...(e.staffel && { klein: e.staffel }) }
  return e.staffel ? { haupt: e.staffel } : undefined
}

/** Wie viele Karten alle Zeilen zusammen tragen (Zahl an „Demnächst“). */
export const zaehleKarten = (zeilen: Zeile[]): number => zeilen.reduce((n, z) => n + z.eintraege.length, 0)
