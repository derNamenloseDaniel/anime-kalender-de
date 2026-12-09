import { formatDate } from '@shared/time.ts'
import type { Release, Title } from '@shared/types.ts'
import { erstausgabeIstDiscWeg } from '@shared/verlag-anbieter.ts'
import { belegteBereiche, ungefaehr } from './antwort-regeln.ts'

/**
 * **Stream kommt erst, die Disc ist schon deutsch** (Daniel, 09.12.2026, Banana Fish: „im stream ab <datum> -- auf disc bereits auf
 * de erhältlich“). Über „Anbieter, Sprache offen“ war nicht zu sehen, dass die Blu-ray mit deutscher Fassung seit August im Laden liegt.
 * Die Überschrift nennt dann beides; ohne künftigen Stream-Termin oder ohne Beleg für die Disc bleibt sie, wie sie war.
 */
export function streamAbDiscDeutsch(title: Title, releases: Release[], today: string, T: (k: string, v?: Record<string, string | number>) => string): string | undefined {
  const start = naechsterStreamStart(releases, today)
  if (!start || !discSchonDeutsch(title, today, releases)) return undefined
  return T('antwort.streamAbDiscDeutsch', { datum: ungefaehr(formatDate(start.schedule!.firstEpisodeDate!), start.schedule?.estimated) })
}

/** Der früheste künftige Stream-Termin; TV, Kino, Disc und Termine, deren Quelle nur Originalton nennt oder die nur erwartet sind, zählen nicht. */
export function naechsterStreamStart(releases: Release[], today: string): Release | undefined {
  return releases
    .filter((r) => r.releaseType !== 'disc' && !['disc', 'tv', 'kino'].includes(r.platform) && r.sprache !== 'omu' && r.sprache !== 'erwartet')
    .filter((r) => (r.schedule?.firstEpisodeDate ?? '') > today)
    .sort((a, b) => a.schedule!.firstEpisodeDate!.localeCompare(b.schedule!.firstEpisodeDate!))[0]
}

/**
 * Liegt die deutsche Fassung auf Disc schon vor? Belegt durch die aniSearch-Erstausgabe mit Marke „Synchronisiert“ bei einem Disc-Verlag
 * (erschienen, nicht erst angekündigt) oder durch einen Kaufweg mit deutscher Folgenspanne, dessen Disc-Termin (gleiche Adresse) nicht in
 * der Zukunft liegt — eine Vorbestellung ist noch nicht „schon auf Deutsch“ (Prüfer, PR 6377).
 */
export function discSchonDeutsch(title: Title, today: string, releases: Release[] = []): boolean {
  const e = title.deErstausgabe
  const erstausgabe = Boolean(e?.synchro && erstausgabeIstDiscWeg(e) && (!e.von || e.von <= today))
  const kuenftig = (url: string) => releases.some((r) => r.releaseType === 'disc' && (r.buyUrl === url || r.platformUrl === url) && (r.schedule?.firstEpisodeDate ?? '') > today)
  return erstausgabe || (title.watchLinks ?? []).some((w) => w.kind === 'buy' && belegteBereiche(w).some((r) => r.dub) && !kuenftig(w.url))
}
