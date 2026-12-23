/**
 * **Ist die deutsche Fassung schon erschienen?** Die eine Antwort für Überschrift und Status-Pille der Datenbank (DD-33, 22.12.2026: 198 Titel
 * standen unter „Schon erschienen“ und trugen „TBA“ oder „Termin unbekannt“, weil jede Anzeige selbst rechnete).
 */
import { erstausgabeVorDisc, hatDeutschenStream } from './erste-disc.ts'
import type { Release, Title } from './types.ts'

const startVon = (r: Release): string => r.schedule?.firstEpisodeDate ?? ''

/** Ein Termin, der gilt und dessen Start erreicht ist (widerlegte und solche ohne Datum fallen weg). */
const begonnen = (r: Release, today: string): boolean => !r.widerlegt && startVon(r) !== '' && startVon(r) <= today

/** Ein Stream, der deutsche Folgen nennt (Bereiche aus dem Crunchyroll-Katalog, Netflix-Tonspuren oder Handbeleg); `dub: true` allein kann eine Ankündigung sein, ein abgeleitetes Ja ist nur angenommen. */
const hatDeutscheFolgen = (s: NonNullable<Title['streams']>[number]): boolean => s.dub === true && !s.dubAbgeleitet && (s.dubRanges ?? []).some((b) => b.dub && b.to >= b.from)

/**
 * Ist die Staffel irgendwo schon erschienen (Daniel, 26.10.2026)? Ein Nicht-TV-Termin mit Start bis heute zählt (auch eine Disc,
 * auch ein Kauf), ebenso ein Stream mit belegten deutschen Folgen; Fernsehen nicht (Wiederholung). Widerlegte Termine fallen weg.
 */
export function schonErschienen(t: Pick<Title, 'streams'>, alle: Release[], today: string): boolean {
  return (t.streams ?? []).some(hatDeutscheFolgen) || alle.some((r) => r.platform !== 'tv' && begonnen(r, today))
}

/**
 * Belegt ein Disc- oder Kinotermin bis heute die deutsche Fassung (Voltron: sechs DVDs seit 2008, der Kasten sagte „Noch keine deutsche Fassung“, DD-35)?
 * Streaming-Termine zählen hier nicht: Ein Simulcast startet mit Untertiteln, seine Sprache steht oft noch nicht fest (Magical Buffs, Januar 2027).
 */
export function discOderKinoErschienen(alle: Release[], today: string): boolean {
  return alle.some((r) => (r.platform === 'disc' || r.releaseType === 'disc' || r.platform === 'kino') && !r.sprache && begonnen(r, today))
}

type Fassung = Pick<Title, 'streams' | 'deErstausgabe' | 'hasVoices'>

/**
 * Nennt aniSearch eine deutsche Erstausgabe, die schon vorbei ist? Ohne Tag zählt sie als erschienen (M.D. Geist: „1997“). Ohne Synchro-Marke braucht
 * sie belegte Sprechrollen, sonst wäre eine Ausgabe mit Untertiteln eine deutsche Fassung. Steht Vol. 1 noch aus, zählt der Tag nicht (`erstausgabeVorDisc`).
 */
export function erstausgabeVorbei(t: Fassung, alle: Release[], today: string): boolean {
  const e = t.deErstausgabe
  if (!e || !(e.synchro || t.hasVoices) || (e.bis && e.bis >= today)) return false
  return !e.von || (e.von <= today && !erstausgabeVorDisc(t, alle, today))
}

/**
 * Gibt es die deutsche Fassung schon, obwohl noch ein Termin aussteht? Dann ist der Termin eine Neuausgabe oder ein weiterer Anbieter (Trinity Blood:
 * auf Deutsch seit 2006, Prime Video ab 2027). Nennt aniSearch eine Erstausgabe, entscheidet sie; sonst genügt ein früherer Termin oder ein deutscher Stream.
 */
export function deutschErschienen(t: Fassung, alle: Release[], today: string): boolean {
  if (schonErschienen(t, alle, today)) return true
  if (t.deErstausgabe) return erstausgabeVorbei(t, alle, today)
  return alle.some((r) => begonnen(r, today)) || hatDeutschenStream(t)
}
