/**
 * TV-Guides von Anime2You als Sichtungen (N170): Lesen, Zählen, Abruf, Zusammenlegen mit der Programmseite. Kulissen im Aufbau der echten Seite;
 * ohne Netz und ohne Datenbestand.
 */
import assert from 'node:assert/strict'
import type { Release, Title } from '../shared/types.ts'
import type { TvSendung } from './fetch-tv-programm.ts'
import { blockTage, folgenNummern, guideEintraege, guideWoche, staffelDerNummer, wochenMontag } from './lib/tv-guide-anime2you.ts'
import { doppelteEntfernen, guidesLesen, type GuideUmfeld } from './lib/tv-guide-abruf.ts'
import { releasesAusTvProgramm } from './lib/tv-termine.ts'

type Zeile = [zeit: string, titel: string, meta?: string, badge?: string]
const zeile = ([zeit, titel, meta, badge]: Zeile): string =>
  `<li class="schedule-item">\n<div class="schedule-time">${zeit}</div>\n<div class="schedule-content"><div class="schedule-title-row"><div class="schedule-title">${titel}</div></div>` +
  (meta ? `<div class="schedule-meta">\n ${meta}\t ${badge ? `<div class="schedule-badges"><span class="badge badge--${badge}">x</span></div>` : ''}</div>` : '') +
  `</div></li>`
const block = (kopf: string, ...zeilen: Zeile[]): string => `<div class="day-block"><h3 class="day-title">${kopf}</h3><ul>${zeilen.map(zeile).join('')}</ul></div>`
const karte = (sender: string, ...bloecke: string[]): string => `<h2 class="sender-card__title">${sender}</h2><div>${bloecke.join('')}</div>`

const KW52 = { jahr: 2026, kw: 52 }
assert.deepEqual(guideWoche('TV-Guide: Anime im deutschen Fernsehen in KW 52/2026'), KW52)
assert.deepEqual(guideWoche('TV-Guide: Anime im deutschen Fernsehen in KW 1\\/2027'), { jahr: 2027, kw: 1 })
assert.equal(guideWoche('Anime im deutschen Fernsehen'), undefined)
assert.equal(wochenMontag(2026, 52), '2026-12-21')
assert.equal(wochenMontag(2026, 53), '2026-12-28')
assert.equal(wochenMontag(2027, 1), '2027-01-04')

assert.deepEqual(blockTage('Mittwoch'), [2])
assert.deepEqual(blockTage('Montag bis Mittwoch'), [0, 1, 2])
assert.deepEqual(blockTage('Donnerstag und Freitag'), [3, 4])
assert.deepEqual(blockTage('Nacht von Freitag auf Samstag'), [4])
assert.deepEqual(blockTage('Freitag bis Montag'), [])
assert.deepEqual(blockTage('Feiertag'), [])

assert.deepEqual(folgenNummern('Folge 125'), [125])
assert.deepEqual(folgenNummern('Folge 39-41'), [39, 40, 41])
assert.deepEqual(folgenNummern('Folge 53, 55, 57'), [53, 55, 57])
assert.deepEqual(folgenNummern('Film'), [])
assert.deepEqual(folgenNummern('Folge 5-3'), [])

const seite =
  karte(
    'ProSieben MAXX',
    block(
      'Montag bis Mittwoch',
      ['17:10', 'Dragon Ball', 'Folge 53, 55, 57'],
      ['17:35', 'Detektiv Conan', 'Folge 177-179'],
      ['18:00', 'Detektiv Conan', 'Folge 1-2'],
      ['18:10', 'One Piece Log (OmU)', 'Folge 4, 6, 8'],
    ),
    /* Donnerstag fehlt ganz (Pause); am Freitag läuft Sport statt der Serie. */
    block('Freitag', ['17:00', 'Kein Anime'], ['23:50', 'Chainsaw Man', 'Folge 2'], ['00:15', 'Eminence', 'Folge 32', 'end']),
    block('Nacht von Freitag auf Samstag', ['20:15', 'Two Heroes', 'Film', 'film'], ['00:45', 'Oshi no Ko', 'Folge 1', 'start']),
    block('Samstag', ['05:45', 'Dragon Ball', 'Folge 52', 'repeat'], ['07:00', 'Ponyo', 'Film']),
  ) +
  karte('ProSieben FUN', block('Montag', ['20:55', 'Dragon Ball', 'Folge 10'], ['21:20', 'Dragon Ball', 'Folge 11'])) +
  karte('TOGGO plus', block('Montag', ['21:15', 'Dragon Ball', 'Folge 99']))

