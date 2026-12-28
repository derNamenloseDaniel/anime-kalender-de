/** Fälle für den Reiter „Verpasst?“ (`ordneVerpasst`) und die Zählung von „gesehen bis“, auf der er steht (`neuesteErschienen`). */
import assert from 'node:assert/strict'
import type { PlatformId, ReleaseEvent, ReleaseType } from '../shared/types.ts'
import { neuesteErschienen } from '../web/src/lib/gesehen.ts'
import { ordneVerpasst, type Verfuegbar, type VerpasstEintrag } from '../web/src/lib/verpasst.ts'

const HEUTE = '2026-12-07'
const JETZT = '18:00'

let n = 0
const t = (titleId: number, date: string, platform: PlatformId, extra: Partial<ReleaseEvent> = {}): ReleaseEvent => ({
  id: `t${++n}`,
  releaseSlug: `r${titleId}-${platform}`,
  titleId,
  date,
  platform,
  releaseType: (extra.releaseType ?? 'weekly') as ReleaseType,
  name: `Titel ${titleId}`,
  ...extra,
})
const folge = (titleId: number, episode: number, date: string, extra: Partial<ReleaseEvent> = {}) => t(titleId, date, 'crunchyroll', { episode, ...extra })

/** Das Panel nennt nichts über den Kalender hinaus. */
const nurKalender: Verfuegbar = () => undefined

function ordne(termine: ReleaseEvent[], bis: Record<number, number> = {}, jetzt = JETZT, heute = HEUTE, verfuegbar = nurKalender): Map<number, VerpasstEintrag> {
  const favoriten = new Set(termine.map((e) => e.titleId))
  return new Map(ordneVerpasst(termine, favoriten, bis, heute, jetzt, verfuegbar).map((e) => [e.titelId, e]))
}
const kurz = (e: VerpasstEintrag | undefined) => e && { bereich: e.bereich, folgen: e.folgen, tage: e.tage.length, wo: e.wo, allesGesehen: e.allesGesehen }

/* Ohne Sichtung: Die fällige Folge zählt nicht (wie Kasten und Pille), erst mit verlässlichem Takt oder nach 24 Stunden. */
{
  const alt = folge(900091, 8, '2026-11-30', { time: '16:15' })
  const faellig = folge(900091, 9, HEUTE, { time: '16:15', ohneSichtung: true })
  assert.deepEqual(ordne([alt, faellig]).get(900091)?.folgen, [8, 8], 'fällig: Folge 9 zählt nicht')
  assert.equal(neuesteErschienen([alt, faellig], 900091, HEUTE, JETZT), 8, 'fällig: „gesehen bis“ endet bei 8')
  assert.equal(neuesteErschienen([alt, { ...faellig, verlaesslich: true }], 900091, HEUTE, JETZT), 9, 'verlässlicher Takt: zählt ab der Uhrzeit')
  assert.equal(neuesteErschienen([alt, { ...faellig, verlaesslich: true }], 900091, HEUTE, '16:00'), 8, 'verlässlich, aber vor der Uhrzeit: zählt nicht')
  assert.equal(neuesteErschienen([alt, faellig], 900091, '2026-12-08', '16:15'), 8, 'genau 24 h später noch fällig')
  assert.equal(neuesteErschienen([alt, faellig], 900091, '2026-12-08', '16:16'), 9, 'nach 24 h gilt sie als erschienen')
}

/* Ohne Uhrzeit (The Ramparts of Ice, 24.12.2026): am Tag selbst 12, ab 23:59 13; der Katalogstart zählt ab 00:00, mit Uhrzeit bleibt alles. */
{
  const netflix = (episode: number, date: string, extra: Partial<ReleaseEvent> = {}) => t(900092, date, 'netflix', { episode, ...extra })
  const reihe = [netflix(12, '2026-12-17'), netflix(13, '2026-12-24')]
  assert.equal(neuesteErschienen(reihe, 900092, '2026-12-24', '12:00'), 12, 'mittags: 12 von 13')
  assert.deepEqual(ordne(reihe, {}, '12:00', '2026-12-24').get(900092)?.folgen, [12, 12])
  assert.equal(neuesteErschienen(reihe, 900092, '2026-12-24', '23:59'), 13, '23:59: 13 von 13')
  assert.equal(neuesteErschienen(reihe, 900092, '2026-12-25', '00:00'), 13, 'am Folgetag erst recht')
  assert.equal(neuesteErschienen([netflix(13, '2026-12-24', { time: '09:00' })], 900092, '2026-12-24', '12:00'), 13, 'mit Uhrzeit unverändert')
  const katalog = t(900093, '2026-12-24', 'netflix', { releaseType: 'batch', episodeCount: 12, katalog: 'belegt' })
  assert.equal(neuesteErschienen([katalog], 900093, '2026-12-24', '00:00'), 12, 'Katalogstart ohne Uhrzeit: ab 00:00')
}

