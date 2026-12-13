import type { Title } from '../../shared/types.ts'
import { nachJahrUndId } from '../../shared/titles.ts'
import { formatPasst, meldungsArt } from './meldung-praefix.ts'

/**
 * **Mehrere Titel mit demselben Namen** (13.12.2026): `findeTitel` nahm bei gleichem normalisiertem Namen still den ersten der Liste — „Berserk“
 * (1997 oder 2016), „Lord of Mysteries“ (zwei ONA), „Gintama“ (vier TV-Reihen). Die Reihenfolge der Liste ist kein Beleg; eine Meldung am falschen
 * Titel ist schlimmer als keine. Hier wird entschieden, ob ein Unterscheidungsmerkmal der Meldung genau einen Titel übrig lässt, sonst gilt sie als
 * mehrdeutig (`releasesAus` zählt sie in `Verluste.mehrdeutig`, `meldungenAus` in der Liste, die der Aufrufer mitgibt).
 */
export type NamensBefund = { titel: Title } | { mehrdeutig: Title[] }

/**
 * Löst Titel gleichen Namens auf, in dieser Reihenfolge:
 * 1. Ein Cartoon (negative Kennung) weicht einem Anime gleichen Namens (Regel von `releasesAus`).
 * 2. Ein Jahr in Klammern im Artikeltitel („Berserk (2016)“) nimmt den Titel mit diesem `jpYear`, wenn es genau einen gibt.
 * 3. Film oder Serie (`meldungsArt`): nur Titel passenden Formats; bleibt keiner, ist es mehrdeutig, bleibt einer, ist er gemeint.
 * 4. Gehören alle zu einer Reihe und nennt die Überschrift Staffel oder Film mit Nummer (`teilAngabe`), gilt der älteste als Basis — den Teil
 *    wählt danach `reihenTeil` oder gibt auf.
 * Alles andere ist mehrdeutig; kein Titel wird geraten.
 */
export function namensgleichLoesen(kandidaten: Title[], artikelTitel: string, kategorie: string | undefined, teilAngabe: boolean): NamensBefund {
  let rest = kandidaten.filter((t, i) => kandidaten.findIndex((x) => x.id === t.id) === i)
  if (rest.some((t) => t.id >= 0)) rest = rest.filter((t) => t.id >= 0)
  if (rest.length === 1) return { titel: rest[0]! }

  const jahre = [...artikelTitel.matchAll(/\((\d{4})\)/g)].map((m) => Number(m[1]))
  const imJahr = rest.filter((t) => t.jpYear !== undefined && jahre.includes(t.jpYear))
  if (imJahr.length === 1) return { titel: imJahr[0]! }
  if (imJahr.length > 1) rest = imJahr

  const art = meldungsArt({ articleTitle: artikelTitel, category: kategorie })
  const passend = rest.filter((t) => formatPasst(t, art))
  if (passend.length === 1) return { titel: passend[0]! }
  if (!passend.length) return { mehrdeutig: rest }
  rest = passend

  const reihe = (t: Title) => t.franchiseId ?? t.id
  const eineReihe = rest.every((t) => reihe(t) === reihe(rest[0]!))
  return eineReihe && teilAngabe ? { titel: [...rest].sort(nachJahrUndId)[0]! } : { mehrdeutig: rest }
}
