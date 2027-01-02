/**
 * Die Naht zwischen `fetch-pruefungen.ts` und `staffel-abschnitt.ts`: Eine Gruppe, die auf keinem üblichen Weg ankam, sucht je
 * Anbieter-Staffel den Abschnitt unseres Titels. Kommt auch hier nichts heraus, nennt der Grund Serie, Staffel und Zahlen statt „klären“.
 */
import type { CartoonStaffel } from '../../shared/cartoon-staffeln-typ.ts'
import { passenderSchnitt, type JeStaffel } from './cartoon-je-staffel.ts'
import { staffelBereiche } from './cartoon-wege.ts'
import type { DisneyStaffel } from './disney-gesamtnummer.ts'
import { adressKern, type DubCheck } from './dub-confirmed.ts'
import type { Folgenbereich } from './folgenbereiche.ts'
import { folgentitelAusNotiz } from './folgentitel-anker.ts'
import type { ListenTitel, Pruefung } from './pruefungen-hilfen.ts'
import { tmdbStaffeln } from './pruefungen-je-staffel.ts'
import { UMRECHNUNGS_VERMERK } from './handbeleg-anbieter-zaehlung.ts'
import { findeAbschnitt, type Abschnitt, type StaffelFrage } from './staffel-abschnitt.ts'
import { hauptStaffeln, staffelNummern, type Reiheneintrag } from './staffel-nummern.ts'
import { sagtSchon } from './staffel-zeichen.ts'
import type { Urteil } from './staffelsumme.ts'
import { folgenlisteVon } from './titel-bloecke.ts'
import { titelSchluessel } from './zuordnung.ts'

export type AbschnittTitel = ListenTitel & { staffeln?: CartoonStaffel[]; staffelnQuelle?: string }

export type AbschnittErgebnis =
  /** `umrechnung`: Der Beleg sagt, dass seine Folgen nicht die Nummern des Anbieters tragen (`handbeleg-anbieter-zaehlung.ts`). */
  | { art: 'titel'; id: number; cartoon: JeStaffel<Pruefung>; umrechnung: Extract<Urteil, { ok: true }> }
  | { art: 'schon' }
  | { art: 'offen'; grund: string; zuTun: string }

/**
 * Die eigenen Staffeln eines Cartoons in der Zählung seiner Folgentitel (`data/cartoon-folgen.json`, TMDB): JustWatch schneidet PAW Patrol
 * anders (60, 49, 50 …), die Titel lägen dann in fremden Staffeln. Von Hand gezählte Staffeln gehen vor.
 */
function cartoonSchnitt(t: AbschnittTitel, tmdb: (id: number) => CartoonStaffel[] | undefined): CartoonStaffel[] | undefined {
  if (t.staffelnQuelle === 'handbeleg') return t.staffeln
  return passenderSchnitt({ episodes: t.episodes, staffeln: tmdb(t.id) }, () => t.staffeln)
}

/** Alle Staffeln hinter den Titeln `ids`; ein Anime ist selbst eine, mit ihrer Nummer in der Reihe. Filme und Titel ohne Folgenzahl fehlen. */
export function abschnitteDerTitel(
  ids: readonly number[],
  liste: readonly AbschnittTitel[],
  reiheVon: ReadonlyMap<number, Reiheneintrag[]>,
  tmdb: (id: number) => CartoonStaffel[] | undefined = tmdbStaffeln,
): Abschnitt[] {
  return [...new Set(ids)].flatMap((id): Abschnitt[] => {
    const t = liste.find((x) => x.id === id)
    if (!t?.episodes || t.format === 'MOVIE') return []
    const schnitt = id < 0 ? cartoonSchnitt(t, tmdb) : undefined
    if (schnitt) return staffelBereiche(schnitt).map((b) => ({ id, ...b }))
    const reihe = reiheVon.get(id) ?? []
    /* Ohne Reihe ist ein Titel nur dann Staffel 1, wenn er allein an der Adresse steht (Titipo und Titipo 2 führt AniList getrennt). */
    const allein = ids.length === 1 && hauptStaffeln(reihe).every((m) => m.id === id)
    return [{ id, nr: allein ? 1 : staffelNummern(reihe).get(id), von: 1, bis: t.episodes, ganzerTitel: true }]
  })
}

/** Netflix nennt den Folgentitel in der Notiz, Disney+ und ADN im eigenen Feld. */
const folgentitel = (m: Pruefung): string | null => folgentitelAusNotiz(m.notiz) ?? (m.plattform === 'netflix' ? null : (m.folge ?? null))

interface Lage {
  p: Pruefung
  gruppe: readonly Pruefung[]
  ids: readonly number[]
  liste: readonly AbschnittTitel[]
  reiheVon: ReadonlyMap<number, Reiheneintrag[]>
  anbieterStaffeln: readonly DisneyStaffel[]
  /** `anbieterStaffeln` stammt aus den Meldungen selbst (`staffelnAusMeldungen`). */
  ohneListe?: boolean
  belege: readonly DubCheck[]
}

