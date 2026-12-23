/**
 * **Eine Erstausgabe in der Zukunft ist keine, wenn es die deutsche Fassung schon gibt** (23.12.2026). aniSearch führt je Ausgabe einen Block; steht dort
 * nur eine kommende Blu-ray, nahm der Bau ihren Tag als erste deutsche Veröffentlichung. „Eris auf Goblinjagd“ läuft seit 2022 bei Crunchyroll auf
 * Deutsch und stand trotzdem unter „Demnächst, ab 05.02.2027“. Sieben Titel betraf das. Die Disc selbst bleibt Termin, nur die Aussage „erstmals“ fällt;
 * ein früheres Datum wird nicht geraten.
 */
import { loadDubChecks, type DubCheck } from '../lib/dub-confirmed.ts'
import { log } from '../lib/util.ts'
import { todayIso } from '../../shared/time.ts'
import type { Title } from '../../shared/types.ts'

/** Ein Weg, dessen deutsche Folgen für diesen Titel gemessen sind. `dub: true` ohne Folgenbereich kann geerbt oder nur angekündigt sein. */
const nenntDeutscheFolgen = (s: Title['streams'][number]): boolean => s.dub === true && !s.dubAbgeleitet && (s.dubRanges ?? []).some((r) => r.dub)

/** Nimmt den künftigen Tag samt Verlag aus `deErstausgabe` von Titeln, deren deutsche Fassung am Weg oder per Handbeleg gemessen ist; liefert die Kennungen. */
export function streicheKuenftigeErstausgabe(titles: Iterable<Title>, checks: readonly DubCheck[], heute: string): number[] {
  const handJa = new Set(checks.filter((c) => c.dub === true && c.available !== false).map((c) => c.anilistId)) // dub-lesart: handbeleg – gemessenes Ja des Belegs, nicht abgeleitet
  const gestrichen: number[] = []
  for (const t of titles) {
    const von = t.deErstausgabe?.von
    if (!von || von <= heute) continue
    if (!handJa.has(t.id) && !t.streams.some(nenntDeutscheFolgen)) continue
    /* Tag, Ende, Zeitraum und Verlag gehören zu der kommenden Ausgabe; `synchro` und `teil` sagen etwas über die Fassung (Belegstärke zählt `synchro`). */
    const { von: _v, bis: _b, zeitraum: _z, publisher: _p, ...fassung } = t.deErstausgabe!
    t.deErstausgabe = fassung
    gestrichen.push(t.id)
  }
  return gestrichen
}

/** Der Aufruf im Bau: liest die Handbelege und nennt jeden Streich im Protokoll. */
export function streicheKuenftigeErstausgabeImBau(titles: Iterable<Title>): number {
  const gestrichen = streicheKuenftigeErstausgabe(titles, loadDubChecks(), todayIso())
  if (gestrichen.length) log(`${gestrichen.length} künftige Erstausgabe(n) gestrichen, die deutsche Fassung gibt es schon: ${gestrichen.join(', ')}`)
  return gestrichen.length
}
