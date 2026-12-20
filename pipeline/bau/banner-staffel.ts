import { anzeigeName, zaehlgruppeVon } from '../../shared/titles.ts'
import { zaehleHauptstaffeln } from '../../shared/staffel-zaehlung.ts'
import type { Title } from '../../shared/types.ts'
import { ladeStaffelGrenzen, staffelEnden } from '../lib/pokemon-staffeln.ts'
import { remakeVonDerReihe } from './remake-von.ts'
import { alleStaffelQuellen, alleStaffelTeile } from './staffel-quelle.ts'
import { unterreihenBeginne } from './unterreihe.ts'

/** Die Reihe eines Titels: seine `franchiseId`, beim Reihenkopf die eigene Kennung. */
export const reiheVon = (t: Pick<Title, 'id' | 'franchiseId'>): number => t.franchiseId ?? t.id

/** Die belegten Staffelangaben, mit denen auch das Panel zählt (`baueReihen`): Staffelnummer, Platz in der Staffel, Ende einer Spanne je Kennung. */
export type StaffelDaten = { quelle: ReadonlyMap<number, number>; teil: ReadonlyMap<number, number>; bis: ReadonlyMap<number, number> }
let standardDaten: StaffelDaten | undefined
const ladeStaffelDaten = (): StaffelDaten => (standardDaten ??= { quelle: alleStaffelQuellen(), teil: alleStaffelTeile(), bis: staffelEnden(ladeStaffelGrenzen()) })

/**
 * **Ein Banner gehört zu einer Hauptstaffel** (Daniel, 20.12.2026: „es muss pro Staffel ein zugehöriges Banner gefunden werden, höchstens bei
 * 4.1 / 4.2 darf gleiches verwendet werden“). Der Staffelschlüssel je Hauptstaffel kommt aus der einen Zählung (`zaehleHauptstaffeln`, dieselbe wie im
 * Panel, mit denselben Angaben wie `baueReihen`): Zählgruppe (Neuverfilmungen zählen für sich) und Staffelnummer, Unterteile einer Staffel tragen
 * denselben Schlüssel. Film, OVA, Special und Beiwerk haben keinen und gehören zu keiner Staffel.
 */
export function hauptstaffelNummern(titles: Iterable<Title>, daten: StaffelDaten = ladeStaffelDaten()): Map<number, string> {
  const reihen = new Map<number, Title[]>()
  for (const t of titles) {
    const reihe = reihen.get(reiheVon(t))
    if (reihe) reihe.push(t)
    else reihen.set(reiheVon(t), [t])
  }
  const beginne = unterreihenBeginne()
  const nummern = new Map<number, string>()
  for (const reihe of reihen.values()) {
    if (reihe.length < 2) continue /* allein in der Reihe: kein Spender, keine Nummer nötig */
    const remakeVon = remakeVonDerReihe(reihe)
    const { teile, staende } = zaehleHauptstaffeln(
      reihe.map((t) => ({
        id: t.id,
        name: anzeigeName(t),
        format: t.format,
        episodes: t.episodes,
        jpYear: t.jpYear,
        jpStart: t.jpStart,
        jpSeason: t.jpSeason,
        beiwerk: t.beiwerk,
        eigenesWerk: t.eigenesWerk,
        remakeVon: remakeVon.get(t.id),
        neueZaehlung: beginne.has(t.id),
        staffelQuelle: daten.quelle.get(t.id) ?? eigeneAngabe(t, 'staffelQuelle'),
        staffelTeil: daten.teil.get(t.id) ?? eigeneAngabe(t, 'staffelTeil'),
        staffelBis: daten.bis.get(t.id) ?? eigeneAngabe(t, 'staffelBis'),
      })),
    )
    for (const t of teile) {
      const gruppe = Math.min(...zaehlgruppeVon(teile, t.id).map((m) => m.id))
      /* Ohne Eintrag in `staende` ist der Teil die einzige Staffel seiner Zählgruppe (Panel: keine Nummer, Katalog: Staffel 1). */
      nummern.set(t.id, `${gruppe}:${staende.get(t.id)?.staffel ?? 1}`)
    }
  }
  return nummern
}

