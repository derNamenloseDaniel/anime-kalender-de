/**
 * Seiten-Detektiv DD-52 (`regeln-seite-faellig.ts`): fällige Termine mit „≈“ oder „offen“. Feste Uhr, Fixture-Bestand. Je Grenze ein Fall mit und ohne Fund.
 */
import assert from 'node:assert/strict'
import type { Release, ReleaseEvent } from '../shared/types.ts'
import { EINSTUFUNG } from './daten-detektiv/einstufung.ts'
import { faelligUnbestaetigt } from './daten-detektiv/regeln-seite-faellig.ts'
import { handbelegOhneWeg } from './daten-detektiv/regeln-seite-handbeleg.ts'
import type { SeitenBestand as Bestand } from './daten-detektiv/seite-hilfen.ts'
import { MESSUNG } from './daten-detektiv/seiten-liste.ts'
import { festeUhr } from './feste-uhr.ts'

const HEUTE = '2026-12-23'
festeUhr('2026-12-23T11:00:00Z') // 12:00 Berlin

const ev = (slug: string, date: string, extra: Partial<ReleaseEvent> = {}): ReleaseEvent =>
  ({ id: `${slug}@${date}`, releaseSlug: slug, titleId: 1, name: slug, date, platform: 'primevideo', releaseType: 'batch', estimated: true, ...extra }) as ReleaseEvent
const rechne = (events: ReleaseEvent[], releases: Release[] = []) =>
  faelligUnbestaetigt({ heute: HEUTE, events, releases } as unknown as Bestand)
const slugs = (events: ReleaseEvent[]) => rechne(events).treffer.map((t) => t.schluessel.split('|')[0])

// ---- Grenze 24 Stunden: genau 24 h zählt nicht, eine Minute mehr zählt; mit Uhrzeit ab ihr ----
assert.deepEqual(slugs([ev('genau', '2026-12-22', { time: '12:00' }), ev('knapp', '2026-12-22', { time: '11:59' }), ev('gestern-ohne-zeit', '2026-12-22'), ev('heute', HEUTE)]).sort(), ['gestern-ohne-zeit', 'knapp'])

// ---- Nur „≈“ oder „offen“; TV und Ausgebliebenes nicht ----
{
  const events = [
    ev('geschaetzt', '2026-12-20'),
    ev('offen', '2026-12-20', { estimated: undefined, sprache: 'offen' }),
    ev('sicher', '2026-12-20', { estimated: false }),
    ev('tv', '2026-12-20', { platform: 'tv' }),
    ev('ausgeblieben', '2026-12-20', { verpasst: { gemeldetAm: '2026-12-22' } as never }),
    ev('nachgeholt', '2026-12-20', { verpasst: { erschienenAm: '2026-12-22' } as never }),
  ]
  assert.deepEqual(slugs(events).sort(), ['geschaetzt', 'nachgeholt', 'offen'])
  assert.equal(rechne(events).geprueft, 4, 'geprüft: fällige Termine ohne TV und ohne Ausgebliebene')
}

// ---- Text: Titel, Anbieter samt Kanal, Tage, was fehlt; jüngste zuerst ----
{
  const r = rechne(
    [
      ev('alt', '2026-12-13', { releaseType: 'weekly', episode: 11 }),
      ev('neu', '2026-12-21'),
      ev('scheibe', '2026-12-18', { platform: 'disc', releaseType: 'disc' }),
      ev('ton', '2026-12-19', { platform: 'adn', estimated: undefined, sprache: 'offen' }),
    ],
    [{ slug: 'neu', kanal: 'Aniverse' } as Release],
  )
  assert.deepEqual([r.id, r.name], ['DD-52', 'Fällige Termine noch „≈“ oder „offen“'])
  assert.deepEqual(r.treffer.map((t) => t.schluessel), ['neu|2026-12-21|', 'ton|2026-12-19|', 'scheibe|2026-12-18|', 'alt|2026-12-13|11'])
  assert.equal(r.treffer[0]!.text, 'neu, Prime Video (Aniverse), 2026-12-21: 2 Tage überfällig, „≈“; fehlt ein Beleg, dass der Titel am Starttag beim Anbieter war (Prime sperrt Abrufe: Prüfliste der Erweiterung)')
  assert.match(r.treffer[1]!.text, /4 Tage überfällig, „offen“; fehlt ein Beleg zur deutschen Tonspur beim Anbieter$/)
  assert.match(r.treffer[2]!.text, /5 Tage überfällig, „≈“; fehlt ein Händlerbeleg zum Erscheinungstag$/)
  assert.match(r.treffer[3]!.text, /^alt Folge 11, Prime Video, 2026-12-13: 10 Tage überfällig, „≈“; fehlt eine Sichtung der Folge mit deutschem Ton/)
}

