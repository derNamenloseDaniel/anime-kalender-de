/**
 * Test der Belegleiter der Folgenzahl (`shared/folgenzahl-cours.ts`, `pipeline/lib/laufzeit-aussagen.ts`, Stufe 2 in `bau/05-releases.ts`):
 * Cours-Aussage ⇒ abgeleitete, gekennzeichnete Zahl; ausdrückliche Gesamtzahl bleibt; Pauschale nur ohne alles. Erfundene Fälle plus der echte
 * Fall Devils' Crest (AniList 203275, ANN 10.11.2026). Kein Netz.
 */
import assert from 'node:assert/strict'
import {
  COURS_FOLGEN,
  coursFolgenzahl,
  coursHinweis,
  istGesamtzahlGlaubwuerdig,
  raeumeCoursAuf,
  wendeCoursAn,
  zahlHinweisFeld,
} from '../shared/folgenzahl-cours.ts'
import { parseLaufzeitAussagen, laufzeitAussage, alsCoursAussage } from '../pipeline/lib/laufzeit-aussagen.ts'
import { ergaenzeFolgenzahl } from '../pipeline/bau/05-releases.ts'
import { stuetzeAufCours } from '../pipeline/bau/06-cr-simuldubs.ts'
import { expandEvents } from '../shared/logic.ts'
import { eventDescription } from '../shared/ics.ts'

const aussage = (anzahl, extra = {}) => ({ anzahl, quelle: 'ANN', datum: '2026-11-10', ...extra })

// --- Zahl je Cours (Messung: 12 / 24 / 50 am Median, 36 = 3 × 12)
assert.deepEqual(COURS_FOLGEN, { 1: 12, 2: 24, 3: 36, 4: 50 })
assert.equal(coursFolgenzahl(1), 12)
assert.equal(coursFolgenzahl(2), 24)
assert.equal(coursFolgenzahl(3), 36)
assert.equal(coursFolgenzahl(4), 50)
assert.equal(coursFolgenzahl(2, true), 12, 'geteilt: nur Cour 1 bekommt Termine')
assert.equal(coursFolgenzahl(4, true), 12)
assert.equal(coursFolgenzahl(2, false), 24)

// --- Anwenden: ersetzt Annahmen, nie eine ausdrückliche Zahl
const pauschal = () => ({ firstEpisodeDate: '2026-11-06', episodeCount: 12, episodeCountAssumed: true })
let s = pauschal()
assert.equal(wendeCoursAn(s, aussage(2)), true)
assert.equal(s.episodeCount, 24)
assert.equal(s.episodeCountAssumed, true, 'abgeleitet bleibt ≈')
assert.equal(s.episodeCountSource, 'cours')
assert.deepEqual(s.cours, aussage(2))

s = { firstEpisodeDate: '2026-11-06', episodeCount: 12, episodeCountAssumed: true, episodeCountSource: 'anisearch' }
assert.equal(wendeCoursAn(s, aussage(2)), true, 'vorläufiges aniSearch weicht der Cours-Aussage')
assert.equal(s.episodeCount, 24)
assert.equal(s.episodeCountSource, 'cours')

s = { firstEpisodeDate: '2026-11-06' }
assert.equal(wendeCoursAn(s, aussage(1)), true, 'ohne jede Zahl')
assert.equal(s.episodeCount, 12)

s = { firstEpisodeDate: '2026-11-06', episodeCount: 13 }
assert.equal(wendeCoursAn(s, aussage(2)), false, 'ausdrückliche Gesamtzahl bleibt (Stufe 1 vor 2)')
assert.deepEqual(s, { firstEpisodeDate: '2026-11-06', episodeCount: 13 })

s = pauschal()
wendeCoursAn(s, aussage(2), 30)
assert.equal(s.episodeCount, 30, 'gesichtet ist mehr als abgeleitet: die Untergrenze gilt')
s = pauschal()
wendeCoursAn(s, aussage(2), 24)
assert.equal(s.episodeCount, 24, 'gleich der Ableitung')
s = pauschal()
wendeCoursAn(s, aussage(2), 23)
assert.equal(s.episodeCount, 24, 'knapp darunter ändert nichts')