/** Zwei Teile derselben Reihe gehören zur selben Hauptstaffel (Unterteile 4.1 / 4.2); ohne Schlüssel nie. */
export const dieselbeStaffel = (nummern: ReadonlyMap<number, string>, a: number, b: number): boolean => {
  const na = nummern.get(a)
  return na !== undefined && na === nummern.get(b)
}

/**
 * Darf `x` sein Banner an `t` geben (beide in derselben Reihe)? Eine Hauptstaffel nimmt nur von einem Teil derselben Staffel; Film, OVA und Special
 * nehmen nie von einer Hauptstaffel und geben ihr nie. Unter sich (kein Staffelbezug) bleibt es beim gleichen Format (Film von Film, OVA von OVA).
 */
export const darfSpenden = (nummern: ReadonlyMap<number, string>, t: Title, x: Title): boolean =>
  nummern.has(t.id) || nummern.has(x.id) ? dieselbeStaffel(nummern, t.id, x.id) : t.format === x.format

/**
 * Kennungen der Titel, deren Bild (`bild`) mit dem eines Teils **einer anderen Staffel** derselben Reihe übereinstimmt, wobei mindestens
 * einer von beiden eine Hauptstaffel ist (JoJo: zehn Teile, ein Bild). Zwei Filme unter sich bleiben außen vor.
 */
export function ueberStaffelnGeteilt(titles: Iterable<Title>, bild: (t: Title) => string | undefined, nummern: ReadonlyMap<number, string>): Set<number> {
  const gruppen = new Map<string, Title[]>()
  for (const t of titles) {
    const b = bild(t)
    if (!b) continue
    const schluessel = `${reiheVon(t)}|${b}`
    const g = gruppen.get(schluessel)
    if (g) g.push(t)
    else gruppen.set(schluessel, [t])
  }
  const geteilt = new Set<number>()
  for (const g of gruppen.values()) {
    if (g.length < 2) continue
    for (const t of g) {
      if (g.some((x) => x.id !== t.id && (nummern.has(t.id) || nummern.has(x.id)) && !dieselbeStaffel(nummern, t.id, x.id))) geteilt.add(t.id)
    }
  }
  return geteilt
}

/** Letzte Sicherung des Baus: Ein Bild, das über Staffeln hinweg gleich ist, fällt weg (dann zeigt die Oberfläche das unscharfe Cover). Gibt die Kennungen zurück. */
export function entferneGeteilteStaffelBanner(titles: Map<number, Title>): number[] {
  const weg = [...ueberStaffelnGeteilt(titles.values(), (t) => t.bannerImage, hauptstaffelNummern(titles.values()))]
  for (const id of weg) {
    const t = titles.get(id)!
    t.bannerImage = undefined
    t.bannerVon = undefined
  }
  return weg
}

/** Fehlertexte für `pruefeErgebnis`: kein Bild zweier verschiedener Staffeln einer Reihe darf gleich sein. */
export function bannerStaffelFehler(titles: Map<number, Title>): string[] {
  const geteilt = ueberStaffelnGeteilt(titles.values(), (t) => t.bannerImage, hauptstaffelNummern(titles.values()))
  return [...geteilt].map((id) => `Anime ${id}: Banner gleich dem eines Teils einer anderen Staffel derselben Reihe (${titles.get(id)?.bannerImage}) — je Staffel ein eigenes Banner, nur Unterteile teilen`)
}

/** Trägt ein Titel die Angabe selbst (Prüfskripte; im Bau steht sie nur in den Dateien), gilt sie, wenn die Dateien nichts haben. */
const eigeneAngabe = (t: Title, feld: 'staffelQuelle' | 'staffelTeil' | 'staffelBis'): number | undefined => (t as unknown as Partial<Record<typeof feld, number>>)[feld]
