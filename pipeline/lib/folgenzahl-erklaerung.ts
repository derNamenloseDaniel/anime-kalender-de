import type { Release, Title } from '../../shared/types.ts'

/** Folgenzahl und Format eines Titels aus demselben Franchise (Kontext der Regel `folgenzahl-widerspruch`). */
export interface FranchiseTeil { format?: string; episodes?: number; hatBanner?: boolean; jahr?: number }

/** Alle Teile je Franchise-Kennung aus `titles.json`, damit die Regel ohne Titelliste auskommt. */
export function franchiseTeile(titel: Title[]): Map<number, (FranchiseTeil & { id: number })[]> {
  const je = new Map<number, (FranchiseTeil & { id: number })[]>()
  for (const t of titel) {
    const k = t.franchiseId ?? t.id
    const liste = je.get(k) ?? []
    liste.push({ id: t.id, format: t.format, episodes: t.episodes, hatBanner: Boolean(t.bannerImage), jahr: t.jpYear })
    je.set(k, liste)
  }
  return je
}

/** Summen aus höchstens `max` Zahlen der Liste. */
function teilsummen(zahlen: number[], max: number): Set<number> {
  const aus = new Set<number>()
  const geh = (von: number, anzahl: number, summe: number): void => {
    if (anzahl > 0) aus.add(summe)
    if (anzahl === max) return
    for (let i = von; i < zahlen.length; i++) geh(i + 1, anzahl + 1, summe + zahlen[i])
  }
  geh(0, 0, 0)
  return aus
}

/** Abstand in Jahren, ab dem ein späterer Serien-Teil als Neuverfilmung (Remake) gilt, nicht als Fortsetzung (Cat’s Eye 1983 gegen 2025). */
const REMAKE_ABSTAND = 15

/**
 * Zu Recht größer als `episodes` (17.11.2026, erweitert 05.12.2026): Die Anbieterzahl führt die Serie des Anbieters, und die umfasst mehr als diesen
 * AniList-Eintrag — entweder alle Serien-Staffeln des Franchise (Gantz 13 + 13), Titel plus ein, zwei Zugaben (OVA/Special; Wolf’s Rain 26 + OVA 4)
 * oder Titel plus ein, zwei Filme desselben Franchise, die die Liste als „Folge“ mitführt (Overlord Movies 1, Liste 2). Filme zählen nur als Zugabe,
 * nie als Serie, und höchstens zwei zusammen mit OVA/Special, damit die Summe nicht zufällig trifft. Ein Serien-Teil mehr als `REMAKE_ABSTAND` Jahre
 * nach dem Titel ist eine Neuverfilmung und fehlt in der Serien-Summe: Cat’s Eye 36 + zweite Serie 37 = 73, das Remake von 2025 steht nicht in der Liste.
 */
function ausFranchise(t: Title, wert: number, teile: FranchiseTeil[]): boolean {
  const n = t.episodes ?? 0
  const serien = teile.filter((x) => x.format === 'TV' || x.format === 'ONA')
  const summe = (l: FranchiseTeil[]): number => l.reduce((s, x) => s + (x.episodes ?? 0), 0)
  const remake = (x: FranchiseTeil): boolean => (x.jahr ?? -Infinity) - (t.jpYear ?? Infinity) >= REMAKE_ABSTAND
  const zugaben = teile.filter((x) => x.format === 'OVA' || x.format === 'SPECIAL' || x.format === 'MOVIE').map((x) => x.episodes ?? 0)
  return wert - n === summe(serien) || wert - n === summe(serien.filter((x) => !remake(x))) || teilsummen(zugaben, 2).has(wert - n)
}

/**
 * Grund, warum jede Zahl über `episodes` zu Recht besteht, sonst `undefined`. `nur-gesichtet`: nur mitgezählte Sendetermine, keine Gesamtzahl
 * (`episodeCountNurGesichtet`, Super Wings, Yashahime). `anbieter-franchise`: siehe `ausFranchise`; gilt auch für die Länge der Folgenliste.
 */
export function folgenzahlAusnahme(t: Title, releases: Release[], listenLaenge: number, teile: FranchiseTeil[]): string | undefined {
  const n = t.episodes ?? 0
  const rel = releases.filter((r) => r.releaseType !== 'disc' && (r.schedule?.episodeCount ?? 0) > n)
  const sichtung = rel.filter((r) => r.schedule?.episodeCountNurGesichtet)
  const werte = [...rel.filter((r) => !r.schedule?.episodeCountNurGesichtet).map((r) => r.schedule!.episodeCount!), ...(listenLaenge > n ? [listenLaenge] : [])]
  if (werte.length === 0) return sichtung.length ? 'nur-gesichtet' : undefined
  return werte.every((w) => ausFranchise(t, w, teile)) ? 'anbieter-franchise' : undefined
}