function fragen({ p, gruppe, ids, liste, anbieterStaffeln, ohneListe }: Lage): (StaffelFrage | number)[] {
  const name = titelSchluessel(p.serientitel ?? p.titel ?? '')
  const namen = ids.flatMap((id) => liste.find((t) => t.id === id) ?? []).flatMap((t) => [t.titleDe, t.titleEn, t.titleRomaji])
  const nameBekannt = !name || namen.some((n) => n && titelSchluessel(n) === name)
  return [...new Set(gruppe.map((m) => m.staffel!))].sort((a, b) => a - b).map((nr) => {
    const st = anbieterStaffeln.find((s) => s.seq === nr)
    const folgen = st?.gesamt ?? st?.folgen
    if (!folgen) return nr
    const davor = anbieterStaffeln.filter((s) => s.seq < nr).map((s) => ({ nr: s.seq, folgen: s.gesamt ?? s.folgen }))
    return { nr, folgen, erste: st!.erste ?? 1, nameBekannt, davor, ohneListe, meldungen: gruppe.filter((m) => m.staffel === nr).map((m) => ({ befund: m.befund, folge_nr: m.folge_nr, titel: folgentitel(m) })) }
  })
}

/** Steht der Befund schon am Titel, oder widerspräche er einem Beleg desselben Anbieters? */
function gegenBelege({ p, belege }: Lage, id: number, bereiche: readonly Folgenbereich[]): 'neu' | 'schon' | 'offen' {
  const eigene = belege.filter((c) => c.anilistId === id && c.platform === p.plattform)
  const steht = ({ von, bis, dub }: Folgenbereich) => eigene.some((c) => c.url && adressKern(c.url) === adressKern(p.url) && sagtSchon(c, dub, von, bis))
  const neue = bereiche.filter((b) => !steht(b))
  if (!neue.length) return 'schon'
  const trifft = (c: DubCheck, { von, bis, dub }: Folgenbereich): boolean => (c.dubRanges?.length ? c.dubRanges.some((r) => r.dub !== dub && r.from <= bis && r.to >= von) : c.dub === !dub)
  return neue.some((b) => eigene.some((c) => trifft(c, b))) ? 'offen' : 'neu'
}

/**
 * Nur Netflix und Disney+: Ihre Meldung trägt die Staffelliste der ganzen Seite. Bei Prime ist die Staffel einer Seite oft nur die Vorgabe
 * „1“ (Gegenprobe 02.01.2027: 8 von 48 Antworten falsch, Kuroko’s Basketball 2 als Staffel 1).
 */
const MIT_STAFFELLISTE: readonly string[] = ['netflix', 'disneyplus']

/** `null`: Kein Anbieter mit Staffelliste, oder eine Meldung ohne Staffel und Folge. Dann gilt der bisherige Grund. */
export function ueberAbschnitt(lage: Lage): AbschnittErgebnis | null {
  const { gruppe, ids, liste, reiheVon } = lage
  if (!MIT_STAFFELLISTE.includes(lage.p.plattform) || !lage.anbieterStaffeln.length || gruppe.some((m) => !m.staffel || !m.folge_nr)) return null
  const abschnitte = abschnitteDerTitel(ids, liste, reiheVon)
  const erster = liste.find((t) => t.id === ids[0])
  const serie = `„${erster?.titleDe ?? erster?.titleEn ?? ids[0]}“`
  const offen = (wo: string, grund: string): AbschnittErgebnis => ({ art: 'offen', grund: `${wo}: ${grund}`, zuTun: `${wo} von ${serie}: ${grund}` })
  const aus: JeStaffel<Pruefung> = { bereiche: [], staffeln: [], widersprueche: [], offen: [] }
  const ziele = new Set<number>()
  const umgerechnet: string[] = []
  let versatz: number | undefined
  for (const frage of fragen(lage)) {
    if (typeof frage === 'number') return offen(`Staffel ${frage}`, 'steht nicht in der Staffelliste des Anbieters')
    const wo = `Staffel ${frage.nr} (${frage.folgen} Folgen)`
    const u = findeAbschnitt(frage, abschnitte, folgenlisteVon)
    if (u.art === 'offen') return offen(wo, u.grund)
    const stand = gegenBelege(lage, u.abschnitt.id, u.bereiche)
    if (stand === 'offen') return offen(wo, `widerspräche dem Beleg am Titel ${u.abschnitt.id}`)
    ziele.add(u.abschnitt.id)
    if (stand === 'schon') continue
    aus.bereiche.push(...u.bereiche)
    versatz ??= u.abschnitt.von - 1
    umgerechnet.push(`Staffel ${frage.nr} des Anbieters (${frage.folgen} Folgen) sind unsere Folgen ${u.abschnitt.von}–${u.abschnitt.bis}, bestimmt durch ${u.durch} und Folgenzahl`)
  }
  if (!umgerechnet.length) return { art: 'schon' }
  const umrechnung = { ok: true as const, versatz: versatz!, vermerk: `${UMRECHNUNGS_VERMERK} ${umgerechnet.join('; ')}` }
  return ziele.size === 1 ? { art: 'titel', id: [...ziele][0]!, cartoon: aus, umrechnung } : offen('Mehrere Staffeln', 'sie gehören verschiedenen Titeln')
}
