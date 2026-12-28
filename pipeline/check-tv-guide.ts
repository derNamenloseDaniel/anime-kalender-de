/**
 * TV-Guides von Anime2You als Sichtungen (N170): Lesen, Abruf, Zuordnung und Zählung, Zusammenlegen mit der Programmseite. Kulissen im Aufbau der echten Seite;
 * ohne Netz und ohne Datenbestand.
 */
import assert from 'node:assert/strict'
import type { Release, Title } from '../shared/types.ts'
import type { TvSendung } from './fetch-tv-programm.ts'
import { blockTage, folgenNummern, guideEintraege, guideWoche, staffelDerNummer, wochenMontag, type GuideEintrag } from './lib/tv-guide-anime2you.ts'
import { guidesLesen, type Guides, type GuideUmfeld } from './lib/tv-guide-abruf.ts'
import { GUIDE_NAMEN, GUIDE_STAFFELN, guideSendungen } from './lib/tv-guide-sendungen.ts'
import { mitGuideTerminen } from './lib/tv-guide-termine.ts'
import { staffelReihe } from './lib/staffel-reihe.ts'
import { baueNews } from './lib/news.ts'
import { releasesAusTvProgramm, sendungenAnhaengen, type WikiListen } from './lib/tv-termine.ts'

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
assert.deepEqual(blockTage('Montag bis Montag'), [])

assert.deepEqual(folgenNummern('Folge 125'), [125])
assert.deepEqual(folgenNummern('Folge 39-41'), [39, 40, 41])
assert.deepEqual(folgenNummern('Folge 53, 55, 57'), [53, 55, 57])
assert.deepEqual(folgenNummern('Film'), [])
assert.deepEqual(folgenNummern('Folge 5-3'), [])
assert.deepEqual(folgenNummern('Folge 5-5'), [])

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
    block('Nacht von Freitag auf Samstag', ['20:15', 'Two Heroes', 'ignoriert', 'film'], ['22:10', 'Kein Anime'], ['00:45', 'Oshi no Ko', 'Folge 1', 'start']),
    /* Ein Tagesblock kann vor fünf Uhr anfangen (gleicher Tag) und nach Mitternacht enden (nächster Tag). */
    block('Samstag', ['04:45', 'Dragon Ball', 'Folge 51'], ['05:45', 'Dragon Ball', 'Folge 52', 'repeat'], ['07:00', 'Ponyo', 'x', 'film'], ['11:00', 'Kiki', 'x', 'film'], ['15:01', 'Kein Anime'], ['23:50', 'Hero', 'Folge 3'], ['00:20', 'Hero', 'Folge 4'], ['00:50', 'Hero', 'Spezial']),
    block('Nacht von Samstag auf Sonntag', ['05:15', 'Hero', 'Folge 5']),
  ) +
  /* Doppelfolge in einer Zeile: beide tragen den Blockbeginn. Gleiche Uhrzeit ist kein Rücksprung. */
  karte('ProSieben FUN', block('Montag', ['20:55', 'Hell&#8217;s &amp; Heaven', 'Folge 10-11'], ['20:55', 'Dragon Ball', 'Folge 11'])) +
  /* Der Guide schreibt den Sender groß, der Bestand nicht; ein Sender außerhalb der Liste wird nicht gelesen. */
  karte('SUPER RTL', block('Samstag', ['12:30', 'Pokémon', 'Folge 4', 'repeat'], ['12:50', 'Pokémon', 'Folge 5'])) +
  karte('TOGGO plus', block('Montag', ['21:15', 'Dragon Ball', 'Folge 99'])) +
  karte('ORF 1', block('Montag', ['06:05', 'Nils', 'Folge 28']))