s = pauschal()
wendeCoursAn(s, aussage(2, { geteilt: true }))
assert.equal(s.episodeCount, 12, 'Split-Cour: nur Cour 1')
assert.equal(s.cours.geteilt, true)

// --- Hinweis: Quelle und Tag, nur wo die Zahl wirklich aus der Aussage stammt
s = pauschal()
wendeCoursAn(s, aussage(2))
assert.equal(coursHinweis(s), '2 Cours laut ANN, 10.11.2026')
assert.deepEqual(zahlHinweisFeld(s), { zahlHinweis: '2 Cours laut ANN, 10.11.2026' })
s = pauschal()
wendeCoursAn(s, aussage(1))
assert.equal(coursHinweis(s), '1 Cour laut ANN, 10.11.2026')
s = pauschal()
wendeCoursAn(s, aussage(2, { geteilt: true }))
assert.equal(coursHinweis(s), '2 Cours (geteilt) laut ANN, 10.11.2026 – Cour 2 ohne Termin')
s = pauschal()
wendeCoursAn(s, aussage(2))
assert.equal(coursHinweis({ ...s, episodeCountAssumed: false }), undefined, 'belegt: kein Hinweis')
assert.equal(coursHinweis({ ...s, episodeCountSource: 'anisearch' }), undefined, 'andere Herkunft: kein Hinweis')
assert.equal(coursHinweis({ ...s, cours: undefined }), undefined, 'ohne Tatsache: kein Hinweis')
assert.deepEqual(zahlHinweisFeld(pauschal()), {})

// --- Aufräumen: `cours` bleibt nur, solange die Zahl daraus stammt
const a = { slug: 'bleibt', schedule: { ...pauschal(), episodeCountSource: 'cours', cours: aussage(2) } }
const b = { slug: 'belegt-geworden', schedule: { firstEpisodeDate: 'x', episodeCount: 24, cours: aussage(2), episodeCountSource: 'cours' } }
const c = { slug: 'anilist-loest-ab', schedule: { ...pauschal(), cours: aussage(2) } }
const d = { slug: 'nie-gehabt', schedule: pauschal() }
assert.deepEqual(raeumeCoursAuf([a, b, c, d]), ['belegt-geworden', 'anilist-loest-ab'])
assert.ok(a.schedule.cours && !b.schedule.cours && !c.schedule.cours)

// --- Falle: eine Zahl nahe an den gesendeten Folgen ist keine Gesamtzahl (en-Wikipedia: 9 Zeilen bei 8 gesendeten)
assert.equal(istGesamtzahlGlaubwuerdig(9, 8, true), false, 'gesendet + 1')
assert.equal(istGesamtzahlGlaubwuerdig(8, 8, true), false, 'gleich gesendet')
assert.equal(istGesamtzahlGlaubwuerdig(3, 8, true), false, 'unter gesendet (TMDB listet 3)')
assert.equal(istGesamtzahlGlaubwuerdig(10, 8, true), true, 'gesendet + 2 ist mehr als eine Tabelle zeigt')
assert.equal(istGesamtzahlGlaubwuerdig(9, 8, false), true, 'beendete Serie: die Tabelle ist vollständig')
assert.equal(istGesamtzahlGlaubwuerdig(9, 8, true, true), true, 'unabhängig bestätigt')

