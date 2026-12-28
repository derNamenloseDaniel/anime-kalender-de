/**
 * Zusicherungen zu `belegeHandTermine()` aus `lib/tv-hand-belege.ts`: Ein TV-Handtermin ohne eigene Beobachtungen übernimmt die Tage
 * der gesichteten Folgen desselben Titels und Senders (Sender ohne Groß/klein), nur ab seinem Start und nur im Bereich seiner Folgen
 * (`firstEpisodeNumber` bis `+ episodeCount - 1`). Keine Übernahme ohne Folgenliste (nicht `folgenBelegt`), bei Auto-Terminen,
 * anderen Plattformen, fehlendem Start, anderem Sender oder Titel. Rückgabe: Zahl der belegten Termine.
 * Seit 28.12.2026 auch Uhrzeiten und Handtermine mit eigenen Beobachtungen: Was von Hand je Folge steht, bleibt, das Übrige kommt dazu.
 * Läuft in `check:logic`.
 */
import type { Release, Title } from '../shared/types.ts'
import type { TvSendung } from './fetch-tv-programm.ts'
import { belegeHandTermine } from './lib/tv-hand-belege.ts'
import type { WikiListen } from './lib/tv-termine.ts'

let fehler = 0
function pruefe(text: string, ist: unknown, soll: unknown) {
  const a = JSON.stringify(ist)
  const b = JSON.stringify(soll)
  if (a !== b) {
    fehler++
    console.error(`FEHLER ${text}:\n  ist  ${a}\n  soll ${b}`)
  }
}

const TITEL = new Map<number, Title>([
  [5, { id: 5, titleDe: 'Yaiba', format: 'TV', episodes: 24 } as Title],
  [6, { id: 6, titleDe: 'Andere', format: 'TV', episodes: 12 } as Title],
])
const WIKI: WikiListen = { 5: { seite: 'Yaiba', folgen: ['Alpha', 'Beta', 'Gamma', 'Delta', 'Epsilon'].map((dt, i) => ({ nr: i + 1, dt })) } }
const sendung = (tag: string, folge: string | undefined, sender = 'Kabel Eins', titleId = 5): TvSendung => ({
  titleId,
  titel: 'Yaiba',
  ...(folge ? { folge } : {}),
  sender,
  start: `${tag}T20:15:00+01:00`,
  ende: `${tag}T20:45:00+01:00`,
  gesehenAm: tag,
})
// Folgen 1–5 an fünf Tagen; Folge 5 nach einem Tag Pause.
const SENDUNGEN = [
  sendung('2026-11-02', 'Alpha'),
  sendung('2026-11-03', 'Beta'),
  sendung('2026-11-04', 'Gamma'),
  sendung('2026-11-05', 'Delta'),
  sendung('2026-11-07', 'Epsilon'),
]
const hand = (schedule: Partial<Release['schedule']>, mehr: Partial<Release> = {}): Release =>
  ({
    slug: 'yaiba-kabel-eins',
    titleId: 5,
    platform: 'tv',
    sender: 'kabel eins',
    releaseType: 'weekly',
    schedule: { firstEpisodeDate: '2026-11-03', episodeCount: 3, firstEpisodeNumber: 2, ...schedule },
    sources: ['https://example.org'],
    ...mehr,
  }) as Release

const lauf = (releases: Release[], sendungen = SENDUNGEN, wiki = WIKI) => ({ zahl: belegeHandTermine(releases, sendungen, TITEL, wiki), releases })

// Grundfall: Folgen 2–4 ab dem 03.11., Sender ohne Groß/klein.
{
  const { zahl, releases } = lauf([hand({})])
  pruefe('Grundfall: einer belegt', zahl, 1)
  pruefe('Grundfall: Tage der Folgen 2–4', releases[0]!.schedule.observed, { 2: '2026-11-03', 3: '2026-11-04', 4: '2026-11-05' })
  pruefe('Grundfall: folgenBelegt', releases[0]!.folgenBelegt, true)
}
// Ohne firstEpisodeNumber ab Folge 1; ohne episodeCount kein Bereich.
pruefe('ab Folge 1', lauf([hand({ firstEpisodeNumber: undefined, firstEpisodeDate: '2026-11-02', episodeCount: 2 })]).releases[0]!.schedule.observed, { 1: '2026-11-02', 2: '2026-11-03' })
pruefe('ohne Folgenzahl: nichts', lauf([hand({ episodeCount: undefined })]).zahl, 0)
// Start schneidet: Folgen vor dem Start fallen weg, auch wenn sie im Bereich liegen.
pruefe('Start schneidet', lauf([hand({ firstEpisodeDate: '2026-11-04', episodeCount: 5 })]).releases[0]!.schedule.observed, { 3: '2026-11-04', 4: '2026-11-05', 5: '2026-11-07' })
pruefe('Start nach allen Sichtungen: nichts', lauf([hand({ firstEpisodeDate: '2026-11-08' })]).zahl, 0)

