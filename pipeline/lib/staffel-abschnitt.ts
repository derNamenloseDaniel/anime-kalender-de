/**
 * **Welcher Abschnitt von uns ist Staffel N des Anbieters?** (02.01.2027, Aufrufer: `pruefungen-abschnitt.ts`)
 *
 * Netflix beginnt SpongeBob bei Staffel 8, zählt Emily Erdbeer und Titipo in Doppelfolgen („Diesels Streiche / Meister Herb“, 13 statt 26)
 * oder führt nur einzelne Staffeln von PAW Patrol. Die Rechnung über die ganze Liste (`folgenbereiche.ts`) geht dann nicht auf, jede Staffel
 * für sich aber schon. Ein Abschnitt ist eine Staffel eines Cartoons oder ein ganzer Anime-Titel. Zwei Merkmale müssen zusammenkommen:
 *
 * 1. **Die Folgenzahl**: genau gleich oder in Teilen gezählt (SpongeBob Staffel 11: 24 Doppelfolgen und 2 lange, wir führen 51).
 * 2. **Die Folgentitel** (mindestens zwei, vier von fünf im selben Abschnitt) **oder die Staffelnummer**. Die Nummer allein zählt nur, wenn kein
 *    Folgentitel woanders hinzeigt, der Serienname zu einem der möglichen Titel gehört, nur ein Abschnitt infrage kommt und die Staffeln des
 *    Anbieters davor zu unseren passen (Dee und ihre Freunde in Oz: Staffel 1 ist bei Netflix der Film, seine Staffel 2 unsere erste).
 *
 * Zählt der Anbieter anders, müssen alle Folgen dasselbe sagen: Welche unserer Folgen die dritte Doppelfolge ist, bleibt offen, und bei Ja und
 * Nein wäre das die Frage. Sind es gleich viele einzelne Folgen, ist seine fünfte auch unsere fünfte des Abschnitts, und jede gilt für sich.
 */
import { folgenZuTitel, type UnsereFolge } from './episodentitel-block.ts'
import { folgentitelKern, traegt } from './folgentitel-anker.ts'
import { SUMMEN_TOLERANZ } from './cartoon-staffeln.ts'
import { bildeBereiche, MIN_FOLGEN, type Folgenbereich } from './folgenbereiche.ts'

export interface Abschnitt {
  id: number
  /** Unsere Staffelnummer; fehlt, wo die Reihe keine hergibt. */
  nr?: number
  /** Erste und letzte Folge in der Zählung des Titels. */
  von: number
  bis: number
  /** Der Abschnitt ist ein ganzer Anime-Titel, keine Staffel darin. */
  ganzerTitel?: true
}

export interface AbschnittMeldung {
  befund: string
  folge_nr: number | null
  /** Folgentitel laut Anbieter. */
  titel: string | null
}

export interface StaffelFrage {
  nr: number
  /** Folgen dieser Staffel laut Anbieter und die Nummer der ersten. */
  folgen: number
  erste: number
  meldungen: readonly AbschnittMeldung[]
  /** Die Staffeln des Anbieters vor dieser. */
  davor: readonly { nr: number; folgen: number }[]
  /** Der Anbieter nannte keine Staffelliste: `folgen` ist nur die höchste gemeldete Nummer. Dann entscheiden allein die Folgentitel. */
  ohneListe?: boolean
  /** Der Serienname der Seite ist einer der möglichen Titel, oder die Seite nennt keinen. */
  nameBekannt: boolean
}

/** `bereiche` zählt wie der Titel, nicht wie der Anbieter. */
export type AbschnittUrteil = { art: 'abschnitt'; abschnitt: Abschnitt; bereiche: Folgenbereich[]; durch: 'Folgentitel' | 'Staffelnummer' } | { art: 'offen'; grund: string }

const MIN_TREFFER = 2
const MIN_ANTEIL = 0.8

/** „A / B“ und „A/B“ sind zwei Folgen von uns. Mehrere Schrägstriche ohne Leerzeichen sind ein Name („Cat Pack/Paw Patrol …“). */
export function teileDerFolge(titel: string): string[] {
  const teile = titel.split(' / ')
  if (teile.length > 1) return teile
  const ohneLeerzeichen = titel.split('/')
  return ohneLeerzeichen.length === 2 ? ohneLeerzeichen.map((t) => t.trim()) : teile
}

/**
 * Wie viele Folgen von uns die Staffel umfassen kann. Besteht sie überwiegend aus Doppelfolgen, ist eine ohne Schrägstrich eine lange: Sie
 * zählt als eine oder zwei (SpongeBob Staffel 8: 21 doppelte und 5 lange, TMDB hat 52). Ein fehlender Titel zählt ebenso.
 */
function spanneInTeilen({ folgen, meldungen }: StaffelFrage): { von: number; bis: number } {
  const teile = meldungen.flatMap((m) => (m.titel ? [teileDerFolge(m.titel).length] : []))
  const doppelt = teile.filter((n) => n > 1).length * 2 > teile.length
  const von = teile.reduce((n, x) => n + x, 0) + folgen - teile.length
  return { von, bis: doppelt ? Math.max(von, 2 * folgen) : von }
}

