import { type IstTot } from '../lib/adresse-tot.ts'
import { log } from '../lib/util.ts'
import { type StreamLink, type Title } from '../../shared/types.ts'
import { stripAffiliate } from '../../shared/mappings-anbieter.ts'
import { dubKey, wegVerneint, type DubCheck } from '../lib/dub-confirmed.ts'
import { plattformVon } from '../lib/cartoons.ts'
import { hatStreamingWeg } from '../../tools/streaming-weg-zaehlen.mjs'
import type { JwDateiAngebot, JwDateiEintrag, JwDateiTeil } from '../lib/jw-eintrag.ts'

/** Der Kanalname eines Amazon-Kanal-Angebots in der Schreibweise der Wege („ADN“, „aniverse“), sonst `undefined`. */
export function amazonKanal(anbieter: string): string | undefined {
  if (!/ Amazon Channel$/i.test(anbieter)) return undefined
  const name = anbieter.replace(/ Amazon Channel$/i, '')
  if (/^Anime Digital Network$/i.test(name)) return 'ADN'
  return /^Aniverse$/i.test(name) ? 'aniverse' : name
}

export type JwAbo = JwDateiTeil<JwDateiEintrag, never, 'ohneTreffer'> & { angebote?: JwDateiTeil<JwDateiAngebot, 'anbieter' | 'art', 'url' | 'audio'>[] }

/**
 * Die jüngsten Ja-Handbelege ohne eigene Adresse, je `anilistId|platform`. Ein Weg, den dieser Lauf erst anlegt, kam an der
 * Beleg-Stufe (`09-2`) vorbei und trüge sonst kein Ja, das ein Handbeleg für den Anbieter längst gibt (Suzume bei Disney+,
 * 06.12.2026: `check:handbelege` rot, der Bestandsbau committete nichts).
 */
export function handJaOhneAdresse(checks: DubCheck[]): Map<string, DubCheck> {
  const jeSchluessel = new Map<string, DubCheck>()
  for (const c of checks) {
    if (c.dub !== true || c.url || c.kanalOhneBeleg || c.nichtImBestand) continue
    const k = dubKey(c.anilistId, c.platform)
    if ((c.checkedAt ?? '') >= (jeSchluessel.get(k)?.checkedAt ?? '')) jeSchluessel.set(k, c)
  }
  return jeSchluessel
}

/**
 * **Ein Abo-Angebot mit belegtem deutschem Ton kommt auch dazu, wenn der Titel schon Wege
 * hat**.
 *
 * Die Runde darüber ergänzt nur Titel **ohne jeden** Weg — eine Regel gegen Listen von zwölf
 * Amazon-Varianten. Sie ließ 40 Angebote liegen, bei denen JustWatch die deutsche Tonspur je
 * Angebot ausweist: One Piece bei Disney+, Naruto Shippuden und Trigun bei Prime, Dragon Ball
 * Super: Broly bei Disney+, wo wir nur Crunchyroll und Prime zeigen (gemessen 23.09.2026:
 * 24 Prime, 9 Crunchyroll, 7 Disney+).
 *
 * Drei Riegel halten die Pillenreihe schmal und die Aussage belegt:
 *
 * 1. Nur **Abo** (`FLATRATE`/`ADS`) — Kauf und Leihe stehen weiter in `watchLinks`.
 * 2. Nur mit `audio`, das `de` enthält. Ein Angebot ohne Sprachangabe belegt nichts
 *    (CLAUDE.md: „Eine Zahl am Weg braucht einen Beleg an genau diesem Weg").
 * 3. Nur Anbieter, die wir als Plattform führen, und höchstens **zwei** je Titel.
 *
 * JustWatch allein ist kein Beleg (11.10.2026): Der Weg trägt `dub` nur, wenn ein Ja-Handbeleg ohne Adresse für
 * Titel und Anbieter vorliegt (`handJaOhneAdresse`, 06.12.2026); dann übernimmt er dessen `dub` und `dubRanges`. Sonst
 * bleibt `dub` leer, und bei Prime setzt `11-6-jw-vertrauen.ts` danach den Umriss „Deutsch laut JustWatch", wo
 * JustWatch an der Seite „de“ nennt (`lib/jw-seite.ts`).
 */
