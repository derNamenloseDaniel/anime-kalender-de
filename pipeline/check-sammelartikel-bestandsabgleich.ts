/**
 * Zusicherungen für den Bestandsabgleich von Disc- und TV-Zeilen der Sammelartikel (N-170, aus N-156):
 * Eine Zeile, die der Bestand schon trägt (Release desselben Titels, derselben Plattform, desselben Tages; beim Fernsehen
 * derselbe Sender), ist „bestätigt (Bestand)“ und zählt nicht mehr als offen/unklar. Kein Treffer: bleibt offen.
 * Alle Werte sind Fixtures — kein Lesen von `public/data`, keine Uhr.
 *
 * Aufruf: npx tsx pipeline/check-sammelartikel-bestandsabgleich.ts
 */
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { discTvBestand, ergebnisseZu, type AusgabeTitel, type BestandRelease } from './lib/aussagen-abgleich.ts'
import { Katalog } from './lib/aussagen-zuordnung.ts'
import type { Aussage } from './lib/aussagen.ts'
import { bestaetigtDurchBestand, brauchtMenschen, frischeDiscTvAuf, fuehreZusammen } from './lib/sammelartikel-lauf.ts'

const quelle = { url: 'https://www.anime2you.de/news/9/x/', veroeffentlicht: '2026-12-01', leser: 'anime2you-tabelle' as const }
const basis = { quelle, konfidenz: 0.6, gruende: [], zitat: 'Zeile' }
const tvZeile = (titel: string, sender: string, datum: string): Aussage => ({ ...basis, titel, art: 'tv', plattformen: ['tv'], deutsch: 'unklar', sender, folge: 'Folge 4-5', datum })
const discZeile = (titel: string, datum: string, zusatz?: string): Aussage => ({ ...basis, titel, ...(zusatz ? { zusatz } : {}), art: 'disc', plattformen: ['disc'], deutsch: 'unklar', verlag: 'KSM Anime', format: 'Blu-ray', datum })

const titel = new Map<number, AusgabeTitel>([
  [11, { id: 11, titleDe: 'Alpha Hunter', format: 'TV', jpYear: 2020 }],
  [12, { id: 12, titleDe: 'Beta Garden', format: 'TV', jpYear: 2021 }],
  [13, { id: 13, titleDe: 'Gamma Bay', format: 'TV', jpYear: 2022 }],
])
const katalog = new Katalog([...titel.values()])

// Bestand: je Rolle zwei Glieder. TV: Alpha bei Fun (Starttag + beobachteter Tag), Beta bei MAXX (Sendungen); dazu Alpha auf MAXX am selben Tag.
const releases: BestandRelease = [
  { slug: 'tv-alpha-fun', titleId: 11, platform: 'tv', sender: 'ProSieben FUN', schedule: { firstEpisodeDate: '2026-11-30', observed: { '2': '2026-12-07' } } },
  { slug: 'tv-alpha-maxx', titleId: 11, platform: 'tv', sender: 'ProSieben MAXX', schedule: { firstEpisodeDate: '2026-12-02' } },
  { slug: 'tv-beta-maxx', titleId: 12, platform: 'tv', sender: 'ProSieben MAXX', schedule: { firstEpisodeDate: '2026-11-05' }, sendungen: [{ start: '2026-12-11T18:25' }] },
  { slug: 'disc-gamma', titleId: 13, platform: 'disc', schedule: { firstEpisodeDate: '2027-03-25' } },
  { slug: 'disc-alpha', titleId: 11, platform: 'disc', schedule: { firstEpisodeDate: '2027-01-29' } },
  { slug: 'tv-delta-ohne-sender', titleId: 14, platform: 'tv', schedule: { firstEpisodeDate: '2026-12-20' } },
  { slug: 'streaming-gamma', titleId: 13, platform: 'crunchyroll', schedule: { firstEpisodeDate: '2027-04-01' } },
]
const zuordnung = (id: number) => ({ anilistId: id, name: 'x', wie: 'name-genau' as const })
const status = (a: Aussage, id: number) => discTvBestand(a, zuordnung(id), releases).status