const laenge = (a: Abschnitt): number => a.bis - a.von + 1

/** Der Anbieter zählt die OVA zur Staffel, AniList führt sie für sich (KonoSuba: 11, 11 und 13 gegen 10, 10 und 11). */
const mitOva = (a: Abschnitt, { folgen }: StaffelFrage): boolean => a.ganzerTitel === true && laenge(a) >= MIN_FOLGEN && folgen > laenge(a) && folgen <= laenge(a) + SUMMEN_TOLERANZ

/** Passt die Folgenzahl? Einzeln gezählt nur genau (oder mit OVA); wo Doppelfolgen dabei sind, mit dem Spielraum der Staffelsummen. */
function zahlPasst(a: Abschnitt, frage: StaffelFrage, spielraum: number): boolean {
  if (laenge(a) === frage.folgen || mitOva(a, frage)) return true
  const { von, bis } = spanneInTeilen(frage)
  const frei = bis > frage.folgen ? SUMMEN_TOLERANZ : spielraum
  return laenge(a) >= von - frei && laenge(a) <= bis + frei
}

interface Treffer {
  je: Map<Abschnitt, number>
  gesamt: number
}

/** Je Abschnitt die Folgentitel, die es unter allen möglichen Titeln genau einmal gibt. */
function zaehleTreffer(meldungen: readonly AbschnittMeldung[], abschnitte: readonly Abschnitt[], listeVon: (id: number) => UnsereFolge[] | null): Treffer {
  const ids = [...new Set(abschnitte.map((a) => a.id))]
  const stellen = (titel: string) => ids.flatMap((id) => folgenZuTitel(titel, listeVon(id) ?? []).map((nr) => ({ id, nr })))
  const aus: Treffer = { je: new Map(), gesamt: 0 }
  for (const { titel } of meldungen) {
    if (!titel) continue
    const ganz = stellen(titel)
    for (const gefunden of ganz.length ? [ganz] : teileDerFolge(titel).map(stellen)) {
      const ziel = gefunden.length === 1 ? abschnitte.find((a) => a.id === gefunden[0]!.id && a.von <= gefunden[0]!.nr && gefunden[0]!.nr <= a.bis) : undefined
      if (!ziel) continue
      aus.je.set(ziel, (aus.je.get(ziel) ?? 0) + 1)
      aus.gesamt++
    }
  }
  return aus
}

/** Führen wir die Folgen des Abschnitts mehrheitlich mit deutschem Titel? Dann müsste mindestens einer der gemeldeten treffen. */
function titelVergleichbar(a: Abschnitt, liste: UnsereFolge[] | null): boolean {
  const deutsch = (liste ?? []).filter((f) => f.nr >= a.von && f.nr <= a.bis && f.de && f.de !== f.en && traegt(folgentitelKern(f.de)))
  return deutsch.length * 2 > laenge(a)
}

/** Bis zu vier kurze Folgen zeigt ein Anbieter als eine (Peppa Wutz: 13 statt 52). */
const MAX_TEILE = 4

/** Kann die Anbieter-Staffel unsere sein? Jede ihrer Folgen zählt bei uns als eine bis vier (SpongeBob 9: 23 doppelte und 3 lange sind 47). */
function schnittGehtAuf(folgen: number, unsere: number): boolean {
  const frei = unsere >= MIN_FOLGEN ? SUMMEN_TOLERANZ : 0
  return unsere >= folgen - frei && unsere <= MAX_TEILE * folgen
}

/** Die erste Staffel des Anbieters vor dieser, die zu keiner unserer gleichen Nummer passt: Dann zählt er die Staffeln anders. */
const verschobenDurch = ({ davor }: StaffelFrage, abschnitte: readonly Abschnitt[]) =>
  davor.find(({ nr, folgen }) => {
    const gleiche = abschnitte.filter((a) => a.nr === nr)
    return gleiche.length > 0 && !gleiche.some((a) => schnittGehtAuf(folgen, laenge(a)))
  })

const beschreibe = (a: Abschnitt): string => `unsere Staffel ${a.nr} hat ${laenge(a)}`

function ueberNummer(frage: StaffelFrage, abschnitte: readonly Abschnitt[], treffer: Treffer, listeVon: (id: number) => UnsereFolge[] | null): Abschnitt | string {
  if (frage.ohneListe) return 'der Anbieter nennt seine Staffeln nicht, und die Folgentitel reichen nicht'
  const gleicheNummer = abschnitte.filter((a) => a.nr === frage.nr)
  if (!gleicheNummer.length) return 'diese Staffel führen wir nicht'
  const passend = gleicheNummer.filter((a) => zahlPasst(a, frage, 0))
  if (!passend.length) return gleicheNummer.map(beschreibe).join(', ')
  if (passend.length > 1) return 'mehrere Titel haben eine Staffel dieser Nummer und Länge'
  const ziel = passend[0]!
  if ([...treffer.je.keys()].some((a) => a !== ziel)) return 'Folgentitel gehören zu anderen Staffeln'
  if (!treffer.gesamt && !frage.nameBekannt) return 'der Serienname der Seite ist ein anderer'
  const verschoben = treffer.gesamt ? undefined : verschobenDurch(frage, abschnitte)
  if (verschoben) return `seine Staffel ${verschoben.nr} (${verschoben.folgen} Folgen) passt nicht zu unserer, die Nummern sind verschoben`
  if (!treffer.gesamt && frage.meldungen.some((m) => traegt(folgentitelKern(m.titel))) && titelVergleichbar(ziel, listeVon(ziel.id))) return 'kein Folgentitel kommt bei uns vor'
  return ziel
}

