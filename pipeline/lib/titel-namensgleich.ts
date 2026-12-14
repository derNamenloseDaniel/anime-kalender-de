import type { Title } from '../../shared/types.ts'
import { nachJahrUndId } from '../../shared/titles.ts'
import { formatPasst, meldungsArt } from './meldung-praefix.ts'

/**
 * **Mehrere Titel mit demselben Namen** (13.12.2026): `findeTitel` nahm bei gleichem normalisiertem Namen still den ersten der Liste — „Berserk“
 * (1997 oder 2016), „Lord of Mysteries“ (zwei ONA), „Gintama“ (vier TV-Reihen). Die Reihenfolge der Liste ist kein Beleg; eine Meldung am falschen
 * Titel ist schlimmer als keine. Hier wird entschieden, ob ein Unterscheidungsmerkmal der Meldung genau einen Titel übrig lässt, sonst gilt sie als
 * mehrdeutig (`releasesAus` zählt sie in `Verluste.mehrdeutig`, `meldungenAus` in der Liste, die der Aufrufer mitgibt).
 */
/** Der Satz, den ein Termin in `herkunft` bekommt, wenn der Titel nur über die Reihe gewählt ist (`reihe: true`). */
export const REIHEN_HINWEIS = 'Unsicher: Der Name trifft mehrere Titel dieser Reihe, die Meldung nennt keine Staffel; zugeordnet ist der älteste Titel (die Ausgangsserie).'

/** `reihe`: der Name steht für mehrere Titel einer Reihe, die Überschrift nennt keinen Teil; gewählt ist der älteste, die Zuordnung ist unsicher. */
export type NamensBefund = { titel: Title; reihe?: true } | { mehrdeutig: Title[] }

/**
 * Löst Titel gleichen Namens auf, in dieser Reihenfolge:
 * 1. Ein Cartoon (negative Kennung) weicht einem Anime gleichen Namens (Regel von `releasesAus`).
 * 2. Ein Jahr in Klammern im Artikeltitel („Berserk (2016)“) nimmt den Titel mit diesem `jpYear`, wenn es genau einen gibt.
 * 3. Film oder Serie (`meldungsArt`): nur Titel passenden Formats; bleibt keiner, ist es mehrdeutig, bleibt einer, ist er gemeint.
 * 4. Gehören alle zu einer Reihe, gilt der älteste als Basis (die Ausgangsserie, auf die der Reihenname zielt). Nennt die Überschrift Staffel
 *    oder Film mit Nummer (`teilAngabe`), wählt danach `reihenTeil` den Teil oder gibt auf. Nennt sie keinen, ist die Zuordnung zur
 *    Ausgangsserie nur wahrscheinlich: `reihe: true`, der Aufrufer kennzeichnet sie als unsicher (Entscheidung 14.12.2026: gestrichen wird
 *    nur, was eine Quelle widerlegt).
 * Nur Titel verschiedener Reihen bleiben mehrdeutig; kein Titel wird geraten.
 */
export function namensgleichLoesen(kandidaten: Title[], artikelTitel: string, kategorie: string | undefined, teilAngabe: boolean): NamensBefund {
  let rest = kandidaten.filter((t, i) => kandidaten.findIndex((x) => x.id === t.id) === i)
  const anime = rest.filter((t) => t.id >= 0)
  if (anime.length) rest = anime
  if (rest.length === 1) return { titel: rest[0]! }

  const jahre = [...artikelTitel.matchAll(/\((\d{4})\)/g)].map((m) => Number(m[1]))
  const imJahr = rest.filter((t) => t.jpYear !== undefined && jahre.includes(t.jpYear))
  if (imJahr.length === 1) return { titel: imJahr[0]! }
  if (imJahr.length) rest = imJahr

  const art = meldungsArt({ articleTitle: artikelTitel, category: kategorie })
  const passend = rest.filter((t) => formatPasst(t, art))
  if (passend.length === 1) return { titel: passend[0]! }
  if (!passend.length) return { mehrdeutig: rest }
  rest = passend

  const reihe = (t: Title) => t.franchiseId ?? t.id
  const eineReihe = new Set(rest.map(reihe)).size === 1
  if (!eineReihe) return { mehrdeutig: rest }
  return { titel: [...rest].sort(nachJahrUndId)[0]!, ...(teilAngabe ? {} : { reihe: true as const }) }
}