const lesung = guideEintraege(seite, KW52)
const kurz = lesung.eintraege.map((e) => `${e.sender.split(' ')[1]} ${e.titel} ${e.nr} ${e.tag} ${e.zeit}-${e.ende.zeit}`)
assert.deepEqual(kurz, [
  'MAXX Dragon Ball 53 2026-12-21 17:10-17:35',
  'MAXX Dragon Ball 55 2026-12-22 17:10-17:35',
  'MAXX Dragon Ball 57 2026-12-23 17:10-17:35',
  'MAXX Detektiv Conan 177 2026-12-21 17:35-18:00',
  'MAXX Detektiv Conan 178 2026-12-22 17:35-18:00',
  'MAXX Detektiv Conan 179 2026-12-23 17:35-18:00',
  'MAXX Chainsaw Man 2 2026-12-25 23:50-00:15',
  'MAXX Eminence 32 2026-12-26 00:15-00:40',
  'MAXX Oshi no Ko 1 2026-12-26 00:45-01:10',
  'FUN Dragon Ball 10 2026-12-21 20:55-21:20',
  'FUN Dragon Ball 11 2026-12-21 21:20-21:45',
])
assert.equal(lesung.unklar.length, 1, 'zwei Folgen auf drei Tage: kein Tag geraten')
assert.match(lesung.unklar[0]!, /Folge 1-2/)

const titel = (id: number, episodes: number | undefined, franchiseId: number, jpYear: number, name: string): Title =>
  ({ id, episodes, franchiseId, jpYear, format: 'TV', titleDe: name, titleRomaji: name, genres: [], streams: [] }) as unknown as Title
const titles = new Map(
  [titel(1, undefined, 1, 1996, 'Detektiv Conan'), titel(2, 153, 2, 1986, 'Dragon Ball'), titel(10, 13, 10, 2016, 'Hero'), titel(11, 25, 10, 2017, 'Hero 2'), titel(12, 25, 10, 2018, 'Hero 3')].map((t) => [t.id, t]),
)
assert.deepEqual(staffelDerNummer(1, 211, titles), { titleId: 1, nr: 211 })
assert.deepEqual(staffelDerNummer(10, 13, titles), { titleId: 10, nr: 13 })
assert.deepEqual(staffelDerNummer(10, 14, titles), { titleId: 11, nr: 1 })
assert.deepEqual(staffelDerNummer(10, 63, titles), { titleId: 12, nr: 25 })
assert.equal(staffelDerNummer(10, 64, titles), undefined)

/* Abruf: nur Neues lesen, Geändertes ersetzen, Ausfall behält den Stand. */
const guide = (inhalt: string, modified: string) => ({ kopf: { id: 7, modified, title: { rendered: 'TV-Guide: Anime im deutschen Fernsehen in KW 52/2026' } }, inhalt })
function umfeld(g: ReturnType<typeof guide>, aufrufe: string[], status = 200): GuideUmfeld {
  const abruf = (async (url: string) => {
    aufrufe.push(url)
    const einzeln = url.includes('/posts/7?')
    return { ok: !einzeln || status === 200, status: einzeln ? status : 200, json: async () => (einzeln ? { link: 'https://www.anime2you.de/news/7/', content: { rendered: g.inhalt } } : [g.kopf]) }
  }) as unknown as typeof fetch
  const namen: Record<string, number> = { 'Dragon Ball': 2, 'Detektiv Conan': 1 }
  return { abruf, titles, zuordnen: (t) => namen[t], versatz: () => '+01:00', heute: '2026-12-22', pause: async () => {} }
}
const maxx = (...z: Zeile[]) => karte('ProSieben MAXX', block('Mittwoch', ...z))
const bestand: Record<string, TvSendung> = {}
const aufrufe: string[] = []
const erst = await guidesLesen(bestand, {}, umfeld(guide(maxx(['17:15', 'Dragon Ball', 'Folge 125'], ['18:00', 'Detektiv Conan', 'Folge 211'], ['18:30', 'Unbekannt', 'Folge 1']), 'a'), aufrufe))
assert.equal(erst.neu, 2)
assert.equal(erst.fehler, undefined)
assert.deepEqual(erst.gelesen, ['ProSieben MAXX'])
assert.deepEqual(erst.stand, { 7: 'a' })
assert.deepEqual(Object.values(bestand)[0], {
  titleId: 2,
  titel: 'Dragon Ball',
  sender: 'ProSieben MAXX',
  start: '2026-12-23T17:15:00+01:00',
  ende: '2026-12-23T18:00:00+01:00',
  gesehenAm: '2026-12-22',
  staffelFolge: 125,
  quelle: 'https://www.anime2you.de/news/7/',
})
aufrufe.length = 0
assert.equal((await guidesLesen(bestand, erst.stand, umfeld(guide('', 'a'), aufrufe))).neu, 0)
assert.equal(aufrufe.length, 1, 'unveränderter Guide wird nicht erneut geholt')
const gesperrt = await guidesLesen(bestand, erst.stand, umfeld(guide('', 'b'), [], 403))
assert.match(gesperrt.fehler!, /HTTP 403/)
assert.deepEqual(gesperrt.stand, {})
assert.equal(Object.keys(bestand).length, 2)
const leer = await guidesLesen(bestand, erst.stand, umfeld(guide('<p>umgebaut</p>', 'b'), []))
assert.match(leer.fehler!, /ohne Folgen/)
assert.equal(Object.keys(bestand).length, 2)
const geaendert = await guidesLesen(bestand, erst.stand, umfeld(guide(maxx(['17:15', 'Dragon Ball', 'Folge 125']), 'c'), []))
assert.equal(geaendert.neu, 0)
assert.deepEqual(Object.values(bestand).map((s) => s.staffelFolge), [125], 'ausgefallene Sendung verschwindet mit der neuen Lesung')