/** Gleich viele Folgen und keine Doppelfolge: Der Anbieter zählt den Abschnitt wie wir. */
function zaehltWieWir(a: Abschnitt, frage: StaffelFrage): boolean {
  return laenge(a) === frage.folgen && !frage.meldungen.some((m) => m.titel && teileDerFolge(m.titel).length > 1)
}

/** Randfolgen gemeldet und überall derselbe Befund: Dann gilt er für die ganze Staffel (Regel in `folgenbereiche.ts`). Sonst der Grund. */
function ganzeStaffel(a: Abschnitt, { meldungen, folgen, erste }: StaffelFrage): Folgenbereich[] | string {
  if (new Set(meldungen.map((m) => m.befund)).size !== 1) return 'Ja und Nein in einer Staffel, die wir anders zählen'
  const nummern = new Set(meldungen.map((m) => m.folge_nr))
  if (!nummern.has(erste) || !nummern.has(erste + folgen - 1)) return 'erste oder letzte Folge fehlt'
  /* Fehlt eine Folge in der Meldung, gilt der Bereich zwischen den Rändern; als geprüft steht dann keine einzelne. */
  const belegt = nummern.size >= folgen ? Array.from({ length: laenge(a) }, (_, i) => a.von + i) : []
  return [{ von: a.von, bis: a.bis, dub: meldungen[0]!.befund === 'dub', belegt }]
}

/** Jede Folge an ihrer Stelle im Abschnitt; Nummern außerhalb der Staffel gehören nicht dazu. Sortiert der Anbieter um, bleibt Ja neben Nein offen. */
function folgeFuerFolge(a: Abschnitt, { meldungen, folgen, erste }: StaffelFrage, liste: UnsereFolge[] | null): Folgenbereich[] | string {
  const drin = meldungen.filter((m) => m.folge_nr !== null && m.folge_nr >= erste && m.folge_nr < erste + folgen).map((m) => ({ ...m, nr: m.folge_nr! - erste + a.von }))
  if (!drin.length) return 'keine Folge liegt in dieser Staffel'
  const { bereiche } = bildeBereiche(drin.map((m) => ({ folge: m.nr, dub: m.befund === 'dub' })))
  const umsortiert = drin.some((m) => {
    const stellen = folgenZuTitel(m.titel, liste ?? [])
    return stellen.length === 1 && stellen[0] !== m.nr
  })
  return bereiche.length > 1 && umsortiert ? 'Ja und Nein, und die Folgentitel stehen bei uns in anderer Reihenfolge' : bereiche
}

/** Regel im Kopf der Datei. `abschnitte`: alle Staffeln der Titel, die an der Adresse hängen. */
export function findeAbschnitt(frage: StaffelFrage, abschnitte: readonly Abschnitt[], listeVon: (id: number) => UnsereFolge[] | null): AbschnittUrteil {
  if (frage.meldungen.some((m) => m.befund !== 'dub' && m.befund !== 'kein_dub')) return { art: 'offen', grund: '„nicht verfügbar“ ist gemeldet' }
  const treffer = zaehleTreffer(frage.meldungen, abschnitte, listeVon)
  const [bester] = [...treffer.je].sort((a, b) => b[1] - a[1])
  const ausTiteln = bester && bester[1] >= MIN_TREFFER && bester[1] / treffer.gesamt >= MIN_ANTEIL ? bester[0] : undefined
  if (ausTiteln && !zahlPasst(ausTiteln, frage, SUMMEN_TOLERANZ)) {
    return { art: 'offen', grund: `die Folgentitel liegen in den Folgen ${ausTiteln.von}–${ausTiteln.bis}, das sind ${laenge(ausTiteln)}` }
  }
  const ziel = ausTiteln ?? ueberNummer(frage, abschnitte, treffer, listeVon)
  if (typeof ziel === 'string') return { art: 'offen', grund: ziel }
  const bereiche = zaehltWieWir(ziel, frage) ? folgeFuerFolge(ziel, frage, listeVon(ziel.id)) : ganzeStaffel(ziel, frage)
  return typeof bereiche === 'string' ? { art: 'offen', grund: bereiche } : { art: 'abschnitt', abschnitt: ziel, bereiche, durch: ausTiteln ? 'Folgentitel' : 'Staffelnummer' }
}