/* Bereich 1: alles Ungesehene kam an einem Tag. */
{
  const m = ordne([folge(900001, 1, '2026-12-05')])
  assert.deepEqual(kurz(m.get(900001)), { bereich: 'einmal', folgen: [1, 1], tage: 1, wo: ['Crunchyroll'], allesGesehen: 1 }, 'leeres „gesehen bis“ = 0 gesehen: Folge 1 erschienen')
}
{
  const m = ordne([folge(900002, 12, '2026-11-28'), folge(900002, 13, '2026-12-05')], { 900002: 12 })
  assert.deepEqual(kurz(m.get(900002)), { bereich: 'einmal', folgen: [13, 13], tage: 1, wo: ['Crunchyroll'], allesGesehen: 13 }, 'eine neue Folge seit dem Eintrag')
}
{
  const katalog = t(900003, '2026-12-01', 'netflix', { releaseType: 'batch', episodeCount: 12, katalog: 'belegt', time: '09:00' })
  const m = ordne([katalog])
  assert.deepEqual(kurz(m.get(900003)), { bereich: 'einmal', folgen: [1, 12], tage: 1, wo: ['Netflix'], allesGesehen: 12 }, 'Katalog-Release: zwölf Folgen, ein Erscheinen')
}
{
  const m = ordne([folge(900004, 1, '2026-12-01', { time: '17:00' }), folge(900004, 2, '2026-12-01', { time: '17:30' })])
  assert.equal(m.get(900004)?.bereich, 'einmal', 'Doppelfolge am selben Tag ist ein Erscheinen')
}
{
  /* Dieselbe Folge einen Tag später bei einem zweiten Anbieter: kein zweiter Termin, aber beide Wege. */
  const m = ordne([folge(900005, 5, '2026-12-01'), t(900005, '2026-12-02', 'primevideo', { episode: 5 })], { 900005: 4 })
  assert.deepEqual(kurz(m.get(900005)), { bereich: 'einmal', folgen: [5, 5], tage: 1, wo: ['Crunchyroll', 'Prime Video'], allesGesehen: 5 }, 'zweiter Anbieter')
}
{
  const m = ordne([t(900006, '2026-11-20', 'netflix', { releaseType: 'movie' })])
  assert.deepEqual(kurz(m.get(900006)), { bereich: 'einmal', folgen: [1, 1], tage: 1, wo: ['Netflix'], allesGesehen: 1 }, 'Film im Stream ist Folge 1')
  assert.equal(ordne([t(900006, '2026-11-20', 'netflix', { releaseType: 'movie' })], { 900006: 1 }).size, 0, 'Film als gesehen eingetragen')
}

