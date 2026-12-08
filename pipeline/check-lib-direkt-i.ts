/**
 * Direkte Tests für 13 Funktionen aus `pipeline/lib/`, die bisher nur mittelbar liefen (Ratsche `tools/shared-ungetestet.mjs`, Bereich lib):
 * `istZweiteHaelfte`, `staffelRiegel` (staffel-riegel.ts), `sendeSchluessel`, `staffelRelease` (staffel-termine.ts),
 * `ausnahmeAbgelaufen`, `ausnahmeVorwarnung` (sichtungsfenster.ts), `anisearchAnimeId`, `quellenUndTermin` (quellen-bindung.ts),
 * `teilNachPartNummer`, `ordneTeilHinweis` (teil-hinweis.ts), `normalisiereName`, `folgenzahlen` (treffer-erben.ts).
 * Alle Soll-Werte sind von Hand aus dem Code hergeleitet (nie aus dem Prüfling), je Rolle mindestens zwei Glieder, Grenzen von beiden
 * Seiten, feste Uhr (ISO-Texte statt Systemzeit), kein Lesen von `public/data`, kein Netz.
 */
import type { Release, ReleaseEvent, Title } from '../shared/types.ts'
import type { AnbieterFolge, TmdbFolge } from '../shared/folgen-zuordnung.ts'
import { istZweiteHaelfte, staffelRiegel } from './lib/staffel-riegel.ts'
import { sendeSchluessel, staffelRelease, type FolgentitelListe } from './lib/staffel-termine.ts'
import { staffelPlaene, type StaffelPlan } from './lib/staffel-titel.ts'
import { ausnahmeAbgelaufen, ausnahmeVorwarnung, type Ausnahmen } from './lib/sichtungsfenster.ts'
import { anisearchAnimeId, quellenUndTermin } from './lib/quellen-bindung.ts'
import { ordneTeilHinweis, teilNachPartNummer, type TeilHinweis } from './lib/teil-hinweis.ts'
import { folgenzahlen, normalisiereName } from './lib/treffer-erben.ts'

const fehler: string[] = []
const pruefe = (name: string, ok: boolean, info?: unknown) => {
  if (!ok) fehler.push(`${name}${info === undefined ? '' : ` (${JSON.stringify(info)})`}`)
}
const gleich = (name: string, ist: unknown, soll: unknown) => pruefe(name, JSON.stringify(ist) === JSON.stringify(soll), { ist, soll })

/** Fängt `console.log` während `f` und gibt die Zeilen zurück (die Pipeline schreibt `[pipeline] <Text>`). */
function mitLog<T>(f: () => T): { wert: T; zeilen: string[] } {
  const alt = console.log
  const zeilen: string[] = []
  console.log = (...a: unknown[]) => { zeilen.push(a.join(' ')) }
  try {
    return { wert: f(), zeilen }
  } finally {
    console.log = alt
  }
}

// ── staffel-riegel.ts ──────────────────────────────────────────────────────────────────────────────────────────
const anker = (namen: string[], ab = 1): { folgen: TmdbFolge[] } => ({
  folgen: namen.map((titel, i) => ({ s: 1, e: ab + i, titel, datum: null, minuten: null })),
})
const seite = (namen: string[]): AnbieterFolge[] => namen.map((titel, i) => ({ nummer: i + 1, titel, datum: null, minuten: null }))
const ALLE = ['Alpha Adler', 'Beta Biene', 'Gamma Gans', 'Delta Dachs', 'Epsilon Eule', 'Zeta Zebra', 'Eta Echse', 'Theta Tiger']
const ZWEITE = ALLE.slice(4)
const eingabe = { gemeldeteStaffel: 2, istReihenkopf: true, titelFolgen: 8 as number | null | undefined, anbieter: seite(ZWEITE), ankerListen: [anker(ALLE)] }

