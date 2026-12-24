/**
 * **Rückfall auf die Folgennummer** (24.12.2026, As a Reincarnated Aristocrat Staffel 3): Eine laufende Staffel, deren
 * Folgentitel aniSearch noch nicht kennt, hat nur nackte Nummern als Anker; `ordneZu` trifft dann nie, und die Adresse bleibt
 * offen, obwohl jede Folge gemeldet ist. Die Nummer gilt nur, wenn **alles** davon stimmt, sonst bleibt der Titel offen:
 * jede Zeile nennt die Kennung des Titels und seine Staffel, nur eine Staffelseite gehört zur Kennung, die Nummern sind
 * lückenlos 1…n mit n ≤ Folgenzahl, und kein Folgentitel oder Tag unserer Quellen widerspricht.
 */
import { folgenKern, type AnbieterFolge, type Zuordnung } from '../../shared/folgen-zuordnung.ts'
import type { AnkerListe, Entscheid } from '../../shared/folgen-anker.ts'
import type { Title } from '../../shared/types.ts'
import { reiheJeTitel, staffelNummern, type Reiheneintrag } from './staffel-nummern.ts'
import type { Rohfolge } from './rohfolgen-zeile.ts'

/** Was der Lauf über den Titel weiß: seine Staffel in der Reihe und wie viele Seiten die Kennung nennen. */
export interface NummernLage {
  staffel: number | undefined
  seiten: number
}

/** Je Titel die Seiten aller offenen Rohfolgen mit seiner Kennung; die Staffel aus der Reihe (`franchises.json`). */
export function nummernLageAus(
  folgen: Pick<Rohfolge, 'url' | 'seiten_kennung' | 'titel_id'>[],
  reihen: Record<string, Reiheneintrag[]>,
): (titelId: number) => NummernLage {
  const seiten = new Map<number, Set<string>>()
  for (const f of folgen) {
    if (f.titel_id == null) continue
    const s = seiten.get(f.titel_id) ?? new Set<string>()
    seiten.set(f.titel_id, s.add(f.seiten_kennung || f.url))
  }
  const reiheVon = reiheJeTitel(reihen)
  return (id) => {
    const reihe = reiheVon.get(id)
    return { staffel: reihe ? staffelNummern(reihe).get(id) : undefined, seiten: seiten.get(id)?.size ?? 0 }
  }
}

/** Sind die Nummern genau 1…n? */
function lueckenlosAbEins(nummern: (number | null)[]): boolean {
  const da = new Set(nummern)
  return nummern.every((_, i) => da.has(i + 1))
}

/** Nennt eine Quelle zu einer dieser Nummern einen anderen Folgentitel oder Tag? */
function widerspricht(anbieter: AnbieterFolge[], listen: AnkerListe[]): boolean {
  const jeNummer = new Map(anbieter.map((a) => [a.nummer, a]))
  return listen.some((l) =>
    l.folgen.some((f) => {
      const a = jeNummer.get(f.e)
      if (!a) return false
      const unser = folgenKern(f.titel)
      if (unser && unser !== folgenKern(a.titel)) return true
      return !!(f.datum && a.datum && f.datum !== a.datum)
    }),
  )
}

/** Die Zuordnung Nummer = unsere Folge, oder `null`, wenn eine Bedingung fehlt. */
export function zuordnungNachNummer(
  liste: Pick<Rohfolge, 'titel_id' | 'staffel_nr'>[],
  anbieter: AnbieterFolge[],
  titel: Pick<Title, 'id' | 'episodes'>,
  listen: AnkerListe[],
  lage: NummernLage,
): Zuordnung[] | null {
  if (lage.seiten !== 1 || lage.staffel === undefined) return null
  if (!liste.every((f) => f.titel_id === titel.id && f.staffel_nr === lage.staffel)) return null
  if (!titel.episodes || anbieter.length > titel.episodes) return null
  if (!lueckenlosAbEins(anbieter.map((a) => a.nummer)) || widerspricht(anbieter, listen)) return null
  return anbieter.map((a, index) => ({ index, unsere: a.nummer, grund: 'position' as const }))
}

/** Nur was sonst offen bliebe, darf über die Nummer gehen. */
export function mitNummernRueckfall(
  wahl: Entscheid<Title>,
  g: { liste: Rohfolge[]; anbieter: AnbieterFolge[]; titel: Title; ak: { listen: AnkerListe[] } },
  lage: ((titelId: number) => NummernLage) | undefined,
): Entscheid<Title> {
  if (wahl.art !== 'offen' || !lage) return wahl
  const paare = zuordnungNachNummer(g.liste, g.anbieter, g.titel, g.ak.listen, lage(g.titel.id))
  return paare ? { art: 'folgen', ziel: g.titel, paare, quelle: 'Folgennummer' } : wahl
}
