/**
 * Synchro-Bereich über der Folgenzahl: begrenzen oder melden (27.12.2026, N128).
 *
 * Anlass: „Miraculous“ (10011124) fehlte ganz auf der Seite. Disney+ führt Staffel 1 mit 27 Folgen, alle deutsch gemessen, unser Titel
 * hat 26; `check-bereich-folgenzahl-bestand.ts` stellte ihn zurück. Ist der Bereich ab Folge 1 lückenlos deutsch, ist jede Folge des
 * Titels deutsch, egal wie der Anbieter zählt (Special eingereiht, Doppelfolge geteilt): Der Bereich endet dann an der Folgenzahl.
 *
 * Die Grenze liegt bei `KAPPUNG_AB_UEBERSCHREITUNG`, wie beim Einlesen der Meldungen. Alle Handbelege seit August (186 Stände der Datei):
 * Lückenlose Bereiche mit 1 oder 2 Folgen mehr zählten immer Zusatzfolgen mit (Shiboyugi 12/11, Dorohedoro 13/12, Tokyo Revengers 26/24);
 * ab 12 mehr zählte der Beleg die ganze Serie (Spy × Family 25/12, Haikyu!! To the Top 25/13).
 */
import type { StreamLink, Title } from '../../shared/types.ts'
import { staffelAusName } from '../../shared/weg-anderer-titel.ts'
import { bereicheUeberFolgenzahl, type BelegSonder } from './bereich-folgenzahl.ts'
import { belegeUeberFolgenzahl, hoechsteEchteFolge } from './dub-confirmed.ts'
import { KAPPUNG_AB_UEBERSCHREITUNG } from './folgenbereiche.ts'
import { begannVor } from './news-omu.ts'
import { geteilteAdresse } from './teilseiten.ts'

type Bereich = { from: number; to: number; dub: boolean; checked?: number[] }
type Weg = Pick<StreamLink, 'platform' | 'url'> & { dubRanges?: Bereich[] }
export type TitelInReihe = Pick<Title, 'id' | 'episodes' | 'franchiseId' | 'jpStart' | 'jpYear'> & Partial<Pick<Title, 'titleDe' | 'titleEn' | 'titleRomaji'>> & { streams?: Weg[] }
export type BelegBereich = BelegSonder & { dubRanges?: Bereich[]; note?: string }

/** Alle Folgen 1 bis `bis` deutsch, ohne Lücke und ohne Nein? Nennt ein Bereich die gemessenen Folgen (`checked`), zählt nur, was gemessen ist. */
export function lueckenlosDeutsch(bereiche: readonly Bereich[], bis: number): boolean {
  if (bereiche.some((r) => !r.dub)) return false
  const deutsch = new Set<number>()
  for (const r of bereiche) for (let n = r.from; n <= r.to; n++) if (!r.checked || r.checked.includes(n)) deutsch.add(n)
  for (let n = 1; n <= bis; n++) if (!deutsch.has(n)) return false
  return true
}

/**
 * Kann eine andere Staffel der Reihe vor dieser stehen? Dann sagt „Folge 1 bis 26“ auf einer Serienseite womöglich etwas über deren Folgen.
 * Ein einzelner Film oder ein Special füllt keinen Bereich und zählt nicht; ohne sicheren Starttag gilt der andere Titel als früher.
 */
export function istFolgestaffel(t: TitelInReihe, alle: Iterable<TitelInReihe>): boolean {
  const reihe = t.franchiseId ?? t.id
  for (const u of alle) if (u.id !== t.id && (u.franchiseId ?? u.id) === reihe && u.episodes !== 1 && !begannVor(t, u)) return true
  return false
}

/** Andere Titel mit einem Weg auf derselben Seite; ohne Adresse keine. */
export function mitnutzer(t: TitelInReihe, weg: Weg, alle: Iterable<TitelInReihe>): TitelInReihe[] {
  if (!weg.url) return []
  const seite = geteilteAdresse(weg)
  return [...alle].filter((u) => u.id !== t.id && u.streams?.some((s) => s.platform === weg.platform && geteilteAdresse(s) === seite))
}

/**
 * Nennen alle zu langen Handbelege als gemessene Staffel genau die im Namen des Titels („… Netflix: Staffel 4“ am Ende der Notiz)? Dann stammen
 * die Folgen nicht aus einer anderen Staffel derselben Seite (Miraculous Staffel 4: Netflix zählt 27, wir 26; der Titel fehlte ab 29.12.2026).
 */
export function misstEigeneStaffel(t: TitelInReihe, eigene: readonly BelegBereich[]): boolean {
  const staffel = staffelAusName(t)
  const lang = eigene.filter((b) => b.dubRanges?.some((r) => r.to > (t.episodes ?? Infinity)))
  return staffel !== undefined && lang.length > 0 && lang.every((b) => Number(/ Netflix: Staffel (\d+)$/.exec(b.note ?? '')?.[1]) === staffel)
}

