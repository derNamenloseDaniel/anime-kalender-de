/**
 * Zusicherungen zu den Prime-Kanälen Crunchyroll und ADN (10.10.2026, Slime Staffel 4: Crunchyroll
 * „23 Fg.“, Prime-Kanal „Fg. 1–19“; Regel erweitert 11.10.2026). Läuft in `check:logic`.
 * Erfundene Titel, Termine in der Vergangenheit.
 */
import type { Release, StreamLink, Title } from '../shared/types.ts'
import { folgenAuskunft } from '../web/src/components/detail/folgen-angabe.ts'
import { titelMitTerminBereichen } from '../web/src/components/detail/stream-bereiche.ts'

/** Feste Uhr (gleicher Tag wie `today` unten): die Prüfung hängt nie am Kalendertag. */
const JETZT = new Date('2026-10-10T12:00:00Z')
let fehler = 0
function pruefe(name: string, ok: boolean, ist?: unknown): void {
  if (ok) return
  fehler++
  console.error(`FEHLER: ${name}`, ist === undefined ? '' : JSON.stringify(ist))
}

/** Folgen 1 bis `erschienen` wöchentlich ab 2020, die übrigen erst 2099 — also noch nicht erschienen. */
function wochenplan(erschienen: number, gesamt: number, platform = 'crunchyroll', jahr = 2020): Release {
  const observed: Record<string, string> = {}
  for (let n = 1; n <= gesamt; n++) {
    const tag = new Date(Date.UTC(jahr, 0, 3 + 7 * (n - 1)))
    observed[String(n)] = n <= erschienen ? tag.toISOString().slice(0, 10) : '2099-01-01'
  }
  return {
    slug: 'cr-test',
    titleId: 1,
    name: 'Testserie',
    platform,
    platformUrl: 'https://www.crunchyroll.com/de/series/TEST',
    releaseType: 'weekly',
    schedule: { firstEpisodeDate: '2020-01-03', time: '17:00', episodeCount: gesamt, observed },
    sources: [],
  } as unknown as Release
}

function titel(streams: StreamLink[], episodes = 24): Title {
  return { id: 1, episodes, format: 'TV', streams } as unknown as Title
}

const cr = (extra: Partial<StreamLink> = {}): StreamLink =>
  ({ platform: 'crunchyroll', url: 'https://www.crunchyroll.com/de/series/TEST', dub: true, ...extra }) as StreamLink
const adn = (extra: Partial<StreamLink> = {}): StreamLink =>
  ({ platform: 'adn', url: 'https://animationdigitalnetwork.com/de/video/1', dub: true, ...extra }) as StreamLink