const lesung = guideEintraege(seite, KW52)
/* Eine Zeile ohne Titel oder ohne Uhrzeit ist keine Sendung. */
const halb = '<li class="schedule-item"><div class="schedule-time">17:00</div><div class="schedule-meta">Folge 1</div></li><li class="schedule-item"><div class="schedule-title">Hero</div><div class="schedule-meta">Folge 1</div></li>'
assert.deepEqual(guideEintraege(`<h2 class="sender-card__title">ProSieben FUN</h2><h3 class="day-title">Montag</h3>${halb}`, KW52), { eintraege: [], sender: ['ProSieben FUN'], unklar: [] })
const kurz = lesung.eintraege.map((e) => `${e.sender.split(' ')[1]} ${e.titel} ${e.nr} ${e.tag} ${e.zeit}-${e.ende ? `${e.ende.tag.slice(8)}. ${e.ende.zeit}` : 'offen'}`)
assert.deepEqual(kurz, [
  'MAXX Dragon Ball 53 2026-12-21 17:10-21. 17:35',
  'MAXX Dragon Ball 55 2026-12-22 17:10-22. 17:35',
  'MAXX Dragon Ball 57 2026-12-23 17:10-23. 17:35',
  'MAXX Detektiv Conan 177 2026-12-21 17:35-21. 18:00',
  'MAXX Detektiv Conan 178 2026-12-22 17:35-22. 18:00',
  'MAXX Detektiv Conan 179 2026-12-23 17:35-23. 18:00',
  'MAXX Chainsaw Man 2 2026-12-25 23:50-26. 00:15',
  'MAXX Eminence 32 2026-12-26 00:15-offen',
  'MAXX Two Heroes undefined 2026-12-25 20:15-25. 22:10',
  'MAXX Oshi no Ko 1 2026-12-26 00:45-offen',
  'MAXX Dragon Ball 51 2026-12-26 04:45-26. 05:45',
  'MAXX Ponyo undefined 2026-12-26 07:00-26. 11:00',
  'MAXX Kiki undefined 2026-12-26 11:00-offen',
  'MAXX Hero 3 2026-12-26 23:50-27. 00:20',
  'MAXX Hero 4 2026-12-27 00:20-27. 00:50',
  'MAXX Hero 5 2026-12-27 05:15-offen',
  'FUN Hell’s & Heaven 10 2026-12-21 20:55-21. 20:55',
  'FUN Hell’s & Heaven 11 2026-12-21 20:55-21. 20:55',
  'FUN Dragon Ball 11 2026-12-21 20:55-offen',
  'RTL Pokémon 5 2026-12-26 12:50-offen',
  'plus Dragon Ball 99 2026-12-21 21:15-offen',
])
assert.deepEqual(lesung.sender, ['ProSieben MAXX', 'ProSieben FUN', 'Super RTL', 'TOGGO plus'])
assert.deepEqual(lesung.unklar, ['ProSieben MAXX Montag bis Mittwoch 18:00 Detektiv Conan: Folge 1-2', 'ProSieben MAXX Samstag 00:50 Hero: Spezial'], 'kein Tag geraten, nichts still verworfen')

const titel = (id: number, episodes: number | undefined, franchiseId: number, jpYear: number, name: string): Title =>
  ({ id, episodes, franchiseId, jpYear, format: 'TV', titleDe: name, titleRomaji: name, genres: [], streams: [] }) as unknown as Title
const titles = new Map(
  [titel(235, undefined, 1, 1996, 'Detektiv Conan'), titel(2, 153, 2, 1986, 'Dragon Ball'), titel(10, 13, 10, 2016, 'Hero'), titel(11, 25, 10, 2017, 'Hero 2'), titel(12, 25, 10, 2018, 'Hero 3'), titel(118399, 24, 30, 2020, 'Yashahime'), titel(131264, 24, 30, 2021, 'Yashahime 2')]
    .concat({ ...titel(20, 1, 20, 2019, 'Fuchs'), format: 'MOVIE' })
    .map((t) => [t.id, t]),
)
assert.deepEqual(staffelDerNummer(235, 211, titles), { titleId: 235, nr: 211 })
assert.deepEqual(staffelDerNummer(10, 13, titles), { titleId: 10, nr: 13 })
assert.deepEqual(staffelDerNummer(10, 14, titles), { titleId: 11, nr: 1 })
assert.deepEqual(staffelDerNummer(10, 63, titles), { titleId: 12, nr: 25 })
assert.equal(staffelDerNummer(10, 64, titles), undefined)

/* Die Reihe folgt Jahr und Jahreszeit, nicht der Kennung; Filme und Titel ohne Folgenzahl zählen nicht. */
const saison = (id: number, jpYear: number, jpSeason: string | undefined, mehr: Partial<Title> = {}): Title => ({ ...titel(id, 12, 40, jpYear, 'S'), jpSeason, ...mehr }) as Title
const reihe = [saison(41, 2021, 'FALL'), saison(42, 2021, 'SUMMER'), saison(44, 2021, 'SPRING'), saison(49, 2021, undefined), saison(43, 2021, 'WINTER'), saison(45, 2020, 'FALL'), saison(46, 2020, 'WINTER', { format: 'MOVIE' }), saison(47, 2020, 'WINTER', { episodes: undefined }), saison(48, 2020, 'WINTER', { franchiseId: 41 })]
assert.deepEqual(staffelReihe(reihe[0]!, new Map(reihe.map((t) => [t.id, t]))).map((t) => t.id), [45, 49, 43, 44, 42, 41])