// Was bleibt, wie es ist.
const unveraendert = (text: string, r: Release, sendungen = SENDUNGEN, wiki = WIKI) => {
  const vorher = JSON.stringify(r)
  const { zahl } = lauf([r], sendungen, wiki)
  pruefe(`${text}: nicht belegt`, [zahl, JSON.stringify(r) === vorher], [0, true])
}
unveraendert('Auto-Termin', hand({}, { slug: 'auto-5-tv-kabel-eins' }))
unveraendert('andere Plattform', hand({}, { platform: 'crunchyroll' }))
unveraendert('alle Tage und Uhrzeiten von Hand', hand({ time: '20:15', observed: { 2: '2026-11-03', 3: '2026-11-04', 4: '2026-11-05' } }))
unveraendert('ohne Start', hand({ firstEpisodeDate: undefined }))
unveraendert('anderer Sender', hand({}, { sender: 'ProSieben MAXX' }))
unveraendert('ohne Sender', hand({}, { sender: undefined }))
unveraendert('anderer Titel', hand({}, { titleId: 6 }))
unveraendert('ohne Folgenliste', hand({}), SENDUNGEN, {})
unveraendert('eine Sichtung ohne Folgentitel', hand({}), [...SENDUNGEN, sendung('2026-11-08', undefined)])

// Eine ältere Sendung außerhalb der Folgenliste (One Piece, Wa No Kuni vor der Wiederholung ab 780) sperrt den Handtermin nicht.
{
  const { zahl, releases } = lauf([hand({})], [sendung('2026-10-20', 'Unbekannte Folge'), ...SENDUNGEN])
  pruefe('ältere fremde Sendung: belegt', zahl, 1)
  pruefe('ältere fremde Sendung: Tage der Folgen 2–4', releases[0]!.schedule.observed, { 2: '2026-11-03', 3: '2026-11-04', 4: '2026-11-05' })
}
// Eine Sendung ab dem Start außerhalb der Liste bleibt eine Sperre (Nummern wären geraten).
unveraendert('fremde Sendung ab Start', hand({}), [...SENDUNGEN, sendung('2026-11-06', 'Unbekannte Folge')])

// Leere Beobachtungen zählen als keine; mehrere Handtermine werden einzeln gezählt.
pruefe('leere observed: belegt', lauf([hand({ observed: {} })]).zahl, 1)
pruefe('zwei Handtermine', lauf([hand({}), hand({ firstEpisodeDate: '2026-11-07', firstEpisodeNumber: 5, episodeCount: 1 }, { slug: 'yaiba-teil-2' })]).zahl, 2)
pruefe('leere Eingabe', lauf([], [], {}).zahl, 0)

