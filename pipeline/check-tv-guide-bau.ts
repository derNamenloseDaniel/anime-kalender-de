/**
 * Der Bauschritt mit den TV-Guides (N170) am echten `ergaenzeTermineAusNewsUndTv`: Aus den roh gespeicherten Guides entsteht ein Termin mit Quelle,
 * ein Termin von Hand bekommt seine belegten Tage, der Film des Tages sein Ende (Black Fox: „Ende nicht bekannt“), und Auslassungen stehen im Protokoll.
 * Läuft gegen einen Wegwerf-Ordner (`AK_ROOT`), ohne Netz und ohne Datenbestand.
 */
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { Release } from '../shared/types.ts'
import { festeUhr } from '../tools/feste-uhr.ts'

const heute = '2027-01-08'
const gestern = '2027-01-07'
festeUhr(`${heute}T11:00:00Z`)

const wurzel = mkdtempSync(join(tmpdir(), 'tv-guide-bau-'))
process.env.AK_ROOT = wurzel
mkdirSync(join(wurzel, 'data', 'proposals'), { recursive: true })
mkdirSync(join(wurzel, 'public', 'data'), { recursive: true })
writeFileSync(join(wurzel, 'data', 'kino-ankuendigungen.yaml'), '[]\n')
writeFileSync(join(wurzel, 'data', 'proposals', 'anime2you.json'), JSON.stringify({ proposals: [] }))

const titel = (id: number, name: string, format: string, episodes: number) => ({ id, franchiseId: id, titleDe: name, titleRomaji: name, format, episodes, jpYear: 2020, genres: [], streams: [] })
const TITEL = [titel(900001, 'Kulissen-Serie', 'TV', 24), titel(900002, 'Hand-Serie', 'TV', 12), titel(900003, 'Kulissen-Fuchs', 'MOVIE', 1), titel(900004, 'Zähl-Serie', 'TV', 24)]
writeFileSync(join(wurzel, 'public', 'data', 'titles.json'), JSON.stringify(TITEL))

const G = 'https://www.anime2you.de/news/7/'
const eintrag = (name: string, tag: string, zeit: string, bis: string, nr?: number) => ({ sender: 'ProSieben MAXX', titel: name, tag, zeit, ende: { tag, zeit: bis }, ...(nr === undefined ? {} : { nr }) })
const guide = {
  geaendert: 'a',
  gelesenAm: gestern,
  montag: gestern,
  link: G,
  sender: ['ProSieben MAXX'],
  eintraege: [
    eintrag('Kulissen-Serie', gestern, '17:15', '17:40', 7),
    eintrag('Hand-Serie', gestern, '17:40', '18:05', 3),
    eintrag('Kulissen-Fuchs', heute, '20:15', '22:10'),
    eintrag('Zähl-Serie', gestern, '18:30', '18:55', 9),
    eintrag('Fremde Serie', heute, '22:10', '22:35', 1),
  ],
}

/* Eine Sendung der Programmseite mit Folgentitel: Die Folgenliste muss bis zum Vergleich der Zählung durchgereicht sein. */
const PROGRAMM = { 'tvde_prosieben-maxx+1': { titleId: 900004, titel: 'Zähl-Serie', folge: 'Der zweite Fall', sender: 'ProSieben MAXX', start: `${gestern}T18:30:00+01:00`, ende: `${gestern}T18:55:00+01:00`, gesehenAm: gestern } }
writeFileSync(join(wurzel, 'data', 'tmdb-folgen.json'), JSON.stringify({ 900004: { tmdbId: 1, folgen: [{ s: 1, e: 1, titel: 'Der erste Fall' }, { s: 1, e: 2, titel: 'Der zweite Fall' }] } }))

const { ergaenzeTermineAusNewsUndTv } = await import('./bau/08-news-tv.ts')

function bau(guides: unknown): { releases: Release[]; protokoll: string } {
  writeFileSync(join(wurzel, 'data', 'tv-programm.json'), JSON.stringify({ guides, sendungen: PROGRAMM }))
  const releases = [
    { slug: 'hand', titleId: 900002, name: 'Hand-Serie', platform: 'tv', sender: 'ProSieben MAXX', releaseType: 'weekly', sources: ['https://example.org/hand'], schedule: { firstEpisodeDate: '2027-01-05', episodeCount: 12 } },
    { slug: 'film', titleId: 900003, name: 'Kulissen-Fuchs', platform: 'tv', sender: 'ProSieben MAXX', releaseType: 'movie', sources: ['https://example.org/film'], schedule: { firstEpisodeDate: heute, time: '20:15' } },
  ] as unknown as Release[]
  const zeilen: string[] = []
  const alt = { log: console.log, warn: console.warn }
  console.log = console.warn = (...t: unknown[]) => void zeilen.push(t.join(' '))
  try {
    ergaenzeTermineAusNewsUndTv({ titles: new Map(TITEL.map((t) => [t.id, t])), releases } as unknown as Parameters<typeof ergaenzeTermineAusNewsUndTv>[0])
  } finally {
    Object.assign(console, alt)
  }
  return { releases, protokoll: zeilen.join('\n') }
}

const { releases, protokoll } = bau({ 7: guide })
const neu = releases.filter((r) => r.slug.startsWith('auto-'))
assert.deepEqual(neu.map((r) => [r.slug, r.schedule.observed, r.schedule.time, r.sources]), [
  ['auto-900004-tv-prosieben-maxx', { 2: gestern }, '18:30', ['https://tv.de/sendung/r/s,1/', neu[0]!.sources![1]]],
  ['auto-900001-tv-prosieben-maxx', { 7: gestern }, '17:15', [G]],
])
assert.match(protokoll, new RegExp(`TV-Guide zählt 900004\\|ProSieben MAXX anders.*: ${gestern} Guide 9, Programm 2`))
const [hand, film] = releases as [Release, Release]
assert.deepEqual(hand.schedule.observed, { 3: gestern }, 'der Termin von Hand bekommt den belegten Tag')
assert.deepEqual(film.sendungen, [{ start: `${heute}T20:15`, ende: `${heute}T22:10` }], 'der Film des Tages bekommt sein Ende')
assert.match(protokoll, /TV-Guide: 1 Titel ohne Eintrag im Bestand: Fremde Serie/)
assert.match(protokoll, /TV-Guide: 3 Sendungen aus 1 Guides, 1 weitere führt schon die Programmseite/)

const ohne = bau(undefined)
assert.equal(ohne.releases.length, 3)
assert.match(ohne.protokoll, /kein Guide im Bestand/, 'ein leerer Bestand ist kein stiller Erfolg')

rmSync(wurzel, { recursive: true, force: true })
console.log('check-tv-guide-bau: ok')
