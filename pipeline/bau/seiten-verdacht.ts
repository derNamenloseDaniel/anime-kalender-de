import { FORMAT, ANISEARCH_ID_BASIS } from './anisearch-titel.ts'
import { klasse, schluessel, type WerkEintrag, type WerkTitel } from './werk-doppelt.ts'

/**
 * **Hängt ein Titel an der falschen aniSearch-Seite?** (25.12.2026, Sekiro: No Defeat: AniList 197620 ist die Serie, die ID-Brücke gab ihr die Filmseite 20850, und die
 * Serienseite 21997 stand als zweiter Titel daneben.) Die ID-Brücke gehört einem fremden Projekt; ändert AniList oder aniSearch einen Eintrag, bleibt das alte Paar stehen.
 *
 * Eine Abweichung allein beweist nichts: An 14.934 Paaren weichen 1.866 in Format, Folgen, Jahr oder MAL ab, fast alle durch andere Zählung (Specials mitgezählt, Teile
 * gebündelt, Festival- gegen Kinostart). Gemeldet wird erst, wenn **eine andere Seite passt**:
 * - aniSearch selbst führt die MAL-Kennung des Titels auf einer anderen Seite (Brücke oder Eintrag), die in nichts widerspricht, und die getragene Seite widerspricht;
 * - eine andere Seite trägt denselben Namen und widerspricht in nichts, die getragene in mindestens zwei Merkmalen;
 * - die getragene Seite nennt die MAL-Kennung eines anderen Titels ohne Seite, der am selben Tag startet wie sie, und widerspricht hier in mindestens zwei Merkmalen.
 * Von Hand gebundene Titel gelten als nachgesehen.
 */
export type Seite = { namen: string[]; format?: string; folgen?: number; jahr?: number; mal?: number; start?: string }
export type SeitenVerdacht = { titel: number; name: string; seite: number; weicht: string[]; passt: number; grund: 'mal' | 'name' | 'fremde-mal' }

export type VerdachtQuellen = {
  eintraege: Record<string, WerkEintrag>
  /** aniSearchs eigene Zuordnung MAL → Seite (ohne die verworfenen Paare). */
  malZuSeite: Record<string, number>
  /** Die Angaben einer Seite, die nicht in `eintraege` steht (Abruf eines Titels, der sie trägt). */
  ausAbruf: (seite: number) => Seite | undefined
  hand: ReadonlyMap<string, number>
}

const ohneJahr = (s: string): string => s.replace(/\s*[（(](?:19|20)\d\d[)）]\s*$/, '')
const namensform = (namen: (string | null | undefined)[]): string[] => [...new Set(namen.filter((n): n is string => !!n).map((n) => schluessel(ohneJahr(n))).filter((n) => n.length > 2))]
const namenVonTitel = (t: WerkTitel): string[] => namensform([t.titleRomaji, t.titleEn, t.titleDe, t.titleNative])

export function seiteAusEintrag(e: WerkEintrag): Seite {
  return { namen: namensform([e.t, e.en, e.de, e.n]), format: FORMAT[e.ty] ?? 'SPECIAL', folgen: e.f, jahr: e.y || undefined, mal: e.mal, start: e.von }
}

/** Die Merkmale, in denen Titel und Seite einander widersprechen; was eine Seite nicht nennt, widerspricht nicht. Ein Jahr Abstand ist Festival gegen Kinostart. */
export function widersprueche(t: WerkTitel, s: Seite): string[] {
  return [
    ...(s.format && klasse(t.format) !== klasse(s.format) ? ['Format'] : []),
    ...(t.episodes && s.folgen && t.episodes !== s.folgen ? ['Folgen'] : []),
    ...(t.jpYear && s.jahr && Math.abs(t.jpYear - s.jahr) > 1 ? ['Jahr'] : []),
    ...(t.malId && s.mal && t.malId !== s.mal ? ['MAL'] : []),
  ]
}

const anreihen = <K, V>(m: Map<K, V[]>, k: K, v: V): void => void (m.get(k)?.push(v) ?? m.set(k, [v]))