// istZweiteHaelfte: Ja nur bei längerem Titel UND mindestens zwei eindeutigen Treffern, alle jenseits der Seitenlänge.
pruefe('istZweiteHaelfte: Folgen 5-8 eines 8-Folgen-Titels (vier Treffer jenseits von 4)', istZweiteHaelfte(eingabe) === true)
pruefe('istZweiteHaelfte: genau zwei Treffer jenseits (Mindestzahl)', istZweiteHaelfte({ ...eingabe, titelFolgen: 5, anbieter: seite(['Delta Dachs', 'Epsilon Eule']), ankerListen: [anker(ALLE.slice(0, 5))] }) === true)
pruefe('istZweiteHaelfte: ein Treffer jenseits reicht nicht (Titelzufall)', istZweiteHaelfte({ ...eingabe, anbieter: seite(['Zeta Zebra', 'Unbekannt Eins', 'Unbekannt Zwei', 'Unbekannt Drei']) }) === false)
pruefe('istZweiteHaelfte: Seite = erste vier Folgen, Treffer 1-4 liegen diesseits', istZweiteHaelfte({ ...eingabe, anbieter: seite(ALLE.slice(0, 4)) }) === false)
pruefe('istZweiteHaelfte: Treffer genau auf der Seitengrenze (Folge 4 bei 4 Seitenfolgen) zählt nicht jenseits', istZweiteHaelfte({ ...eingabe, anbieter: seite(ALLE.slice(3, 7)) }) === false)
pruefe('istZweiteHaelfte: Titel genau so lang wie die Seite', istZweiteHaelfte({ ...eingabe, titelFolgen: 4 }) === false)
pruefe('istZweiteHaelfte: Titel kürzer als die Seite', istZweiteHaelfte({ ...eingabe, titelFolgen: 3 }) === false)
pruefe('istZweiteHaelfte: Folgenzahl unbekannt (undefined)', istZweiteHaelfte({ ...eingabe, titelFolgen: undefined }) === false)
pruefe('istZweiteHaelfte: Folgenzahl null', istZweiteHaelfte({ ...eingabe, titelFolgen: null }) === false)
pruefe('istZweiteHaelfte: Folgenzahl 0', istZweiteHaelfte({ ...eingabe, titelFolgen: 0 }) === false)
pruefe('istZweiteHaelfte: keine Treffer, nur Position', istZweiteHaelfte({ ...eingabe, anbieter: seite(['Neu Eins', 'Neu Zwei', 'Neu Drei', 'Neu Vier']) }) === false)
pruefe('istZweiteHaelfte: keine Anker-Listen', istZweiteHaelfte({ ...eingabe, ankerListen: [] }) === false)
pruefe('istZweiteHaelfte: ein zweiter Anker mit Treffer diesseits kippt es', istZweiteHaelfte({ ...eingabe, ankerListen: [anker(ALLE), anker(ZWEITE)] }) === false)
pruefe('istZweiteHaelfte: ein zweiter Anker ohne jeden Treffer lässt es stehen', istZweiteHaelfte({ ...eingabe, ankerListen: [anker(ALLE), anker(['Nichts Eins', 'Nichts Zwei'])] }) === true)
pruefe('istZweiteHaelfte: Treffer jenseits, dazu nicht zuordenbare Folge', istZweiteHaelfte({ ...eingabe, anbieter: seite(['Epsilon Eule', 'Zeta Zebra', 'Eta Echse', 'Unbekannt Vier']) }) === true)

// staffelRiegel: true = verwerfen; Logzeile je behaltener Seite und je Verwurf mit genau einem Treffer jenseits.
const url = 'https://beispiel.test/serie/s2'
const titel = { titleDe: 'Zorro-Test', id: 900101, episodes: 8 }
const riegel = (staffel: number | null, kopf: boolean, t: { titleDe?: string | null; id: number; episodes?: number }, a: AnbieterFolge[], k = [anker(ALLE)]) =>
  mitLog(() => staffelRiegel(url, staffel, kopf, t, a, k))
{
  const r = riegel(2, true, titel, seite(ZWEITE))
  gleich('staffelRiegel: zweite Hälfte bleibt (false)', r.wert, false)
  gleich('staffelRiegel: behaltene Seite steht im Log', r.zeilen, [`[pipeline] Staffel 2 behalten (zweite Hälfte von Zorro-Test): ${url}`])
}
{
  const r = riegel(3, true, { id: 900103, episodes: 8 }, seite(ZWEITE))
  gleich('staffelRiegel: Staffel 3 behalten, Name fehlt: Kennung im Log', r.zeilen, [`[pipeline] Staffel 3 behalten (zweite Hälfte von 900103): ${url}`])
  gleich('staffelRiegel: Staffel 3 behalten (false)', r.wert, false)
}
{
  const r = riegel(2, true, titel, seite(['Delta Dachs', 'Epsilon Eule']), [anker(ALLE.slice(0, 5))])
  gleich('staffelRiegel: kurze Seite mit zwei Treffern jenseits bleibt, aber Titel 8 > 2 (false)', r.wert, false)
}
{
  const r = riegel(2, true, titel, seite(['Zeta Zebra', 'Unbekannt Eins', 'Unbekannt Zwei', 'Unbekannt Drei']))
  gleich('staffelRiegel: ein Treffer jenseits wird verworfen (true)', r.wert, true)
  gleich('staffelRiegel: Verwurf mit einem Treffer steht im Log', r.zeilen, [`[pipeline] Staffel 2 verworfen (ein Treffer jenseits, Titelzufall möglich: Zorro-Test): ${url}`])
}
{
  const r = riegel(4, true, { id: 900104, episodes: 8 }, seite(['Eta Echse', 'Unbekannt Eins', 'Unbekannt Zwei', 'Unbekannt Drei']))
  gleich('staffelRiegel: ein Treffer jenseits, Name fehlt: Kennung im Log', r.zeilen, [`[pipeline] Staffel 4 verworfen (ein Treffer jenseits, Titelzufall möglich: 900104): ${url}`])
}
{
  const r = riegel(2, true, titel, seite(ALLE.slice(0, 4)))
  gleich('staffelRiegel: Neuanfang (Treffer 1-4) wird verworfen (true)', r.wert, true)
  gleich('staffelRiegel: Verwurf ohne Treffer jenseits bleibt still', r.zeilen, [])
}
{
  const r = riegel(2, true, titel, seite(['Neu Eins', 'Neu Zwei']))
  gleich('staffelRiegel: keine Treffer, verworfen (true), still', [r.wert, r.zeilen], [true, []])
}
{
  const r = riegel(2, true, { titleDe: 'Kurz', id: 900105, episodes: 4 }, seite(ZWEITE))
  gleich('staffelRiegel: Titel nicht länger als die Seite, verworfen (true), still', [r.wert, r.zeilen], [true, []])
}
for (const [name, staffel, kopf] of [['Staffel 1', 1, true], ['ohne Staffelangabe', null, true], ['Nicht-Reihenkopf Staffel 2', 2, false], ['Nicht-Reihenkopf Staffel 5', 5, false]] as const) {
  const r = riegel(staffel, kopf, titel, seite(ALLE.slice(0, 4)))
  gleich(`staffelRiegel: ${name} wird nie verworfen und nicht geloggt`, [r.wert, r.zeilen], [false, []])
}