/* Abruf: nur Neues lesen, Geändertes ersetzen, jeder Ausfall behält die alte Lesung und wird gemeldet. */
const guide = (inhalt: string, modified: string, titel = 'TV-Guide: Anime im deutschen Fernsehen in KW 52/2026') => ({ kopf: { id: 7, modified, title: { rendered: titel } }, inhalt })
function umfeld(g: ReturnType<typeof guide>, aufrufe: string[] = [], { status = 200, heute = '2026-12-22' } = {}): GuideUmfeld {
  const abruf = (async (url: string, init?: { headers?: Record<string, string> }) => {
    aufrufe.push(url)
    assert.match(init?.headers?.['User-Agent'] ?? '', /anime-kalender\.de/, 'der Abruf nennt sich')
    const einzeln = url.includes('/posts/7?')
    return { ok: !einzeln || status === 200, status: einzeln ? status : 200, json: async () => (einzeln ? { link: G, content: { rendered: g.inhalt } } : [g.kopf]) }
  }) as unknown as typeof fetch
  return { abruf, heute, pause: async () => {} }
}
const G = 'https://www.anime2you.de/news/7/'
/** Was `lauf` nach `console.warn` schreibt; das übrige Protokoll bleibt still. */
async function gewarnt(lauf: () => Promise<unknown>): Promise<string[]> {
  const alt = { log: console.log, warn: console.warn }
  const zeilen: string[] = []
  console.log = () => {}
  console.warn = (...t: unknown[]) => void zeilen.push(t.join(' '))
  await lauf().finally(() => Object.assign(console, alt))
  return zeilen
}
const maxx = (...z: Zeile[]) => karte('ProSieben MAXX', block('Mittwoch', ...z))
const db = { sender: 'ProSieben MAXX', titel: 'Dragon Ball', tag: '2026-12-23', zeit: '17:15', ende: { tag: '2026-12-23', zeit: '18:00' }, nr: 125 }
const aufrufe: string[] = []
const erst = await guidesLesen({}, umfeld(guide(maxx(['17:15', 'Dragon Ball', 'Folge 125'], ['18:00', 'Kein Anime']), 'a'), aufrufe))
assert.deepEqual(erst.guides, { 7: { geaendert: 'a', gelesenAm: '2026-12-22', lesart: 2, montag: '2026-12-21', link: G, sender: ['ProSieben MAXX'], eintraege: [db] } })
assert.equal(erst.eintraege, 1)
assert.equal(erst.fehler, undefined)
assert.deepEqual(erst.gelesen, ['ProSieben MAXX'])
assert.equal(aufrufe.length, 2)
assert.match(aufrufe[0]!, /search=TV-Guide&search_columns=post_title&per_page=8&/)
for (const [heute, gelesen] of [['2026-12-20', []], ['2026-12-21', ['ProSieben MAXX']], ['2026-12-27', ['ProSieben MAXX']], ['2026-12-28', []]] as const)
  assert.deepEqual((await guidesLesen(erst.guides, umfeld(guide('', 'a'), [], { heute }))).gelesen, gelesen, `gelesen am ${heute}`)
aufrufe.length = 0
assert.deepEqual((await guidesLesen(erst.guides, umfeld(guide('', 'a'), aufrufe))).guides, erst.guides)
assert.equal(aufrufe.length, 1, 'unveränderter Guide wird nicht erneut geholt')
/* Lesen wir mehr aus dem Guide als früher, wird auch ein unveränderter neu gelesen, einmal. */
const alteLesart = { 7: { ...erst.guides['7']!, lesart: undefined, sender: [], eintraege: [] } } as unknown as Guides
aufrufe.length = 0
const neuGelesen = await guidesLesen(alteLesart, umfeld(guide(maxx(['17:15', 'Dragon Ball', 'Folge 125'], ['18:00', 'Kein Anime']), 'a'), aufrufe))
assert.deepEqual([neuGelesen.guides, aufrufe.length], [erst.guides, 2])
const gesperrt = await guidesLesen(erst.guides, umfeld(guide('', 'b'), [], { status: 403 }))
assert.match(gesperrt.fehler!, /Guide 7: HTTP 403/)
assert.deepEqual(gesperrt.guides, erst.guides, 'alter Stand bleibt, der nächste Lauf liest wieder')
assert.ok((await gewarnt(() => guidesLesen(erst.guides, umfeld(guide('', 'b'), [], { status: 403 })))).some((z) => z.includes('TV-Guide: Guide 7: HTTP 403')), 'der Ausfall steht im Protokoll')
assert.ok((await gewarnt(() => guidesLesen({}, umfeld(guide(maxx(['17:15', 'Dragon Ball', 'Folge 1'], ['18:00', 'Hero', 'Spezial']), 'a'))))).some((z) => z.includes('1 Zeilen nicht übernommen: ProSieben MAXX Mittwoch 18:00 Hero: Spezial')))
let pausen = 0
await guidesLesen({}, { ...umfeld(guide(maxx(['17:15', 'Dragon Ball', 'Folge 1']), 'a')), pause: async () => void pausen++ })
assert.equal(pausen, 1, 'vor jedem Guide eine Pause')
const leer = await guidesLesen(erst.guides, umfeld(guide('<p>umgebaut</p>', 'b')))
assert.match(leer.fehler!, /keine Sendung gelesen/)
assert.deepEqual(leer.guides, erst.guides)
const andererTitel = await guidesLesen(erst.guides, umfeld(guide('', 'b', 'Fernsehprogramm der Woche')))
assert.match(andererTitel.fehler!, /kein TV-Guide unter 1 Artikeln/, 'eine leere Trefferliste ist ein Ausfall, kein „nichts Neues“')
const geaendert = await guidesLesen(erst.guides, umfeld(guide(maxx(['17:20', 'Dragon Ball', 'Folge 125']), 'c')))
assert.deepEqual(geaendert.guides['7']!.eintraege.map((e) => e.zeit), ['17:20'], 'die neue Lesung ersetzt die alte ganz')
const [grenze, davor] = [await guidesLesen(erst.guides, umfeld(guide('', 'a'), [], { heute: '2027-04-20' })), await guidesLesen(erst.guides, umfeld(guide('', 'x'), [], { heute: '2027-04-21', status: 500 }))]
assert.deepEqual([Object.keys(grenze.guides), Object.keys(davor.guides)], [['7'], []], 'nach 120 Tagen fällt der Guide heraus')