// --- TV: Treffer ----------------------------------------------------------------------------------
assert.equal(status(tvZeile('Alpha Hunter', 'ProSieben FUN', '2026-11-30'), 11), 'bekannt', 'Starttag, richtiger Sender')
assert.equal(status(tvZeile('Alpha Hunter', 'ProSieben FUN', '2026-12-07'), 11), 'bekannt', 'beobachteter Folgentag')
assert.equal(status(tvZeile('Beta Garden', 'ProSieben MAXX', '2026-12-11'), 12), 'bekannt', 'Sendung des Tages')
assert.equal(discTvBestand(tvZeile('Beta Garden', 'ProSieben MAXX', '2026-12-11'), zuordnung(12), releases).release?.slug, 'tv-beta-maxx')
assert.equal(discTvBestand(tvZeile('Alpha Hunter', 'ProSieben MAXX', '2026-12-02'), zuordnung(11), releases).release?.slug, 'tv-alpha-maxx', 'bei zwei Sendern des Titels gewinnt der des Artikels')
assert.equal(status(tvZeile('Alpha Hunter', ' prosieben  fun ', '2026-11-30'), 11), 'bekannt', 'Schreibweise des Senders: Groß-/Kleinschreibung und Leerraum egal')
// --- TV: kein Treffer ----------------------------------------------------------------------------
assert.equal(status(tvZeile('Alpha Hunter', 'ProSieben FUN', '2026-12-01'), 11), 'nicht-abgeglichen', 'ein Tag danach')
assert.equal(status(tvZeile('Alpha Hunter', 'ProSieben FUN', '2026-11-29'), 11), 'nicht-abgeglichen', 'ein Tag davor')
assert.equal(status(tvZeile('Alpha Hunter', 'ProSieben FUN', '2026-12-02'), 11), 'nicht-abgeglichen', 'der Tag gehört einem anderen Sender des Titels')
assert.equal(status(tvZeile('Beta Garden', 'SUPER RTL', '2026-12-11'), 12), 'nicht-abgeglichen', 'anderer Sender am selben Tag')
assert.equal(status(tvZeile('Beta Garden', 'ProSieben MAXX', '2026-11-30'), 12), 'nicht-abgeglichen', 'richtiger Sender, Tag nur bei einem anderen Titel')
assert.equal(status({ ...tvZeile('Alpha Hunter', 'ProSieben FUN', '2026-11-30'), sender: undefined }, 11), 'nicht-abgeglichen', 'ohne Sender kein Treffer')
assert.equal(status({ ...tvZeile('Alpha Hunter', 'ProSieben FUN', '2026-11-30'), datum: undefined }, 11), 'nicht-abgeglichen', 'ohne Tag kein Treffer')
assert.equal(status({ ...tvZeile('Delta', 'x', '2026-12-20'), sender: undefined }, 14), 'nicht-abgeglichen', 'weder Aussage noch Release nennen einen Sender: kein „gleicher Sender“')
assert.equal(discTvBestand(tvZeile('Alpha Hunter', 'ProSieben FUN', '2026-11-30'), zuordnung(11), releases).release?.firstEpisodeDate, '2026-11-30', 'Release mit Starttag')
// --- Disc: Treffer und kein Treffer ----------------------------------------------------------------
assert.equal(status(discZeile('Gamma Bay', '2027-03-25'), 13), 'bekannt', 'Titel, Disc, Tag')
assert.equal(status(discZeile('Gamma Bay', '2027-03-25', 'Komplettbox'), 13), 'bekannt', 'der Zusatz wird nicht verglichen')
assert.equal(status({ ...discZeile('Gamma Bay', '2027-03-25'), art: 'disc-verschoben', altDatum: '2027-02-01' }, 13), 'bekannt', 'Verschiebung: der neue Tag zählt')
assert.equal(status(discZeile('Alpha Hunter', '2027-01-29'), 11), 'bekannt')
assert.equal(status(discZeile('Gamma Bay', '2027-03-26'), 13), 'nicht-abgeglichen', 'ein Tag danach')
assert.equal(status(discZeile('Gamma Bay', '2027-03-24'), 13), 'nicht-abgeglichen', 'ein Tag davor')
assert.equal(status(discZeile('Gamma Bay', '2027-01-29'), 13), 'nicht-abgeglichen', 'Tag einer Disc eines anderen Titels')
assert.equal(status({ ...discZeile('Gamma Bay', '2027-04-01'), plattformen: ['disc'] }, 13), 'nicht-abgeglichen', 'der Streaming-Release am Tag ist keine Disc')
assert.equal(status({ ...discZeile('Gamma Bay', '2027-03-25'), plattformen: [] }, 13), 'nicht-abgeglichen', 'ohne Plattform kein Treffer')

