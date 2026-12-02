import { addDays } from '../../shared/time.ts'
import type { NewsEintrag } from '../../shared/types.ts'
import { ankuendigungFrisch, synchroOhneTagGilt } from '../../shared/ankuendigung.ts'
import { traegtOffizielle } from '../../shared/news-typen.ts'

/** So lange gelten Folgen- und Termin-Meldungen einer laufenden Serie als Vorgeschichte, die die Obergrenze nicht kappt. */
const LAUFEND_TAGE = 56
/** Auch mit Ausnahme wächst die Datei nicht darüber (ohne offizielle Meldungen); `news.json` lädt jede Seite (16.10.2026: 434 Einträge, 61 KB gzip). */
export const GESAMT_HOECHSTENS = 440

/** Trägt der Eintrag Folgen, Verspätungen oder Nachreichungen der letzten acht Wochen? */
const laufendeSerie = (e: NewsEintrag, heute: string): boolean =>
  e.am >= addDays(heute, -LAUFEND_TAGE) && e.meldungen.some((m) => m.art === 'folgen' || m.art === 'verspaetet' || m.art === 'nachgereicht' || m.art === 'takt')

/** Trägt der Eintrag eine Ankündigung aus `data/ankuendigungen.yaml` (Synchro angekündigt oder offen), die noch gilt (60 Tage nach Start, `ankuendigungFrisch`)? Sie fällt nicht an der Obergrenze: der Rand läge sonst bei jedem neuen Eintrag eine Meldung weiter vorn (Rayearth und fünf Meldungen mit offener Synchro, 26.10.2026). */
const frischeAnkuendigung = (e: NewsEintrag, heute: string): boolean =>
  e.meldungen.some((m) => m.omu !== undefined && m.datum !== undefined && ankuendigungFrisch(m.datum, heute))

/**
 * Bleibt der Eintrag an Platz `i` der nach Tag sortierten Liste? Die ersten `hoechstens` immer, offizielle Meldungen immer,
 * laufende Serien und frische Ankündigungen bis Platz `GESAMT_HOECHSTENS` — sonst fällt bei einer Serie mit Pause die Meldung vor der Pause heraus
 * (Re:ZERO Staffel 4: „Folgen 12–13 am 09.09." war am 16.10.2026 weg, 401 Einträge).
 */
export function behalteEintrag(e: NewsEintrag, i: number, heute: string, hoechstens: number): boolean {
  if (i < hoechstens || traegtOffizielle(e)) return true
  return i < GESAMT_HOECHSTENS && (laufendeSerie(e, heute) || frischeAnkuendigung(e, heute))
}

/**
 * Die nach Tag sortierten Einträge nach `behalteEintrag` gekappt; danach bekommen Synchro-Ankündigungen ohne Tag (`synchroOhneTagGilt`) die freien
 * Plätze bis `GESAMT_HOECHSTENS`. Sie stehen am Tag ihrer Quelle und damit hinten (Petals of Reincarnation, 02.08.2026: Platz 706 von 708 am
 * 02.12.2026), gelten aber bis zum Ende ihres Zeitraums. Sie kommen nur dazu, keine andere Meldung fällt ihretwegen heraus.
 */
export function kappeNews(sortiert: NewsEintrag[], heute: string, hoechstens: number): NewsEintrag[] {
  const bleibt = sortiert.map((e, i) => behalteEintrag(e, i, heute, hoechstens))
  let frei = GESAMT_HOECHSTENS - bleibt.filter(Boolean).length
  return sortiert.filter((e, i) => bleibt[i] || (e.meldungen.some((m) => synchroOhneTagGilt(m, e.am, heute)) && frei-- > 0))
}