// --- Laden: Pflichtfelder, Zitat, Doppelte
const gut = { anilistId: 1, cours: 2, quelle: 'ANN', url: 'https://example.org/a', zitat: 'two consecutive cours', datum: '2026-11-10' }
const parse = (e) => parseLaufzeitAussagen({ eintraege: [e] })
assert.equal(parse(gut).get(1).anzahl, 2)
assert.equal(parse({ ...gut, geteilt: true }).get(1).geteilt, true)
assert.equal(parse(gut).get(1).geteilt, undefined)
for (const [was, kaputt] of [
  ['anilistId', { ...gut, anilistId: undefined }],
  ['anilistId Text', { ...gut, anilistId: '1' }],
  ['cours 0', { ...gut, cours: 0 }],
  ['cours 5', { ...gut, cours: 5 }],
  ['cours fehlt', { ...gut, cours: undefined }],
  ['quelle', { ...gut, quelle: ' ' }],
  ['url', { ...gut, url: 'http://example.org' }],
  ['zitat', { ...gut, zitat: '' }],
  ['datum', { ...gut, datum: '10.11.2026' }],
]) assert.throws(() => parse(kaputt), Error, `Fehler erwartet: ${was}`)
assert.throws(() => parseLaufzeitAussagen({ eintraege: [gut, gut] }), /doppelt/)
assert.equal(parseLaufzeitAussagen(undefined).size, 0)