// ── staffel-termine.ts ─────────────────────────────────────────────────────────────────────────────────────────
gleich('sendeSchluessel: Sender klein, Start auf 16 Zeichen gekürzt', sendeSchluessel('Super RTL', '2026-09-16T16:05:00+02:00'), 'super rtl|2026-09-16T16:05')
gleich('sendeSchluessel: anderer Sender, Start ohne Sekunden', sendeSchluessel('TOGGO plus', '2026-09-21T16:15'), 'toggo plus|2026-09-21T16:15')
gleich('sendeSchluessel: kürzerer Start bleibt ganz', sendeSchluessel('RTL', '2026-09-21T16:1'), 'rtl|2026-09-21T16:1')
gleich('sendeSchluessel: leerer Sender', sendeSchluessel('', '2026-09-21T16:15:59'), '|2026-09-21T16:15')
pruefe('sendeSchluessel: Sendungen eine Minute auseinander haben verschiedene Schlüssel', sendeSchluessel('RTL', '2026-09-21T16:15:00') !== sendeSchluessel('RTL', '2026-09-21T16:16:00'))

const SAMMEL = 900200
const [basisPlan] = staffelPlaene([
  {
    anilistId: SAMMEL,
    titel: 'Testreihe',
    basis: 3,
    staffeln: [
      { nr: 1, von: 1, bis: 3, folgen: 3, kennung: 7_000_011 },
      { nr: 2, von: 4, bis: 6, folgen: 3, kennung: 7_000_012 },
      { nr: 3, von: 7, offen: true },
    ],
  },
]) as [StaffelPlan]
const QUELLE = 'https://wiki.test/episodenliste'
const planMitQuelle: StaffelPlan = { ...basisPlan, quelle: QUELLE }
const jeTitel: FolgentitelListe = new Map([
  ['alpha', { nr: 2, folge: 1 }],
  ['beta', { nr: 1, folge: 2 }],
])
const rel = (extra: Partial<Release>): Release => ({ slug: 'testreihe-tv', titleId: SAMMEL, platform: 'tv', ...extra }) as unknown as Release
const ev = (extra: Partial<ReleaseEvent>): ReleaseEvent => ({ id: 'x', titleId: 7_000_012, releaseSlug: 'testreihe-tv-s2', date: '2026-09-16', platform: 'tv', sichtung: true, ...extra }) as unknown as ReleaseEvent

// Kein TV-Release (oder nicht nur gesichtete Termine): dasselbe Release, nur Slug, Kennung und erste Folge in Staffelzählung.
{
  const r = rel({ platform: 'netflix', name: 'Alt', schedule: { firstEpisodeDate: '2026-09-01', firstEpisodeNumber: 5 } } as Partial<Release>)
  const neu = staffelRelease(r, [ev({ platform: 'netflix' })], basisPlan, 7_000_012, 2, jeTitel)
  gleich('staffelRelease: Netflix, erste Folge 5 in Staffel 2 (von 4) wird 2', [neu.slug, neu.titleId, neu.schedule.firstEpisodeNumber, neu.name], ['testreihe-tv-s2', 7_000_012, 2, 'Alt'])
  gleich('staffelRelease: Eingabe-Release bleibt unverändert', [r.slug, r.titleId, r.schedule.firstEpisodeNumber], ['testreihe-tv', SAMMEL, 5])
}
{
  const r = rel({ platform: 'netflix', schedule: { firstEpisodeDate: '2026-09-01', firstEpisodeNumber: 4 } } as Partial<Release>)
  const neu = staffelRelease(r, [ev({ platform: 'netflix' })], basisPlan, 7_000_012, 2, jeTitel)
  pruefe('staffelRelease: erste Folge 4 in Staffel 2 ist Staffelfolge 1, Feld entfällt', !('firstEpisodeNumber' in neu.schedule), neu.schedule)
}
{
  const r = rel({ platform: 'netflix', schedule: { firstEpisodeDate: '2026-09-01', firstEpisodeNumber: 8 } } as Partial<Release>)
  const neu = staffelRelease(r, [ev({ platform: 'netflix', releaseSlug: 'testreihe-tv' })], basisPlan, SAMMEL, 3, jeTitel)
  gleich('staffelRelease: Basisstaffel 3 (von 7), Folge 8 wird 2, Slug bleibt', [neu.slug, neu.titleId, neu.schedule.firstEpisodeNumber], ['testreihe-tv', SAMMEL, 2])
}
{
  const r = rel({ platform: 'netflix', schedule: { firstEpisodeDate: '2026-09-01' } } as Partial<Release>)
  const neu = staffelRelease(r, [ev({ platform: 'netflix' })], basisPlan, 7_000_012, 2, jeTitel)
  pruefe('staffelRelease: ohne erste Folge entsteht keine', !('firstEpisodeNumber' in neu.schedule), neu.schedule)
}
{
  // TV, aber ein Termin ohne Sichtung: zählt nicht als gesichtetes Fernsehen, bleibt beim ersten Zweig.
  const r = rel({ schedule: { firstEpisodeDate: '2026-09-01', firstEpisodeNumber: 5, episodeCount: 9 } } as Partial<Release>)
  const neu = staffelRelease(r, [ev({ episode: 1 }), ev({ sichtung: false, date: '2026-09-17' })], basisPlan, 7_000_012, 2, jeTitel)
  gleich('staffelRelease: TV mit einem Termin ohne Sichtung bleibt unverändert bis auf Folge und Slug', neu.schedule, { firstEpisodeDate: '2026-09-01', firstEpisodeNumber: 2, episodeCount: 9 })
}

