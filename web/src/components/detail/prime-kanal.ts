import { expandEvents } from '@shared/logic.ts'
import type { Release, StreamLink } from '@shared/types.ts'
import { anbieterDerKanaele, type KanalWeg } from '@shared/kanal-anbieter.ts'
import { zaehleErschienen } from './antwort-regeln.ts'

type Weg = KanalWeg & Partial<Pick<StreamLink, 'dub' | 'dubAbgeleitet'>>

/**
 * Der Anbieter-Weg, dessen Bestand ein Prime-Kanal-Weg teilt. Nur mit belegtem Deutsch an beiden: Hat der
 * Anbieter ein Ja und der Kanal kein eigenes Urteil, trägt der Bau das Ja an den Kanal (`kanalErbtVomAnbieter`),
 * und die Zahl folgt hier dem Anbieter. Bei Golden Wind liegt auf Crunchyroll nur Französisch und Japanisch
 * (dub false), die Kanal-Pille bleibt ohne Urteil (dub undefined) und erbt davon keine Zahl. Eine Seite mit mehreren
 * Kanälen teilt den Bestand nur, wenn sie ihr Ja geerbt hat: Mit eigenem Urteil zählt, was auf der Seite gelesen wurde.
 */
export function kanalQuelle(s: Weg, streams: StreamLink[]): StreamLink | undefined {
  if (s.dub !== true || (!s.kanal && s.dubAbgeleitet !== 'kanal-erbt')) return undefined
  const anbieter = anbieterDerKanaele(s)
  return streams.find((q) => anbieter.includes(q.platform) && q.dub === true)
}

type Bereiche = NonNullable<StreamLink['dubRanges']>

/** Deutsche Bereiche beider Seiten zusammen (überlappende und angrenzende verschmolzen); „ohne Ton“ der Quelle nur, wo kein deutscher Bereich darüber liegt. */
function vereinigeDeutsch(eigene: Bereiche, quelle: Bereiche): Bereiche {
  const deutsch: Bereiche = []
  for (const b of [...eigene, ...quelle].filter((x) => x.dub).sort((a, c) => a.from - c.from)) {
    const letzter = deutsch[deutsch.length - 1]
    if (letzter && b.from <= letzter.to + 1) letzter.to = Math.max(letzter.to, b.to)
    else deutsch.push({ from: b.from, to: b.to, dub: true })
  }
  const ohneTon = quelle.filter((x) => !x.dub && !deutsch.some((d) => d.from <= x.to && x.from <= d.to))
  return [...deutsch, ...ohneTon].sort((a, c) => a.from - c.from)
}

/** Die Plattform, nach deren Releases die Pille zählt: bei einem Kanal-Weg ohne eigene deutsche Bereiche der Anbieter. */
export function zaehlPlattform(s: Weg & Pick<StreamLink, 'dubRanges'>, streams: StreamLink[]): string | undefined {
  const anbieter = s.dubRanges?.some((r) => r.dub) ? undefined : kanalQuelle(s, streams)
  return anbieter?.platform ?? s.platform
}

/** Die deutschen Bereiche des Anbieter-Wegs; ohne belegte zählt der Wochenplan, wie die Pille des Anbieters selbst. */
function quelleBereiche(quelle: StreamLink, releases: Release[], jetzt: Date): Bereiche {
  if (quelle.dubRanges?.some((b) => b.dub)) return quelle.dubRanges
  const wochen = releases.filter((r) => r.platform === quelle.platform && r.releaseType === 'weekly')
  const erschienen = zaehleErschienen(wochen.flatMap((r) => expandEvents(r)), jetzt)
  return erschienen ? [{ from: 1, to: erschienen, dub: true }] : []
}

/**
 * **Der Kanal-Weg zeigt die Vereinigung seiner eigenen deutschen Bereiche und derer des
 * Anbieter-Wegs** (10.10.2026, Slime Staffel 4: Crunchyroll „23 Fg.“, Prime-Kanal „Fg. 1–19“,
 * obwohl der Kanal denselben Bestand führt). Ein belegter Bestand wird nie kleiner (Lupin III
 * Part 6: Kanal 25 Folgen, Crunchyroll belegt 1–24). Eigene „ohne Ton“-Handbelege weichen den
 * Bereichen des Anbieters (Hensuki, Daniels Entscheidung 11.10.2026). Ohne eigene Bereiche
 * bleibt der Weg, wie er ist; die Pille zählt dann nach dem Anbieter (`folgenAuskunft`).
 *
 * Hier und nicht im Bau, weil die Zahl vom Tag abhängt (erschienene Folgen). Erwartet Streams,
 * deren Bereiche schon um den Wochenplan ergänzt sind (`titelMitTerminBereichen`).
 */
export function streamsMitKanalBestand(streams: StreamLink[], releases: Release[], jetzt: Date = new Date()): StreamLink[] {
  return streams.map((s) => {
    const quelle = kanalQuelle(s, streams)
    if (!quelle || !s.dubRanges?.length) return s
    const vomAnbieter = quelleBereiche(quelle, releases, jetzt)
    const gemeinsam = vereinigeDeutsch(s.dubRanges, vomAnbieter)
    /* Belegt der Anbieter keine Bereiche, zählt seine Pille nach Wochenplan oder ganzem Titel; der Kanal zählt dann genauso („23 Fg.“ statt „Fg. 1–23“), solange er nicht weiter ist. */
    const wieAnbieter = !quelle.dubRanges?.some((b) => b.dub) && (!vomAnbieter.length || JSON.stringify(gemeinsam) === JSON.stringify(vomAnbieter))
    return { ...s, dubRanges: wieAnbieter ? undefined : gemeinsam }
  })
}
