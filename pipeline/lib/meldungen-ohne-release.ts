import { addDays } from '../../shared/time.ts'
import { hatKeineEigeneSeite } from '../../shared/kanal-anbieter.ts'
import type { PlatformId, Release, Title } from '../../shared/types.ts'
import { startVorMeldetag } from './meldetag.ts'
import { gleicheReiheUndUntertitel } from './sammel-titel.ts'
import type { NichtZugeordnet } from './sammel-unzugeordnet.ts'
import { ohneBeigabe } from './sammel-zeile.ts'

/** Ab wie vielen Tagen nach der Meldung ein Termin mit deutschem Ton im Kalender stehen muss. */
export const FRIST_TAGE = 2

export interface OhneReleaseBefund {
  eintrag: NichtZugeordnet
  /** Tag der Meldung; fehlt er, gilt der Eintrag als überfällig (fail closed). */
  gemeldetAm?: string
}

/**
 * Wege der Claude-Lesung, die kein Streaming sind (`quellen.md`, 04.11.2026). Am 09.12.2026 waren 54 der 64 neuen Einträge Disc- und Fernsehmeldungen.
 */
const KEIN_STREAMING = new Set(['disc', 'tv', 'kino'])

/** Streaming-Meldung? Ein Eintrag ohne Anbieter oder mit einem Anbieter außerhalb von Disc, Fernsehen und Kino zählt (fail closed). */
export const istStreamingMeldung = (e: NichtZugeordnet): boolean => e.anbieter.length === 0 || e.anbieter.some((a) => !KEIN_STREAMING.has(a))

/** Ein Termin des gebauten Kalenders, so weit der Wächter ihn braucht: Namen (Termin und Titel), Plattform, Prime-Kanal, Starttag, Belege. */
export interface KalenderTermin extends Pick<Release, 'kanal'> {
  namen: string[]
  platform: string
  tag?: string
  sources: string[]
}

/** Die Termine aus `public/data/releases.json` mit den Namen ihres Titels aus `public/data/titles.json`. */
export function kalenderTermine(releases: Release[], titel: Title[]): KalenderTermin[] {
  const jeId = new Map(titel.map((t) => [t.id, [t.titleDe, t.titleEn, t.titleRomaji]]))
  return releases.map((r) => ({
    namen: [r.name, ...(jeId.get(r.titleId) ?? [])].filter((n): n is string => Boolean(n)),
    platform: r.platform,
    kanal: r.kanal,
    tag: r.schedule?.firstEpisodeDate,
    sources: r.sources ?? [],
  }))
}
const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')
/** Kern des gemeldeten Namens ohne Staffel- oder Teilzusatz hinter einem Gedankenstrich („Berserk – Part 2“ → „berserk“). */
const kernName = (titel: string): string => glatt(ohneBeigabe(titel.split(/\s[–-]\s/)[0]!))

/** Startet der Termin am gemeldeten Tag? Ist der nur der Meldetag („ab sofort“), zählt auch ein Start kurz davor (Berserk Part 2: 24.12., gemeldet am 26.12.2026). */
const gleicherStart = (e: NichtZugeordnet, t: KalenderTermin): boolean => (e.tagGeschaetzt ? startVorMeldetag(t.tag, e.tag) : t.tag === e.tag)

/**
 * **Steht die Meldung schon als Termin im Kalender?** Die Claude-Lesung zählt eine Meldung als Verlust, wenn sie den Staffelzusatz keinem Titel
 * zuordnet; der Termin steht oft trotzdem da (Shaman King – Staffel 4, Berserk – Part 2: Handeintrag mit diesem Artikel als Beleg; Goblin Slayer
 * Staffel 2: Termin aus einem anderen Artikel am selben Tag). Belegt heißt: ein Name des Termins oder seines Titels beginnt mit dem Kern der
 * Meldung, und der Termin nennt den Artikel als Beleg oder startet am gemeldeten Tag beim gemeldeten Anbieter. Ein Einzelartikel trägt statt
 * eines Titels die Überschrift („RTL+ nimmt drei beliebte Anime-Klassiker …“): ihn belegt jeder Termin mit dem Artikel als Beleg; was davon
 * fehlt, steht mit eigenem Titel aus der Claude-Lesung auf der Liste (Die Biene Maja).
 */
export function belegtDurchTermin(e: NichtZugeordnet, termine: KalenderTermin[]): boolean {
  if (e.quelle === 'Einzelartikel' && termine.some((t) => t.sources.includes(e.artikel))) return true
  const kern = kernName(e.titel)
  if (kern.length < 3) return false
  const gleicherName = (n: string): boolean => glatt(n).startsWith(kern) || gleicheReiheUndUntertitel(e.titel, n)
  return termine.some((t) => t.namen.some(gleicherName) && (t.sources.includes(e.artikel) || (gleicherStart(e, t) && e.anbieter.some((a) => gleicherAnbieter(a, t)))))
}

/**
 * **Meldungen mit Termin und deutschem Ton, die nach `FRIST_TAGE` Tagen noch kein Release haben** (Bass X Machina: Anime2You meldete den
 * 03.11. am 21.08., der Bau verwarf die Meldung 74 Tage lang still). `liste` ist `data/proposals/nicht-zugeordnet.json`, `gemeldetAm`
 * liefert den Meldetag je Artikeladresse (`anime2you.json`, `publishedAt`), `heute` der Stand der Liste, `termine` der gebaute Kalender.
 * Es zählen nur Streaming-Meldungen, die kein Termin belegt.
 */
export function ueberfaelligOhneRelease(liste: NichtZugeordnet[], gemeldetAm: Map<string, string>, heute: string, termine: KalenderTermin[]): OhneReleaseBefund[] {
  const grenze = addDays(heute, -FRIST_TAGE)
  return liste
    .filter((eintrag) => istStreamingMeldung(eintrag) && !belegtDurchTermin(eintrag, termine))
    .map((eintrag) => ({ eintrag, gemeldetAm: gemeldetAm.get(eintrag.artikel) }))
    .filter((b) => b.gemeldetAm === undefined || b.gemeldetAm < grenze)
}

/** Schlüssel eines Befunds auf der Liste der bekannten: ein Artikel kann mehrere Titel melden. */
export const befundSchluessel = (b: OhneReleaseBefund): string => `${b.eintrag.artikel} | ${b.eintrag.titel}`

/** Neu = überfällig und nicht auf der Liste; erledigt = auf der Liste, aber nicht mehr überfällig (von der Liste streichen). */
export function gegenBekannte(befunde: OhneReleaseBefund[], bekannt: readonly string[]): { neu: string[]; erledigt: string[] } {
  const aktuell = new Set(befunde.map(befundSchluessel))
  return { neu: [...aktuell].filter((k) => !bekannt.includes(k)), erledigt: bekannt.filter((k) => !aktuell.has(k)) }
}

/**
 * Ist der gemeldete Anbieter der des Termins? Ein Anbieter ohne eigene Seite (Aniverse) steht im Kalender als Kanal von Prime Video: Der Streaming-Guide
 * meldete „Berserk – Part 2“ bei aniverse, der Termin am selben Tag stand als Prime Video mit Kanal Aniverse da und galt trotzdem als fehlend (25.12.2026).
 */
function gleicherAnbieter(gemeldet: string, t: KalenderTermin): boolean {
  return gemeldet === t.platform || (hatKeineEigeneSeite(gemeldet as PlatformId) && t.platform === 'primevideo' && glatt(t.kanal ?? '') === gemeldet)
}