// --- Urteil: bestätigte Zeilen brauchen keinen Menschen -------------------------------------------------
const lauf = ergebnisseZu(
  [tvZeile('Alpha Hunter', 'ProSieben FUN', '2026-11-30'), tvZeile('Beta Garden', 'ProSieben MAXX', '2026-12-12'), discZeile('Gamma Bay', '2027-03-25', 'Komplettbox'), discZeile('Gamma Bay', '2027-03-26', 'Vol. 2'), discZeile('Unbekannt', '2027-03-25')],
  katalog, titel, releases, [],
)
assert.deepEqual(lauf.map((e) => e.bestand.status), ['bekannt', 'nicht-abgeglichen', 'bekannt', 'nicht-abgeglichen', 'ohne-zuordnung'], 'ergebnisseZu reicht die Releases an den Abgleich')
assert.deepEqual(lauf.map(brauchtMenschen), [false, true, false, true, true], 'bestätigt: nein; Disc mit Vorbehalt „Zusatz nicht aufgelöst“ und Treffer: nein; kein Treffer und offen: ja')
assert.equal(lauf[2]!.zuordnung?.vorbehalt !== undefined, true, 'Fixture: die bestätigte Disc trägt wirklich einen Vorbehalt')
// bestaetigtDurchBestand unmittelbar: nur Disc/TV mit Status „bekannt“.
const bekannt = { status: 'bekannt' as const }
assert.deepEqual(['tv', 'disc', 'disc-verschoben'].map((art) => bestaetigtDurchBestand({ art: art as Aussage['art'], bestand: bekannt })), [true, true, true])
assert.equal(bestaetigtDurchBestand({ art: 'tv', bestand: { status: 'nicht-abgeglichen' } }), false, 'Disc/TV ohne Treffer')
assert.equal(bestaetigtDurchBestand({ art: 'disc', bestand: { status: 'ohne-zuordnung' } }), false)
assert.equal(bestaetigtDurchBestand({ art: 'start', bestand: bekannt }), false, 'Streaming nie über diesen Weg')
// Ein Streaming-Start mit deutsch „unklar“ bleibt offen, auch wenn der Bestand ihn „bekannt“ nennt: nur Disc und TV werden bestätigt.
assert.equal(brauchtMenschen({ art: 'start', deutsch: 'unklar', bestand: { status: 'bekannt' } }), true)
assert.equal(brauchtMenschen({ art: 'omu-start', deutsch: 'unklar', bestand: { status: 'bekannt' } }), true)

// --- Gespeicherte Vorschläge auffrischen -------------------------------------------------------------
const heute = '2026-12-05'
const gespeichert = fuehreZusammen([], lauf.map((e) => ({ ...e, bestand: { status: 'nicht-abgeglichen' as const } })), heute).liste
assert.equal(gespeichert.filter((v) => v.offenOderUnklar).length, 5, 'Fixture: vor dem Auffrischen sind alle fünf offen/unklar')
const start = fuehreZusammen([], [{ ...lauf[0]!, art: 'start', titel: 'Delta', deutsch: 'unklar', bestand: { status: 'neu' as const } }], heute).liste
const frisch = frischeDiscTvAuf([...gespeichert, ...start], releases)
assert.deepEqual(frisch.map((v) => v.offenOderUnklar), [false, true, false, true, true, true], 'zwei bestätigt, drei bleiben offen, der Start bleibt offen')
assert.equal(frisch[1], gespeichert[1], 'ohne Änderung bleibt es dasselbe Objekt')
assert.equal(frisch[5], start[0], 'ein Streaming-Start wird nicht angefasst')
assert.equal(frisch[0]!.ergebnis.bestand.release?.slug, 'tv-alpha-fun')
assert.equal(frisch[0]!.erstGesehen, heute, 'erstGesehen bleibt')
// Verschwindet der Release, wird die Zeile wieder offen.
const ohneRelease = frischeDiscTvAuf(frisch, releases.filter((r) => r.slug !== 'tv-alpha-fun'))
assert.equal(ohneRelease[0]!.offenOderUnklar, true, 'ohne Release wieder offen')
assert.equal(ohneRelease[0]!.ergebnis.bestand.status, 'nicht-abgeglichen')

// Verdrahtung im Lauf (läuft nur mit Netz, darum als Quelltext-Wächter wie in check-sammelartikel-tabellen.ts): die Liste geht durchs Auffrischen, mit denselben Releases wie der Abgleich.
const fetchQuelle = readFileSync('pipeline/fetch-sammelartikel.ts', 'utf8')
assert.ok(fetchQuelle.includes('frischeDiscTvAuf(beschneide(z.liste, heute), releases)'), 'Lauf frischt die gespeicherten Vorschläge auf')
assert.ok(fetchQuelle.includes('const ergebnisse = ergebnisseZu(gelesen.aussagen, katalog, titel, releases, ausschluss)'), 'derselbe Bestand für neue und gespeicherte Aussagen')

console.log('check-sammelartikel-bestandsabgleich: ok')