/** Der Grund, warum ein Bereich bis Folge `bis` nicht an der Folgenzahl endet und gemeldet bleibt; `undefined`: begrenzen. */
function grundGegenBegrenzung(t: TitelInReihe, weg: Weg, bis: number, belege: readonly BelegBereich[], alle: Iterable<TitelInReihe>): string | undefined {
  const folgen = t.episodes ?? bis
  const ueber = bis - folgen
  if (ueber >= KAPPUNG_AB_UEBERSCHREITUNG) return `${ueber} Folgen zu viel`
  const eigene = belege.filter((b) => b.anilistId === t.id && b.platform === weg.platform && (!b.url || b.url === weg.url))
  if (eigene.some((b) => b.sonderfolgen?.length)) return 'eigene Sonderfolgen im Handbeleg'
  /* Eine Teilmeldung („Folge 12 deutsch“) neben der vollen sagt nichts dagegen, ein Nein schon. */
  const gemessen = eigene.map((b) => b.dubRanges ?? []).filter((r) => r.some((x) => !x.dub || x.to > folgen))
  if (![weg.dubRanges ?? [], ...gemessen].every((r) => lueckenlosDeutsch(r, bis))) return 'nicht jede Folge ab 1 deutsch gemessen'
  if (misstEigeneStaffel(t, eigene)) return undefined
  /* Ein Film oder Special auf derselben Seite ist gerade die Zusatzfolge (Shiboyugi, Netflix-Folge 12); eine Staffel hat eigene Folgen in der Zählung. */
  if (mitnutzer(t, weg, alle).some((u) => u.episodes !== 1)) return 'Seite mit einer anderen Staffel geteilt'
  return istFolgestaffel(t, alle) ? 'Folgestaffel' : undefined
}

/**
 * Zählt dieser Handbeleg nur eine Zusatzfolge des Anbieters mit? Dann ist er weder ein Zuordnungsfall (`zuordnungsfaelle`) noch ein
 * Anlass zum Nachmessen (`tools/verdacht.mjs`): Eine neue Messung ergäbe wieder dieselbe Zahl. Führt die Seite noch einen Titel von uns,
 * bleibt er ein Fall: Die Zusatzfolge gehört dann vermutlich dorthin.
 */
export function belegBegrenzbar(b: BelegBereich, titel: ReadonlyMap<number, TitelInReihe>): boolean {
  const t = titel.get(b.anilistId!)
  if (!t?.episodes || !b.platform) return false
  const bis = Math.max(...(b.dubRanges ?? []).map((r) => hoechsteEchteFolge(r, b.sonderfolgen ?? [])))
  if (bis <= t.episodes) return false
  const url = b.url ?? t.streams?.find((s) => s.platform === b.platform)?.url ?? ''
  const weg: Weg = { platform: b.platform as Weg['platform'], url, dubRanges: b.dubRanges }
  return (misstEigeneStaffel(t, [b]) || !mitnutzer(t, weg, titel.values()).length) && !grundGegenBegrenzung(t, weg, bis, [b], titel.values())
}

/** Handbelege über der Folgenzahl ihres Titels, die jemand zuordnen muss, je als Zeile (`belegeUeberFolgenzahl` ohne die begrenzbaren). */
export function zuordnungsfaelle(belege: readonly BelegBereich[], titel: readonly TitelInReihe[]): string[] {
  const nachId = new Map(titel.map((t) => [t.id, t]))
  return belegeUeberFolgenzahl(belege.filter((b) => !belegBegrenzbar(b, nachId)), new Map(titel.map((t) => [t.id, t.episodes ?? 0])))
}

export type Begrenzt = { titleId: number; platform: string; bis: number; folgen: number }

/** Begrenzt am Weg, was `grundGegenBegrenzung` zulässt, und nennt den Rest mit Grund; die Bestandsprüfung meldet ihn danach wie bisher. */
export function begrenzeBereiche(titel: readonly TitelInReihe[], belege: readonly BelegBereich[]): { begrenzt: Begrenzt[]; offen: (Begrenzt & { grund: string })[] } {
  const nachId = new Map(titel.map((t) => [t.id, t]))
  const begrenzt: Begrenzt[] = []
  const offen: (Begrenzt & { grund: string })[] = []
  for (const { titleId, platform, bis, folgen, weg: roh } of bereicheUeberFolgenzahl(titel, belege).treffer) {
    const weg = roh as Weg
    const grund = grundGegenBegrenzung(nachId.get(titleId)!, weg, bis, belege, titel)
    if (grund) offen.push({ titleId, platform, bis, folgen, grund })
    else {
      weg.dubRanges = [{ from: 1, to: folgen, dub: true }]
      begrenzt.push({ titleId, platform, bis, folgen })
    }
  }
  return { begrenzt, offen }
}
