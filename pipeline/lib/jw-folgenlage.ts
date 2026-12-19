import { FOLGEN_ABWEICHUNG, type MitStaffeln, type Staffel } from './jw-staffel-des-titels.ts'

/**
 * **Die JustWatch-Staffeln, die im Folgenbereich eines Titels liegen** (Black Clover Staffel 2, 19.12.2026). JustWatch zählt Staffeln nach dem Dienst
 * (Netflix: vier Staffeln zu 51, 51, 53 und 16 Folgen, danach eine fünfte mit 10), wir zählen Staffeln nach dem Werk (Staffel 1 mit 170 Folgen). Die
 * Nummer trägt deshalb nichts; die laufende Folgensumme tut es: Staffel 1 des Titels endet bei 170, JustWatchs vierte Staffel bei 171 (innerhalb von
 * `FOLGEN_ABWEICHUNG`), also beginnt Staffel 2 des Titels bei JustWatchs fünfter.
 *
 * `vor` sind die Folgen aller Hauptstaffeln vor dem Titel in seiner Reihe, `episodes` seine eigene Zahl (fehlt sie, läuft er offen bis zum Ende der Liste).
 * Eine Auswahl gibt es nur, wenn jede JustWatch-Staffel eine Folgenzahl trägt, der Anfang auf eine Staffelgrenze fällt und das Ende entweder auf eine
 * Grenze oder hinter das, was JustWatch kennt. Sonst `undefined`: Was nicht eindeutig passt, bestimmt keine Staffel.
 */
export function staffelnImFolgenbereich(e: MitStaffeln, vor: number, episodes: number | null | undefined): Staffel[] | undefined {
  const liste = [...(e.staffeln ?? [])].sort((a, b) => (a.nr ?? 0) - (b.nr ?? 0))
  if (liste.length < 2 || liste.some((s) => !s.folgen)) return undefined
  const grenzen = [0]
  for (const s of liste) grenzen.push(grenzen[grenzen.length - 1] + (s.folgen ?? 0))
  const anfang = naechsteGrenze(grenzen, vor)
  if (anfang === undefined || anfang >= liste.length) return undefined
  const ende = episodes ? endeIndex(grenzen, vor + episodes, anfang) : liste.length
  if (ende === undefined || ende <= anfang) return undefined
  return liste.slice(anfang, ende)
}

/** Index der Grenze, die genau einmal innerhalb von `FOLGEN_ABWEICHUNG` um `ziel` liegt (die nächste), sonst `undefined`. */
function naechsteGrenze(grenzen: number[], ziel: number): number | undefined {
  const nah = grenzen.map((g, i) => ({ i, d: Math.abs(g - ziel) })).filter((x) => x.d <= FOLGEN_ABWEICHUNG)
  if (!nah.length) return undefined
  nah.sort((a, b) => a.d - b.d)
  return nah.length > 1 && nah[0].d === nah[1].d ? undefined : nah[0].i
}

/** Das Ende (Anzahl Staffeln ab 0): die Grenze am Ziel, oder alles bis zum Listenende, wenn der Titel weiter reicht als JustWatchs Zählung. */
function endeIndex(grenzen: number[], ziel: number, anfang: number): number | undefined {
  const spaet = grenzen.slice(anfang + 1)
  const treffer = spaet.findIndex((g) => Math.abs(g - ziel) <= FOLGEN_ABWEICHUNG)
  if (treffer >= 0) return anfang + 1 + treffer
  return ziel > grenzen[grenzen.length - 1] + FOLGEN_ABWEICHUNG ? grenzen.length - 1 : undefined
}
