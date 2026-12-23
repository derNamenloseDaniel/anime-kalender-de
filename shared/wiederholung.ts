/**
 * **Belegt ein Anbieter die Folgen dieses Titels auf Deutsch?** Eine Belegregel für den Antwortkasten (`antwort-wiederholung.ts`) und die
 * Kennzeichen am Termin (`Staffelstart`, `Staffelfinale`): Nur ein Weg mit deutschem Ja **und** Folgenbereichen belegt etwas.
 */
import { dubAbdeckung } from './dub-grenze.ts'
import { expandEvents } from './logic.ts'
import { frueherDeutscheErstausgabe } from './tv-signale.ts'
import type { Release, ReleaseEvent, StreamLink, Title } from './types.ts'

const mitBereichen = (title: Pick<Title, 'streams'>): StreamLink[] => (title.streams ?? []).filter((s) => s.dub === true && s.dubRanges?.length) // dub-lesart: irgendwie – nur Wege mit Folgenbereichen belegen

/** Die Wege, die alle `gesamt` Folgen mit Bereichen auf Deutsch belegen. */
export function komplettBelegteWege(title: Pick<Title, 'streams'>, gesamt: number | undefined): StreamLink[] {
  return mitBereichen(title).filter((s) => gesamt && dubAbdeckung(s.dubRanges, gesamt).vollstaendig)
}

/** Deutsch belegt in diesem Weg genau die Folge `folge`. */
const fuehrtFolge = (s: StreamLink, folge: number): boolean => (s.dubRanges ?? []).some((b) => b.dub && b.from <= folge && folge <= b.to)

/** Der späteste Tag, den der Release kennt: Termine, Ende und Beobachtungen (ein Katalog-Stapel trägt seine Nachzügler nur dort). */
const letzterTag = (r: Release): string =>
  [r.schedule.lastEpisodeDate, ...Object.values(r.schedule.observed ?? {}), ...expandEvents(r).map((e) => e.date)].reduce<string>((a, d) => (d && d > a ? d : a), '')

/**
 * Hatte `s` die Folge **vor** `tag`? Hat der Anbieter eigene Termine, müssen alle davor liegen (ein gleichzeitiger Wochentakt ist keine
 * Wiederholung). Sonst trägt der Abrufstand des Weges oder eine über ein Jahr alte deutsche Erstausgabe den Tag; fehlt beides: keine Aussage.
 */
function hatteVorher(s: StreamLink, tag: string, title: Title, releases: Release[]): boolean {
  const eigene = releases.filter((r) => r.platform === s.platform && r.releaseType !== 'disc' && !r.widerlegt)
  if (eigene.length) return eigene.every((r) => letzterTag(r) < tag)
  const stand = s.dubBeleg?.split('@')[1]
  return Boolean(stand && stand < tag) || frueherDeutscheErstausgabe(title, tag, 365)
}

/**
 * Führt ein Anbieter außer `e.platform` diese Folge schon vor dem Termin mit Folgenbereichen belegt auf Deutsch? Dann ist der Termin weder
 * Staffelstart noch Staffelfinale, sondern „Neu bei {Anbieter}“. `releases`: die des Titels.
 */
export function istFrueherBelegt(e: Pick<ReleaseEvent, 'date' | 'platform' | 'episode'>, title: Title, releases: Release[]): boolean {
  const folge = e.episode
  return !!folge && mitBereichen(title).some((s) => s.platform !== e.platform && fuehrtFolge(s, folge) && hatteVorher(s, e.date, title, releases))
}

/**
 * Eine nur angenommene Folgenzahl („≈11“) ist belegt, wenn ein anderer Anbieter vor dem Start genau die Folgen 1 bis N der Staffel führt und
 * N die Folgenzahl des Titels ist. Löscht die Annahme am Release und liefert die Kennungen.
 */
export function loeseFolgenzahlBeiWiederholung(releases: Release[], titles: ReadonlyMap<number, Title>): string[] {
  const geloest: string[] = []
  for (const r of releases) {
    const s = r.schedule
    const title = titles.get(r.titleId)
    const zahl = s.episodeCount
    if (!s.episodeCountAssumed || !title || !zahl || zahl !== title.episodes || (s.firstEpisodeNumber ?? 1) !== 1) continue
    const desTitels = releases.filter((x) => x.titleId === r.titleId)
    const belegt = komplettBelegteWege(title, zahl).some(
      (w) => Math.max(...w.dubRanges!.filter((b) => b.dub).map((b) => b.to)) === zahl && hatteVorher(w, s.firstEpisodeDate, title, desTitels),
    )
    if (!belegt) continue
    delete s.episodeCountAssumed
    delete s.episodeCountSource
    geloest.push(r.slug)
  }
  return geloest
}