// ---- DD-53: Handbeleg „auf Deutsch“ ohne Weg ----
{
  const titel = (id: number, extra: object = {}) => ({ id, slug: `t${id}`, titleDe: `Name ${id}`, streams: [], watchLinks: [], ...extra })
  const beleg = (anilistId: number, extra: object = {}) => ({ anilistId, platform: 'primevideo', dub: true, checkedAt: '2026-08-25', ...extra })
  const titles = [
    titel(1), titel(2, { streams: [{ platform: 'primevideo' }] }), titel(3, { watchLinks: [{ kind: 'stream', url: 'https://www.amazon.de/dp/X' }] }),
    titel(4, { watchLinks: [{ kind: 'buy', url: 'https://www.amazon.de/dp/X' }] }), titel(5), titel(6), titel(7, { watchLinks: [{ kind: 'stream', url: 'https://www.amazon.de/dp/X' }] }), titel(8), titel(9, { watchLinks: [{ kind: 'stream', url: 'https://www.netflix.com/title/1' }] }),
  ]
  const handbelege = [beleg(1), beleg(2), beleg(3), beleg(4), beleg(5), beleg(5, { dub: undefined, available: false, checkedAt: '2026-09-01' }), beleg(6, { dub: false }), beleg(7, { platform: 'netflix' }), beleg(99), beleg(8, { available: false }), beleg(9)]
  const r = handbelegOhneWeg({ titles, handbelege } as unknown as Bestand)
  assert.deepEqual([r.id, r.name], ['DD-53', 'Handbeleg „auf Deutsch“ ohne Weg beim Anbieter'])
  assert.deepEqual(r.treffer.map((t) => t.schluessel), ['1|primevideo', '4|primevideo', '7|netflix', '9|primevideo'], 'Stream und Amazon-Bezugsweg zählen (nicht Kauf); ein jüngeres „nicht da“ gilt; unbekannte Titel nicht')
  assert.equal(r.geprueft, 6, 'jüngster Beleg je Titel und Anbieter, nur Ja, nur Titel im Datensatz')
  assert.match(r.treffer[0]!.text, /^Name 1 .*: Handbeleg vom 2026-08-25 „primevideo auf Deutsch“/)
}

// ---- DD-53: Kanal-Anbieter ohne eigene Webseite und seit dem Beleg abgegangene Wege ----
{
  const prime = (extra: object) => ({ platform: 'primevideo', ...extra })
  const weg = (entferntAm: string, extra: object = {}) => ({ entfernteStreams: [prime({ entferntAm, ...extra })] })
  const faelle: [number, string, object, string | undefined][] = [
    [10, 'aniverse', { streams: [prime({ kanal: 'aniverse' })] }, '2026-08-25'],
    [11, 'aniverse', { streams: [prime({ kanaele: ['Crunchyroll', 'Aniverse'] })] }, '2026-08-25'],
    [12, 'aniverse', { streams: [prime({ kanal: 'crunchyroll' })] }, '2026-08-25'],
    [13, 'aniverse', { streams: [{ platform: 'netflix', kanal: 'aniverse' }] }, '2026-08-25'],
    [14, 'crunchyroll', { streams: [prime({ kanal: 'Crunchyroll' })] }, '2026-08-25'],
    [15, 'primevideo', weg('2026-09-28'), '2026-08-25'],
    [16, 'primevideo', weg('2026-08-25'), '2026-08-25'],
    [17, 'primevideo', weg('2026-08-24'), '2026-08-25'],
    [18, 'netflix', weg('2026-09-28'), '2026-08-25'],
    [19, 'primevideo', weg('2026-09-28'), undefined],
    [20, 'aniverse', weg('2026-09-28', { kanal: 'aniverse' }), '2026-08-25'],
    [21, 'aniverse', weg('2026-09-28', { kanal: 'crunchyroll' }), '2026-08-25'],
    [22, 'primevideo', weg('2026-09-28'), ''],
  ]
  const titles = faelle.map(([id, , extra]) => ({ id, slug: `t${id}`, titleDe: `Name ${id}`, streams: [], watchLinks: [], ...extra }))
  const handbelege = faelle.map(([anilistId, platform, , checkedAt]) => ({ anilistId, platform, dub: true, checkedAt }))
  const r = handbelegOhneWeg({ titles, handbelege } as unknown as Bestand)
  assert.deepEqual(r.treffer.map((t) => t.schluessel), ['12|aniverse', '13|aniverse', '14|crunchyroll', '17|primevideo', '18|netflix', '19|primevideo', '21|aniverse', '22|primevideo'])
  assert.equal(r.geprueft, 13)
}

assert.ok(EINSTUFUNG['DD-53'])
assert.ok(EINSTUFUNG['DD-52'] && !MESSUNG.has('DD-52'), 'DD-52 ist eingestuft und kein reiner Messwert')
console.log('✓ DD-52: fällige Termine')
