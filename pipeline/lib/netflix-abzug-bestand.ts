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

/** Titel je Schlüssel; `undefined` und leere Schlüssel zählen nicht. */
function karte<K>(alle: BestandTitel[], schluessel: (t: BestandTitel) => (K | undefined)[]): Map<K, BestandTitel[]> {
  const aus = new Map<K, BestandTitel[]>()
  for (const t of alle) for (const k of new Set(schluessel(t))) if (k) aus.set(k, [...(aus.get(k) ?? []), t])
  return aus
}

/** Titel an der Adresse oder mit der gemeldeten Kennung; ohne sie die mit genau diesem Namen. */
function baueTreffer(alle: BestandTitel[]): (a: NetflixAbzug) => BestandTitel[] {
  const jeAdresse = karte(alle, kennungen)
  const jeId = karte<number | null>(alle, (t) => [t.id])
  const jeName = karte(alle, (t) => [t.titleDe, t.titleEn, t.titleRomaji].map((n) => titelSchluessel(n ?? '')))
  return (a) => {
    const direkt = [...new Set([...(jeAdresse.get(a.reihe) ?? []), ...(jeId.get(a.titelId) ?? [])])]
    return direkt.length ? direkt : (jeName.get(titelSchluessel(a.serientitel ?? '')) ?? [])
  }
}

interface Reihen {
  reiheVon: Map<number, Reiheneintrag[]>
  beginn: Map<number, string | undefined>
}

function animeStaffeln(an: BestandTitel[], b: AbzugBestand, { reiheVon, beginn }: Reihen): UnsereStaffel[] {
  const ids = new Set(an.flatMap((t) => [t.id, ...(reiheVon.get(t.id) ?? []).map((m) => m.id)]))
  const serie = (t: BestandTitel) => SERIE.has(String(t.format))
  const alle = b.titles.filter((t) => ids.has(t.id) && (serie(t) || an.includes(t)))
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

/** Die Suche nach allen Staffeln von uns, die ein Abzug meinen kann (Karten einmal je Lauf); ein Anime an der Adresse geht einem Cartoon vor, wie im Zuordner der Rohfolgen. */
export function baueStaffelsuche(b: AbzugBestand): (a: NetflixAbzug) => UnsereStaffel[] {
  const anime = baueTreffer(b.titles)
  const cartoons = baueTreffer(b.cartoons)
  const reiheVon = reiheJeTitel(b.reihen)
  const beginn = new Map(Object.values(b.reihen).flat().map((m) => [m.id, m.jpStart]))
  return (a) => {
    const staffeln = animeStaffeln(anime(a), b, { reiheVon, beginn })
    return staffeln.length ? staffeln : cartoons(a).flatMap((c) => cartoonStaffeln(c, b))
  }
}