/* Uhrzeiten und eigene Beobachtungen (28.12.2026). Die Guide-Sendungen tragen die Nummer selbst und ihre Quelle. */
const GUIDE = 'https://www.anime2you.de/news/77/tv-guide-53-2026/'
const guide = (tag: string, zeit: string, nr: number, quelle = GUIDE): TvSendung => ({ titleId: 5, titel: 'Yaiba', sender: 'Kabel Eins', start: `${tag}T${zeit}:00+01:00`, gesehenAm: tag, bleibt: true, staffelFolge: nr, quelle })
const plan = (schedule: Partial<Release['schedule']>, sendungen: TvSendung[], sources = ['https://example.org']) => {
  const r = lauf([hand(schedule, { sources })], sendungen, {}).releases[0]!
  return { observed: r.schedule.observed, zeiten: r.schedule.zeiten, time: r.schedule.time, anzahl: r.schedule.episodeCount, quellen: r.sources, folgenBelegt: r.folgenBelegt }
}
const ALLE = { firstEpisodeNumber: undefined, firstEpisodeDate: '2026-12-21', episodeCount: 6, time: '20:55' } as const
const EIGENE = { 1: '2026-12-21', 2: '2026-12-21', 3: '2026-12-28', 4: '2026-12-28' }
{
  const doppel = plan({ ...ALLE, observed: { ...EIGENE } }, [guide('2026-12-21', '20:55', 1), guide('2026-12-21', '21:20', 2), guide('2026-12-28', '20:50', 3), guide('2026-12-28', '21:15', 4)])
  pruefe('Doppelfolge: jede Folge bekommt ihre Uhrzeit, der Beginn wie angekündigt steht nicht doppelt da', doppel.zeiten, { 2: '21:20', 3: '20:50', 4: '21:15' })
  pruefe('Doppelfolge: Tage und Ankündigung bleiben', [doppel.observed, doppel.time], [EIGENE, '20:55'])
  pruefe('Doppelfolge: eigene Beobachtungen, darum kein folgenBelegt', doppel.folgenBelegt, undefined)
  pruefe('Doppelfolge: der Guide steht einmal in den Quellen', doppel.quellen, ['https://example.org', GUIDE])
}
pruefe('Uhrzeit von Hand je Folge bleibt', plan({ ...ALLE, observed: { 1: '2026-12-21', 2: '2026-12-21' }, zeiten: { 2: '21:25' } }, [guide('2026-12-21', '20:55', 1), guide('2026-12-21', '21:20', 2)]).zeiten, { 2: '21:25' })
pruefe('neue Folgen: Tag und Uhrzeit kommen dazu, ohne Ankündigung jede Uhrzeit', plan({ ...ALLE, time: undefined, observed: { 1: '2026-12-21' }, zeiten: { 1: '18:30' } }, [guide('2026-12-28', '18:30', 2), guide('2026-12-28', '18:55', 3)]), {
  observed: { 1: '2026-12-21', 2: '2026-12-28', 3: '2026-12-28' },
  zeiten: { 1: '18:30', 2: '18:30', 3: '18:55' },
  anzahl: 6,
  quellen: ['https://example.org', GUIDE],
})
pruefe('anderer Tag von Hand: weder Tag noch Uhrzeit des Programms', plan({ ...ALLE, observed: { 1: '2026-12-22' } }, [guide('2026-12-21', '21:00', 1)]), { observed: { 1: '2026-12-22' }, time: '20:55', anzahl: 6, quellen: ['https://example.org'] })
pruefe('derselbe Artikel kommt nicht unter zweiter Adresse dazu', plan({ ...ALLE, observed: { 1: '2026-12-21' } }, [guide('2026-12-21', '21:00', 1)], ['https://www.anime2you.de/news/77/']).quellen, ['https://www.anime2you.de/news/77/'])
pruefe('nur der beitragende Guide wird Quelle', plan({ ...ALLE, observed: { 1: '2026-12-21' } }, [guide('2026-12-21', '20:55', 1), guide('2026-12-28', '21:00', 2, 'https://www.anime2you.de/news/78/')]).quellen, ['https://example.org', 'https://www.anime2you.de/news/78/'])
pruefe('auch ein neuer Tag zur angekündigten Uhrzeit nennt seinen Guide', plan({ ...ALLE, observed: { 1: '2026-12-21' } }, [guide('2026-12-28', '20:55', 2)]).quellen, ['https://example.org', GUIDE])
pruefe('der Guide eines anderen Senders ist keine Quelle', plan({ ...ALLE, observed: { 1: '2026-12-21' } }, [guide('2026-12-28', '21:00', 2), { ...guide('2026-12-28', '21:00', 2, 'https://www.anime2you.de/news/79/'), sender: 'Anderer' }]).quellen, ['https://example.org', GUIDE])