// Gesichtetes Fernsehen: Plan der Staffel neu aus den Terminen.
{
  const r = rel({
    name: 'Alt',
    herkunft: 'TV-Programm (7 Sendungen gesichtet).',
    sources: ['https://tv.test/a'],
    schedule: { firstEpisodeDate: '2026-01-01', episodeCount: 58 },
  } as Partial<Release>)
  const events = [
    ev({ date: '2026-09-17', time: '16:05', episode: 2 }),
    ev({ date: '2026-09-16', time: '16:05', episode: 1 }),
    ev({ date: '2026-09-18', time: '16:05', episode: 3 }),
    ev({ date: '2026-09-23', time: '16:05', episode: 1 }), // Wiederholung: erste Sichtung der Folge zählt
  ]
  const neu = staffelRelease(r, events, planMitQuelle, 7_000_012, 2, jeTitel)
  gleich('staffelRelease: TV Folgen 1-3 mit gleicher Uhrzeit', neu.schedule, {
    firstEpisodeDate: '2026-09-16',
    time: '16:05',
    episodeCount: 3,
    episodeCountAssumed: true,
    episodeCountNurGesichtet: true,
    observed: { 1: '2026-09-16', 2: '2026-09-17', 3: '2026-09-18' },
  })
  gleich('staffelRelease: TV Name, Letztsichtung, Folgen belegt, Quelle', [neu.name, neu.tvLetzteSichtung, neu.folgenBelegt, neu.sources], ['Testreihe – Staffel 2', '2026-09-23', true, ['https://tv.test/a', QUELLE]])
  gleich('staffelRelease: Herkunft zählt Sendungen neu und nennt die Episodenliste', neu.herkunft, 'TV-Programm (4 Sendungen gesichtet). Staffel und Folge aus der Episodenliste der Wikipedia.')
  gleich('staffelRelease: Eingabe-Release bleibt unverändert (Folgenzahl 58)', r.schedule.episodeCount, 58)
}
{
  const r = rel({ sources: [QUELLE] } as Partial<Release>)
  const events = [ev({ date: '2026-09-16', time: '16:05', episode: 2 }), ev({ date: '2026-09-17', time: '16:15', episode: 3 })]
  const neu = staffelRelease(r, events, planMitQuelle, 7_000_012, 2, jeTitel)
  gleich('staffelRelease: Folgen 2-3 mit zwei Uhrzeiten: zeiten statt time, erste Folge 2', neu.schedule, {
    firstEpisodeDate: '2026-09-16',
    zeiten: { 2: '16:05', 3: '16:15' },
    firstEpisodeNumber: 2,
    episodeCount: 2,
    episodeCountAssumed: true,
    episodeCountNurGesichtet: true,
    observed: { 2: '2026-09-16', 3: '2026-09-17' },
  })
  gleich('staffelRelease: Quelle schon in sources, keine Dublette', neu.sources, [QUELLE])
}
{
  // Gleicher Tag, zwei Sichtungen derselben Folge: die frühere Uhrzeit zählt (Sortierung nach Datum, dann Uhrzeit), nicht die Eingabereihenfolge.
  const events = [ev({ date: '2026-09-16', time: '16:15', episode: 1 }), ev({ date: '2026-09-16', time: '16:05', episode: 1 })]
  const neu = staffelRelease(rel({}), events, basisPlan, 7_000_012, 2, jeTitel)
  gleich('staffelRelease: gleicher Tag, früherer Zeitpunkt gewinnt', [neu.schedule.time, neu.schedule.observed], ['16:05', { 1: '2026-09-16' }])
}
{
  // Folge ohne Uhrzeit trägt keinen Eintrag in `zeiten`; die eine übrige Uhrzeit ist dann die Regel-Uhrzeit.
  const events = [ev({ date: '2026-09-16', time: '16:05', episode: 1 }), ev({ date: '2026-09-17', episode: 2 })]
  const neu = staffelRelease(rel({}), events, basisPlan, 7_000_012, 2, jeTitel)
  gleich('staffelRelease: eine Folge ohne Uhrzeit, eine mit: time gesetzt, keine zeiten', [neu.schedule.time, 'zeiten' in neu.schedule], ['16:05', false])
}
{
  const r = rel({ folgenBelegt: true, herkunft: 'TV (2 Sendungen gesichtet)', sources: ['https://tv.test/a'] } as Partial<Release>)
  const events = [ev({ date: '2026-09-16', time: '16:05' }), ev({ date: '2026-09-17', time: '16:05' })]
  const neu = staffelRelease(r, events, planMitQuelle, 7_000_012, 2, jeTitel)
  gleich('staffelRelease: Termine ganz ohne Folgennummer: Anzahl der Sendungen, weder time noch observed', neu.schedule, {
    firstEpisodeDate: '2026-09-16',
    episodeCount: 2,
    episodeCountAssumed: true,
    episodeCountNurGesichtet: true,
  })
  gleich('staffelRelease: ohne Folgennummer kein folgenBelegt, Herkunft nur umgezählt, Quelle nicht angehängt', [neu.folgenBelegt, neu.herkunft, neu.sources], [undefined, 'TV (2 Sendungen gesichtet)', ['https://tv.test/a']])
}
{
  const r = rel({ folgenBelegt: true, sources: [] } as Partial<Release>)
  const events = [ev({ date: '2026-09-16', time: '16:05', episode: 1 }), ev({ date: '2026-09-17', time: '16:05' })]
  const neu = staffelRelease(r, events, basisPlan, 7_000_012, 2, jeTitel)
  gleich('staffelRelease: eine Folge nummeriert, eine nicht: Folgenzahl aus der Nummer, folgenBelegt entfällt', [neu.schedule.episodeCount, neu.folgenBelegt, neu.sources], [1, undefined, []])
}
{
  // Sendungen: Treffer der eigenen Staffel mit Staffelfolge, Treffer einer anderen Staffel fällt weg, ohne Treffer nur bei der Basis (ohne nr).
  const sendungen = [
    { start: '2026-09-16T16:05', ende: '2026-09-16T16:30', folge: 'Alpha', nr: 40 },
    { start: '2026-09-17T16:05', ende: '2026-09-17T16:30', folge: 'Beta', nr: 41 },
    { start: '2026-09-18T16:05', ende: '2026-09-18T16:30', folge: 'Unbekannt', nr: 42 },
  ]
  const r = rel({ sendungen } as Partial<Release>)
  const events = [ev({ date: '2026-09-16', time: '16:05', episode: 1 })]
  const zweite = staffelRelease(r, events, basisPlan, 7_000_012, 2, jeTitel)
  gleich('staffelRelease: Staffel 2 behält nur den eigenen Treffer, Nummer in Staffelzählung', zweite.sendungen, [{ start: '2026-09-16T16:05', ende: '2026-09-16T16:30', folge: 'Alpha', nr: 1 }])
  const erste = staffelRelease(r, [ev({ titleId: 7_000_011, date: '2026-09-17', time: '16:05', episode: 2 })], basisPlan, 7_000_011, 1, jeTitel)
  gleich('staffelRelease: Staffel 1 (nicht Basis) bekommt nur ihren Treffer', erste.sendungen, [{ start: '2026-09-17T16:05', ende: '2026-09-17T16:30', folge: 'Beta', nr: 2 }])
  const basis = staffelRelease(r, [ev({ titleId: SAMMEL, date: '2026-09-18', time: '16:05', episode: 1 })], basisPlan, SAMMEL, 3, jeTitel)
  gleich('staffelRelease: Basis behält Sendungen ohne Treffer ohne Nummer', basis.sendungen, [{ start: '2026-09-18T16:05', ende: '2026-09-18T16:30', folge: 'Unbekannt' }])
}

