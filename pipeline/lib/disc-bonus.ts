/**
 * **Ein Special, das als Bonus auf einer deutschen Disc liegt** (Daniel, 04.10.2026).
 *
 * Eine aniSearch-Artikelseite führt je Ausgabe die Tonspuren und unter „Enthaltene Titel" jedes Werk mit
 * Typ. Liegt eine OVA, ein TV-Spezial oder ein Bonus auf einer Disc mit deutscher Tonspur, ist das der Beleg,
 * den die Marke „Synchronisiert" am Werk selbst oft nicht trägt (aniSearch pflegt sie je Eintrag, nicht je Disc).
 * Eine **Audiobeschreibung** zählt nicht als deutsche Tonspur.
 *
 * Grenze: Die Tonspur gilt der Hauptdisc, nicht je Inhalt; ein Bonus neben anderem Inhalt erbt sie nicht
 * (`erbtTonspur`), außer aniSearch führt ihn selbst als deutsch (`eigeneSynchroMarke`). Die Oberfläche nennt die Quelle.
 */
import type { Title } from '../../shared/types.ts'
import type { Artikel, EnthaltenerTitel } from './anisearch-artikel.ts'
import { deutschMarke } from './anisearch-marke.ts'
import { readJson } from './util.ts'

export interface DiscBonus {
  /** Frühester Erscheinungstag einer solchen Ausgabe (ISO). */
  von?: string
  publisher?: string
  /** Artikelnummern bei aniSearch, die das belegen. */
  artikel: string[]
}

const ZAEHLT = new Set(['Bonus', 'OVA', 'TV-Spezial'])
const AUDIOBESCHREIBUNG = /audiobeschreibung|audio description|audio-description/i

export const hatDeutscheTonspur = (audio: string[] | undefined): boolean =>
  (audio ?? []).some((a) => /deutsch/i.test(a) && !AUDIOBESCHREIBUNG.test(a))

/**
 * Das Sprachfeld einer Ausgabe gilt der Hauptdisc (aniSearch führt keine Tonspur je Inhalt): ein „Bonus“ neben
 * einem anderen Inhalt erbt es nicht (Tachikoma no Hibi in über zehn SAC-Artikeln, 29.11.2026).
 * Besteht die Ausgabe nur aus Bonus-Inhalten, ist der Bonus selbst der Inhalt.
 */
export const erbtTonspur = (a: Pick<Artikel, 'enthalten'>, i: EnthaltenerTitel): boolean =>
  i.typ !== 'Bonus' || (a.enthalten ?? []).every((x) => x.typ === 'Bonus')

/** aniSearch führt den Titel selbst als deutsch (Dub-Liste `d`/`c` oder Marke „Synchronisiert“ im Sprachblock); eine Marke aus dem Disc-Beleg zählt nicht. */
export const eigeneSynchroMarke = (t: Pick<Title, 'id' | 'deErstausgabe'>): boolean =>
  'dc'.includes(deutschMarke(t.id) ?? '-') || (t.deErstausgabe?.synchro === true && t.deErstausgabe.quelle !== 'disc')

/** aniSearch-Anime-Kennung → Beleg. `datumJeArtikel` liefert das Erscheinungsdatum je Artikelnummer; `verworfen` nennt die Kennungen, die nur als Bonus neben anderem Inhalt vorkamen;
 *  `eigen` sagt, ob aniSearch die Kennung selbst als deutsch führt (dann erbt sie die Tonspur der Ausgabe auch als Bonus). */