/* Zuordnung und Zählung gegen die Programmseite. */
const sendung = (titleId: number, name: string, sender: string, tag: string, zeit: string, mehr: Partial<TvSendung>): TvSendung => ({ titleId, titel: name, sender, start: `${tag}T${zeit}:00+01:00`, ende: `${tag}T23:59:00+01:00`, gesehenAm: tag, ...mehr })
const e = (titel: string, tag: string, zeit: string, nr?: number, sender = 'ProSieben MAXX'): GuideEintrag => ({ sender, titel, tag, zeit, ...(nr === undefined ? {} : { nr }) })
const ein = (...eintraege: GuideEintrag[]): Guides => ({ 7: { geaendert: 'a', gelesenAm: '2026-12-22', montag: '2026-12-21', link: G, sender: ['ProSieben MAXX'], eintraege } })
const liste = (id: number, ...dt: string[]): WikiListen => ({ [id]: { seite: String(id), folgen: dt.map((d, i) => ({ nr: i + 1, dt: d })) } })
const namen: Record<string, number> = { 'Dragon Ball': 2, 'Detektiv Conan': 235, Hero: 10, Fuchs: 20 }
const ordne = (guides: Guides, programm: TvSendung[] = [], wiki: WikiListen = {}) => guideSendungen(guides, programm, { titles, wiki, zuordnen: (t) => namen[t] })
const knapp = (r: { sendungen: TvSendung[] }) => r.sendungen.map((s) => `${s.titleId}/${s.staffelFolge ?? '-'} ${s.start.slice(0, 16)}`)

const einzeln = ordne(ein({ ...e('Dragon Ball', '2026-12-23', '17:15', 125), ende: { tag: '2026-12-24', zeit: '00:05' } }, e('Hero', '2026-07-01', '18:00', 14), e('Fuchs', '2026-12-25', '20:15')))
assert.deepEqual(einzeln.sendungen[0], { titleId: 2, titel: 'Dragon Ball', sender: 'ProSieben MAXX', start: '2026-12-23T17:15:00+01:00', ende: '2026-12-24T00:05:00+01:00', gesehenAm: '2026-12-22', bleibt: true, staffelFolge: 125, quelle: G })
assert.deepEqual(knapp(einzeln), ['2/125 2026-12-23T17:15', '11/1 2026-07-01T18:00', '20/- 2026-12-25T20:15'])
assert.equal(einzeln.sendungen[1]!.start.slice(-6), '+02:00', 'Sommerzeit')
assert.ok(!('ende' in einzeln.sendungen[1]!), 'kein erfundenes Ende')
assert.deepEqual(einzeln.meldungen, [])

const fremd = ordne(ein(e('Unbekannt', '2026-12-23', '17:15', 1), e('Fuchs', '2026-12-23', '18:00', 1), e('Dragon Ball', '2026-12-23', '19:00'), e('Hero', '2026-12-23', '20:00', 64)))
assert.deepEqual(knapp(fremd), [])
assert.deepEqual(fremd.meldungen, ['TV-Guide: 3 Titel ohne Eintrag im Bestand: Unbekannt, Fuchs, Dragon Ball', 'TV-Guide: 1 Folgen jenseits der letzten Staffel: Hero 64 (ProSieben MAXX 2026-12-23 20:00)'])
assert.deepEqual(knapp(ordne(ein(e('Yashahime: Princess Half-Demon', '2026-12-23', '16:45', 25)))), ['131264/1 2026-12-23T16:45'], 'Name zweier Staffeln: durchgezählt ab der ersten')

/* Staffelnamen zählen im Guide wieder ab 1, unser Titel zählt durch: „Wunder in Sicht“ 5 ist Folge 141 (Super RTL, 02.01.2027). */
for (const [name, id, nr, soll] of [['Pokémon Horizonte: Gute Aussichten', 158871, 45, 134], ['Pokémon Horizonte: Wunder in Sicht', 158871, 5, 141], ['Pokémon Meister-Reisen', 112153, 7, 55]] as [string, number, number, number][]) {
  const t = titel(id, 162, id, 2023, 'Anders geschrieben')
  const r = guideSendungen(ein(e(name, '2026-12-23', '17:15', nr)), [], { titles: new Map([[id, t]]), wiki: {}, zuordnen: () => undefined })
  assert.deepEqual(knapp(r), [`${id}/${soll} 2026-12-23T17:15`], name)
}
assert.equal(Object.keys(GUIDE_STAFFELN).length, 3, 'jeder Staffelname hat oben seinen Fall')