/** Die Seiten je Name und je MAL-Kennung, einmal je Lauf aufgebaut. */
function baueIndex(eintraege: Record<string, WerkEintrag>): { nachName: Map<string, number[]>; nachMal: Map<number, number[]>; seiten: Map<number, Seite> } {
  const nachName = new Map<string, number[]>()
  const nachMal = new Map<number, number[]>()
  const seiten = new Map<number, Seite>()
  for (const [id, e] of Object.entries(eintraege)) {
    const s = seiteAusEintrag(e)
    seiten.set(Number(id), s)
    for (const n of s.namen) anreihen(nachName, n, Number(id))
    if (s.mal) anreihen(nachMal, s.mal, Number(id))
  }
  return { nachName, nachMal, seiten }
}

/** Alle Verdachtsfälle, nach Titel geordnet; je Titel höchstens einer. */
export function findeSeitenVerdacht(titel: WerkTitel[], q: VerdachtQuellen): SeitenVerdacht[] {
  const { nachName, nachMal, seiten } = baueIndex(q.eintraege)
  const malVonSeite = new Map(Object.entries(q.malZuSeite).map(([mal, seite]) => [seite, Number(mal)]))
  const ohneSeite = new Map(titel.filter((t) => t.malId && !t.anisearchId).map((t) => [t.malId!, t]))
  const seite = (id: number): Seite | undefined => {
    const s = seiten.get(id) ?? q.ausAbruf(id)
    return s && { ...s, mal: s.mal ?? malVonSeite.get(id) }
  }
  const funde: SeitenVerdacht[] = []
  for (const t of titel) {
    const eigene = t.anisearchId
    if (!eigene || t.id < 0 || t.id >= ANISEARCH_ID_BASIS || q.hand.has(String(t.id))) continue
    const passend = (ids: (number | undefined)[]): number | undefined => ids.find((id) => id !== undefined && id !== eigene && !!seite(id) && !widersprueche(t, seite(id)!).length)
    const melde = (passt: number | undefined, grund: SeitenVerdacht['grund'], mindestens: number): boolean => {
      if (passt === undefined) return false
      const weicht = widersprueche(t, seite(eigene) ?? { namen: [] })
      if (weicht.length < mindestens) return false
      funde.push({ titel: t.id, name: t.titleRomaji ?? t.titleEn ?? '', seite: eigene, weicht, passt, grund })
      return true
    }
    const ueberMal = t.malId ? passend([q.malZuSeite[String(t.malId)], ...(nachMal.get(t.malId) ?? [])]) : undefined
    if (melde(ueberMal, 'mal', 1)) continue
    if (melde(passend(namenVonTitel(t).flatMap((n) => nachName.get(n) ?? [])), 'name', 2)) continue
    const s = seite(eigene)
    const anderer = s?.mal && s.mal !== t.malId ? ohneSeite.get(s.mal) : undefined
    if (anderer?.jpStart && anderer.jpStart === s?.start && t.jpStart !== s.start) melde(anderer.id, 'fremde-mal', 2)
  }
  return funde.sort((a, b) => a.titel - b.titel)
}

/** Ein Fall als Satz mit dem nächsten Schritt. */
export function verdachtText(v: SeitenVerdacht): string {
  const kopf = `Titel ${v.titel} („${v.name}“) trägt aniSearch-Seite ${v.seite}, sie widerspricht in ${v.weicht.join(', ')}`
  if (v.grund === 'fremde-mal') return `${kopf} und nennt die MAL-Kennung von Titel ${v.passt} (gleicher Starttag): Seite dorthin binden (data/anisearch-ids-hand.yaml), hier verwerfen (data/anisearch-mal-verworfen.json)`
  return `${kopf}; Seite ${v.passt} passt (${v.grund === 'mal' ? 'gleiche MAL-Kennung' : 'gleicher Name'}): nachsehen und in data/anisearch-ids-hand.yaml binden`
}