const sendung = (titleId: number, name: string, sender: string, tag: string, zeit: string, mehr: Partial<TvSendung>): TvSendung => ({
  titleId,
  titel: name,
  sender,
  start: `${tag}T${zeit}:00+01:00`,
  ende: `${tag}T23:59:00+01:00`,
  gesehenAm: tag,
  ...mehr,
})
const G = 'https://www.anime2you.de/news/7/'
const ausGuide = (titleId: number, name: string, tag: string, nr: number, zeit = '17:15', sender = 'ProSieben MAXX') =>
  sendung(titleId, name, sender, tag, zeit, { staffelFolge: nr, quelle: G })
const doppelt: Record<string, TvSendung> = {
  'tvde_prosieben-maxx+1': sendung(2, 'Dragon Ball', 'ProSieben MAXX', '2026-12-23', '17:10', {}),
  'a2y_x+nah': ausGuide(2, 'Dragon Ball', '2026-12-23', 125),
  'a2y_x+fern': ausGuide(2, 'Dragon Ball', '2026-12-23', 126, '17:40'),
  'a2y_x+fun': ausGuide(2, 'Dragon Ball', '2026-12-23', 10, '17:15', 'ProSieben FUN'),
}
assert.equal(doppelteEntfernen(doppelt), 1)
assert.deepEqual(Object.keys(doppelt), ['tvde_prosieben-maxx+1', 'a2y_x+fern', 'a2y_x+fun'])

/* Termine: nur Guide, zwei Sender. */
const nur = releasesAusTvProgramm(
  [ausGuide(2, 'Dragon Ball', '2026-12-22', 123), ausGuide(2, 'Dragon Ball', '2026-12-23', 125), ausGuide(2, 'Dragon Ball', '2026-12-21', 10, '20:55', 'ProSieben FUN')],
  titles,
  [],
)
assert.deepEqual(nur.map((r) => [r.sender, r.schedule.observed, r.sources]), [
  ['ProSieben MAXX', { 123: '2026-12-22', 125: '2026-12-23' }, [G]],
  ['ProSieben FUN', { 10: '2026-12-21' }, [G]],
])
assert.equal(nur[0]!.schedule.time, '17:15')
assert.match(nur[0]!.herkunft!, /TV-Guide von Anime2You/)
assert.equal(nur[0]!.tvLetzteSichtung, '2026-12-23')

/* Handeintrag geht vor: ab seinem Start entsteht kein zweiter Termin. */
const hand = { slug: 'hand', titleId: 2, platform: 'tv', sender: 'ProSieben MAXX', schedule: { firstEpisodeDate: '2026-12-01' } } as unknown as Release
assert.deepEqual(releasesAusTvProgramm([ausGuide(2, 'Dragon Ball', '2026-12-23', 125)], titles, [hand]), [])

/* Gezählte Programmsendungen und Guide: der Guide gilt, nur frühere gezählte Folgen bleiben. */
const programm = (tag: string, folge: string) => sendung(1, 'Detektiv Conan', 'ProSieben MAXX', tag, '18:00', { folge })
const [gezaehlt] = releasesAusTvProgramm(
  [programm('2026-11-02', 'A'), programm('2026-11-03', 'B'), programm('2026-11-04', 'C'), ausGuide(1, 'Detektiv Conan', '2026-11-23', 3, '18:05'), ausGuide(1, 'Detektiv Conan', '2026-11-24', 4, '18:05')],
  titles,
  [],
)
assert.deepEqual(gezaehlt!.schedule.observed, { 1: '2026-11-02', 2: '2026-11-03', 3: '2026-11-23', 4: '2026-11-24' })
assert.deepEqual(gezaehlt!.schedule.zeiten, { 1: '18:00', 2: '18:00', 3: '18:05', 4: '18:05' })
assert.equal(gezaehlt!.folgenBelegt, true)
assert.equal(gezaehlt!.schedule.episodeCount, 4)

/* Nummern aus der Folgenliste gelten; der Guide ergänzt die späteren Tage. */
const wiki = { '1': { seite: 'Conan', folgen: [{ nr: 1, dt: 'Der erste Fall' }, { nr: 2, dt: 'Die Entführung' }] } }
const [belegt, ...rest] = releasesAusTvProgramm(
  [programm('2026-11-02', 'Der erste Fall'), programm('2026-11-03', 'Die Entführung'), ausGuide(1, 'Detektiv Conan', '2026-11-23', 2), ausGuide(1, 'Detektiv Conan', '2026-11-24', 3)],
  titles,
  [],
  wiki,
)
assert.equal(rest.length, 0)
assert.deepEqual(belegt!.schedule.observed, { 1: '2026-11-02', 2: '2026-11-03', 3: '2026-11-24' })
assert.equal(belegt!.tvLetzteSichtung, '2026-11-24')
assert.ok(belegt!.sources!.includes(G) && belegt!.sources!.length > 1)

console.log('check-tv-guide: ok')