/* Jeder Name in GUIDE_NAMEN führt zu seinem Titel, so geschrieben wie im Guide. */
for (const [name, id, nr] of [['Yashahime: Princess Half-Demon', 118399, 1], ['Frieren: Nach dem Ende der Reise', 154587, 1], ['Magical Girl Special Ops Asuka', 103222, 1], ['Tränen der Erinnerung', 1029], ['Stimme des Herzens', 585], ['Detektiv Conan: Das 1-Million-Dollar-Pentagram', 169754], ['Oshi no Ko: Mein Star', 150672, 1], ['Pokémon Reisen', 112153, 1]] as [string, number, number?][]) {
  const t = { ...titel(id, 99, id, 2000, 'Anders geschrieben'), format: nr ? 'TV' : 'MOVIE' } as Title
  const r = guideSendungen(ein(e(name, '2026-12-23', '17:15', nr)), [], { titles: new Map([[id, t]]), wiki: {}, zuordnen: () => undefined })
  assert.deepEqual(r.sendungen.map((s) => s.titleId), [id], name)
}
assert.equal(Object.keys(GUIDE_NAMEN).length, 8, 'jeder Name hat oben seinen Fall')

/* Die Programmseite geht auf ihrem Sendeplatz vor: gleicher Platz bis 10 Minuten, eigener Sender. */
const dbFolgen = liste(2, 'Erster Teil', 'Zweiter Teil', 'Dritter Teil', 'Vierter Teil')
const prog = (tag: string, zeit: string, folge?: string, sender = 'ProSieben MAXX') => sendung(2, 'Dragon Ball', sender, tag, zeit, folge ? { folge } : {})
const platz = ordne(ein(e('Dragon Ball', '2026-12-23', '17:20', 1), e('Dragon Ball', '2026-12-23', '17:41', 2), e('Dragon Ball', '2026-12-23', '17:10', 3, 'ProSieben FUN')), [prog('2026-12-23', '17:10', 'Erster Teil'), prog('2026-12-23', '17:30')], dbFolgen)
assert.deepEqual(knapp(platz), ['2/2 2026-12-23T17:41', '2/3 2026-12-23T17:10'])
assert.equal(platz.doppelt, 1)
assert.deepEqual(platz.meldungen, [])
const ohneFolge = ordne(ein(e('Dragon Ball', '2026-12-23', '17:30', 9)), [prog('2026-12-23', '17:30')], dbFolgen)
assert.deepEqual([ohneFolge.sendungen, ohneFolge.doppelt, ohneFolge.meldungen], [[], 1, []], 'ohne belegte Nummer auf der Programmseite gibt es nichts zu vergleichen')
const besetzt = ordne(ein(e('Hero', '2026-12-23', '17:10', 1)), [prog('2026-12-23', '17:10')])
assert.deepEqual([besetzt.sendungen, besetzt.doppelt], [[], 0])
assert.match(besetzt.meldungen[0]!, /es gilt die Programmseite: Hero 1 \(ProSieben MAXX 2026-12-23 17:10\) gegen Dragon Ball/)

/* Zählt der Guide einen Titel überwiegend anders, gelten nur Tag und Uhrzeit; eine einzelne Abweichung bleibt eine Meldung. */
const drei = [prog('2026-12-21', '17:10', 'Erster Teil'), prog('2026-12-22', '17:10', 'Zweiter Teil'), prog('2026-12-23', '17:10', 'Dritter Teil')]
const zaehlung = (a: number, b: number, c: number) => ordne(ein(e('Dragon Ball', '2026-12-21', '17:10', a), e('Dragon Ball', '2026-12-22', '17:10', b), e('Dragon Ball', '2026-12-23', '17:10', c), e('Dragon Ball', '2026-12-30', '17:10', 40)), drei, dbFolgen)
assert.deepEqual(knapp(zaehlung(1, 2, 3)), ['2/40 2026-12-30T17:10'])
assert.deepEqual(zaehlung(1, 2, 3).meldungen, [])
assert.deepEqual(knapp(zaehlung(1, 2, 9)), ['2/40 2026-12-30T17:10'])
assert.deepEqual(zaehlung(1, 2, 9).meldungen, ['TV-Guide zählt 2|ProSieben MAXX an einzelnen Tagen anders: 2026-12-23 Guide 9, Programm 3'])
assert.deepEqual(knapp(zaehlung(1, 8, 9)), ['2/- 2026-12-30T17:10'])
assert.match(zaehlung(1, 8, 9).meldungen[0]!, /anders, nur Tag und Uhrzeit gelten; in ZAEHLT_ANDERS eintragen .*2026-12-22 Guide 8, Programm 2; 2026-12-23 Guide 9, Programm 3/)
assert.deepEqual(knapp(zaehlung(9, 9, 9)), ['2/- 2026-12-30T17:10'])
const unentschieden = ordne(ein(e('Dragon Ball', '2026-12-21', '17:10', 1), e('Dragon Ball', '2026-12-22', '17:10', 9), e('Dragon Ball', '2026-12-30', '17:10', 40)), drei, dbFolgen)
assert.deepEqual(knapp(unentschieden), ['2/40 2026-12-30T17:10'], 'gleich oft: die Nummer gilt')
/* Verglichen wird in Staffelzählung über die ganze Reihe, und mit der Zählung der Liste (mit Adresse ab 1, sonst ab ihrer ersten Folge). */
const zweiteStaffel = ordne(ein(e('Hero', '2026-12-21', '17:10', 14)), [sendung(11, 'Hero 2', 'ProSieben MAXX', '2026-12-21', '17:10', { folge: 'Erster Teil' })], liste(11, 'Erster Teil'))
assert.deepEqual([zweiteStaffel.sendungen, zweiteStaffel.doppelt, zweiteStaffel.meldungen], [[], 1, []])
const dritte = (url?: string) => ordne(ein(e('Dragon Ball', '2026-12-21', '17:10', 3)), [prog('2026-12-21', '17:10', 'Dritter Teil')], { 2: { seite: 'x', ...(url ? { url } : {}), folgen: [{ nr: 3, dt: 'Dritter Teil' }] } }).meldungen.length
assert.deepEqual([dritte('https://example.org'), dritte()], [0, 1])
const staffeln = ordne(ein(e('Hero', '2026-12-21', '17:10', 5), e('Hero', '2026-12-22', '17:10', 6)), [sendung(10, 'Hero', 'ProSieben MAXX', '2026-12-21', '17:10', { folge: 'Erster Teil' })], liste(10, 'Erster Teil'))
assert.deepEqual(staffeln.sendungen, [], 'ohne verlässliche Nummer ist die Staffel offen')
assert.match(staffeln.meldungen.at(-1)!, /1 Sendungen ohne sichere Staffel: Hero 6/)
/* Bekannte Abweichung: gilt auch, wenn die Programmseite den Zeitraum nicht mehr führt, aber nur beim genannten Sender. */
const bekannt = ordne(ein(e('Detektiv Conan', '2026-12-23', '18:00', 211), e('Detektiv Conan', '2026-12-23', '18:00', 211, 'ProSieben FUN')))
assert.deepEqual(knapp(bekannt), ['235/- 2026-12-23T18:00', '235/211 2026-12-23T18:00'])