/* Die Programmseite meldet die zweite Staffel unter dem Namen der ersten: Der Handtermin der zweiten bekommt ihre Folgen über die durchgezählte Liste. */
{
  const staffeln = new Map<number, Title>([[7, { id: 7, franchiseId: 7, jpYear: 2020, titleDe: 'Reihe', format: 'TV', episodes: 2 } as Title], [8, { id: 8, franchiseId: 7, jpYear: 2021, titleDe: 'Reihe 2', format: 'TV', episodes: 3 } as Title]])
  const zweite = hand({ firstEpisodeNumber: undefined, episodeCount: 3 }, { titleId: 8 })
  const zahl = belegeHandTermine([zweite], [sendung('2026-11-05', 'Delta', undefined, 7), sendung('2026-11-07', 'Epsilon', undefined, 7)], staffeln, { 7: WIKI[5]! })
  pruefe('zweite Staffel unter dem Namen der ersten', [zahl, zweite.schedule.observed], [1, { 2: '2026-11-05', 3: '2026-11-07' }])
}

/* Wiederholung nach Wiederholung (Dragon Ball DAIMA): Jeder Handtermin bekommt die Tage seines Durchlaufs, nicht die des nächsten. */
{
  const dreimal = [guide('2026-12-01', '21:15', 1), guide('2026-12-02', '21:15', 2), guide('2026-12-03', '21:15', 3), guide('2026-12-21', '21:15', 1), guide('2026-12-22', '21:15', 2), guide('2026-12-28', '21:15', 3), guide('2027-01-02', '21:15', 1), guide('2027-01-03', '21:15', 2)]
  pruefe('erster Durchlauf: Folge 2 fehlt nicht wegen der späteren', plan({ ...ALLE, firstEpisodeDate: '2026-12-01', episodeCount: 3, observed: { 1: '2026-12-01' } }, dreimal).observed, { 1: '2026-12-01', 2: '2026-12-02', 3: '2026-12-03' })
  pruefe('zweiter Durchlauf: eigene Tage', plan({ ...ALLE, episodeCount: 3 }, dreimal).observed, { 1: '2026-12-21', 2: '2026-12-22', 3: '2026-12-28' })
  pruefe('dritter Durchlauf: so weit, wie gesichtet', plan({ ...ALLE, firstEpisodeDate: '2027-01-02' }, dreimal).observed, { 1: '2027-01-02', 2: '2027-01-03' })
}
pruefe('eine Folge vor der letzten von Hand, aber später gesendet, gehört nicht in den Durchlauf', plan({ ...ALLE, observed: { 1: '2026-12-21', 4: '2026-12-24' } }, [guide('2027-01-05', '20:55', 2)]).observed, { 1: '2026-12-21', 4: '2026-12-24' })
pruefe('am Morgen des Starttags läuft noch die alte Reihe', plan(ALLE, [guide('2026-12-21', '19:54', 5), guide('2026-12-21', '19:55', 1), guide('2026-12-22', '20:55', 2)]).observed, { 1: '2026-12-21', 2: '2026-12-22' })
pruefe('ohne angekündigte Uhrzeit zählt die der ersten Folge', plan({ ...ALLE, time: undefined, zeiten: { 1: '20:55' } }, [guide('2026-12-21', '05:00', 5), guide('2026-12-21', '20:55', 1)]).observed, { 1: '2026-12-21' })

/* Nur die gemeldeten Folgen stehen von Hand da: Der Termin wächst mit den Sichtungen; eine einzelne Folge bleibt ein Tag. */
const offen = { ...ALLE, episodeCount: 2, episodeCountNurGesichtet: true, observed: { 1: '2026-12-21', 2: '2026-12-22' } }
const naechste = [guide('2026-12-23', '20:55', 3), guide('2026-12-24', '20:55', 4)]
pruefe('wächst mit den Sichtungen', [plan(offen, naechste).observed, plan(offen, naechste).anzahl], [{ 1: '2026-12-21', 2: '2026-12-22', 3: '2026-12-23', 4: '2026-12-24' }, 4])
pruefe('belegte Folgenzahl wächst nicht', plan({ ...offen, episodeCountNurGesichtet: undefined }, naechste).anzahl, 2)
pruefe('eine einzelne Folge wächst nicht', plan({ ...offen, episodeCount: 1, observed: { 1: '2026-12-21' } }, naechste).observed, { 1: '2026-12-21' })

if (fehler) {
  console.error(`check-tv-hand-belege: ${fehler} Fehler`)
  process.exit(1)
}
console.log('check-tv-hand-belege: ok')
