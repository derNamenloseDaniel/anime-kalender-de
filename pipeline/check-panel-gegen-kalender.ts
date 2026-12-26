/**
 * Zusicherung: **das Panel sagt nicht mehr als der Kalender** (26.12.2026). Tougen Anki: belegt Folge 1–10, der Kalender nannte Folge 12
 * „Synchro offen“, das Panel „Alle 12 Folgen auf Deutsch“ und „Fg. 1–12“. Peter Pan: Der Kalender nannte den gemeldeten Aniverse-Kanal
 * „laut Anime2You“, das Panel nach dem Starttag gar nicht mehr. Läuft in `check:logic`. Erfundene Titel, feste Uhr.
 */
import type { Release, StreamLink, Title } from '../shared/types.ts'
import { berechneAntwort } from '../web/src/components/detail/antwort-berechnen.ts'
import { folgenAuskunft } from '../web/src/components/detail/folgen-angabe.ts'
import { titelMitTerminBereichen } from '../web/src/components/detail/stream-bereiche.ts'
import { verfuegbareFolgen } from '../web/src/components/detail/verfuegbare-folgen.ts'
import { termineOhneWeg } from '../web/src/components/detail/weg-termine.ts'

let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

const t = ((k: string, p?: Record<string, unknown>) => (p ? `${k}${JSON.stringify(p)}` : k)) as never
const SPAET = '2026-12-26'
/** Folge 11 ist erschienen (11.12.), Folge 12 (18.12.) steht noch aus. */
const MITTENDRIN = '2026-12-12'

/** Zwölf Folgen freitags ab 02.10.2026; `sprache` wie am Release. */
const wochen = (sprache?: 'offen' | 'omu' | 'erwartet'): Release =>
  ({
    slug: `adn-test-${sprache ?? 'de'}`,
    titleId: 900001,
    name: 'Test',
    platform: 'adn',
    releaseType: 'weekly',
    sprache,
    sources: [],
    schedule: {
      firstEpisodeDate: '2026-10-02',
      time: '18:00',
      episodeCount: 12,
      lastEpisodeDate: '2026-12-18',
    },
  }) as unknown as Release

const titel = (): Title =>
  ({
    id: 900001,
    format: 'TV',
    episodes: 12,
    jpEnd: '2026-12-18',
    streams: [{ platform: 'adn', url: '', dub: true, dubRanges: [{ from: 1, to: 10, dub: true }] }],
  }) as unknown as Title

function panel(release: Release, heute: string, roh: Title = titel()) {
  const jetzt = new Date(`${heute}T20:00:00Z`)
  const title = titelMitTerminBereichen(roh, [release], jetzt)!
  const pille = folgenAuskunft({ releases: [release], title, t, releaseJePlattform: new Map([['adn', release]]), today: heute, jetzt })(title.streams![0]!)
  return { pille, antwort: berechneAntwort({ title, releases: [release], today: heute, jetzt }) }
}

const bereich = (b: string): string => `detail.folgenBereich{"bereich":"${b}"}`
const kopf = (a: ReturnType<typeof berechneAntwort>): string => `${a?.art} ${a && 'raus' in a ? a.raus : ''}`

for (const sprache of ['offen', 'erwartet', 'omu'] as const) {
  const { pille } = panel(wochen(sprache), SPAET)
  pruefe(`Termin „${sprache}“ verlängert die Pille nicht`, pille === bereich('1–10'), pille)
}
const offen = panel(wochen('offen'), SPAET)
pruefe('Kopf bei offenem Termin: 10 von 12, nicht „Alle 12“', kopf(offen.antwort) === 'teilweise 10', kopf(offen.antwort))
const deutsch = panel(wochen(), SPAET)
pruefe('deutscher Wochenplan ergänzt weiter: Pille 1–12', deutsch.pille.endsWith(bereich('1–12')), deutsch.pille)
pruefe('deutscher Wochenplan ergänzt weiter: Kopf „fertig“', deutsch.antwort?.art === 'fertig', kopf(deutsch.antwort))

const laeuftOffen = panel(wochen('offen'), MITTENDRIN).pille
pruefe('laufend, Termin offen: Pille nennt die belegten 1–10, nicht die Sendefolgen', laeuftOffen === bereich('1–10'), laeuftOffen)
const laeuftDe = panel(wochen(), MITTENDRIN).pille
pruefe('laufend, deutscher Termin: Pille 1–11', laeuftDe.endsWith(bereich('1–11')), laeuftDe)