/* Bereich 2: mehrere Erscheinungstage. */
{
  const m = ordne([folge(900010, 10, '2026-11-16'), folge(900010, 11, '2026-11-23'), folge(900010, 12, '2026-11-30'), folge(900010, 13, '2026-12-07', { time: '19:00' })], { 900010: 10 })
  assert.deepEqual(kurz(m.get(900010)), { bereich: 'mehrmals', folgen: [11, 12], tage: 2, wo: ['Crunchyroll'], allesGesehen: 12 }, 'zwei Folgen an zwei Tagen, die künftige zählt nicht')
}
{
  const m = ordne([folge(900011, 1, '2026-11-30'), folge(900011, 2, '2026-12-07', { time: '17:00' })])
  assert.equal(m.get(900011)?.bereich, 'mehrmals', 'leeres „gesehen bis“ mit zwei Folgen an zwei Tagen')
}
{
  /* Folge 5 kam bei Prime erst am Tag von Folge 6: Sie erschien trotzdem früher, also zwei Termine. */
  const termine = [folge(900012, 5, '2026-11-24'), folge(900012, 6, '2026-12-01'), t(900012, '2026-12-01', 'primevideo', { episode: 5 })]
  assert.deepEqual(kurz(ordne(termine, { 900012: 4 }).get(900012)), { bereich: 'mehrmals', folgen: [5, 6], tage: 2, wo: ['Crunchyroll', 'Prime Video'], allesGesehen: 6 }, 'erster Tag je Folge zählt')
}

/* Bereich 3: Kino. */
{
  const kino = t(900020, '2026-11-12', 'kino', { releaseType: 'movie' })
  assert.deepEqual(kurz(ordne([kino]).get(900020)), { bereich: 'kino', folgen: undefined, tage: 1, wo: ['Kino'], allesGesehen: 1 }, 'Kinofilm, nichts eingetragen')
  assert.equal(ordne([kino], { 900020: 1 }).size, 0, 'Kinofilm als gesehen eingetragen')
  const mitStream = ordne([kino, t(900020, '2026-12-01', 'primevideo', { releaseType: 'movie' })])
  assert.equal(mitStream.get(900020)?.bereich, 'einmal', 'Kinofilm, der schon im Stream ist: Stream geht vor')
}

/* Bereich 4: Fernsehen und Handel, nur ohne Stream-Folge. */
{
  const tv = [t(900030, '2026-12-01', 'tv', { episode: 3, sender: 'TOGGO plus' }), t(900030, '2026-12-02', 'tv', { episode: 4, sender: 'TOGGO plus' })]
  assert.deepEqual(kurz(ordne(tv).get(900030)), { bereich: 'tvHandel', folgen: undefined, tage: 2, wo: ['TOGGO plus'], allesGesehen: 4 }, 'nur Fernsehen, nichts eingetragen')
  assert.deepEqual(kurz(ordne(tv, { 900030: 3 }).get(900030)), { bereich: 'tvHandel', folgen: undefined, tage: 1, wo: ['TOGGO plus'], allesGesehen: 4 }, 'Fernsehen: Folge 3 gesehen, Folge 4 offen')
  assert.equal(ordne(tv, { 900030: 4 }).size, 0, 'Fernsehen: alles gesehen')
  const disc = t(900031, '2026-11-27', 'disc', { releaseType: 'disc' })
  assert.deepEqual(kurz(ordne([disc]).get(900031)), { bereich: 'tvHandel', folgen: undefined, tage: 1, wo: ['DVD / Blu-ray'], allesGesehen: 1 }, 'Disc im Handel')
}
{
  /* Stream und Fernsehen: der Stream entscheidet, auch wenn das Fernsehen weiter ist. */
  const termine = [folge(900032, 6, '2026-11-30'), t(900032, '2026-12-03', 'tv', { episode: 40, sender: 'ProSieben MAXX' })]
  assert.equal(ordne(termine).get(900032)?.bereich, 'einmal', 'Stream ungesehen: Bereich des Streams')
  assert.equal(ordne(termine, { 900032: 6 }).size, 0, 'Stream gesehen: die Fernsehfolge macht ihn nicht wieder offen')
}

