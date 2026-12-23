/**
 * „Demnächst“ nach Erscheinungsart (Issue 7902, Variante B): Stream, Kino, Disc, Fernsehen, Ohne Termin. Rein, ohne Oberfläche; was unter
 * „Demnächst“ steht, entscheidet weiter `gruppiereNachRelevanz`, hier kommt nur der Bereich dazu.
 */
import type { PlatformId, Release, Title } from '@shared/types.ts'
import { titelSynchroAngekuendigt } from '@shared/ankuendigung.ts'
import { releaseStatus } from '@shared/logic.ts'
import { anzeigeName, reihenVertreter } from '@shared/titles.ts'
import { stufeTitelEin, type RelevanzGruppe } from './db-relevanz.ts'
import { markeOhneDoppel, staffelMarken } from './db-staffel-marke.ts'

/** `offen`: Termin ohne erkennbaren Ort; `angekuendigt`: Synchro angekündigt, ohne Termin. */
export type Bereich = 'stream' | 'kino' | 'disc' | 'tv' | 'offen' | 'angekuendigt'

/** Feste Reihenfolge der Bereiche; leere fallen weg. */
export const BEREICHE: readonly Bereich[] = ['stream', 'kino', 'disc', 'tv', 'offen', 'angekuendigt']

interface Kachel {
  main: Title
  members: Title[]
}

/** Eine Kachel unter „Demnächst“ samt ihrem Bereich. */
export type BaldKachel = Kachel & {
  ab?: string
  titelId: number
  staffel?: string
  bereich: Bereich
  /** Stream und Disc am selben Tag: die Kachel steht unter „Stream“, das Abzeichen nennt die Disc dazu. */
  auchDisc?: boolean
  /** Nur ohne Termin: der Zeitraum, den die Quelle nennt („2027“). */
  zeitraum?: string
}

const startVon = (r: Release): string => r.schedule?.firstEpisodeDate ?? ''

/** Die Erscheinungsart eines Termins. */
export function artVon(r: Pick<Release, 'platform' | 'releaseType'>): Bereich {
  if (r.platform === 'kino') return 'kino'
  if (r.platform === 'tv') return 'tv'
  if (r.platform === 'disc' || r.releaseType === 'disc') return 'disc'
  return 'stream'
}

/** Am selben Tag: Stream vor Kino vor Disc vor Fernsehen. */
const RANG: readonly Bereich[] = ['stream', 'kino', 'disc', 'tv']

/**
 * Die Termine, die sagen, wo der Titel am Tag `ab` erscheint; nennt keiner den Tag (Datum aus der Erstausgabe), die des frühesten kommenden.
 * Ein Stream ohne Datum zählt nicht, so führt Stream ohne Datum plus Disc mit Datum zu „Disc“.
 */
function termineDesTags(releases: Release[], ab: string | undefined, today: string): Release[] {
  const gueltig = releases.filter((r) => startVon(r) && releaseStatus(r, today) !== 'unbekannt')
  const amTag = gueltig.filter((r) => startVon(r) === ab)
  if (amTag.length) return amTag
  const kommend = gueltig.filter((r) => startVon(r) > today).sort((a, b) => startVon(a).localeCompare(startVon(b)))
  return kommend.filter((r) => startVon(r) === startVon(kommend[0]!))
}

/** Wo erscheint der Titel am Tag `ab`? Ohne jeden Termin bleibt der Ort offen. */
export function erscheinungsArt(releases: Release[], ab: string | undefined, today: string): { art: Bereich; auchDisc: boolean } {
  const arten = new Set(termineDesTags(releases, ab, today).map(artVon))
  const art = RANG.find((a) => arten.has(a)) ?? 'offen'
  return { art, auchDisc: art === 'stream' && arten.has('disc') }
}

/** Die Anbieter-Pille, die zum gezeigten Termin passt; `frei` hält die Ausschlüsse der Filter ein. Ohne passenden Termin `undefined`. */
export function terminPlattform(releases: Release[], ab: string | undefined, bereich: Bereich, today: string, frei: (r: Release) => boolean): PlatformId | undefined {
  return termineDesTags(releases, ab, today).find((r) => artVon(r) === bereich && frei(r))?.platform
}

/** Eine Ankündigung zählt nur mit Quelle, die eine deutsche Fassung nennt (`angekuendigt`, nicht `offen`). */
export function angekuendigtMitQuelle(t: Title): boolean {
  if (!titelSynchroAngekuendigt(t)) return false
  return Boolean(t.synchroAnkuendigung?.quelle) || (t.ankuendigung?.synchro === 'angekuendigt' && t.ankuendigung.quellen.length > 0)
}

