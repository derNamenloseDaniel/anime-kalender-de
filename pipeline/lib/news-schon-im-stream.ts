/**
 * **„Nach 20 Jahren endlich im Stream“ nur, wenn der Titel vorher nirgends auf Deutsch im Stream lief** (28.12.2026: Naruto Shippuden, seit August bei
 * Disney+, dazu Netflix und Prime Video; 38 von 47 Meldungen). `neuJahre()` kennt nur Alter und Disc-Datum. Hier zählt, was vor der Meldung belegt war:
 * das Gedächtnis der Anbieter (`NewsHistorie.anbieter`, altert nicht) und ein früherer Start in unseren Terminen. Kauf und Leihe sind auch Stream
 * (Daniel, 03.11.2026, Angel's Egg). Der Satz fällt dann weg, an seine Stelle tritt nichts Neues.
 */
import type { NewsEintrag, NewsMeldung } from '../../shared/news-typen.ts'
import { PLATFORMS, type PlatformId, type Release } from '../../shared/types.ts'
import { addDays } from '../../shared/time.ts'
import { nurAngekuendigt, type NewsHistorie } from './news.ts'

/** Beim ersten Bau eingetragen: Der Anbieter führte die Synchro schon, der Tag ist unbekannt. */
const ALTBESTAND = '0000-00-00'
const KEIN_STREAM: ReadonlySet<PlatformId> = new Set<PlatformId>(['disc', 'kino', 'tv'])
const STREAMS = (Object.keys(PLATFORMS) as PlatformId[]).filter((p) => !KEIN_STREAM.has(p))

type Gedaechtnis = Pick<NewsHistorie, 'anbieter' | 'felder'>

const nachTitel = (releases: readonly Release[]): Map<number, Release[]> => {
  const je = new Map<number, Release[]>()
  for (const r of releases) if (!KEIN_STREAM.has(r.platform)) je.set(r.titleId, [...(je.get(r.titleId) ?? []), r])
  return je
}

/** Ein belegter deutscher Start vor `tag`, der nicht der gemeldete Termin selbst ist. */
const liefVor = (r: Release, m: NewsMeldung, tag: string): boolean =>
  r.slug !== m.release && !r.widerlegt && !r.sprache && !r.schedule.estimated && r.schedule.firstEpisodeDate < tag

/**
 * Lief der Titel vor der angekündigten Meldung schon auf Deutsch im Stream? Ein Anbieter, den erst die Ankündigung selbst ins Gedächtnis brachte
 * (kein Termin dort liegt vor dem Tag der Meldung: Trinity Blood und Peter Pan, Aniverse-Vorschau vom 21.11.2026), zählt nicht.
 */
export function schonImStream(historie: Gedaechtnis, releases: readonly Release[]): (e: Pick<NewsEintrag, 'am' | 'titelId'>, m: NewsMeldung) => boolean {
  const jeTitel = nachTitel(releases)
  return (e, m) => {
    if (m.art !== 'angekuendigt') return false
    const id = m.teilId ?? e.titelId
    const termine = jeTitel.get(id) ?? []
    if (termine.some((r) => liefVor(r, m, m.datum ?? e.am))) return true
    return STREAMS.some((p) => {
      const seit = historie.anbieter?.[`${id}:${p}`]
      return seit !== undefined && seit < e.am && (seit === ALTBESTAND || !nurAngekuendigt(termine, id, p, addDays(e.am.slice(0, 10), -1)))
    })
  }
}

/**
 * Nimmt den Meldungen den Satz „Nach N Jahren endlich …“, die ihn zu Unrecht tragen, auch den schon ausgelieferten: Er war an ihrem Tag falsch.
 * Das Gedächtnis der Felder verliert ihn mit, sonst käme er zurück, wenn der belegende Termin eines Tages aus dem Bestand fällt.
 */
export function ohneFalschesEndlich(liste: NewsEintrag[], historie: Gedaechtnis, releases: readonly Release[]): NewsEintrag[] {
  const falsch = schonImStream(historie, releases)
  return liste.map((e) => {
    if (!e.meldungen.some((m) => m.jahre && falsch(e, m))) return e
    return {
      ...e,
      meldungen: e.meldungen.map((m) => {
        if (!m.jahre || !falsch(e, m)) return m
        const { jahre: _jahre, discSeitText: _disc, ...rest } = m
        const fest = historie.felder?.[`${m.art}:${m.release}:${m.datum}`]
        delete fest?.jahre
        delete fest?.discSeitText
        return rest
      }),
    }
  })
}