export function discBonusAus(
  artikel: Record<string, Artikel>,
  datumJeArtikel: Map<string, string>,
  eigen: (anisearchId: number) => boolean = () => false,
): { bonus: Map<number, DiscBonus>; verworfen: number[] } {
  const raus = new Map<number, DiscBonus>()
  const nebenbei = new Set<number>()
  for (const [nr, a] of Object.entries(artikel)) {
    if (!hatDeutscheTonspur(a.audio)) continue
    for (const i of a.enthalten ?? []) {
      if (!ZAEHLT.has(i.typ)) continue
      if (!eigen(i.anisearchId) && !erbtTonspur(a, i)) {
        nebenbei.add(i.anisearchId)
        continue
      }
      const alt = raus.get(i.anisearchId)
      const datum = datumJeArtikel.get(nr)
      raus.set(i.anisearchId, {
        von: [alt?.von, datum].filter(Boolean).sort()[0],
        publisher: alt?.publisher ?? a.publisher,
        artikel: [...(alt?.artikel ?? []), nr],
      })
    }
  }
  return { bonus: raus, verworfen: [...nebenbei].filter((aid) => !raus.has(aid)) }
}

/** Artikelnummer → frühestes Datum, aus `data/disc-ausgaben.json`. */
export function datumJeArtikel(ausgaben: Record<string, { url?: string; datum?: string }[]>): Map<string, string> {
  const m = new Map<string, string>()
  for (const liste of Object.values(ausgaben))
    for (const a of liste) {
      const nr = /\/article\/(\d+),/.exec(a.url ?? '')?.[1]
      if (nr && a.datum && !(m.get(nr)! <= a.datum)) m.set(nr, a.datum)
    }
  return m
}

/**
 * Setzt den Beleg an die Titel: Wer auf einer deutschen Disc liegt und deren Tonspur erbt (`erbtTonspur`),
 * bekommt `deErstausgabe.synchro` mit Datum und Verlag der Disc. Eine vorhandene Marke bleibt unangetastet.
 * `nebenbei` nennt die Titel, die nur als Bonus neben anderem Inhalt vorkommen und auch sonst keine Marke tragen.
 */
export function discBonusAnwenden(titles: Map<number, Title>): { belegt: number; nebenbei: number[] } {
  const nachAid = new Map<number, Title>()
  for (const t of titles.values()) if (t.anisearchId) nachAid.set(t.anisearchId, t)
  const { bonus, verworfen } = discBonusAus(
    readJson<Record<string, Artikel>>('data/anisearch-artikel.json', {}),
    datumJeArtikel(readJson('data/disc-ausgaben.json', {})),
    (aid) => {
      const t = nachAid.get(aid)
      return !!t && eigeneSynchroMarke(t)
    },
  )
  let n = 0
  for (const [aid, b] of bonus) {
    const t = nachAid.get(aid)
    if (!t || t.deErstausgabe?.synchro) continue
    t.deErstausgabe = { ...t.deErstausgabe, ...(b.von ? { von: b.von } : {}), ...(b.publisher ? { publisher: b.publisher } : {}), synchro: true, quelle: 'disc' }
    n++
  }
  return { belegt: n, nebenbei: verworfen.flatMap((aid) => nachAid.get(aid)?.id ?? []) }
}

/** aniSearchs Zusätze an Ausgaben ohne deutschen Ton: Original mit Untertiteln, Original ohne Untertitel, australische Ausgabe. */
const OHNE_DEUTSCH = /\((?:OmU|OwS|AU)\)/

/**
 * Trägt die Ausgabe deutschen Ton? Die Artikelseite nennt die Tonspuren; kennt das Archiv sie nicht, entscheidet der Zusatz im Namen (Ghost in the
 * Shell: SAC_2045 Staffel 2: „Collector’s Edition (OwS)“ vom 04.08.2025 galt als deutscher Start, Netflix hat sie seit 2022 auf Deutsch).
 */
export function hatDeutschenTon(a: { edition: string; url?: string }, artikel: Readonly<Record<string, Pick<Artikel, 'audio'>>>): boolean {
  const ton = artikel[/\/article\/(\d+)/.exec(a.url ?? '')?.[1] ?? '']?.audio
  return ton?.length ? hatDeutscheTonspur(ton) : !OHNE_DEUTSCH.test(a.edition)
}
