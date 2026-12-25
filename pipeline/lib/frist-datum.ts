/**
 * **„Noch bis zum 4. Januar 2027“ nennt ein Ende, keinen Start** (25.12.2026, Anime2You 1088709: zehn Ghibli-Filme in zwei Prime-Kanälen). Der Tag galt als
 * Termin der Meldung, stand als Start am 04.01.2027 auf der Liste der fehlenden Termine und hätte bei einem Artikel zu nur einem Film ein Release ergeben.
 */
const MONATE = ['januar', 'februar', 'märz', 'april', 'mai', 'juni', 'juli', 'august', 'september', 'oktober', 'november', 'dezember']
const FRIST = /\bbis(?:\s+(?:zum|einschließlich|inklusive|spätestens))*\s+(\d{1,2})\.\s*(\p{L}+)/giu

/** Steht der Tag im Artikeltext nur als Ende („bis zum 4. Januar“, „vom 21. bis 27. Dezember“)? `context` ist der Text rund um die Fundstelle. */
export function istFristTag(d: { iso?: string; context?: string }): boolean {
  if (!d.iso) return false
  const [, monat, tag] = d.iso.split('-').map(Number)
  return [...(d.context ?? '').matchAll(FRIST)].some((m) => Number(m[1]) === tag && MONATE.indexOf(m[2]!.toLowerCase()) + 1 === monat)
}