/* Bereich „Schon im Katalog“: Das Panel nennt mehr Stream-Folgen, als der Kalender Termine hat (Black Clover: 170 Folgen, einziger Termin eine Disc). */
{
  const da = (folgen: number, wo: string[], film = false): Verfuegbar => () => ({ folgen, wo, film })
  const disc = t(900033, '2026-08-07', 'disc', { releaseType: 'disc' })
  const bei = (bis: number, v = da(170, ['Crunchyroll', 'Netflix'])) => ordne([disc], bis ? { 900033: bis } : {}, JETZT, HEUTE, v).get(900033)
  const katalog = (von: number) => ({ titelId: 900033, bereich: 'katalog', folgen: [von, 170], anzahl: 171 - von, film: false, tage: [], wo: ['Crunchyroll', 'Netflix'], allesGesehen: 170, angefangen: von > 1 })
  assert.deepEqual(bei(0), katalog(1), 'nichts gesehen: alle 170, kein Disc-Datum')
  assert.deepEqual(bei(1), katalog(2), 'eine gesehen: 169 bleiben')
  assert.deepEqual(bei(169), katalog(170), 'eine offen')
  assert.equal(bei(170), undefined, 'alle gesehen: weg')
  assert.deepEqual(kurz(bei(0, da(1, ['Netflix'], true))), { bereich: 'katalog', folgen: [1, 1], tage: 0, wo: ['Netflix'], allesGesehen: 1 }, 'Film im Stream, der nur als Disc einen Termin hat')
  assert.equal(bei(0, da(1, ['Netflix'], true))?.film, true)

  /* In keinem Stream: Handel, bis alle Folgen gesehen sind (die Disc hat keine Folgennummer). */
  assert.deepEqual(kurz(bei(3, da(12, []))), { bereich: 'tvHandel', folgen: undefined, tage: 1, wo: ['DVD / Blu-ray'], allesGesehen: 12 }, 'nur auf Disc, 3 von 12 gesehen')
  assert.equal(bei(12, da(12, [])), undefined, 'nur auf Disc, alle gesehen')
  assert.equal(bei(3, () => ({ folgen: 12, wo: [], film: false, imStream: true })), undefined, 'gibt oder gab es einen deutschen Stream, steht die Disc nicht mehr da')

  /* Kalender und Panel: Kennt das Panel spätere Folgen, zählt es, vor und nach dem letzten Termin (28.12.2026: „1 von 1“ bei elf deutschen Folgen). */
  const stream = [folge(900034, 5, '2026-12-01')]
  const mit = (bis: number) => ordne(stream, { 900034: bis }, JETZT, HEUTE, da(12, ['Netflix'])).get(900034)
  assert.deepEqual([mit(4)?.bereich, mit(4)?.folgen, mit(4)?.anzahl], ['katalog', [5, 12], 8], 'Folge 5 mit Termin offen, Panel nennt 12: alle acht')
  assert.deepEqual([mit(5)?.bereich, mit(5)?.folgen], ['katalog', [6, 12]], 'Termin gesehen, Panel nennt 12')
  const kino = t(900035, '2026-11-12', 'kino', { releaseType: 'movie' })
  assert.equal(ordne([kino], {}, JETZT, HEUTE, da(1, [], true)).get(900035)?.bereich, 'kino', 'im Kino gelaufen, in keinem Stream')
  assert.equal(ordne([kino], {}, JETZT, HEUTE, da(1, ['Netflix'], true)).get(900035)?.bereich, 'katalog', 'Kinofilm, der im Stream liegt')
  assert.equal(ordne([t(900036, '2026-11-01', 'adn', { releaseType: 'batch', episodeCount: 24, imAngebot: true } as Partial<ReleaseEvent>)], {}, JETZT, HEUTE, da(24, ['ADN'])).get(900036)?.bereich, 'katalog', 'nur „im Angebot seit“: Katalog, ohne Datum')

  /* Gefragt wird mit dem Stand des Nutzers, und ohne Datum steht der Titel hinter gleich vielen mit Datum. */
  const gefragt: number[][] = []
  ordne([disc], { 900033: 7 }, JETZT, HEUTE, (id, bis) => { gefragt.push([id, bis]); return undefined })
  assert.deepEqual(gefragt, [[900033, 7]])
  const reihe = [...ordne([disc, folge(900037, 1, '2020-01-01')], {}, JETZT, HEUTE, (id) => (id === 900033 ? { folgen: 1, wo: ['Netflix'], film: false } : undefined)).keys()]
  assert.deepEqual(reihe, [900037, 900033], 'ohne Datum zuletzt')
}

