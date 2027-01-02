/**
 * **Eine Prime-Seite, die nach Folgenzahl und Ausgabe einem anderen Titel gehört** (01.01.2027, Demon Slayer und JoJo). Anders als
 * `prime-seite-andere-staffel.ts` zählen hier auch Seiten, die nur ein Handbeleg oder `data/prime-zugeordnet.json` am Titel führt:
 * Sie stehen nicht auf der Seite, tragen aber ein Sprachurteil, das für eine andere Staffel gemessen wurde.
 *
 * Seiten mit derselben gti sind dieselbe Ausgabe. Ein Titel, zu dem die gemessene Folgenzahl nicht passt, ist ein Fund, wenn
 * - ein anderer Titel dieser Ausgabe sie genau erklärt (allein oder mit einem zweiten Titel seiner Reihe: JoJo 48 = 24 + 24), oder
 * - die Seite mehr Folgen hat als der Titel und genau ein Titel der Reihe genau so viele.
 * Erklärt ein zweiter Titel der Reihe zusammen mit dem eigenen die Zahl, deckt die Seite beide ab und ist kein Fund.
 */
import { gtiDerAdresse } from './amazon-gti.ts'
import type { GtiBelegt } from './prime-gleiche-gti.ts'
import { folgenJeSeite, gezeigteSeiten, seiteDesBelegs, SPIEL, type FalscheStaffel, type SeitenBeleg, type SeitenTitel } from './prime-seite-andere-staffel.ts'

/** Funde, die aus unseren Daten nicht eindeutig sind: Sie bleiben, wie sie sind, und stehen hier mit dem Gegenhinweis statt in der Warnung. */
export const UNGEKLAERT: Readonly<Record<string, string>> = {
  '20458 B0CN3Q9DH8': 'am 23.12.2026 als Seite von Staffel 1 angesehen (data/watch-links.yaml), am 25.12. mit 13 Folgen und der gti von Visitor Arc gemessen',
  '136829 B0CJRYSM4P': '12 Folgen wie Staffel 2 (120209); ob die OVA dort liegt, ist nicht gemessen',
  '136829 B0CJS1WJHC': '12 Folgen und die gti von B0CJRYSM4P, aniSearch führt die Seite aber an der OVA',
}

/** Einträge aus `data/prime-zugeordnet.json`; `seite` ist die gelesene Seite, `asin` ihre erste Folge, die Adresse im Schlüssel nur der Einstieg. */
export type Zugeordnet = Record<string, { titleId: number; plattform?: string; seite?: string | null; asin?: string | null }>

const jeSchluessel = <K, V>(m: Map<K, Set<V>>, k: K, v: V): unknown => m.set(k, (m.get(k) ?? new Set<V>()).add(v))

interface Lage {
  titel: Map<number, SeitenTitel>
  reihen: Map<number, SeitenTitel[]>
  /** Seite → Titel, an denen sie als Weg, Beleg oder Meldung steht. */
  traeger: Map<string, Set<number>>
  /** Seite → gti, und gti → ihre Seiten. */
  gti: Map<string, string>
  seitenDerGti: Map<string, Set<string>>
}

function lageVon(titles: readonly SeitenTitel[], belege: readonly SeitenBeleg[], zugeordnet: Zugeordnet, belegt: GtiBelegt): Lage {
  const lage: Lage = { titel: new Map(titles.map((t) => [t.id, t])), reihen: new Map(), traeger: new Map(), gti: new Map(), seitenDerGti: new Map() }
  for (const t of titles) {
    if (t.franchiseId) lage.reihen.set(t.franchiseId, [...(lage.reihen.get(t.franchiseId) ?? []), t])
    for (const s of gezeigteSeiten(t)) jeSchluessel(lage.traeger, s, t.id)
  }
  for (const b of belege) {
    const seite = seiteDesBelegs(b)
    if (!seite || !b.anilistId || b.dub === undefined) continue // ohne Sprachurteil trägt der Beleg nichts Falsches
    jeSchluessel(lage.traeger, seite, b.anilistId)
    const gti = /\bgti=(amzn1\.dv\.gti\.[0-9a-f-]{36})/.exec(b.note ?? '')?.[1]
    if (gti) lage.gti.set(seite, gti)
  }
  for (const z of Object.values(zugeordnet)) if (z.seite && z.plattform === 'primevideo') jeSchluessel(lage.traeger, z.seite, z.titleId)
  for (const seite of lage.traeger.keys()) {
    const gti = lage.gti.get(seite) ?? gtiDerAdresse(`https://www.amazon.de/dp/${seite}`, belegt)
    if (!gti) continue
    lage.gti.set(seite, gti)
    jeSchluessel(lage.seitenDerGti, gti, seite)
  }
  return lage
}

const reiheOhne = (t: SeitenTitel, lage: Lage): SeitenTitel[] => (lage.reihen.get(t.franchiseId ?? -1) ?? []).filter((u) => u.id !== t.id)

/** Hat der Titel genau `n` Folgen, allein oder zusammen mit einem zweiten Titel seiner Reihe? */
const erklaert = (t: SeitenTitel, n: number, lage: Lage): boolean => t.episodes === n || reiheOhne(t, lage).some((u) => t.episodes! + (u.episodes ?? 0) === n)

/** Alle Titel, an denen die Seite oder eine andere Seite derselben Ausgabe steht. */
function titelDerAusgabe(seite: string, lage: Lage): SeitenTitel[] {
  const seiten = lage.seitenDerGti.get(lage.gti.get(seite) ?? '') ?? [seite]
  const ids = new Set([...seiten].flatMap((s) => [...(lage.traeger.get(s) ?? [])]))
  return [...ids].flatMap((id) => lage.titel.get(id) ?? [])
}

/** Haben die Titel dieser Seite zusammen genau `n` Folgen (Danganronpa 3: 11 + 12 + 1)? */
function sammelseite(seite: string, n: number, lage: Lage): boolean {
  const ids = [...lage.traeger.get(seite)!]
  return ids.reduce((a, id) => a + (lage.titel.get(id)?.episodes ?? 0), 0) === n
}

function besitzer(t: SeitenTitel, seite: string, n: number, lage: Lage): number | undefined {
  if (!t.episodes || Math.abs(n - t.episodes) <= SPIEL || erklaert(t, n, lage) || sammelseite(seite, n, lage)) return undefined
  const ausgabe = titelDerAusgabe(seite, lage).find((u) => u.id !== t.id && erklaert(u, n, lage))
  if (ausgabe) return ausgabe.id
  const genau = n > t.episodes ? reiheOhne(t, lage).filter((u) => u.episodes === n) : []
  return genau.length === 1 ? genau[0]!.id : undefined
}

export function findeFalscheAusgabe(titles: readonly SeitenTitel[], belege: readonly SeitenBeleg[], zugeordnet: Zugeordnet, belegt: GtiBelegt): FalscheStaffel[] {
  const lage = lageVon(titles, belege, zugeordnet, belegt)
  const folgen = folgenJeSeite(belege)
  const verneint = new Set(belege.filter((b) => b.available === false).map((b) => `${b.anilistId} ${seiteDesBelegs(b)}`))
  return [...lage.traeger].flatMap(([seite, ids]) => {
    const n = folgen.get(seite)
    if (!n) return []
    return [...ids].flatMap((id) => {
      const t = lage.titel.get(id)
      const gehoertEher = t && !verneint.has(`${id} ${seite}`) && besitzer(t, seite, n, lage)
      return !gehoertEher ? [] : [{ id, seite, folgen: n, titelFolgen: t!.episodes!, gehoertEher }]
    })
  })
}