const bekanntAmPlatz = ordne(ein(e('Detektiv Conan', '2026-12-21', '18:00', 177)), [sendung(235, 'Detektiv Conan', 'ProSieben MAXX', '2026-12-21', '18:00', { folge: 'Erster Teil' })], liste(235, 'Erster Teil'))
assert.deepEqual(bekanntAmPlatz.meldungen, ['TV-Guide zählt 235|ProSieben MAXX anders (bekannt, 1 von 1 Sendungen), nur Tag und Uhrzeit gelten'], 'das Bekannte in einer kurzen Zeile')

/* Dieselbe Folge an zwei nahen Tagen wird gemeldet, eine spätere Ausstrahlung nicht. */
const tagStreit = (tag: string) => ordne(ein(e('Dragon Ball', tag, '17:10', 1)), [prog('2026-12-21', '17:10', 'Erster Teil')], dbFolgen).meldungen
assert.deepEqual(tagStreit('2026-12-28'), ['TV-Guide: 1 Folgen an einem anderen Tag als auf der Programmseite: Dragon Ball 1 (ProSieben MAXX 2026-12-28 17:10), Programmseite am 2026-12-21'])
assert.deepEqual(tagStreit('2026-12-29'), [])
const conanNah = ordne(ein(e('Detektiv Conan', '2026-12-28', '18:00', 1)), [sendung(235, 'Detektiv Conan', 'ProSieben MAXX', '2026-12-21', '18:00', { folge: 'Erster Teil' })], liste(235, 'Erster Teil'))
assert.deepEqual(conanNah.meldungen, [], 'verschiedene Zählungen: gleiche Nummer ist nicht dieselbe Folge')

/* Termine: nur Guide, zwei Sender. */
const ausGuide = (titleId: number, name: string, tag: string, nr?: number, zeit = '17:15', sender = 'ProSieben MAXX') => sendung(titleId, name, sender, tag, zeit, { ...(nr === undefined ? {} : { staffelFolge: nr }), quelle: G })
const nur = releasesAusTvProgramm([ausGuide(2, 'Dragon Ball', '2026-12-22', 123), ausGuide(2, 'Dragon Ball', '2026-12-23', 125), ausGuide(2, 'Dragon Ball', '2026-12-21', 10, '20:55', 'ProSieben FUN')], titles, [])
assert.deepEqual(nur.map((r) => [r.sender, r.schedule.observed, r.sources, r.folgenBelegt]), [
  ['ProSieben MAXX', { 123: '2026-12-22', 125: '2026-12-23' }, [G], true],
  ['ProSieben FUN', { 10: '2026-12-21' }, [G], true],
])
assert.equal(nur[0]!.schedule.time, '17:15')
assert.match(nur[0]!.herkunft!, /TV-Guide von Anime2You/)
assert.equal(nur[0]!.tvLetzteSichtung, '2026-12-23')

