import type { Release, Title } from '../../shared/types.ts'
import { istEigenerTitel } from '../../shared/eigene-titel.ts'
import { kanalStartBeiKaufweg } from '../../shared/kanal-start.ts'

/**
 * **Die leise Zeile unter „Erstmals mit deutscher Synchro"** (Daniel, 06.10.2026, Vorschlag A): wann es losgeht, in welchem Takt und
 * wie weit die deutsche Fassung hinter Japan liegt — „ab 04.10. · sonntags wöchentlich · zeitgleich mit der japanischen Fassung".
 * „Simuldub" heißt: die Synchro erscheint zur Japan-Ausstrahlung. Läuft sie Wochen später, steht „n Wochen nach der japanischen
 * Fassung". Den japanischen Start nimmt der Bau vom AniList-Eintrag (`jpStartTag`); fehlt er, entfällt nur dieser Teil. Bei Titeln,
 * deren deutscher Start lange zurückliegt (Katalog, Disc), gibt es keine Zeile — dort ist der Abstand zu Japan keine Auskunft.
 */
const TAGE = ['sonntags', 'montags', 'dienstags', 'mittwochs', 'donnerstags', 'freitags', 'samstags']
const FENSTER_TAGE = 120

const tagesDiff = (a: string, b: string) => Math.round((Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86_400_000)

export function neuZeile(t: Pick<Title, 'jpStartTag'>, r: Pick<Release, 'releaseType' | 'schedule'> | undefined, heute: string): string | undefined {
  const tag = r?.schedule?.firstEpisodeDate
  if (!r || !tag || (r.releaseType !== 'weekly' && r.releaseType !== 'batch')) return undefined
  if (tagesDiff(heute, tag) > FENSTER_TAGE) return undefined
  const teile = [`ab ${tag.slice(8, 10)}.${tag.slice(5, 7)}.`]
  if (r.releaseType === 'weekly') teile.push(`${TAGE[new Date(`${tag}T12:00:00Z`).getUTCDay()]} wöchentlich`)
  else if (r.schedule?.episodeCount && !r.schedule.episodeCountAssumed) teile.push(`alle ${r.schedule.episodeCount} Folgen auf einmal`)
  if (t.jpStartTag) {
    const abstand = tagesDiff(tag, t.jpStartTag)
    if (Math.abs(abstand) <= 2) teile.push('zeitgleich mit der japanischen Fassung')
    else if (abstand > 2 && abstand <= FENSTER_TAGE) {
      const wochen = Math.max(1, Math.round(abstand / 7))
      teile.push(`${wochen} ${wochen === 1 ? 'Woche' : 'Wochen'} nach der japanischen Fassung`)
    }
  }
  return teile.join(' · ')
}

/**
 * **„Nach 14 Jahren endlich …"** (Daniel, 06.10.2026, an Kamisama Kiss): Ab fünf Jahren seit dem japanischen Start nennt die Meldung die Jahre. Gab es die
 * deutsche Fassung schon auf Disc oder im TV (`deErstausgabe` mit Synchro, mindestens drei Monate früher), heißt es „endlich im Stream", mit Dauer.
 * Eigene Titel (`data/eigene-titel.yaml`) bekommen den Satz nicht: aniSearch kennt sie nicht, er wäre geraten („Das letzte Einhorn“: deutsch seit 1983).
 */
export function neuJahre(t: Pick<Title, 'id' | 'jpYear' | 'deErstausgabe'>, tag: string): { jahre?: number; discSeitText?: string } {
  const jahre = t.jpYear && !istEigenerTitel(t.id) ? Number(tag.slice(0, 4)) - t.jpYear : 0
  if (jahre < 5) return {}
  const von = t.deErstausgabe?.synchro && !t.deErstausgabe.spaetestens && t.deErstausgabe.von
  const tage = von ? tagesDiff(tag, von) : 0
  if (!von || tage < 90) return { jahre }
  const monate = Math.round(tage / 30.4)
  return { jahre, discSeitText: monate < 24 ? `${monate} Monaten` : `${Math.floor(monate / 12)} Jahren` }
}

/**
 * Die Felder der Ankündigung zu „endlich …“: Startet ein Prime-Kanal bei einem Titel, den der Anbieter schon zum Kauf/zur Leihe führt, ist es
 * kein „endlich im Stream“ (Angel's Egg, 03.11.2026), sondern ein neuer Weg: `schonKaufbar` statt Jahre und Disc-Dauer. Läuft der Titel schon bei
 * einem anderen Anbieter auf Deutsch (`anderswo`), stimmt der Satz auch nicht; was davor belegt war, prüft `news-schon-im-stream.ts`.
 */
export function ankuendigungJahre(t: Pick<Title, 'id' | 'streams' | 'jpYear' | 'deErstausgabe'>, r: Pick<Release, 'platform' | 'kanal' | 'releaseType' | 'sprache'>, tag: string, anderswo = false): { schonKaufbar: true } | ReturnType<typeof neuJahre> {
  if (kanalStartBeiKaufweg(t.streams, r)) return { schonKaufbar: true }
  return anderswo ? {} : neuJahre(t, tag)
}

/**
 * Welche Folgen eine Ankündigung meint, wenn sie nicht bei Folge 1 beginnt (Naruto Shippuden 284–348, Gachiakuta 13–24): Ohne sie liest sich die
 * Fortsetzung wie ein Neustart. Das Ende steht nur da, wenn alle Folgen auf einmal kommen und ihre Zahl belegt ist.
 */
export function folgenBereich(r: Pick<Release, 'releaseType' | 'schedule'>): { von?: number; bis?: number } {
  const von = r.schedule.firstEpisodeNumber ?? 1
  if (von < 2) return {}
  const zahl = r.releaseType === 'batch' && !r.schedule.episodeCountAssumed ? r.schedule.episodeCount : undefined
  return zahl ? { von, bis: von + zahl - 1 } : { von }
}
