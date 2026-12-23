/**
 * Seiten-Detektiv DD-52 (`regeln-seite-faellig.ts`): fällige Termine mit „≈“ oder „offen“. Feste Uhr, Fixture-Bestand. Je Grenze ein Fall mit und ohne Fund.
 */
import assert from 'node:assert/strict'
import type { Release, ReleaseEvent } from '../shared/types.ts'
import { EINSTUFUNG } from './daten-detektiv/einstufung.ts'
import { faelligUnbestaetigt } from './daten-detektiv/regeln-seite-faellig.ts'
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

assert.ok(EINSTUFUNG['DD-52'] && !MESSUNG.has('DD-52'), 'DD-52 ist eingestuft und kein reiner Messwert')
console.log('✓ DD-52: fällige Termine')