export function ergaenzeAboWege({ titles, jw, handNein, tmdbMehrdeutig, istTot, handJa, crNein = () => false }: {
  titles: Map<number, Title>
  jw: Record<string, JwAbo>
  handNein: ReadonlySet<string>
  tmdbMehrdeutig: Set<string>
  istTot: IstTot
  /** Ja-Handbelege ohne Adresse (`handJaOhneAdresse`); ein neuer Weg trägt ihr Ja, JustWatch bleibt kein Beleg. */
  handJa?: ReadonlyMap<string, DubCheck>
  /** `crKatalogNein`: Verneint der deutsche Crunchyroll-Katalog Deutsch, kommt auch der Crunchyroll-Kanal bei Amazon nicht dazu (N-813). */
  crNein?: (title: Title, kanalUrl?: string) => boolean
}) {
  /**
   * **Eine Handprüfung hat das letzte Wort** (Lauf 35900967510, 23.09.2026).
   *
   * Der erste Anlauf dieser Runde legte vier Wege an, die jemand von Hand geprüft und
   * verneint hatte: Free! und Free!: Eternal Summer bei Crunchyroll („ohne deutsche
   * Tonspur"), AIR GEAR Special und Girls und Panzer Specials bei Prime („nicht
   * verfügbar"). `check:handbelege` hat den Bau dafür zu Recht rot gemacht — genau dafür
   * gibt es die Prüfung.
   *
   * JustWatch weiß, was ein Anbieter **listet**. Wer nachgesehen hat, weiß, was dort
   * wirklich läuft. Bei einem Widerspruch gewinnt das Nachsehen.
   */
  let ergaenzt = 0
  for (const title of titles.values()) {
    const b = jw[String(title.id)]
    if (!b || b.ohneTreffer || !b.angebote?.length) continue
    if (tmdbMehrdeutig.has(String(title.id))) continue
    const vorhanden = new Set((title.streams ?? []).map((x) => x.platform))
    const ohneWeg = !hatStreamingWeg(title)
    let neueHier = 0
    for (const a of b.angebote) {
      if (neueHier >= 2) break
      if (a.art !== 'FLATRATE' && a.art !== 'ADS') continue
      if (!(a.audio ?? []).includes('de')) continue
      if (!a.url || istTot(a.url)) continue
      /*
        **Ein Amazon-Kanal ist nicht der Anbieter selbst** (gemessen 23.09.2026, bevor das
        live ging): `plattformVon()` vergleicht mit `startsWith`, und „RTL+ Max Amazon
        Channel" beginnt nun einmal mit „RTL+". Von 112 Kandidaten waren 68 solche Kanäle —
        ihre Adresse führt zu `watch.amazon.de`, die Pille hätte „RTL+" behauptet und Amazon
        geöffnet. Darum wird der Kanal nie als der Anbieter geführt, sondern — nur für einen Titel
        ganz ohne Streaming-Weg (`streams` und `watchLinks` vom Typ stream; gemessen 06.11.2026:
        297 Titel mit Crunchyroll-Weg bekämen sonst eine Doppelpille) — als Prime Video mit Kanalname.
      */
      const kanal = amazonKanal(a.anbieter)
      if (kanal && (!ohneWeg || !/^https?:\/\/watch\.amazon\.de\//.test(a.url))) continue
      /* Der Kanal „Crunchyroll“ gehört zum Crunchyroll-Katalog: verneint er Deutsch, bleibt auch dieser Weg weg (JustWatch-Ton allein entscheidet nichts). */
      if (kanal === 'Crunchyroll' && crNein(title, a.url)) continue
      const plattform = kanal ? 'primevideo' : plattformVon(a.anbieter)
      if (!plattform || vorhanden.has(plattform)) continue
      if (wegVerneint(handNein, title.id, plattform, a.url)) continue
      const hand = kanal ? undefined : handJa?.get(dubKey(title.id, plattform))
      title.streams = [
        ...(title.streams ?? []),
        {
          platform: plattform,
          url: stripAffiliate(a.url),
          ...(a.art === 'ADS' ? { zugang: 'kostenlos' as const } : { zugang: 'abo' as const }),
          ...(kanal ? { kanal } : {}),
          ...(hand ? { dub: true as const } : {}),
          ...(hand?.dubRanges?.length ? { dubRanges: hand.dubRanges.map((r) => ({ from: r.from, to: r.to, dub: r.dub })) } : {}),
        } as StreamLink,
      ]
      vorhanden.add(plattform)
      neueHier++
      ergaenzt++
    }
  }
  if (ergaenzt) log(`${ergaenzt} Abo-Weg(e) aus JustWatch ergänzt (deutsche Tonspur laut JustWatch, ohne eigenes Urteil)`)
}