// ── sichtungsfenster.ts ────────────────────────────────────────────────────────────────────────────────────────
const AUSNAHMEN: Ausnahmen = {
  'serie-a': { beleg: 'Beleg A', bis: '2026-12-10' },
  'serie-b': { beleg: 'Beleg B', bis: '2026-11-01' },
}
gleich('ausnahmeAbgelaufen: Tag davor', ausnahmeAbgelaufen('serie-a', '2026-12-09', AUSNAHMEN), false)
gleich('ausnahmeAbgelaufen: letzter gültiger Tag (bis selbst)', ausnahmeAbgelaufen('serie-a', '2026-12-10', AUSNAHMEN), false)
gleich('ausnahmeAbgelaufen: Tag danach', ausnahmeAbgelaufen('serie-a', '2026-12-11', AUSNAHMEN), true)
gleich('ausnahmeAbgelaufen: zweiter Slug, lange abgelaufen', ausnahmeAbgelaufen('serie-b', '2026-12-07', AUSNAHMEN), true)
gleich('ausnahmeAbgelaufen: zweiter Slug, Tag davor und auf der Grenze', [ausnahmeAbgelaufen('serie-b', '2026-10-31', AUSNAHMEN), ausnahmeAbgelaufen('serie-b', '2026-11-01', AUSNAHMEN)], [false, false])
gleich('ausnahmeAbgelaufen: unbekannter Slug nie', ausnahmeAbgelaufen('serie-c', '2030-01-01', AUSNAHMEN), false)
gleich('ausnahmeAbgelaufen: Standardliste ist leer, nie abgelaufen', ausnahmeAbgelaufen('serie-a', '2030-01-01'), false)

const warnung = (at: string, ab: string, rest: number) =>
  `⚠ WARNUNG ${at}: Ausnahme FESTGELEGTE_ZEITEN läuft ab ${ab} als Fehler (noch ${rest} Tage gültig): Zeit messen und als timeSighting eintragen`
