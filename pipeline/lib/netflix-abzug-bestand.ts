/**
 * **Unsere Staffeln zu einem Netflix-Abzug** (28.12.2026, Issue 8582): die Eingabe des Zuordners (`netflix-abzug-zuordnen.ts`).
 *
 * Gesucht wird die Reihe, nicht die Staffel: über Netflix' Titelkennung in unseren Wegen und die Kennung aus dem Auftrag, sonst über den
 * genauen Serientitel (Miraculous 80164216 steht an keinem unserer Titel). Aus der Reihe kommen alle Serien-Titel, auch die ohne Netflix-Weg:
 * Fehlte eine Staffel in der Auswahl, sähe eine andere wie die einzige aus. Filme und Specials zählen nur mit, wo sie selbst an der Adresse stehen.
 */
import type { NetflixAbzug } from '../../shared/netflix-abzug.ts'
import { unsereFolgen, type CartoonFolge } from './episodentitel-block.ts'
import type { UnsereStaffel } from './netflix-abzug-zuordnen.ts'
import { netflixTitelAdresse } from './netflix-adresse.ts'
import { titelSchluessel } from './rohfolgen-zeile.ts'
import { reiheJeTitel, staffelNummern, type Reiheneintrag } from './staffel-nummern.ts'

export interface BestandTitel {
  id: number
  titleDe?: string
  titleEn?: string
  titleRomaji?: string
  format?: string
  episodes?: number | null
  jpStart?: string
  jpYear?: number | null
  streams?: { url?: string | null; seite?: string | null }[]
  /** Nur Cartoons: die Staffeln innerhalb des Titels. */
  staffeln?: { nr: number; folgen?: number | null }[]
}

export interface AbzugBestand {
  titles: BestandTitel[]
  cartoons: BestandTitel[]
  /** `public/data/franchises.json`. */
  reihen: Record<string, Reiheneintrag[]>
  /** Unsere Folgenliste eines Titels (`public/data/folgen/<id>.json`, Feld `f`). */
  folgenVon: (id: number) => [number, string][]
  /** `data/cartoon-folgen.json`. */
  cartoonFolgen: Record<string, { folgen: CartoonFolge[] } | undefined>
}

const SERIE = new Set(['TV', 'ONA'])

const kennungen = (t: BestandTitel): (string | undefined)[] =>
  (t.streams ?? []).flatMap((s) => [s.url, s.seite]).map((u) => (u ? /netflix\.com\/title\/(\d+)/.exec(netflixTitelAdresse(u))?.[1] : undefined))

/** Titel an der Adresse oder mit der gemeldeten Kennung; ohne sie die mit genau diesem Namen. */
function treffer(a: NetflixAbzug, alle: BestandTitel[]): BestandTitel[] {
  const direkt = alle.filter((t) => t.id === a.titelId || kennungen(t).includes(a.reihe))
  if (direkt.length || !a.serientitel) return direkt
  const gesucht = titelSchluessel(a.serientitel)
  return gesucht ? alle.filter((t) => [t.titleDe, t.titleEn, t.titleRomaji].some((n) => n && titelSchluessel(n) === gesucht)) : []
}

function animeStaffeln(an: BestandTitel[], b: AbzugBestand): UnsereStaffel[] {
  const reiheVon = reiheJeTitel(b.reihen)
  const ids = new Set(an.flatMap((t) => [t.id, ...(reiheVon.get(t.id) ?? []).map((m) => m.id)]))
  const serie = (t: BestandTitel) => SERIE.has(String(t.format))
  const alle = b.titles.filter((t) => ids.has(t.id) && (serie(t) || an.includes(t)))
  const beginn = new Map([...reiheVon.values()].flat().map((m) => [m.id, m.jpStart]))
  return alle.map((t) => {
    const nummern = reiheVon.has(t.id) ? staffelNummern(reiheVon.get(t.id)!) : new Map<number, number>()
    const folgen = b.folgenVon(t.id).map(([nr, titel]) => ({ nr, titel }))
    return {
      titelId: t.id,
      nr: serie(t) ? (nummern.get(t.id) ?? (alle.length === 1 ? 1 : null)) : null,
      beginn: serie(t) ? (beginn.get(t.id) ?? t.jpStart ?? (t.jpYear ? String(t.jpYear) : null)) : null,
      ...(serie(t) ? {} : { beiwerk: true }),
      ...(an.includes(t) ? {} : { nurReihe: true }),
      anzahl: t.episodes ?? (folgen.length || null),
      folgen,
    }
  })
}

/** Die Staffelnummer als sortierbarer Text. */
const rang = (nr: number): string => String(nr).padStart(4, '0')

/** Die Staffeln eines Cartoons in unserer durchgezählten Liste. Ohne Folgenliste tragen sie nur Nummern aus den Folgenzahlen. */
function cartoonStaffeln(c: BestandTitel, b: AbzugBestand): UnsereStaffel[] {
  const roh = (b.cartoonFolgen[String(c.id)]?.folgen ?? []).filter((f) => f.s >= 1).sort((x, y) => x.s - y.s || x.e - y.e)
  if (roh.length) {
    const liste = unsereFolgen(roh)
    return [...new Set(roh.map((f) => f.s))].map((s) => {
      const folgen = liste.filter((_, i) => roh[i]!.s === s).map((f) => ({ nr: f.nr, titel: f.de, auch: f.en }))
      return { titelId: c.id, nr: s, beginn: rang(s), anzahl: folgen.length, folgen }
    })
  }
  const staffeln = [...(c.staffeln ?? [])].sort((x, y) => x.nr - y.nr)
  if (!staffeln.length) return [{ titelId: c.id, nr: 1, beginn: rang(1), anzahl: c.episodes ?? null, folgen: [] }]
  let davor: number | null = 0
  return staffeln.map((s) => {
    const versatz = davor
    davor = versatz === null || !s.folgen ? null : versatz + s.folgen
    const folgen = versatz === null || !s.folgen ? [] : Array.from({ length: s.folgen }, (_, i) => ({ nr: versatz + i + 1, titel: null }))
    return { titelId: c.id, nr: s.nr, beginn: rang(s.nr), anzahl: s.folgen ?? null, folgen }
  })
}

/** Alle Staffeln von uns, die der Abzug meinen kann; ein Anime an der Adresse geht einem Cartoon vor, wie im Zuordner der Rohfolgen. */
export function unsereStaffelnZu(a: NetflixAbzug, b: AbzugBestand): UnsereStaffel[] {
  const anime = animeStaffeln(treffer(a, b.titles), b)
  return anime.length ? anime : treffer(a, b.cartoons).flatMap((c) => cartoonStaffeln(c, b))
}
