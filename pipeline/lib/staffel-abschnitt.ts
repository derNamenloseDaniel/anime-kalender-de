/**
 * **Welcher Abschnitt von uns ist Staffel N des Anbieters?** (02.01.2027, Aufrufer: `pruefungen-abschnitt.ts`)
 *
 * Netflix beginnt SpongeBob bei Staffel 8, zählt Emily Erdbeer und Titipo in Doppelfolgen („Diesels Streiche / Meister Herb“, 13 statt 26)
 * oder führt nur einzelne Staffeln von PAW Patrol. Die Rechnung über die ganze Liste (`folgenbereiche.ts`) geht dann nicht auf, jede Staffel
 * für sich aber schon. Ein Abschnitt ist eine Staffel eines Cartoons oder ein ganzer Anime-Titel. Zwei Merkmale müssen zusammenkommen:
 *
 * 1. **Die Folgenzahl**: genau gleich oder in Teilen gezählt (SpongeBob Staffel 11: 24 Doppelfolgen und 2 lange, wir führen 51).
 * 2. **Die Folgentitel** (mindestens zwei, vier von fünf im selben Abschnitt) **oder die Staffelnummer**. Die Nummer allein zählt nur, wenn kein
 *    Folgentitel woanders hinzeigt, der Serienname zu einem der möglichen Titel gehört und nur ein Abschnitt infrage kommt.
 *
 * Alle Folgen müssen dasselbe sagen: Welche unserer Folgen die dritte Doppelfolge ist, bleibt offen, und bei Ja und Nein wäre das die Frage.
 */
import { folgenZuTitel, type UnsereFolge } from './episodentitel-block.ts'
import { folgentitelKern, traegt } from './folgentitel-anker.ts'
import { SUMMEN_TOLERANZ } from './cartoon-staffeln.ts'

export interface Abschnitt {
  id: number
  /** Unsere Staffelnummer; fehlt, wo die Reihe keine hergibt. */
  nr?: number
  /** Erste und letzte Folge in der Zählung des Titels. */
  von: number
  bis: number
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
  /** Der Serienname der Seite ist einer der möglichen Titel, oder die Seite nennt keinen. */
  nameBekannt: boolean
}

export type AbschnittUrteil = { art: 'abschnitt'; abschnitt: Abschnitt; dub: boolean; durch: 'Folgentitel' | 'Staffelnummer' } | { art: 'offen'; grund: string }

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

/** Passt die Folgenzahl? Einzeln gezählt nur genau; wo Doppelfolgen dabei sind, mit dem Spielraum der Staffelsummen. */
function zahlPasst(a: Abschnitt, frage: StaffelFrage, spielraum: number): boolean {
  if (laenge(a) === frage.folgen) return true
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

const beschreibe = (a: Abschnitt): string => `unsere Staffel ${a.nr} hat ${laenge(a)}`

function ueberNummer(frage: StaffelFrage, abschnitte: readonly Abschnitt[], treffer: Treffer, listeVon: (id: number) => UnsereFolge[] | null): Abschnitt | string {
  const gleicheNummer = abschnitte.filter((a) => a.nr === frage.nr)
  if (!gleicheNummer.length) return 'diese Staffel führen wir nicht'
  const passend = gleicheNummer.filter((a) => zahlPasst(a, frage, 0))
  if (!passend.length) return gleicheNummer.map(beschreibe).join(', ')
  if (passend.length > 1) return 'mehrere Titel haben eine Staffel dieser Nummer und Länge'
  const ziel = passend[0]!
  if ([...treffer.je.keys()].some((a) => a !== ziel)) return 'Folgentitel gehören zu anderen Staffeln'
  if (!treffer.gesamt && !frage.nameBekannt) return 'der Serienname der Seite ist ein anderer'
  if (!treffer.gesamt && frage.meldungen.some((m) => traegt(folgentitelKern(m.titel))) && titelVergleichbar(ziel, listeVon(ziel.id))) return 'kein Folgentitel kommt bei uns vor'
  return ziel
}

/** Randfolgen gemeldet und überall derselbe Befund: Dann gilt er für die ganze Staffel (Regel in `folgenbereiche.ts`). Sonst der Grund. */
function einheitlich({ meldungen, folgen, erste }: StaffelFrage): string | null {
  if (meldungen.some((m) => m.befund !== 'dub' && m.befund !== 'kein_dub')) return '„nicht verfügbar“ ist gemeldet'
  if (new Set(meldungen.map((m) => m.befund)).size !== 1) return 'Ja und Nein in einer Staffel, die wir anders zählen'
  const nummern = new Set(meldungen.map((m) => m.folge_nr))
  return nummern.has(erste) && nummern.has(erste + folgen - 1) ? null : 'erste oder letzte Folge fehlt'
}

/** Regel im Kopf der Datei. `abschnitte`: alle Staffeln der Titel, die an der Adresse hängen. */
export function findeAbschnitt(frage: StaffelFrage, abschnitte: readonly Abschnitt[], listeVon: (id: number) => UnsereFolge[] | null): AbschnittUrteil {
  const uneinig = einheitlich(frage)
  if (uneinig) return { art: 'offen', grund: uneinig }
  const treffer = zaehleTreffer(frage.meldungen, abschnitte, listeVon)
  const [bester] = [...treffer.je].sort((a, b) => b[1] - a[1])
  const ausTiteln = bester && bester[1] >= MIN_TREFFER && bester[1] / treffer.gesamt >= MIN_ANTEIL ? bester[0] : undefined
  if (ausTiteln && !zahlPasst(ausTiteln, frage, SUMMEN_TOLERANZ)) {
    return { art: 'offen', grund: `die Folgentitel liegen in den Folgen ${ausTiteln.von}–${ausTiteln.bis}, das sind ${laenge(ausTiteln)}` }
  }
  const ziel = ausTiteln ?? ueberNummer(frage, abschnitte, treffer, listeVon)
  return typeof ziel === 'string' ? { art: 'offen', grund: ziel } : { art: 'abschnitt', abschnitt: ziel, dub: frage.meldungen[0]!.befund === 'dub', durch: ausTiteln ? 'Folgentitel' : 'Staffelnummer' }
}