gleich('ausnahmeVorwarnung: vier Tage vorher noch still', ausnahmeVorwarnung('x', 'serie-a', '2026-12-06', AUSNAHMEN), undefined)
gleich('ausnahmeVorwarnung: drei Tage vorher warnt (Grenze)', ausnahmeVorwarnung('x', 'serie-a', '2026-12-07', AUSNAHMEN), warnung('x', '2026-12-11', 3))
gleich('ausnahmeVorwarnung: einen Tag vorher', ausnahmeVorwarnung('Ort 2', 'serie-a', '2026-12-09', AUSNAHMEN), warnung('Ort 2', '2026-12-11', 1))
gleich('ausnahmeVorwarnung: am letzten gültigen Tag, noch 0 Tage', ausnahmeVorwarnung('x', 'serie-a', '2026-12-10', AUSNAHMEN), warnung('x', '2026-12-11', 0))
gleich('ausnahmeVorwarnung: einen Tag nach Ablauf still (der Fehler übernimmt)', ausnahmeVorwarnung('x', 'serie-a', '2026-12-11', AUSNAHMEN), undefined)
gleich('ausnahmeVorwarnung: zweiter Slug warnt mit eigenem Datum (Monatswechsel)', ausnahmeVorwarnung('y', 'serie-b', '2026-10-30', AUSNAHMEN), warnung('y', '2026-11-02', 2))
gleich('ausnahmeVorwarnung: unbekannter Slug', ausnahmeVorwarnung('x', 'serie-c', '2026-12-09', AUSNAHMEN), undefined)
gleich('ausnahmeVorwarnung: Standardliste ist leer', ausnahmeVorwarnung('x', 'serie-a', '2026-12-09'), undefined)

// ── quellen-bindung.ts ─────────────────────────────────────────────────────────────────────────────────────────
gleich('anisearchAnimeId: .de mit Namensanhang', anisearchAnimeId('https://www.anisearch.de/anime/20083,apothekerin-diaries'), 20083)
gleich('anisearchAnimeId: .com, http', anisearchAnimeId('http://www.anisearch.com/anime/123'), 123)
gleich('anisearchAnimeId: Großschreibung der Adresse', anisearchAnimeId('HTTPS://WWW.ANISEARCH.DE/ANIME/7'), 7)
gleich('anisearchAnimeId: nur Kennung ohne Rest', anisearchAnimeId('https://www.anisearch.de/anime/5'), 5)
gleich('anisearchAnimeId: Manga-Seite', anisearchAnimeId('https://www.anisearch.de/manga/5'), undefined)
gleich('anisearchAnimeId: ohne www', anisearchAnimeId('https://anisearch.de/anime/5'), undefined)
gleich('anisearchAnimeId: andere Domain', anisearchAnimeId('https://anisearch.example/anime/5'), undefined)
gleich('anisearchAnimeId: Adresse eingebettet statt am Anfang', anisearchAnimeId('https://beispiel.test/?u=https://www.anisearch.de/anime/5'), undefined)
gleich('anisearchAnimeId: keine Ziffern', anisearchAnimeId('https://www.anisearch.de/anime/abc'), undefined)
gleich('anisearchAnimeId: leere Adresse', anisearchAnimeId(''), undefined)

const AS_20083 = 'https://www.anisearch.de/anime/20083,staffel-2'
const AS_99 = 'https://www.anisearch.de/anime/99,passend'
const NEWS = 'https://news.test/artikel'
{
  const verworfen: number[] = []
  const basis = { name: 'T', estimated: false }
  const r = quellenUndTermin([AS_20083, AS_99, NEWS], 99, basis, (n) => verworfen.push(n))
  gleich('quellenUndTermin: falsche aniSearch-Quelle fällt weg, passende und fremde bleiben', r.sources, [AS_99, NEWS])
  gleich('quellenUndTermin: eine passende Quelle übrig, Termin bleibt wie er ist', r.schedule, { name: 'T', estimated: false })
  gleich('quellenUndTermin: Meldung mit der Zahl der Verworfenen', verworfen, [1])
  pruefe('quellenUndTermin: Ergebnis ist eine Kopie der Basis', r.schedule !== basis)
}
{
  const verworfen: number[] = []
  const basis: { name: string; estimated?: boolean } = { name: 'T' }
  const r = quellenUndTermin(['https://www.anisearch.de/anime/20083', 'https://www.anisearch.com/anime/20084'], 99, basis, (n) => verworfen.push(n))
  gleich('quellenUndTermin: alle Quellen falsch: keine bleibt', r.sources, [])
  gleich('quellenUndTermin: alle Quellen falsch: Termin wird Schätzung', r.schedule, { name: 'T', estimated: true })
  gleich('quellenUndTermin: alle Quellen falsch: Meldung mit 2', verworfen, [2])
  gleich('quellenUndTermin: die Basis selbst bleibt unberührt', basis, { name: 'T' })
}
{
  const r = quellenUndTermin([AS_20083], 99, { estimated: true })
  gleich('quellenUndTermin: schon Schätzung bleibt Schätzung', [r.sources, r.schedule], [[], { estimated: true }])
}
{
  const verworfen: number[] = []
  const r = quellenUndTermin([AS_20083, NEWS], 99, { estimated: false }, (n) => verworfen.push(n))
  gleich('quellenUndTermin: eine falsche, eine fremde Quelle: Beleg bleibt, keine Schätzung', [r.sources, r.schedule.estimated, verworfen], [[NEWS], false, [1]])
}
{
  const verworfen: number[] = []
  const r = quellenUndTermin([AS_20083, AS_99], 20083, {}, (n) => verworfen.push(n))
  gleich('quellenUndTermin: andere Kennung trifft jetzt die andere Quelle', [r.sources, verworfen], [[AS_20083], [1]])
}
{
  const verworfen: number[] = []
  const r = quellenUndTermin([AS_20083, AS_99, NEWS], undefined, {}, (n) => verworfen.push(n))
  gleich('quellenUndTermin: ohne eigene aniSearch-Kennung wird jede aniSearch-Quelle verworfen', [r.sources, verworfen], [[NEWS], [2]])
}
{
  const verworfen: number[] = []
  const r = quellenUndTermin([], 99, { estimated: false }, (n) => verworfen.push(n))
  gleich('quellenUndTermin: keine Quellen, nichts verworfen: keine Meldung, keine Schätzung', [r.sources, r.schedule, verworfen], [[], { estimated: false }, []])
}
{
  const r = quellenUndTermin([AS_20083], 99, {})
  gleich('quellenUndTermin: ohne Meldefunktion kein Absturz', [r.sources, r.schedule], [[], { estimated: true }])
}

