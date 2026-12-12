/**
 * **Eine Meldung „Episode N bis M“ als Termin mit Folgenbereich** (Detektiv Conan, Anime2You 1082980, 09.12.2026: „Episode 151 bis 235 (OmU)“).
 * AniList führt Conan als einen Titel ohne Folgenzahl; der Zusatz „Episode 151 bis 235“ ist keine Staffel, und `sammelVerwurf` warf die Zeile als
 * „Staffel unklar“ weg. Jede solche Meldung brauchte einen Handtermin (10.12. und 12.12.2026). Jetzt reist der Bereich als `Vorschlag.folgenBereich`
 * bis `releasesAus`, und dort entscheidet der Titel: ohne Folgenzahl oder mit mindestens M Folgen passt der Bereich, sonst bleibt die Meldung offen
 * (`ohneTeil`). Der Termin ist ein Stapel „im Angebot ab“ mit `firstEpisodeNumber` und `episodeCount` — wie die Handtermine.
 *
 * Der Bereich hat seinen eigenen Beleg-Schlüssel: der Schlüssel „Titel und Anbieter“ (`belegeTermin`) würde den nächsten Bereich („Episode 236 bis …“)
 * wegen der Handtermine desselben Titels beim Anbieter sperren.
 */
import type { Release, Title } from '../../shared/types.ts'
import type { Vorschlag } from './meldungen.ts'
import type { SammelEintrag } from './sammelartikel.ts'
import { titelNamen } from './titel-name-trifft.ts'

export interface Folgenbereich {
  von: number
  bis: number
}

/** Genau „Episode 151 bis 235“ / „Folgen 3-5“ als Zusatz: Anfang und Ende, Anfang höchstens Ende. Alles andere (auch „Staffel 4 bis 8“) ist kein Folgenbereich. */
const BEREICH_ZUSATZ = /^(?:Folgen?|Episoden?)\s+(\d{1,4})\s*(?:bis|-|–)\s*(\d{1,4})$/i

export function folgenbereichAusZusatz(zusatz: string | undefined): Folgenbereich | undefined {
  const m = zusatz ? BEREICH_ZUSATZ.exec(zusatz.trim()) : null
  const von = Number(m?.[1])
  const bis = Number(m?.[2])
  return m && von >= 1 && von <= bis ? { von, bis } : undefined
}

/**
 * Der Bereich, den ein Sammelartikel-Eintrag trägt — nur wo er die ganze Aussage ist. Nennt der Eintrag zugleich eine Folgenzahl („komplett“), die
 * ersten N Folgen oder einen Wochentakt, bleibt der Zusatz unklar (`sammelVerwurf`): zwei Angaben zur selben Menge werden nicht gegeneinander geraten.
 */
export function folgenbereichDesEintrags(e: Pick<SammelEintrag, 'zusatz' | 'folgen' | 'erste' | 'woechentlich'>): Folgenbereich | undefined {
  return e.folgen || e.erste || e.woechentlich ? undefined : folgenbereichAusZusatz(e.zusatz)
}

const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')

/**
 * Passt der Bereich zum Titel? Ohne bekannte Folgenzahl ja (Conan), sonst nur bis zur Folgenzahl; ein Film hat keine Folgen. Trägt ein zweiter Titel
 * einen der Namen des Titels, ist unklar, welcher gemeint ist (`findeTitel` nimmt bei gleichem Namen den ersten): dann passt keiner, nichts wird geraten.
 */
export function bereichPasst(t: Title, b: Folgenbereich, alle: Title[]): boolean {
  const namen = new Set(titelNamen(t).map(glatt))
  const zweiter = alle.some((x) => x.id !== t.id && titelNamen(x).some((n) => namen.has(glatt(n))))
  return t.format !== 'MOVIE' && (!t.episodes || t.episodes >= b.bis) && !zweiter
}

const schluessel = (titleId: number, platform: string, b: Folgenbereich): string => `${titleId}|${platform}|folgen|${b.von}-${b.bis}`

/** Deckt ein Termin des Titels beim Anbieter diesen Bereich schon ab (erste Folge und Anzahl)? */
function bereichImBestand(vorhanden: Release[], titleId: number, platform: string, b: Folgenbereich): boolean {
  return vorhanden.some((r) => {
    const von = r.schedule.firstEpisodeNumber ?? 1
    return r.titleId === titleId && r.platform === platform && r.schedule.episodeCount !== undefined && von <= b.von && von + r.schedule.episodeCount - 1 >= b.bis
  })
}

/** Ist der Bereich schon belegt (Bestand oder früher im selben Lauf)? Wenn nicht, merkt sich `belegt` ihn; die Meldung ist sonst abgedeckt, nicht verloren. */
export function bereichBelegtVermerkt(v: Vorschlag, t: Pick<Title, 'id'>, platform: string, vorhanden: Release[], belegt: Set<string>, abgedeckt?: Vorschlag[]): boolean {
  const b = v.folgenBereich!
  const ja = belegt.has(schluessel(t.id, platform, b)) || bereichImBestand(vorhanden, t.id, platform, b)
  if (ja) abgedeckt?.push(v)
  else belegt.add(schluessel(t.id, platform, b))
  return ja
}

/** Aus dem Termin der Meldung wird der Stapel „im Angebot ab“ mit seinem Bereich; Folgenzahlen aus AniList oder Annahmen bleiben weg. */
export function mitFolgenbereich(r: Release, v: Pick<Vorschlag, 'folgenBereich'>): Release {
  const b = v.folgenBereich
  if (!b) return r
  const schedule = { ...r.schedule }
  delete schedule.episodeCountAssumed
  delete schedule.episodeCountSource
  return {
    ...r,
    slug: `${r.slug}-folge-${b.von}-${b.bis}`,
    releaseType: 'batch',
    dateMeaning: 'available-from',
    schedule: { ...schedule, episodeCount: b.bis - b.von + 1, ...(b.von > 1 ? { firstEpisodeNumber: b.von } : {}) },
  }
}
