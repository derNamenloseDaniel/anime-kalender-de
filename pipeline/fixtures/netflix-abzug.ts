/**
 * Nachgebaute Netflix-Abzüge (Form: `shared/netflix-abzug.ts`). Menütexte und Kennungen aus dem Bericht vom 28.12.2026 (Issue 8582), Folgentitel
 * wie in unseren Listen; die Staffeln von Miraculous sind auf wenige Folgen gekürzt, die Folgenzahlen im Menü entsprechend. Folgenkennungen ab 900000.
 */
import type { AbzugFolge, AbzugStaffel, NetflixAbzug } from '../../shared/netflix-abzug.ts'
import type { UnsereStaffel } from '../lib/netflix-abzug-zuordnen.ts'

export const DEUTSCH = ['de|Deutsch', 'en|Englisch']

/** Eine Staffel aus Titeln; Netflix zählt in jeder ab `ab`. */
export function staffel(seasonId: string, ueberschrift: string | null, titel: (string | null)[], ab = 1): AbzugStaffel {
  const folgen = titel.map(
    (t, i): AbzugFolge => ({ id: String(900000 + Number(seasonId) * 100 + i), nr: ab + i, titel: t, text: `Beschreibung ${i}`, sek: 660, sprachen: DEUTSCH, ton: i === 0 || i === titel.length - 1 ? 'gemessen' : 'angenommen', felder: { runtimeSec: 660 } }),
  )
  return { seasonId, ueberschrift, folgen }
}

export function abzug(reihe: string, menue: [text: string, folgen: number | null][], staffeln: AbzugStaffel[], mehr: Partial<NetflixAbzug> = {}): NetflixAbzug {
  return { form: 1, reihe, serientitel: null, titelId: null, staffel: null, menue: menue.map(([text, folgen], i) => ({ pos: i + 1, text, folgen })), menueLaenge: menue.length, staffeln, ...mehr }
}

const ohneTitel = (n: number): null[] => Array.from({ length: n }, () => null)

/** Zwei Staffeln zu je 13 Folgen; wir kennen nur die Folgenzahlen (13, 13, 26). Netflix' Titel stehen in keiner Liste von uns. */
export const PETTERSSON = (ueberschrift = true): NetflixAbzug =>
  abzug(
    '80227705',
    [['Pettersson und Findus, Staffel 1  (13 Folgen)', 13], ['Pettersson und Findus, Staffel 2  (13 Folgen)', 13]],
    [
      staffel('2', ueberschrift ? 'Pettersson und Findus, Staffel 2' : null, ['Findus zieht um', ...ohneTitel(12)]),
      staffel('1', ueberschrift ? 'Pettersson und Findus, Staffel 1' : null, ['Eine Geburtstagstorte für die Katze', ...ohneTitel(12)]),
    ],
    { serientitel: 'Pettersson und Findus' },
  )
export const PETTERSSON_CARTOON = {
  id: -65740,
  titleEn: 'Pettersson und Findus',
  format: 'TV',
  episodes: 52,
  streams: [{ url: 'https://www.netflix.com/title/80227705' }],
  staffeln: [{ nr: 1, folgen: 13 }, { nr: 2, folgen: 13 }, { nr: 3, folgen: 26 }],
}

/** Eine Staffel von uns aus Folgentiteln, ab 1 gezählt. */
export const unsere = (titelId: number, nr: number | null, titel: (string | null)[], mehr: Partial<UnsereStaffel> = {}): UnsereStaffel => ({
  titelId,
  nr,
  beginn: nr === null ? null : `20${10 + nr}`,
  anzahl: titel.length,
  folgen: titel.map((t, i) => ({ nr: i + 1, titel: t })),
  ...mehr,
})

const M1 = ['Stürmisches Wetter', 'Der Bubbler', 'Der Pharao', 'Lady WiFi']
const M2 = ['Der Collector', 'Party mit Folgen', 'Prime Queen', 'Befana', 'Riposte', 'Robostus']
const M3 = ['Gegen die Zeit', 'Verliebt in Cat Noir', 'Lila gibt nicht auf', 'Die Filmpremiere', 'Bakerix']
const M4 = ['Wahrheit', 'Lügen', 'Zu viele Geheimnisse', 'Mr. Pigeon 72']
export const MIRACULOUS_UNSERE = [
  unsere(10011124, 1, M1),
  unsere(10013153, 2, M2, { nurReihe: true }),
  unsere(10014481, 3, M3, { nurReihe: true }),
  unsere(10016892, 4, M4, { nurReihe: true }),
]
/** Acht Menüeinträge für fünf Staffeln; „Staffel 2: Teil 2“ beginnt wieder bei 1, „Staffel 3: Teil 2“ zählt weiter. Staffel 5 führen wir nicht. */
export const MIRACULOUS = (): NetflixAbzug =>
  abzug(
    '80164216',
    [['Staffel 1  (4 Folgen)', 4], ['Staffel 2: Teil 1  (3 Folgen)', 3], ['Staffel 2: Teil 2  (3 Folgen)', 3], ['Staffel 3: Teil 1  (2 Folgen)', 2], ['Staffel 3: Teil 2  (3 Folgen)', 3], ['Staffel 4  (4 Folgen)', 4], ['Staffel 5 Part 1  (2 Folgen)', 2], ['Staffel 5 Part 2  (2 Folgen)', 2]],
    [
      staffel('23', 'Staffel 2: Teil 2', ['Befana', 'Riposte (neuer Name)', 'Robostus']),
      staffel('11', 'Staffel 1', M1),
      staffel('22', 'Staffel 2: Teil 1', M2.slice(0, 3)),
      staffel('31', 'Staffel 3: Teil 1', M3.slice(0, 2)),
      staffel('32', 'Staffel 3: Teil 2', M3.slice(2), 3),
      /* Netflix ordnet anders als wir. */
      staffel('41', 'Staffel 4', ['Lügen', 'Wahrheit', 'Ein ganz anderer Name', 'Mr. Pigeon 72']),
      staffel('51', 'Staffel 5 Part 1', ['Evolution', 'Multiplikation']),
      staffel('52', 'Staffel 5 Part 2', ['Zerstörung', 'Jubel']),
    ],
    { serientitel: 'Miraculous – Geschichten von Ladybug und Cat Noir' },
  )