// ── teil-hinweis.ts ────────────────────────────────────────────────────────────────────────────────────────────
const titelMit = (id: number, namen: { de?: string | null; en?: string | null; ro?: string | null }, franchiseId?: number): Title =>
  ({ id, titleDe: namen.de ?? null, titleEn: namen.en ?? null, titleRomaji: namen.ro ?? null, ...(franchiseId !== undefined ? { franchiseId } : {}) }) as unknown as Title
const ids = (t: Title | undefined) => t?.id

gleich('teilNachPartNummer: deutscher Name mit Part 2', ids(teilNachPartNummer([titelMit(1, { de: 'Stone' }), titelMit(2, { de: 'Stone Part 2' })], 2)), 2)
gleich('teilNachPartNummer: englischer Name mit Cour 3', ids(teilNachPartNummer([titelMit(1, { en: 'Show' }), titelMit(3, { en: 'Show Cour 3' })], 3)), 3)
gleich('teilNachPartNummer: Romaji mit Part 2', ids(teilNachPartNummer([titelMit(1, { ro: 'Show' }), titelMit(4, { ro: 'Show Part 2' })], 2)), 4)
gleich('teilNachPartNummer: Schreibweise Part2 und Part 02', [ids(teilNachPartNummer([titelMit(5, { de: 'A Part2' })], 2)), ids(teilNachPartNummer([titelMit(6, { de: 'A Part 02' })], 2))], [5, 6])
gleich('teilNachPartNummer: Name in zwei Feldern zählt einmal', ids(teilNachPartNummer([titelMit(7, { de: 'B Part 2', en: 'B Part 2' }), titelMit(8, { de: 'B' })], 2)), 7)
gleich('teilNachPartNummer: zwei Titel mit Part 2 sind mehrdeutig', ids(teilNachPartNummer([titelMit(9, { de: 'C Part 2' }), titelMit(10, { en: 'C Cour 2' })], 2)), undefined)
gleich('teilNachPartNummer: kein Titel mit dieser Nummer', ids(teilNachPartNummer([titelMit(11, { de: 'D Part 1' }), titelMit(12, { de: 'D' })], 2)), undefined)
gleich('teilNachPartNummer: Part 20 ist nicht Part 2, Part 2 nicht Part 20', [ids(teilNachPartNummer([titelMit(13, { de: 'E Part 20' })], 2)), ids(teilNachPartNummer([titelMit(14, { de: 'E Part 2' })], 20))], [undefined, undefined])
gleich('teilNachPartNummer: Part 10 findet nur Nummer 10', [ids(teilNachPartNummer([titelMit(15, { de: 'F Part 10' })], 10)), ids(teilNachPartNummer([titelMit(15, { de: 'F Part 10' })], 1))], [15, undefined])
gleich('teilNachPartNummer: leere Reihe', ids(teilNachPartNummer([], 2)), undefined)
gleich('teilNachPartNummer: Titel ganz ohne Namen', ids(teilNachPartNummer([titelMit(16, {})], 2)), undefined)