const ohneBereiche = { ...titel(), streams: [{ platform: 'adn', url: '' }] } as unknown as Title
const sendefolgen = panel(wochen('offen'), MITTENDRIN, ohneBereiche).pille
pruefe('Weg ohne deutsche Bereiche („Sprache offen“): die Sendefolgen wie bisher', sendefolgen === bereich('1–11'), sendefolgen)
const weiter = { ...titel(), episodes: 13, streams: [{ ...titel().streams![0]!, dubRanges: [{ from: 1, to: 13, dub: true }] }] } as Title
const ueberPlan = panel(wochen(), SPAET, weiter).pille
pruefe('beendeter Plan: Ein Beleg über ihn hinaus bleibt stehen', ueberPlan.endsWith(bereich('1–13')), ueberPlan)

/* Mehrere Releases eines Anbieters: Mit deutschen Bereichen zählt auch die Summe nur die Termine ohne Sprachvermerk. */
const teil = (slug: string, von: number, anzahl: number, releaseType: 'batch' | 'weekly', sprache?: 'offen'): Release =>
  ({
    slug,
    titleId: 900001,
    platform: 'adn',
    releaseType,
    sprache,
    sources: [],
    schedule: {
      firstEpisodeDate: '2026-10-02',
      time: '18:00',
      firstEpisodeNumber: von,
      episodeCount: anzahl,
    },
  }) as unknown as Release
function summe(releases: Release[]): string {
  const jetzt = new Date(`${SPAET}T20:00:00Z`)
  const title = titelMitTerminBereichen(titel(), releases, jetzt)!
  return folgenAuskunft({ releases, title, t, releaseJePlattform: new Map([['adn', releases[releases.length - 1]!]]), today: SPAET, jetzt })(title.streams![0]!)
}
const einer = summe([teil('a', 1, 1, 'batch'), teil('b', 2, 11, 'weekly', 'offen')])
pruefe('ein deutscher und ein offener Release: die belegten 1–10', einer === bereich('1–10'), einer)
const zwei = summe([teil('a', 1, 1, 'batch'), teil('b', 2, 3, 'weekly'), teil('c', 5, 8, 'weekly', 'offen')])
pruefe('zwei deutsche und ein offener Release: Summe ohne den offenen', zwei.endsWith(bereich('1–4')), zwei)

/* „gesehen bis“: ein offener Termin mit mehr Folgen hebt die deutsche Höchstfolge nicht. */
const batch = (bis: number, sprache?: 'offen'): Release =>
  ({ releaseType: 'batch', sprache, schedule: { firstEpisodeDate: '2026-10-02', episodeCount: bis } }) as unknown as Release
const hoechste = verfuegbareFolgen({ art: 'fertig', raus: 5, gesamt: 24, gesamtAbgeleitet: false }, { releases: [batch(12), batch(20, 'offen')], heute: SPAET })
pruefe('„gesehen bis“ zählt nur Termine ohne Sprachvermerk', hoechste === 12, hoechste)

const amStarttag = verfuegbareFolgen({ art: 'fertig', raus: 5, gesamt: 24, gesamtAbgeleitet: false }, { releases: [batch(12)], heute: '2026-10-02' })
pruefe('„gesehen bis“: am Starttag zählt der Termin schon', amStarttag === 12, amStarttag)

/* Gemeldeter Prime-Kanal nach dem Starttag: Er bleibt, wie im Kalender. */
const kanalTermin = (slug: string, extra: object): Release =>
  ({ slug, titleId: 900001, platform: 'primevideo', releaseType: 'batch', schedule: { firstEpisodeDate: '2026-11-05', episodeCount: 1 }, sources: [], ...extra }) as unknown as Release
const weg = (extra: object = {}): StreamLink => ({ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/B0TEST0000', zugang: 'abo', ...extra }) as StreamLink
const namen = (termine: Release[], wege: StreamLink[]): string => termineOhneWeg(termine, wege, SPAET).map((r) => r.slug).join()
const termine = [
  kanalTermin('bestaetigt', { kanal: 'Aniverse' }),
  kanalTermin('gemeldet', { kanal: 'Aniverse', gemeldet: 'Anime2You' }),
  kanalTermin('widerlegt', { kanal: 'RTL+', gemeldet: 'Anime2You', widerlegt: { am: '2026-11-06', grund: 'x' } }),
  kanalTermin('ohne-kanal', { gemeldet: 'Anime2You' }),
]
pruefe('nur der gemeldete, nicht widerlegte Kanal-Termin bleibt nach dem Start', namen(termine, [weg()]) === 'gemeldet', namen(termine, [weg()]))
pruefe('steht der Kanal schon als Weg da, kommt er nicht doppelt', namen(termine, [weg(), weg({ kanal: 'aniverse' })]) === '', namen(termine, [weg(), weg({ kanal: 'aniverse' })]))

const fremd = namen(termine, [weg({ kanal: 'Crunchyroll' })])
pruefe('ohne Kanal zählt „gemeldet“ nach dem Start nicht', fremd === 'gemeldet', fremd)

if (fehler) {
  console.error(`${fehler} Prüfung(en) fehlgeschlagen`)
  process.exit(1)
}
console.log('check-panel-gegen-kalender: ok')