/* Grenzen: Termin heute, noch nicht erschienen, kein Favorit, „im Angebot seit“. */
{
  const heute = [folge(900040, 1, HEUTE, { time: '18:00' })]
  assert.equal(ordne(heute, {}, '17:59').size, 0, 'heute 18:00, jetzt 17:59: noch nicht erschienen')
  assert.equal(ordne(heute, {}, '18:00').get(900040)?.bereich, 'einmal', 'heute 18:00, jetzt 18:00: erschienen')
  assert.equal(ordne([folge(900041, 1, HEUTE)], {}, '23:58').get(900041), undefined, 'heute ohne Uhrzeit: noch nicht (wie Kasten und Pille)')
  assert.equal(ordne([folge(900041, 1, HEUTE)], {}, '23:59').get(900041)?.bereich, 'einmal', 'ab 23:59 zählt sie')
  assert.equal(ordne([folge(900042, 1, '2026-12-08')], {}, '23:59').size, 0, 'morgen: noch nicht erschienen')
  assert.equal(ordne([t(900043, '2026-12-08', 'kino', { releaseType: 'movie' })]).size, 0, 'Kinostart morgen')
  assert.equal(ordneVerpasst([folge(900044, 1, '2026-12-01')], new Set([1]), {}, HEUTE, JETZT, nurKalender).length, 0, 'kein Favorit')
  const angebot = t(900045, '2026-11-01', 'adn', { releaseType: 'batch', episodeCount: 24, imAngebot: true } as Partial<ReleaseEvent>)
  assert.equal(ordne([angebot]).size, 0, '„im Angebot seit“ ohne Katalog-Urteil sagt nicht, wann es erschien')
  assert.equal(ordne([folge(900046, 7, '2026-12-01')], { 900046: 9 }).size, 0, '„gesehen bis“ über der neuesten Folge')
}

/* Reihenfolge: neuester Erscheinungstag zuerst. */
{
  const liste = ordneVerpasst([folge(900050, 1, '2026-11-01'), folge(900051, 1, '2026-12-01'), folge(900052, 1, '2026-11-15')], new Set([900050, 900051, 900052]), {}, HEUTE, JETZT, nurKalender)
  assert.deepEqual(liste.map((e) => e.titelId), [900051, 900052, 900050], 'neuester zuerst')
}

/* Die Zählung von „gesehen bis“ (Panel und Plakette) kennt Katalog-Release und Film. */
{
  const katalog = t(900060, '2026-12-01', 'netflix', { releaseType: 'batch', episodeCount: 12, katalog: 'abgeleitet' })
  assert.equal(neuesteErschienen([katalog], 900060, HEUTE, JETZT), 12, 'Katalog-Release: bis Folge 12')
  assert.equal(neuesteErschienen([t(900061, '2026-12-01', 'netflix', { releaseType: 'movie' })], 900061, HEUTE, JETZT), 1, 'Film im Stream: Folge 1')
  assert.equal(neuesteErschienen([t(900062, '2026-12-01', 'kino', { releaseType: 'movie' })], 900062, HEUTE, JETZT), 0, 'Kino zählt nicht')
  const angebot = t(900063, '2026-11-01', 'adn', { releaseType: 'batch', episodeCount: 24 })
  assert.equal(neuesteErschienen([angebot], 900063, HEUTE, JETZT), 0, 'Batch ohne Katalog-Urteil zählt nicht')
}

/* Ausgebliebene Folge (der Lauf trug `verpasst` ohne `erschienenAm` ein): nicht verpasst, nicht erschienen; mit `erschienenAm` wieder. */
{
  const aus = folge(900070, 7, HEUTE, { time: '15:30', verpasst: { erwartetAm: '2026-12-07T14:30:00Z' } })
  assert.equal(ordne([aus]).size, 0, 'ausgeblieben: nicht im Reiter')
  assert.equal(neuesteErschienen([aus], 900070, HEUTE, JETZT), 0, 'ausgeblieben: zählt nicht für „gesehen bis“')
  const da = { ...aus, verpasst: { ...aus.verpasst!, erschienenAm: '2026-12-07T16:30:00Z' } }
  assert.equal(ordne([da]).get(900070)?.bereich, 'einmal', 'mit erschienenAm wieder im Reiter')
  assert.equal(neuesteErschienen([da], 900070, HEUTE, JETZT), 7, 'mit erschienenAm zählt sie')
}