{
  const alle = [
    titelMit(1, { de: 'Stone' }, 100),
    titelMit(2, { de: 'Stone Part 2' }, 100),
    titelMit(3, { de: 'Anderes Part 2' }, 200),
    titelMit(4, { de: 'Stone Cour 3' }, 100),
  ]
  gleich('ordneTeilHinweis: Part 2 im Franchise der Basis, fremdes Part 2 stört nicht', ids(ordneTeilHinweis({ art: 'part', nummer: 2 }, alle[0]!, alle)), 2)
  gleich('ordneTeilHinweis: Part 3 (Cour 3) im selben Franchise', ids(ordneTeilHinweis({ art: 'part', nummer: 3 }, alle[0]!, alle)), 4)
  gleich('ordneTeilHinweis: Filmbox gehört zu keinem Teil, auch wenn ein Part existiert', ids(ordneTeilHinweis({ art: 'box' }, alle[0]!, alle)), undefined)
  // Defensiv: selbst eine Filmbox mit mitgeschickter Nummer (der Typ erlaubt es nicht) ordnet nie einen Teil zu.
  gleich('ordneTeilHinweis: Filmbox mit Nummer 2 ordnet nichts zu', ids(ordneTeilHinweis({ art: 'box', nummer: 2 } as unknown as TeilHinweis, alle[0]!, alle)), undefined)
  gleich('ordneTeilHinweis: Nummer ohne Titel im Franchise', ids(ordneTeilHinweis({ art: 'part', nummer: 5 }, alle[0]!, alle)), undefined)
  gleich('ordneTeilHinweis: Basis aus dem anderen Franchise findet nur dessen Part 2', ids(ordneTeilHinweis({ art: 'part', nummer: 2 }, alle[2]!, alle)), 3)
}
{
  // Basis ohne franchiseId: die Reihe ist ihre eigene Kennung.
  const alle = [titelMit(5, { de: 'Show' }), titelMit(6, { de: 'Show Part 2' }, 5), titelMit(7, { de: 'Fremd Part 2' }, 8), titelMit(8, { de: 'Fremd' })]
  gleich('ordneTeilHinweis: Basis ohne franchiseId nimmt Titel mit franchiseId = ihre Kennung', ids(ordneTeilHinweis({ art: 'part', nummer: 2 }, alle[0]!, alle)), 6)
  const eigen = [titelMit(5, { de: 'Show Part 1' }), titelMit(6, { de: 'Show Part 2' }, 5)]
  gleich('ordneTeilHinweis: die Basis ohne franchiseId gehört selbst zur Reihe (Part 1 = sie selbst)', ids(ordneTeilHinweis({ art: 'part', nummer: 1 }, eigen[0]!, eigen)), 5)
  gleich('ordneTeilHinweis: Titel ohne franchiseId zählt mit eigener Kennung (Fremd, 8)', ids(ordneTeilHinweis({ art: 'part', nummer: 2 }, alle[3]!, alle)), 7)
}
{
  const alle = [titelMit(1, { de: 'X' }, 100), titelMit(2, { de: 'X Part 2' }, 100), titelMit(3, { en: 'X Cour 2' }, 100)]
  gleich('ordneTeilHinweis: zwei Part-2-Titel in der Reihe: nichts geraten', ids(ordneTeilHinweis({ art: 'part', nummer: 2 }, alle[0]!, alle)), undefined)
}

// ── treffer-erben.ts ───────────────────────────────────────────────────────────────────────────────────────────
gleich('normalisiereName: null und undefined', [normalisiereName(null), normalisiereName(undefined)], ['', ''])
gleich('normalisiereName: Groß-/Kleinschreibung und Satzzeichen', normalisiereName('Dr. STONE: Part 2!'), 'dr stone part 2')
gleich('normalisiereName: mehrfache Trenner und Ränder', normalisiereName('  a --  b__c  '), 'a b c')
gleich('normalisiereName: Akzent wird abgespalten (é → e)', normalisiereName('Café au lait'), 'cafe au lait')
gleich('normalisiereName: Vollbreite Zeichen werden ASCII', normalisiereName('ＡＢＣ１２'), 'abc12')
gleich('normalisiereName: nur Zeichen ohne a-z und 0-9', [normalisiereName(''), normalisiereName('---'), normalisiereName('日本')], ['', '', ''])
gleich('normalisiereName: Ziffern bleiben', normalisiereName('Re:Zero 2nd Season'), 're zero 2nd season')

gleich('folgenzahlen: undefined und leer', [folgenzahlen(undefined), folgenzahlen([])], [[], []])
gleich('folgenzahlen: nur Staffel 0 (Specials) zählt nicht', folgenzahlen([{ s: 0 }, { s: 0 }]), [])
gleich('folgenzahlen: eine Staffel mit zwei Folgen, dazu die Summe', folgenzahlen([{ s: 1 }, { s: 1 }]), [2, 2])
gleich('folgenzahlen: zwei Staffeln, Staffel 0 und negative fallen weg', folgenzahlen([{ s: 0 }, { s: 1 }, { s: 1 }, { s: 1 }, { s: 2 }, { s: -1 }]), [3, 1, 4])
gleich('folgenzahlen: Reihenfolge nach erstem Auftreten der Staffel', folgenzahlen([{ s: 2 }, { s: 1 }, { s: 2 }]), [2, 1, 3])
gleich('folgenzahlen: eine einzelne Folge in Staffel 3 (Nummer ist nicht Anzahl)', folgenzahlen([{ s: 3 }]), [1, 1])

if (fehler.length) {
  console.error(`check-lib-direkt-i: ${fehler.length} Fehler\n- ${fehler.join('\n- ')}`)
  process.exit(1)
}
console.log('check-lib-direkt-i: istZweiteHaelfte, staffelRiegel, sendeSchluessel, staffelRelease, ausnahmeAbgelaufen, ausnahmeVorwarnung, anisearchAnimeId, quellenUndTermin, teilNachPartNummer, ordneTeilHinweis, normalisiereName, folgenzahlen.')
