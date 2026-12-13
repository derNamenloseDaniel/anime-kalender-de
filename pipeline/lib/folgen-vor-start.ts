/**
 * **Folgen vor dem ersten Termin ohne Beleg** (The Mighty Nein, 26.11.2026): Beginnt der früheste Termin eines Titels hinter Folge 1 und liegt
 * er innerhalb der Folgenzahl des Titels, müssen die Folgen davor belegt sein (Handbeleg `dubRanges`, `antwort-davor.ts`; oder eine
 * abgeschlossene deutsche Ausstrahlung, `ausstrahlungBelegtFolgen`). Sonst weiß der Kasten nicht, ob sie erschienen sind, und zählt 0.
 */
import type { Release, Title } from '../../shared/types.ts'
import { folgenDavor } from '../../web/src/components/detail/antwort-davor.ts'
import { belegendeStreams, vereinteFolgen } from '../../web/src/components/detail/antwort-berechnen.ts'

export type DavorOhneBeleg = { titleId: number; titel: string; fehlen: number[] }

/**
 * **Eine abgeschlossene deutsche Ausstrahlung belegt alle Folgen des Titels** (Yuna & Stitch Staffel 3, Titel 8964, 12.12.2026): Der einzige Termin
 * sind drei Fernsehsendungen der Folgen 27–29 am 27.09.2026; aniSearch führt die deutsche Fassung der Staffel als „synchronisiert,
 * abgeschlossen, 17.06.–26.07.2013, The Walt Disney Company“, mit deutschen Titeln für alle 29 Folgen. Die Folgen 1–26 liefen damit lange vor dem
 * Termin; ohne diese Regel stellte der Bestandsbau den Titel zurück. Gilt nur mit Anfangs- und Endtag, Synchro-Marke, ohne `teil` (abgebrochener
 * Dub) und nur, wenn der Endtag vor `heute` liegt: eine laufende oder künftige Ausgabe belegt nichts. Eine Fremdangabe („laut aniSearch“), kein
 * Anbieter-Handbeleg; sie füllt nur die Folgen vor dem ersten Termin und ändert die Zählung im Kasten nicht (der sagt bei Synchro-Marke „Alle N Folgen“).
 */
export function ausstrahlungBelegtFolgen(title: Pick<Title, 'deErstausgabe'>, heute: string, gesamt: number | undefined): Set<number> {
  const e = title.deErstausgabe
  if (!e?.synchro || e.teil || !e.von || !e.bis || e.bis >= heute) return new Set()
  return new Set(Array.from({ length: gesamt ?? 0 }, (_, i) => i + 1))
}

export function davorOhneBeleg(titel: Title[], releases: Release[], heute: string, mitAusstrahlung = true): DavorOhneBeleg[] {
  const jeTitel = new Map<number, Release[]>()
  for (const r of releases) jeTitel.set(r.titleId, [...(jeTitel.get(r.titleId) ?? []), r])
  return titel.flatMap((t): DavorOhneBeleg[] => {
    const rs = (jeTitel.get(t.id) ?? []).filter((r) => !r.widerlegt)
    const davor = folgenDavor(rs, t.episodes)
    if (!davor.length) return []
    const belegt = new Set([...vereinteFolgen(t, belegendeStreams(t, heute).belegen, t.episodes), ...(mitAusstrahlung ? ausstrahlungBelegtFolgen(t, heute, t.episodes) : [])])
    const fehlen = davor.filter((nr) => !belegt.has(nr))
    return fehlen.length ? [{ titleId: t.id, titel: t.titleEn ?? t.titleDe ?? String(t.id), fehlen }] : []
  })
}

/** Die Titel, die nur wegen `ausstrahlungBelegtFolgen` nicht gemeldet werden: Reichweite der Fremdangabe, der Bestandswächter nennt sie als Warnung (Prüfer 6686). */
export function durchAusstrahlungFreigegeben(titel: Title[], releases: Release[], heute: string): DavorOhneBeleg[] {
  const bleiben = new Set(davorOhneBeleg(titel, releases, heute).map((f) => f.titleId))
  return davorOhneBeleg(titel, releases, heute, false).filter((f) => !bleiben.has(f.titleId))
}