/** Titel mit angekündigter Synchro, die weder laufen noch einen Termin haben noch erschienen sind, als eigene Kacheln; nach Namen. */
function ohneTerminKacheln(gruppen: Kachel[], releasesByTitle: Map<number, Release[]>, today: string): BaldKachel[] {
  const treffer: BaldKachel[] = []
  for (const g of gruppen) {
    let marken: Map<number, string> | undefined
    for (const t of g.members) {
      if (!angekuendigtMitQuelle(t) || stufeTitelEin(t, releasesByTitle.get(t.id) ?? [], today).art !== 'unbekannt') continue
      if (g.members.length > 1) marken ??= staffelMarken(g.members)
      const staffel = markeOhneDoppel(marken?.get(t.id), t)
      treffer.push({ main: t, members: [t], bereich: 'angekuendigt', titelId: t.id, staffel, zeitraum: t.synchroAnkuendigung?.zeitraum })
    }
  }
  return treffer.sort((a, b) => anzeigeName(a.main).localeCompare(anzeigeName(b.main), 'de'))
}

/** Aus „Ohne bekannten Termin“ zieht, was jetzt unter „Ohne Termin“ steht; eine Reihe behält ihre übrigen Teile. */
function ohneUmgezogene<T extends Kachel>(eintraege: RelevanzGruppe<T>['eintraege'], umgezogen: Set<number>): RelevanzGruppe<T>['eintraege'] {
  return eintraege.flatMap((e) => {
    const rest = e.gruppe.members.filter((m) => !umgezogen.has(m.id))
    if (rest.length === e.gruppe.members.length) return [e]
    if (!rest.length) return []
    const main = reihenVertreter(rest)
    return [{ ...e, gruppe: { ...e.gruppe, main, members: rest }, titelId: main.id }]
  })
}

/**
 * Teilt die Kacheln von „Demnächst“ nach Bereich (in der festen Reihenfolge, je Bereich die Reihenfolge der Seite) und holt die angekündigten
 * ohne Termin dazu. `gruppen` sind alle Kacheln der Liste, auch die aus anderen Gruppen: eine angekündigte Staffel einer Reihe bekommt ihre
 * eigene Kachel wie eine kommende. Ohne neue Ladezeit: gerechnet wird nur über die Titel, die die Liste schon hat.
 */
export function teileDemnaechst<T extends Kachel>(
  nachRelevanz: RelevanzGruppe<T>[],
  gruppen: T[],
  releasesByTitle: Map<number, Release[]>,
  today: string,
): { bald: BaldKachel[]; rest: RelevanzGruppe<T>[] } {
  const offen = ohneTerminKacheln(gruppen, releasesByTitle, today)
  const mitOrt = (nachRelevanz.find((g) => g.art === 'bald')?.eintraege ?? []).map((e): BaldKachel => {
    const releases = e.gruppe.members.flatMap((m) => releasesByTitle.get(m.id) ?? [])
    const { art, auchDisc } = erscheinungsArt(releases, e.ab, today)
    return { ...e.gruppe, ab: e.ab, titelId: e.titelId, staffel: e.staffel, bereich: art, ...(auchDisc && { auchDisc }) }
  })
  const bald = [...mitOrt, ...offen]
  bald.sort((a, b) => BEREICHE.indexOf(a.bereich) - BEREICHE.indexOf(b.bereich))
  const umgezogen = new Set(offen.map((e) => e.titelId))
  const rest = nachRelevanz
    .filter((g) => g.art !== 'bald')
    .map((g) => (g.art === 'unbekannt' && umgezogen.size ? { art: g.art, eintraege: ohneUmgezogene(g.eintraege, umgezogen) } : g))
    .filter((g) => g.eintraege.length > 0)
  return { bald, rest }
}

/** „07.11.“; liegt der Tag in einem anderen Jahr als heute, „06.01.27“. */
export function datumKurz(ab: string, today: string): string {
  const tag = `${ab.slice(8, 10)}.${ab.slice(5, 7)}.`
  return ab.slice(0, 4) === today.slice(0, 4) ? tag : `${tag}${ab.slice(2, 4)}`
}

/** Das Abzeichen im Cover: groß das Datum oder der Zeitraum (mit „+ Disc“), klein die Staffel; ohne Datum steht die Staffel groß. */
export function abzeichenVon(e: { ab?: string; zeitraum?: string; staffel?: string; auchDisc?: boolean }, today: string): { haupt: string; klein?: string } | undefined {
  const wann = e.ab ? datumKurz(e.ab, today) : e.zeitraum
  if (wann) return { haupt: e.auchDisc ? `${wann} + Disc` : wann, ...(e.staffel && { klein: e.staffel }) }
  return e.staffel ? { haupt: e.staffel } : undefined
}