/* Handeintrag geht vor: ab seinem Start entsteht kein zweiter Termin. */
const hand = { slug: 'hand', titleId: 2, platform: 'tv', sender: 'ProSieben MAXX', schedule: { firstEpisodeDate: '2026-12-01' } } as unknown as Release
assert.deepEqual(releasesAusTvProgramm([ausGuide(2, 'Dragon Ball', '2026-12-23', 125)], titles, [hand]), [])

/* Die Programmseite kennt keine Nummern: Alle ihre Tage bleiben, der Guide füllt den fehlenden, gezählt wird nach Tag. */
const conanAm = (tag: string, folge: string) => sendung(235, 'Detektiv Conan', 'ProSieben MAXX', tag, '18:00', { folge })
const gezaehlt = releasesAusTvProgramm([conanAm('2026-11-02', 'A'), conanAm('2026-11-04', 'C'), ausGuide(235, 'Detektiv Conan', '2026-11-03', 177, '18:05'), ausGuide(235, 'Detektiv Conan', '2026-11-04', 178, '19:05')], titles, [])
assert.equal(gezaehlt.length, 1)
assert.deepEqual(gezaehlt[0]!.schedule.observed, { 1: '2026-11-02', 2: '2026-11-03', 3: '2026-11-04' })
assert.deepEqual(gezaehlt[0]!.schedule.zeiten, { 1: '18:00', 2: '18:05', 3: '18:00' })
assert.equal(gezaehlt[0]!.schedule.time, undefined)
assert.equal(gezaehlt[0]!.schedule.episodeCount, 3)
assert.equal(gezaehlt[0]!.folgenBelegt, undefined, 'gezählte Tage werden nicht zu belegten Folgen')
assert.ok(gezaehlt[0]!.sources!.includes(G) && gezaehlt[0]!.sources!.length === 2, 'beide Quellen')
const rand = releasesAusTvProgramm([conanAm('2026-11-04', 'C'), ausGuide(235, 'Detektiv Conan', '2026-11-03', 177), ausGuide(235, 'Detektiv Conan', '2026-11-05', 178)], titles, [])[0]!
assert.deepEqual([rand.schedule.firstEpisodeDate, rand.tvLetzteSichtung], ['2026-11-03', '2026-11-05'])

/* Nummern aus der Folgenliste gelten samt Tag; der Guide ergänzt nur die fehlende Folge. */
const wiki = liste(235, 'Der erste Fall', 'Die Entführung')
const mitListe = [conanAm('2026-11-02', 'Der erste Fall'), conanAm('2026-11-03', 'Die Entführung')]
const [belegt, ...rest] = releasesAusTvProgramm([...mitListe, ausGuide(235, 'Detektiv Conan', '2026-11-23', 2), ausGuide(235, 'Detektiv Conan', '2026-11-24', 4)], titles, [], wiki)
assert.equal(rest.length, 0)
assert.deepEqual(belegt!.schedule.observed, { 1: '2026-11-02', 2: '2026-11-03', 4: '2026-11-24' })
assert.deepEqual(belegt!.schedule.zeiten, { 1: '18:00', 2: '18:00', 4: '17:15' })
assert.equal(belegt!.schedule.episodeCount, 4)
assert.equal(belegt!.tvLetzteSichtung, '2026-11-24')
assert.match(belegt!.herkunft!, /Weitere Sendetage aus dem TV-Guide/)
assert.ok(belegt!.sources!.includes(G) && belegt!.sources!.length > 1)
const ohneNeues = releasesAusTvProgramm([...mitListe, ausGuide(235, 'Detektiv Conan', '2026-11-23', 2)], titles, [], wiki)
assert.deepEqual(ohneNeues, releasesAusTvProgramm(mitListe, titles, [], wiki), 'nichts Neues: Termin samt Quellen unverändert')

/* Das Zusammenlegen im Ganzen: erste Folge, Starttag, einheitliche Uhrzeit und Quellen stimmen, der Guide-Termin kommt nicht noch einmal dazu. */
const termin = (observed: Record<number, string>, mehr: Partial<Release['schedule']>, rest: Partial<Release>): Release =>
  ({ slug: 's', titleId: 2, platform: 'tv', sender: 'ProSieben MAXX', folgenBelegt: true, herkunft: 'H.', ...rest, schedule: { firstEpisodeDate: Object.values(observed).sort()[0], episodeCount: 1, episodeCountAssumed: true, observed, ...mehr } }) as unknown as Release