// --- Die Datei im Repo: Devils' Crest ist der erste Fall
const dc = laufzeitAussage(203275)
assert.equal(dc.anzahl, 2)
assert.equal(dc.geteilt, undefined, 'ANN: zwei aufeinanderfolgende Cours, also durchgehend')
assert.equal(dc.datum, '2026-11-10')
assert.match(dc.url, /^https:\/\/www\.animenewsnetwork\.com\/news\/2026-11-10\//)
assert.equal(laufzeitAussage(undefined), undefined)
assert.equal(laufzeitAussage(1), undefined)
assert.equal('url' in alsCoursAussage(dc), false, 'am Termin steht die Adresse nicht, sie steht in `sources`')

// --- Stufen im Bau (`ergaenzeFolgenzahl`): AniList → aniSearch → Cours → Pauschale
const eintrag = { slug: 't' }
const keinAnisearch = () => undefined
const lauf = (title, anisearch = keinAnisearch, schedule = { firstEpisodeDate: '2026-11-06', observed: { 1: '2026-11-06', 2: '2026-11-06', 3: '2026-11-13' } }) => {
  const sources = ['https://www.amazon.de/dp/X']
  ergaenzeFolgenzahl(eintrag, schedule, title, 2026, anisearch, sources)
  return { schedule, sources }
}
let r = lauf({ id: 203275 })
assert.equal(r.schedule.episodeCount, 24, 'Devils\' Crest: zwei Cours statt der Pauschale zwölf')
assert.equal(r.schedule.episodeCountAssumed, true)
assert.equal(r.schedule.episodeCountSource, 'cours')
assert.ok(r.sources.includes(dc.url), 'die Quelle der Aussage steht in sources')
assert.equal(coursHinweis(r.schedule), '2 Cours laut ANN, 10.11.2026')

r = lauf({ id: 203275 }, () => ({ count: 12, estimated: true }))
assert.equal(r.schedule.episodeCount, 24, 'vorläufiges aniSearch (so stand Devils\' Crest im Bestand) weicht')
assert.equal(r.schedule.episodeCountSource, 'cours')

r = lauf({ id: 203275 }, () => ({ count: 13, estimated: false }))
assert.equal(r.schedule.episodeCount, 13, 'aniSearch ohne „vorläufig“ ist eine Gesamtzahl und geht vor')
assert.equal(r.schedule.episodeCountAssumed, undefined)
assert.equal(r.schedule.cours, undefined)
assert.equal(r.sources.length, 1)

r = lauf({ id: 203275, episodes: 26, jpYear: 2026 })
assert.equal(r.schedule.episodeCount, 26, 'AniList mit passendem Jahr geht vor')
assert.equal(r.schedule.episodeCountAssumed, undefined)
assert.equal(r.schedule.cours, undefined)

r = lauf({ id: 203275, episodes: 12, jpYear: 2020 })
assert.equal(r.schedule.episodeCount, 24, 'AniList-Zahl aus anderem Jahr zählt nicht, die Cours-Aussage schon')

r = lauf({ id: 5 })
assert.equal(r.schedule.episodeCount, 12, 'nichts davon: Pauschale')
assert.equal(r.schedule.episodeCountAssumed, true)
assert.equal(r.schedule.episodeCountSource, undefined)
r = lauf(undefined)
assert.equal(r.schedule.episodeCount, 12, 'ohne Titel: Pauschale')

r = lauf({ id: 203275 }, keinAnisearch, { firstEpisodeDate: '2026-11-06', observed: { 1: '2026-11-06', 40: '2027-06-01' } })
assert.equal(r.schedule.episodeCount, 40, 'gesichtet ist mehr als abgeleitet')

// --- Crunchyroll-Kalender (`bau/06-cr-simuldubs.ts`): dieselbe Stufe 2, gleiche Regeln
const crRelease = (titleId, schedule = {}) => ({
  slug: 'cr-x',
  titleId,
  platform: 'crunchyroll',
  releaseType: 'weekly',
  schedule: { firstEpisodeDate: '2026-11-06', episodeCount: 12, episodeCountAssumed: true, episodeCountSource: 'anisearch', observed: { 1: '2026-11-06', 2: '2026-11-13' }, ...schedule },
  sources: ['https://www.crunchyroll.com/x'],
})
let cr = crRelease(203275)
stuetzeAufCours(cr, 203275)
assert.equal(cr.schedule.episodeCount, 24)
assert.equal(cr.schedule.episodeCountSource, 'cours')
assert.equal(cr.schedule.episodeCountAssumed, true)
assert.deepEqual(cr.sources, ['https://www.crunchyroll.com/x', dc.url])
cr = crRelease(5)
stuetzeAufCours(cr, 5)
assert.equal(cr.schedule.episodeCountSource, 'anisearch', 'ohne Aussage bleibt es beim vorläufigen aniSearch')
assert.equal(cr.sources.length, 1)
cr = crRelease(203275, { episodeCountAssumed: undefined, episodeCountSource: undefined, episodeCount: 13 })
stuetzeAufCours(cr, 203275)
assert.equal(cr.schedule.episodeCount, 13, 'ausdrückliche Zahl bleibt')
assert.equal(cr.sources.length, 1, 'und die Aussage kommt nicht in sources')
cr = crRelease(203275, { observed: { 1: '2026-11-06', 33: '2027-06-18' } })
stuetzeAufCours(cr, 203275)
assert.equal(cr.schedule.episodeCount, 33, 'gesichtet ist mehr als abgeleitet')
cr = crRelease(-1)
stuetzeAufCours(cr, undefined)
assert.equal(cr.schedule.episodeCount, 12)

// --- Folgen: 24 statt 12 Termine, dieselben ersten zwölf (Kennungen stabil), alle ≈, kein „letzte Folge“-Kennzeichen am Ende
const release = (episodeCount, extra = {}) => ({
  slug: 'devils-crest-primevideo',
  titleId: 203275,
  name: 'Devils\' Crest',
  platform: 'primevideo',
  releaseType: 'weekly',
  schedule: { firstEpisodeDate: '2026-11-06', episodeCount, episodeCountAssumed: true, ...extra },
  year: 2026,
  sources: ['https://www.amazon.de/dp/X'],
})
const alt = expandEvents(release(12))
const neu = expandEvents(release(24, { episodeCountSource: 'cours', cours: aussage(2) }))
assert.equal(alt.length, 12)
assert.equal(neu.length, 24)
assert.deepEqual(neu.slice(0, 12).map((e) => e.id), alt.map((e) => e.id), 'UIDs der bisherigen zwölf Termine bleiben')
assert.ok(neu.every((e) => e.episodeCountAssumed === true), 'jeder Termin trägt ≈')
assert.ok(neu.every((e) => e.zahlHinweis === '2 Cours laut ANN, 10.11.2026'))
assert.ok(alt.every((e) => e.zahlHinweis === undefined), 'ohne Cours-Aussage kein Hinweis')
assert.match(eventDescription(neu[0]), /Folgenzahl geschätzt: 2 Cours laut ANN, 10\.11\.2026\./)
assert.doesNotMatch(eventDescription(alt[0]), /Folgenzahl geschätzt/)

console.log('✓ folgenzahl-cours')
