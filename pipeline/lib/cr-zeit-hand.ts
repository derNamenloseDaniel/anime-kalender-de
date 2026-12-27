/**
 * **Auch ein Handeintrag folgt dem Katalogstempel** (N169, 27.12.2026). Die Zeitumstellung am 25.10. ließ vier von Hand
 * eingetragene Crunchyroll-Serien eine Stunde falsch stehen, bis jemand nachmaß; `setzeKatalogZeit` fasst nur `cr-…` an.
 *
 * Handzeiten sind Entscheidungen, darum enger als dort:
 * - Eine Folge bekommt nur ihren eigenen Stempel, gepaart über Folgennummer **und** Tag. Ohne Stempel bleibt ihre Zeit.
 * - Weniger als 30 Minuten Abweichung ändert nichts (16:00 gegen 16:15).
 * - Die Zeit der kommenden Folgen ändert sich erst, wenn die zwei jüngsten gestempelten Tage sich einig sind: Eine
 *   einzelne verspätete Folge (Apothekerin 20.11., 17:40) verschiebt nichts.
 * - Stempel aus der Woche einer Zeitumstellung zählen nicht (`cr-zeit-woche.ts`).
 * - Eine geänderte Zeit trägt ihre Quelle: Die Serienseite kommt an den Termin, wenn er sie noch nicht nennt.
 */
import { expandEvents } from '../../shared/logic.ts'
import type { Release, ReleaseEvent, Schedule } from '../../shared/types.ts'
import type { CrSerie, CrStaffel } from './crunchyroll-dub.ts'
import { nachBerlin } from './crunchyroll-termine.ts'
import { inUmstellungswoche } from './cr-zeit-woche.ts'
import { kennungAusPfad } from './cr-kennung-gedaechtnis.ts'
import { quellenName } from './meldungen.ts'

/** Ab dieser Abweichung in Minuten gilt ein Stempel als andere Uhrzeit. */
const AB_MINUTEN = 30

const minuten = (zeit: string) => Number(zeit.slice(0, 2)) * 60 + Number(zeit.slice(3))
const anders = (a: string, b: string) => Math.abs(minuten(a) - minuten(b)) >= AB_MINUTEN

type Stempel = { datum: string; zeit: string }

/** Die Stempel eines Blocks in einer Zählung, die Nummer **und** Tag eines Termins treffen. */
function treffer(st: CrStaffel, art: 'nummer' | 'laufend', tage: Set<string>): Map<number, Stempel> {
  const raus = new Map<number, Stempel>()
  for (const f of st.deutscheFolgen ?? []) {
    const nr = f[art]
    const b = f.verfuegbarAb ? nachBerlin(f.verfuegbarAb) : null
    if (nr && b && tage.has(`${nr}@${b.datum}`)) raus.set(nr, { datum: b.datum, zeit: b.zeit })
  }
  return raus
}

/**
 * Der Block und die Zählung mit den meisten Treffern, mindestens zwei. Nennen zwei gleich gute Paarungen verschiedene
 * Zeiten, ist keine belegt.
 */
export function stempelJeFolge(serie: CrSerie, events: ReleaseEvent[]): Map<number, Stempel> {
  if (serie.katalog !== 'de') return new Map()
  const tage = new Set(events.map((e) => `${e.episode}@${e.date}`))
  const paarungen = (serie.staffeln ?? []).flatMap((st) => (['nummer', 'laufend'] as const).map((art) => treffer(st, art, tage)))
  const meiste = Math.max(...paarungen.map((p) => p.size))
  if (meiste < 2) return new Map()
  const beste = paarungen.filter((p) => p.size === meiste)
  const bild = (p: Map<number, Stempel>) => JSON.stringify([...p].sort(([a], [b]) => a - b))
  return beste.every((p) => bild(p) === bild(beste[0]!)) ? beste[0]! : new Map()
}

/** Die neue Zeit der kommenden Folgen: Die zwei jüngsten Stempeltage sind sich einig und weichen beide von `bisher` ab. */
function neueRegelzeit(stempel: Map<number, Stempel>, bisher: string, nach: string): Stempel | undefined {
  const jeTag = new Map<string, Stempel>()
  /* Nach Tag, am selben Tag nach Nummer: die höchste Folge des Tages gilt. */
  const geordnet = [...stempel].sort(([a, x], [b, y]) => x.datum.localeCompare(y.datum) || a - b)
  for (const [, s] of geordnet) if (s.datum > nach) jeTag.set(s.datum, s)
  const [vorletzter, letzter] = [...jeTag.values()].slice(-2)
  if (!vorletzter || !letzter || anders(vorletzter.zeit, letzter.zeit)) return undefined
  return anders(letzter.zeit, bisher) && anders(vorletzter.zeit, bisher) ? letzter : undefined
}

/** Die Serienseite, deren Katalog die Zeit nennt, in `sources` und (nach `quellenPflegen`) in `quellen`; eine andere Schreibweise derselben Serie genügt. */
function belegeMitSerienseite(release: Release, serie: CrSerie): void {
  if (release.sources.some((u) => kennungAusPfad(u) === kennungAusPfad(serie.url))) return
  release.sources = [...release.sources, serie.url]
  if (!release.quellen) return
  const seite = { url: serie.url, name: quellenName(serie.url), gesehenAm: serie.geprueftAm, stand: 'aktuell' as const }
  release.quellen = [...release.quellen.filter((q) => q.url !== serie.url), seite]
}

/** Setzt `time` und `zeiten` eines Handtermins nach dem Katalog; gibt die Zahl der Folgen mit neuer Uhrzeit zurück. */
export function setzeHandZeit(release: Release, serie: CrSerie): number {
  const s: Schedule = release.schedule
  if (!s.time || s.timeEstimated || release.sprache) return 0
  const events = expandEvents(release).filter((e) => e.episode !== undefined)
  const stempel = new Map([...stempelJeFolge(serie, events)].filter(([, t]) => !inUmstellungswoche(t.datum)))
  if (!stempel.size) return 0
  const neu = neueRegelzeit(stempel, s.time, s.timeSighting?.date ?? '')
  const regel = neu?.zeit ?? s.time
  const juengster = [...stempel.values()].map((t) => t.datum).sort().at(-1)!
  const zeiten: Record<number, string> = { ...s.zeiten }
  let geaendert = 0
  for (const e of events) {
    const nr = e.episode!
    const bisher = s.zeiten?.[nr] ?? s.time
    const eigen = stempel.get(nr)
    const soll = eigen ? (anders(eigen.zeit, bisher) ? eigen.zeit : bisher) : e.date > juengster && !s.zeiten?.[nr] ? regel : bisher
    if (soll !== bisher) geaendert++
    if (soll === regel) delete zeiten[nr]
    else zeiten[nr] = soll
  }
  if (!geaendert) return 0
  belegeMitSerienseite(release, serie)
  s.time = regel
  if (Object.keys(zeiten).length) s.zeiten = zeiten
  else delete s.zeiten
  /* Die Sichtung belegte die alte Zeit; die neue steht auf zwei jüngeren Stempeln. */
  if (neu) delete s.timeSighting
  return geaendert
}