const [basisTermin, guideTermin] = [
  termin({ 7: '2026-12-02' }, { time: '17:15', firstEpisodeNumber: 7 }, { tvLetzteSichtung: '2026-12-02', sources: ['p'] }),
  termin({ 5: '2026-12-01', 7: '2026-12-09' }, { time: '17:15', firstEpisodeNumber: 5 }, { tvLetzteSichtung: '2026-12-09', herkunft: 'G.', sources: ['p', 'g'] }),
]
assert.deepEqual(mitGuideTerminen([basisTermin], [guideTermin], () => false), [
  { ...basisTermin, tvLetzteSichtung: '2026-12-09', herkunft: 'H. Weitere Sendetage aus dem TV-Guide von Anime2You.', sources: ['p', 'g'], schedule: { firstEpisodeDate: '2026-12-01', time: '17:15', firstEpisodeNumber: 5, episodeCount: 3, episodeCountAssumed: true, observed: { 5: '2026-12-01', 7: '2026-12-02' } } },
])
const abEins = mitGuideTerminen([termin({ 1: '2026-12-02' }, { time: '17:15' }, { tvLetzteSichtung: '2026-12-02', sources: ['p'] })], [termin({ 2: '2026-12-01' }, { time: '18:00', firstEpisodeNumber: 2 }, { tvLetzteSichtung: '2026-12-01', sources: ['g'] })], () => false)
assert.deepEqual(abEins[0]!.schedule, { firstEpisodeDate: '2026-12-01', zeiten: { 1: '17:15', 2: '18:00' }, episodeCount: 2, episodeCountAssumed: true, observed: { 1: '2026-12-02', 2: '2026-12-01' } })

/* Ohne brauchbare Nummer stehen die Sendetage neben den belegten Folgen in einem eigenen Termin. */
const zwei = releasesAusTvProgramm([...mitListe, ausGuide(235, 'Detektiv Conan', '2026-11-24')], titles, [], wiki)
assert.deepEqual(zwei.map((r) => [r.slug, r.schedule.observed, r.folgenBelegt, r.sources!.includes(G)]), [
  ['auto-235-tv-prosieben-maxx', { 1: '2026-11-02', 2: '2026-11-03' }, true, false],
  ['auto-235-tv-prosieben-maxx-guide', { 1: '2026-11-24' }, undefined, true],
])
assert.match(zwei[1]!.herkunft!, /Folgennummer in unserer Zählung ist nicht belegt/)

/* Der zweite Termin ist keine Meldung „neu im Fernsehen“, der erste schon; ein anderer Sender und ein anderer Titel bleiben Meldungen. */
const gemeldet = (...r: Release[]) => baueNews([...titles.values()], r, [], [], { zuerst: {} }, [], [], new Set(), [], []).flatMap((n) => n.meldungen.map((m) => m.release)).sort()
const kuenftig = (r: Release, tag: string, mehr: Partial<Release> = {}): Release => ({ ...r, tvLetzteSichtung: '2999-02-01', ...mehr, schedule: { ...r.schedule, firstEpisodeDate: tag } })
const [eins, danach] = [kuenftig(zwei[0]!, '2999-01-01'), kuenftig(zwei[1]!, '2999-01-02')]
assert.deepEqual(gemeldet(eins, danach), ['auto-235-tv-prosieben-maxx'])
assert.deepEqual(gemeldet(eins, kuenftig(danach, '2999-01-01')).length, 2, 'gleicher Tag: kein früherer Termin')
assert.deepEqual(gemeldet(eins, kuenftig(danach, '2999-01-02', { sender: 'ProSieben FUN' })).length, 2)
assert.deepEqual(gemeldet(eins, kuenftig(danach, '2999-01-02', { titleId: 2 })).length, 2)
assert.deepEqual(gemeldet({ ...eins, platform: 'joyn' }, danach).length, 2)
assert.deepEqual(gemeldet(eins, kuenftig(danach, '2999-01-02', { tvLetzteSichtung: undefined })).length, 2, 'ein Termin von Hand bleibt eine Meldung')

/* Ein Film bleibt ein Werk: Der Guide legt ihn an, macht aus der zweiten Sendung aber keine Folge 2. */
const film = (tag: string, mehr: Partial<TvSendung>) => sendung(20, 'Fuchs', 'ProSieben MAXX', tag, '20:15', mehr)
assert.deepEqual(releasesAusTvProgramm([film('2027-01-08', { quelle: G })], titles, []).map((r) => [r.slug, r.schedule.observed]), [['auto-20-tv-prosieben-maxx', { 1: '2027-01-08' }]])
assert.deepEqual(releasesAusTvProgramm([film('2027-01-08', {}), film('2027-01-15', { quelle: G })], titles, []).map((r) => r.schedule.observed), [{ 1: '2027-01-08' }])

/* Black Fox (08.01.2027): Das Ende kommt aus dem Guide an den vorhandenen Termin; ohne Ende bleibt es offen. */
const kino = (): Release => ({ slug: 'film', titleId: 20, platform: 'tv', sender: 'ProSieben MAXX', releaseType: 'movie', schedule: { firstEpisodeDate: '2027-01-08', time: '20:15' } }) as unknown as Release
const [mitEnde, ohneEnde] = [kino(), kino()]
sendungenAnhaengen([mitEnde], [film('2027-01-08', { ende: '2027-01-08T22:10:00+01:00', quelle: G })], '2027-01-07')
sendungenAnhaengen([ohneEnde], [{ ...film('2027-01-08', { quelle: G }), ende: undefined }], '2027-01-07')
assert.deepEqual(mitEnde!.sendungen, [{ start: '2027-01-08T20:15', ende: '2027-01-08T22:10' }])
assert.equal(ohneEnde!.sendungen, undefined)

console.log('check-tv-guide: ok')