const kanal = (extra: Partial<StreamLink> = {}): StreamLink =>
  ({ platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/TEST', dub: true, kanal: 'Crunchyroll', ...extra }) as StreamLink

/** Die Pille je Weg, so wie das Panel sie rechnet; die Übersetzung gibt Schlüssel und Zahl zurück. */
function pillen(t: Title, releases: Release[]): Record<string, string> {
  const mit = titelMitTerminBereichen(t, releases, JETZT)!
  const releaseJePlattform = new Map<string, Release>()
  for (const r of releases) if (!releaseJePlattform.has(r.platform)) releaseJePlattform.set(r.platform, r)
  const uebersetze = ((k: string, p?: Record<string, unknown>) => (p ? `${k}${JSON.stringify(p)}` : k)) as never
  const auskunft = folgenAuskunft({ releases, title: mit, t: uebersetze, releaseJePlattform, today: '2026-10-10' })
  return Object.fromEntries(mit.streams!.map((s) => [s.platform, auskunft(s)]))
}

const rel = [wochenplan(23, 24)]
const bereich19 = [{ from: 1, to: 19, dub: true }]
const bis19 = 'detail.folgenBereich{"bereich":"1–19"}'

const slime = pillen(titel([cr(), kanal({ dubRanges: bereich19 })]), rel)
pruefe('Slime: Crunchyroll zeigt 23 Folgen', slime.crunchyroll === 'detail.folgenBereich{"bereich":"1–23"}', slime)
pruefe('Slime: Prime-Kanal zeigt dieselben 23 statt 1–19', slime.primevideo === slime.crunchyroll, slime)

const ohneRanges = pillen(titel([cr(), kanal()]), rel)
pruefe('Kanal ohne eigene Bereiche zählt die Crunchyroll-Folgen', ohneRanges.primevideo === 'detail.folgenBereich{"bereich":"1–23"}', ohneRanges)

const weiter = pillen(titel([cr(), kanal({ dubRanges: [{ from: 1, to: 22, dub: true }] })]), [wochenplan(20, 24)])
pruefe('Ist Prime weiter, bleibt sein Beleg (Vereinigung)', weiter.primevideo === 'detail.folgenBereich{"bereich":"1–22"}' && weiter.crunchyroll === 'detail.folgenBereich{"bereich":"1–20"}', weiter)

/* Lupin III Part 6: ein belegter Bestand wird nie kleiner — Kanal 1–25, Crunchyroll 1–24 ergibt 25 Folgen; ohne eigene Bereiche (so im Bestand) bleibt es bei 25. */
const lupinEigen = pillen(titel([cr({ dubRanges: [{ from: 1, to: 24, dub: true }] }), kanal({ dubRanges: [{ from: 1, to: 25, dub: true }] })], 25), [])
pruefe('Lupin: Kanal 1–25, Crunchyroll 1–24 gibt 25 Fg.', lupinEigen.primevideo === 'detail.folgenBereich{"bereich":"1–25"}', lupinEigen)
const lupinOhne = titelMitTerminBereichen(titel([cr({ dubRanges: [{ from: 1, to: 24, dub: true }] }), kanal()], 25), [], JETZT)!.streams!
pruefe('Lupin: Kanal ohne eigene Bereiche erbt keine kleinere Zahl', lupinOhne[1]!.dubRanges === undefined, lupinOhne)

const crBereiche = pillen(titel([cr({ dubRanges: [{ from: 1, to: 21, dub: true }] }), kanal({ dubRanges: bereich19 })]), [])
pruefe('Ohne Wochenplan übernimmt der Kanal die belegten Bereiche von Crunchyroll', crBereiche.primevideo === crBereiche.crunchyroll, crBereiche)

const goldenWind = pillen(titel([cr({ dub: false }), kanal({ dubRanges: bereich19 })]), rel)
pruefe('Crunchyroll ohne Deutsch: der Kanal erbt nichts', goldenWind.primevideo === bis19, goldenWind)

const anderer = { platform: 'primevideo', url: 'https://www.amazon.de/gp/video/detail/ANDERS', dub: true, kanal: 'Aniverse', dubRanges: bereich19 } as StreamLink
const aniverse = pillen(titel([cr(), anderer]), rel)
pruefe('Ein anderer Kanal bleibt unberührt', aniverse.primevideo === bis19, aniverse)

const ohneKanal = pillen(titel([cr(), kanal({ kanal: undefined, dubRanges: bereich19 })]), rel)
pruefe('Prime ohne Kanal-Angabe bleibt unberührt', ohneKanal.primevideo === bis19, ohneKanal)

/* Hensuki (107961): der ältere Handbeleg „Folge 5 ohne deutschen Ton“ am Kanal weicht der Zahl von Crunchyroll (Daniel, 11.10.2026). */
const hensukiRanges = [
  { from: 1, to: 4, dub: true },
  { from: 5, to: 5, dub: false },
  { from: 6, to: 12, dub: true },
]
const crRanges = [{ from: 1, to: 12, dub: true }]
const hensuki = titelMitTerminBereichen(titel([cr({ dubRanges: crRanges }), kanal({ dubRanges: hensukiRanges })], 12), [], JETZT)!.streams!
pruefe('Hensuki: „ohne Ton“ am Kanal weicht den Bereichen von Crunchyroll', JSON.stringify(hensuki[1]!.dubRanges) === JSON.stringify(crRanges), hensuki)

/* ADN: der Prime-Kanal „ADN“ führt den Bestand von animationdigitalnetwork.com. */
const adnKanal = pillen(titel([adn(), kanal({ kanal: 'ADN', dubRanges: [{ from: 1, to: 5, dub: true }] })], 12), [wochenplan(9, 12, 'adn')])
pruefe('ADN: der Kanal zeigt die Zahl von ADN', adnKanal.primevideo === adnKanal.adn && adnKanal.adn === 'detail.folgenBereich{"bereich":"1–9"}', adnKanal)
const adnFremd = pillen(titel([cr(), kanal({ kanal: 'ADN', dubRanges: bereich19 })]), rel)
pruefe('ADN-Kanal ohne ADN-Weg erbt nichts von Crunchyroll', adnFremd.primevideo === bis19, adnFremd)

/* Golden Wind: Kanal-Weg ohne Urteil (dub undefined) erbt keine Zahl, auch wenn Crunchyroll Deutsch hätte. */
const gwDirekt = pillen(titel([cr(), kanal({ dub: undefined })]), rel)
pruefe('Kanal ohne dub-Urteil: keine Crunchyroll-Zahl', gwDirekt.primevideo === '', gwDirekt)

/* Feste Uhr (2030/2031), nie die Systemuhr: Der Wochenplan liegt in 2030, `jetzt` steht in 2031 — erschienen ist er nur nach der übergebenen Uhr. */
const plan2030 = wochenplan(3, 3, 'crunchyroll', 2030)
const uhr2031 = new Date(Date.UTC(2031, 0, 1, 12))
const uhr2029 = new Date(Date.UTC(2029, 0, 1, 12))
const kanalNach = (jetzt: Date) => titelMitTerminBereichen(titel([cr(), kanal({ dubRanges: [{ from: 1, to: 1, dub: true }, { from: 5, to: 5, dub: true }] })], 5), [plan2030], jetzt)!.streams![1]!.dubRanges
pruefe('Feste Uhr 2031: der Kanal übernimmt die drei erschienenen Folgen des Anbieter-Plans', JSON.stringify(kanalNach(uhr2031)) === JSON.stringify([{ from: 1, to: 3, dub: true }, { from: 5, to: 5, dub: true }]), kanalNach(uhr2031))
pruefe('Feste Uhr 2029: noch keine Folge des Plans erschienen, der Kanal zählt wie der Anbieter (keine eigene Vereinigung)', JSON.stringify(kanalNach(uhr2029)) === undefined, kanalNach(uhr2029))
const ergaenztNach = (jetzt: Date) => (titelMitTerminBereichen(titel([cr({ dubRanges: [{ from: 1, to: 1, dub: true }] })], 3), [plan2030], jetzt)!.streams![0] as { ergaenzteFolgen?: number[] }).ergaenzteFolgen
pruefe('Feste Uhr 2031: der Weg ergänzt die Folgen 2 und 3 aus dem Plan', JSON.stringify(ergaenztNach(uhr2031)) === '[2,3]', ergaenztNach(uhr2031))
pruefe('Feste Uhr 2029: nichts ergänzt', ergaenztNach(uhr2029) === undefined, ergaenztNach(uhr2029))

if (fehler) {
  console.error(`${fehler} Prüfung(en) fehlgeschlagen`)
  process.exit(1)
}
console.log('check-prime-kanal: ok')
