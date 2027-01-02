/**
 * **Ein Tag, den nur überholte Quellen trugen, gilt nicht weiter als belegt** (02.01.2027, Gods’ Games We Play: gezeigt 01.12.2026, die einzige Quelle nennt den 31.12.2027).
 * Nennt jede Quelle eines Termins nach unseren Daten einen anderen Tag, trägt er „≈“. Folge 1 am Termin ist ein eigener Beleg. Alle Arten außer Fernsehen (`tagAussage`).
 * Dieselbe Frage stellt die Bestandsprüfung `check-termin-nur-ueberholt-bestand.ts`; kein Tag wird mit heute verglichen.
 */
import type { Release } from '../../shared/types.ts'
import { tagAussage } from '../../shared/quelle-tag.ts'

/** Nennen alle Quellen des Termins einen anderen Tag? Eine Quelle ohne bekannten Tag lässt es offen. */
export function nurUeberholt(r: Pick<Release, 'platform' | 'schedule' | 'sources' | 'quellen'>): boolean {
  const tag = r.schedule.firstEpisodeDate
  if (!tag || !r.sources.length || r.schedule.observed?.[1] === tag) return false
  const je = new Map((r.quellen ?? []).map((q) => [q.url, q]))
  return r.sources.every((url) => tagAussage(r.platform, je.get(url) ?? {}, tag) === 'anderer')
}

/** Setzt „≈“ an diesen Terminen und gibt zurück, welche es neu bekamen. */
export function nurUeberholteKennzeichnen(releases: Release[]): string[] {
  const neu = releases.filter((r) => !r.schedule.estimated && nurUeberholt(r))
  for (const r of neu) r.schedule = { ...r.schedule, estimated: true }
  return neu.map((r) => `${r.name} (${r.schedule.firstEpisodeDate})`)
}
