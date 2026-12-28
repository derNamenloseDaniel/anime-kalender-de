import type { Release, Title } from '../../shared/types.ts'
import type { TvSendung } from '../fetch-tv-programm.ts'
import { releasesAusTvProgramm, type WikiListen } from './tv-termine.ts'

type Folge = { nr: number; tag: string; zeit?: string }

const gleicherSender = (a: string | undefined, b: string | undefined): boolean => (a ?? '').toLowerCase() === (b ?? '').toLowerCase()

/** Derselbe Artikel steht mit und ohne Titel in der Adresse (`/news/1088255/`, `/news/1088255/tv-guide-52-2026/`). */
const artikel = (url: string): string => /\/news\/\d+\//.exec(url)?.[0] ?? url

/** Die belegten Folgen eines gebildeten Termins mit Tag und Uhrzeit, in Sendereihenfolge: Eine Wiederholung kommt nach dem Durchlauf und passt dann nicht mehr hinein. */
const folgenVon = (r: Release | undefined): Folge[] =>
  Object.entries(r?.schedule.observed ?? {}).map(([n, tag]) => ({ nr: Number(n), tag, zeit: r!.schedule.zeiten?.[Number(n)] ?? r!.schedule.time })).sort((a, b) => a.tag.localeCompare(b.tag) || a.nr - b.nr)

/**
 * Nur die Sichtungen ab dem Start des Handtermins auswerten: Frühere Sendungen desselben Titels (One Piece: Wa-No-Kuni-Folgen
 * im September, nicht in der Folgenliste des Bereichs) hielten sonst die Nummern der Wiederholung ab Folge 780 zurück (26.11.2026),
 * und eine Folge, die schon einmal lief (Dragon Ball DAIMA), stünde nur mit ihrem ersten Tag da (28.12.2026). Am Starttag zählt erst, was höchstens
 * `VORLAUF_MINUTEN` vor dem angekündigten Beginn läuft: Am Morgen wiederholt der Sender die Nacht davor.
 */
const VORLAUF_MINUTEN = 60
function schattenAbStart(hand: Release, start: string, sendungen: TvSendung[], titles: Map<number, Title>, wiki: WikiListen): Release | undefined {
  const zeit = hand.schedule.time ?? hand.schedule.zeiten?.[hand.schedule.firstEpisodeNumber ?? 1] ?? '00:00'
  const beginn = Date.parse(`${start}T${zeit}Z`) - VORLAUF_MINUTEN * 60_000
  const ab = sendungen.filter((s) => hand.titleId === s.titleId && gleicherSender(s.sender, hand.sender) && Date.parse(`${s.start.slice(0, 16)}Z`) >= beginn)
  return releasesAusTvProgramm(ab, titles, [], wiki, true).find((r) => r.folgenBelegt)
}

/** Ein Handtermin, der nur die gemeldeten Folgen nennt (`episodeCountNurGesichtet`, mehr als eine), wächst mit den Sichtungen; sonst endet er mit seiner Folgenzahl. */
const waechst = (s: Release['schedule']): boolean => !!s.episodeCountNurGesichtet && (s.episodeCount ?? 0) > 1

/** Passt der Tag zwischen die Nachbarfolgen? Eine spätere Wiederholung derselben Folge gehört nicht in diesen Durchlauf. */
const inReihe = (observed: Record<number, string>, { nr, tag }: Folge): boolean =>
  Object.entries(observed).every(([n, d]) => (Number(n) < nr ? d <= tag : d >= tag))

/** Übernimmt Tage und Uhrzeiten der gesichteten Folgen; gibt die Sendetage zurück, die etwas beigetragen haben. */
function uebernehme(hand: Release, gesichtet: Folge[]): Set<string> {
  const s = hand.schedule
  const erste = s.firstEpisodeNumber ?? 1
  const letzte = waechst(s) ? Infinity : erste + (s.episodeCount ?? 0) - 1
  const observed = { ...s.observed }
  const zeiten = { ...s.zeiten }
  const beitrag = new Set<string>()
  for (const f of gesichtet) {
    if (f.tag < s.firstEpisodeDate || f.nr < erste || f.nr > letzte || (observed[f.nr] ?? f.tag) !== f.tag || !inReihe(observed, f)) continue
    if (!observed[f.nr]) beitrag.add(f.tag)
    observed[f.nr] = f.tag
    if (!f.zeit || zeiten[f.nr] || f.zeit === s.time) continue
    zeiten[f.nr] = f.zeit
    beitrag.add(f.tag)
  }
  if (!beitrag.size) return beitrag
  s.observed = observed
  if (Object.keys(zeiten).length) s.zeiten = zeiten
  if (waechst(s)) s.episodeCount = Math.max(...Object.keys(observed).map(Number)) - erste + 1
  return beitrag
}

/**
 * **Ein von Hand gepflegter TV-Termin bekommt Tage und Uhrzeiten seiner gesichteten Folgen** (08.11.2026, Yaiba; Uhrzeiten seit 28.12.2026).
 *
 * Der Handtermin ersetzt die Sichtungen ab seinem Start, also trug er weder `observed` noch `folgenBelegt` —
 * und die Joyn-Pille (`13-1-anreichern`, Abruffenster) blieb ohne Folgen. Hier läuft dieselbe Auswertung, die sonst den
 * Auto-Termin baut (Nummern nur über eine Folgenliste oder den TV-Guide, für jede Sichtung), ohne Handtermine als Sperre.
 *
 * **Was von Hand steht, bleibt:** jeder Tag in `observed` und jede Uhrzeit in `zeiten` (beide gelten genau einer Folge; dorthin gehört auch eine
 * jüngere Berichtigung). `time` gilt der ganzen Reihe und stammt aus der Ankündigung Wochen vorher: Nennt das Programm der Woche für eine Folge
 * eine andere Uhrzeit, gilt für diese Folge das Programm (Black Clover: angekündigt 16:50, am 28.12.2026 um 16:45).
 */
export function belegeHandTermine(releases: Release[], sendungen: TvSendung[], titles: Map<number, Title>, wiki: WikiListen): number {
  const schatten = releasesAusTvProgramm(sendungen, titles, [], wiki, true).filter((r) => r.folgenBelegt)
  let belegt = 0
  for (const hand of releases) {
    const start = hand.schedule.firstEpisodeDate
    if (hand.platform !== 'tv' || hand.slug.startsWith('auto-') || !start) continue
    const ohneEigene = !Object.keys(hand.schedule.observed ?? {}).length
    const gleich =
      schattenAbStart(hand, start, sendungen, titles, wiki) ??
      schatten.find((s) => s.titleId === hand.titleId && gleicherSender(s.sender, hand.sender))
    const beitrag = uebernehme(hand, folgenVon(gleich))
    if (!beitrag.size) continue
    if (ohneEigene) hand.folgenBelegt = true
    const guides = sendungen.filter((s) => s.quelle && s.titleId === hand.titleId && gleicherSender(s.sender, hand.sender) && beitrag.has(s.start.slice(0, 10)))
    const genannt = new Set(hand.sources.map(artikel))
    hand.sources = [...hand.sources, ...new Set(guides.map((s) => s.quelle!).filter((q) => !genannt.has(artikel(q))))]
    belegt++
  }
  return belegt
}
