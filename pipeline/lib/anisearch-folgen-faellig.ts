import type { Title } from '../../shared/types.ts'
import { saisonZeitraum, type Saison } from '../../shared/saison.ts'
import { addDays } from '../../shared/time.ts'
import type { AsFolge } from './anisearch-folgen-seite.ts'

/** So lange nach dem Start trägt aniSearch Folgentitel nach: zwei Staffelhälften samt Nachlauf. */
const JUNG_TAGE = 180
/** Abstand zweier Abrufe, solange Folgentitel fehlen. */
const TITEL_TAKT_TAGE = 3

type Alter = Pick<Title, 'jpYear' | 'jpSeason' | 'jpEnd'>

/** Startet der Titel erst, läuft er noch oder begann er vor höchstens `JUNG_TAGE`? Der Start ist der erste Tag seiner Saison, ohne Saison der letzte Tag seines Jahres. */
function istJung(t: Alter, heute: string): boolean {
  if (t.jpEnd && t.jpEnd >= heute) return true
  if (!t.jpYear) return false
  const start = t.jpSeason ? saisonZeitraum({ jahr: t.jpYear, saison: t.jpSeason as Saison })[0] : `${t.jpYear}-12-31`
  return start >= addDays(heute, -JUNG_TAGE)
}

/**
 * Wann die Folgenliste drankommt: 0 fehlt ganz, 1 wartet auf Folgentitel, 2 ist älter als `maxAlterTage`, `undefined` ist nicht fällig.
 *
 * Eine Liste mit Folgen ohne Titel füllt aniSearch erst mit der Zeit (Mushoku Tensei S3: 14 Folgen ohne Titel, Daniel 04.10.2026), bei einem jungen Titel
 * kommt sie darum nach drei Tagen wieder dran. Bis zum 28.12.2026 hieß jung „Jahrgang des laufenden Jahres“: Am 01.01.2027 wären die Herbstserien mitten in der
 * Staffel herausgefallen. Und sie standen hinter 1.873 veralteten Listen bei 120 Abrufen je Lauf, kamen seit dem 23.11.2026 also nie dran; darum der eigene Rang.
 */
export function folgenRang(da: { folgen: AsFolge[]; geholtAm: string } | undefined, t: Alter, jetzt: Date, maxAlterTage: number): 0 | 1 | 2 | undefined {
  if (!da) return 0
  const vor = (tage: number) => new Date(jetzt.getTime() - tage * 86_400_000).toISOString()
  const ohneTitel = da.folgen.some((f) => !f.de && !f.en && !f.ja)
  if (ohneTitel && da.geholtAm < vor(TITEL_TAKT_TAGE) && istJung(t, jetzt.toISOString().slice(0, 10))) return 1
  return da.geholtAm < vor(maxAlterTage) ? 2 : undefined
}

interface Posten<T> {
  t: T
  asId: number
}

/** Die Abrufe eines Laufs, höchstens `limit`: Titel mit Verweis zuerst (für sie kommen Meldungen herein), darin nach `folgenRang`. */
export function folgenReihe<T extends Alter & Partial<Pick<Title, 'streams'>>>(
  liste: Posten<T>[],
  bestand: Record<string, { folgen: AsFolge[]; geholtAm: string }>,
  jetzt: Date,
  maxAlterTage: number,
  limit: number,
): Posten<T>[] {
  return liste
    .flatMap((x) => {
      const rang = folgenRang(bestand[String(x.asId)], x.t, jetzt, maxAlterTage)
      return rang === undefined ? [] : [{ x, platz: (x.t.streams?.length ? 0 : 3) + rang }]
    })
    .sort((a, b) => a.platz - b.platz)
    .slice(0, limit)
    .map(({ x }) => x)
}