/* Anzahl offener Folgen: gezählt, nicht bis − von + 1 (Lücke in der Nummerierung), fehlt außerhalb des Streams. */
{
  const m = ordne([folge(900090, 3, '2026-12-01'), folge(900090, 4, '2026-12-01'), folge(900090, 7, '2026-12-05')], { 900090: 2 })
  assert.deepEqual([m.get(900090)?.folgen, m.get(900090)?.anzahl], [[3, 7], 3], 'Folgen 3, 4, 7 offen: Spanne 3–7, Anzahl 3')
  const kino = ordne([t(900091, '2026-11-20', 'kino', { releaseType: 'movie' })])
  assert.equal(kino.get(900091)?.anzahl, undefined, 'Kino hat keine Folgenzahl')
  assert.equal(ordne([folge(900092, 1, '2026-12-05')]).get(900092)?.anzahl, 1, 'eine Folge')
}
/* Reihenfolge (15.12.2026): a) angefangen zuerst, b) weniger verpasste Folgen zuerst (ohne Anzahl hinten), c) neueste Folge zuerst. */
{
  const reihenfolge = (termine: ReleaseEvent[], bis: Record<number, number> = {}) =>
    ordneVerpasst(termine, new Set(termine.map((e) => e.titleId)), bis, HEUTE, JETZT, nurKalender).map((e) => e.titelId)
  const folgen = (id: number, von: number, bis: number, date: string) => Array.from({ length: bis - von + 1 }, (_, i) => folge(id, von + i, date))
  /* a) angefangen mit vielen offenen Folgen vor nicht angefangen mit einer, obwohl die neuer ist. */
  assert.deepEqual(reihenfolge([...folgen(900300, 2, 9, '2026-11-20'), folge(900301, 1, '2026-12-06')], { 900300: 1 }), [900300, 900301], 'a) angefangen zuerst')
  /* b) weniger offen zuerst, auch wenn die andere Serie neuer ist. */
  assert.deepEqual(reihenfolge([...folgen(900302, 1, 3, '2026-12-06'), folge(900303, 1, '2026-12-01')]), [900303, 900302], 'b) wenig verpasst zuerst')
  /* c) gleiche Anzahl: neueres Datum zuerst; gleiches Datum behält die Reihenfolge der Eingabe. */
  assert.deepEqual(reihenfolge([folge(900304, 1, '2026-12-01'), folge(900305, 1, '2026-12-05')]), [900305, 900304], 'c) neuere Folge zuerst')
  assert.deepEqual(reihenfolge([folge(900320, 1, '2026-12-05'), folge(900321, 1, '2026-12-05')]), [900320, 900321], 'gleiche Schlüssel: stabil')
  /* ohne Anzahl (Kino) hinter denen mit Anzahl, auch wenn jünger. */
  assert.deepEqual(reihenfolge([t(900306, '2026-12-06', 'kino', { releaseType: 'movie' }), ...folgen(900307, 1, 3, '2026-12-01')]), [900307, 900306], 'ohne Anzahl hinten')
  /* gemischt: angefangen (viele, dann ohne Anzahl) vor nicht angefangen (1 neu, 1 alt, 2, ohne Anzahl). */
  const gemischt = [
    ...folgen(900310, 2, 9, '2026-11-20'), t(900312, '2026-12-04', 'tv', { episode: 5, sender: 'TOGGO plus' }),
    folge(900313, 1, '2026-12-02'), folge(900314, 1, '2026-12-06'), ...folgen(900316, 1, 2, '2026-12-03'),
    t(900315, '2026-12-06', 'kino', { releaseType: 'movie' }),
  ]
  assert.deepEqual(reihenfolge(gemischt, { 900310: 1, 900312: 3 }), [900310, 900312, 900314, 900313, 900316, 900315], 'gemischter Fall')
  const e = (id: number, bis: Record<number, number>) => ordne(gemischt, bis).get(id)
  assert.equal(e(900310, { 900310: 1 })?.angefangen, true, 'gesehen bis 1: angefangen')
  assert.equal(e(900310, {})?.angefangen, false, 'leeres „gesehen bis“: nicht angefangen')
}
console.log('check-verpasst: ok')
