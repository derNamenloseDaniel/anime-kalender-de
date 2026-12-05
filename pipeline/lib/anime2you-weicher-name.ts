/**
 * **Zweite Namensstufe der Claude-Lesungen** (F173 B2, 05.12.2026). Der genaue Abgleich (`anime2you-uebernahme.ts`) findet einen Film nicht, den eine Disc-Meldung
 * ohne Reihenpräfix oder ohne „The Movie“ nennt, und einen Titel nicht, dessen englischer Untertitel hinter einem Strich steht. Die Namen hier sind schwächer als
 * der genaue Name und gelten nur, wenn der genaue Abgleich nichts fand und genau ein Titel trifft; mehrere Treffer bleiben Verlust, nie eine Ratezuordnung.
 *
 * - Film ohne „The Movie“: „Inazuma Eleven: The Movie - Team Oger greift an“ heißt auch „Inazuma Eleven: Team Oger greift an“.
 * - Film ohne Reihenpräfix: „Detektiv Conan: Der Flashback des Einäugigen“ heißt auch „Der Flashback des Einäugigen“ (mindestens drei Wörter, sonst wäre „The Movie“
 *   oder „Staffel 2“ ein Name).
 * - Untertitel hinter dem Strich („Elainas Reise – The Wandering Witch“): nur, wenn ein anderer Name desselben Titels den Untertitel enthält („Wandering Witch: The
 *   Journey of Elaina“). „Berserk – Part 2“ oder „Jujutsu Kaisen – Hidden Inventory“ tragen keinen solchen Beleg und bleiben ohne Titel.
 */
import type { Title } from '../../shared/types.ts'
import { titelNamen } from './titel-name-trifft.ts'

const glatt = (s: string): string => s.toLowerCase().replace(/[^\p{L}\d]+/gu, '')

/** Die schwächeren Namen eines Films; für andere Formate keine (eine Serie „Pokémon“ darf nie über einen Filmnamen mehrdeutig werden). */
export function weicheNamen(t: Title): string[] {
  if (t.format !== 'MOVIE') return []
  const namen: string[] = []
  for (const n of titelNamen(t)) {
    const ohneMovie = n.replace(/:\s*The Movie\s+[-–]\s+/i, ': ').replace(/\s+[-–]\s+The Movie$/i, '')
    if (ohneMovie !== n) namen.push(ohneMovie)
    const nachDoppelpunkt = /^[^:]+:\s*(.+)$/.exec(n)?.[1]
    if (nachDoppelpunkt && nachDoppelpunkt.trim().split(/\s+/).length >= 3) namen.push(nachDoppelpunkt)
  }
  return namen
}

/** Trennt „Titel – Untertitel (Ausgabe)“ am ersten Strich; die Klammer am Ende (Ausgabe-Angabe) gehört nicht zum Untertitel. */
export function titelUndUntertitel(name: string): { kopf: string; untertitel: string } | undefined {
  const m = /^(.+?)\s+[–-]\s+(.+?)\s*(?:\([^)]*\))?\s*$/.exec(name.replace(/\s+/g, ' ').trim())
  return m && glatt(m[1]!) && glatt(m[2]!) ? { kopf: m[1]!, untertitel: m[2]! } : undefined
}

/** Steht der Untertitel (ohne führendes „The“) in einem Namen des Titels? Nur dann ist „Titel – Untertitel“ dieser Titel. */
export function untertitelBelegt(untertitel: string, t: Title): boolean {
  const u = glatt(untertitel.replace(/^the\s+/i, ''))
  return u.length >= 6 && titelNamen(t).some((n) => glatt(n).includes(u))
}
